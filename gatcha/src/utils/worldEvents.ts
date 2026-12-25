import type { BaseStats, PokemonInstance, StatusCondition } from '../types/battle'
import { createPokemonAtLevel, findPokedexTemplate } from '../data/fullPokedexDb'
import { SHINY_ODDS } from '../data/encounters'
import { WORLD_REGIONS } from '../data/worldMaps'
import { rollWildIvs } from './pokemonStats'

export interface MassOutbreak {
  regionId: string
  regionName: string
  speciesId: string
  speciesName: string
  shinyMultiplier: number
  alphaChance: number
  endsAt: number
}

const OUTBREAK_WINDOW_MS = 30 * 60_000

const OUTBREAK_POOL: ReadonlyArray<{ regionId: string; species: readonly string[] }> = [
  { regionId: 'verdant-meadow', species: ['eevee', 'scyther', 'pikachu', 'riolu'] },
  { regionId: 'azure-coast', species: ['dratini', 'lapras', 'feebas', 'staryu'] },
  { regionId: 'obsidian-mines', species: ['larvitar', 'beldum', 'gible', 'aron'] },
  { regionId: 'crimson-caldera', species: ['growlithe', 'vulpix', 'charmander', 'larvitar'] },
  { regionId: 'aether-ruins', species: ['ralts', 'bagon', 'gastly', 'beldum'] },
  { regionId: 'apex-sanctum', species: ['dratini', 'bagon', 'beldum', 'riolu'] },
]

export function currentMassOutbreak(now = Date.now(), unlockedRegionIds?: readonly string[]): MassOutbreak {
  const slot = Math.floor(now / OUTBREAK_WINDOW_MS)
  const candidates = unlockedRegionIds?.length
    ? OUTBREAK_POOL.filter(entry => unlockedRegionIds.includes(entry.regionId))
    : OUTBREAK_POOL
  const pool = candidates.length ? candidates : [OUTBREAK_POOL[0]]
  const pickedRegion = pool[slot % pool.length]
  const validSpecies = pickedRegion.species.filter(id => !!findPokedexTemplate(id))
  const speciesId = validSpecies[(slot * 3 + 1) % validSpecies.length] ?? 'eevee'
  const tpl = findPokedexTemplate(speciesId)
  const region = WORLD_REGIONS.find(r => r.id === pickedRegion.regionId) ?? WORLD_REGIONS[0]

  return {
    regionId: region.id,
    regionName: region.name,
    speciesId,
    speciesName: tpl?.name ?? speciesId,
    shinyMultiplier: 3,
    alphaChance: 0.22,
    endsAt: (slot + 1) * OUTBREAK_WINDOW_MS,
  }
}

const STAT_KEYS: (keyof BaseStats)[] = ['hp', 'atk', 'def', 'spa', 'spd', 'spe']

export function rollOutbreakEncounter(
  outbreak: MassOutbreak,
  level: number,
  shinyCharm = false,
  rand = Math.random,
): { pokemon: PokemonInstance; isAlpha: boolean } {
  const tpl = findPokedexTemplate(outbreak.speciesId)
  const isAlpha = rand() < outbreak.alphaChance
  const shiny = rand() < (outbreak.shinyMultiplier * (shinyCharm ? 2 : 1)) / SHINY_ODDS
  const ivs = rollWildIvs(tpl?.baseStats, shiny)
  if (isAlpha) {
    const keys = [...STAT_KEYS]
    for (let i = 0; i < 3; i++) {
      const idx = Math.floor(rand() * keys.length)
      ivs[keys.splice(idx, 1)[0]] = 31
    }
  }
  const mon = createPokemonAtLevel(outbreak.speciesId, Math.min(100, level + (isAlpha ? 3 : 0)), {
    caughtBiome: isAlpha ? `${outbreak.regionName} · Alfa Sürüsü` : `${outbreak.regionName} · Sürü Akını`,
    ivs,
  })
  mon.shiny = shiny
  return { pokemon: mon, isAlpha }
}

export interface RoamingLegendState {
  speciesId: string
  regionId: string
  level: number
  currentHp: number
  maxHp: number
  status: StatusCondition
  caught: boolean
  encounters: number
}

export const ROAMING_SPECIES = ['suicune', 'raikou', 'entei', 'latios', 'zapdos', 'articuno'] as const
export const ROAMING_MIN_BADGES = 4

export function spawnRoamingLegend(
  caughtSpecies: readonly string[] = [],
  preferredRegions: readonly string[] = WORLD_REGIONS.map(r => r.id),
  rand = Math.random,
): RoamingLegendState | null {
  const available = ROAMING_SPECIES.filter(id => !caughtSpecies.includes(id) && !!findPokedexTemplate(id))
  if (!available.length) return null
  const speciesId = available[Math.floor(rand() * available.length)]
  const regionId = preferredRegions[Math.floor(rand() * preferredRegions.length)] ?? WORLD_REGIONS[0].id
  const sample = createPokemonAtLevel(speciesId, 45)
  return {
    speciesId,
    regionId,
    level: 45,
    currentHp: sample.maxHp,
    maxHp: sample.maxHp,
    status: 'none',
    caught: false,
    encounters: 0,
  }
}

export function restoreRoamingLegend(raw: unknown): RoamingLegendState | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const r = raw as Partial<RoamingLegendState>
  if (
    typeof r.speciesId !== 'string' ||
    !findPokedexTemplate(r.speciesId) ||
    typeof r.regionId !== 'string' ||
    !WORLD_REGIONS.some(reg => reg.id === r.regionId) ||
    !Number.isSafeInteger(r.maxHp) ||
    r.maxHp! <= 0
  ) {
    return null
  }
  const currentHp = Number.isSafeInteger(r.currentHp) ? Math.max(1, Math.min(r.maxHp!, r.currentHp!)) : r.maxHp!
  const validStatuses: StatusCondition[] = ['none', 'BRN', 'PAR', 'PSN', 'SLP', 'FRZ']
  return {
    speciesId: r.speciesId,
    regionId: r.regionId,
    level: Number.isSafeInteger(r.level) && r.level! >= 20 && r.level! <= 100 ? r.level! : 45,
    currentHp,
    maxHp: r.maxHp!,
    status: r.status && validStatuses.includes(r.status) ? r.status : 'none',
    caught: r.caught === true,
    encounters: Number.isSafeInteger(r.encounters) && r.encounters! >= 0 ? r.encounters! : 0,
  }
}

export function relocateRoamingLegend(
  state: RoamingLegendState,
  remainingHp: number,
  status: StatusCondition,
  rand = Math.random,
): RoamingLegendState {
  const others = WORLD_REGIONS.map(r => r.id).filter(id => id !== state.regionId)
  const nextRegion = others[Math.floor(rand() * others.length)] ?? state.regionId
  return {
    ...state,
    regionId: nextRegion,
    currentHp: Math.max(1, Math.min(state.maxHp, Math.round(remainingHp))),
    status,
    encounters: state.encounters + 1,
  }
}

export function instantiateRoamingLegend(state: RoamingLegendState): PokemonInstance {
  const mon = createPokemonAtLevel(state.speciesId, state.level, {
    caughtBiome: 'Gezgin Efsanevi',
  })
  mon.maxHp = state.maxHp
  mon.currentHp = Math.max(1, Math.min(state.maxHp, state.currentHp))
  mon.status = state.status
  return mon
}
