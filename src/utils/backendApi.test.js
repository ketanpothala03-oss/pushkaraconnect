import assert from 'node:assert/strict'
import test from 'node:test'
import authHandler from '../../api/auth.js'
import healthHandler from '../../api/health.js'
import qrHandler from '../../api/qr.js'
import photoHandler from '../../api/photo.js'
import incidentsHandler from '../../api/incidents.js'
import feedbackHandler from '../../api/feedback.js'

const ORIGIN = 'https://pushkaralu.test'

// Configure isolated test-only authority signing secret & role passcodes
process.env.AUTH_SESSION_SECRET = 'test-hmac-secret-pushkaralu-2027-isolated'
process.env.STAFF_COORDINATOR_PIN = 'TEST-COORD-1111'
process.env.STAFF_SUPERVISOR_PIN = 'TEST-SUP-2222'
process.env.STAFF_WORKER_PIN = 'TEST-WRK-3333'
process.env.STAFF_VOLUNTEER_PIN = 'TEST-VOL-4444'

async function loginAs(role, passcode) {
  const res = await authHandler.fetch(
    new Request(`${ORIGIN}/api/auth`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role, passcode }),
    }),
  )
  return { status: res.status, data: await res.json() }
}

test('Authority login rejects bad PINs and enforces Bearer session access on controller APIs', async () => {
  const wrong = await loginAs('COORDINATOR', 'WRONG-PIN-000')
  assert.equal(wrong.status, 401)
  assert.equal(wrong.data.ok, false)

  const coordLogin = await loginAs('COORDINATOR', 'TEST-COORD-1111')
  assert.equal(coordLogin.status, 200)
  assert.equal(coordLogin.data.ok, true)
  assert.ok(coordLogin.data.token)
  assert.equal(coordLogin.data.user.role, 'COORDINATOR')

  const verifyRes = await authHandler.fetch(
    new Request(`${ORIGIN}/api/auth`, {
      headers: { Authorization: `Bearer ${coordLogin.data.token}` },
    }),
  )
  assert.equal(verifyRes.status, 200)

  // Unauthenticated access to controller endpoints must fail with 401
  const anonOps = await incidentsHandler.fetch(new Request(`${ORIGIN}/api/incidents`))
  assert.equal(anonOps.status, 401)

  const anonQrPost = await qrHandler.fetch(
    new Request(`${ORIGIN}/api/qr`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ghatCode: 'AREA-1', ghatName: 'X', reportingPointName: 'Y' }),
    }),
  )
  assert.equal(anonQrPost.status, 401)

  const anonFeedbackList = await feedbackHandler.fetch(new Request(`${ORIGIN}/api/feedback`))
  assert.equal(anonFeedbackList.status, 401)

  // Worker role cannot mutate Coordinator QR registry or destination supervisor map (403 Forbidden)
  const workerLogin = await loginAs('WORKER', 'TEST-WRK-3333')
  assert.equal(workerLogin.status, 200)
  const workerQrPost = await qrHandler.fetch(
    new Request(`${ORIGIN}/api/qr`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${workerLogin.data.token}`,
      },
      body: JSON.stringify({ ghatCode: 'AREA-1', ghatName: 'X', reportingPointName: 'Y' }),
    }),
  )
  assert.equal(workerQrPost.status, 403)
})

test('Vercel backend /api/health reports operational status cleanly', async () => {
  const res = await healthHandler.fetch(new Request(`${ORIGIN}/api/health`))
  assert.equal(res.status, 200)
  const json = await res.json()
  assert.equal(json.ok, true)
  assert.equal(json.service, 'pushkaralu-connect-api')
})

test('Vercel backend /api/qr allows public GET lookup and authority-only POST/PATCH/DELETE', async () => {
  const { data: auth } = await loginAs('COORDINATOR', 'TEST-COORD-1111')
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${auth.token}`,
  }

  const createRes = await qrHandler.fetch(
    new Request(`${ORIGIN}/api/qr`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        ghatCode: 'AREA-SERVER-01',
        ghatName: 'Kovvur Server Ghat',
        zoneCode: 'Z01',
        zoneName: 'Zone A',
        reportingPointName: 'Main Water Fountain',
      }),
    }),
  )
  assert.equal(createRes.status, 201)
  const created = await createRes.json()
  assert.equal(created.ok, true)
  const qrId = created.entry.qrIdentifier

  // Public GET lookup still works without login for pilgrims scanning QRs
  const lookupRes = await qrHandler.fetch(
    new Request(`${ORIGIN}/api/qr?id=${encodeURIComponent(qrId)}`),
  )
  assert.equal(lookupRes.status, 200)
  const lookup = await lookupRes.json()
  assert.equal(lookup.entry.ghatName, 'Kovvur Server Ghat')
  assert.equal(lookup.entry.active, true)

  const patchRes = await qrHandler.fetch(
    new Request(`${ORIGIN}/api/qr`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ qrIdentifier: qrId, active: false }),
    }),
  )
  assert.equal(patchRes.status, 200)
  const lookupDisabled = await (
    await qrHandler.fetch(new Request(`${ORIGIN}/api/qr?id=${encodeURIComponent(qrId)}`))
  ).json()
  assert.equal(lookupDisabled.explicitlyDisabled, true)

  const delDemo = await qrHandler.fetch(
    new Request(`${ORIGIN}/api/qr?id=QR-GHAT01-Z02-003`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${auth.token}` },
    }),
  )
  assert.equal(delDemo.status, 400)

  const delCustom = await qrHandler.fetch(
    new Request(`${ORIGIN}/api/qr?id=${encodeURIComponent(qrId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${auth.token}` },
    }),
  )
  assert.equal(delCustom.status, 200)
})

test('Vercel backend /api/photo stores images and rejects traversal paths', async () => {
  const tinyPngBase64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
  const uploadRes = await photoHandler.fetch(
    new Request(`${ORIGIN}/api/photo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl: `data:image/png;base64,${tinyPngBase64}` }),
    }),
  )
  assert.equal(uploadRes.status, 201)
  const uploaded = await uploadRes.json()
  assert.equal(uploaded.ok, true)
  assert.equal(uploaded.url.startsWith('/api/photo?path='), true)

  const readRes = await photoHandler.fetch(new Request(`${ORIGIN}${uploaded.url}`))
  assert.equal(readRes.status, 200)
  assert.equal(readRes.headers.get('Content-Type'), 'image/png')
  assert.equal(readRes.headers.get('X-Content-Type-Options'), 'nosniff')

  const traversalRes = await photoHandler.fetch(
    new Request(`${ORIGIN}/api/photo?path=../package.json`),
  )
  assert.equal(traversalRes.status, 400)
})

test('Vercel backend /api/incidents supports public reporting/tracking and authority assignments', async () => {
  const { data: auth } = await loginAs('COORDINATOR', 'TEST-COORD-1111')
  const { data: supAuth } = await loginAs('SUPERVISOR', 'TEST-SUP-2222')
  const reqId = `test-req-${Date.now()}`

  // Public anonymous report works without login
  const post1 = await incidentsHandler.fetch(
    new Request(`${ORIGIN}/api/incidents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientRequestId: reqId,
        ghatCode: 'GH-001',
        ghatName: 'Rajahmundry Pushkar Ghat',
        category: 'infrastructure-repair',
        description: '7 year old child missed near bathing steps please help urgent',
      }),
    }),
  )
  assert.equal(post1.status, 201)
  const created1 = await post1.json()
  assert.equal(created1.incident.priority, 'CRITICAL')
  assert.equal(created1.incident.status, 'ESCALATED')

  // Public tracking by trackingToken works without login
  const trackRes = await incidentsHandler.fetch(
    new Request(
      `${ORIGIN}/api/incidents?code=${encodeURIComponent(created1.incident.trackingToken)}`,
    ),
  )
  assert.equal(trackRes.status, 200)
  const tracked = await trackRes.json()
  assert.equal(tracked.incident.incidentCode, created1.incident.incidentCode)

  // Supervisor cannot update Coordinator-only destination map (403 Forbidden)
  const supAssign = await incidentsHandler.fetch(
    new Request(`${ORIGIN}/api/incidents`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${supAuth.token}`,
      },
      body: JSON.stringify({
        action: 'upsert_destination_supervisor',
        assignment: { destinationCode: 'GH-002', supervisorId: 'sup-01' },
      }),
    }),
  )
  assert.equal(supAssign.status, 403)

  // Coordinator CAN update destination assignment
  const coordAssign = await incidentsHandler.fetch(
    new Request(`${ORIGIN}/api/incidents`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${auth.token}`,
      },
      body: JSON.stringify({
        action: 'upsert_destination_supervisor',
        assignment: {
          destinationCode: 'AREA-TEST-99',
          destinationName: 'Test Zone 99',
          supervisorId: 'sup-01',
          supervisorName: 'Srinivas Rao',
        },
      }),
    }),
  )
  assert.equal(coordAssign.status, 200)
  const assignJson = await coordAssign.json()
  assert.equal(assignJson.destinationSupervisors['AREA-TEST-99'].supervisorName, 'Srinivas Rao')
  assert.equal(Boolean(assignJson.destinationSupervisors['GH-001']), true)
})

test('Vercel backend /api/feedback allows public POST and authority-gated GET/PATCH', async () => {
  const { data: auth } = await loginAs('COORDINATOR', 'TEST-COORD-1111')

  const postRes = await feedbackHandler.fetch(
    new Request(`${ORIGIN}/api/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'SUGGESTION',
        rating: 5,
        subject: 'Clean audio guide',
        message: 'Worked very well for elderly parents.',
      }),
    }),
  )
  assert.equal(postRes.status, 201)
  const created = await postRes.json()

  const listRes = await feedbackHandler.fetch(
    new Request(`${ORIGIN}/api/feedback`, {
      headers: { Authorization: `Bearer ${auth.token}` },
    }),
  )
  assert.equal(listRes.status, 200)

  const patchRes = await feedbackHandler.fetch(
    new Request(`${ORIGIN}/api/feedback`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${auth.token}`,
      },
      body: JSON.stringify({
        feedbackCode: created.entry.feedbackCode,
        status: 'REVIEWED',
        adminNotes: 'Noted for festival deployment.',
      }),
    }),
  )
  assert.equal(patchRes.status, 200)
  const updated = await patchRes.json()
  assert.equal(updated.entry.status, 'REVIEWED')
  assert.equal(updated.entry.adminNotes, 'Noted for festival deployment.')
})
