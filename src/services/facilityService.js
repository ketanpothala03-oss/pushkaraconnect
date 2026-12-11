/**
 * Facility & District -> Ghat -> Zone -> QR Reporting Point registry service.
 */

import {
  ALL_FEATURED_GHATS,
  buildGhatRecord,
  DEMO_QR_LOCATIONS,
  DISTRICTS,
  getFacilitiesForGhat,
} from '../utils/mockSeedData.js'
import { computeLocationCode, parseQrIdentifier, sanitizeTextInput } from '../utils/qrParser.js'
import {
  pushQrEntry,
  pushQrStatus,
  remoteFetchQrList,
  remoteLookupQrById,
  removeQrEntry,
} from './backendSync.js'

const CUSTOM_QR_STORAGE_KEY = 'pushkaralu_registered_qrs_v1'
const QR_STATUS_OVERRIDES_KEY = 'pushkaralu_qr_status_v1'

let memoryCustomQrs = []
let memoryStatusOverrides = {}

function loadStatusOverrides() {
  if (typeof localStorage === 'undefined') return memoryStatusOverrides
  try {
    const raw = localStorage.getItem(QR_STATUS_OVERRIDES_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function saveStatusOverrides(overrides) {
  memoryStatusOverrides = overrides
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(QR_STATUS_OVERRIDES_KEY, JSON.stringify(overrides))
    } catch {
      // Ignore storage quota errors
    }
  }
}

export function listDistricts() {
  return DISTRICTS
}

export function listFeaturedGhats() {
  return ALL_FEATURED_GHATS
}

export function listCustomQrLocations() {
  if (typeof localStorage === 'undefined') return memoryCustomQrs
  try {
    const raw = localStorage.getItem(CUSTOM_QR_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveCustomQrLocations(entries) {
  memoryCustomQrs = entries
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(CUSTOM_QR_STORAGE_KEY, JSON.stringify(entries))
    } catch {
      // Ignore storage quota errors
    }
  }
}

export function listAllRegisteredQrLocations() {
  const statusMap = loadStatusOverrides()
  const seen = new Set()
  const merged = []

  const pushUnique = (item, isCustom) => {
    const key = String(item.qrIdentifier || '').toUpperCase()
    if (!key || seen.has(key)) return
    seen.add(key)
    const activeOverride = Object.prototype.hasOwnProperty.call(statusMap, key)
      ? statusMap[key]
      : item.active !== false
    merged.push({
      ...item,
      isCustom: Boolean(isCustom || item.isCustom),
      active: Boolean(activeOverride),
    })
  }

  listCustomQrLocations().forEach((item) => pushUnique(item, true))
  DEMO_QR_LOCATIONS.forEach((item) => pushUnique(item, false))
  return merged
}

export function setQrLocationActive(qrIdentifier, active) {
  const key = String(qrIdentifier || '').trim().toUpperCase()
  if (!key) return null
  const overrides = { ...loadStatusOverrides(), [key]: Boolean(active) }
  saveStatusOverrides(overrides)

  const customs = listCustomQrLocations().map((item) =>
    String(item.qrIdentifier || '').toUpperCase() === key
      ? { ...item, active: Boolean(active) }
      : item,
  )
  saveCustomQrLocations(customs)
  void pushQrStatus(key, Boolean(active))
  return listAllRegisteredQrLocations().find(
    (item) => item.qrIdentifier.toUpperCase() === key,
  ) || null
}

export function deleteCustomQrLocation(qrIdentifier) {
  const key = String(qrIdentifier || '').trim().toUpperCase()
  if (!key) return false
  const isSeededDemo = DEMO_QR_LOCATIONS.some(
    (item) => item.qrIdentifier.toUpperCase() === key,
  )
  if (isSeededDemo) return false

  const existing = listCustomQrLocations()
  const next = existing.filter(
    (item) => String(item.qrIdentifier || '').toUpperCase() !== key,
  )
  if (next.length === existing.length) return false
  saveCustomQrLocations(next)

  const overrides = { ...loadStatusOverrides() }
  delete overrides[key]
  saveStatusOverrides(overrides)
  void removeQrEntry(key)
  return true
}

export function normalizeManualGhatId(raw) {
  const trimmed = sanitizeTextInput(raw, 24).toUpperCase().replace(/\s+/g, '-')
  if (!trimmed) return ''
  const canonical = trimmed.match(/^GH-(\d{1,3})$/)
  if (canonical) {
    const num = Number.parseInt(canonical[1], 10)
    if (num >= 1 && num <= 500) {
      return `GH-${String(num).padStart(3, '0')}`
    }
  }
  return trimmed
}

/**
 * Generates a unique, non-colliding Ghat / Area ID for any requested location name
 * so creating QRs never fails with "generated earlier" collisions.
 */
export function generateUniqueAreaId(areaName = '') {
  const existingIds = new Set([
    ...ALL_FEATURED_GHATS.map((g) => String(g.ghatCode || '').toUpperCase()),
    ...listAllRegisteredQrLocations().map((loc) => String(loc.ghatCode || '').toUpperCase()),
  ])

  const slug = sanitizeTextInput(areaName, 60)
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .split('-')
    .filter(Boolean)
    .slice(0, 2)
    .join('-')
    .slice(0, 12)

  const prefix = slug ? `AREA-${slug}` : 'AREA-LOC'
  for (let i = 1; i <= 999; i += 1) {
    const candidate = `${prefix}-${String(i).padStart(2, '0')}`.slice(0, 24)
    if (!existingIds.has(candidate)) {
      return candidate
    }
  }
  return `AREA-${Date.now().toString(36).toUpperCase()}`.slice(0, 24)
}

export function checkDuplicateGhatId(ghatCodeInput, ghatNameInput = '') {
  const normalizedId = normalizeManualGhatId(ghatCodeInput)
  const cleanName = sanitizeTextInput(ghatNameInput, 120).toLowerCase()
  if (!normalizedId) {
    return { exists: false, conflict: false, existingGhatName: '' }
  }

  const featured = ALL_FEATURED_GHATS.find(
    (g) => g.ghatCode.toUpperCase() === normalizedId,
  )
  const registeredMatches = listAllRegisteredQrLocations().filter(
    (loc) => String(loc.ghatCode || '').toUpperCase() === normalizedId,
  )

  if (!featured && registeredMatches.length === 0) {
    return { exists: false, conflict: false, existingGhatName: '' }
  }

  const knownNames = [
    featured?.name,
    ...registeredMatches.map((r) => r.ghatName),
  ].filter(Boolean)

  const primaryExistingName =
    registeredMatches.find((r) => r.isCustom)?.ghatName || featured?.name || knownNames[0] || ''

  const matchesKnownName =
    !cleanName ||
    knownNames.some((n) => sanitizeTextInput(n, 120).toLowerCase() === cleanName)

  return {
    exists: true,
    conflict: !matchesKnownName,
    existingGhatName: primaryExistingName,
  }
}

/**
 * Registers or updates a QR reporting point in the demonstration registry.
 * Uses deterministic per-location identifiers so saving the same location
 * updates instead of duplicating rows. Supports any valid manual Ghat ID & Name.
 */
export function registerQrLocation({
  districtId = 'dist-eg',
  districtName,
  ghatCode = 'GH-001',
  ghatName,
  zoneCode = 'Z01',
  zoneName = 'Zone A',
  reportingPointName,
  facilityType = 'GENERAL',
}) {
  const cleanPoint = sanitizeTextInput(reportingPointName, 160)
  if (!cleanPoint) {
    throw new Error('Reporting point description is required.')
  }

  const safeGhatCode = normalizeManualGhatId(ghatCode)
  if (!safeGhatCode) {
    throw new Error('Ghat ID cannot be empty.')
  }
  if (!/^[A-Z0-9-]{2,24}$/.test(safeGhatCode)) {
    throw new Error('Ghat ID may only contain letters, numbers, and hyphens (2-24 chars).')
  }

  const canonicalMatch = safeGhatCode.match(/^GH-(\d{1,3})$/)
  const num = canonicalMatch ? Math.min(500, Math.max(1, Number.parseInt(canonicalMatch[1], 10))) : 1
  const ghatRecord = buildGhatRecord(num)

  const cleanGhatName = sanitizeTextInput(
    ghatName !== undefined ? ghatName : ghatRecord.name,
    120,
  )
  if (!cleanGhatName) {
    throw new Error('Ghat Name cannot be empty.')
  }

  const cleanZoneCode = sanitizeTextInput(zoneCode, 10).toUpperCase().replace(/[^A-Z0-9]/g, '') || 'Z01'
  const cleanZoneName = sanitizeTextInput(zoneName, 100) || 'Zone A'
  const locCode = computeLocationCode(`${cleanZoneCode}|${cleanZoneName}|${cleanPoint}`, safeGhatCode)
  const ghatShort = canonicalMatch
    ? safeGhatCode.replace('GH-', 'GHAT')
    : safeGhatCode.replace(/[^A-Z0-9]/g, '')
  const qrIdentifier = `QR-${ghatShort}-${cleanZoneCode}-${locCode}`

  const existingCustom = listCustomQrLocations().find(
    (item) => String(item.qrIdentifier || '').toUpperCase() === qrIdentifier,
  )

  const entry = {
    id: existingCustom?.id || `qr-${safeGhatCode.toLowerCase()}-${locCode.toLowerCase()}`,
    qrIdentifier,
    districtId: districtId || ghatRecord.districtId,
    districtName: sanitizeTextInput(districtName || ghatRecord.districtName, 100),
    ghatCode: safeGhatCode,
    ghatName: cleanGhatName,
    zoneCode: cleanZoneCode,
    zoneName: cleanZoneName,
    reportingPointName: cleanPoint,
    facilityType,
    latitude: ghatRecord.latitude,
    longitude: ghatRecord.longitude,
    isDemoData: true,
    isCustom: true,
    active: true,
    createdAt: existingCustom?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }

  const next = [
    entry,
    ...listCustomQrLocations().filter(
      (item) => String(item.qrIdentifier || '').toUpperCase() !== qrIdentifier,
    ),
  ].slice(0, 100)
  saveCustomQrLocations(next)

  const overrides = { ...loadStatusOverrides(), [qrIdentifier]: true }
  saveStatusOverrides(overrides)
  void pushQrEntry(entry)

  return entry
}

export async function registerQrLocationRemote(params) {
  const entry = registerQrLocation(params)
  const remoteRes = await pushQrEntry(entry)
  if (remoteRes?.entry) {
    const existing = listCustomQrLocations().filter(
      (item) => String(item.qrIdentifier || '').toUpperCase() !== remoteRes.entry.qrIdentifier.toUpperCase(),
    )
    saveCustomQrLocations([remoteRes.entry, ...existing].slice(0, 100))
    return { entry: remoteRes.entry, synced: true }
  }
  return { entry, synced: false }
}

export function mergeQrRegistryFromServer(serverPayload) {
  if (!serverPayload || !Array.isArray(serverPayload.items)) return listAllRegisteredQrLocations()
  const customs = serverPayload.items.filter((item) => item.isCustom)
  const existing = listCustomQrLocations()
  const byId = new Map()
  customs.forEach((c) => byId.set(String(c.qrIdentifier).toUpperCase(), c))
  existing.forEach((c) => {
    const key = String(c.qrIdentifier || '').toUpperCase()
    if (!byId.has(key)) byId.set(key, c)
  })
  saveCustomQrLocations(Array.from(byId.values()).slice(0, 100))

  if (serverPayload.overrides && typeof serverPayload.overrides === 'object') {
    saveStatusOverrides({ ...loadStatusOverrides(), ...serverPayload.overrides })
  }
  return listAllRegisteredQrLocations()
}

export async function syncQrRegistryFromServer() {
  try {
    const payload = await remoteFetchQrList()
    return mergeQrRegistryFromServer(payload)
  } catch {
    return listAllRegisteredQrLocations()
  }
}

export async function resolveQrWithBackend(rawIdentifier, urlMeta = null) {
  try {
    const cleanId =
      parseQrIdentifier(rawIdentifier).qrIdentifier ||
      String(rawIdentifier || '').trim().toUpperCase()
    if (cleanId) {
      const lookup = await remoteLookupQrById(cleanId)
      if (lookup?.explicitlyDisabled) {
        saveStatusOverrides({ ...loadStatusOverrides(), [cleanId]: false })
      } else if (lookup?.entry) {
        const prev = listCustomQrLocations().filter(
          (item) => String(item.qrIdentifier || '').toUpperCase() !== cleanId,
        )
        if (lookup.entry.isCustom) {
          saveCustomQrLocations([lookup.entry, ...prev].slice(0, 100))
        }
        saveStatusOverrides({
          ...loadStatusOverrides(),
          [cleanId]: lookup.entry.active !== false,
        })
      }
    }
  } catch {
    // Fallback cleanly to local validation
  }
  return validateAndResolveQr(rawIdentifier, urlMeta)
}

export function listGhatsRange(start = 1, count = 50, search = '', districtId = '') {
  const results = []
  const query = search.trim().toLowerCase()

  if (query || districtId) {
    for (let i = 1; i <= 500; i += 1) {
      const ghat = buildGhatRecord(i)
      const matchesDistrict = !districtId || ghat.districtId === districtId
      const matchesQuery =
        !query ||
        ghat.ghatCode.toLowerCase().includes(query) ||
        ghat.name.toLowerCase().includes(query) ||
        ghat.districtName.toLowerCase().includes(query)
      if (matchesDistrict && matchesQuery) {
        results.push(ghat)
        if (results.length >= count) break
      }
    }
    return results
  }

  const featuredCodes = new Set(ALL_FEATURED_GHATS.map((g) => g.ghatCode))
  if (start === 1) {
    results.push(...ALL_FEATURED_GHATS)
  }
  for (let i = start; i <= 500 && results.length < count; i += 1) {
    const ghat = buildGhatRecord(i)
    if (!featuredCodes.has(ghat.ghatCode) || start > 1) {
      results.push(ghat)
    }
  }
  return results
}

/**
 * Validates any scanned/entered QR identifier against registered QR points,
 * registered facility QRs, or registered Ghat codes (GH-001..GH-500).
 * Rejects invalid or unregistered QR codes cleanly.
 */
export function validateAndResolveQr(rawIdentifier, urlMeta = null) {
  const parsed = parseQrIdentifier(rawIdentifier)
  if (!parsed.valid) {
    return {
      valid: false,
      reason: 'INVALID_OR_UNREGISTERED_QR',
      parsed,
      hierarchy: null,
      ghat: null,
      facilities: [],
      matchedFacility: null,
    }
  }

  const fallbackMeta =
    parsed.embeddedMeta ||
    (urlMeta && (urlMeta.ghatName || urlMeta.location || urlMeta.ghatCode)
      ? {
          ghatCode: sanitizeTextInput(urlMeta.ghatCode || '', 24).toUpperCase(),
          ghatName: sanitizeTextInput(urlMeta.ghatName || '', 120),
          location: sanitizeTextInput(urlMeta.location || '', 160),
        }
      : null)

  // 1. Check registered QR reporting points (DEMO_QR_LOCATIONS + custom registered QRs)
  if (parsed.targetType === 'qr-point') {
    const allLocations = listAllRegisteredQrLocations()
    const matchedEntry = allLocations.find(
      (loc) => loc.qrIdentifier.toUpperCase() === parsed.qrIdentifier,
    )
    const overrides = loadStatusOverrides()
    const isExplicitlyDisabled =
      (matchedEntry && !matchedEntry.active) || overrides[parsed.qrIdentifier] === false
    const registered = matchedEntry?.active ? matchedEntry : null

    if (!registered) {
      if (
        !isExplicitlyDisabled &&
        fallbackMeta &&
        (fallbackMeta.ghatName || fallbackMeta.location)
      ) {
        const cleanCode = normalizeManualGhatId(fallbackMeta.ghatCode || 'AREA-01') || 'AREA-01'
        const ghatMatch = cleanCode.match(/^GH-(\d{1,3})$/i)
        const num = ghatMatch ? Math.min(500, Math.max(1, Number.parseInt(ghatMatch[1], 10))) : 1
        const baseGhat = buildGhatRecord(num)
        const areaDisplayName = fallbackMeta.ghatName || fallbackMeta.location || cleanCode
        const pointName = fallbackMeta.location || areaDisplayName
        const ghat = {
          ...baseGhat,
          id: `ghat-${cleanCode.toLowerCase()}`,
          ghatCode: cleanCode,
          name: areaDisplayName,
        }
        return {
          valid: true,
          parsed: { ...parsed, ghatCode: cleanCode, customLocation: pointName },
          hierarchy: {
            district: ghat.districtName,
            ghat: `${cleanCode} — ${areaDisplayName}`,
            zone: 'Z01 — Area Reporting Zone',
            reportingPoint: pointName,
            qrIdentifier: parsed.qrIdentifier,
            isDemoData: true,
          },
          ghat,
          facilities: getFacilitiesForGhat(ghat),
          matchedFacility: {
            id: `url-${parsed.qrIdentifier.toLowerCase()}`,
            ghatCode: cleanCode,
            zoneCode: 'Z01',
            facilityCode: parsed.qrIdentifier,
            facilityName: pointName,
            facilityType: 'GENERAL',
            latitude: ghat.latitude,
            longitude: ghat.longitude,
            publicQrIdentifier: parsed.qrIdentifier,
            referencePoint: 'Area Reporting Point',
          },
        }
      }
      return {
        valid: false,
        reason: 'QR_NOT_FOUND_IN_REGISTRY',
        parsed,
        hierarchy: null,
        ghat: null,
        facilities: [],
        matchedFacility: null,
      }
    }

    const ghatMatch = String(registered.ghatCode || '').match(/^GH-(\d{1,3})$/i)
    const num = ghatMatch ? Math.min(500, Math.max(1, Number.parseInt(ghatMatch[1], 10))) : 1
    const baseGhat = buildGhatRecord(num)
    const ghat = {
      ...baseGhat,
      id: `ghat-${String(registered.ghatCode || 'gh-001').toLowerCase()}`,
      ghatCode: registered.ghatCode,
      name: registered.ghatName || baseGhat.name,
      districtId: registered.districtId || baseGhat.districtId,
      districtName: registered.districtName || baseGhat.districtName,
    }
    const facilities = getFacilitiesForGhat(ghat)

    return {
      valid: true,
      parsed: { ...parsed, ghatCode: registered.ghatCode },
      hierarchy: {
        district: registered.districtName,
        ghat: `${registered.ghatCode} — ${registered.ghatName}`,
        zone: `${registered.zoneCode} — ${registered.zoneName}`,
        reportingPoint: registered.reportingPointName,
        qrIdentifier: registered.qrIdentifier,
        isDemoData: Boolean(registered.isDemoData),
      },
      ghat,
      facilities,
      matchedFacility: {
        id: registered.id,
        ghatCode: registered.ghatCode,
        zoneCode: registered.zoneCode,
        facilityCode: registered.qrIdentifier,
        facilityName: registered.reportingPointName,
        facilityType: registered.facilityType,
        latitude: registered.latitude,
        longitude: registered.longitude,
        publicQrIdentifier: registered.qrIdentifier,
        referencePoint: registered.zoneName,
      },
    }
  }

  // 2. Ghat-level, facility-level, or custom-location URL tied to a valid ghat or custom area
  const rawGhatCode = String(parsed.ghatCode || 'GH-001').toUpperCase()
  const isCustomArea = /^AREA-[A-Z0-9-]+$/i.test(rawGhatCode)
  const num = isCustomArea ? 1 : Number.parseInt(rawGhatCode.replace('GH-', ''), 10)
  if (!isCustomArea && (!num || num < 1 || num > 500)) {
    return {
      valid: false,
      reason: 'GHAT_OUT_OF_RANGE',
      parsed,
      hierarchy: null,
      ghat: null,
      facilities: [],
      matchedFacility: null,
    }
  }

  const baseGhat = buildGhatRecord(num)
  const ghat = isCustomArea
    ? {
        ...baseGhat,
        id: `ghat-${rawGhatCode.toLowerCase()}`,
        ghatCode: rawGhatCode,
        name: parsed.embeddedMeta?.ghatName || parsed.customLocation || rawGhatCode,
      }
    : baseGhat
  const facilities = getFacilitiesForGhat(ghat)

  let matchedFacility = null
  if (parsed.targetType === 'facility') {
    matchedFacility =
      facilities.find((f) => f.publicQrIdentifier === parsed.facilityQr) ||
      facilities.find((f) => f.facilityCode === parsed.facilitySuffix) ||
      null
    if (!matchedFacility) {
      return {
        valid: false,
        reason: 'FACILITY_QR_NOT_REGISTERED',
        parsed,
        hierarchy: null,
        ghat: null,
        facilities: [],
        matchedFacility: null,
      }
    }
  }

  const zone =
    ghat.zones.find((z) => z.zoneCode === (matchedFacility?.zoneCode || parsed.zoneCode)) ||
    ghat.zones[0]

  return {
    valid: true,
    parsed,
    hierarchy: {
      district: ghat.districtName,
      ghat: `${ghat.ghatCode} — ${ghat.name}`,
      zone: zone ? `${zone.zoneCode} — ${zone.name}` : 'Zone A',
      reportingPoint:
        parsed.customLocation ||
        matchedFacility?.facilityName ||
        `${ghat.ghatCode} Primary Ghat Entry`,
      qrIdentifier: parsed.qrIdentifier,
      isDemoData: true,
    },
    ghat,
    facilities,
    matchedFacility,
  }
}

export function resolveQrTarget(qrIdentifier) {
  const result = validateAndResolveQr(qrIdentifier)
  if (result.valid) {
    return result
  }
  const fallbackGhat = buildGhatRecord(1)
  return {
    valid: false,
    parsed: result.parsed,
    hierarchy: {
      district: fallbackGhat.districtName,
      ghat: `${fallbackGhat.ghatCode} — ${fallbackGhat.name}`,
      zone: fallbackGhat.zones[0]?.name || 'Zone A',
      reportingPoint: 'Manual Selection Required',
      qrIdentifier: 'MANUAL',
      isDemoData: true,
    },
    ghat: fallbackGhat,
    facilities: getFacilitiesForGhat(fallbackGhat),
    matchedFacility: null,
  }
}
