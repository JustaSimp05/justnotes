// Where the accounts live: a Supabase project. Its address and its public key come from the
// environment of the build (see .env.example). Without them the app works exactly as it does
// without an account, and nothing about accounts is shown.

export type AccountConfig = { url: string; anonKey: string }

export type AccountEnv = {
  VITE_SUPABASE_URL?: string
  VITE_SUPABASE_ANON_KEY?: string
}

// The secret keys of Supabase give full access to the data of every user. They must never be in
// an app that people install, so they are refused, whatever the reason they ended up here.
export function isSecretKey(key: string): boolean {
  if (key.startsWith('sb_secret_')) return true
  const payload = key.split('.')[1]
  if (!payload) return false
  try {
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
    const role = (JSON.parse(json) as { role?: unknown }).role
    return role === 'service_role'
  } catch {
    return false
  }
}

function isValidUrl(value: string): boolean {
  try {
    const url = new URL(value)
    if (url.protocol === 'https:') return true
    // A local Supabase for development.
    return url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  } catch {
    return false
  }
}

export function readAccountConfig(env: AccountEnv): AccountConfig | null {
  const url = env.VITE_SUPABASE_URL?.trim() ?? ''
  const anonKey = env.VITE_SUPABASE_ANON_KEY?.trim() ?? ''
  if (!isValidUrl(url) || anonKey === '' || isSecretKey(anonKey)) return null
  return { url: url.replace(/\/+$/, ''), anonKey }
}
