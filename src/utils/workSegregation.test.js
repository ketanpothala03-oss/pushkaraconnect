import assert from 'node:assert/strict'
import test from 'node:test'
import { createIncident } from '../services/incidentService.js'
import { segregateWorksWithAi } from '../services/aiAssistService.js'
import {
  classifyLifeSafetySignal,
  segregateWorksLocally,
  sortIncidentsByWorkPriority,
} from './workSegregation.js'

test('Missing child and medical emergencies always rank #1 Solve First above routine tasks', () => {
  const works = [
    {
      id: 'w-clean',
      incidentCode: 'PK-100',
      category: 'toilet-cleaning',
      priority: 'LOW',
      status: 'SUBMITTED',
      ghatCode: 'GH-003',
      description: 'Washroom floor needs mopping near exit',
      submittedAt: '2026-12-10T01:00:00Z',
    },
    {
      id: 'w-water',
      incidentCode: 'PK-101',
      category: 'drinking-water-shortage',
      priority: 'HIGH',
      status: 'SUBMITTED',
      ghatCode: 'GH-002',
      description: 'Drinking water tap dry at Zone B',
      submittedAt: '2026-12-10T02:00:00Z',
    },
    {
      id: 'w-med',
      incidentCode: 'PK-102',
      category: 'medical-emergency',
      priority: 'CRITICAL',
      status: 'ESCALATED',
      ghatCode: 'GH-001',
      description: 'Elderly pilgrim fainted near main bathing steps',
      submittedAt: '2026-12-10T03:00:00Z',
    },
    {
      id: 'w-child',
      incidentCode: 'PK-103',
      category: 'infrastructure-repair',
      priority: 'LOW',
      status: 'SUBMITTED',
      ghatCode: 'GH-004',
      description: 'A 6 year old child missed from parents near Gate 2',
      submittedAt: '2026-12-10T04:00:00Z',
    },
  ]

  const ordered = sortIncidentsByWorkPriority(works)
  assert.equal(ordered[0].incidentCode, 'PK-103')
  assert.equal(ordered[1].incidentCode, 'PK-102')
  assert.equal(ordered[2].incidentCode, 'PK-101')
  assert.equal(ordered[3].incidentCode, 'PK-100')

  const childSignal = classifyLifeSafetySignal(works[3])
  assert.equal(childSignal.isMissingChild, true)
  assert.equal(childSignal.enforcedPriority, 'CRITICAL')
  assert.equal(childSignal.tierCode, 'SOLVE_1ST')
  assert.equal(childSignal.urgencyScore, 100)
})

test('Telugu and Hindi missing child or medical descriptions escalate to CRITICAL', () => {
  const teChild = classifyLifeSafetySignal({
    category: 'accessibility-help',
    description: 'మా చిన్న పిల్లవాడు కనిపించడం లేదు సహాయం చేయండి',
  })
  assert.equal(teChild.isMissingChild, true)
  assert.equal(teChild.enforcedPriority, 'CRITICAL')

  const hiMedical = classifyLifeSafetySignal({
    category: 'infrastructure-repair',
    description: 'घाट पर एक व्यक्ति बेहोश हो गया है एम्बुलेंस चाहिए',
  })
  assert.equal(hiMedical.isMedicalEmergency, true)
  assert.equal(hiMedical.enforcedPriority, 'CRITICAL')
})

test('segregateWorksLocally and createIncident preserve life-safety buckets & escalation', async () => {
  const childInc = createIncident({
    ghatCode: 'GH-001',
    ghatName: 'Rajahmundry Pushkar Ghat',
    districtName: 'East Godavari',
    category: 'accessibility-help',
    priority: 'CRITICAL',
    description: 'Child missed near Zone B holding area',
  })
  assert.equal(childInc.priority, 'CRITICAL')
  assert.equal(childInc.status, 'ESCALATED')

  const localSeg = segregateWorksLocally([
    {
      id: 'w-done',
      incidentCode: 'PK-900',
      category: 'medical-emergency',
      priority: 'CRITICAL',
      status: 'VERIFIED_AND_RESOLVED',
      ghatCode: 'GH-001',
      description: 'Resolved emergency',
    },
    childInc,
    {
      id: 'w-garbage',
      incidentCode: 'PK-901',
      category: 'garbage-accumulation',
      priority: 'MEDIUM',
      status: 'SUBMITTED',
      ghatCode: 'GH-005',
      description: 'Dustbin full',
    },
  ])
  assert.equal(localSeg.buckets.solveFirst.length, 1)
  assert.equal(localSeg.buckets.solveFirst[0].incident.incidentCode, childInc.incidentCode)
  assert.equal(localSeg.buckets.resolved.length, 1)

  const aiSeg = await segregateWorksWithAi({
    incidents: localSeg.items.map((x) => x.incident),
    language: 'en',
  })
  assert.equal(aiSeg.items[0].incident.incidentCode, childInc.incidentCode)
})
