import { isBlobConfigured } from './_lib/blobStore.js'

export default {
  async fetch() {
    return Response.json({
      ok: true,
      service: 'pushkaralu-connect-api',
      blobConfigured: isBlobConfigured(),
      aiConfigured: Boolean(
        process.env.OPENROUTER_API_KEY && !process.env.OPENROUTER_API_KEY.includes('your-openrouter'),
      ),
      timestamp: new Date().toISOString(),
    })
  },
}
