import { describe, expect, it } from 'vitest'
import { CRYSTAL_SHINY_ODDS, ORB_SHINY_ODDS, SHINY_ODDS, SHRINE_SHINY_ODDS } from '../data/encounters'
import { fishingShinyChance, fishingTierForChain, rollFishingShiny } from './fishingChain'
import {
  aggregateGoldBreakdowns,
  calculateFishingShinyOddsBreakdown,
  calculateGoldEventBreakdown,
  calculateShinyOddsBreakdown,
  deriveGoldBreakdownFromTotal,
  formatGoldBreakdownSublabel,
  formatGoldEventSummaryLine,
  formatShinyCompactRatio,
  formatShinyOddsSummary,
  formatShinyPercent,
  formatShinyRatio,
  resolveWildEncounterShinyOdds,
} from './eventBonuses'

describe('calculateGoldEventBreakdown', () => {
  it('20 temel kazanç ve Gold ×2 için ek katkıyı 20 G ve toplamı 40 G olarak ayırır', () => {
    const res = calculateGoldEventBreakdown({ baseGold: 20, eventMultiplier: 2 })
    expect(res).toEqual({
      base: 20,
      otherBonuses: [],
      otherBonusTotal: 0,
      preEventTotal: 20,
      eventMultiplier: 2,
      eventBonus: 20,
      total: 40,
      hasEventBonus: true,
    })
    expect(res.base + res.otherBonusTotal + res.eventBonus).toBe(res.total)
    expect(formatGoldBreakdownSublabel(res, 'tr')).toBe('20 temel + 20 etkinlik (×2)')
    expect(formatGoldEventSummaryLine(res, 'tr')).toBe('Altın etkinliği ×2 toplama dahil: 20 temel + 20 etkinlik = +40 G')
    expect(formatGoldBreakdownSublabel(res, 'en')).toBe('20 base + 20 event (×2)')
    expect(formatGoldEventSummaryLine(res, 'en')).toBe('Gold event ×2 included: 20 base + 20 event = +40 G')
  })

  it('diğer savaş bonuslarını temel kazançtan ve etkinlik katkısından doğru ayırır', () => {
    const res = calculateGoldEventBreakdown({
      baseGold: 100,
      otherBonuses: [
        { id: 'clean', label: 'Temiz Zafer', amount: 10 },
        { id: 'streak', label: 'Galibiyet Serisi', amount: 10 },
        { id: 'discovery', label: 'Yeni Tür Keşfi', amount: 0 },
      ],
      eventMultiplier: 2,
    })
    expect(res.base).toBe(100)
    expect(res.otherBonusTotal).toBe(20)
    expect(res.otherBonuses).toHaveLength(2)
    expect(res.preEventTotal).toBe(120)
    expect(res.eventBonus).toBe(120)
    expect(res.total).toBe(240)
    expect(res.base + res.otherBonusTotal + res.eventBonus).toBe(res.total)
    expect(formatGoldBreakdownSublabel(res, 'tr')).toBe('100 temel + 20 bonus + 120 etkinlik (×2)')
    expect(formatGoldEventSummaryLine(res, 'tr')).toBe(
      'Altın etkinliği ×2 toplama dahil: 100 temel + 10 Temiz Zafer + 10 Galibiyet Serisi + 120 etkinlik = +240 G',
    )
  })

  it('temel altın 0 iken yalnız keşif bonusu ve Gold ×2 varsa doğru gösterir', () => {
    const res = calculateGoldEventBreakdown({
      baseGold: 0,
      otherBonuses: [{ id: 'discovery', label: 'Yeni Tür Keşfi', amount: 50 }],
      eventMultiplier: 2,
    })
    expect(res.base).toBe(0)
    expect(res.otherBonusTotal).toBe(50)
    expect(res.eventBonus).toBe(50)
    expect(res.total).toBe(100)
    expect(formatGoldBreakdownSublabel(res, 'tr')).toBe('50 Yeni Tür Keşfi + 50 etkinlik (×2)')
    expect(formatGoldEventSummaryLine(res, 'tr')).toBe(
      'Altın etkinliği ×2 toplama dahil: 50 Yeni Tür Keşfi + 50 etkinlik = +100 G',
    )
  })

  it('Gold ×4 çarpanında ek katkıyı temel kazancın 3 katı olarak hesaplar', () => {
    const res = calculateGoldEventBreakdown({ baseGold: 20, eventMultiplier: 4 })
    expect(res.preEventTotal).toBe(20)
    expect(res.eventBonus).toBe(60)
    expect(res.total).toBe(80)
    expect(formatGoldBreakdownSublabel(res, 'tr')).toBe('20 temel + 60 etkinlik (×4)')
  })

  it('etkinlik yokken (×1) etkinlik katkısı üretmez ve yalın temel kazançta alt etiket eklemez', () => {
    const plain = calculateGoldEventBreakdown({ baseGold: 50, eventMultiplier: 1 })
    expect(plain.hasEventBonus).toBe(false)
    expect(plain.eventBonus).toBe(0)
    expect(plain.total).toBe(50)
    expect(formatGoldBreakdownSublabel(plain, 'tr')).toBe('')
    expect(formatGoldEventSummaryLine(plain, 'tr')).toBeNull()

    const withClean = calculateGoldEventBreakdown({
      baseGold: 100,
      otherBonuses: [{ id: 'clean', label: 'Temiz Zafer', amount: 10 }],
      eventMultiplier: 1,
    })
    expect(withClean.hasEventBonus).toBe(false)
    expect(formatGoldBreakdownSublabel(withClean, 'tr')).toBe('100 temel + 10 Temiz Zafer')
    expect(formatGoldEventSummaryLine(withClean, 'tr')).toBeNull()
  })

  it('deriveGoldBreakdownFromTotal ve aggregateGoldBreakdowns tutarlı toplam üretir', () => {
    const battle = calculateGoldEventBreakdown({
      baseGold: 20,
      otherBonuses: [{ id: 'clean', label: 'Temiz Zafer', amount: 2 }],
      eventMultiplier: 2,
    })
    const drop = calculateGoldEventBreakdown({ baseGold: 75, eventMultiplier: 2 })
    const watch = deriveGoldBreakdownFromTotal(160, 2)
    expect(watch.base).toBe(80)
    expect(watch.eventBonus).toBe(80)

    const agg = aggregateGoldBreakdowns([battle, drop, watch, null])
    expect(agg.base).toBe(175)
    expect(agg.otherBonusTotal).toBe(2)
    expect(agg.preEventTotal).toBe(177)
    expect(agg.eventBonus).toBe(177)
    expect(agg.total).toBe(354)
    expect(agg.base + agg.otherBonusTotal + agg.eventBonus).toBe(agg.total)
  })

  it('geçersiz veya sıfır girdileri güvenle sıfırlar', () => {
    const zero = calculateGoldEventBreakdown({ baseGold: -10, eventMultiplier: Number.NaN })
    expect(zero.total).toBe(0)
    expect(zero.eventMultiplier).toBe(1)
    expect(zero.hasEventBonus).toBe(false)
    expect(formatGoldBreakdownSublabel(zero)).toBe('')
  })
})

describe('calculateShinyOddsBreakdown', () => {
  it('temel vahşi oranı ve Shiny ×2 etkinliğini gerçek karşılaşma şansı olarak hesaplar', () => {
    const res = calculateShinyOddsBreakdown({
      baseDenominator: SHINY_ODDS,
      modifiers: [{ id: 'event', label: 'Etkinlik', multiplier: 2 }],
    })
    expect(res.baseDenominator).toBe(4096)
    expect(res.effectiveDenominator).toBe(2048)
    expect(res.effectiveMultiplier).toBe(2)
    expect(res.capped).toBe(false)
    expect(res.isBoosted).toBe(true)
    expect(formatShinyCompactRatio(res, 'tr')).toBe('1/4096 → 1/2048 (%0,049)')
    expect(formatShinyOddsSummary(res, 'tr')).toContain('1/4096 → 1/2048')
    expect(formatShinyOddsSummary(res, 'tr')).toContain('Etkinlik ×2')
    expect(formatShinyOddsSummary(res, 'tr')).toContain('garanti değil')
  })

  it('etkinlik, kamp ve Shiny Tılsımı çarpanlarını doğru birleştirir', () => {
    const res = calculateShinyOddsBreakdown({
      baseDenominator: SHINY_ODDS,
      modifiers: [
        { id: 'event', label: 'Etkinlik', multiplier: 2 },
        { id: 'camp', label: 'Kamp', multiplier: 1.5 },
        { id: 'charm', label: 'Shiny Tılsımı', multiplier: 2 },
      ],
    })
    expect(res.rawMultiplier).toBe(6)
    expect(res.effectiveMultiplier).toBe(6)
    expect(res.effectiveDenominator).toBeCloseTo(4096 / 6, 6)
    expect(formatShinyRatio(res.effectiveDenominator, 'tr')).toBe('1/683')
    expect(formatShinyPercent(res.effectiveProbability, 'tr')).toBe('%0,15')
    expect(formatShinyOddsSummary(res, 'tr')).toContain('Etkinlik ×2 · Kamp ×1,5 · Shiny Tılsımı ×2')
  })

  it('Sürü Akını, Nadir Sunak ve Çağırma Sunağı temel oranlarını doğru işler', () => {
    const outbreak = calculateShinyOddsBreakdown({
      baseDenominator: SHINY_ODDS,
      modifiers: [
        { id: 'outbreak', label: 'Sürü Akını', multiplier: 3 },
        { id: 'event', label: 'Etkinlik', multiplier: 2 },
        { id: 'charm', label: 'Shiny Tılsımı', multiplier: 2 },
      ],
    })
    expect(outbreak.effectiveMultiplier).toBe(12)
    expect(formatShinyRatio(outbreak.effectiveDenominator)).toBe('1/341')

    const shrine = calculateShinyOddsBreakdown({
      baseDenominator: SHRINE_SHINY_ODDS,
      modifiers: [{ id: 'event', label: 'Etkinlik', multiplier: 2 }],
    })
    expect(shrine.effectiveDenominator).toBe(512)

    const crystal = calculateShinyOddsBreakdown({
      baseDenominator: CRYSTAL_SHINY_ODDS,
      modifiers: [{ id: 'event', label: 'Etkinlik', multiplier: 2 }],
    })
    expect(crystal.effectiveDenominator).toBe(512)

    const orb = calculateShinyOddsBreakdown({
      baseDenominator: ORB_SHINY_ODDS,
      modifiers: [{ id: 'event', label: 'Etkinlik', multiplier: 2 }],
    })
    expect(orb.effectiveDenominator).toBe(256)
  })

  it('balıkçılık 1/64 üst sınırını aşıldığında hem olasılıkta hem çarpanda doğru sınırlar', () => {
    const res = calculateShinyOddsBreakdown({
      baseDenominator: SHINY_ODDS,
      modifiers: [
        { id: 'fishingChain', label: 'Av Zinciri', multiplier: 8 },
        { id: 'fishingPerfect', label: 'Mükemmel Çekiş', multiplier: 1.5 },
        { id: 'event', label: 'Etkinlik', multiplier: 4 },
        { id: 'charm', label: 'Shiny Tılsımı', multiplier: 2 },
      ],
      maxProbability: 1 / 64,
    })
    expect(res.rawMultiplier).toBe(96)
    expect(res.capped).toBe(true)
    expect(res.effectiveProbability).toBeCloseTo(1 / 64, 10)
    expect(res.effectiveDenominator).toBeCloseTo(64, 6)
    expect(res.effectiveMultiplier).toBeCloseTo(64, 6)
    expect(formatShinyOddsSummary(res, 'tr')).toContain('üst sınır 1/64')
    expect(formatShinyOddsSummary(res, 'tr')).toContain('garanti değil')
  })

  it('bonussuz durumda (×1) artış bildirmez ve garanti olmadığını belirtir', () => {
    const res = calculateShinyOddsBreakdown({
      baseDenominator: SHINY_ODDS,
      modifiers: [
        { id: 'event', label: 'Etkinlik', multiplier: 1 },
        { id: 'camp', label: 'Kamp', multiplier: 0 },
      ],
    })
    expect(res.isBoosted).toBe(false)
    expect(res.activeModifiers).toEqual([])
    expect(formatShinyCompactRatio(res, 'tr')).toBe('1/4096 (%0,024)')
    expect(formatShinyOddsSummary(res, 'tr')).toBe('Shiny karşılaşma şansı: 1/4096 (%0,024) (şansa bağlı, garanti değil)')
    expect(formatShinyOddsSummary(res, 'en')).toBe('Shiny encounter chance: 1/4096 (0.024%) (chance-based, not guaranteed)')
  })
})

describe('calculateFishingShinyOddsBreakdown', () => {
  it('aynı bağlamlı etkinliksiz iki-zar toplamını baz alır: etkinlik ×1 iken çarpan 1 (artış yok), ×2 iken yaklaşık 2 (4 değil)', () => {
    const noEvent = calculateFishingShinyOddsBreakdown({
      nextChain: 1,
      grade: 'good',
      eventMultiplier: 1,
      campShinyMultiplier: 1,
      hasShinyCharm: false,
    })!
    const pWild1 = 1 / SHINY_ODDS
    const pFish1 = fishingShinyChance(1, 'good', 1)
    const pBase = pWild1 + (1 - pWild1) * pFish1
    expect(noEvent.twoRoll).toBe(true)
    expect(noEvent.eventMultiplier).toBe(1)
    expect(noEvent.isBoosted).toBe(false)
    expect(noEvent.effectiveMultiplier).toBeCloseTo(1, 10)
    expect(noEvent.baseProbability).toBeCloseTo(pBase, 12)
    expect(noEvent.effectiveProbability).toBeCloseTo(pBase, 12)
    // Tekli 1/4096'dan okla artış göstermemeli; doğrudan 1/2048 iki-zar bazını sunmalı
    expect(formatShinyCompactRatio(noEvent, 'tr')).toBe('1/2048 (%0,049)')
    expect(formatShinyCompactRatio(noEvent, 'tr')).not.toContain('→')
    expect(formatShinyOddsSummary(noEvent, 'tr')).toContain('çift zar (vahşi + olta)')
    expect(formatShinyOddsSummary(noEvent, 'tr')).toContain('garanti değil')

    const event2x = calculateFishingShinyOddsBreakdown({
      nextChain: 1,
      grade: 'good',
      eventMultiplier: 2,
      campShinyMultiplier: 1,
      hasShinyCharm: false,
    })!
    const pWild2 = 2 / SHINY_ODDS
    const pFish2 = fishingShinyChance(1, 'good', 2)
    const pActive = pWild2 + (1 - pWild2) * pFish2
    expect(event2x.eventMultiplier).toBe(2)
    expect(event2x.isBoosted).toBe(true)
    expect(event2x.baseProbability).toBeCloseTo(pBase, 12)
    expect(event2x.effectiveProbability).toBeCloseTo(pActive, 12)
    // Etkinlik etkisi yaklaşık ×2 olmalı (×4 değil!)
    expect(event2x.effectiveMultiplier).toBeGreaterThan(1.99)
    expect(event2x.effectiveMultiplier).toBeLessThan(2.01)
    expect(formatShinyCompactRatio(event2x, 'tr')).toBe('1/2048 → 1/1024 (%0,098)')
    expect(formatShinyOddsSummary(event2x, 'tr')).toContain('Etkinlik ×2')
    expect(formatShinyOddsSummary(event2x, 'tr')).toContain('çift zar (vahşi + olta)')
  })

  it('normal ve mükemmel çekiş kalitesi ile kamp ve tılsım bağlamında etkinliksiz bazı ve etkin toplamı birebir hesaplar', () => {
    const cases = [
      { nextChain: 1, grade: 'good' as const, eventMultiplier: 1, campShinyMultiplier: 1.5, hasShinyCharm: true },
      { nextChain: 1, grade: 'perfect' as const, eventMultiplier: 1, campShinyMultiplier: 1.5, hasShinyCharm: true },
      { nextChain: 2, grade: 'good' as const, eventMultiplier: 2, campShinyMultiplier: 1.5, hasShinyCharm: true },
      { nextChain: 2, grade: 'perfect' as const, eventMultiplier: 2, campShinyMultiplier: 1.5, hasShinyCharm: true },
    ]
    for (const c of cases) {
      const res = calculateFishingShinyOddsBreakdown(c)!
      const contextMult = c.campShinyMultiplier * (c.hasShinyCharm ? 2 : 1)
      const pWildBase = 1 / SHINY_ODDS
      const pFishBase = fishingShinyChance(c.nextChain, c.grade, contextMult)
      const expectedBase = pWildBase + (1 - pWildBase) * pFishBase

      const pWild = c.eventMultiplier / SHINY_ODDS
      const pFish = fishingShinyChance(c.nextChain, c.grade, c.eventMultiplier * contextMult)
      const expectedActive = pWild + (1 - pWild) * pFish

      expect(res.baseProbability).toBeCloseTo(expectedBase, 12)
      expect(res.effectiveProbability).toBeCloseTo(expectedActive, 12)
      expect(res.effectiveMultiplier).toBeCloseTo(expectedActive / expectedBase, 10)
      expect(res.isBoosted).toBe(c.eventMultiplier > 1)
      expect(res.activeModifiers.some(m => m.id === 'event' && m.multiplier === c.eventMultiplier)).toBe(c.eventMultiplier > 1)
    }

    // Mükemmel çekiş normal çekişten kesin olarak daha yüksek olasılık vermeli
    const good = calculateFishingShinyOddsBreakdown({ nextChain: 2, grade: 'good', eventMultiplier: 2 })!
    const perfect = calculateFishingShinyOddsBreakdown({ nextChain: 2, grade: 'perfect', eventMultiplier: 2 })!
    expect(perfect.effectiveProbability).toBeGreaterThan(good.effectiveProbability)
    expect(perfect.baseProbability).toBeGreaterThan(good.baseProbability)
  })

  it('zincir eşiği geçişlerinde (1→2, 3→4, 5→6) önizleme nextChain=chain+1 ile gerçek yakalama kademesine uyar', () => {
    for (const currentChain of [1, 3, 5]) {
      const nextChain = currentChain + 1
      const currentTier = fishingTierForChain(currentChain)
      const nextTier = fishingTierForChain(nextChain)
      expect(nextTier.shinyMultiplier).toBeGreaterThan(currentTier.shinyMultiplier)

      const noEvent = calculateFishingShinyOddsBreakdown({ nextChain, grade: 'good', eventMultiplier: 1 })!
      const withEvent = calculateFishingShinyOddsBreakdown({ nextChain, grade: 'good', eventMultiplier: 2 })!
      const pWildBase = 1 / SHINY_ODDS
      const pFishBase = fishingShinyChance(nextChain, 'good', 1)
      const expectedBase = pWildBase + (1 - pWildBase) * pFishBase

      expect(noEvent.baseProbability).toBeCloseTo(expectedBase, 12)
      expect(noEvent.effectiveProbability).toBeCloseTo(expectedBase, 12)
      expect(noEvent.isBoosted).toBe(false)
      expect(withEvent.baseProbability).toBeCloseTo(expectedBase, 12)
      expect(withEvent.isBoosted).toBe(true)
      expect(withEvent.activeModifiers.some(m => m.id === 'fishingChain' && m.multiplier === nextTier.shinyMultiplier)).toBe(true)
    }
  })

  it('olta zarı 1/64 üst sınırına ulaştığında aynı bağlamlı etkinliksiz baza göre gerçek sınırlı artışı gösterir', () => {
    const res = calculateFishingShinyOddsBreakdown({
      nextChain: 6,
      grade: 'perfect',
      eventMultiplier: 4,
      campShinyMultiplier: 1,
      hasShinyCharm: true,
    })!
    const pWildBase = 1 / SHINY_ODDS
    const pFishBase = fishingShinyChance(6, 'perfect', 2)
    const expectedBase = pWildBase + (1 - pWildBase) * pFishBase

    const pWild = 4 / SHINY_ODDS
    const pFish = fishingShinyChance(6, 'perfect', 8)
    expect(pFish).toBeCloseTo(1 / 64, 12)
    expect(res.capped).toBe(true)
    expect(res.capDenominator).toBe(64)
    expect(res.baseProbability).toBeCloseTo(expectedBase, 12)
    expect(res.effectiveProbability).toBeCloseTo(pWild + (1 - pWild) * (1 / 64), 12)
    expect(res.effectiveProbability).toBeGreaterThan(1 / 64)
    // Üst sınır nedeniyle gerçek etkinlik artışı ×4'ten küçük (~×2.72) olmalı
    expect(res.effectiveMultiplier).toBeLessThan(4)
    expect(res.effectiveMultiplier).toBeGreaterThan(2.5)
    expect(formatShinyOddsSummary(res, 'tr')).toContain('olta zarı üst sınırı 1/64')

    // Gerçek rollFishingShiny ile deterministik sınır uyumu
    expect(rollFishingShiny(true, 6, 'perfect', 8, () => 0.999999)).toBe(true)
    expect(rollFishingShiny(false, 6, 'perfect', 8, () => pFish - 1e-6)).toBe(true)
    expect(rollFishingShiny(false, 6, 'perfect', 8, () => pFish + 1e-6)).toBe(false)
  })

  it('QA forceShiny garantisinde rastgele olasılık yerine null döner', () => {
    expect(calculateFishingShinyOddsBreakdown({
      nextChain: 2,
      grade: 'good',
      eventMultiplier: 2,
      forceShiny: true,
    })).toBeNull()
  })
})

describe('resolveWildEncounterShinyOdds', () => {
  it('QA forceShiny garantisinde null döner (vahşi ve sunak dahil)', () => {
    expect(resolveWildEncounterShinyOdds({
      isShrine: false,
      hasSource: false,
      hasSavedIndividual: false,
      forceShiny: true,
      eventMultiplier: 2,
    })).toBeNull()
    expect(resolveWildEncounterShinyOdds({
      isShrine: true,
      hasSource: false,
      hasSavedIndividual: false,
      forceShiny: true,
      eventMultiplier: 2,
    })).toBeNull()
  })

  it('önceden üretilmiş (savedIndividual) bireylerde geçmiş roll yerine güncel oran göstermez (null döner)', () => {
    expect(resolveWildEncounterShinyOdds({
      isShrine: false,
      hasSource: true,
      hasSavedIndividual: true,
      forceShiny: false,
      eventMultiplier: 2,
      campShinyMultiplier: 1.5,
      hasShinyCharm: true,
    })).toBeNull()
  })

  it('source dalında savedIndividual yokken yeni roll isShrine=false (1/4096) kullanır', () => {
    const res = resolveWildEncounterShinyOdds({
      isShrine: true,
      hasSource: true,
      hasSavedIndividual: false,
      forceShiny: false,
      eventMultiplier: 2,
      campShinyMultiplier: 1,
      hasShinyCharm: false,
    })!
    expect(res.baseDenominator).toBe(SHINY_ODDS)
    expect(res.effectiveDenominator).toBe(2048)
  })

  it('source yokken normal vahşi (1/4096) ve sunak (1/1024) temel oranları ile aktif çarpanları doğru birleştirir', () => {
    const wild = resolveWildEncounterShinyOdds({
      isShrine: false,
      hasSource: false,
      hasSavedIndividual: false,
      forceShiny: false,
      eventMultiplier: 2,
      campShinyMultiplier: 1.5,
      hasShinyCharm: true,
    })!
    expect(wild.baseDenominator).toBe(SHINY_ODDS)
    expect(wild.effectiveMultiplier).toBe(6)
    expect(wild.effectiveDenominator).toBeCloseTo(4096 / 6, 6)

    const shrine = resolveWildEncounterShinyOdds({
      isShrine: true,
      hasSource: false,
      hasSavedIndividual: false,
      forceShiny: false,
      eventMultiplier: 2,
      campShinyMultiplier: 1,
      hasShinyCharm: true,
    })!
    expect(shrine.baseDenominator).toBe(SHRINE_SHINY_ODDS)
    expect(shrine.effectiveMultiplier).toBe(4)
    expect(shrine.effectiveDenominator).toBe(256)
  })
})
