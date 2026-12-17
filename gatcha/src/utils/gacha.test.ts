import { describe, expect, it } from 'vitest'
import {
  GACHA_CRYSTAL_COST,
  GACHA_GOLD_COST,
  GACHA_PITY_LIMIT,
  GACHA_RARITY_WEIGHTS,
  gachaCost,
  normalizeGachaState,
  rarityOdds,
  rarityStyle,
  rollGacha,
  threadFill,
  threadLabel,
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

describe('ağırlıklı çekiliş', () => {
  it('rng 0 Standard kovasına düşer', () => {
    const result = rollGacha(pool, fresh, () => 0)
    expect(result.pick.rarity).toBe('Standard')
  })

  it('rng 0.75 Rare kovasına düşer', () => {
    const result = rollGacha(pool, fresh, () => 0.75)
    expect(result.pick.rarity).toBe('Rare')
  })

  it('rng 0.99 Legendary kovasına düşer', () => {
    const result = rollGacha(pool, fresh, () => 0.99)
    expect(result.pick.rarity).toBe('Legendary')
  })

  it('boş kova atlanır ve ağırlık kalan kovalara dağılır', () => {
    const result = rollGacha(pool.slice(0, 2), fresh, () => 0.99)
    expect(result.pick.rarity).toBe('Rare')
  })

  it('havuzda nadirlik yoksa tüm havuzdan eşit çeker', () => {
    const flat: { speciesId: string; rarity?: string }[] = [{ speciesId: 'x' }, { speciesId: 'y' }]
    const result = rollGacha(flat, fresh, () => 0.99)
    expect(result.pick.speciesId).toBe('y')
  })
})

describe('rarityOdds', () => {
  it('yüzdeler toplamı 100 ve etiketler Türkçe', () => {
    const odds = rarityOdds()
    expect(odds.reduce((sum, entry) => sum + entry.percent, 0)).toBe(100)
    expect(odds.map((entry) => entry.label)).toEqual(['Standart', 'Nadir', 'Efsanevi'])
    expect(odds.map((entry) => entry.rarity)).toEqual(['Standard', 'Rare', 'Legendary'])
    expect(GACHA_RARITY_WEIGHTS.Standard).toBeGreaterThan(GACHA_RARITY_WEIGHTS.Legendary)
  })
})

describe('normalizeGachaState', () => {
  it('bozuk girdiyi temizler', () => {
    const state = normalizeGachaState({ pulls: -5, pity: 99, pinnedType: 7 })
    expect(state).toEqual({ pulls: 0, pity: GACHA_PITY_LIMIT - 1 })
    expect('pinnedType' in state).toBe(false)
  })

  it('ondalık sayacı aşağı yuvarlar ve geçerli türü korur', () => {
    const state = normalizeGachaState({ pulls: 3.8, pity: 2.6, pinnedType: 'Fire' })
    expect(state).toEqual({ pulls: 3, pity: 2, pinnedType: 'Fire' })
  })

  it('nesne olmayan girdide boş durum verir', () => {
    expect(normalizeGachaState(null)).toEqual({ pulls: 0, pity: 0 })
    expect(normalizeGachaState('bozuk')).toEqual({ pulls: 0, pity: 0 })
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

describe('Kader İpliği', () => {
  const typed = [
    { speciesId: 'fire', rarity: 'Legendary' as const, types: ['Fire' as const] },
    { speciesId: 'water', rarity: 'Legendary' as const, types: ['Water' as const] },
    { speciesId: 'plain', rarity: 'Standard' as const, types: ['Normal' as const] },
  ]

  it('iplik doluluğu 0–1 arasında kalır', () => {
    expect(threadFill(0)).toBe(0)
    expect(threadFill(GACHA_PITY_LIMIT)).toBe(1)
    expect(threadFill(GACHA_PITY_LIMIT * 2)).toBe(1)
  })

  it('sabitlenen tür garanti anında öne alınır', () => {
    const result = rollGacha(typed, { pulls: 9, pity: GACHA_PITY_LIMIT - 1, pinnedType: 'Water' }, () => 0)
    expect(result.guaranteed).toBe(true)
    expect(result.pick.speciesId).toBe('water')
    expect(result.state.pinnedType).toBe('Water')
  })

  it('sabitlenen tür havuzda yoksa diğer efsaneviye düşer', () => {
    const result = rollGacha(typed, { pulls: 9, pity: GACHA_PITY_LIMIT - 1, pinnedType: 'Grass' }, () => 0)
    expect(result.guaranteed).toBe(true)
    expect(result.pick.rarity).toBe('Legendary')
  })

  it('sabit tür normal çekilişin havuzunu daraltmaz', () => {
    const result = rollGacha(typed, { pulls: 0, pity: 0, pinnedType: 'Water' }, () => 0)
    expect(result.guaranteed).toBe(false)
    expect(result.pick.speciesId).toBe('plain')
  })

  it('sabit yoksa durum nesnesi ek alan taşımaz', () => {
    const result = rollGacha(typed, fresh, () => 0.99)
    expect(result.state).toEqual({ pulls: 1, pity: 0 })
    expect('pinnedType' in result.state).toBe(false)
  })

  it('etiket kalan çekilişi ve sabit türü yazar', () => {
    expect(threadLabel(0)).toContain('Garantiye 10')
    expect(threadLabel(GACHA_PITY_LIMIT - 1)).toContain('garantili')
    expect(threadLabel(4, 'Fire')).toContain('Fire öne alınır')
  })
})
