import { metric } from '@vercel/functions'
import { DEMO_QR_LOCATIONS, DISTRICTS } from '../src/utils/mockSeedData.js'
import { computeLocationCode, sanitizeTextInput } from '../src/utils/qrParser.js'
import { deleteKey, getJson, isBlobConfigured, listJsonPrefix, putJson } from './_lib/blobStore.js'
import { verifyAuthorityRequest } from './_lib/authToken.js'

const ENTRIES_PREFIX = 'db/qr/entries/'
const OVERRIDES_PREFIX = 'db/qr/overrides/'

function normalizeId(raw) {
  return sanitizeTextInput(raw || '', 64).toUpperCase().replace(/[^A-Z0-9-]/g, '')
}

async function loadAllQrData() {
  const [entryRecords, overrideRecords] = await Promise.all([
    listJsonPrefix(ENTRIES_PREFIX),
    listJsonPrefix(OVERRIDES_PREFIX),
  ])

  const overrides = {}
  for (const rec of overrideRecords) {
    if (rec?.data?.qrIdentifier && typeof rec.data.active === 'boolean') {
      overrides[String(rec.data.qrIdentifier).toUpperCase()] = rec.data.active
    }
  }

  const demoIds = new Set(DEMO_QR_LOCATIONS.map((d) => d.qrIdentifier.toUpperCase()))
  const customMap = new Map()
  for (const rec of entryRecords) {
    const entry = rec?.data
    if (!entry?.qrIdentifier) continue
    const key = String(entry.qrIdentifier).toUpperCase()
    if (demoIds.has(key)) continue
    customMap.set(key, entry)
  }

  const combined = [
    ...Array.from(customMap.values()).map((loc) => ({
      ...loc,
      active: overrides[String(loc.qrIdentifier).toUpperCase()] ?? loc.active ?? true,
      isCustom: true,
    })),
    ...DEMO_QR_LOCATIONS.map((loc) => ({
      ...loc,
      active: overrides[loc.qrIdentifier.toUpperCase()] ?? loc.active ?? true,
      isCustom: false,
    })),
  ]

  return { items: combined, overrides }
}

export default {
  async fetch(request) {
    const startedAt = performance.now()
    const url = new URL(request.url)

    try {
      if (request.method === 'GET') {
        const { items, overrides } = await loadAllQrData()
        const queryId = normalizeId(url.searchParams.get('id') || '')
        const match = queryId
          ? items.find((item) => String(item.qrIdentifier).toUpperCase() === queryId) || null
          : null

        metric('qr.operations', 1, { method: 'GET', outcome: 'success' })
        return Response.json({
          ok: true,
          storage: isBlobConfigured() ? 'vercel-blob' : 'memory',
          items,
          overrides,
          entry: match,
          explicitlyDisabled: queryId ? overrides[queryId] === false : false,
        })
      }

      if (request.method === 'POST') {
        const auth = verifyAuthorityRequest(request, ['COORDINATOR', 'SUPERVISOR'])
        if (!auth.ok) {
          return Response.json({ error: auth.error }, { status: auth.status })
        }
        const body = await request.json().catch(() => ({}))
        const cleanPoint = sanitizeTextInput(body?.reportingPointName || '', 160)
        const cleanGhatCode = normalizeId(body?.ghatCode || '')
        const cleanGhatName = sanitizeTextInput(body?.ghatName || '', 120)
        if (!cleanPoint || !cleanGhatCode || !cleanGhatName) {
          return Response.json(
            { error: 'ghatCode, ghatName, and reportingPointName are required.' },
            { status: 400 },
          )
        }

        const safeZoneCode =
          sanitizeTextInput(body?.zoneCode || 'Z01', 10).toUpperCase().replace(/[^A-Z0-9-]/g, '') || 'Z01'
        const safeZoneName = sanitizeTextInput(body?.zoneName || `Zone ${safeZoneCode}`, 100)
        const district =
          DISTRICTS.find((d) => d.id === body?.districtId) ||
          DISTRICTS.find((d) => d.name === body?.districtName) ||
          DISTRICTS[0]

        const ghatSlug = cleanGhatCode.replace(/[^A-Z0-9]/g, '').slice(0, 18) || 'GH001'
        const locHash = computeLocationCode(`${cleanGhatCode}|${safeZoneCode}|${cleanPoint}`, cleanGhatCode)
        const requestedQr = normalizeId(body?.qrIdentifier || '')
        const qrIdentifier = requestedQr || `QR-${ghatSlug}-${safeZoneCode}-${locHash}`

        const entry = {
          id: sanitizeTextInput(body?.id || `qr-${qrIdentifier.toLowerCase()}`, 80),
          qrIdentifier,
          districtId: district.id,
          districtName: district.name,
          ghatCode: cleanGhatCode,
          ghatName: cleanGhatName,
          zoneCode: safeZoneCode,
          zoneName: safeZoneName,
          reportingPointName: cleanPoint,
          facilityType: sanitizeTextInput(body?.facilityType || 'GENERAL', 32).toUpperCase(),
          latitude: Number.isFinite(Number(body?.latitude)) ? Number(body.latitude) : 17.0005,
          longitude: Number.isFinite(Number(body?.longitude)) ? Number(body.longitude) : 81.7716,
          isDemoData: false,
          isCustom: true,
          active: true,
          createdAt: body?.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }

        await Promise.all([
          putJson(`${ENTRIES_PREFIX}${qrIdentifier}.json`, entry),
          putJson(`${OVERRIDES_PREFIX}${qrIdentifier}.json`, {
            qrIdentifier,
            active: true,
            updatedAt: new Date().toISOString(),
          }),
        ])

        metric('qr.operations', 1, { method: 'POST', outcome: 'success' })
        return Response.json({ ok: true, entry }, { status: 201 })
      }

      if (request.method === 'PATCH') {
        const auth = verifyAuthorityRequest(request, ['COORDINATOR', 'SUPERVISOR'])
        if (!auth.ok) {
          return Response.json({ error: auth.error }, { status: auth.status })
        }
        const body = await request.json().catch(() => ({}))
        const qrIdentifier = normalizeId(body?.qrIdentifier || '')
        if (!qrIdentifier || typeof body?.active !== 'boolean') {
          return Response.json(
            { error: 'qrIdentifier and boolean active status are required.' },
            { status: 400 },
          )
        }

        await putJson(`${OVERRIDES_PREFIX}${qrIdentifier}.json`, {
          qrIdentifier,
          active: body.active,
          updatedAt: new Date().toISOString(),
        })

        const existingCustom = await getJson(`${ENTRIES_PREFIX}${qrIdentifier}.json`)
        if (existingCustom) {
          await putJson(`${ENTRIES_PREFIX}${qrIdentifier}.json`, {
            ...existingCustom,
            active: body.active,
            updatedAt: new Date().toISOString(),
          })
        }

        metric('qr.operations', 1, { method: 'PATCH', outcome: 'success' })
        return Response.json({ ok: true, qrIdentifier, active: body.active })
      }

      if (request.method === 'DELETE') {
        const auth = verifyAuthorityRequest(request, ['COORDINATOR', 'SUPERVISOR'])
        if (!auth.ok) {
          return Response.json({ error: auth.error }, { status: auth.status })
        }
        const qrIdentifier = normalizeId(url.searchParams.get('id') || '')
        if (!qrIdentifier) {
          return Response.json({ error: 'id query parameter is required.' }, { status: 400 })
        }
        const isSeedDemo = DEMO_QR_LOCATIONS.some(
          (d) => d.qrIdentifier.toUpperCase() === qrIdentifier,
        )
        if (isSeedDemo) {
          return Response.json(
            { error: 'Seeded demo QR entries cannot be deleted.' },
            { status: 400 },
          )
        }
        await Promise.all([
          deleteKey(`${ENTRIES_PREFIX}${qrIdentifier}.json`),
          deleteKey(`${OVERRIDES_PREFIX}${qrIdentifier}.json`),
        ])
        metric('qr.operations', 1, { method: 'DELETE', outcome: 'success' })
        return Response.json({ ok: true, deleted: qrIdentifier })
      }

      return Response.json({ error: 'Method not allowed' }, { status: 405 })
    } catch (err) {
      console.error('QR API error:', err)
      metric('qr.operations', 1, { method: request.method || 'UNKNOWN', outcome: 'error' })
      metric('qr.latency_ms', Math.round(performance.now() - startedAt))
      return Response.json({ error: 'QR registry backend error' }, { status: 500 })
    }
  },
}
