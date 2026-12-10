/**
 * Client-side photograph validation & compression (architecture.md Sections 14 & 16).
 */

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_RAW_BYTES = 10 * 1024 * 1024 // 10 MB input guard

export function validateImageFile(file) {
  if (!file) {
    return { valid: false, error: 'No file selected.' }
  }
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return {
      valid: false,
      error: 'Please choose a JPEG, PNG, or WebP photograph.',
    }
  }
  if (file.size > MAX_RAW_BYTES) {
    return {
      valid: false,
      error: 'Photograph is larger than 10 MB. Please choose a smaller image.',
    }
  }
  return { valid: true, error: null }
}

/**
 * Compresses an uploaded image using an HTML canvas to save mobile data on crowded networks.
 * Returns a Data URL string (or falls back to FileReader if canvas fails).
 */
export function compressImageToDataUrl(file, maxDimension = 1024, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const check = validateImageFile(file)
    if (!check.valid) {
      reject(new Error(check.error))
      return
    }

    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read photograph.'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => resolve(String(reader.result))
      img.onload = () => {
        try {
          let { width, height } = img
          if (width > maxDimension || height > maxDimension) {
            if (width >= height) {
              height = Math.round((height * maxDimension) / width)
              width = maxDimension
            } else {
              width = Math.round((width * maxDimension) / height)
              height = maxDimension
            }
          }
          const canvas = document.createElement('canvas')
          canvas.width = width
          canvas.height = height
          const ctx = canvas.getContext('2d')
          if (!ctx) {
            resolve(String(reader.result))
            return
          }
          ctx.drawImage(img, 0, 0, width, height)
          resolve(canvas.toDataURL('image/jpeg', quality))
        } catch {
          resolve(String(reader.result))
        }
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}
