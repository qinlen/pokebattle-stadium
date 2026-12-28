import { describe, expect, it } from 'vitest'
import type { PokemonInstance } from '../types/battle'
import type { InventoryState, RpgEncounterContext } from '../types/rpg'
import { appendWatchOutcome, buildBattleDefeatOutcome, buildBattleVictoryOutcome } from './battleOutcome'
import { calculateGoldEventBreakdown, calculateShinyOddsBreakdown } from './eventBonuses'

function makeMon(uid: string, name: string, speciesId: string, level: number, pp: number, xp = 10, nextLevelXp = 100): PokemonInstance {
  return {
    uid,
    speciesId,
    name,
    level,
    currentHp: 80,
    maxHp: 80,
    types: ['Fire'],
    ability: 'Blaze',
    xp,
    nextLevelXp,
    stats: { atk: 50, def: 50, spa: 50, spd: 50, spe: 50 },
    moves: [
      { id: 'ember', name: 'Ember', type: 'Fire', category: 'Special', power: 40, accuracy: 100, pp, maxPp: 25, priority: 0, description: '' },
    ],
    fainted: false,
    status: null,
    shield: 2,
    maxShield: 2,
    shieldBreaks: 0,
    stages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
  } as unknown as PokemonInstance
}

const baseStock: InventoryState = {
  gold: 500,
  pokeball: 5,
  greatball: 2,
  ultraball: 0,
  masterball: 0,
  potion: 4,
  superPotion: 2,
  hyperPotion: 0,
  revive: 1,
  skillShard: 1,
  evoCrystal: 0,
  xpCandyS: 2,
  xpCandyM: 0,
  xpCandyL: 0,
  summonShard: 0,
  summonOrb: 0,
}

const npcEncounter: RpgEncounterContext = {
  kind: 'npc',
  regionId: 'crimson-caldera',
  regionName: 'Crimson Magma Caldera',
  npcId: 'caldera-trainer-1',
  npcName: 'Kaya',
  rewardGold: 120,
}

describe('buildBattleVictoryOutcome', () => {
  it('takım gelişimini önce seviye/evrim/hamle, sonra XP azalan, sonra PP azalan olarak sıralar', () => {
    const gyaradosStart = makeMon('g', 'Gyarados', 'gyarados', 19, 20)
    const gyaradosAfter = makeMon('g', 'Gyarados', 'gyarados', 20, 20, 40, 200)

    const ceruledgeStart = makeMon('c', 'Ceruledge', 'ceruledge', 30, 20)
    const ceruledgeBattle = makeMon('c', 'Ceruledge', 'ceruledge', 30, 17)
    const ceruledgeAfter = makeMon('c', 'Ceruledge', 'ceruledge', 30, 17, 150, 300)

    const copperajahStart = makeMon('co', 'Copperajah', 'copperajah', 24, 20)
    const copperajahAfter = makeMon('co', 'Copperajah', 'copperajah', 24, 20, 90, 240)

    const wailmerStart = makeMon('w', 'Wailmer', 'wailmer', 37, 20)
    const wailmerAfter = makeMon('w', 'Wailmer', 'wailmer', 38, 20, 12, 320)

    const untouched = makeMon('u', 'Eevee', 'eevee', 10, 20)

    const report = buildBattleVictoryOutcome({
      encounter: npcEncounter,
      gold: 69,
      drop: 'xpCandyS',
      initialStock: baseStock,
      spent: { potion: 1, xpCandyS: 0 },
      teamBeforeBattle: [ceruledgeStart, gyaradosStart, copperajahStart, wailmerStart, untouched],
      teamAfterBattle: [ceruledgeBattle, gyaradosStart, copperajahStart, wailmerStart, untouched],
      partyResults: [
        { before: ceruledgeBattle, after: ceruledgeAfter, gained: 241, learnedNames: [], participated: true },
        { before: gyaradosStart, after: gyaradosAfter, gained: 373, learnedNames: [], participated: false },
        { before: copperajahStart, after: copperajahAfter, gained: 373, learnedNames: [], participated: false },
        { before: wailmerStart, after: wailmerAfter, gained: 241, learnedNames: ['Water Pulse'], participated: false },
        { before: untouched, after: untouched, gained: 0, learnedNames: [], participated: false },
      ],
      notes: ['Ustalık: İksirsiz'],
    })

    expect(report.outcome).toBe('victory')
    expect(report.subtitle).toBe('Kaya yenildi')
    // Önce seviye atlayanlar/hamle öğrenenler (Gyarados 373 > Wailmer 241), sonra diğerleri (Copperajah 373 > Ceruledge 241)
    expect(report.party.map(m => m.name)).toEqual(['Gyarados', 'Wailmer', 'Copperajah', 'Ceruledge'])
    expect(report.party.find(m => m.name === 'Ceruledge')?.ppUsed).toBe(3)
    expect(report.party.find(m => m.name === 'Wailmer')?.learnedMoves).toEqual(['Water Pulse'])

    // Drop vurgulanmalı ve çanta adedi 2 + 1 = 3 olmalı
    const dropReward = report.rewards.find(r => r.item === 'xpCandyS')
    expect(dropReward).toEqual({
      id: 'drop-xpCandyS',
      item: 'xpCandyS',
      label: 'Küçük XP Şekeri',
      amount: 1,
      sublabel: 'Çantada 3',
      highlight: true,
    })

    // Harcanan eşya kalan adediyle ayrılmalı
    expect(report.spentItems).toEqual([
      { item: 'potion', label: 'Potion', spent: 1, remaining: 3 },
    ])
    expect(report.notes).toEqual(['Ustalık: İksirsiz'])
  })

  it('aynı eşya hem harcanıp hem drop düşerse kalan adedi doğru hesaplar', () => {
    const mon = makeMon('a', 'Charmander', 'charmander', 5, 20)
    const report = buildBattleVictoryOutcome({
      encounter: { kind: 'wild', regionId: 'verdant-meadow', regionName: 'Verdant Meadow', rewardGold: 0 },
      caught: true,
      title: 'Charmander yakalandı!',
      subtitle: 'Takıma eklendi',
      gold: 0,
      drop: 'pokeball',
      initialStock: baseStock,
      spent: { pokeball: 2 },
      teamBeforeBattle: [mon],
      teamAfterBattle: [mon],
      partyResults: [{ before: mon, after: mon, gained: 40, learnedNames: [], participated: true }],
    })

    expect(report.outcome).toBe('catch')
    expect(report.rewards[0].sublabel).toBe('Çantada 4')
    expect(report.spentItems).toEqual([{ item: 'pokeball', label: 'Poké Ball', spent: 2, remaining: 4 }])
  })

  it('altın dropunu öne çıkarılmış bonus ganimet çipi olarak ekler', () => {
    const mon = makeMon('a', 'Pikachu', 'pikachu', 20, 20)
    const report = buildBattleVictoryOutcome({
      encounter: npcEncounter,
      gold: 120,
      drop: 'goldL',
      initialStock: baseStock,
      spent: {},
      teamBeforeBattle: [mon],
      teamAfterBattle: [mon],
      partyResults: [],
    })
    expect(report.rewards).toContainEqual({
      id: 'drop-goldL',
      item: 'gold',
      label: 'Altın Hazinesi',
      amount: 750,
      sublabel: 'Bonus Ganimet',
      highlight: true,
    })
    expect(report.spentItems).toEqual([])
  })

  it('Fener Nöbeti ödüllerini ve notunu mevcut rapora ekler', () => {
    const mon = makeMon('a', 'Pikachu', 'pikachu', 20, 20)
    const base = buildBattleVictoryOutcome({
      encounter: npcEncounter,
      gold: 100,
      initialStock: baseStock,
      spent: {},
      teamBeforeBattle: [mon],
      teamAfterBattle: [mon],
      partyResults: [],
    })
    const updated = appendWatchOutcome(base, {
      round: 5,
      totalRounds: 6,
      finished: true,
      gold: 160,
      skillShard: 1,
      evoCrystal: 1,
    })
    expect(updated.rewards.some(r => r.id === 'watch-gold' && r.amount === 160)).toBe(true)
    expect(updated.rewards.some(r => r.id === 'watch-shard' && r.amount === 1)).toBe(true)
    expect(updated.rewards.some(r => r.id === 'watch-crystal' && r.amount === 1)).toBe(true)
    expect(updated.notes).toContain('Fener Nöbeti tamamlandı (6/6)')
  })

  it('Altın ×2 etkisini temel kazanç + etkinlik ek katkısı olarak ayırır ve toplamı çift saymaz', () => {
    const mon = makeMon('a', 'Pikachu', 'pikachu', 12, 20)
    const goldBreakdown = calculateGoldEventBreakdown({ baseGold: 20, eventMultiplier: 2 })
    const report = buildBattleVictoryOutcome({
      encounter: { kind: 'wild', regionId: 'verdant-meadow', regionName: 'Verdant Meadow', rewardGold: 20 },
      gold: goldBreakdown.total,
      goldBreakdown,
      goldMultiplier: 2,
      initialStock: baseStock,
      spent: {},
      teamBeforeBattle: [mon],
      teamAfterBattle: [mon],
      partyResults: [],
    })

    const goldChip = report.rewards.find(r => r.id === 'gold')
    expect(goldChip?.amount).toBe(40)
    expect(goldChip?.sublabel).toBe('20 temel + 20 etkinlik (×2)')
    expect(report.goldBreakdown).toMatchObject({
      base: 20,
      otherBonusTotal: 0,
      eventBonus: 20,
      total: 40,
      hasEventBonus: true,
    })
  })

  it('diğer altın bonusları, altın dropu ve nöbet altınıyla birlikte toplam kırılımı doğru birleştirir', () => {
    const mon = makeMon('a', 'Pikachu', 'pikachu', 20, 20)
    const goldBreakdown = calculateGoldEventBreakdown({
      baseGold: 100,
      otherBonuses: [
        { id: 'clean', label: 'Temiz Zafer', amount: 10 },
        { id: 'streak', label: 'Galibiyet Serisi', amount: 10 },
      ],
      eventMultiplier: 2,
    })
    const shinyOdds = calculateShinyOddsBreakdown({
      baseDenominator: 4096,
      modifiers: [
        { id: 'event', label: 'Etkinlik', multiplier: 2 },
        { id: 'charm', label: 'Shiny Tılsımı', multiplier: 2 },
      ],
    })
    const base = buildBattleVictoryOutcome({
      encounter: npcEncounter,
      gold: goldBreakdown.total,
      goldBreakdown,
      drop: 'goldS',
      goldMultiplier: 2,
      shinyOdds,
      initialStock: baseStock,
      spent: {},
      teamBeforeBattle: [mon],
      teamAfterBattle: [mon],
      partyResults: [],
    })

    const mainGold = base.rewards.find(r => r.id === 'gold')
    expect(mainGold?.amount).toBe(240)
    expect(mainGold?.sublabel).toBe('100 temel + 20 bonus + 120 etkinlik (×2)')

    const dropGold = base.rewards.find(r => r.id === 'drop-goldS')
    expect(dropGold?.amount).toBe(150)
    expect(dropGold?.sublabel).toBe('Bonus Ganimet · 75 temel + 75 etkinlik (×2)')

    expect(base.goldBreakdown).toMatchObject({
      base: 175,
      otherBonusTotal: 20,
      preEventTotal: 195,
      eventBonus: 195,
      total: 390,
      hasEventBonus: true,
    })
    expect(base.shinyOdds?.effectiveDenominator).toBe(1024)

    const withWatch = appendWatchOutcome(base, {
      round: 2,
      totalRounds: 6,
      finished: false,
      gold: 160,
      baseGold: 80,
      goldMultiplier: 2,
      skillShard: 0,
      evoCrystal: 0,
    })
    const watchChip = withWatch.rewards.find(r => r.id === 'watch-gold')
    expect(watchChip?.sublabel).toBe('80 temel + 80 etkinlik (×2)')
    expect(withWatch.goldBreakdown).toMatchObject({
      base: 255,
      otherBonusTotal: 20,
      preEventTotal: 275,
      eventBonus: 275,
      total: 550,
    })
  })
})

describe('buildBattleDefeatOutcome', () => {
  it('kayıp altını, harcanan eşyaları ve PP kullanan üyeleri yapılandırır', () => {
    const before = makeMon('a', 'Charmander', 'charmander', 10, 20)
    const after = makeMon('a', 'Charmander', 'charmander', 10, 14)
    const report = buildBattleDefeatOutcome({
      subtitle: 'Kampa döndün · Takım iyileşti',
      penaltyGold: 45,
      initialStock: baseStock,
      spent: { potion: 2 },
      teamBeforeBattle: [before],
      teamAfterBattle: [after],
      notes: ['Fener Nöbeti serisi sona erdi. En iyi seri: 2/6'],
    })

    expect(report.outcome).toBe('defeat')
    expect(report.rewards).toEqual([{ id: 'penalty-gold', item: 'gold', label: 'Kayıp Altın', amount: -45 }])
    expect(report.party[0].ppUsed).toBe(6)
    expect(report.spentItems).toEqual([{ item: 'potion', label: 'Potion', spent: 2, remaining: 2 }])
    expect(report.notes).toHaveLength(1)
  })
})
