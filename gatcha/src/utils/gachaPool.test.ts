import { describe, expect, it } from 'vitest'
import { isAlternateFormId } from '../data/pokemonData'
import { buildGachaPool } from './gachaPool'

describe('buildGachaPool', () => {
  const pool = buildGachaPool()

  it('havuz boş değil', () => {
    expect(pool.length).toBeGreaterThan(0)
  })

  it('alternatif form içermez', () => {
    expect(pool.some((entry) => isAlternateFormId(entry.speciesId))).toBe(false)
  })

  it('üç nadirlik de bulunur', () => {
    const rarities = new Set(pool.map((entry) => entry.rarity))
    expect(rarities.has('Standard')).toBe(true)
    expect(rarities.has('Rare')).toBe(true)
    expect(rarities.has('Legendary')).toBe(true)
  })

  it('speciesId tekrarı yok', () => {
    const ids = pool.map((entry) => entry.speciesId)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('aynı diziyi önbellekten döndürür', () => {
    expect(buildGachaPool()).toBe(pool)
  })
})
