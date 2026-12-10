import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CATEGORY_DEFINITIONS,
  SUPPORTED_LANGUAGES,
  TRANSLATIONS,
  parseGhatFromLocation,
  resolveGhatInfo,
} from './i18n.js'
import {
  MAX_PHOTO_SIZE_BYTES,
  VALID_CATEGORY_IDS,
  validateReportForm,
} from './reportValidation.js'

test('defines all 6 visual categories with Telugu, English, and Hindi labels', () => {
  assert.equal(CATEGORY_DEFINITIONS.length, 6)
  assert.deepEqual(VALID_CATEGORY_IDS, [
    'crowd-congestion',
    'drinking-water',
    'medical-emergency',
    'sanitation-garbage',
    'missing-person',
    'other-problem',
  ])

  for (const category of CATEGORY_DEFINITIONS) {
    assert.ok(category.labels.te, `Missing Telugu label for ${category.id}`)
    assert.ok(category.labels.en, `Missing English label for ${category.id}`)
    assert.ok(category.labels.hi, `Missing Hindi label for ${category.id}`)
  }
})

test('supports Telugu, English, and Hindi UI translations for 3-screen flow', () => {
  assert.deepEqual(
    SUPPORTED_LANGUAGES.map((lang) => lang.code),
    ['te', 'en', 'hi'],
  )
  for (const lang of ['te', 'en', 'hi']) {
    assert.equal(TRANSLATIONS[lang].flowSteps.length, 3)
    assert.ok(TRANSLATIONS[lang].screen1Title)
    assert.ok(TRANSLATIONS[lang].screen2Title)
    assert.ok(TRANSLATIONS[lang].submitButton)
    assert.ok(TRANSLATIONS[lang].successDemoNotice)
    assert.ok(TRANSLATIONS[lang].spokenGuideScreen1)
    assert.ok(TRANSLATIONS[lang].spokenGuideScreen2)
  }
})

test('parses QR Ghat ID from URL query string or hash query string and resolves Godavari Ghat name', () => {
  assert.equal(parseGhatFromLocation('?ghat=GHAT-01', ''), 'GHAT-01')
  assert.equal(parseGhatFromLocation('', '#report?location=GHAT-03'), 'GHAT-03')
  assert.equal(parseGhatFromLocation('', '#report'), '')

  const resolvedEn = resolveGhatInfo('GHAT-01', 'en')
  assert.equal(resolvedEn.id, 'GHAT-01')
  assert.equal(resolvedEn.displayName, 'Pushkar Ghat (Main Godavari Ghat)')

  const resolvedTe = resolveGhatInfo('GHAT-01', 'te')
  assert.equal(resolvedTe.displayName, 'పుష్కర ఘాట్ (రాజమహేంద్రవరం)')

  const custom = resolveGhatInfo('SECTOR-9', 'en')
  assert.equal(custom.id, 'SECTOR-9')
  assert.equal(custom.isKnown, false)
})

test('allows submission with only category and ghatId (no mandatory text typing)', () => {
  for (const categoryId of VALID_CATEGORY_IDS) {
    const result = validateReportForm({
      categoryId,
      ghatId: 'GHAT-02',
    })
    assert.equal(result.isValid, true)
    assert.deepEqual(result.errors, {})
  }
})

test('returns localized validation errors when category or ghatId is missing', () => {
  const missingBothTe = validateReportForm({
    categoryId: '',
    ghatId: '',
    lang: 'te',
  })
  assert.equal(missingBothTe.isValid, false)
  assert.equal(missingBothTe.errors.category, TRANSLATIONS.te.validationCategory)
  assert.equal(missingBothTe.errors.ghatId, TRANSLATIONS.te.validationLocation)

  const missingCatHi = validateReportForm({
    categoryId: 'unknown',
    ghatId: 'GHAT-01',
    lang: 'hi',
  })
  assert.equal(missingCatHi.isValid, false)
  assert.equal(missingCatHi.errors.category, TRANSLATIONS.hi.validationCategory)
})

test('validates optional contact number and optional photo upload', () => {
  const badContact = validateReportForm({
    categoryId: 'medical-emergency',
    ghatId: 'GHAT-04',
    contactNumber: '123',
  })
  assert.equal(badContact.isValid, false)
  assert.ok(badContact.errors.contactNumber)

  const goodOptional = validateReportForm({
    categoryId: 'drinking-water',
    ghatId: 'GHAT-03',
    contactNumber: '+91 9876543210',
    photoFile: { type: 'image/jpeg', size: 1024 * 500 },
  })
  assert.equal(goodOptional.isValid, true)

  const oversizedPhoto = validateReportForm({
    categoryId: 'sanitation-garbage',
    ghatId: 'GHAT-05',
    photoFile: { type: 'image/png', size: MAX_PHOTO_SIZE_BYTES + 10 },
  })
  assert.equal(oversizedPhoto.isValid, false)
  assert.ok(oversizedPhoto.errors.photo)
})
