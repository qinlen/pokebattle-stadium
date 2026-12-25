import { describe, expect, it } from 'vitest'
import type { PokemonInstance } from '../types/battle'
import type { InventoryState, RpgEncounterContext, WorldRegion } from '../types/rpg'
import { buildSeasonReport } from './seasonReport'

function makeMon(uid: string, name: string, speciesId: string, level: number, pp: number): PokemonInstance {
  return {
    uid,
    speciesId,
    name,
    level,
    currentHp: 80,
    maxHp: 80,
    types: ['Fire'],
    ability: 'Blaze',
    xp: 0,
    xpToNext: 100,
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
  xpCandyS: 0,
  xpCandyM: 0,
  xpCandyL: 0,
  summonShard: 0,
  summonOrb: 0,
}

const region = {
  id: 'obsidian-mines',
  order: 3,
  name: 'Obsidian Crystal Mines',
  subtitle: 'Kristal madenleri',
  badgeId: 'tectonic-badge',
  badgeName: 'Tectonic Badge',
  badgeColor: '#D97706',
  npcs: [
    { id: 'mines-boss', name: 'Warden Vance', title: 'Maden Muhafızı', role: 'boss' },
  ],
} as unknown as WorldRegion

const nextRegion = {
  id: 'crimson-caldera',
  order: 4,
  name: 'Crimson Magma Caldera',
  subtitle: 'Lav kalderası',
  badgeColor: '#EF4444',
} as unknown as WorldRegion

const encounter: RpgEncounterContext = {
  kind: 'boss',
  regionId: 'obsidian-mines',
  regionName: 'Obsidian Crystal Mines',
  npcId: 'mines-boss',
  npcName: 'Warden Vance',
  rewardGold: 1350,
  rewardShards: 1,
  rewardCrystals: 1,
  rewardMasterball: 1,
  rewardBadge: {
    id: 'tectonic-badge',
    name: 'Tectonic Badge',
    regionName: 'Obsidian Crystal Mines',
    color: '#D97706',
  },
}

describe('buildSeasonReport', () => {
  it('builds structured rewards, party progress, unlocked region, and spent supplies', () => {
    const monAStart = makeMon('a', 'Ceruledge', 'ceruledge', 31, 20)
    const monAAfterBattle = makeMon('a', 'Ceruledge', 'ceruledge', 31, 19)
    const monAAfterXp = makeMon('a', 'Ceruledge', 'ceruledge', 32, 19)

    const monBStart = makeMon('b', 'Wailmer', 'wailmer', 25, 18)
    const monBAfterBattle = makeMon('b', 'Wailmer', 'wailmer', 25, 10)

    const report = buildSeasonReport({
      encounter,
      region,
      nextRegion,
      badgesAfter: ['meadow-badge', 'tidal-badge', 'tectonic-badge'],
      totalRegions: 6,
      gold: 1350,
      partyResults: [
        { before: monAAfterBattle, after: monAAfterXp, gained: 1002, learnedNames: ['Lava Plume'] },
        { before: monBAfterBattle, after: monBAfterBattle, gained: 0, learnedNames: [] },
      ],
      teamBeforeBattle: [monAStart, monBStart],
      teamAfterBattle: [monAAfterBattle, monBAfterBattle],
      initialStock: baseStock,
      spent: { potion: 2, ultraball: 0 },
      masteryLabels: ['İksirsiz'],
    })

    expect(report.bossName).toBe('Warden Vance')
    expect(report.bossTitle).toBe('Maden Muhafızı')
    expect(report.badgeCount).toBe(3)
    expect(report.totalBadges).toBe(6)
    expect(report.journeyComplete).toBe(false)
    expect(report.unlockedRegion).toEqual({
      id: 'crimson-caldera',
      name: 'Crimson Magma Caldera',
      subtitle: 'Lav kalderası',
      badgeColor: '#EF4444',
    })

    expect(report.rewards).toEqual([
      { item: 'gold', label: 'Altın', amount: 1350 },
      { item: 'skillShard', label: 'Beceri Parçası', amount: 1 },
      { item: 'evoCrystal', label: 'Evrim Kristali', amount: 1 },
      { item: 'masterball', label: 'Master Ball', amount: 1 },
    ])

    expect(report.party).toEqual([
      {
        uid: 'a',
        speciesId: 'ceruledge',
        name: 'Ceruledge',
        shiny: undefined,
        fromLevel: 31,
        toLevel: 32,
        xpGained: 1002,
        learnedMoves: ['Lava Plume'],
        evolvedTo: undefined,
        ppUsed: 1,
      },
      {
        uid: 'b',
        speciesId: 'wailmer',
        name: 'Wailmer',
        shiny: undefined,
        fromLevel: 25,
        toLevel: 25,
        xpGained: 0,
        learnedMoves: [],
        evolvedTo: undefined,
        ppUsed: 8,
      },
    ])

    expect(report.masteryLabels).toEqual(['İksirsiz'])
    expect(report.spentSupplies).toEqual([
      { item: 'potion', label: 'Potion', spent: 2, remaining: 2 },
    ])
  })

  it('marks journeyComplete when the final badge is earned with no next region', () => {
    const mon = makeMon('a', 'Garchomp', 'garchomp', 60, 10)
    const report = buildSeasonReport({
      encounter: {
        ...encounter,
        rewardShards: 0,
        rewardCrystals: 0,
        rewardMasterball: 0,
      },
      region,
      nextRegion: undefined,
      badgesAfter: ['b1', 'b2', 'b3', 'b4', 'b5', 'tectonic-badge'],
      totalRegions: 6,
      gold: 0,
      partyResults: [{ before: mon, after: mon, gained: 0, learnedNames: [] }],
      teamBeforeBattle: [mon],
      teamAfterBattle: [mon],
      initialStock: baseStock,
      spent: {},
      masteryLabels: [],
    })

    expect(report.journeyComplete).toBe(true)
    expect(report.unlockedRegion).toBeNull()
    expect(report.rewards).toEqual([])
    expect(report.party).toEqual([])
    expect(report.spentSupplies).toEqual([])
  })
})
