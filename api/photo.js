import crypto from 'node:crypto'
import { metric } from '@vercel/functions'
import { getBinary, isBlobConfigured, putBinary } from './_lib/blobStore.js'

const DATA_URL_REGEX = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i
const SAFE_PATH_REGEX = /^reports\/[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$/i
const MAX_IMAGE_BYTES = 2_500_000

const MIME_TO_EXT = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export default {
  async fetch(request) {
    const url = new URL(request.url)

    try {
      if (request.method === 'POST') {
        const body = await request.json().catch(() => ({}))
        const dataUrl = String(body?.dataUrl || '').trim()
        const match = dataUrl.match(DATA_URL_REGEX)
        if (!match) {
          return Response.json(
            { error: 'Valid base64 JPEG, PNG, or WebP image dataUrl is required.' },
            { status: 400 },
          )
        }

        const contentType = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase()
        const ext = MIME_TO_EXT[contentType] || 'jpg'
        const buffer = Buffer.from(match[2], 'base64')
        if (buffer.byteLength === 0 || buffer.byteLength > MAX_IMAGE_BYTES) {
          return Response.json({ error: 'Image exceeds 2.5 MB limit.' }, { status: 413 })
        }

        const pathname = `reports/${crypto.randomUUID()}.${ext}`
        await putBinary(pathname, buffer, contentType)

        metric('photos.uploaded', 1, {
          outcome: 'success',
          storage: isBlobConfigured() ? 'vercel-blob' : 'memory',
        })

        return Response.json(
          {
            ok: true,
            path: pathname,
            url: `/api/photo?path=${encodeURIComponent(pathname)}`,
            bytes: buffer.byteLength,
          },
          { status: 201 },
        )
      }

      if (request.method === 'GET') {
        const pathname = String(url.searchParams.get('path') || '').trim()
        if (!SAFE_PATH_REGEX.test(pathname)) {
          return Response.json({ error: 'Invalid photo path' }, { status: 400 })
        }

        const result = await getBinary(
          pathname,
          request.headers.get('if-none-match') ?? undefined,
        )

        if (!result) {
          return new Response('Not found', { status: 404 })
        }

        if (result.statusCode === 304) {
          return new Response(null, {
            status: 304,
            headers: {
              ETag: result.blob.etag,
              'Cache-Control': 'private, no-cache',
            },
          })
        }

        return new Response(result.stream ?? result.buffer, {
          status: 200,
          headers: {
            'Content-Type': result.blob.contentType || 'image/jpeg',
            'X-Content-Type-Options': 'nosniff',
            ETag: result.blob.etag || '',
            'Cache-Control': 'private, max-age=3600',
          },
        })
      }

      return Response.json({ error: 'Method not allowed' }, { status: 405 })
    } catch (err) {
      console.error('Photo upload/read error:', err)
      metric('photos.uploaded', 1, { outcome: 'error' })
      return Response.json({ error: 'Photo storage error' }, { status: 500 })
    }
  },
}
