import assert from 'node:assert/strict'
import test from 'node:test'
import {
  parseQrIdentifier,
  normalizeGhatCode,
  buildLocationQrUrl,
  buildRegisteredPointQrUrl,
  getConfiguredQrBaseUrl,
  validateQrTargetUrl,
  sanitizeTextInput,
} from './qrParser.js'
import {
  findPotentialDuplicates,
  findRecurringHotspots,
  normalizePriority,
  rankSupervisorsForIncident,
  rankWorkersForIncident,
  suggestRoutingForCategory,
} from './routingRules.js'
import {
  validateAndResolveQr,
  registerQrLocation,
  listAllRegisteredQrLocations,
  setQrLocationActive,
  deleteCustomQrLocation,
  checkDuplicateGhatId,
  generateUniqueAreaId,
} from '../services/facilityService.js'
import { DEMO_STAFF_PROFILES, hasRoleAccess, ROLES } from '../services/authService.js'
import {
  assignSupervisorToIncident,
  assignWorkerToIncident,
  supervisorAcceptAssignment,
  supervisorVerifyCompletion,
  workerRespondToAssignment,
  workerUpdateTaskProgress,
} from '../services/assignmentService.js'
import { coordinatorFinalVerification, createIncident } from '../services/incidentService.js'
import { INITIAL_SUPERVISORS, INITIAL_WORKERS } from './mockSeedData.js'

test('parseQrIdentifier parses ghat, facility, and demo point QR codes and rejects invalid text', () => {
  const ghat = parseQrIdentifier('gh-24')
  assert.equal(ghat.valid, true)
  assert.equal(ghat.ghatCode, 'GH-024')
  assert.equal(ghat.targetType, 'ghat')

  const facility = parseQrIdentifier('GH-024-ZA-W01')
  assert.equal(facility.valid, true)
  assert.equal(facility.ghatCode, 'GH-024')
  assert.equal(facility.targetType, 'facility')
  assert.equal(facility.facilitySuffix, 'W01')

  const demoPoint = parseQrIdentifier('https://pushkaralu.app/ghat/QR-GHAT01-Z02-003')
  assert.equal(demoPoint.valid, true)
  assert.equal(demoPoint.targetType, 'qr-point')
  assert.equal(demoPoint.qrIdentifier, 'QR-GHAT01-Z02-003')

  const customUrl = buildLocationQrUrl('Kotilingala Ghat Zone A Water Tap 02', 'GH-024', 'https://pushkaralu.app')
  const parsedCustom = parseQrIdentifier(customUrl)
  assert.equal(parsedCustom.valid, true)
  assert.equal(parsedCustom.targetType, 'custom-location')
  assert.equal(parsedCustom.ghatCode, 'GH-024')
  assert.equal(parsedCustom.customLocation, 'Kotilingala Ghat Zone A Water Tap 02')

  const customUrlTwo = buildLocationQrUrl('Kotilingala Ghat Zone A Water Tap 03', 'GH-024', 'https://pushkaralu.app')
  const parsedCustomTwo = parseQrIdentifier(customUrlTwo)
  assert.notEqual(customUrl, customUrlTwo)
  assert.notEqual(parsedCustom.qrIdentifier, parsedCustomTwo.qrIdentifier)

  // Invalid / out-of-range / arbitrary freeform QR text must be rejected
  assert.equal(parseQrIdentifier('GH-999').valid, false)
  assert.equal(parseQrIdentifier('random invalid qr text').valid, false)
  assert.equal(normalizeGhatCode('GH-999'), null)
  assert.equal(sanitizeTextInput('<script>alert(1)</script> Hello '), 'scriptalert(1)/script Hello')
})

test('validateAndResolveQr resolves District -> Ghat -> Zone -> QR Point and rejects unregistered QRs', () => {
  const validDemo = validateAndResolveQr('QR-GHAT01-Z02-003')
  assert.equal(validDemo.valid, true)
  assert.equal(validDemo.hierarchy.district, 'Demonstration District A (East Godavari)')
  assert.equal(validDemo.hierarchy.ghat.startsWith('GH-001'), true)
  assert.equal(validDemo.hierarchy.zone, 'Z02 — Sanitation Zone 02')
  assert.equal(validDemo.hierarchy.reportingPoint, 'Sanitation & Washroom Block 03')
  assert.equal(validDemo.hierarchy.isDemoData, true)

  const unregistered = validateAndResolveQr('QR-UNKNOWN-999')
  assert.equal(unregistered.valid, false)

  const created = registerQrLocation({
    districtName: 'Demonstration District A',
    ghatCode: 'GH-002',
    zoneCode: 'Z01',
    zoneName: 'Zone A',
    reportingPointName: 'New Drinking Water Stand 09',
  })
  assert.ok(created.qrIdentifier.startsWith('QR-GHAT002-Z01-'))
})

test('suggestRoutingForCategory maps categories to right departments and priority', () => {
  const med = suggestRoutingForCategory('medical-emergency')
  assert.equal(med.departmentCode, 'MEDICAL')
  assert.equal(med.priority, 'CRITICAL')
  assert.equal(med.isEmergency, true)

  const water = suggestRoutingForCategory('drinking-water-shortage')
  assert.equal(water.departmentCode, 'WATER')
  assert.equal(water.priority, 'HIGH')
  assert.equal(water.isEmergency, false)

  assert.equal(normalizePriority('P0'), 'CRITICAL')
  assert.equal(normalizePriority('P3'), 'LOW')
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

test('rankSupervisorsForIncident prioritizes matching department, ghat, and lower workload', () => {
  const ranked = rankSupervisorsForIncident(
    { ghatCode: 'GH-024', category: 'drinking-water-shortage', departmentCode: 'WATER' },
    INITIAL_SUPERVISORS,
  )
  assert.equal(ranked[0].id, 'sup-03')
  assert.ok(ranked[0].departmentCodes.includes('WATER'))
})

test('hasRoleAccess enforces coordinator vs unauthorized worker/null permissions', () => {
  const coordinator = DEMO_STAFF_PROFILES.find((p) => p.role === ROLES.COORDINATOR)
  const worker = DEMO_STAFF_PROFILES.find((p) => p.role === ROLES.WORKER)

  assert.equal(hasRoleAccess(null, [ROLES.COORDINATOR]), false)
  assert.equal(hasRoleAccess(worker, [ROLES.COORDINATOR]), false)
  assert.equal(hasRoleAccess(coordinator, [ROLES.COORDINATOR]), true)
})

test('worker completion never auto-resolves and routes to AWAITING_SUPERVISOR_VERIFICATION', () => {
  const created = createIncident({
    ghatCode: 'GH-001',
    ghatName: 'Demonstration Ghat 01',
    districtName: 'Demonstration District A',
    category: 'drinking-water-shortage',
    description: 'Water tap dry',
  })
  const supervisor = INITIAL_SUPERVISORS[0]
  const worker = INITIAL_WORKERS[0]

  const assignedSup = assignSupervisorToIncident(created.id, supervisor)
  assert.equal(assignedSup.status, 'ASSIGNED')

  const acceptedSup = supervisorAcceptAssignment(created.id, supervisor)
  assert.equal(acceptedSup.status, 'ACCEPTED_BY_SUPERVISOR')

  const assignedWorker = assignWorkerToIncident(created.id, worker)
  assert.equal(assignedWorker.status, 'ASSIGNED_TO_WORKER')

  const started = workerRespondToAssignment(assignedWorker, worker, true)
  assert.equal(started.status, 'WORK_IN_PROGRESS')

  // Even if 'RESOLVED' is passed, assignmentService enforces Supervisor Verification first
  const completed = workerUpdateTaskProgress(started, worker, 'RESOLVED', 'Tap fixed', {
    beforePhotoUrl: 'data:image/jpeg;base64,before',
    afterPhotoUrl: 'data:image/jpeg;base64,after',
  })
  assert.equal(completed.status, 'AWAITING_SUPERVISOR_VERIFICATION')
  assert.notEqual(completed.status, 'VERIFIED_AND_RESOLVED')
  assert.equal(completed.afterPhotoUrl, 'data:image/jpeg;base64,after')

  // Supervisor rejects once -> REWORK_REQUIRED
  const rework = supervisorVerifyCompletion(completed, supervisor, false, 'Still leaking slightly')
  assert.equal(rework.status, 'REWORK_REQUIRED')
  assert.equal(rework.reworkReason, 'Still leaking slightly')

  // Worker re-submits -> Supervisor approves -> Coordinator approves -> VERIFIED_AND_RESOLVED
  const resubmitted = workerUpdateTaskProgress(rework, worker, 'WORK_COMPLETED', 'Pipe sealed')
  assert.equal(resubmitted.status, 'AWAITING_SUPERVISOR_VERIFICATION')

  const supApproved = supervisorVerifyCompletion(resubmitted, supervisor, true, 'Verified cleanly')
  assert.equal(supApproved.status, 'AWAITING_COORDINATOR_VERIFICATION')

  const coordResolved = coordinatorFinalVerification(
    supApproved.id,
    'APPROVE',
    'Approved and closed',
    'Anand Kumar',
  )
  assert.equal(coordResolved.status, 'VERIFIED_AND_RESOLVED')
  assert.ok(coordResolved.resolvedAt)
  assert.equal(coordResolved.verificationRecords.length, 3)
})

test('findRecurringHotspots identifies zones with 2+ incidents in same category', () => {
  const hotspots = findRecurringHotspots([
    { incidentCode: 'PK-1', ghatCode: 'GH-024', zoneCode: 'ZA', category: 'toilet-cleaning', status: 'SUBMITTED' },
    { incidentCode: 'PK-2', ghatCode: 'GH-024', zoneCode: 'ZA', category: 'toilet-cleaning', status: 'WORK_IN_PROGRESS' },
    { incidentCode: 'PK-3', ghatCode: 'GH-001', zoneCode: 'ZB', category: 'water-leakage', status: 'SUBMITTED' },
  ])
  assert.equal(hotspots.length, 1)
  assert.equal(hotspots[0].ghatCode, 'GH-024')
  assert.equal(hotspots[0].count, 2)
})

test('rankWorkersForIncident puts matching available department worker first', () => {
  const ranked = rankWorkersForIncident(
    { ghatCode: 'GH-024', zoneCode: 'ZA', category: 'drinking-water-shortage' },
    INITIAL_WORKERS,
  )
  assert.equal(ranked[0].departmentCode, 'WATER')
  assert.equal(ranked[0].availabilityStatus, 'Available')
})

test('Unified Location QR Manager: deduplication, status toggling, deletion, and production non-localhost URL enforcement', () => {
  const firstSave = registerQrLocation({
    districtId: 'dist-eg',
    districtName: 'Demonstration District A (East Godavari)',
    ghatCode: 'GH-003',
    zoneCode: 'Z04',
    zoneName: 'Zone D',
    reportingPointName: 'Medical Booth South 07',
  })
  const secondSave = registerQrLocation({
    districtId: 'dist-eg',
    districtName: 'Demonstration District A (East Godavari)',
    ghatCode: 'GH-003',
    zoneCode: 'Z04',
    zoneName: 'Zone D',
    reportingPointName: 'Medical Booth South 07',
  })
  assert.equal(firstSave.qrIdentifier, secondSave.qrIdentifier)
  const matching = listAllRegisteredQrLocations().filter(
    (item) => item.qrIdentifier === firstSave.qrIdentifier,
  )
  assert.equal(matching.length, 1)

  // Deactivating marks QR invalid when scanned; reactivating restores validity
  setQrLocationActive(firstSave.qrIdentifier, false)
  assert.equal(validateAndResolveQr(firstSave.qrIdentifier).valid, false)
  setQrLocationActive(firstSave.qrIdentifier, true)
  assert.equal(validateAndResolveQr(firstSave.qrIdentifier).valid, true)

  // Deleting custom entry succeeds while seeded demo entries remain protected
  assert.equal(deleteCustomQrLocation(firstSave.qrIdentifier), true)
  assert.equal(deleteCustomQrLocation('QR-GHAT01-Z02-003'), false)

  // Production URL generation never emits localhost
  const prodBase = getConfiguredQrBaseUrl('http://localhost:5173', { isProd: true })
  assert.equal(prodBase.includes('localhost'), false)
  const prodUrl = buildRegisteredPointQrUrl('QR-GHAT01-Z02-003', 'http://localhost:5173', {
    isProd: true,
  })
  assert.equal(prodUrl.includes('localhost'), false)
  assert.equal(validateQrTargetUrl(prodUrl, { requireNonLocalhost: true }).valid, true)
  assert.equal(
    validateQrTargetUrl('http://localhost:5173/ghat/QR-GHAT01-Z02-003', {
      requireNonLocalhost: true,
    }).valid,
    false,
  )

  // Manual arbitrary Ghat ID & Ghat Name + duplicate Ghat ID collision detection
  assert.throws(() =>
    registerQrLocation({ ghatCode: '   ', ghatName: 'Valid Ghat', reportingPointName: 'Tap 1' }),
  )
  assert.throws(() =>
    registerQrLocation({ ghatCode: 'RJY-09', ghatName: '   ', reportingPointName: 'Tap 1' }),
  )

  const customManual = registerQrLocation({
    districtId: 'dist-eg',
    districtName: 'Demonstration District A (East Godavari)',
    ghatCode: '  rjy-north-09  ',
    ghatName: '  Rajahmundry North Ferry Ghat  ',
    zoneCode: 'Z05',
    zoneName: 'Ferry Zone',
    reportingPointName: 'Boarding Ramp Water Station',
  })
  assert.equal(customManual.ghatCode, 'RJY-NORTH-09')
  assert.equal(customManual.ghatName, 'Rajahmundry North Ferry Ghat')

  const resolvedCustom = validateAndResolveQr(customManual.qrIdentifier)
  assert.equal(resolvedCustom.valid, true)
  assert.equal(resolvedCustom.ghat.ghatCode, 'RJY-NORTH-09')
  assert.equal(resolvedCustom.ghat.name, 'Rajahmundry North Ferry Ghat')

  const conflictCheck = checkDuplicateGhatId('RJY-NORTH-09', 'Different Conflicting Ghat')
  assert.equal(conflictCheck.exists, true)
  assert.equal(conflictCheck.conflict, true)
  assert.equal(conflictCheck.existingGhatName, 'Rajahmundry North Ferry Ghat')

  const sameGhatCheck = checkDuplicateGhatId('RJY-NORTH-09', 'Rajahmundry North Ferry Ghat')
  assert.equal(sameGhatCheck.exists, true)
  assert.equal(sameGhatCheck.conflict, false)

  deleteCustomQrLocation(customManual.qrIdentifier)
})

test('generateUniqueAreaId avoids collisions and resolves cross-device area QR URLs cleanly', () => {
  // Even for similar/same requested area name, sequential IDs do not collide
  const firstAreaId = generateUniqueAreaId('Kovvur North Bathing Area')
  assert.equal(firstAreaId.startsWith('AREA-'), true)
  assert.equal(checkDuplicateGhatId(firstAreaId, 'Kovvur North Bathing Area').conflict, false)

  const reg1 = registerQrLocation({
    ghatCode: firstAreaId,
    ghatName: 'Kovvur North Bathing Area',
    zoneCode: 'Z01',
    zoneName: 'Zone A',
    reportingPointName: 'Main Drinking Water Tap',
  })

  const secondAreaId = generateUniqueAreaId('Kovvur North Bathing Area')
  assert.notEqual(secondAreaId, firstAreaId)
  assert.equal(checkDuplicateGhatId(secondAreaId, 'Kovvur North Bathing Area').conflict, false)

  const reg2 = registerQrLocation({
    ghatCode: secondAreaId,
    ghatName: 'Kovvur North Bathing Area Gate 2',
    zoneCode: 'Z02',
    zoneName: 'Zone B',
    reportingPointName: 'East Entrance Drinking Tap',
  })
  assert.notEqual(reg1.qrIdentifier, reg2.qrIdentifier)

  // Cross-device fallback: delete local storage entry (simulating fresh phone/device)
  // and verify the full generated QR URL still resolves cleanly via embedded query metadata
  const fullGeneratedUrl = buildRegisteredPointQrUrl(reg1.qrIdentifier, 'https://pushkaralu-connect.demo', {
    ghatCode: reg1.ghatCode,
    ghatName: reg1.ghatName,
    location: reg1.reportingPointName,
  })
  assert.equal(deleteCustomQrLocation(reg1.qrIdentifier), true)

  const bareUnknown = validateAndResolveQr(reg1.qrIdentifier)
  assert.equal(bareUnknown.valid, false)

  const crossDeviceResolved = validateAndResolveQr(fullGeneratedUrl)
  assert.equal(crossDeviceResolved.valid, true)
  assert.equal(crossDeviceResolved.ghat.ghatCode, reg1.ghatCode)
  assert.equal(crossDeviceResolved.ghat.name, 'Kovvur North Bathing Area')
  assert.equal(crossDeviceResolved.hierarchy.reportingPoint, 'Main Drinking Water Tap')

  // Custom area /report?location=...&ghat=AREA-... URL also parses & resolves
  const locUrl = buildLocationQrUrl('Holding Shed 4', secondAreaId, 'https://pushkaralu-connect.demo')
  const locResolved = validateAndResolveQr(locUrl)
  assert.equal(locResolved.valid, true)
  assert.equal(locResolved.ghat.ghatCode, secondAreaId)

  // Explicitly deactivated QR remains rejected even with embedded metadata
  setQrLocationActive(reg2.qrIdentifier, false)
  const disabledUrl = buildRegisteredPointQrUrl(reg2.qrIdentifier, 'https://pushkaralu-connect.demo', {
    ghatCode: reg2.ghatCode,
    ghatName: reg2.ghatName,
    location: reg2.reportingPointName,
  })
  assert.equal(validateAndResolveQr(disabledUrl).valid, false)

  deleteCustomQrLocation(reg2.qrIdentifier)
})
