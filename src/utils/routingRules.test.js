import assert from 'node:assert/strict'
import test from 'node:test'
import { parseQrIdentifier, normalizeGhatCode } from './qrParser.js'
import {
  findPotentialDuplicates,
  rankWorkersForIncident,
  suggestRoutingForCategory,
} from './routingRules.js'
import { INITIAL_WORKERS } from './mockSeedData.js'

test('parseQrIdentifier parses ghat and facility QR codes', () => {
  const ghat = parseQrIdentifier('gh-24')
  assert.equal(ghat.valid, true)
  assert.equal(ghat.ghatCode, 'GH-024')
  assert.equal(ghat.targetType, 'ghat')

  const facility = parseQrIdentifier('GH-024-ZA-W01')
  assert.equal(facility.valid, true)
  assert.equal(facility.ghatCode, 'GH-024')
  assert.equal(facility.targetType, 'facility')
  assert.equal(facility.facilitySuffix, 'W01')

  assert.equal(normalizeGhatCode('GH-999'), 'GH-500')
})

test('suggestRoutingForCategory maps categories to right departments and priority', () => {
  const med = suggestRoutingForCategory('medical-emergency')
  assert.equal(med.departmentCode, 'MEDICAL')
  assert.equal(med.priority, 'P0')
  assert.equal(med.isEmergency, true)

  const water = suggestRoutingForCategory('drinking-water-shortage')
  assert.equal(water.departmentCode, 'WATER')
  assert.equal(water.priority, 'P2')
  assert.equal(water.isEmergency, false)
})

test('findPotentialDuplicates matches same ghat & category within time window', () => {
  const now = new Date().toISOString()
  const base = {
    id: 'inc-a',
    ghatCode: 'GH-024',
    facilityCode: 'DW01',
    category: 'drinking-water-shortage',
    status: 'NEW',
    submittedAt: now,
  }
  const dup = { ...base, id: 'inc-b' }
  const other = { ...base, id: 'inc-c', ghatCode: 'GH-001' }

  const matches = findPotentialDuplicates(base, [base, dup, other])
  assert.equal(matches.length, 1)
  assert.equal(matches[0].id, 'inc-b')
})

test('rankWorkersForIncident puts matching available department worker first', () => {
  const ranked = rankWorkersForIncident(
    { ghatCode: 'GH-024', zoneCode: 'ZA', category: 'drinking-water-shortage' },
    INITIAL_WORKERS,
  )
  assert.equal(ranked[0].departmentCode, 'WATER')
  assert.equal(ranked[0].availabilityStatus, 'Available')
})
