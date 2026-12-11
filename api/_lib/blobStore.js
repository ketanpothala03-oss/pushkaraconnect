/**
 * Shared Private Vercel Blob persistence helper with graceful in-memory fallback
 * when BLOB_READ_WRITE_TOKEN is absent (local dev / unit tests).
 */

import { del, get, list, put } from '@vercel/blob'

const memoryBlobs = new Map()

export function isBlobConfigured() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN)
}

export async function putJson(pathname, data) {
  const payload = JSON.stringify(data)
  if (!isBlobConfigured()) {
    memoryBlobs.set(pathname, {
      body: Buffer.from(payload, 'utf8'),
      contentType: 'application/json',
      etag: `"mem-${Date.now()}"`,
      uploadedAt: new Date().toISOString(),
    })
    return { pathname, storage: 'memory' }
  }

  const blob = await put(pathname, payload, {
    access: 'private',
    contentType: 'application/json',
    allowOverwrite: true,
    addRandomSuffix: false,
  })
  return { pathname: blob.pathname, storage: 'vercel-blob' }
}

export async function getJson(pathname) {
  if (!isBlobConfigured()) {
    const item = memoryBlobs.get(pathname)
    if (!item) return null
    try {
      return JSON.parse(item.body.toString('utf8'))
    } catch {
      return null
    }
  }

  try {
    const result = await get(pathname, {
      access: 'private',
      useCache: false,
    })
    if (!result || result.statusCode !== 200) return null
    const text = await new Response(result.stream).text()
    return JSON.parse(text)
  } catch {
    return null
  }
}

export async function listJsonPrefix(prefix) {
  if (!isBlobConfigured()) {
    const records = []
    for (const [key, item] of memoryBlobs.entries()) {
      if (key.startsWith(prefix)) {
        try {
          records.push({ pathname: key, data: JSON.parse(item.body.toString('utf8')) })
        } catch {
          // ignore malformed entry
        }
      }
    }
    return records
  }

  const pathnames = []
  let cursor
  do {
    const page = await list({ prefix, limit: 100, cursor })
    for (const blob of page.blobs || []) {
      pathnames.push(blob.pathname)
    }
    cursor = page.hasMore ? page.cursor : undefined
  } while (cursor)

  if (pathnames.length === 0) return []
  const items = await Promise.all(
    pathnames.map(async (pathname) => ({
      pathname,
      data: await getJson(pathname),
    })),
  )
  return items.filter((entry) => entry.data !== null)
}

export async function deleteKey(pathname) {
  if (!isBlobConfigured()) {
    return memoryBlobs.delete(pathname)
  }
  try {
    await del(pathname)
    return true
  } catch {
    return false
  }
}

export async function putBinary(pathname, buffer, contentType) {
  if (!isBlobConfigured()) {
    memoryBlobs.set(pathname, {
      body: buffer,
      contentType,
      etag: `"mem-${Date.now()}"`,
      uploadedAt: new Date().toISOString(),
    })
    return { pathname, storage: 'memory' }
  }

  const blob = await put(pathname, buffer, {
    access: 'private',
    contentType,
    allowOverwrite: true,
    addRandomSuffix: false,
  })
  return { pathname: blob.pathname, storage: 'vercel-blob' }
}

export async function getBinary(pathname, ifNoneMatch = undefined) {
  if (!isBlobConfigured()) {
    const item = memoryBlobs.get(pathname)
    if (!item) return null
    if (ifNoneMatch && ifNoneMatch === item.etag) {
      return { statusCode: 304, blob: { etag: item.etag, contentType: item.contentType }, stream: null }
    }
    return {
      statusCode: 200,
      blob: { etag: item.etag, contentType: item.contentType },
      buffer: item.body,
      stream: null,
    }
  }

  return await get(pathname, {
    access: 'private',
    ifNoneMatch,
  })
}
