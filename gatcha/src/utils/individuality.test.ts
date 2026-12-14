import { describe, expect, it } from 'vitest'
import { HIGHLIGHT_LABEL, individualLook } from './individuality'
import type { BaseStats } from '../types/battle'

const ivs = (over: Partial<BaseStats> = {}): BaseStats => ({ hp: 10, atk: 12, def: 8, spa: 20, spd: 14, spe: 16, ...over })

describe('individualLook', () => {
  it('aynı uid her zaman aynı görünümü verir', () => {
    const a = individualLook('wild:azure:1', ivs(), 'magikarp')
    const b = individualLook('wild:azure:1', ivs(), 'magikarp')
    expect(a).toEqual(b)
  })

  it('farklı uid farklı ölçek üretir', () => {
    const a = individualLook('uid-a', ivs(), 'magikarp')
    const b = individualLook('uid-b', ivs(), 'magikarp')
    expect(a.scale).not.toBe(b.scale)
  })

  it('ölçek 0,94–1,06 aralığında kalır', () => {
    for (let i = 0; i < 200; i++) {
      const look = individualLook(`uid-${i}`, ivs(), 'pidgey')
      expect(look.scale).toBeGreaterThanOrEqual(0.94)
      expect(look.scale).toBeLessThanOrEqual(1.06)
      expect(look.rhythm).toBeGreaterThanOrEqual(0.9)
      expect(look.rhythm).toBeLessThanOrEqual(1.1)
    }
  })

  it('en yüksek IV vurguyu seçer', () => {
    expect(individualLook('uid-x', ivs({ spa: 31 }), 'pidgey').highlight).toBe('spa')
    expect(individualLook('uid-x', ivs({ spe: 31 }), 'pidgey').highlight).toBe('spe')
  })

  it('IV yoksa nötr duruş kullanır', () => {
    const look = individualLook('uid-x', undefined, 'pidgey')
    expect(look.highlight).toBe('none')
    expect(HIGHLIGHT_LABEL[look.highlight]).toBe('Nötr duruş')
  })

  it('maskesi olmayan türde desen çizmez', () => {
    for (let i = 0; i < 50; i++) {
      expect(individualLook(`uid-${i}`, ivs(), 'rayquaza').pattern).toBe('none')
    }
  })
})
