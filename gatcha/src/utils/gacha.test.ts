import { describe, expect, it } from 'vitest'
import {
  GACHA_CRYSTAL_COST,
  GACHA_GOLD_COST,
  GACHA_PITY_LIMIT,
  gachaCost,
  rarityStyle,
  rollGacha,
  type GachaState,
} from './gacha'

const pool = [
  { speciesId: 'a', rarity: 'Standard' as const },
  { speciesId: 'b', rarity: 'Rare' as const },
  { speciesId: 'c', rarity: 'Legendary' as const },
]

const fresh: GachaState = { pulls: 0, pity: 0 }

describe('gachaCost', () => {
  it('kristal varsa önce kristali seçer', () => {
    expect(gachaCost({ evoCrystal: 2, gold: 999 })).toEqual({ kind: 'crystal', amount: GACHA_CRYSTAL_COST })
  })

  it('kristal yoksa altına düşer', () => {
    expect(gachaCost({ evoCrystal: 0, gold: GACHA_GOLD_COST })).toEqual({ kind: 'gold', amount: GACHA_GOLD_COST })
  })

  it('ikisi de yetmezse null döner', () => {
    expect(gachaCost({ evoCrystal: 0, gold: GACHA_GOLD_COST - 1 })).toBeNull()
  })
})

describe('rollGacha', () => {
  it('pity dolmadan havuzdan çeker ve sayacı artırır', () => {
    const result = rollGacha(pool, fresh, () => 0)
    expect(result.pick.speciesId).toBe('a')
    expect(result.guaranteed).toBe(false)
    expect(result.state).toEqual({ pulls: 1, pity: 1 })
  })

  it('onuncu çekilişte efsanevi garanti eder ve pity sıfırlar', () => {
    const result = rollGacha(pool, { pulls: 9, pity: GACHA_PITY_LIMIT - 1 }, () => 0)
    expect(result.guaranteed).toBe(true)
    expect(result.pick.rarity).toBe('Legendary')
    expect(result.state).toEqual({ pulls: 10, pity: 0 })
  })

  it('efsanevi çıkınca pity sıfırlanır', () => {
    const result = rollGacha(pool, { pulls: 3, pity: 3 }, () => 0.99)
    expect(result.pick.rarity).toBe('Legendary')
    expect(result.state.pity).toBe(0)
  })

  it('efsanevi havuzda yoksa garanti normal çekilişe döner ve sayaç sıfırlanır', () => {
    const result = rollGacha(pool.slice(0, 2), { pulls: 9, pity: 9 }, () => 0)
    expect(result.guaranteed).toBe(true)
    expect(result.pick.rarity).toBe('Standard')
    expect(result.state.pity).toBe(0)
  })
})

describe('rarityStyle', () => {
  it('üç nadirlik için Türkçe etiket ve renk verir', () => {
    expect(rarityStyle('Legendary').label).toBe('Efsanevi')
    expect(rarityStyle('Rare').label).toBe('Nadir')
    expect(rarityStyle(undefined).label).toBe('Standart')
    expect(rarityStyle('Legendary').bg).not.toBe(rarityStyle('Rare').bg)
  })
})
