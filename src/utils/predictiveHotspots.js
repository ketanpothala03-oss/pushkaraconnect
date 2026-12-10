/**
 * Predictive Incident Hotspot Engine (Demonstration Prototype Analytics).
 * Analyzes historical incident velocity vs recent surge windows to identify
 * rising complaint areas, predict Sanitation / Water / Medical demand spikes,
 * recommend peak worker deployment, and output geographic risk heatmap points.
 */

import { ALL_FEATURED_GHATS, buildGhatRecord } from './mockSeedData.js'
import { CATEGORY_BY_ID } from './routingRules.js'

function hoursAgoIso(hoursAgo, nowMs = Date.now()) {
  return new Date(nowMs - hoursAgo * 3600000).toISOString()
}

export const DEMAND_DOMAINS = {
  SANITATION: {
    code: 'SANITATION',
    label: 'Sanitation & Waste',
    workerRoleLabel: 'Sanitation Workers',
    badgeClass: 'border-teal-300 bg-teal-50 text-teal-950',
  },
  WATER: {
    code: 'WATER',
    label: 'Drinking Water',
    workerRoleLabel: 'Water Technicians',
    badgeClass: 'border-sky-300 bg-sky-50 text-sky-950',
  },
  MEDICAL: {
    code: 'MEDICAL',
    label: 'Medical Assistance',
    workerRoleLabel: 'Medical Responders',
    badgeClass: 'border-red-300 bg-red-50 text-red-950',
  },
}

export const PEAK_WINDOWS = [
  {
    id: 'CURRENT',
    label: 'Current Velocity',
    subtitle: 'Real-time recent surge (1.0x)',
    multipliers: { SANITATION: 1.0, WATER: 1.0, MEDICAL: 1.0, GENERAL: 1.0 },
  },
  {
    id: 'MORNING_SNAN',
    label: 'Morning Snan Peak (5–9 AM)',
    subtitle: 'High bathing & washroom turnout',
    multipliers: { SANITATION: 1.6, WATER: 1.25, MEDICAL: 1.35, GENERAL: 1.3 },
  },
  {
    id: 'MIDDAY_HEAT',
    label: 'Midday Heat Peak (11 AM–3 PM)',
    subtitle: 'High hydration & heat-exhaustion demand',
    multipliers: { SANITATION: 1.2, WATER: 1.7, MEDICAL: 1.55, GENERAL: 1.15 },
  },
  {
    id: 'EVENING_AARTI',
    label: 'Evening Aarti Peak (5–9 PM)',
    subtitle: 'Dense promenade crowd & waste surge',
    multipliers: { SANITATION: 1.45, WATER: 1.3, MEDICAL: 1.3, GENERAL: 1.4 },
  },
]

const PRIORITY_WEIGHT = {
  CRITICAL: 3.4,
  HIGH: 2.2,
  MEDIUM: 1.4,
  LOW: 1.0,
}

export function mapIncidentToDemandDomain(incident) {
  const catMeta = CATEGORY_BY_ID[incident?.category]
  const dept = String(incident?.departmentCode || catMeta?.departmentCode || '').toUpperCase()
  if (dept === 'SANITATION' || dept === 'WASTE') return 'SANITATION'
  if (dept === 'WATER') return 'WATER'
  if (dept === 'MEDICAL') return 'MEDICAL'
  return 'GENERAL'
}

/**
 * Timestamped historical demonstration archive representing the prior 12 hours
 * across featured Pushkaralu ghats (strictly labeled as demonstration data).
 */
export function buildHistoricalDemonstrationArchive(nowMs = Date.now()) {
  const entries = [
    // GH-001 Rajahmundry Pushkar Ghat: accelerating Sanitation (4 in last 2h vs 2 in prior 10h) + Medical rise
    { ghatCode: 'GH-001', category: 'toilet-overflow', priority: 'HIGH', hoursAgo: 0.4 },
    { ghatCode: 'GH-001', category: 'toilet-cleaning', priority: 'MEDIUM', hoursAgo: 0.9 },
    { ghatCode: 'GH-001', category: 'garbage-accumulation', priority: 'HIGH', hoursAgo: 1.2 },
    { ghatCode: 'GH-001', category: 'toilet-overflow', priority: 'HIGH', hoursAgo: 1.6 },
    { ghatCode: 'GH-001', category: 'medical-emergency', priority: 'CRITICAL', hoursAgo: 0.7 },
    { ghatCode: 'GH-001', category: 'stretcher-assistance', priority: 'CRITICAL', hoursAgo: 1.5 },
    { ghatCode: 'GH-001', category: 'drinking-water-shortage', priority: 'MEDIUM', hoursAgo: 1.4 },
    { ghatCode: 'GH-001', category: 'drinking-water-shortage', priority: 'MEDIUM', hoursAgo: 0.5 },
    { ghatCode: 'GH-001', category: 'toilet-cleaning', priority: 'LOW', hoursAgo: 3.5 },
    { ghatCode: 'GH-001', category: 'toilet-cleaning', priority: 'LOW', hoursAgo: 5.0 },
    { ghatCode: 'GH-001', category: 'garbage-accumulation', priority: 'LOW', hoursAgo: 7.2 },
    { ghatCode: 'GH-001', category: 'garbage-accumulation', priority: 'MEDIUM', hoursAgo: 8.5 },
    { ghatCode: 'GH-001', category: 'toilet-cleaning', priority: 'LOW', hoursAgo: 10.5 },
    { ghatCode: 'GH-001', category: 'drinking-water-shortage', priority: 'LOW', hoursAgo: 4.1 },
    { ghatCode: 'GH-001', category: 'drinking-water-shortage', priority: 'LOW', hoursAgo: 6.2 },
    { ghatCode: 'GH-001', category: 'drinking-water-shortage', priority: 'LOW', hoursAgo: 9.2 },

    // GH-024 Kotilingala Ghat: rapid Drinking Water demand surge (3 in last 2h vs 1 in prior 10h)
    { ghatCode: 'GH-024', category: 'drinking-water-shortage', priority: 'HIGH', hoursAgo: 0.3 },
    { ghatCode: 'GH-024', category: 'drinking-water-shortage', priority: 'HIGH', hoursAgo: 0.8 },
    { ghatCode: 'GH-024', category: 'water-leakage', priority: 'MEDIUM', hoursAgo: 1.5 },
    { ghatCode: 'GH-024', category: 'garbage-accumulation', priority: 'MEDIUM', hoursAgo: 1.1 },
    { ghatCode: 'GH-024', category: 'drinking-water-shortage', priority: 'LOW', hoursAgo: 7.4 },
    { ghatCode: 'GH-024', category: 'toilet-cleaning', priority: 'LOW', hoursAgo: 9.0 },

    // GH-215 Dowleswaram Barrage Ghat: increasing Sanitation & Crowd/Medical pressure
    { ghatCode: 'GH-215', category: 'toilet-overflow', priority: 'HIGH', hoursAgo: 0.5 },
    { ghatCode: 'GH-215', category: 'garbage-accumulation', priority: 'MEDIUM', hoursAgo: 1.3 },
    { ghatCode: 'GH-215', category: 'toilet-cleaning', priority: 'MEDIUM', hoursAgo: 1.8 },
    { ghatCode: 'GH-215', category: 'medical-emergency', priority: 'CRITICAL', hoursAgo: 1.1 },
    { ghatCode: 'GH-215', category: 'barricade-damage', priority: 'HIGH', hoursAgo: 4.5 },
    { ghatCode: 'GH-215', category: 'toilet-cleaning', priority: 'LOW', hoursAgo: 9.5 },

    // GH-003 Markandeya Ghat: moderate waste & water increase
    { ghatCode: 'GH-003', category: 'garbage-accumulation', priority: 'MEDIUM', hoursAgo: 0.6 },
    { ghatCode: 'GH-003', category: 'drinking-water-shortage', priority: 'HIGH', hoursAgo: 1.4 },
    { ghatCode: 'GH-003', category: 'toilet-cleaning', priority: 'LOW', hoursAgo: 5.5 },

    // GH-045 Kovvur Gosapada Ghat: steady baseline
    { ghatCode: 'GH-045', category: 'water-leakage', priority: 'LOW', hoursAgo: 1.7 },
    { ghatCode: 'GH-045', category: 'toilet-cleaning', priority: 'LOW', hoursAgo: 6.0 },
    { ghatCode: 'GH-045', category: 'garbage-accumulation', priority: 'LOW', hoursAgo: 8.2 },

    // GH-108 Pattiseema Ferry Ghat: rising Medical / ferry step demand
    { ghatCode: 'GH-108', category: 'medical-emergency', priority: 'CRITICAL', hoursAgo: 0.8 },
    { ghatCode: 'GH-108', category: 'ambulance-assistance', priority: 'CRITICAL', hoursAgo: 1.6 },
    { ghatCode: 'GH-108', category: 'drinking-water-shortage', priority: 'MEDIUM', hoursAgo: 4.8 },
  ]

  return entries.map((item, idx) => {
    const ghatNum = Number.parseInt(item.ghatCode.replace('GH-', ''), 10) || 1
    const ghat =
      ALL_FEATURED_GHATS.find((g) => g.ghatCode === item.ghatCode) || buildGhatRecord(ghatNum)
    const catMeta = CATEGORY_BY_ID[item.category]
    return {
      id: `hist-${idx + 1}`,
      incidentCode: `HIST-${idx + 1}`,
      ghatCode: ghat.ghatCode,
      ghatName: ghat.name,
      districtName: ghat.districtName,
      latitude: ghat.latitude,
      longitude: ghat.longitude,
      category: item.category,
      priority: item.priority,
      status: item.hoursAgo > 2 ? 'VERIFIED_AND_RESOLVED' : 'SUBMITTED',
      departmentCode: catMeta?.departmentCode || 'SANITATION',
      submittedAt: hoursAgoIso(item.hoursAgo, nowMs),
      isDemoBaseline: true,
    }
  })
}

function getRiskLevel(score) {
  if (score >= 75) return 'CRITICAL'
  if (score >= 55) return 'HIGH'
  if (score >= 35) return 'MODERATE'
  return 'LOW'
}

export function getHeatColorForRisk(riskScore) {
  if (riskScore >= 75) return '#dc2626'
  if (riskScore >= 55) return '#ea580c'
  if (riskScore >= 35) return '#d97706'
  return '#0f766e'
}

function countWorkersForGhatAndDomain(workers = [], ghatCode, domain) {
  return workers.filter((w) => {
    if (w.availabilityStatus === 'Off Duty') return false
    const dept = String(w.departmentCode || '').toUpperCase()
    const domainMatch =
      domain === 'SANITATION'
        ? dept === 'SANITATION' || dept === 'WASTE'
        : dept === domain
    return w.ghatCode === ghatCode && domainMatch
  }).length
}

/**
 * Computes historical frequency trends, domain-level demand forecasts,
 * recommended additional staffing per ghat, and geographic risk heatmap points.
 */
export function analyzePredictiveHotspots({
  liveIncidents = [],
  workers = [],
  peakWindowId = 'MORNING_SNAN',
  domainFilter = 'ALL',
  includeHistoricalBaseline = true,
  nowMs = Date.now(),
} = {}) {
  const peakWindow =
    PEAK_WINDOWS.find((p) => p.id === peakWindowId) || PEAK_WINDOWS[1]

  const baselineRecords = includeHistoricalBaseline
    ? buildHistoricalDemonstrationArchive(nowMs)
    : []

  const combined = [...liveIncidents, ...baselineRecords].filter(
    (inc) => inc && inc.status !== 'REJECTED' && inc.status !== 'DUPLICATE',
  )

  const recentCutoffMs = nowMs - 2 * 3600000
  const baselineCutoffMs = nowMs - 14 * 3600000

  const byGhat = new Map()

  const ensureGhatBucket = (inc) => {
    const code = inc.ghatCode || 'GH-001'
    if (byGhat.has(code)) return byGhat.get(code)
    const ghatNum = Number.parseInt(code.replace('GH-', ''), 10) || 1
    const fallback =
      ALL_FEATURED_GHATS.find((g) => g.ghatCode === code) || buildGhatRecord(ghatNum)

    const createDomainStat = () => ({
      recentCount: 0,
      baselineCount: 0,
      openCount: 0,
      weightedSeverity: 0,
    })

    const bucket = {
      ghatCode: code,
      ghatName: inc.ghatName || fallback.name,
      districtName: inc.districtName || fallback.districtName,
      latitude: inc.latitude || fallback.latitude,
      longitude: inc.longitude || fallback.longitude,
      totalIncidents: 0,
      recentCount: 0,
      baselineCount: 0,
      openCount: 0,
      domains: {
        SANITATION: createDomainStat(),
        WATER: createDomainStat(),
        MEDICAL: createDomainStat(),
        GENERAL: createDomainStat(),
      },
    }
    byGhat.set(code, bucket)
    return bucket
  }

  combined.forEach((inc) => {
    const bucket = ensureGhatBucket(inc)
    const domain = mapIncidentToDemandDomain(inc)
    const submittedMs = new Date(inc.submittedAt || nowMs).getTime()
    const isResolved =
      inc.status === 'VERIFIED_AND_RESOLVED' || inc.status === 'REJECTED'
    const weight = PRIORITY_WEIGHT[String(inc.priority || 'MEDIUM').toUpperCase()] || 1.2

    bucket.totalIncidents += 1
    const dStat = bucket.domains[domain]

    if (!isResolved) {
      bucket.openCount += 1
      dStat.openCount += 1
    }

    if (submittedMs >= recentCutoffMs) {
      bucket.recentCount += 1
      dStat.recentCount += 1
      dStat.weightedSeverity += weight * 1.4
    } else if (submittedMs >= baselineCutoffMs) {
      bucket.baselineCount += 1
      dStat.baselineCount += 1
      dStat.weightedSeverity += weight * 0.55
    }
  })

  const ghatForecasts = Array.from(byGhat.values())
    .map((bucket) => {
      const domainEvaluations = ['SANITATION', 'WATER', 'MEDICAL'].map((domainCode) => {
        const stat = bucket.domains[domainCode]
        const mult = peakWindow.multipliers[domainCode] || 1
        const recentRate = stat.recentCount / 2 // per hour over recent 2h
        const baselineRate = Math.max(0.1, stat.baselineCount / 10) // per hour over prior 10h
        const growthPercent =
          stat.recentCount === 0 && stat.baselineCount === 0
            ? 0
            : Math.round(((recentRate - baselineRate) / baselineRate) * 100)

        const rawDemand =
          (stat.recentCount * 14 +
            stat.openCount * 8 +
            stat.weightedSeverity * 5 +
            Math.max(0, growthPercent) * 0.14) *
          mult
        const demandScore = Math.min(100, Math.round(rawDemand))
        const currentStaff = countWorkersForGhatAndDomain(
          workers,
          bucket.ghatCode,
          domainCode,
        )

        let neededWorkers = 0
        if (demandScore >= 75) {
          neededWorkers = Math.max(2, Math.ceil((stat.recentCount + stat.openCount) / 2) - currentStaff)
        } else if (demandScore >= 45) {
          neededWorkers = Math.max(1, 2 - currentStaff)
        } else if (growthPercent >= 60 && stat.recentCount >= 2) {
          neededWorkers = 1
        }

        return {
          domain: domainCode,
          label: DEMAND_DOMAINS[domainCode].label,
          workerRoleLabel: DEMAND_DOMAINS[domainCode].workerRoleLabel,
          recentCount: stat.recentCount,
          baselineCount: stat.baselineCount,
          recentRate: Number(recentRate.toFixed(2)),
          baselineRate: Number((stat.baselineCount / 10).toFixed(2)),
          growthPercent,
          demandScore,
          currentStaff,
          neededWorkers: Math.max(0, neededWorkers),
        }
      })

      const targetEval =
        domainFilter !== 'ALL'
          ? domainEvaluations.find((d) => d.domain === domainFilter) || domainEvaluations[0]
          : domainEvaluations.slice().sort((a, b) => b.demandScore - a.demandScore)[0]

      const totalRecentRate = bucket.recentCount / 2
      const totalBaselineRate = Math.max(0.15, bucket.baselineCount / 10)
      const overallGrowthPercent =
        bucket.recentCount === 0
          ? -15
          : Math.round(((totalRecentRate - totalBaselineRate) / totalBaselineRate) * 100)

      const isAccelerating =
        domainFilter !== 'ALL'
          ? targetEval.recentCount >= 2 && targetEval.growthPercent > 20
          : bucket.recentCount >= 2 && overallGrowthPercent > 20

      const riskScore =
        domainFilter !== 'ALL'
          ? targetEval.demandScore
          : Math.min(
              100,
              Math.round(
                targetEval.demandScore * 0.72 +
                  bucket.recentCount * 4.5 +
                  bucket.openCount * 3.5,
              ),
            )

      const riskLevel = getRiskLevel(riskScore)
      const dominantDomain = targetEval.domain
      const additionalWorkersNeeded =
        domainFilter !== 'ALL'
          ? targetEval.neededWorkers
          : Math.max(targetEval.neededWorkers, domainEvaluations.reduce((s, d) => s + d.neededWorkers, 0))

      const domainInfo = DEMAND_DOMAINS[dominantDomain]
      const recommendationText =
        targetEval.neededWorkers > 0
          ? `Deploy +${targetEval.neededWorkers} additional ${domainInfo.workerRoleLabel} at ${bucket.ghatCode} (${bucket.ghatName}) during ${peakWindow.label} — ${domainInfo.label} reports rose ${targetEval.growthPercent >= 0 ? `+${targetEval.growthPercent}%` : `${targetEval.growthPercent}%`} vs historical baseline.`
          : `Maintain standard ${domainInfo.label} coverage at ${bucket.ghatCode} (${bucket.ghatName}); complaint pace is within capacity.`

      return {
        ghatCode: bucket.ghatCode,
        ghatName: bucket.ghatName,
        districtName: bucket.districtName,
        latitude: bucket.latitude,
        longitude: bucket.longitude,
        totalIncidents: bucket.totalIncidents,
        recentCount: domainFilter !== 'ALL' ? targetEval.recentCount : bucket.recentCount,
        baselineCount: domainFilter !== 'ALL' ? targetEval.baselineCount : bucket.baselineCount,
        openCount: bucket.openCount,
        growthPercent: domainFilter !== 'ALL' ? targetEval.growthPercent : overallGrowthPercent,
        isAccelerating,
        riskScore,
        riskLevel,
        dominantDomain,
        dominantDomainLabel: domainInfo.label,
        recommendedWorkers: targetEval.neededWorkers,
        totalDomainWorkersNeeded: additionalWorkersNeeded,
        recommendationText,
        domainEvaluations,
      }
    })
    .filter((row) => row.riskScore > 0)
    .sort((a, b) => b.riskScore - a.riskScore)

  const heatPoints = ghatForecasts.map((row) => ({
    ghatCode: row.ghatCode,
    ghatName: row.ghatName,
    lat: row.latitude,
    lng: row.longitude,
    intensity: Number(Math.max(0.2, Math.min(1, row.riskScore / 100)).toFixed(2)),
    riskScore: row.riskScore,
    riskLevel: row.riskLevel,
    dominantDomain: row.dominantDomainLabel,
    growthPercent: row.growthPercent,
    recommendedWorkers: row.recommendedWorkers,
    recommendationText: row.recommendationText,
  }))

  const domainWorkerTotals = {
    SANITATION: ghatForecasts.reduce(
      (sum, row) =>
        sum + (row.domainEvaluations.find((d) => d.domain === 'SANITATION')?.neededWorkers || 0),
      0,
    ),
    WATER: ghatForecasts.reduce(
      (sum, row) =>
        sum + (row.domainEvaluations.find((d) => d.domain === 'WATER')?.neededWorkers || 0),
      0,
    ),
    MEDICAL: ghatForecasts.reduce(
      (sum, row) =>
        sum + (row.domainEvaluations.find((d) => d.domain === 'MEDICAL')?.neededWorkers || 0),
      0,
    ),
  }

  return {
    peakWindow,
    totalAnalyzedIncidents: combined.length,
    ghatForecasts,
    risingLocations: ghatForecasts.filter((g) => g.isAccelerating),
    heatPoints,
    domainWorkerTotals,
  }
}
