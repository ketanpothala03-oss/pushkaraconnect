/**
 * Facility & 500-Ghat QR lookup service (architecture.md Sections 3.1, 4 & 18).
 */

import { ALL_FEATURED_GHATS, buildGhatRecord, DISTRICTS, getFacilitiesForGhat } from '../utils/mockSeedData'
import { parseQrIdentifier } from '../utils/qrParser'

export function listDistricts() {
  return DISTRICTS
}

export function listFeaturedGhats() {
  return ALL_FEATURED_GHATS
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

  // Default: featured ghats first, then sequential range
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

export function resolveQrTarget(qrIdentifier) {
  const parsed = parseQrIdentifier(qrIdentifier)
  const num = Number.parseInt(parsed.ghatCode.replace('GH-', ''), 10) || 1
  const ghat = buildGhatRecord(num)
  const facilities = getFacilitiesForGhat(ghat)

  let matchedFacility = null
  if (parsed.facilityQr) {
    matchedFacility =
      facilities.find((f) => f.publicQrIdentifier === parsed.facilityQr) ||
      facilities.find((f) => f.facilityCode === parsed.facilitySuffix) ||
      null
  }

  return {
    parsed,
    ghat,
    facilities,
    matchedFacility,
  }
}
