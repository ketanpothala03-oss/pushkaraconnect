import assert from 'node:assert/strict'
import test from 'node:test'
import { analyzePredictiveHotspots } from './predictiveHotspots.js'
import { INITIAL_INCIDENTS, INITIAL_WORKERS } from './mockSeedData.js'

test('Predictive Hotspot Engine identifies increasing complaint frequency and recommends peak sanitation staff', () => {
  const nowMs = Date.now()
  const result = analyzePredictiveHotspots({
    liveIncidents: INITIAL_INCIDENTS,
    workers: INITIAL_WORKERS,
    peakWindowId: 'MORNING_SNAN',
    includeHistoricalBaseline: true,
    nowMs,
  })

  assert.ok(result.ghatForecasts.length >= 4)
  assert.ok(result.risingLocations.length >= 2)

  const gh001 = result.ghatForecasts.find((g) => g.ghatCode === 'GH-001')
  assert.ok(gh001, 'GH-001 should appear in predictive forecasts')
  assert.equal(gh001.isAccelerating, true)
  assert.ok(gh001.growthPercent > 20)
  assert.ok(gh001.recommendedWorkers >= 1)
  assert.ok(gh001.recommendationText.includes('GH-001'))
  assert.ok(result.domainWorkerTotals.SANITATION >= 1)
})

test('Predictive Hotspot Engine shifts water vs sanitation risk across peak demand windows and live incidents', () => {
  const nowMs = Date.now()

  const middayWater = analyzePredictiveHotspots({
    liveIncidents: INITIAL_INCIDENTS,
    workers: INITIAL_WORKERS,
    peakWindowId: 'MIDDAY_HEAT',
    domainFilter: 'WATER',
    includeHistoricalBaseline: true,
    nowMs,
  })
  const gh024Water = middayWater.ghatForecasts.find((g) => g.ghatCode === 'GH-024')
  assert.ok(gh024Water)
  assert.equal(gh024Water.dominantDomain, 'WATER')
  assert.ok(gh024Water.recommendedWorkers >= 1)

  // Inject fresh live medical surge at GH-045 -> raises GH-045 risk & Medical demand
  const liveBurst = [
    ...INITIAL_INCIDENTS,
    {
      id: 'live-med-1',
      ghatCode: 'GH-045',
      ghatName: 'Kovvur Gosapada Ghat',
      category: 'medical-emergency',
      departmentCode: 'MEDICAL',
      priority: 'CRITICAL',
      status: 'ESCALATED',
      submittedAt: new Date(nowMs - 10 * 60000).toISOString(),
    },
    {
      id: 'live-med-2',
      ghatCode: 'GH-045',
      ghatName: 'Kovvur Gosapada Ghat',
      category: 'ambulance-assistance',
      departmentCode: 'MEDICAL',
      priority: 'CRITICAL',
      status: 'ESCALATED',
      submittedAt: new Date(nowMs - 5 * 60000).toISOString(),
    },
  ]

  const medicalUpdate = analyzePredictiveHotspots({
    liveIncidents: liveBurst,
    workers: INITIAL_WORKERS,
    peakWindowId: 'CURRENT',
    domainFilter: 'MEDICAL',
    includeHistoricalBaseline: true,
    nowMs,
  })
  const gh045Med = medicalUpdate.ghatForecasts.find((g) => g.ghatCode === 'GH-045')
  assert.ok(gh045Med)
  assert.equal(gh045Med.dominantDomain, 'MEDICAL')
  assert.ok(gh045Med.riskScore >= 40)
})

test('Predictive Hotspot Engine generates valid geographic risk heatmap points', () => {
  const result = analyzePredictiveHotspots({
    liveIncidents: INITIAL_INCIDENTS,
    workers: INITIAL_WORKERS,
    peakWindowId: 'EVENING_AARTI',
    includeHistoricalBaseline: true,
  })

  assert.ok(result.heatPoints.length >= 4)
  result.heatPoints.forEach((pt) => {
    assert.equal(typeof pt.lat, 'number')
    assert.equal(typeof pt.lng, 'number')
    assert.ok(pt.intensity >= 0.2 && pt.intensity <= 1)
    assert.ok(pt.riskScore >= 0 && pt.riskScore <= 100)
    assert.ok(pt.ghatCode)
  })
})
