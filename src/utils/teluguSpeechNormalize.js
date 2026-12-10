/**
 * Normalizes mixed codes, numbers, and symbols for natural Telugu speech synthesis.
 */

const TELUGU_DIGITS = {
  '0': 'సున్నా',
  '1': 'ఒకటి',
  '2': 'రెండు',
  '3': 'మూడు',
  '4': 'నాలుగు',
  '5': 'ఐదు',
  '6': 'ఆరు',
  '7': 'ఏడు',
  '8': 'ఎనిమిది',
  '9': 'తొమ్మిది',
}

export function spellDigitsInTelugu(digits) {
  return String(digits)
    .split('')
    .map((ch) => TELUGU_DIGITS[ch] || ch)
    .join(' ')
}

export function normalizeTeluguSpeech(text) {
  if (!text) return ''

  return String(text)
    .replace(/\b112\b/g, 'ఒకటి ఒకటి రెండు')
    .replace(/\b108\b/g, 'ఒకటి సున్నా ఎనిమిది')
    .replace(/\bGH-(\d{1,3})\b/gi, (_, num) => `ఘాట్ ${Number.parseInt(num, 10)}`)
    .replace(/\b(TRK-[A-Z0-9-]+|PK-\d{4}-\d+)\b/gi, (code) =>
      code.split('').map((c) => (TELUGU_DIGITS[c] ? TELUGU_DIGITS[c] : c === '-' ? ',' : c)).join(' '),
    )
    .replace(/[•|/—]+/g, ', ')
    .replace(/\s+/g, ' ')
    .trim()
}
