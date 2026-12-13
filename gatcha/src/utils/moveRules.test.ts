import { describe, expect, it } from 'vitest'
import { createPokemonAtLevel } from '../data/fullPokedexDb'
import {
  balanceMove,
  changeStages,
  damageRange,
  getStageMultiplier,
  moveAccuracy,
  rankedMove,
  rankedPower,
  resolveActionStatus,
  STAGE_LIMIT,
  supportHealing,
  targetsOpponent,
} from './moveRules'
import type { MoveDefinition } from '../types/battle'

function mon(speciesId = 'charmander', level = 20) {
  return createPokemonAtLevel(speciesId, level)
}

const tackle: MoveDefinition = {
  id: 'tackle',
  name: 'Tackle',
  type: 'Normal',
  category: 'Physical',
  power: 40,
  accuracy: 100,
  maxPp: 40,
  description: 'Tackle',
}

describe('getStageMultiplier', () => {
  it('kademesiz çarpanı 1 döner', () => {
    expect(getStageMultiplier(0)).toBe(1)
  })

  it('pozitif kademeleri büyütür', () => {
    expect(getStageMultiplier(1)).toBe(1.3)
    expect(getStageMultiplier(2)).toBe(1.6)
    expect(getStageMultiplier(4)).toBe(2)
  })

  it('negatif kademeleri tersine çevirir', () => {
    expect(getStageMultiplier(-2)).toBeCloseTo(1 / 1.6, 10)
  })

  it('sınırın ötesini kırpar', () => {
    expect(getStageMultiplier(STAGE_LIMIT + 5)).toBe(2)
    expect(getStageMultiplier(-STAGE_LIMIT - 5)).toBeCloseTo(0.5, 10)
  })
})

describe('changeStages', () => {
  it('kademeleri uygular ve etiket üretir', () => {
    const result = changeStages(mon(), { atk: 2 })
    expect(result.stages.atk).toBe(2)
    expect(result.labels).toEqual(['fiziksel saldırı +2'])
  })

  it('sınırda kırpar', () => {
    const result = changeStages(mon(), { atk: 3 })
    expect(result.stages.atk).toBe(3)
    const again = changeStages({ ...mon(), stages: { ...mon().stages, atk: STAGE_LIMIT } }, { atk: 2 })
    expect(again.stages.atk).toBe(STAGE_LIMIT)
  })

  it('değişmeyen kademe için etiket üretmez', () => {
    const maxed = { ...mon(), stages: { ...mon().stages, atk: STAGE_LIMIT } }
    expect(changeStages(maxed, { atk: 1 }).labels).toEqual([])
  })
})

describe('damageRange', () => {
  it('aralığı okunur biçimde yazar', () => {
    expect(damageRange({ minDamage: 10, maxDamage: 20 } as never)).toBe('10–20 HP')
  })

  it('eşit hasarda tek sayı yazar', () => {
    expect(damageRange({ minDamage: 15, maxDamage: 15 } as never)).toBe('15 HP')
  })
})

describe('rankedPower', () => {
  it('rank başına %10 güç ekler', () => {
    expect(rankedPower(tackle, 1)).toBe(40)
    expect(rankedPower(tackle, 2)).toBe(44)
    expect(rankedPower(tackle, 3)).toBe(48)
  })
})

describe('rankedMove', () => {
  it('rank başına 2 PP ekler', () => {
    expect(rankedMove(tackle, 1).maxPp).toBe(40)
    expect(rankedMove(tackle, 3).maxPp).toBe(44)
  })

  it('harcanan PPyi düşer ve sıfırın altına inmez', () => {
    expect(rankedMove(tackle, 1, 5).pp).toBe(35)
    expect(rankedMove(tackle, 1, 999).pp).toBe(0)
  })
})

describe('balanceMove', () => {
  it('105 üstü gücü tavana çeker', () => {
    const strong = balanceMove({ ...tackle, id: 'hyperbeam', power: 150, accuracy: 100 })
    expect(strong.power).toBe(105)
  })

  it('düşük isabette tavanı yükseltir', () => {
    const risky = balanceMove({ ...tackle, id: 'stoneedge', power: 150, accuracy: 80 })
    expect(risky.power).toBe(125)
  })

  it('kendini bayıltan hamleyi sabitler', () => {
    expect(balanceMove({ ...tackle, id: 'explosion', power: 250, isSelfKO: true }).power).toBe(180)
    expect(balanceMove({ ...tackle, id: 'selfdestruct', power: 250, isSelfKO: true }).power).toBe(160)
  })

  it('açıklama metnini yeniden üretir', () => {
    expect(balanceMove({ ...tackle, description: '' }).description.length).toBeGreaterThan(0)
  })
})

describe('moveAccuracy', () => {
  it('alwaysHits hamlesi her zaman 100 döner', () => {
    expect(moveAccuracy(mon(), mon(), { ...tackle, accuracy: 30, alwaysHits: true })).toBe(100)
  })

  it('isabet değerini korur', () => {
    expect(moveAccuracy(mon(), mon(), { ...tackle, accuracy: 80 })).toBe(80)
  })

  it('isabet kademesiyle artar ve 100ü aşmaz', () => {
    const user = { ...mon(), stages: { ...mon().stages, accuracy: 2 } }
    expect(moveAccuracy(user, mon(), { ...tackle, accuracy: 80 })).toBe(100)
  })
})

describe('targetsOpponent', () => {
  it('hasar veren hamle rakibi hedefler', () => {
    expect(targetsOpponent(tackle)).toBe(true)
  })

  it('sadece kendini güçlendiren hamle rakibi hedeflemez', () => {
    expect(targetsOpponent({ ...tackle, id: 'swordsdance', category: 'Status', power: 0, selfStatChange: { atk: 2 } })).toBe(false)
  })

  it('rakip statını düşüren durum hamlesi rakibi hedefler', () => {
    expect(targetsOpponent({ ...tackle, id: 'growl', category: 'Status', power: 0, foeStatChange: { atk: -1 } })).toBe(true)
  })
})

describe('supportHealing', () => {
  it('rank başına %5 iyileştirme ekler', () => {
    expect(supportHealing({ ...tackle, healPercent: 35 }, 1)).toBe(35)
    expect(supportHealing({ ...tackle, healPercent: 35 }, 3)).toBe(45)
  })
})

describe('uyku ve donma', () => {
  it('uyurken düşük zarda uyanır, yüksek zarda hamle yapamaz', () => {
    expect(resolveActionStatus('SLP', 'tackle', 0.1)).toEqual({ incapacitated: false, recovers: true })
    expect(resolveActionStatus('SLP', 'tackle', 0.9)).toEqual({ incapacitated: true, recovers: false })
  })
  it('donukken %20 ihtimalle çözülür', () => {
    expect(resolveActionStatus('FRZ', 'tackle', 0.19)).toEqual({ incapacitated: false, recovers: true })
    expect(resolveActionStatus('FRZ', 'tackle', 0.2)).toEqual({ incapacitated: true, recovers: false })
  })
  it('Sleep Talk ve Snore uyurken kullanılabilir ve uykuyu bozmaz', () => {
    expect(resolveActionStatus('SLP', 'sleeptalk', 0.99)).toEqual({ incapacitated: false, recovers: false })
    expect(resolveActionStatus('SLP', 'snore', 0.99)).toEqual({ incapacitated: false, recovers: false })
  })
  it('diğer durumlar hamleyi engellemez', () => {
    for (const s of ['none', 'BRN', 'PAR', 'PSN'] as const) {
      expect(resolveActionStatus(s, 'tackle', 0.99)).toEqual({ incapacitated: false, recovers: false })
    }
  })
})
