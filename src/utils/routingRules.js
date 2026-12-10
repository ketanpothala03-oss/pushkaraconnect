/**
 * Incident categories, department routing, 4-level priority rules,
 * 12-stage lifecycle transitions, duplicate detection, and resource scoring.
 */

export const INCIDENT_CATEGORIES = [
  {
    id: 'toilet-cleaning',
    departmentCode: 'SANITATION',
    departmentName: 'Sanitation Department',
    defaultPriority: 'LOW',
    image: '/images/buttons/toilet.svg',
    tone: 'teal',
    group: 'sanitation',
  },
  {
    id: 'toilet-overflow',
    departmentCode: 'SANITATION',
    departmentName: 'Sanitation Department',
    defaultPriority: 'HIGH',
    image: '/images/buttons/toilet.svg',
    tone: 'teal',
    group: 'sanitation',
  },
  {
    id: 'garbage-accumulation',
    departmentCode: 'WASTE',
    departmentName: 'Waste Management Team',
    defaultPriority: 'MEDIUM',
    image: '/images/buttons/garbage.svg',
    tone: 'emerald',
    group: 'sanitation',
  },
  {
    id: 'drinking-water-shortage',
    departmentCode: 'WATER',
    departmentName: 'Water Supply Department',
    defaultPriority: 'HIGH',
    image: '/images/buttons/water.svg',
    tone: 'sky',
    group: 'utilities',
  },
  {
    id: 'water-leakage',
    departmentCode: 'WATER',
    departmentName: 'Water Supply Department',
    defaultPriority: 'MEDIUM',
    image: '/images/buttons/water.svg',
    tone: 'sky',
    group: 'utilities',
  },
  {
    id: 'food-distribution',
    departmentCode: 'FOOD',
    departmentName: 'Food & Distribution Team',
    defaultPriority: 'LOW',
    image: '/images/buttons/facilities.svg',
    tone: 'amber',
    group: 'utilities',
  },
  {
    id: 'barricade-damage',
    departmentCode: 'CROWD',
    departmentName: 'Crowd Management Team',
    defaultPriority: 'HIGH',
    image: '/images/buttons/crowd.svg',
    tone: 'amber',
    group: 'crowd',
  },
  {
    id: 'blocked-passage',
    departmentCode: 'MAINTENANCE',
    departmentName: 'Maintenance Team',
    defaultPriority: 'HIGH',
    image: '/images/buttons/crowd.svg',
    tone: 'orange',
    group: 'crowd',
  },
  {
    id: 'lighting-electrical',
    departmentCode: 'ELECTRICAL',
    departmentName: 'Electrical Maintenance',
    defaultPriority: 'MEDIUM',
    image: '/images/buttons/facilities.svg',
    tone: 'amber',
    group: 'utilities',
  },
  {
    id: 'accessibility-help',
    departmentCode: 'ACCESSIBILITY',
    departmentName: 'Accessibility Assistance Team',
    defaultPriority: 'MEDIUM',
    image: '/images/buttons/accessibility.svg',
    tone: 'blue',
    group: 'accessibility',
  },
  {
    id: 'wheelchair-assistance',
    departmentCode: 'ACCESSIBILITY',
    departmentName: 'Accessibility Assistance Team',
    defaultPriority: 'MEDIUM',
    image: '/images/buttons/accessibility.svg',
    tone: 'blue',
    group: 'accessibility',
  },
  {
    id: 'stretcher-assistance',
    departmentCode: 'MEDICAL',
    departmentName: 'Medical Assistance Team',
    defaultPriority: 'CRITICAL',
    image: '/images/buttons/medical.svg',
    tone: 'red',
    group: 'emergency',
    isEmergency: true,
  },
  {
    id: 'medical-emergency',
    departmentCode: 'MEDICAL',
    departmentName: 'Authorized Medical Response Team',
    defaultPriority: 'CRITICAL',
    image: '/images/buttons/medical.svg',
    tone: 'red',
    group: 'emergency',
    isEmergency: true,
  },
  {
    id: 'ambulance-assistance',
    departmentCode: 'MEDICAL',
    departmentName: 'Authorized Medical Response Team',
    defaultPriority: 'CRITICAL',
    image: '/images/buttons/medical.svg',
    tone: 'red',
    group: 'emergency',
    isEmergency: true,
  },
  {
    id: 'infrastructure-repair',
    departmentCode: 'MAINTENANCE',
    departmentName: 'Repair & Maintenance Team',
    defaultPriority: 'LOW',
    image: '/images/buttons/report-help.svg',
    tone: 'stone',
    group: 'utilities',
  },
]

export const CATEGORY_BY_ID = Object.fromEntries(
  INCIDENT_CATEGORIES.map((category) => [category.id, category]),
)

export const PRIORITY_LEVELS = {
  CRITICAL: {
    code: 'CRITICAL',
    label: 'Critical',
    markerColor: '#dc2626',
    badgeClass: 'bg-red-100 text-red-900 border-red-400',
  },
  HIGH: {
    code: 'HIGH',
    label: 'High',
    markerColor: '#ea580c',
    badgeClass: 'bg-orange-100 text-orange-900 border-orange-400',
  },
  MEDIUM: {
    code: 'MEDIUM',
    label: 'Medium',
    markerColor: '#eab308',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-400',
  },
  LOW: {
    code: 'LOW',
    label: 'Low',
    markerColor: '#ca8a04',
    badgeClass: 'bg-yellow-50 text-yellow-900 border-yellow-300',
  },
}

export function normalizePriority(priority) {
  const legacyMap = {
    P0: 'CRITICAL',
    P1: 'HIGH',
    P2: 'MEDIUM',
    P3: 'LOW',
  }
  const upper = String(priority || 'LOW').toUpperCase()
  return PRIORITY_LEVELS[upper] ? upper : legacyMap[upper] || 'LOW'
}

export const INCIDENT_STATUSES = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'ASSIGNED',
  'ACCEPTED_BY_SUPERVISOR',
  'ASSIGNED_TO_WORKER',
  'WORK_IN_PROGRESS',
  'WORK_COMPLETED',
  'AWAITING_SUPERVISOR_VERIFICATION',
  'AWAITING_COORDINATOR_VERIFICATION',
  'REWORK_REQUIRED',
  'VERIFIED_AND_RESOLVED',
  'ESCALATED',
  'DUPLICATE',
  'REJECTED',
]

export function getMarkerColorForIncident(incident) {
  const priority = normalizePriority(incident.priority)
  const status = incident.status

  if (status === 'VERIFIED_AND_RESOLVED' || status === 'RESOLVED' || status === 'CLOSED') {
    return '#16a34a' // Green: Verified and Resolved
  }
  if (
    status === 'ASSIGNED' ||
    status === 'ACCEPTED_BY_SUPERVISOR' ||
    status === 'ASSIGNED_TO_WORKER' ||
    status === 'WORK_IN_PROGRESS' ||
    status === 'WORK_COMPLETED' ||
    status === 'AWAITING_SUPERVISOR_VERIFICATION' ||
    status === 'AWAITING_COORDINATOR_VERIFICATION' ||
    status === 'IN_PROGRESS'
  ) {
    return '#2563eb' // Blue: Assigned / In Progress / Awaiting Verification
  }
  if (priority === 'CRITICAL' || status === 'ESCALATED') {
    return '#dc2626' // Red: Critical or Escalated
  }
  if (priority === 'HIGH' || priority === 'MEDIUM' || status === 'REWORK_REQUIRED') {
    return '#ea580c' // Orange: High/Medium/Rework
  }
  return '#eab308' // Yellow: Submitted / Low
}

export function suggestRoutingForCategory(categoryId) {
  const category = CATEGORY_BY_ID[categoryId]
  if (!category) {
    return {
      departmentCode: 'MAINTENANCE',
      departmentName: 'Repair & Maintenance Team',
      priority: 'LOW',
      isEmergency: false,
    }
  }
  return {
    departmentCode: category.departmentCode,
    departmentName: category.departmentName,
    priority: category.defaultPriority,
    isEmergency: Boolean(category.isEmergency),
  }
}

export function findPotentialDuplicates(targetIncident, allIncidents) {
  const targetTime = new Date(targetIncident.submittedAt).getTime()
  return allIncidents
    .filter((other) => {
      if (other.id === targetIncident.id) return false
      if (other.status === 'REJECTED' || other.status === 'VERIFIED_AND_RESOLVED') return false
      if (other.ghatCode !== targetIncident.ghatCode) return false
      if (other.category !== targetIncident.category) return false
      const diffMinutes = Math.abs(targetTime - new Date(other.submittedAt).getTime()) / 60000
      return diffMinutes <= 180
    })
    .map((other) => {
      const sameFacility =
        targetIncident.facilityCode &&
        other.facilityCode &&
        targetIncident.facilityCode === other.facilityCode
      return {
        ...other,
        matchReason: sameFacility
          ? 'Same ghat, reporting point & category'
          : 'Same ghat, category & recent time window',
      }
    })
}

export function rankSupervisorsForIncident(incident, supervisors) {
  const routing = suggestRoutingForCategory(incident.category)
  const targetDepartment = incident.departmentCode || routing.departmentCode

  return supervisors
    .map((sup) => {
      let score = 0
      const reasons = []

      if (sup.departmentCodes.includes(targetDepartment)) {
        score += 45
        reasons.push('Department match')
      }
      if (sup.ghatCode === incident.ghatCode) {
        score += 25
        reasons.push(`Assigned to ${sup.ghatCode}`)
      }
      score -= (sup.pendingTasks || 0) * 6
      reasons.push(`${sup.pendingTasks || 0} pending tasks`)

      return {
        ...sup,
        matchScore: score,
        matchReasons: reasons,
      }
    })
    .sort((a, b) => b.matchScore - a.matchScore)
}

export function rankWorkersForIncident(incident, workers) {
  const routing = suggestRoutingForCategory(incident.category)
  const targetDepartment = incident.departmentCode || routing.departmentCode

  return workers
    .map((worker) => {
      let score = 0
      const reasons = []

      if (worker.availabilityStatus === 'Available') {
        score += 45
        reasons.push('Available now')
      } else if (worker.availabilityStatus === 'Assigned') {
        score += 15
        reasons.push('Currently assigned')
      } else if (worker.availabilityStatus === 'Working') {
        score += 10
        reasons.push('Busy on task')
      } else {
        score -= 40
        reasons.push(worker.availabilityStatus)
      }

      if (worker.departmentCode === targetDepartment) {
        score += 35
        reasons.push('Exact department match')
      } else if (worker.role === 'Volunteer' && !routing.isEmergency) {
        score += 10
        reasons.push('Support volunteer')
      }

      if (routing.isEmergency && worker.role === 'Volunteer' && !worker.skills.includes('First Aid')) {
        score -= 60
      }

      if (worker.ghatCode === incident.ghatCode) {
        score += 20
        reasons.push(`Stationed at ${worker.ghatCode}`)
      }
      if (worker.assignedZoneCode && worker.assignedZoneCode === incident.zoneCode) {
        score += 10
        reasons.push(`Same zone (${worker.assignedZoneCode})`)
      }

      score -= (worker.currentWorkload || 0) * 8

      return {
        ...worker,
        matchScore: score,
        matchReasons: reasons,
      }
    })
    .sort((a, b) => b.matchScore - a.matchScore)
}

/**
 * Identifies recurring problem hotspots (Section 12B) across ghat/zone/category pairs.
 */
export function findRecurringHotspots(incidents) {
  const groups = new Map()

  incidents.forEach((inc) => {
    if (inc.status === 'REJECTED') return
    const key = `${inc.ghatCode}__${inc.zoneCode || 'ZA'}__${inc.category}`
    const existing = groups.get(key)
    if (existing) {
      existing.count += 1
      existing.incidentCodes.push(inc.incidentCode)
    } else {
      groups.set(key, {
        key,
        ghatCode: inc.ghatCode,
        ghatName: inc.ghatName,
        zoneCode: inc.zoneCode || 'ZA',
        zoneName: inc.zoneName || 'Zone A',
        category: inc.category,
        departmentName: inc.departmentName,
        count: 1,
        incidentCodes: [inc.incidentCode],
      })
    }
  })

  return Array.from(groups.values())
    .filter((entry) => entry.count >= 2)
    .sort((a, b) => b.count - a.count)
}
