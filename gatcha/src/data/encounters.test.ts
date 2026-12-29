import sql from '../../supabase/migrations/0015_map_events.sql?raw'
import { describe, expect, it, vi } from 'vitest'
import { ambientSpeciesFor, encountersFor, rollWildIndividual, rollWildPokemonForRegion } from './encounters'
import { WORLD_REGIONS } from './worldMaps'

const rates = {
  Common: [58, 0], Uncommon: [27, 32], Rare: [12, 48], Epic: [2.8, 18], Legendary: [0.2, 2],
}

it('sunucunun harita hedefleri tüm bölge ve vakitlerin gerçek havuzuyla eşleşir', () => {
  const ids = new Set(WORLD_REGIONS.flatMap(r => (['day', 'night'] as const)
    .flatMap(period => encountersFor(r, period).map(row => row.mon.speciesId))))
  const list = sql.split("when 'wild_species' then not (p_targets <@ array[")[1].split(']')[0]
  expect(new Set(list.replace(/[\s']/g, '').split(','))).toEqual(ids)
})

describe.each(WORLD_REGIONS)('$id karşılaşmaları', region => {
  const day = encountersFor(region, 'day')
  const night = encountersFor(region, 'night')

  it('normal çekilişi dengeler, sunak ve önbelleği korur', () => {
    for (const period of ['day', 'night'] as const) {
      const base = encountersFor(region, period)
      const first = base[0]
      const boosts = { ['species:' + first.mon.speciesId]:4, ['rarity:' + first.tier]:2 }
      const live = encountersFor(region, period, boosts)
      const total = 100 + first.normal * 2 + base.filter(x => x.tier === first.tier).reduce((a,b) => a + b.normal, 0)
      expect(live[0].normal).toBeCloseTo(first.normal * 400 / total)
      expect(live.reduce((a,b) => a + b.normal, 0)).toBeCloseTo(100, 8)
      expect(live.map(x => x.shrine)).toEqual(base.map(x => x.shrine))
      expect(live.map(x => x.mon)).toEqual(base.map(x => x.mon))
      expect(encountersFor(region, period, {})).toBe(base)
      const random = vi.spyOn(Math, 'random').mockReturnValue(0.4)
      try {
        const roll = (shrine: boolean, weights?: Record<string,number>) =>
          rollWildPokemonForRegion(region, shrine, 10, period, false, 1, weights)
        random.mockReturnValueOnce((first.normal + live[0].normal) / 200)
        expect(roll(false, boosts).encounterChance).toBeCloseTo(live[0].normal)
        expect(roll(true, boosts).encounterChance).toBe(roll(true).encounterChance)
      } finally { random.mockRestore() }
    }
  })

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

it('rollWildIndividual shinyMultiplier çarpanını vahşi ve sunak karşılaşmalarında uygular', () => {
  const region = WORLD_REGIONS[0]
  const random = vi.spyOn(Math, 'random')
  try {
    // 1/4096 = ~0.000244, ×2 tılsımla 1/2048 = ~0.000488 -> 0.0004 değeri çarpan=1'de normal, çarpan=2'de shiny olur.
    random.mockReturnValue(0.0004)
    expect(rollWildIndividual(region, 5, undefined, false, false, 1).shiny).toBe(false)
    expect(rollWildIndividual(region, 5, undefined, false, false, 2).shiny).toBe(true)
    // ×6 (Shiny Tılsımı ×2 + Kamp ×3) ile 1/682.6 = ~0.00146 -> 0.0012 shiny olur.
    random.mockReturnValue(0.0012)
    expect(rollWildIndividual(region, 5, undefined, false, false, 2).shiny).toBe(false)
    expect(rollWildIndividual(region, 5, undefined, false, false, 6).shiny).toBe(true)
    // Sunak (1/1024) × 2 = 1/512 (~0.00195) -> 0.0015 normalde false, ×2'de true.
    random.mockReturnValue(0.0015)
    expect(rollWildIndividual(region, 5, undefined, true, false, 1).shiny).toBe(false)
    expect(rollWildIndividual(region, 5, undefined, true, false, 2).shiny).toBe(true)
  } finally {
    random.mockRestore()
  }
})
