import { describe, expect, it } from 'vitest'
import {
  GACHA_CRYSTAL_COST,
  GACHA_GOLD_COST,
  GACHA_ORB_WEIGHTS,
  GACHA_PITY_LIMIT,
  GACHA_RARITY_WEIGHTS,
  claimDaily,
  dailyAvailable,
  gachaCost,
  nextDailyReset,
  normalizeGachaState,
  rarityOdds,
  rarityStyle,
  rollGacha,
  speciesShare,
  threadFill,
  threadLabel,
  type GachaState,
} from './gacha'

const pool = [
  { speciesId: 'a', rarity: 'Common' as const },
  { speciesId: 'b', rarity: 'Rare' as const },
  { speciesId: 'c', rarity: 'Legendary' as const },
  { speciesId: 'd', rarity: 'Uncommon' as const },
  { speciesId: 'e', rarity: 'Epic' as const },
]

const fresh: GachaState = { pulls: 0, pity: 0 }

describe('günlük çağırma', () => {
  const morning = new Date('2026-12-31T11:59:59.999Z')
  const noon = new Date('2026-12-31T12:00:00Z')
  const evening = new Date('2026-12-31T23:59:59.999Z')
  const midnight = new Date('2027-01-01T00:00:00Z')

  it('UTC 00.00 ve 12.00 sınırlarında yenilenir, kayıt yükleme veya saat geri alma hak vermez', () => {
    const first = claimDaily(fresh, 'gold', false, 1, morning)!
    expect(first.lastDailyDate).toBe('2026-12-31T00:00:00.000Z')
    expect(nextDailyReset(morning)).toEqual(noon)
    expect(claimDaily(normalizeGachaState(first), 'gold', false, 1, morning)).toBeNull()

    const second = claimDaily(first, 'gold', false, 1, noon)!
    expect(second.lastDailyDate).toBe(noon.toISOString())
    expect(nextDailyReset(noon)).toEqual(midnight)
    const restored = normalizeGachaState(JSON.parse(JSON.stringify(second)))
    expect(claimDaily(restored, 'gold', false, 1, evening)).toBeNull()
    expect(dailyAvailable(restored, morning)).toBe(false)
    expect(claimDaily(restored, 'gold', false, 1, midnight)?.lastDailyDate).toBe(midnight.toISOString())
    expect(nextDailyReset(midnight)).toEqual(new Date('2027-01-01T12:00:00Z'))
  })

  it('saat diliminden bağımsız çalışır, kullanılmamış haklar birikmez', () => {
    const claimed = claimDaily(fresh, 'gold', false, 1, new Date('2026-12-31T15:00:00+03:00'))!
    expect(claimed.lastDailyDate).toBe(noon.toISOString())
    expect(dailyAvailable(claimed, new Date('2026-12-31T07:00:00-05:00'))).toBe(false)
    const later = new Date('2027-01-05T13:00:00Z')
    const once = claimDaily(claimed, 'gold', false, 1, later)!
    expect(claimDaily(once, 'gold', false, 1, later)).toBeNull()
  })

  it('önceki sürümde kullanılan günlük hakkı ilk UTC dilimine sayar', () => {
    const legacy = normalizeGachaState({ lastDailyDate: '2026-12-31' })
    expect(dailyAvailable(legacy, morning)).toBe(false)
    expect(dailyAvailable(legacy, noon)).toBe(true)
  })

  it('eski ve bozuk tarihler hakkı engellemez, yalnızca tekli standart çağırma hakkı kullanır', () => {
    for (const raw of [fresh, { lastDailyDate: '2027-02-29' }, { lastDailyDate: 123 }]) {
      expect(dailyAvailable(normalizeGachaState(raw), evening)).toBe(true)
    }
    expect(claimDaily(fresh, 'gold', false, 10, evening)).toBeNull()
    expect(claimDaily(fresh, 'gold', true, 1, evening)).toBeNull()
    expect(claimDaily(fresh, 'crystal', false, 1, evening)).toBeNull()
  })

  it('asıl garantiyi ilerletir ve deneme sayacını değiştirmez', () => {
    const state = claimDaily({ pulls: 58, pity: 58, trialPity: 7 }, 'gold', false, 1, evening)!
    const daily = rollGacha(pool, state, () => 0)
    expect(daily.state).toEqual({ ...state, pulls: 59, pity: 59 })
    const paid = rollGacha(pool, daily.state, () => 0, 'crystal')
    expect(paid.guaranteed).toBe(true)
    expect(paid.state).toEqual({ ...state, pulls: 60, pity: 0 })
    expect(dailyAvailable(rollGacha(pool, paid.state, () => 0, 'gold', true).state, evening)).toBe(false)
  })
})

describe('özel çağırma', () => {
  it('kristal oranları çekilişle eşleşir ve ortak garanti korunur', () => {
    const odds = rarityOdds('crystal')
    expect(odds.map(row => row.percent)).toEqual([0, 35, 45, 15, 5])
    for (let i = 0; i < 100; i++) {
      const { pick } = rollGacha(pool, fresh, () => (i + 0.5) / 100, 'crystal')
      expect(pick.rarity).toBe(i < 35 ? 'Uncommon' : i < 80 ? 'Rare' : i < 95 ? 'Epic' : 'Legendary')
    }
    const result = rollGacha(pool, { pity: 79, pulls: 79 }, () => 0, 'crystal')
    expect(result.pick.rarity).toBe('Legendary')
    expect(result.state.pity).toBe(0)
  })

  it('kristal efsanevi şansı altından belirgin şekilde yüksektir', () => {
    const gold = rarityOdds('gold').find(row => row.rarity === 'Legendary')!.percent
    const crystal = rarityOdds('crystal').find(row => row.rarity === 'Legendary')!.percent
    expect(crystal).toBeGreaterThan(gold)
    expect(crystal).toBeGreaterThanOrEqual(gold * 3)
  })

  it('özel küre oranları kristalden daha iyidir ve çekilişle birebir eşleşir', () => {
    const orb = rarityOdds('orb')
    const crystal = rarityOdds('crystal')
    expect(orb.map(row => row.percent)).toEqual([0, 20, 48, 24, 8])
    expect(orb.reduce((sum, row) => sum + row.percent, 0)).toBe(100)
    expect(GACHA_ORB_WEIGHTS.Legendary).toBeGreaterThan(crystal.find(row => row.rarity === 'Legendary')!.percent)
    expect(GACHA_ORB_WEIGHTS.Epic).toBeGreaterThan(crystal.find(row => row.rarity === 'Epic')!.percent)
    expect(GACHA_ORB_WEIGHTS.Uncommon).toBeLessThan(crystal.find(row => row.rarity === 'Uncommon')!.percent)
    for (let i = 0; i < 100; i++) {
      const { pick } = rollGacha(pool, fresh, () => (i + 0.5) / 100, 'orb')
      expect(pick.rarity).toBe(i < 20 ? 'Uncommon' : i < 68 ? 'Rare' : i < 92 ? 'Epic' : 'Legendary')
    }
  })

  it('kristal kendi içinde güçlü türleri daha çok öne çıkarır', () => {
    const pair = [
      { speciesId: 'strong', rarity: 'Legendary' as const, summonWeight: 0.2, crystalWeight: 0.04 },
      { speciesId: 'weak', rarity: 'Legendary' as const, summonWeight: 0.5, crystalWeight: 0.25 },
    ]
    expect(speciesShare(pair, pair[0], 'crystal')).toBeLessThan(speciesShare(pair, pair[0], 'gold'))
    expect(speciesShare(pair, pair[0], 'crystal') + speciesShare(pair, pair[1], 'crystal')).toBeCloseTo(1, 12)
    const crystal = rollGacha(pair, fresh, () => 0.05, 'crystal')
    expect(crystal.pick.speciesId).toBe('strong')
    const gold = rollGacha(pair, fresh, () => 0.05, 'gold')
    expect(gold.pick.speciesId).toBe('strong')
  })
})

it('deneme garantisi kaydedilir ve ücretli sayaçtan bağımsız çalışır', () => {
  const start = { pity: 59, pulls: 59, trialPity: 58, pinnedType: 'Water' as const }
  const step = rollGacha(pool, start, () => 0, 'gold', true)
  expect(step.state).toEqual({ ...start, trialPity: 59 })
  const next = normalizeGachaState(step.state)
  const typed = [...pool, { speciesId: 'water', rarity: 'Legendary' as const, types: ['Water' as const] }]
  const free = rollGacha(typed, next, () => 0, 'crystal', true)
  expect(free.guaranteed).toBe(true)
  expect(free.pick.speciesId).toBe('water')
  expect(free.state).toEqual({ ...start, trialPity: 0 })
  expect(rollGacha(pool, next, () => 0).state).toEqual({ ...start, pulls: 60, pity: 0, trialPity: 59 })
  expect(rollGacha(pool, start, () => .999, 'gold', true).state.trialPity).toBe(0)
})

describe('gachaCost', () => {
  it('onlu çağırmada seçilen kaynağın tamamı gerekir', () => {
    const stock = { gold: 16500, evoCrystal: 10 }
    expect(gachaCost(stock, 'gold', 10)).toEqual({ kind: 'gold', amount: 16500 })
    expect(gachaCost(stock, 'crystal', 10)).toEqual({ kind: 'crystal', amount: 10 })
    expect(gachaCost({ ...stock, gold: 16499 }, 'gold', 10)).toBeNull()
    expect(gachaCost({ ...stock, evoCrystal: 9 }, 'crystal', 10)).toBeNull()
  })
  it('kristal varsa önce kristali seçer', () => {
    expect(gachaCost({ evoCrystal: 2, gold: 999 })).toEqual({ kind: 'crystal', amount: GACHA_CRYSTAL_COST })
  })

  it('kristal yoksa altına düşer', () => {
    expect(gachaCost({ evoCrystal: 0, gold: GACHA_GOLD_COST })).toEqual({ kind: 'gold', amount: GACHA_GOLD_COST })
  })

  it('seçilen ödeme yetersizse diğer kaynağı otomatik harcamaz', () => {
    expect(gachaCost({ evoCrystal: 1, gold: 1800 }, 'gold')).toEqual({ kind: 'gold', amount: 1800 })
    expect(gachaCost({ evoCrystal: 1, gold: 1799 }, 'gold')).toBeNull()
    expect(gachaCost({ evoCrystal: 0, gold: 1800 }, 'crystal')).toBeNull()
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

  it('80. çekilişte efsanevi garanti eder ve pity sıfırlar', () => {
    const result = rollGacha(pool, { pulls: 79, pity: GACHA_PITY_LIMIT - 1 }, () => 0)
    expect(result.guaranteed).toBe(true)
    expect(result.pick.rarity).toBe('Legendary')
    expect(result.state).toEqual({ pulls: 80, pity: 0 })
  })

  it('efsanevi çıkınca pity sıfırlanır', () => {
    const result = rollGacha(pool, { pulls: 3, pity: 3 }, () => 0.99)
    expect(result.pick.rarity).toBe('Legendary')
    expect(result.state.pity).toBe(0)
  })

  it('efsanevi havuzda yoksa garanti normal çekilişe döner ve sayaç sıfırlanır', () => {
    const result = rollGacha(pool.slice(0, 2), { pulls: 79, pity: 79 }, () => 0)
    expect(result.guaranteed).toBe(true)
    expect(result.pick.rarity).toBe('Common')
    expect(result.state.pity).toBe(0)
  })
})

describe('ağırlıklı çekiliş', () => {
  it('rng 0 Common kovasına düşer', () => {
    const result = rollGacha(pool, fresh, () => 0)
    expect(result.pick.rarity).toBe('Common')
  })

  it('rng 0.85 Rare kovasına düşer', () => {
    const result = rollGacha(pool, fresh, () => 0.85)
    expect(result.pick.rarity).toBe('Rare')
  })

  it('5400 altın üç çağırma sağlar, onuncu çekiliş otomatik efsanevi vermez', () => {
    expect(Math.floor(5400 / GACHA_GOLD_COST)).toBe(3)
    const result = rollGacha(pool, { pulls: 9, pity: 9 }, () => 0.9399)
    expect(result.pick.rarity).toBe('Rare')
    expect(result.state.pity).toBe(10)
  })

  it.each([[0.55, 'Uncommon'], [0.96, 'Epic'], [0.9899, 'Epic']] as const)('olasılık sınırı %f', (roll, tier) => {
    expect(rollGacha(pool, fresh, () => roll).pick.rarity).toBe(tier)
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
    expect(odds.map((entry) => entry.label)).toEqual(['Yaygın', 'Seyrek', 'Nadir', 'Destansı', 'Efsanevi'])
    expect(odds.map((entry) => entry.rarity)).toEqual(['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'])
    expect(GACHA_RARITY_WEIGHTS.Common).toBeGreaterThan(GACHA_RARITY_WEIGHTS.Legendary)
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
    expect(rarityStyle(undefined).label).toBe('Yaygın')
    expect(rarityStyle('Legendary').bg).not.toBe(rarityStyle('Rare').bg)
  })
})

describe('Kader İpliği', () => {
  const typed = [
    { speciesId: 'fire', rarity: 'Legendary' as const, types: ['Fire' as const] },
    { speciesId: 'water', rarity: 'Legendary' as const, types: ['Water' as const] },
    { speciesId: 'plain', rarity: 'Common' as const, types: ['Normal' as const] },
  ]

  it('iplik doluluğu 0–1 arasında kalır', () => {
    expect(threadFill(0)).toBe(0)
    expect(threadFill(GACHA_PITY_LIMIT)).toBe(1)
    expect(threadFill(GACHA_PITY_LIMIT * 2)).toBe(1)
  })

  it('sabitlenen tür garanti anında öne alınır', () => {
    const result = rollGacha(typed, { pulls: 79, pity: GACHA_PITY_LIMIT - 1, pinnedType: 'Water' }, () => 0)
    expect(result.guaranteed).toBe(true)
    expect(result.pick.speciesId).toBe('water')
    expect(result.state.pinnedType).toBe('Water')
  })

  it('sabitlenen tür havuzda yoksa diğer efsaneviye düşer', () => {
    const result = rollGacha(typed, { pulls: 79, pity: GACHA_PITY_LIMIT - 1, pinnedType: 'Grass' }, () => 0)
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
    expect(threadLabel(0)).toContain('Garantiye 60')
    expect(threadLabel(GACHA_PITY_LIMIT - 1)).toContain('garantili')
    expect(threadLabel(4, 'Fire')).toContain('Fire öne alınır')
  })
})
