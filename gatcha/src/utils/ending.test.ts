import { describe, expect, it } from 'vitest'
import type { PokemonInstance } from '../types/battle'
import { campaign } from '../data/campaign'
import { WORLD_REGIONS } from '../data/worldMaps'
import { emptyJournal } from './adventure'
import { walkableTileKeys } from './exploration'
import { endingSummary, formatPlaytime, journeyComplete, overallExplorationPercent } from './ending'

function completeJournal() {
  const journal = emptyJournal()
  for (const quest of campaign) journal.entries[quest.id] = { path: 0, credit: [], finished: true, claimed: true }
  return journal
}

const allBadges = () => WORLD_REGIONS.map(region => region.badgeId)

describe('yolculuğun kapanışı', () => {
  it('altı rozet ve tüm ana sahneler tamamlanınca biter', () => {
    expect(journeyComplete(completeJournal(), allBadges())).toBe(true)
    expect(journeyComplete(completeJournal(), allBadges().slice(1))).toBe(false)
    const missingScene = completeJournal()
    delete missingScene.entries[campaign[campaign.length - 1].id]
    expect(journeyComplete(missingScene, allBadges())).toBe(false)
  })

  it('süreyi saat ve dakikaya çevirir', () => {
    expect(formatPlaytime(0)).toBe('0 dk')
    expect(formatPlaytime(90_000)).toBe('1 dk')
    expect(formatPlaytime(3_600_000)).toBe('1 sa 0 dk')
    expect(formatPlaytime(5_400_000)).toBe('1 sa 30 dk')
  })

  it('tüm bölgelerdeki keşfi tek yüzdeye indirir', () => {
    expect(overallExplorationPercent(null)).toBe(0)
    expect(overallExplorationPercent({})).toBe(0)
    const full = Object.fromEntries(WORLD_REGIONS.map(region => [region.id, { tiles: walkableTileKeys(region), rewarded: true }]))
    expect(overallExplorationPercent(full)).toBe(100)
  })

  it('kapanış özetini koleksiyon ve yoldaş bilgisiyle üretir', () => {
    const journal = completeJournal()
    const party = [
      { uid: 'a', speciesId: 'charmander', shiny: true, types: ['fire'] },
      { uid: 'b', speciesId: 'pikachu', shiny: false, types: ['electric'] },
    ] as unknown as PokemonInstance[]
    const summary = endingSummary({
      journal,
      badges: allBadges(),
      pokedex: { charmander: 'caught', pikachu: 'caught', pidgey: 'seen' },
      party,
      pcBox: [],
      playtimeMs: 3_600_000,
      explored: null,
      trainerName: 'Eğitmen',
    })
    expect(summary.epilogue.length).toBeGreaterThan(0)
    expect(summary.badges).toBe(WORLD_REGIONS.length)
    expect(summary.caught).toBe(2)
    expect(summary.shiny).toBe(1)
    expect(summary.playtime).toBe('1 sa 0 dk')
    expect(summary.exploration).toBe(0)
    expect(summary.bondTitle).toBe('Yoldaş yok')
  })
})
