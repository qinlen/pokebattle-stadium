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

describe('savaş hızı tercihi', () => {
  it('seçimi saklar ve abonelere haber verir', async () => {
    const pace = await import('./battlePace')
    const listener = vi.fn()
    const unsubscribe = pace.subscribeBattlePace(listener)
    pace.setBattlePace('rapid')
    expect(pace.getBattlePace()).toBe('rapid')
    expect(store.get('pokebattle_battle_pace')).toBe('rapid')
    expect(listener).toHaveBeenCalledTimes(1)
    pace.setBattlePace('rapid')
    expect(listener).toHaveBeenCalledTimes(1)
    unsubscribe()
    pace.setBattlePace('fast')
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('döngü sırası normal, hızlı, çok hızlıdır', async () => {
    const pace = await import('./battlePace')
    expect(pace.cycleBattlePace().label).toBe('Hızlı')
    expect(pace.cycleBattlePace().label).toBe('Çok hızlı')
    expect(pace.cycleBattlePace().label).toBe('Normal')
  })
})
