import { describe, expect, it } from 'vitest'
import {
  GACHA_HISTORY_MAX_LOCAL,
  computeGachaHistoryStats,
  normalizeGachaHistoryEntry,
  prependGachaHistory,
  queryLocalGachaHistory,
  restoreGachaHistory,
  type GachaHistoryEntry,
} from './gachaHistory'

function makeEntry(seq: number, overrides: Partial<GachaHistoryEntry> = {}): GachaHistoryEntry {
  return {
    id: `pull-${seq}`,
    pullSeq: seq,
    createdAt: new Date(Date.UTC(2026, 11, 27, 10, seq, 0)).toISOString(),
    banner: 'gold',
    payment: 'gold',
    isDaily: false,
    batchSize: 1,
    speciesId: 'pikachu',
    rarity: 'Rare',
    shiny: false,
    guaranteed: false,
    pityBefore: seq - 1,
    pityAfter: seq,
    pinnedType: null,
    ivs: { hp: 20, atk: 24, def: 18, spa: 25, spd: 22, spe: 31 },
    ivPercent: 75,
    ...overrides,
  }
}

describe('gachaHistory', () => {
  it('orders entries newest -> oldest by pullSeq and deduplicates by id', () => {
    const restored = restoreGachaHistory([
      makeEntry(2, { speciesId: 'charmander' }),
      makeEntry(5, { speciesId: 'mewtwo', rarity: 'Legendary', guaranteed: true }),
      makeEntry(1, { speciesId: 'bulbasaur' }),
      makeEntry(5, { speciesId: 'duplicate' }),
    ])
    expect(restored.map((e) => e.pullSeq)).toEqual([5, 2, 1])
    expect(restored[0].speciesId).toBe('mewtwo')
  })

  it('filters by banner, rarity, shinyOnly and paginates accurately', () => {
    const entries: GachaHistoryEntry[] = [
      makeEntry(1, { banner: 'daily', isDaily: true, rarity: 'Common' }),
      makeEntry(2, { banner: 'gold', rarity: 'Epic' }),
      makeEntry(3, { banner: 'orb', payment: 'orb', rarity: 'Legendary', shiny: true }),
      makeEntry(4, { banner: 'crystal', payment: 'crystal', rarity: 'Epic', shiny: true }),
      makeEntry(5, { banner: 'orb', payment: 'orb', rarity: 'Rare' }),
    ]

    const allPage = queryLocalGachaHistory(entries, {}, 2, 0)
    expect(allPage.total).toBe(5)
    expect(allPage.items.map((e) => e.pullSeq)).toEqual([5, 4])

    const orbPage = queryLocalGachaHistory(entries, { banner: 'orb' }, 10, 0)
    expect(orbPage.filteredTotal).toBe(2)
    expect(orbPage.items.map((e) => e.pullSeq)).toEqual([5, 3])

    const shinyPage = queryLocalGachaHistory(entries, { shinyOnly: true }, 10, 0)
    expect(shinyPage.filteredTotal).toBe(2)
    expect(shinyPage.items.map((e) => e.pullSeq)).toEqual([4, 3])

    const stats = computeGachaHistoryStats(entries)
    expect(stats.legendaryCount).toBe(1)
    expect(stats.epicCount).toBe(2)
    expect(stats.shinyCount).toBe(2)
    expect(stats.byBanner.orb).toBe(2)
    expect(stats.byBanner.daily).toBe(1)
  })

  it('clamps IV values and enforces local storage cap on prepend', () => {
    const norm = normalizeGachaHistoryEntry({
      speciesId: 'rayquaza',
      banner: 'orb',
      payment: 'orb',
      rarity: 'Legendary',
      ivs: { hp: 99, atk: -5, def: 31, spa: 31, spd: 31, spe: 31 },
    })
    expect(norm).not.toBeNull()
    expect(norm!.ivs.hp).toBe(31)
    expect(norm!.ivs.atk).toBe(0)

    const many = Array.from({ length: GACHA_HISTORY_MAX_LOCAL + 20 }, (_, i) => makeEntry(i + 1))
    const merged = prependGachaHistory(many, [makeEntry(GACHA_HISTORY_MAX_LOCAL + 25)])
    expect(merged.length).toBe(GACHA_HISTORY_MAX_LOCAL)
    expect(merged[0].pullSeq).toBe(GACHA_HISTORY_MAX_LOCAL + 25)
  })
})
