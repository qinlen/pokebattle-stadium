import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  cycleVfxQuality,
  getVfxQuality,
  isBalancedPerf,
  scaledCount,
  setVfxQuality,
  subscribeVfxQuality,
  VFX_QUALITY_ORDER,
  VFX_SCALE,
} from './vfxQuality'

const store = new Map<string, string>()
const localStorageStub = {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => {
    store.set(key, value)
  },
  removeItem: (key: string) => {
    store.delete(key)
  },
  clear: () => store.clear(),
  key: (index: number) => [...store.keys()][index] ?? null,
  get length() {
    return store.size
  },
}

beforeEach(() => {
  store.clear()
  vi.stubGlobal('localStorage', localStorageStub)
  setVfxQuality('medium')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('VFX kalite kademesi', () => {
  it('üç kademe ve ölçek tanımlar', () => {
    expect(VFX_QUALITY_ORDER).toEqual(['low', 'medium', 'high'])
    expect(VFX_SCALE.low).toBeLessThan(VFX_SCALE.medium)
    expect(VFX_SCALE.high).toBeGreaterThan(VFX_SCALE.medium)
  })

  it('parçacık sayısını ölçekler ve en az bir tutar', () => {
    expect(scaledCount(20, 0.4)).toBe(8)
    expect(scaledCount(20, 1)).toBe(20)
    expect(scaledCount(20, 1.6)).toBe(32)
    expect(scaledCount(1, 0.4)).toBe(1)
  })

  it('kademeyi döngüsel değiştirir', () => {
    setVfxQuality('low')
    expect(cycleVfxQuality()).toBe('medium')
    expect(cycleVfxQuality()).toBe('high')
    expect(cycleVfxQuality()).toBe('low')
    expect(getVfxQuality()).toBe('low')
  })

  it('seçimi depoya yazar', () => {
    setVfxQuality('high')
    expect(store.get('pokebattle.vfx.v1')).toBe('high')
  })

  it('abonelere haber verir ve bırakınca keser', () => {
    const seen: string[] = []
    const off = subscribeVfxQuality((q) => seen.push(q))
    setVfxQuality('low')
    setVfxQuality('high')
    off()
    setVfxQuality('medium')
    expect(seen).toEqual(['low', 'high'])
  })

  it('aynı değeri tekrar yazmaz', () => {
    const seen: string[] = []
    const off = subscribeVfxQuality((q) => seen.push(q))
    setVfxQuality('medium')
    expect(seen).toHaveLength(0)
    off()
  })

  it('düşük kalitede balanced, yüksek kalitede full performans modu döndürür', () => {
    setVfxQuality('low')
    expect(isBalancedPerf()).toBe(true)
    setVfxQuality('high')
    expect(isBalancedPerf()).toBe(false)
  })
})
