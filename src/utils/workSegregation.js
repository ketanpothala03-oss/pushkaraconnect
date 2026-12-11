/**
 * Humanitarian & Life-Safety Work Segregation Engine.
 * Enforces strict priority ordering across all incoming works so
 * Missing Child / Lost Person and Medical Emergencies ALWAYS solve 1st.
 */

import { normalizePriority, suggestRoutingForCategory } from './routingRules.js'

const PRIORITY_WEIGHT = {
  CRITICAL: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
}

const MISSING_CHILD_REGEX =
  /\b(child\s*(miss|missing|missed|lost|separated|gone|found)|missed\s*child|missing\s*(child|kid|boy|girl|baby|toddler|son|daughter|elder|person)|lost\s*(child|kid|boy|girl|baby|toddler|son|daughter)|kid\s*(miss|missing|missed|lost)|child\s+cannot\s+find|separated\s+from\s+(family|parents|mother|father))\b|(తప్పిపో|పిల్లవాడు కనిపించ|పాప కనిపించ|పిల్లలు తప్పి|కుటుంబం నుండి విడిపో)|(बच्चा\s*(खो|लापता|गुम)|बच्ची\s*(खो|लापता|गुम)|गुमशुदा|खो\s*गया|खो\s*गई)/i

const MEDICAL_LIFE_THREAT_REGEX =
  /\b(drowning|drown|unconscious|faint|fainted|collapsed|cardiac|heart\s*attack|chest\s*pain|heavy\s*bleeding|breathing\s*difficulty|not\s*breathing|seizure|electrocution|electrocuted|stroke|choking|ambulance|stretcher|108|112|medical\s*emergency|snake\s*bite|crush|injured|fracture)\b|(అనారోగ్యం|మూర్ఛ|అంబులెన్స్|స్ట్రెచర్|వైద్య అత్యవసర|రక్తస్రావం|ఊపిరి|నీటిలో మునిగ)|(डॉक्टर|चिकित्सा आपात|एम्बुलेंस|एंबुलेंस|स्ट्रेचर|बेहोश|दिल का दौरा|डूब|खून बह)/i

const SEVERE_HAZARD_REGEX =
  /\b(stampede|crowd\s*surge|gate\s*jam|live\s*wire|sparking|short\s*circuit|fire|smoke|barricade\s*collapsed|bridge\s*crack)\b|(కరెంట్ షాక్|తీగలు తెగ|మంటలు|రద్దీ ప్రమాదం)|(करंट|बिजली का तार|आग|भगदड़|बैरिकेड टूट)/i

const CLOSED_STATUSES = new Set(['VERIFIED_AND_RESOLVED', 'REJECTED', 'DUPLICATE'])

export function classifyLifeSafetySignal(incidentOrInput = {}) {
  const category = String(incidentOrInput.category || incidentOrInput.categoryId || '')
  const description = String(incidentOrInput.description || '')
  const status = String(incidentOrInput.status || 'SUBMITTED')
  const existingPriority = incidentOrInput.priority
    ? normalizePriority(incidentOrInput.priority)
    : null

  if (CLOSED_STATUSES.has(status)) {
    return {
      urgencyScore: 0,
      tierCode: 'RESOLVED',
      tierTitle: 'Completed / Closed',
      enforcedPriority: existingPriority || 'LOW',
      isLifeSafety: false,
      isMissingChild: false,
      isMedicalEmergency: false,
      recommendedDept: incidentOrInput.departmentName || 'Completed',
      reason: 'Already resolved or closed.',
    }
  }

  const combinedText = `${category} ${description}`
  const isMissingChild = MISSING_CHILD_REGEX.test(combinedText)
  const isMedicalCategory =
    category === 'medical-emergency' ||
    category === 'ambulance-assistance' ||
    category === 'stretcher-assistance'
  const isMedicalEmergency = isMedicalCategory || MEDICAL_LIFE_THREAT_REGEX.test(combinedText)
  const isSevereHazard = SEVERE_HAZARD_REGEX.test(combinedText)
  const isEscalated = status === 'ESCALATED'

  const routing = suggestRoutingForCategory(
    isMissingChild && category === 'infrastructure-repair'
      ? 'accessibility-help'
      : category || 'infrastructure-repair',
  )

  if (isMissingChild) {
    return {
      urgencyScore: 100,
      tierCode: 'SOLVE_1ST',
      tierTitle: 'SOLVE 1ST • Missing Child / Person',
      enforcedPriority: 'CRITICAL',
      isLifeSafety: true,
      isMissingChild: true,
      isMedicalEmergency: false,
      recommendedDept: 'Crowd Safety & Missing Persons Desk',
      reason: 'Missing or separated child alert — immediate #1 dispatch & announcement.',
    }
  }

  if (isMedicalEmergency) {
    const score =
      category === 'ambulance-assistance' || category === 'medical-emergency' ? 98 : 96
    return {
      urgencyScore: Math.min(99, score + (isEscalated ? 1 : 0)),
      tierCode: 'SOLVE_1ST',
      tierTitle: 'SOLVE 1ST • Medical Emergency',
      enforcedPriority: 'CRITICAL',
      isLifeSafety: true,
      isMissingChild: false,
      isMedicalEmergency: true,
      recommendedDept: 'Authorized Medical Response Team',
      reason: 'Medical / life-safety distress — solve immediately before utility or routine work.',
    }
  }

  if (existingPriority === 'CRITICAL' || isEscalated) {
    return {
      urgencyScore: 92,
      tierCode: 'SOLVE_1ST',
      tierTitle: 'SOLVE 1ST • Critical Priority',
      enforcedPriority: 'CRITICAL',
      isLifeSafety: true,
      isMissingChild: false,
      isMedicalEmergency: false,
      recommendedDept: routing.departmentName,
      reason: 'Escalated or marked Critical for urgent immediate handling.',
    }
  }

  if (isSevereHazard || category === 'barricade-damage' || category === 'blocked-passage') {
    return {
      urgencyScore: isSevereHazard ? 87 : 82,
      tierCode: 'URGENT_HIGH',
      tierTitle: 'Tier 2 • Crowd & Hazard Control',
      enforcedPriority: existingPriority === 'LOW' ? 'HIGH' : existingPriority || 'HIGH',
      isLifeSafety: false,
      isMissingChild: false,
      isMedicalEmergency: false,
      recommendedDept: routing.departmentName,
      reason: 'Active crowd flow or structural/electrical hazard requiring rapid containment.',
    }
  }

  if (
    category === 'drinking-water-shortage' ||
    category === 'toilet-overflow' ||
    category === 'water-leakage'
  ) {
    return {
      urgencyScore: category === 'drinking-water-shortage' ? 74 : 70,
      tierCode: 'ESSENTIAL_UTILITY',
      tierTitle: 'Tier 3 • Drinking Water & Sanitation Surge',
      enforcedPriority: existingPriority || routing.priority || 'HIGH',
      isLifeSafety: false,
      isMissingChild: false,
      isMedicalEmergency: false,
      recommendedDept: routing.departmentName,
      reason: 'Essential pilgrim hydration or overflowing washroom disruption.',
    }
  }

  if (
    category === 'accessibility-help' ||
    category === 'wheelchair-assistance' ||
    category === 'lighting-electrical' ||
    category === 'garbage-accumulation'
  ) {
    return {
      urgencyScore:
        category === 'wheelchair-assistance' || category === 'accessibility-help' ? 60 : 52,
      tierCode: 'STANDARD',
      tierTitle: 'Tier 4 • Accessibility & Support Queue',
      enforcedPriority: existingPriority || routing.priority || 'MEDIUM',
      isLifeSafety: false,
      isMissingChild: false,
      isMedicalEmergency: false,
      recommendedDept: routing.departmentName,
      reason: 'Standard operational support, mobility aid, lighting, or waste clearance.',
    }
  }

  const basePriority = existingPriority || routing.priority || 'LOW'
  return {
    urgencyScore: basePriority === 'HIGH' ? 68 : basePriority === 'MEDIUM' ? 48 : 30,
    tierCode: 'STANDARD',
    tierTitle: 'Tier 5 • Routine Maintenance Queue',
    enforcedPriority: basePriority,
    isLifeSafety: false,
    isMissingChild: false,
    isMedicalEmergency: false,
    recommendedDept: routing.departmentName,
    reason: 'Routine cleaning, food counter, or minor facility maintenance.',
  }
}

export function sortIncidentsByWorkPriority(incidents = []) {
  return [...incidents].sort((a, b) => {
    const sigA = classifyLifeSafetySignal(a)
    const sigB = classifyLifeSafetySignal(b)
    if (sigB.urgencyScore !== sigA.urgencyScore) {
      return sigB.urgencyScore - sigA.urgencyScore
    }
    const pwA = PRIORITY_WEIGHT[normalizePriority(a.priority)] || 0
    const pwB = PRIORITY_WEIGHT[normalizePriority(b.priority)] || 0
    if (pwB !== pwA) {
      return pwB - pwA
    }
    // Older unresolved emergency/urgent reports wait less when urgency scores tie
    return new Date(a.submittedAt || 0).getTime() - new Date(b.submittedAt || 0).getTime()
  })
}

export function segregateWorksLocally(incidents = [], language = 'en') {
  const sorted = sortIncidentsByWorkPriority(incidents)
  const openItems = []
  const resolved = []

  for (const inc of sorted) {
    const signal = classifyLifeSafetySignal(inc)
    if (signal.tierCode === 'RESOLVED') {
      resolved.push({ incident: inc, signal, rank: null })
    } else {
      openItems.push({ incident: inc, signal, rank: openItems.length + 1 })
    }
  }

  const solveFirst = openItems.filter((x) => x.signal.tierCode === 'SOLVE_1ST')
  const urgentHigh = openItems.filter(
    (x) => x.signal.tierCode === 'URGENT_HIGH' || x.signal.tierCode === 'ESSENTIAL_UTILITY',
  )
  const standardQueue = openItems.filter((x) => x.signal.tierCode === 'STANDARD')

  let summary = ''
  if (language === 'te') {
    summary =
      solveFirst.length > 0
        ? `తక్షణమే మొదట పరిష్కరించాల్సినవి ${solveFirst.length} (తప్పిపోయిన పిల్లలు / వైద్య అత్యవసర సమస్యలు ముందు ఉంచాము).`
        : `${openItems.length} పెండింగ్ పనులను ప్రాధాన్యత క్రమంలో అమర్చాము.`
  } else if (language === 'hi') {
    summary =
      solveFirst.length > 0
        ? `सबसे पहले हल करने योग्य ${solveFirst.length} अति-आवश्यक मामले (लापता बच्चे / चिकित्सा आपातकाल शीर्ष पर रखे गए हैं)।`
        : `${openItems.length} खुले कार्यों को प्राथमिकता के अनुसार क्रमबद्ध किया गया है।`
  } else {
    summary =
      solveFirst.length > 0
        ? `${solveFirst.length} Solve-1st emergency work item(s) prioritized at top (Missing Child / Medical Emergency before routine queue).`
        : `${openItems.length} open work item(s) ordered from highest crowd/utility impact to routine tasks.`
  }

  return {
    items: openItems,
    buckets: { solveFirst, urgentHigh, standardQueue, resolved },
    summary,
  }
}
