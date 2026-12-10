import { CATEGORY_DEFINITIONS, TRANSLATIONS } from './i18n.js'

export const VALID_CATEGORY_IDS = CATEGORY_DEFINITIONS.map((item) => item.id)
export const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024

/**
 * Validates the redesigned Pushkaralu Connect incident report.
 * Only category selection and Ghat location are required; photo, voice,
 * optional note, and contact number are optional to keep reporting accessible.
 */
export function validateReportForm({
  categoryId = '',
  ghatId = '',
  note = '',
  contactNumber = '',
  photoFile = null,
  lang = 'en',
}) {
  const t = TRANSLATIONS[lang] || TRANSLATIONS.en
  const errors = {}

  if (!VALID_CATEGORY_IDS.includes(categoryId)) {
    errors.category = t.validationCategory
  }

  if (!ghatId || !ghatId.trim()) {
    errors.ghatId = t.validationLocation
  }

  if (note && note.trim().length > 500) {
    errors.note = t.validationNoteLength
  }

  const trimmedContact = (contactNumber || '').trim()
  if (trimmedContact.length > 0) {
    const normalizedDigits = trimmedContact.replace(/[\s\-()+]/g, '')
    if (!/^\d{10,15}$/.test(normalizedDigits)) {
      errors.contactNumber = t.validationContact
    }
  }

  if (photoFile) {
    const fileType = photoFile.type || ''
    if (!fileType.startsWith('image/')) {
      errors.photo = t.validationPhotoType
    } else if (photoFile.size > MAX_PHOTO_SIZE_BYTES) {
      errors.photo = t.validationPhotoSize
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  }
}
