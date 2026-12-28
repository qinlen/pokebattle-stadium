import type { BaseStats, PokemonInstance, StatusCondition } from '../types/battle'
import { createPokemonAtLevel, findPokedexTemplate } from '../data/fullPokedexDb'
import { SHINY_ODDS } from '../data/encounters'
import { WORLD_REGIONS } from '../data/worldMaps'
import { rollWildIvs } from './pokemonStats'

export interface MassOutbreak {
  slot: number
  regionId: string
  regionName: string
  speciesId: string
  speciesName: string
  shinyMultiplier: number
  alphaChance: number
  endsAt: number
}

export interface OutbreakProgress {
  slot: number
  remaining: number
  chain: number
  fled: number
}

export const OUTBREAK_MAX_ENCOUNTERS = 10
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
    slot,
    regionId: region.id,
    regionName: region.name,
    speciesId,
    speciesName: tpl?.name ?? speciesId,
    shinyMultiplier: 3,
    alphaChance: 0.22,
    endsAt: (slot + 1) * OUTBREAK_WINDOW_MS,
  }
}

export function formatOutbreakRemaining(endsAt: number, now = Date.now()): string {
  const totalSec = Math.max(0, Math.ceil((endsAt - now) / 1000))
  const mins = Math.floor(totalSec / 60)
  const secs = totalSec % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export function createOutbreakProgress(slot: number): OutbreakProgress {
  return {
    slot,
    remaining: OUTBREAK_MAX_ENCOUNTERS,
    chain: 0,
    fled: 0,
  }
}

export function syncOutbreakProgress(
  progress: OutbreakProgress | null | undefined,
  outbreak: MassOutbreak,
): OutbreakProgress {
  if (!progress || progress.slot !== outbreak.slot) {
    return createOutbreakProgress(outbreak.slot)
  }
  return {
    slot: outbreak.slot,
    remaining: Math.max(0, Math.min(OUTBREAK_MAX_ENCOUNTERS, Math.floor(progress.remaining))),
    chain: Math.max(0, Math.min(OUTBREAK_MAX_ENCOUNTERS, Math.floor(progress.chain))),
    fled: Math.max(0, Math.floor(progress.fled)),
  }
}

export function restoreOutbreakProgress(raw: unknown): OutbreakProgress | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const r = raw as Partial<OutbreakProgress>
  if (
    !Number.isSafeInteger(r.slot) || r.slot! < 0 ||
    !Number.isSafeInteger(r.remaining) || r.remaining! < 0 || r.remaining! > OUTBREAK_MAX_ENCOUNTERS ||
    !Number.isSafeInteger(r.chain) || r.chain! < 0 || r.chain! > OUTBREAK_MAX_ENCOUNTERS ||
    !Number.isSafeInteger(r.fled) || r.fled! < 0
  ) {
    return null
  }
  return {
    slot: r.slot!,
    remaining: r.remaining!,
    chain: r.chain!,
    fled: r.fled!,
  }
}

export function outbreakChainBonuses(
  outbreak: MassOutbreak,
  chain: number,
): { shinyMultiplier: number; alphaChance: number } {
  const safeChain = Math.max(0, Math.min(OUTBREAK_MAX_ENCOUNTERS, Math.floor(chain)))
  return {
    shinyMultiplier: outbreak.shinyMultiplier + Math.min(3, Math.floor(safeChain / 2)),
    alphaChance: Math.min(0.42, Number((outbreak.alphaChance + safeChain * 0.025).toFixed(4))),
  }
}

export function consumeOutbreakEncounter(
  progress: OutbreakProgress,
  outbreak: MassOutbreak,
): OutbreakProgress {
  const synced = syncOutbreakProgress(progress, outbreak)
  return {
    ...synced,
    remaining: Math.max(0, synced.remaining - 1),
  }
}

export function resolveOutbreakOutcome(
  progress: OutbreakProgress,
  outbreak: MassOutbreak,
  outcome: 'victory' | 'caught' | 'fled' | 'defeat',
): OutbreakProgress {
  const synced = syncOutbreakProgress(progress, outbreak)
  if (outcome === 'victory' || outcome === 'caught') {
    return {
      ...synced,
      chain: Math.min(OUTBREAK_MAX_ENCOUNTERS, synced.chain + 1),
    }
  }
  if (outcome === 'fled') {
    return {
      ...synced,
      chain: 0,
      fled: synced.fled + 1,
    }
  }
  return {
    ...synced,
    chain: 0,
  }
}

const STAT_KEYS: (keyof BaseStats)[] = ['hp', 'atk', 'def', 'spa', 'spd', 'spe']

export function rollOutbreakEncounter(
  outbreak: MassOutbreak,
  level: number,
  shinyCharm = false,
  rand = Math.random,
  chain = 0,
  eventMultiplier = 1,
): { pokemon: PokemonInstance; isAlpha: boolean } {
  const tpl = findPokedexTemplate(outbreak.speciesId)
  const bonuses = outbreakChainBonuses(outbreak, chain)
  const isAlpha = rand() < bonuses.alphaChance
  const shiny = rand() < (eventMultiplier * bonuses.shinyMultiplier * (shinyCharm ? 2 : 1)) / SHINY_ODDS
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
