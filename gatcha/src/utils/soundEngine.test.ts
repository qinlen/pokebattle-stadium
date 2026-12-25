import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SoundEngine, AMBIENCE_DUCK_DB, TYPE_VOICE } from './soundEngine'

const STORAGE_KEY = 'pokebattle.audio.v1'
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

const stored = () => JSON.parse(store.get(STORAGE_KEY) ?? '{}')

beforeEach(() => {
  store.clear()
  vi.stubGlobal('localStorage', localStorageStub)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('SoundEngine ses yolu', () => {
  it('varsayılan seviyeleri döndürür', () => {
    const engine = new SoundEngine()
    expect(engine.getVolumes()).toEqual({ master: 0.85, sfx: 1, music: 0.5, ambience: 0.5 })
    expect(engine.enabled).toBe(true)
  })

  it('seviyeyi 0-1 aralığına kırpar', () => {
    const engine = new SoundEngine()
    engine.setVolume('sfx', 5)
    expect(engine.getVolumes().sfx).toBe(1)
    engine.setVolume('sfx', -3)
    expect(engine.getVolumes().sfx).toBe(0)
    engine.setVolume('music', Number.NaN)
    expect(engine.getVolumes().music).toBe(0)
  })

  it('seviyeyi depoya yazar ve yeni örnekte geri okur', () => {
    const engine = new SoundEngine()
    engine.setVolume('music', 0.25)
    engine.setVolume('master', 0.6)
    expect(stored().music).toBe(0.25)
    expect(stored().master).toBe(0.6)

    const reloaded = new SoundEngine()
    expect(reloaded.getVolumes().music).toBe(0.25)
    expect(reloaded.getVolumes().master).toBe(0.6)
  })

  it('susturma durumunu kalıcı tutar', () => {
    const engine = new SoundEngine()
    engine.enabled = false
    expect(stored().muted).toBe(true)

    const reloaded = new SoundEngine()
    expect(reloaded.enabled).toBe(false)
    expect(reloaded.getVolumes().master).toBe(0.85)
  })

  it('bozuk kaydı yok sayıp varsayılana döner', () => {
    store.set(STORAGE_KEY, '{bozuk')
    const engine = new SoundEngine()
    expect(engine.getVolumes()).toEqual({ master: 0.85, sfx: 1, music: 0.5, ambience: 0.5 })
  })

  it('getVolumes kopya döndürür', () => {
    const engine = new SoundEngine()
    const snapshot = engine.getVolumes()
    snapshot.music = 0
    expect(engine.getVolumes().music).toBe(0.5)
  })

  it('bağlam yokken seviye sıfır döner', () => {
    const engine = new SoundEngine()
    expect(engine.getLevel()).toBe(0)
    expect(engine.currentTrack).toBeNull()
  })
})

describe('SoundEngine tür sesi ve erişilebilirlik', () => {
  it('18 tür için osilatör, kesim ve süpürme tanımlı', () => {
    const voices = Object.values(TYPE_VOICE)
    expect(voices).toHaveLength(18)
    for (const voice of voices) {
      expect(['sine', 'square', 'sawtooth', 'triangle']).toContain(voice.wave)
      expect(voice.cutoff).toBeGreaterThan(0)
      expect(['up', 'down', 'flat']).toContain(voice.sweep)
      expect(voice.base).toBeGreaterThan(0)
    }
  })

  it('türler farklı kesim ve süpürme kombinasyonlarına dağılır', () => {
    const combos = new Set(Object.values(TYPE_VOICE).map((v) => `${v.wave}|${v.sweep}|${v.cutoff}`))
    expect(combos.size).toBe(18)
    expect(new Set(Object.values(TYPE_VOICE).map((v) => v.sweep)).size).toBe(3)
  })

  it('azaltılmış ses tercihini depoya yazar ve geri okur', () => {
    const engine = new SoundEngine()
    expect(engine.reducedSound).toBe(false)
    engine.reducedSound = true
    expect(stored().reducedSound).toBe(true)
    expect(new SoundEngine().reducedSound).toBe(true)
  })

  it('açılışta sessiz tercihi yeni örnekte sesi kapatır', () => {
    const engine = new SoundEngine()
    engine.startMuted = true
    expect(stored().startMuted).toBe(true)
    const reloaded = new SoundEngine()
    expect(reloaded.startMuted).toBe(true)
    expect(reloaded.enabled).toBe(false)
  })

  it('ortam sesi savaşta -12 dB kısılır', () => {
    const engine = new SoundEngine()
    expect(engine.ambienceDuckDb).toBe(0)
    engine.setAmbienceDuck(true)
    expect(engine.ambienceDuckDb).toBe(AMBIENCE_DUCK_DB)
    expect(AMBIENCE_DUCK_DB).toBe(-12)
    engine.setAmbienceDuck(false)
    expect(engine.ambienceDuckDb).toBe(0)
  })

  it('bağlam yokken ortam sesi başlatmak çökmez', () => {
    const engine = new SoundEngine()
    engine.startAmbience('wave')
    expect(engine.currentAmbience).toBeNull()
    engine.stopAmbience()
    expect(engine.currentAmbience).toBeNull()
  })

  it('ortam sesi seviyesini saklar ve geri okur', () => {
    const engine = new SoundEngine()
    engine.setVolume('ambience', 0.3)
    expect(stored().ambience).toBe(0.3)
    expect(new SoundEngine().getVolumes().ambience).toBe(0.3)
  })
})
