import assert from 'node:assert/strict'
import test from 'node:test'
import {
  assignSupervisorToDestination,
  assignSupervisorToIncident,
  getAllSupervisors,
  getDestinationSupervisorAssignments,
  removeSupervisorFromDestination,
  removeSupervisorFromIncident,
} from '../services/assignmentService.js'
import { createIncident, getAllIncidents } from '../services/incidentService.js'
import {
  deleteFeedbackEntry,
  getAllFeedback,
  submitFeedback,
  updateFeedbackEntry,
} from '../services/feedbackService.js'
import { INITIAL_SUPERVISORS } from './mockSeedData.js'

test('Destination supervisor assignments stay independent across assign, change, and remove', () => {
  const supA = INITIAL_SUPERVISORS[0]
  const supB = INITIAL_SUPERVISORS[1]
  const supC = INITIAL_SUPERVISORS[2]

  // Assign distinct destinations
  assignSupervisorToDestination('GH-001', 'Rajahmundry Pushkar Ghat', supA)
  assignSupervisorToDestination('GH-002', 'Gowthami Ghat', supB)
  assignSupervisorToDestination('GH-024', 'Kotilingala Ghat', supC)

  let map = getDestinationSupervisorAssignments()
  assert.equal(map['GH-001']?.supervisorId, supA.id)
  assert.equal(map['GH-002']?.supervisorId, supB.id)
  assert.equal(map['GH-024']?.supervisorId, supC.id)

  // Change GH-002 only -> GH-001 and GH-024 must remain intact
  assignSupervisorToDestination('GH-002', 'Gowthami Ghat', supC)
  map = getDestinationSupervisorAssignments()
  assert.equal(map['GH-002']?.supervisorId, supC.id)
  assert.equal(map['GH-001']?.supervisorId, supA.id)
  assert.equal(map['GH-024']?.supervisorId, supC.id)

  // Remove GH-002 only -> GH-001 and GH-024 must remain intact
  removeSupervisorFromDestination('GH-002')
  map = getDestinationSupervisorAssignments()
  assert.equal(map['GH-002'], undefined)
  assert.equal(map['GH-001']?.supervisorId, supA.id)
  assert.equal(map['GH-024']?.supervisorId, supC.id)
})

test('Incident supervisor assign, reassign, and remove keep other incidents intact', () => {
  const incOne = createIncident({
    ghatCode: 'GH-001',
    ghatName: 'Rajahmundry Pushkar Ghat',
    districtName: 'East Godavari',
    category: 'toilet-cleaning',
    description: 'Clean Block 1',
  })
  const incTwo = createIncident({
    ghatCode: 'GH-024',
    ghatName: 'Kotilingala Ghat',
    districtName: 'East Godavari',
    category: 'drinking-water-shortage',
    description: 'Check water tank 2',
  })

  const supA = INITIAL_SUPERVISORS[0]
  const supB = INITIAL_SUPERVISORS[2]

  assignSupervisorToIncident(incOne.id, supA)
  assignSupervisorToIncident(incTwo.id, supB)

  // Remove supervisor on incOne -> incTwo keeps supB
  const removedOne = removeSupervisorFromIncident(incOne.id)
  assert.equal(removedOne.assignedSupervisorId, null)

  const latestIncTwo = getAllIncidents().find((i) => i.id === incTwo.id)
  assert.equal(latestIncTwo.assignedSupervisorId, supB.id)

  const sups = getAllSupervisors()
  assert.ok(sups.every((s) => (s.pendingTasks || 0) >= 0))
})

test('Feedback system stores and manages feedback independently of Incident Reporting', () => {
  const beforeIncidentCount = getAllIncidents().length

  const created = submitFeedback({
    type: 'SUGGESTION',
    rating: 5,
    locationHint: 'Gowthami Ghat',
    subject: 'Shaded benches suggestion',
    message: 'Adding more shaded seating near elders ramp will help visitors.',
    submittedByName: 'Lakshmi Devi',
  })

  assert.ok(created.feedbackCode.startsWith('FB-2027-'))
  assert.equal(created.status, 'NEW')
  assert.equal(getAllIncidents().length, beforeIncidentCount)

  const reviewed = updateFeedbackEntry(created.id, {
    status: 'RESOLVED',
    adminNotes: 'Added to Zone B shelter plan.',
    actorName: 'Coordinator',
  })
  assert.equal(reviewed.status, 'RESOLVED')
  assert.equal(reviewed.adminNotes, 'Added to Zone B shelter plan.')

  assert.equal(deleteFeedbackEntry(created.id), true)
  assert.equal(
    getAllFeedback().some((f) => f.id === created.id),
    false,
  )
})
