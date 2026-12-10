/**
 * QR identifier parsing & resolution for 500 ghats + facility sub-locations (Sections 3.1, 4 & 13).
 */

const GHAT_REGEX = /^GH-(\d{1,3})$/i
const FACILITY_REGEX = /^(GH-\d{1,3})-(Z[A-Z0-9]+)-([A-Z0-9]+)$/i

export function normalizeGhatCode(raw) {
  if (!raw) return 'GH-001'
  const trimmed = String(raw).trim().toUpperCase()
  const direct = trimmed.match(GHAT_REGEX)
  if (direct) {
    const num = Math.min(500, Math.max(1, Number.parseInt(direct[1], 10)))
    return `GH-${String(num).padStart(3, '0')}`
  }
  const facilityMatch = trimmed.match(FACILITY_REGEX)
  if (facilityMatch) {
    return normalizeGhatCode(facilityMatch[1])
  }
  return 'GH-001'
}

export function parseQrIdentifier(rawIdentifier) {
  if (!rawIdentifier) {
    return { valid: false, targetType: 'ghat', ghatCode: 'GH-001', facilityQr: null }
  }
  const trimmed = String(rawIdentifier).trim().toUpperCase()

  const facilityMatch = trimmed.match(FACILITY_REGEX)
  if (facilityMatch) {
    return {
      valid: true,
      targetType: 'facility',
      ghatCode: normalizeGhatCode(facilityMatch[1]),
      zoneCode: facilityMatch[2],
      facilitySuffix: facilityMatch[3],
      facilityQr: trimmed,
    }
  }

  const ghatMatch = trimmed.match(GHAT_REGEX)
  if (ghatMatch) {
    const num = Number.parseInt(ghatMatch[1], 10)
    if (num >= 1 && num <= 500) {
      return {
        valid: true,
        targetType: 'ghat',
        ghatCode: `GH-${String(num).padStart(3, '0')}`,
        facilityQr: null,
      }
    }
  }

  return {
    valid: false,
    targetType: 'ghat',
    ghatCode: 'GH-001',
    facilityQr: null,
  }
}

export function buildPublicQrLink(qrIdentifier) {
  return `/ghat/${encodeURIComponent(qrIdentifier)}`
}
