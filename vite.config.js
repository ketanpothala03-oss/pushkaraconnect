import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

function attachApiMiddleware(middlewares, env) {
  if (env.OPENROUTER_API_KEY && !process.env.OPENROUTER_API_KEY) {
    process.env.OPENROUTER_API_KEY = env.OPENROUTER_API_KEY
  }
  if (env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_READ_WRITE_TOKEN) {
    process.env.BLOB_READ_WRITE_TOKEN = env.BLOB_READ_WRITE_TOKEN
  }
  if (env.VITE_PUBLIC_APP_URL && !process.env.VITE_PUBLIC_APP_URL) {
    process.env.VITE_PUBLIC_APP_URL = env.VITE_PUBLIC_APP_URL
  }

  const routeMap = {
    '/api/ai-assist': () => import('./api/ai-assist.js'),
    '/api/qr': () => import('./api/qr.js'),
    '/api/incidents': () => import('./api/incidents.js'),
    '/api/feedback': () => import('./api/feedback.js'),
    '/api/photo': () => import('./api/photo.js'),
    '/api/health': () => import('./api/health.js'),
  }

  middlewares.use(async (req, res, next) => {
    const rawPath = (req.url || '').split('?')[0]
    const loader = routeMap[rawPath]
    if (!loader) {
      next()
      return
    }

    try {
      const mod = await loader()
      const chunks = []
      let totalBytes = 0
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        for await (const chunk of req) {
          totalBytes += chunk.length
          if (totalBytes > 4_000_000) {
            res.statusCode = 413
            res.end(JSON.stringify({ error: 'Payload too large' }))
            return
          }
          chunks.push(chunk)
        }
      }

      const origin = `http://${req.headers.host || 'localhost:5173'}`
      const reqInit = {
        method: req.method,
        headers: req.headers,
      }
      if (req.method !== 'GET' && req.method !== 'HEAD' && chunks.length > 0) {
        reqInit.body = Buffer.concat(chunks)
      }
      const webReq = new Request(`${origin}${req.url}`, reqInit)

      const webRes = await mod.default.fetch(webReq)
      res.statusCode = webRes.status
      webRes.headers.forEach((val, key) => {
        res.setHeader(key, val)
      })
      const buf = Buffer.from(await webRes.arrayBuffer())
      res.end(buf)
    } catch (err) {
      res.statusCode = 500
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify({ error: err?.message || 'Local API middleware error' }))
    }
  })
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'pushkaralu-unified-api-middleware',
        configureServer(server) {
          attachApiMiddleware(server.middlewares, env)
        },
        configurePreviewServer(server) {
          attachApiMiddleware(server.middlewares, env)
        },
      },
    ],
  }
})
