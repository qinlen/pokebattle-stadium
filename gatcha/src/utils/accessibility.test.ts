import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const store = new Map<string, string>()
const localStorageStub = {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => { store.set(key, value) },
  removeItem: (key: string) => { store.delete(key) },
  clear: () => store.clear(),
  key: (index: number) => [...store.keys()][index] ?? null,
  get length() { return store.size },
}

beforeEach(() => {
  store.clear()
  vi.stubGlobal('localStorage', localStorageStub)
  vi.resetModules()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('erişilebilirlik tercihleri', () => {
  it('varsayılan olarak sistem hareketini ve normal yazıyı seçer', async () => {
    const a11y = await import('./accessibility')
    expect(a11y.getAccessibilitySettings()).toEqual({ motion: 'system', textSize: 'normal' })
    expect(a11y.prefersReducedMotion()).toBe(false)
  })

  it('hareketi azalt tercihini sistem ayarından bağımsız uygular ve saklar', async () => {
    const a11y = await import('./accessibility')
    a11y.setMotionPreference('reduce')
    expect(a11y.prefersReducedMotion()).toBe(true)
    expect(JSON.parse(store.get('pokebattle.accessibility.v1')!)).toEqual({ motion: 'reduce', textSize: 'normal' })
    a11y.setMotionPreference('system')
    expect(a11y.prefersReducedMotion()).toBe(false)
  })

  it('yazı boyutu tercihini saklar ve abonelere haber verir', async () => {
    const a11y = await import('./accessibility')
    const listener = vi.fn()
    const unsubscribe = a11y.subscribeAccessibility(listener)
    a11y.setTextSizePreference('large')
    expect(a11y.getAccessibilitySettings().textSize).toBe('large')
    expect(listener).toHaveBeenCalledTimes(1)
    a11y.setTextSizePreference('large')
    expect(listener).toHaveBeenCalledTimes(1)
    unsubscribe()
    a11y.setTextSizePreference('normal')
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('bozuk kaydı varsayılana döndürür', async () => {
    store.set('pokebattle.accessibility.v1', '{bozuk')
    const a11y = await import('./accessibility')
    expect(a11y.getAccessibilitySettings()).toEqual({ motion: 'system', textSize: 'normal' })
  })
})
