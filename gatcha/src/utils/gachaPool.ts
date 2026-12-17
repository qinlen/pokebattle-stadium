import { FULL_POKEDEX } from '../data/fullPokedexDb'
import { isAlternateFormId } from '../data/pokemonData'
import type { PokemonType } from '../types/battle'

export interface GachaPoolEntry {
  speciesId: string
  name: string
  rarity: 'Standard' | 'Rare' | 'Legendary'
  types: PokemonType[]
}

let cachedPool: GachaPoolEntry[] | null = null

export function buildGachaPool(): GachaPoolEntry[] {
  if (cachedPool) return cachedPool
  const seen = new Set<string>()
  const pool: GachaPoolEntry[] = []
  for (const mon of FULL_POKEDEX) {
    if (isAlternateFormId(mon.speciesId)) continue
    if (seen.has(mon.speciesId)) continue
    seen.add(mon.speciesId)
    pool.push({
      speciesId: mon.speciesId,
      name: mon.name,
      rarity: mon.rarity ?? 'Standard',
      types: mon.types ?? [],
    })
  }
  cachedPool = pool
  return pool
}
