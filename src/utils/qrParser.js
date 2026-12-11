/**
 * Input sanitization & strict QR identifier parsing for Pushkaralu Connect.
 * Enforces Section 4 & 14: QR codes carry opaque identifiers/URLs only (never PII/credentials).
 */

const GHAT_REGEX = /^GH-(\d{1,3})$/i
const FACILITY_REGEX = /^(GH-\d{1,3})-(Z[A-Z0-9]+)-([A-Z0-9]+)$/i
const DEMO_POINT_QR_REGEX = /^QR-[A-Z0-9-]+$/i

export function computeLocationCode(locationText, ghatCode = 'GH-001') {
  const cleanLoc = sanitizeTextInput(locationText, 200).toLowerCase()
  const cleanGhat =
    normalizeGhatCode(ghatCode) ||
    sanitizeTextInput(ghatCode, 24).toUpperCase().replace(/\s+/g, '-') ||
    'GH-001'
  const input = `${cleanGhat}|${cleanLoc}`
  let hash = 2166136261
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36).toUpperCase().padStart(6, '0').slice(0, 6)
}

export function sanitizeTextInput(value, maxLength = 500) {
  if (!value) return ''
  const stripped = Array.from(String(value))
    .map((ch) => (ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127 ? ' ' : ch))
    .join('')
  return stripped
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength)
}

export function normalizeGhatCode(raw) {
  if (!raw) return 'GH-001'
  const trimmed = String(raw).trim().toUpperCase()
  const direct = trimmed.match(GHAT_REGEX)
  if (direct) {
    const num = Number.parseInt(direct[1], 10)
    if (num >= 1 && num <= 500) {
      return `GH-${String(num).padStart(3, '0')}`
    }
  }
  const facilityMatch = trimmed.match(FACILITY_REGEX)
  if (facilityMatch) {
    return normalizeGhatCode(facilityMatch[1])
  }
  return null
}

/**
 * Structurally parses a scanned QR payload. Does NOT assume arbitrary freeform text is valid.
 * Validation against registered qr_locations happens in facilityService.validateAndResolveQr().
 */
export function parseQrIdentifier(rawIdentifier) {
  const emptyResult = {
    valid: false,
    targetType: 'invalid',
    qrIdentifier: '',
    ghatCode: null,
    facilityQr: null,
    customLocation: '',
    targetPath: '/scan',
  }

  if (!rawIdentifier) return emptyResult
  const rawText = sanitizeTextInput(rawIdentifier, 300)
  if (!rawText) return emptyResult

  // 1. Check URLs (/ghat/:qrId or /report?qr=... or /report?location=...)
  try {
    if (/^https?:\/\//i.test(rawText) || rawText.startsWith('/')) {
      const url = new URL(rawText, 'https://pushkaralu.local')
      const qrParam = url.searchParams.get('qr')
      const locationParam = url.searchParams.get('location')
      const ghatParam = url.searchParams.get('ghat')

      const ghatPathMatch = url.pathname.match(/\/ghat\/([^/?#]+)/i)
      if (ghatPathMatch) {
        const baseParsed = parseQrIdentifier(decodeURIComponent(ghatPathMatch[1]))
        if (!baseParsed.valid) return baseParsed
        const ghatNameParam = sanitizeTextInput(url.searchParams.get('ghatName') || '', 120)
        const locMeta = sanitizeTextInput(url.searchParams.get('location') || '', 160)
        const ghatMeta = sanitizeTextInput(url.searchParams.get('ghat') || '', 24).toUpperCase()
        if (ghatMeta || ghatNameParam || locMeta) {
          const metaParams = new URLSearchParams()
          if (ghatMeta) metaParams.set('ghat', ghatMeta)
          if (ghatNameParam) metaParams.set('ghatName', ghatNameParam)
          if (locMeta) metaParams.set('location', locMeta)
          return {
            ...baseParsed,
            ghatCode: baseParsed.ghatCode || ghatMeta || null,
            customLocation: locMeta || baseParsed.customLocation || null,
            targetPath: `${baseParsed.targetPath}?${metaParams.toString()}`,
            embeddedMeta: {
              ghatCode: ghatMeta,
              ghatName: ghatNameParam,
              location: locMeta,
            },
          }
        }
        return baseParsed
      }

      if (qrParam) {
        return parseQrIdentifier(qrParam)
      }

      if (locationParam && ghatParam) {
        const trimmedGhat = sanitizeTextInput(ghatParam, 24).toUpperCase()
        const cleanGhat =
          normalizeGhatCode(ghatParam) ||
          (/^AREA-[A-Z0-9-]{2,20}$/i.test(trimmedGhat) ? trimmedGhat : null)
        if (!cleanGhat) return emptyResult
        const cleanLocation = sanitizeTextInput(locationParam, 200)
        const locCode = computeLocationCode(cleanLocation, cleanGhat)
        const ghatCompact = cleanGhat.replace(/[^A-Z0-9]/g, '')
        return {
          valid: true,
          targetType: 'custom-location',
          qrIdentifier: `QR-${ghatCompact}-${locCode}`,
          ghatCode: cleanGhat,
          facilityQr: null,
          customLocation: cleanLocation,
          targetPath: `/report?location=${encodeURIComponent(cleanLocation)}&ghat=${encodeURIComponent(cleanGhat)}&point=${encodeURIComponent(locCode)}`,
        }
      }
      return emptyResult
    }
  } catch {
    return emptyResult
  }

  const upper = rawText.toUpperCase()

  // 2. Explicit demo reporting point QR (e.g. QR-GHAT01-Z02-003 or QR-CUSTOM-...)
  if (DEMO_POINT_QR_REGEX.test(upper)) {
    return {
      valid: true,
      targetType: 'qr-point',
      qrIdentifier: upper,
      ghatCode: null,
      facilityQr: upper,
      customLocation: '',
      targetPath: `/ghat/${encodeURIComponent(upper)}`,
    }
  }

  // 3. Facility-level QR (GH-024-ZA-W01)
  const facilityMatch = upper.match(FACILITY_REGEX)
  if (facilityMatch) {
    const num = Number.parseInt(facilityMatch[1].replace('GH-', ''), 10)
    if (num >= 1 && num <= 500) {
      const ghatCode = `GH-${String(num).padStart(3, '0')}`
      return {
        valid: true,
        targetType: 'facility',
        qrIdentifier: `${ghatCode}-${facilityMatch[2]}-${facilityMatch[3]}`,
        ghatCode,
        zoneCode: facilityMatch[2],
        facilitySuffix: facilityMatch[3],
        facilityQr: `${ghatCode}-${facilityMatch[2]}-${facilityMatch[3]}`,
        customLocation: '',
        targetPath: `/ghat/${encodeURIComponent(`${ghatCode}-${facilityMatch[2]}-${facilityMatch[3]}`)}`,
      }
    }
    return emptyResult
  }

  // 4. Ghat-level QR (GH-001..GH-500)
  const ghatMatch = upper.match(GHAT_REGEX)
  if (ghatMatch) {
    const num = Number.parseInt(ghatMatch[1], 10)
    if (num >= 1 && num <= 500) {
      const ghatCode = `GH-${String(num).padStart(3, '0')}`
      return {
        valid: true,
        targetType: 'ghat',
        qrIdentifier: ghatCode,
        ghatCode,
        facilityQr: null,
        customLocation: '',
        targetPath: `/ghat/${encodeURIComponent(ghatCode)}`,
      }
    }
  }

  return emptyResult
}

export const DEFAULT_PUBLIC_APP_URL = 'https://pushkaralu.app'

export function isLocalhostHostname(hostname = '') {
  const lower = String(hostname).toLowerCase()
  return (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower === '[::1]'
  )
}

/**
 * Resolves the configurable QR target base URL.
 * Prefers explicitOrigin -> VITE_PUBLIC_APP_URL -> window.location.origin -> DEFAULT_PUBLIC_APP_URL.
 * Never returns a localhost/loopback URL in production builds.
 */
export function getConfiguredQrBaseUrl(
  explicitOrigin = '',
  { isProd = Boolean(typeof import.meta !== 'undefined' && import.meta.env?.PROD) } = {},
) {
  const envConfigured =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_PUBLIC_APP_URL
      ? String(import.meta.env.VITE_PUBLIC_APP_URL).trim().replace(/\/+$/, '')
      : ''

  const browserOrigin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin.replace(/\/+$/, '')
      : ''

  const candidates = [
    String(explicitOrigin || '').trim().replace(/\/+$/, ''),
    envConfigured,
    browserOrigin,
    DEFAULT_PUBLIC_APP_URL,
  ].filter(Boolean)

  for (const candidate of candidates) {
    try {
      const parsed = new URL(candidate)
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue
      if (isProd && isLocalhostHostname(parsed.hostname)) continue
      return parsed.origin
    } catch {
      // Try next candidate
    }
  }

  return DEFAULT_PUBLIC_APP_URL
}

/**
 * Validates that a QR target URL is well-formed, resolves to a valid reporting route,
 * and does not expose localhost in production.
 */
export function validateQrTargetUrl(
  targetUrl,
  { requireNonLocalhost = Boolean(typeof import.meta !== 'undefined' && import.meta.env?.PROD) } = {},
) {
  if (!targetUrl) {
    return { valid: false, reason: 'EMPTY_URL', parsed: null, isLocalhost: false }
  }
  try {
    const parsedUrl = new URL(String(targetUrl))
    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      return { valid: false, reason: 'UNSUPPORTED_PROTOCOL', parsed: null, isLocalhost: false }
    }
    const isLocal = isLocalhostHostname(parsedUrl.hostname)
    if (requireNonLocalhost && isLocal) {
      return {
        valid: false,
        reason: 'LOCALHOST_NOT_ALLOWED_IN_PRODUCTION',
        parsed: null,
        isLocalhost: true,
      }
    }
    const parsedRoute = parseQrIdentifier(targetUrl)
    if (!parsedRoute.valid) {
      return { valid: false, reason: 'INVALID_REPORTING_TARGET', parsed: parsedRoute, isLocalhost: isLocal }
    }
    return {
      valid: true,
      url: parsedUrl.toString(),
      parsed: parsedRoute,
      isLocalhost: isLocal,
    }
  } catch {
    return { valid: false, reason: 'MALFORMED_URL', parsed: null, isLocalhost: false }
  }
}

export function buildLocationQrUrl(locationText, ghatCode = 'GH-001', origin = '', options = {}) {
  const base = getConfiguredQrBaseUrl(origin, options)
  const trimmedGhat = sanitizeTextInput(ghatCode, 24).toUpperCase()
  const cleanGhat =
    normalizeGhatCode(ghatCode) ||
    (/^AREA-[A-Z0-9-]{2,20}$/i.test(trimmedGhat) ? trimmedGhat : 'GH-001')
  const cleanLocation = sanitizeTextInput(locationText, 200)
  const locCode = computeLocationCode(cleanLocation, cleanGhat)
  const params = new URLSearchParams()
  params.set('location', cleanLocation)
  params.set('ghat', cleanGhat)
  params.set('point', locCode)
  return `${base}/report?${params.toString()}`
}

export function buildRegisteredPointQrUrl(qrIdentifier, origin = '', options = {}) {
  const base = getConfiguredQrBaseUrl(origin, options)
  const path = `${base}/ghat/${encodeURIComponent(qrIdentifier)}`
  const params = new URLSearchParams()
  if (options?.ghatCode) {
    params.set('ghat', sanitizeTextInput(options.ghatCode, 24).toUpperCase())
  }
  if (options?.ghatName) {
    params.set('ghatName', sanitizeTextInput(options.ghatName, 120))
  }
  if (options?.location) {
    params.set('location', sanitizeTextInput(options.location, 160))
  }
  const qs = params.toString()
  return qs ? `${path}?${qs}` : path
}

export function buildPublicQrLink(qrIdentifier) {
  return `/ghat/${encodeURIComponent(qrIdentifier)}`
}
