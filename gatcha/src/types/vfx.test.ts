import { describe, expect, it } from 'vitest'
import { makeVfxEvent, VFX_DURATION, VFX_KINDS, VFX_LABELS, type VfxKind } from './vfx'

describe('VFX olay kataloğu', () => {
  it('dokuz olay türü tanımlar', () => {
    expect(VFX_KINDS).toHaveLength(9)
    expect(new Set(VFX_KINDS).size).toBe(9)
    expect(VFX_KINDS).toEqual([
      'cast', 'impact', 'faint', 'awaken', 'evolve', 'catch', 'shieldBreak', 'levelUp', 'weatherShift',
    ])
  })

  it('her olayın pozitif süresi ve etiketi var', () => {
    for (const kind of VFX_KINDS) {
      expect(VFX_DURATION[kind]).toBeGreaterThan(0)
      expect(VFX_LABELS[kind].length).toBeGreaterThan(2)
    }
  })

  it('olay kaydını kimlik, süre ve tohumla üretir', () => {
    const event = makeVfxEvent('awaken', 'player', 7, { uid: 'mon-1', type: 'Dragon' })
    expect(event.id).toBe('awaken-7')
    expect(event.kind).toBe('awaken')
    expect(event.side).toBe('player')
    expect(event.duration).toBe(VFX_DURATION.awaken)
    expect(event.uid).toBe('mon-1')
    expect(event.type).toBe('Dragon')
    expect(event.seed).toBeGreaterThanOrEqual(0)
    expect(event.seed).toBeLessThan(1)
  })

  it('ardışık kimlikler benzersiz', () => {
    const ids = Array.from({ length: 40 }, (_, i) => makeVfxEvent('faint', 'foe', i + 1).id)
    expect(new Set(ids).size).toBe(40)
  })

  it('tohum dizisi tekdüze dağılır', () => {
    const seeds = Array.from({ length: 64 }, (_, i) => makeVfxEvent('impact', 'arena', i + 1).seed)
    const mean = seeds.reduce((a, b) => a + b, 0) / seeds.length
    expect(mean).toBeGreaterThan(0.3)
    expect(mean).toBeLessThan(0.7)
    expect(new Set(seeds).size).toBeGreaterThan(60)
  })

  it('her tür için kayıt üretilebilir', () => {
    const kinds: VfxKind[] = [...VFX_KINDS]
    for (const kind of kinds) {
      const event = makeVfxEvent(kind, 'arena', 1)
      expect(event.kind).toBe(kind)
      expect(event.startedAt).toBeGreaterThan(0)
    }
  })
})
