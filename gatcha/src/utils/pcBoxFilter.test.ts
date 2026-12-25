import { describe, expect, it } from 'vitest'
import { createPokemonAtLevel } from '../data/fullPokedexDb'
import {
  DEFAULT_PC_FILTER,
  filterAndSortPcBox,
  sortMetricLabel,
  totalStatsOf,
} from './pcBoxFilter'

describe('pcBoxFilter', () => {
  it('sorts by level, rarity, and total stats in desc and asc order while keeping originalIndex', () => {
    const low = createPokemonAtLevel('pidgey', 6)
    const high = createPokemonAtLevel('dragonite', 48)
    const mid = createPokemonAtLevel('pikachu', 22)
    mid.shiny = true
    const box = [low, high, mid]

    const byLevel = filterAndSortPcBox(box, { ...DEFAULT_PC_FILTER, sortBy: 'level', sortDir: 'desc' })
    expect(byLevel.map(e => e.mon.speciesId)).toEqual(['dragonite', 'pikachu', 'pidgey'])
    expect(byLevel[0].originalIndex).toBe(1)

    const byStatAsc = filterAndSortPcBox(box, { ...DEFAULT_PC_FILTER, sortBy: 'bst', sortDir: 'asc' })
    expect(totalStatsOf(byStatAsc[0].mon)).toBeLessThanOrEqual(totalStatsOf(byStatAsc[2].mon))

    const byRarity = filterAndSortPcBox(box, { ...DEFAULT_PC_FILTER, sortBy: 'rarity', sortDir: 'desc' })
    expect(byRarity[0].mon.speciesId).toBe('dragonite')
  })

  it('filters by rarity, type, shiny flag, and search query', () => {
    const a = createPokemonAtLevel('charmander', 12)
    const b = createPokemonAtLevel('squirtle', 18)
    b.shiny = true
    const box = [a, b]

    expect(filterAndSortPcBox(box, { ...DEFAULT_PC_FILTER, type: 'Fire' }).map(e => e.mon.speciesId)).toEqual(['charmander'])
    expect(filterAndSortPcBox(box, { ...DEFAULT_PC_FILTER, shinyOnly: true }).map(e => e.mon.speciesId)).toEqual(['squirtle'])
    expect(filterAndSortPcBox(box, { ...DEFAULT_PC_FILTER, query: 'char' }).map(e => e.mon.speciesId)).toEqual(['charmander'])
    expect(sortMetricLabel(a, 'atk')).toContain('ATK')
  })
})
