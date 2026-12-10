import assert from 'node:assert/strict'
import test from 'node:test'
import {
  getPageAnnouncement,
  PAGE_ANNOUNCEMENTS,
  resolveVoiceContext,
} from './voiceAnnouncements.js'
import { AUDIO_CLIP_KEYS } from '../services/ttsService.js'

test('resolveVoiceContext distinguishes every route, section hash, and manager tab', () => {
  assert.equal(resolveVoiceContext({ pathname: '/', hash: '' }), 'home')
  assert.equal(resolveVoiceContext({ pathname: '/', hash: '#how-it-works' }), 'howItWorks')
  assert.equal(resolveVoiceContext({ pathname: '/', hash: '#purpose' }), 'purpose')
  assert.equal(resolveVoiceContext({ pathname: '/scan' }), 'scan')
  assert.equal(resolveVoiceContext({ pathname: '/report' }), 'report')
  assert.equal(resolveVoiceContext({ pathname: '/ghat/QR-GHAT01-Z02-003' }), 'report')
  assert.equal(resolveVoiceContext({ pathname: '/track' }), 'track')
  assert.equal(resolveVoiceContext({ pathname: '/feedback' }), 'feedback')
  assert.equal(resolveVoiceContext({ pathname: '/directory' }), 'directory')
  assert.equal(resolveVoiceContext({ pathname: '/emergency' }), 'emergency')
  assert.equal(resolveVoiceContext({ pathname: '/admin', subContext: 'admin:generate' }), 'adminGenerate')
  assert.equal(resolveVoiceContext({ pathname: '/admin', subContext: 'admin:registry' }), 'adminRegistry')
  assert.equal(resolveVoiceContext({ pathname: '/operations' }), 'operations')
  assert.equal(resolveVoiceContext({ pathname: '/supervisor' }), 'supervisor')
  assert.equal(resolveVoiceContext({ pathname: '/worker' }), 'worker')
  assert.equal(resolveVoiceContext({ pathname: '/login' }), 'login')
})

test('every page key provides unique contextual announcements across English, Telugu, and Hindi', () => {
  const keys = Object.keys(PAGE_ANNOUNCEMENTS)
  for (const lang of ['en', 'te', 'hi']) {
    const messages = new Set()
    for (const key of keys) {
      const result = getPageAnnouncement(key, lang, {
        ghatLabel: 'Rajahmundry Pushkar Ghat (GH-001)',
      })
      assert.ok(result.title.length > 3, `Missing title for ${key} (${lang})`)
      assert.ok(result.message.length > 20, `Missing message for ${key} (${lang})`)
      assert.equal(
        result.message.includes('{ghat}'),
        false,
        `Unreplaced {ghat} placeholder in ${key} (${lang})`,
      )
      assert.equal(
        messages.has(result.message),
        false,
        `Duplicate announcement detected for ${key} (${lang})`,
      )
      messages.add(result.message)

      assert.ok(
        result.audioKey && AUDIO_CLIP_KEYS.has(result.audioKey),
        `Missing neural audioKey for ${key} (${lang})`,
      )
      if (key !== 'home') {
        assert.notEqual(
          result.audioKey,
          'welcome_home',
          `${key} must never fall back to welcome_home audio`,
        )
      }
    }
  }
})
