/**
 * Supabase client configuration (architecture.md Sections 12 & 14).
 * Uses only public anon key from Vite env; never holds service-role secrets.
 * Automatically falls back to local/offline-resilient demo store if env vars are unset.
 */

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || ''
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || ''

export function isSupabaseConfigured() {
  return Boolean(
    SUPABASE_URL &&
      SUPABASE_ANON_KEY &&
      !SUPABASE_URL.includes('your-project-id') &&
      !SUPABASE_ANON_KEY.includes('your-public-anon-key'),
  )
}

export async function supabaseFetch(path, options = {}) {
  if (!isSupabaseConfigured()) {
    return null
  }
  const url = `${SUPABASE_URL.replace(/\/$/, '')}/rest/v1/${path}`
  const response = await fetch(url, {
    ...options,
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
      ...options.headers,
    },
  })
  if (!response.ok) {
    throw new Error(`Supabase error ${response.status}`)
  }
  if (response.status === 204) return null
  return response.json()
}
