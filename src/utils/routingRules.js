/**
 * Incident categories, department routing, priority rules, lifecycle transitions,
 * duplicate detection, and worker recommendation scoring per architecture.md.
 */

export const INCIDENT_CATEGORIES = [
  {
    id: 'toilet-cleaning',
    departmentCode: 'SANITATION',
    departmentName: 'Sanitation Department',
    defaultPriority: 'P3',
    image: '/images/buttons/toilet.svg',
    tone: 'teal',
    group: 'sanitation',
  },
  {
    id: 'toilet-overflow',
    departmentCode: 'SANITATION',
    departmentName: 'Sanitation Department',
    defaultPriority: 'P1',
    image: '/images/buttons/toilet.svg',
    tone: 'teal',
    group: 'sanitation',
  },
  {
    id: 'garbage-accumulation',
    departmentCode: 'WASTE',
    departmentName: 'Waste Management Team',
    defaultPriority: 'P2',
    image: '/images/buttons/garbage.svg',
    tone: 'emerald',
    group: 'sanitation',
  },
  {
    id: 'drinking-water-shortage',
    departmentCode: 'WATER',
    departmentName: 'Water Supply Department',
    defaultPriority: 'P2',
    image: '/images/buttons/water.svg',
    tone: 'sky',
    group: 'utilities',
  },
  {
    id: 'water-leakage',
    departmentCode: 'WATER',
    departmentName: 'Water Supply Department',
    defaultPriority: 'P2',
    image: '/images/buttons/water.svg',
    tone: 'sky',
    group: 'utilities',
  },
  {
    id: 'food-distribution',
    departmentCode: 'FOOD',
    departmentName: 'Food & Distribution Team',
    defaultPriority: 'P3',
    image: '/images/buttons/facilities.svg',
    tone: 'amber',
    group: 'utilities',
  },
  {
    id: 'barricade-damage',
    departmentCode: 'CROWD',
    departmentName: 'Crowd Management Team',
    defaultPriority: 'P2',
    image: '/images/buttons/crowd.svg',
    tone: 'amber',
    group: 'crowd',
  },
  {
    id: 'blocked-passage',
    departmentCode: 'MAINTENANCE',
    departmentName: 'Maintenance Team',
    defaultPriority: 'P1',
    image: '/images/buttons/crowd.svg',
    tone: 'orange',
    group: 'crowd',
  },
  {
    id: 'lighting-electrical',
    departmentCode: 'ELECTRICAL',
    departmentName: 'Electrical Maintenance',
    defaultPriority: 'P2',
    image: '/images/buttons/facilities.svg',
    tone: 'amber',
    group: 'utilities',
  },
  {
    id: 'accessibility-help',
    departmentCode: 'ACCESSIBILITY',
    departmentName: 'Accessibility Assistance Team',
    defaultPriority: 'P2',
    image: '/images/buttons/accessibility.svg',
    tone: 'blue',
    group: 'accessibility',
  },
  {
    id: 'wheelchair-assistance',
    departmentCode: 'ACCESSIBILITY',
    departmentName: 'Accessibility Assistance Team',
    defaultPriority: 'P2',
    image: '/images/buttons/accessibility.svg',
    tone: 'blue',
    group: 'accessibility',
  },
  {
    id: 'stretcher-assistance',
    departmentCode: 'MEDICAL',
    departmentName: 'Medical Assistance Team',
    defaultPriority: 'P0',
    image: '/images/buttons/medical.svg',
    tone: 'red',
    group: 'emergency',
    isEmergency: true,
  },
  {
    id: 'medical-emergency',
    departmentCode: 'MEDICAL',
    departmentName: 'Authorized Medical Response Team',
    defaultPriority: 'P0',
    image: '/images/buttons/medical.svg',
    tone: 'red',
    group: 'emergency',
    isEmergency: true,
  },
  {
    id: 'ambulance-assistance',
    departmentCode: 'MEDICAL',
    departmentName: 'Authorized Medical Response Team',
    defaultPriority: 'P0',
    image: '/images/buttons/medical.svg',
    tone: 'red',
    group: 'emergency',
    isEmergency: true,
  },
  {
    id: 'infrastructure-repair',
    departmentCode: 'MAINTENANCE',
    departmentName: 'Repair & Maintenance Team',
    defaultPriority: 'P3',
    image: '/images/buttons/report-help.svg',
    tone: 'stone',
    group: 'utilities',
  },
]

export const CATEGORY_BY_ID = Object.fromEntries(
  INCIDENT_CATEGORIES.map((category) => [category.id, category]),
)

export const PRIORITY_LEVELS = {
  P0: {
    code: 'P0',
    label: 'Emergency',
    markerColor: '#dc2626',
    badgeClass: 'bg-red-100 text-red-900 border-red-400',
  },
  P1: {
    code: 'P1',
    label: 'Critical',
    markerColor: '#ea580c',
    badgeClass: 'bg-orange-100 text-orange-900 border-orange-400',
  },
  P2: {
    code: 'P2',
    label: 'High',
    markerColor: '#eab308',
    badgeClass: 'bg-amber-100 text-amber-900 border-amber-400',
  },
  P3: {
    code: 'P3',
    label: 'Normal',
    markerColor: '#ca8a04',
    badgeClass: 'bg-yellow-50 text-yellow-900 border-yellow-300',
  },
}

export const INCIDENT_STATUSES = [
  'NEW',
  'UNDER_REVIEW',
  'VERIFIED',
  'ASSIGNED',
  'ACCEPTED',
  'IN_PROGRESS',
  'RESOLVED',
  'CLOSED',
  'REJECTED',
  'DUPLICATE',
  'ESCALATED',
  'REOPENED',
]

export function getMarkerColorForIncident(incident) {
  if (incident.status === 'RESOLVED' || incident.status === 'CLOSED') {
    return '#16a34a' // Green: Resolved
  }
  if (incident.status === 'ASSIGNED' || incident.status === 'ACCEPTED' || incident.status === 'IN_PROGRESS') {
    return '#2563eb' // Blue: Assigned or in progress
  }
  if (incident.priority === 'P0' || incident.status === 'ESCALATED') {
    return '#dc2626' // Red: Emergency or critical
  }
  if (incident.priority === 'P1' || incident.priority === 'P2') {
    return '#ea580c' // Orange: High priority
  }
  return '#eab308' // Yellow: Normal pending incident
}

export function suggestRoutingForCategory(categoryId) {
  const category = CATEGORY_BY_ID[categoryId]
  if (!category) {
    return {
      departmentCode: 'MAINTENANCE',
      departmentName: 'Repair & Maintenance Team',
      priority: 'P3',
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

/**
 * Finds potential duplicates among active incidents (Section 11):
 * same ghat + same category (and higher confidence if same facility or close submission time).
 */
export function findPotentialDuplicates(targetIncident, allIncidents) {
  const targetTime = new Date(targetIncident.submittedAt).getTime()
  return allIncidents
    .filter((other) => {
      if (other.id === targetIncident.id) return false
      if (other.status === 'REJECTED' || other.status === 'CLOSED') return false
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
          ? 'Same ghat, facility & category'
          : 'Same ghat, category & recent time window',
      }
    })
}

/**
 * Ranks workers & volunteers by availability, department fit, zone proximity, and workload (Section 7).
 */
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

      // Volunteers must not be auto-recommended for emergency medical procedures (Section 9)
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
