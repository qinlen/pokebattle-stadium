import { describe, expect, it, vi } from 'vitest'
import { ambientSpeciesFor, encountersFor, rollWildPokemonForRegion } from './encounters'
import { WORLD_REGIONS } from './worldMaps'

const rates = {
  Common: [58, 0], Uncommon: [27, 32], Rare: [12, 48], Epic: [2.8, 18], Legendary: [0.2, 2],
}

describe.each(WORLD_REGIONS)('$id karşılaşmaları', region => {
  const day = encountersFor(region, 'day')
  const night = encountersFor(region, 'night')

  it('haritada yalnız o vakitte karşılaşılabilen farklı yaygın türler dolaşır', () => {
    for (const period of ['day', 'night'] as const) {
      const visible = ambientSpeciesFor(region, period)
      expect(new Set(visible).size).toBe(region.ambientSpecies.length)
      const common = encountersFor(region, period).filter(row => row.tier === 'Common')
      expect(visible.every(id => common.some(row => row.mon.speciesId === id))).toBe(true)
      expect(common.some(row => row.availability === period && visible.includes(row.mon.speciesId))).toBe(true)
    }
  })

  it('iki vakitte de normal alan ve tapınak nadirlik oranlarını korur', () => {
    for (const [tier, [normal, shrine]] of Object.entries(rates)) {
      for (const table of [day, night]) {
        const rows = table.filter(entry => entry.tier === tier)
        expect(rows.reduce((sum, row) => sum + row.normal, 0)).toBeCloseTo(normal, 8)
        expect(rows.reduce((sum, row) => sum + row.shrine, 0)).toBeCloseTo(shrine, 8)
        expect(rows.some(row => row.availability !== 'both')).toBe(true)
      }
    }
  })

  it('ortak türlerin şansını sabit tutar, özel türleri yalnızca doğru vakitte gösterir', () => {
    const shared = (table: typeof day) => table.filter(row => row.availability === 'both')
    expect(shared(day)).toEqual(shared(night))
    expect(shared(day).length).toBeGreaterThan(0)
    expect(day.every(row => row.availability !== 'night')).toBe(true)
    expect(night.every(row => row.availability !== 'day')).toBe(true)
    const species = new Set([...day, ...night].map(row => row.mon.speciesId))
    expect(species.size).toBe(day.length + night.length - shared(day).length)
    for (const id of [...region.commonSpecies, ...region.featuredRare, ...region.featuredLegendary]) {
      expect(species.has(id)).toBe(true)
    }
  })

  it('vahşi seçiminde gösterilen vakte özel türü ve doğru oranı kullanır', () => {
    const random = vi.spyOn(Math, 'random')
    try {
      for (const period of ['day', 'night'] as const) {
        const table = encountersFor(region, period)
        for (const field of ['normal', 'shrine'] as const) {
          const index = table.findIndex(entry => entry.availability === period && entry[field] > 0)
          const row = table[index]
          const start = table.slice(0, index).reduce((sum, entry) => sum + entry[field], 0)
          random.mockReturnValueOnce((start + row[field] / 2) / 100)
          const wild = rollWildPokemonForRegion(region, field === 'shrine', region.levelRange[0], period)
          expect(wild.speciesId).toBe(row.mon.speciesId)
          expect(wild.encounterChance).toBe(row[field])
        }
      }
    } finally {
      random.mockRestore()
    }
  })
})
