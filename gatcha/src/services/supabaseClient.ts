import { APP_VERSION, RUNNING_CODE_HASH } from '../utils/appVersion'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export const REMEMBER_ME_KEY = 'pokebattle.auth.remember'

function safeStorage(kind: 'local' | 'session'): Storage | null {
  try {
    if (typeof window === 'undefined') return null
    return kind === 'local' ? window.localStorage : window.sessionStorage
  } catch {
    return null
  }
}

export function getRememberMe(): boolean {
  const local = safeStorage('local')
  if (!local) return true
  const raw = local.getItem(REMEMBER_ME_KEY)
  return raw !== '0'
}

export function setRememberMe(remember: boolean): void {
  const local = safeStorage('local')
  if (!local) return
  try {
    local.setItem(REMEMBER_ME_KEY, remember ? '1' : '0')
  } catch {
    // Depolama kapalıysa varsayılan davranış devam eder.
  }
}

/**
 * "Beni Hatırla" açıkken oturum localStorage'da kalıcı tutulur; kapalıyken
 * yalnızca sessionStorage'a yazılır ve tarayıcı/sekme kapanınca sona erer.
 */
export const authStorage = {
  getItem(key: string): string | null {
    const local = safeStorage('local')
    const session = safeStorage('session')
    return local?.getItem(key) ?? session?.getItem(key) ?? null
  },
  setItem(key: string, value: string): void {
    const local = safeStorage('local')
    const session = safeStorage('session')
    if (getRememberMe()) {
      local?.setItem(key, value)
      session?.removeItem(key)
    } else {
      session?.setItem(key, value)
      local?.removeItem(key)
    }
  },
  removeItem(key: string): void {
    const local = safeStorage('local')
    const session = safeStorage('session')
    local?.removeItem(key)
    session?.removeItem(key)
  },
}

const supabaseUrl = ((import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? '').trim()
const supabaseKey = ((import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) ?? '').trim()

export const isCloudConfigured = Boolean(supabaseUrl && supabaseKey)

export const supabase: SupabaseClient | null = isCloudConfigured
  ? createClient(supabaseUrl, supabaseKey, {
      global: {
        headers: { 'x-game-version': APP_VERSION, 'x-game-hash': RUNNING_CODE_HASH },
        fetch: async (url, options) => {
          const response = await fetch(url,options)
          if (response.status === 426 && typeof window !== 'undefined') window.dispatchEvent(new Event('game-outdated'))
          return response
        },
      },
      auth: {
        storage: authStorage,
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null
