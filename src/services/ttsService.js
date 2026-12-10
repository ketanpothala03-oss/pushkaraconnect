/**
 * Layered Text-to-Speech provider helpers:
 * 1. Pre-generated natural Indian regional neural clips:
 *    - Telugu: te-IN-ShrutiNeural in /audio/te/
 *    - Indian English: en-IN-NeerjaExpressiveNeural in /audio/en/
 *    - Hindi: hi-IN-SwaraNeural in /audio/hi/
 * 2. Optional Google Cloud TTS (te-IN-Wavenet-A / en-IN-Wavenet-D) when VITE_GOOGLE_TTS_API_KEY is set
 * 3. Ranked Web Speech API native voice selection preferring Indian regional voices
 */

export const AUDIO_CLIP_KEYS = new Set([
  'welcome_home',
  'how_it_works',
  'purpose_info',
  'scan_intro',
  'report_intro',
  'directory_intro',
  'track_intro',
  'emergency_intro',
  'admin_generate',
  'admin_registry',
  'operations_intro',
  'supervisor_intro',
  'worker_intro',
  'login_intro',
  'feedback_intro',
  'language_greeting',
  'speak_buttons_on',
  'report_submitted',
  'empty_form_error',
  'confirm_location_error',
  'volunteer_consent_error',
  'invalid_qr_error',
  'feedback_submitted',
  'feedback_error',
  'qr_scanned',
  'emergency_sent',
  'offline_emergency',
  'home_emergency_card',
  'home_track_card',
  'cat_toilet-cleaning',
  'cat_toilet-overflow',
  'cat_garbage-accumulation',
  'cat_drinking-water-shortage',
  'cat_water-leakage',
  'cat_food-distribution',
  'cat_barricade-damage',
  'cat_blocked-passage',
  'cat_lighting-electrical',
  'cat_accessibility-help',
  'cat_wheelchair-assistance',
  'cat_stretcher-assistance',
  'cat_medical-emergency',
  'cat_ambulance-assistance',
  'cat_infrastructure-repair',
])

// Backwards-compatible alias
export const TELUGU_AUDIO_CLIPS = AUDIO_CLIP_KEYS

const CLIP_SUPPORTED_LANGUAGES = new Set(['te', 'en', 'hi'])

export function getPreRecordedClipUrl(language, audioKey) {
  if (CLIP_SUPPORTED_LANGUAGES.has(language) && audioKey && AUDIO_CLIP_KEYS.has(audioKey)) {
    return `/audio/${language}/${audioKey}.mp3`
  }
  return null
}

export function getPreRecordedVoiceLabel(language) {
  if (language === 'te') return 'Shruti Neural (te-IN)'
  if (language === 'en') return 'Neerja Neural (en-IN)'
  if (language === 'hi') return 'Swara Neural (hi-IN)'
  return ''
}

export function prepareSpeechText(text, language = 'en') {
  const cleaned = String(text || '')
    .replace(/[✓✔•|]/g, ', ')
    .replace(/\s*[/—–]+\s*/g, ', ')
    .replace(/\s{2,}/g, ' ')
    .trim()

  if (!cleaned) return ''

  if (language === 'hi') {
    return cleaned
      .replace(/\b112\b/g, 'एक एक दो')
      .replace(/\b108\b/g, 'एक शून्य आठ')
      .replace(/\bQR\b/g, 'क्यू आर')
      .replace(/\bGH-(\d+)\b/gi, (_, digits) => `घाट ${digits.split('').join(' ')}`)
      .replace(/\b([A-Z]{2,4})-(\d+)(?:-([A-Z0-9]+))?\b/g, (_, p1, p2, p3) =>
        [p1.split('').join(' '), p2, p3 ? p3.split('').join(' ') : ''].filter(Boolean).join(', '),
      )
  }

  return cleaned
    .replace(/\b112\b/g, '1 1 2')
    .replace(/\b108\b/g, '1 0 8')
    .replace(/\bQR\b/g, 'Q R')
    .replace(/\bGH-(\d+)\b/gi, (_, digits) => `Ghat ${digits.split('').join(' ')}`)
    .replace(/\b([A-Z]{2,4})-(\d+)(?:-([A-Z0-9]+))?\b/g, (_, p1, p2, p3) =>
      [p1.split('').join(' '), p2, p3 ? p3.split('').join(' ') : ''].filter(Boolean).join(', '),
    )
}

/**
 * Scores Web Speech API voices so natural/neural Indian regional voices win.
 * For Telugu ('te-IN'), returns null if no Telugu voice is installed (prevents robotic cross-language fallback).
 * For English ('en-IN'), strongly prefers en-IN voices (Neerja/Prabhat/Ravi/Heera/Google India) over en-US/en-GB.
 */
export function pickBestNativeVoice(voices, targetLang) {
  if (!Array.isArray(voices) || voices.length === 0) return null

  const normalizedTarget = targetLang.toLowerCase()
  const baseLang = normalizedTarget.split('-')[0]

  const candidates = voices.filter((v) => {
    const vLang = (v.lang || '').toLowerCase()
    return vLang === normalizedTarget || vLang.startsWith(`${baseLang}-`) || vLang === baseLang
  })

  if (candidates.length === 0) return null

  const scored = candidates.map((voice) => {
    let score = 0
    const name = (voice.name || '').toLowerCase()
    const lang = (voice.lang || '').toLowerCase()

    if (lang === normalizedTarget) score += 90
    if (lang.endsWith('-in')) score += 50
    if (
      name.includes('shruti') ||
      name.includes('mohan') ||
      name.includes('neerja') ||
      name.includes('prabhat') ||
      name.includes('heera') ||
      name.includes('ravi') ||
      name.includes('swara') ||
      name.includes('madhur') ||
      name.includes('kalpana') ||
      name.includes('hemant')
    ) {
      score += 100
    }
    if (name.includes('natural') || name.includes('neural')) score += 80
    if (name.includes('online')) score += 45
    if (
      name.includes('google') &&
      (name.includes('india') ||
        name.includes('telugu') ||
        name.includes('తెలుగు') ||
        name.includes('hindi') ||
        name.includes('हिन्दी'))
    ) {
      score += 75
    }
    if (!voice.localService) score += 20

    return { voice, score }
  })

  scored.sort((a, b) => b.score - a.score)
  return scored[0].voice
}

export function hasCloudTts() {
  const key = import.meta.env.VITE_GOOGLE_TTS_API_KEY || ''
  return Boolean(key && !key.includes('your-'))
}

export const hasCloudTeluguTts = hasCloudTts

export async function synthesizeGoogleCloudTts(text, speechLang, speakingRate = 0.88) {
  const apiKey = import.meta.env.VITE_GOOGLE_TTS_API_KEY
  if (!apiKey) return null

  const voiceMap = {
    'te-IN': { languageCode: 'te-IN', name: 'te-IN-Wavenet-A' },
    'hi-IN': { languageCode: 'hi-IN', name: 'hi-IN-Wavenet-A' },
    'en-IN': { languageCode: 'en-IN', name: 'en-IN-Wavenet-D' },
  }

  const voice = voiceMap[speechLang] || voiceMap['en-IN']

  const response = await fetch(
    `https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: { text },
        voice,
        audioConfig: {
          audioEncoding: 'MP3',
          speakingRate,
        },
      }),
    },
  )

  if (!response.ok) {
    throw new Error(`Google TTS failed (${response.status})`)
  }

  const data = await response.json()
  return data.audioContent ? `data:audio/mp3;base64,${data.audioContent}` : null
}
