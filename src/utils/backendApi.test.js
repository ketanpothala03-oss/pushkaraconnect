import assert from 'node:assert/strict'
import test from 'node:test'
import healthHandler from '../../api/health.js'
import qrHandler from '../../api/qr.js'
import photoHandler from '../../api/photo.js'
import incidentsHandler from '../../api/incidents.js'
import feedbackHandler from '../../api/feedback.js'

const ORIGIN = 'https://pushkaralu.test'

test('Vercel backend /api/health reports operational status cleanly', async () => {
  const res = await healthHandler.fetch(new Request(`${ORIGIN}/api/health`))
  assert.equal(res.status, 200)
  const json = await res.json()
  assert.equal(json.ok, true)
  assert.equal(json.service, 'pushkaralu-connect-api')
})

test('Vercel backend /api/qr creates, queries, toggles, and deletes QRs seamlessly', async () => {
  const createRes = await qrHandler.fetch(
    new Request(`${ORIGIN}/api/qr`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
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

  // Lookup single entry cross-device
  const lookupRes = await qrHandler.fetch(
    new Request(`${ORIGIN}/api/qr?id=${encodeURIComponent(qrId)}`),
  )
  assert.equal(lookupRes.status, 200)
  const lookup = await lookupRes.json()
  assert.equal(lookup.entry.ghatName, 'Kovvur Server Ghat')
  assert.equal(lookup.entry.active, true)

  // Deactivate QR & verify disabled state
  const patchRes = await qrHandler.fetch(
    new Request(`${ORIGIN}/api/qr`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ qrIdentifier: qrId, active: false }),
    }),
  )
  assert.equal(patchRes.status, 200)
  const lookupDisabled = await (
    await qrHandler.fetch(new Request(`${ORIGIN}/api/qr?id=${encodeURIComponent(qrId)}`))
  ).json()
  assert.equal(lookupDisabled.explicitlyDisabled, true)

  // Deleting seeded demo QR fails cleanly while custom QR deletes cleanly
  const delDemo = await qrHandler.fetch(
    new Request(`${ORIGIN}/api/qr?id=QR-GHAT01-Z02-003`, { method: 'DELETE' }),
  )
  assert.equal(delDemo.status, 400)

  const delCustom = await qrHandler.fetch(
    new Request(`${ORIGIN}/api/qr?id=${encodeURIComponent(qrId)}`, { method: 'DELETE' }),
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

test('Vercel backend /api/incidents supports idempotent creation, life-safety escalation, tracking, and destination assignments', async () => {
  const reqId = `test-req-${Date.now()}`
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

  // Idempotent retry returns same incident
  const post2 = await incidentsHandler.fetch(
    new Request(`${ORIGIN}/api/incidents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientRequestId: reqId,
        ghatCode: 'GH-001',
        ghatName: 'Rajahmundry Pushkar Ghat',
        category: 'infrastructure-repair',
        description: '7 year old child missed',
      }),
    }),
  )
  const created2 = await post2.json()
  assert.equal(created2.deduplicated, true)
  assert.equal(created2.incident.incidentCode, created1.incident.incidentCode)

  // Public tracking by trackingToken works cleanly
  const trackRes = await incidentsHandler.fetch(
    new Request(
      `${ORIGIN}/api/incidents?code=${encodeURIComponent(created1.incident.trackingToken)}`,
    ),
  )
  assert.equal(trackRes.status, 200)
  const tracked = await trackRes.json()
  assert.equal(tracked.incident.incidentCode, created1.incident.incidentCode)

  // Independent destination assignment
  const assignRes = await incidentsHandler.fetch(
    new Request(`${ORIGIN}/api/incidents`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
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
  assert.equal(assignRes.status, 200)
  const assignJson = await assignRes.json()
  assert.equal(assignJson.destinationSupervisors['AREA-TEST-99'].supervisorName, 'Srinivas Rao')
  assert.equal(Boolean(assignJson.destinationSupervisors['GH-001']), true)
})

test('Vercel backend /api/feedback creates and updates entries cleanly', async () => {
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

  const patchRes = await feedbackHandler.fetch(
    new Request(`${ORIGIN}/api/feedback`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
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
