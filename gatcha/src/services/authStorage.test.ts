import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

function createMemoryStorage(): Storage {
  const map = new Map<string, string>()
  return {
    get length() { return map.size },
    clear() { map.clear() },
    getItem(key) { return map.has(key) ? map.get(key)! : null },
    key(index) { return Array.from(map.keys())[index] ?? null },
    removeItem(key) { map.delete(key) },
    setItem(key, value) { map.set(key, String(value)) },
  }
}

describe('authStorage (Beni Hatırla)', () => {
  beforeEach(() => {
    vi.stubGlobal('window', {
      localStorage: createMemoryStorage(),
      sessionStorage: createMemoryStorage(),
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it('Beni Hatırla açıkken oturumu localStorage içinde tutar', async () => {
    const { authStorage, setRememberMe, getRememberMe } = await import('./supabaseClient')
    setRememberMe(true)
    expect(getRememberMe()).toBe(true)

    authStorage.setItem('sb-test-auth', '{"token":"abc"}')
    expect(window.localStorage.getItem('sb-test-auth')).toBe('{"token":"abc"}')
    expect(window.sessionStorage.getItem('sb-test-auth')).toBeNull()
    expect(authStorage.getItem('sb-test-auth')).toBe('{"token":"abc"}')
  })

  it('Beni Hatırla kapalıyken oturumu yalnızca sessionStorage içinde tutar', async () => {
    const { authStorage, setRememberMe, getRememberMe } = await import('./supabaseClient')
    setRememberMe(true)
    authStorage.setItem('sb-test-auth', '{"old":1}')

    setRememberMe(false)
    expect(getRememberMe()).toBe(false)
    authStorage.setItem('sb-test-auth', '{"sessionOnly":true}')

    expect(window.localStorage.getItem('sb-test-auth')).toBeNull()
    expect(window.sessionStorage.getItem('sb-test-auth')).toBe('{"sessionOnly":true}')
    expect(authStorage.getItem('sb-test-auth')).toBe('{"sessionOnly":true}')
  })

  it('removeItem her iki depodan da oturum izini temizler', async () => {
    const { authStorage, setRememberMe } = await import('./supabaseClient')
    setRememberMe(true)
    authStorage.setItem('sb-k', '1')
    window.sessionStorage.setItem('sb-k', '2')

    authStorage.removeItem('sb-k')
    expect(window.localStorage.getItem('sb-k')).toBeNull()
    expect(window.sessionStorage.getItem('sb-k')).toBeNull()
  })
})
