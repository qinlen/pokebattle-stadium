import { describe, expect, it } from 'vitest'
import {
  advanceEvent, checkEvent, eventPhaseAt, eventProfile, eventRemainingMs, eventReversed, EVENT_CHANCE,
  EVENT_COOLDOWN_MS, EVENT_FOLLOW_MS, EVENT_OMEN_MS, EVENT_STEP_THRESHOLD, startEvent,
} from './naturalEvents'
import { WORLD_REGIONS } from '../data/worldMaps'

const azure = WORLD_REGIONS.find((r) => r.id === 'azure-coast')!
const verdant = WORLD_REGIONS.find((r) => r.id === 'verdant-meadow')!

const input = (over: Partial<Parameters<typeof checkEvent>[0]> = {}) => ({
  region: azure,
  period: 'day' as const,
  steps: EVENT_STEP_THRESHOLD,
  now: 1_000_000,
  remainingPeriodMs: 300_000,
  lastClosedAt: null,
  activeEvent: null,
  teamUsable: true,
  routeFree: true,
  rand: () => 0.05,
  ...over,
})

describe('eventProfile', () => {
  it('altı bölgenin profili var', () => {
    for (const region of WORLD_REGIONS) expect(eventProfile(region.id)).not.toBeNull()
  })

  it('Azure gündüz Ayna, Crimson gündüz Dev', () => {
    expect(eventProfile('azure-coast')?.kind).toBe('mirror')
    expect(eventProfile('crimson-caldera')?.kind).toBe('giant')
  })
})

describe('checkEvent', () => {
  it('eşik öncesi ve engel sırasında ilerlemeyi saklar, yalnız zar atılınca sıfırlar', () => {
    let steps = 0
    let rolls = 0
    const walk = (routeFree = true, roll = 0.15) => {
      const result = advanceEvent(input({ steps, routeFree, rand: () => { rolls++; return roll } }))
      steps = result.steps
      return result.check.ok
    }
    for (let i = 1; i <= 23; i++) { walk(); expect(steps).toBe(i) }
    walk(false)
    expect([steps, rolls]).toEqual([24, 0])
    expect(walk()).toBe(false)
    expect([steps, rolls]).toEqual([0, 1])
    for (let i = 1; i <= 23; i++) walk()
    expect(walk(true, 0.149)).toBe(true)
    expect([steps, rolls]).toEqual([0, 2])
  })

  it('uygun koşulda zar atar', () => {
    expect(checkEvent(input())).toEqual({ ok: true, roll: 0.05 })
  })

  it('yanlış vakitte olay başlamaz', () => {
    expect(checkEvent(input({ region: verdant, period: 'day' }))).toEqual({ ok: false, reason: 'period' })
  })

  it('24 adımdan önce zar atılmaz', () => {
    expect(checkEvent(input({ steps: EVENT_STEP_THRESHOLD - 1 }))).toEqual({ ok: false, reason: 'steps' })
  })

  it('bir oyun günü bekleme uygular', () => {
    expect(checkEvent(input({ lastClosedAt: 1_000_000 - 1000 }))).toEqual({ ok: false, reason: 'cooldown' })
    expect(checkEvent(input({ lastClosedAt: 1_000_000 - EVENT_COOLDOWN_MS })).ok).toBe(true)
  })

  it('aynı anda tek olay', () => {
    const active = startEvent('azure-coast', 'mirror', 'staryu', 'u1', 0, 24, 0.1)
    expect(checkEvent(input({ activeEvent: active }))).toEqual({ ok: false, reason: 'active' })
  })

  it('dönem sonuna 120 saniyeden az kaldıysa başlamaz', () => {
    expect(checkEvent(input({ remainingPeriodMs: 60_000 }))).toEqual({ ok: false, reason: 'period-time' })
  })

  it('zar eşiğin üstündeyse olay yok', () => {
    expect(checkEvent(input({ rand: () => EVENT_CHANCE }))).toEqual({ ok: false, reason: 'roll' })
  })

  it('savaşabilir takım yoksa olay yok', () => {
    expect(checkEvent(input({ teamUsable: false }))).toEqual({ ok: false, reason: 'team' })
  })
})

describe('yaşam döngüsü', () => {
  const event = startEvent('azure-coast', 'mirror', 'staryu', 'u1', 0, 24, 0.1)

  it('önce öncü işaret, sonra takip', () => {
    expect(eventPhaseAt(event, 0)).toBe('omen')
    expect(eventPhaseAt(event, EVENT_OMEN_MS - 1)).toBe('omen')
    expect(eventPhaseAt(event, EVENT_OMEN_MS)).toBe('follow')
  })

  it('son 10 saniyede kapanış ve ters sönme', () => {
    const end = EVENT_OMEN_MS + EVENT_FOLLOW_MS
    expect(eventPhaseAt(event, end - 10_000)).toBe('closing')
    expect(eventReversed(event, end - 5_000)).toBe(true)
    expect(eventPhaseAt(event, end)).toBe('closed')
  })

  it('kalan süre sıfırın altına inmez', () => {
    expect(eventRemainingMs(event, EVENT_OMEN_MS + EVENT_FOLLOW_MS + 5000)).toBe(0)
  })
})
