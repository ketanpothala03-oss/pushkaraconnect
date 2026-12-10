import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { normalizeTeluguSpeech } from './teluguSpeechNormalize.js'
import {
  AUDIO_CLIP_KEYS,
  getPreRecordedClipUrl,
  getPreRecordedVoiceLabel,
  pickBestNativeVoice,
  prepareSpeechText,
} from '../services/ttsService.js'

test('every AUDIO_CLIP_KEYS entry has valid non-empty mp3 files for Telugu, Indian English, and Hindi', () => {
  for (const lang of ['te', 'en', 'hi']) {
    for (const key of AUDIO_CLIP_KEYS) {
      const url = getPreRecordedClipUrl(lang, key)
      assert.equal(url, `/audio/${lang}/${key}.mp3`)
      const filePath = path.resolve(process.cwd(), 'public', 'audio', lang, `${key}.mp3`)
      assert.equal(fs.existsSync(filePath), true, `Missing ${lang} audio clip: ${filePath}`)
      const stat = fs.statSync(filePath)
      assert.ok(stat.size > 10000, `Audio clip too small (${stat.size} bytes): ${lang}/${key}`)
    }
  }
  assert.equal(getPreRecordedClipUrl('hi', 'welcome_home'), '/audio/hi/welcome_home.mp3')
  assert.equal(getPreRecordedVoiceLabel('te'), 'Shruti Neural (te-IN)')
  assert.equal(getPreRecordedVoiceLabel('en'), 'Neerja Neural (en-IN)')
  assert.equal(getPreRecordedVoiceLabel('hi'), 'Swara Neural (hi-IN)')
  assert.equal(getPreRecordedClipUrl('fr', 'welcome_home'), null)
})

test('pickBestNativeVoice selects Swara Neural for Hindi (hi-IN) and prepareSpeechText normalizes codes cleanly', () => {
  const hindiVoice = pickBestNativeVoice(
    [
      { name: 'Microsoft David - English (United States)', lang: 'en-US', localService: true },
      { name: 'Google हिन्दी', lang: 'hi-IN', localService: false },
      { name: 'Microsoft Swara Online (Natural) - Hindi (India)', lang: 'hi-IN', localService: false },
    ],
    'hi-IN',
  )
  assert.match(hindiVoice.name, /Swara/i)

  const enPrepared = prepareSpeechText('Emergency 112 • Scan QR at GH-001 (TRK-8492-A7)', 'en')
  assert.match(enPrepared, /1 1 2/)
  assert.match(enPrepared, /Q R/)
  assert.match(enPrepared, /Ghat 0 0 1/)
  assert.match(enPrepared, /T R K, 8492, A 7/)

  const hiPrepared = prepareSpeechText('आपातकाल 112 • QR कोड GH-002 देखें', 'hi')
  assert.match(hiPrepared, /एक एक दो/)
  assert.match(hiPrepared, /क्यू आर/)
  assert.match(hiPrepared, /घाट 0 0 2/)
})

test('pickBestNativeVoice prefers Shruti (te-IN) and Neerja (en-IN) over US English', () => {
  const mockVoices = [
    { name: 'Microsoft David - English (United States)', lang: 'en-US', localService: true },
    { name: 'Microsoft Neerja Online (Natural) - English (India)', lang: 'en-IN', localService: false },
    { name: 'Google हिन्दी', lang: 'hi-IN', localService: false },
    { name: 'Android Telugu Basic', lang: 'te-IN', localService: true },
    { name: 'Microsoft Shruti Online (Natural) - Telugu (India)', lang: 'te-IN', localService: false },
  ]

  const bestTe = pickBestNativeVoice(mockVoices, 'te-IN')
  assert.equal(bestTe?.name, 'Microsoft Shruti Online (Natural) - Telugu (India)')

  const bestEnIn = pickBestNativeVoice(mockVoices, 'en-IN')
  assert.equal(bestEnIn?.name, 'Microsoft Neerja Online (Natural) - English (India)')

  const englishOnly = [
    { name: 'Microsoft David - English (United States)', lang: 'en-US', localService: true },
  ]
  assert.equal(pickBestNativeVoice(englishOnly, 'te-IN'), null)
})

test('normalizeTeluguSpeech expands emergency numbers and codes cleanly', () => {
  const normalized = normalizeTeluguSpeech('వెంటనే 112 కు ఫోన్ చేయండి • GH-024')
  assert.ok(normalized.includes('ఒకటి ఒకటి రెండు'))
  assert.ok(normalized.includes('ఘాట్ 24'))
  assert.equal(normalized.includes('•'), false)
})
