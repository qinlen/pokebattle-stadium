import type { EncounterTier, PokemonInstance, PokemonTemplate } from '../types/battle'
import type { WorldRegion } from '../types/rpg'
import { FULL_POKEDEX, createPokemonAtLevel } from './fullPokedexDb'
import { rollWildIvs } from '../utils/pokemonStats'
import { frequency, legendary, evolveAt } from './rpgData.json'

export const SHINY_ODDS = 4096
export const tierLabel: Record<EncounterTier, string> = {
  Common: 'Yaygın', Uncommon: 'Seyrek', Rare: 'Nadir', Epic: 'Destansı', Legendary: 'Efsanevi',
}

const regular = { Common: 58, Uncommon: 27, Rare: 12, Epic: 2.8, Legendary: 0.2 }
const shrine = { Common: 0, Uncommon: 32, Rare: 48, Epic: 18, Legendary: 2 }
const byId = new Map(FULL_POKEDEX.map(mon => [mon.speciesId, mon]))
const native = FULL_POKEDEX.filter((mon, index) =>
  FULL_POKEDEX[index - 1]?.dexNumber !== mon.dexNumber && !legendary.includes(mon.dexNumber))
const tables = new Map<string, ReturnType<typeof buildTable>>()

// PokéAPI data/v2/csv @ 5787c890. frequency sums slot rarity per distinct version/area/slot
// for ordinary encounters (methods 1–17, 27–29, 38–40). Compress the skew from older generations.
const weight = (mon: PokemonTemplate) => 1 + Math.log2(1 + frequency[mon.dexNumber] / 100)

function buildTable(region: WorldRegion) {
  const listed = (ids: string[]) => ids.map(id => byId.get(id)!)
  const groups: Record<EncounterTier, PokemonTemplate[]> = {
    Common: listed(region.commonSpecies), Uncommon: [], Rare: [],
    Epic: listed(region.featuredRare), Legendary: listed(region.featuredLegendary),
  }
  const fixed = new Set(Object.values(groups).flat())
  const maxPower = [0, 390, 465, 510, 550, 600, 680][region.order]
  for (const mon of native) {
    if (fixed.has(mon) || (mon.bst ?? 0) > maxPower || evolveAt[mon.dexNumber] > region.levelRange[1]) continue
    if (!mon.types.some(type => region.preferredTypes.includes(type))) continue
    if (region.order <= 2 && mon.types.includes('Flying') && !region.preferredTypes.includes(mon.types[0])) continue
    if (region.order >= 4 && (mon.bst ?? 0) < 310 + region.order * 15) continue
    const unusual = frequency[mon.dexNumber] < 125 || (mon.bst ?? 0) > maxPower - 48
    groups[unusual ? 'Rare' : 'Uncommon'].push(mon)
  }
  return (Object.keys(groups) as EncounterTier[]).flatMap(tier => {
    const pool = groups[tier]
    const total = pool.reduce((sum, mon) => sum + weight(mon), 0)
    return pool.map(mon => {
      const share = weight(mon) / total
      return { mon, tier, normal: share * regular[tier], shrine: share * shrine[tier] }
    }).sort((a, b) => b.normal - a.normal)
  })
}

export function encountersFor(region: WorldRegion) {
  if (!tables.has(region.id)) tables.set(region.id, buildTable(region))
  return tables.get(region.id)!
}

export function chanceLabel(percent: number) {
  return percent === 0 ? '—' : '%' + percent.toLocaleString('tr-TR', { maximumSignificantDigits: 3 })
}

export function rollWildPokemonForRegion(region: WorldRegion, isShrine: boolean, teamLevel: number): PokemonInstance {
  const table = encountersFor(region)
  const field = isShrine ? 'shrine' : 'normal'
  let roll = Math.random() * 100
  const pick = table.find(entry => (roll -= entry[field]) < 0) ?? table[table.length - 1]
  const [min, max] = region.levelRange
  const ceiling = Math.max(min, Math.min(max, teamLevel + (isShrine ? 3 : 2)))
  const floor = Math.max(min, Math.min(ceiling, teamLevel - (isShrine ? 1 : 3)))
  const level = floor + Math.floor(Math.random() * (ceiling - floor + 1))
  const shiny = Math.random() < 1 / SHINY_ODDS
  return {
    ...createPokemonAtLevel(pick.mon.speciesId, level, { caughtBiome: region.name, ivs: rollWildIvs(pick.mon.baseStats, shiny) }),
    shiny, encounterTier: pick.tier, encounterChance: pick[field],
  }
}
