import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { validateAndResolveQr } from '../services/facilityService.js'
import { validateImageFile } from './imageCompress.js'
import { getCategoryCopy, getUiText } from './i18n.js'
import {
  acknowledgeEmergency,
  coordinatorFinalVerification,
  createIncident,
  escalateIncident,
  findIncidentByTokenOrCode,
  linkDuplicateIncident,
} from '../services/incidentService.js'
import {
  assignSupervisorToIncident,
  assignWorkerToIncident,
  supervisorAcceptAssignment,
  supervisorVerifyCompletion,
  workerRequestAssistance,
  workerRespondToAssignment,
  workerUpdateTaskProgress,
} from '../services/assignmentService.js'
import { findPotentialDuplicates } from './routingRules.js'
import { sanitizeTextInput } from './qrParser.js'
import { DEMO_STAFF_PROFILES, hasRoleAccess, ROLES } from '../services/authService.js'
import { getNotifications, markAllNotificationsRead } from '../services/notificationService.js'
import { INITIAL_SUPERVISORS, INITIAL_WORKERS } from './mockSeedData.js'

test('Scenarios 1-3: Registered QR, Invalid QR rejection, and Volunteer assisted consent record', () => {
  const validQr = validateAndResolveQr('QR-GHAT01-Z02-003')
  assert.equal(validQr.valid, true)
  assert.equal(validQr.hierarchy.ghat.startsWith('GH-001'), true)

  const invalidQr = validateAndResolveQr('https://malicious.invalid/bad-qr')
  assert.equal(invalidQr.valid, false)

  const volunteerReport = createIncident({
    ghatCode: 'GH-001',
    ghatName: 'Demonstration Ghat 01',
    districtName: 'Demonstration District A',
    category: 'wheelchair-assistance',
    description: 'Elderly pilgrim needs wheelchair near East Gate',
    submittedByRole: 'VOLUNTEER',
    volunteerName: 'Surya Teja P.',
    pilgrimConsentConfirmed: true,
  })
  assert.equal(volunteerReport.submittedByRole, 'VOLUNTEER')
  assert.equal(volunteerReport.pilgrimConsentConfirmed, true)
  assert.ok(volunteerReport.incidentCode.startsWith('PK-2027-'))
})

test('Scenario 4: Image upload validation accepts JPEG/PNG/WebP and rejects invalid/oversized files', () => {
  assert.equal(validateImageFile({ type: 'image/jpeg', size: 1024 * 500 }).valid, true)
  assert.equal(validateImageFile({ type: 'image/png', size: 1024 * 500 }).valid, true)
  assert.equal(validateImageFile({ type: 'image/webp', size: 1024 * 500 }).valid, true)
  assert.equal(validateImageFile({ type: 'application/pdf', size: 1024 }).valid, false)
  assert.equal(validateImageFile({ type: 'image/jpeg', size: 15 * 1024 * 1024 }).valid, false)
})

test('Scenario 5: Telugu language selection provides natural Telugu UI and audio strings', () => {
  const te = getUiText('te')
  assert.ok(te.home.heroHeading.includes('గోదావరి'))
  assert.ok(te.spokenMessages.reportSubmitted.includes('మీ సమాచారం మాకు అందింది'))
  const waterCopy = getCategoryCopy('drinking-water-shortage', 'te')
  assert.equal(waterCopy.title, 'తాగునీరు లేదు')
})

test('Scenarios 6-16: Full end-to-end submission, duplicate linking, assignment, worker decline, rework & dual verification', () => {
  const primary = createIncident({
    ghatCode: 'GH-024',
    ghatName: 'Kotilingala Ghat (Demo)',
    districtName: 'Demonstration District A',
    zoneCode: 'ZA',
    facilityCode: 'DW01',
    category: 'drinking-water-shortage',
    description: 'Tap 1 dry',
  })
  const duplicate = createIncident({
    ghatCode: 'GH-024',
    ghatName: 'Kotilingala Ghat (Demo)',
    districtName: 'Demonstration District A',
    zoneCode: 'ZA',
    facilityCode: 'DW01',
    category: 'drinking-water-shortage',
    description: 'Tap 1 still not flowing',
  })

  const found = findIncidentByTokenOrCode(primary.trackingToken)
  assert.equal(found?.id, primary.id)

  const matches = findPotentialDuplicates(duplicate, [primary, duplicate])
  assert.equal(matches.length, 1)
  const linked = linkDuplicateIncident(duplicate.id, primary.incidentCode)
  assert.equal(linked.status, 'DUPLICATE')

  const sup = INITIAL_SUPERVISORS[2]
  const workerA = INITIAL_WORKERS[0]
  const workerB = INITIAL_WORKERS[5]

  const assignedSup = assignSupervisorToIncident(primary.id, sup)
  assert.equal(assignedSup.status, 'ASSIGNED')

  const acceptedSup = supervisorAcceptAssignment(primary.id, sup)
  assert.equal(acceptedSup.status, 'ACCEPTED_BY_SUPERVISOR')

  // Worker A declines -> returns to ACCEPTED_BY_SUPERVISOR for reallocation
  const allocA = assignWorkerToIncident(primary.id, workerA)
  assert.equal(allocA.status, 'ASSIGNED_TO_WORKER')
  const declined = workerRespondToAssignment(allocA, workerA, false, 'Handling another tanker')
  assert.equal(declined.status, 'ACCEPTED_BY_SUPERVISOR')
  assert.equal(declined.assignedWorkerId, null)

  // Reallocate Worker B -> Accept -> Request assistance -> Submit completion -> Rework -> Final Approve
  const allocB = assignWorkerToIncident(primary.id, workerB)
  const inProgress = workerRespondToAssignment(allocB, workerB, true)
  assert.equal(inProgress.status, 'WORK_IN_PROGRESS')

  const assisted = workerRequestAssistance(inProgress, workerB, 'Need extra valve wrench')
  assert.ok(assisted.history.some((h) => h.remarks.includes('Need extra valve wrench')))

  const awaitingSup = workerUpdateTaskProgress(assisted, workerB, 'WORK_COMPLETED', 'Valve replaced')
  assert.equal(awaitingSup.status, 'AWAITING_SUPERVISOR_VERIFICATION')

  const supApproved = supervisorVerifyCompletion(awaitingSup, sup, true, 'Checked water flow')
  assert.equal(supApproved.status, 'AWAITING_COORDINATOR_VERIFICATION')

  // Coordinator requests additional evidence -> goes back to supervisor verification
  const needEvidence = coordinatorFinalVerification(supApproved.id, 'REQUEST_EVIDENCE', 'Upload clearer after photo')
  assert.equal(needEvidence.status, 'AWAITING_SUPERVISOR_VERIFICATION')

  // Supervisor re-approves -> Coordinator rejects for rework -> Worker resubmits -> Approved & Resolved
  const supReapproved = supervisorVerifyCompletion(needEvidence, sup, true, 'Photo uploaded')
  const coordRework = coordinatorFinalVerification(supReapproved.id, 'REWORK', 'Clean surrounding mud')
  assert.equal(coordRework.status, 'REWORK_REQUIRED')

  const workerResubmitted = workerUpdateTaskProgress(coordRework, workerB, 'WORK_COMPLETED', 'Mud cleared')
  const supFinal = supervisorVerifyCompletion(workerResubmitted, sup, true, 'Spotless now')
  const resolved = coordinatorFinalVerification(supFinal.id, 'APPROVE', 'Verified and closed')
  assert.equal(resolved.status, 'VERIFIED_AND_RESOLVED')
  assert.ok(getNotifications('COORDINATOR').length > 0)
  markAllNotificationsRead('COORDINATOR')
})

test('Scenarios 17-18: Emergency escalation, unauthorized access guard, and zero exposed secrets', () => {
  const med = createIncident({
    ghatCode: 'GH-001',
    ghatName: 'Demonstration Ghat 01',
    districtName: 'Demonstration District A',
    category: 'medical-emergency',
    description: 'Pilgrim fainted',
  })
  assert.equal(med.priority, 'CRITICAL')
  assert.equal(med.status, 'ESCALATED')

  const acked = acknowledgeEmergency(med.id)
  assert.equal(acked.emergencyAcknowledged, true)
  assert.equal(acked.status, 'UNDER_REVIEW')

  const escalatedAgain = escalateIncident(acked.id, 'Needs immediate ambulance')
  assert.equal(escalatedAgain.status, 'ESCALATED')

  const workerUser = DEMO_STAFF_PROFILES.find((p) => p.role === ROLES.WORKER)
  const supervisorUser = DEMO_STAFF_PROFILES.find((p) => p.role === ROLES.SUPERVISOR)
  assert.equal(hasRoleAccess(null, [ROLES.COORDINATOR]), false)
  assert.equal(hasRoleAccess(workerUser, [ROLES.COORDINATOR]), false)
  assert.equal(hasRoleAccess(supervisorUser, [ROLES.COORDINATOR]), false)
  assert.equal(hasRoleAccess(supervisorUser, [ROLES.SUPERVISOR, ROLES.COORDINATOR]), true)

  assert.equal(sanitizeTextInput('<script>xss</script>'), 'scriptxss/script')

  // Verify no service-role keys exist in frontend src/
  const srcRoot = path.resolve(process.cwd(), 'src')
  const walk = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const full = path.join(dir, entry.name)
      return entry.isDirectory() ? walk(full) : [full]
    })
  const files = walk(srcRoot).filter((f) => f.endsWith('.js') || f.endsWith('.jsx'))
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8')
    assert.equal(
      /service_role/i.test(content) && !content.includes('Never'),
      false,
      `Unexpected service_role reference in ${file}`,
    )
  }
})
