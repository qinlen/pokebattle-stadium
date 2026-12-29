import { encountersFor, tierLabel } from '../data/encounters'
import { FULL_POKEDEX } from '../data/fullPokedexDb'
import { WORLD_REGIONS, regionGate } from '../data/worldMaps'
import type { EncounterTier } from '../types/battle'
import { buildGachaPool } from './gachaPool'

export type HabitatPeriod = 'day' | 'night'

export interface HabitatRegion {
  regionId: string
  regionName: string
  order: number
  badgeId: string
  badgeName: string
  tier: EncounterTier
  periods: HabitatPeriod[]
  normal: number
  shrine: number
}

export interface HabitatInfo {
  regions: HabitatRegion[]
  summonRarity: EncounterTier | null
  evolvesFrom: { speciesId: string; name: string; level?: number }[]
}

const summonRarity = new Map(buildGachaPool().map(entry => [entry.speciesId, entry.rarity]))

const preEvolution = new Map<string, { speciesId: string; name: string; level?: number }[]>()
for (const mon of FULL_POKEDEX) {
  for (const evo of mon.evos ?? []) {
    const list = preEvolution.get(evo) ?? []
    if (!list.some(item => item.speciesId === mon.speciesId)) {
      list.push({ speciesId: mon.speciesId, name: mon.name, level: mon.evoLevel })
    }
    preEvolution.set(evo, list)
  }
}

export function habitatFor(speciesId: string, boosts?: Record<string, number>): HabitatInfo {
  const regions: HabitatRegion[] = []
  for (const region of WORLD_REGIONS) {
    let tier: EncounterTier | null = null
    let normal = 0
    let shrine = 0
    const periods: HabitatPeriod[] = []
    for (const period of ['day', 'night'] as const) {
      const row = encountersFor(region, period, boosts).find(entry => entry.mon.speciesId === speciesId)
      if (!row) continue
      periods.push(period)
      tier = row.tier
      normal = Math.max(normal, row.normal)
      shrine = Math.max(shrine, row.shrine)
    }
    if (!tier) continue
    regions.push({
      regionId: region.id,
      regionName: region.name,
      order: region.order,
      badgeId: region.badgeId,
      badgeName: region.badgeName,
      tier,
      periods,
      normal,
      shrine,
    })
  }
  return {
    regions,
    summonRarity: summonRarity.get(speciesId) ?? null,
    evolvesFrom: preEvolution.get(speciesId) ?? [],
  }
}

export function regionUnlocked(regionId: string, badges: string[]) {
  const index = WORLD_REGIONS.findIndex(item => item.id === regionId)
  if (index < 0) return false
  if (index === 0) return true
  return badges.includes(WORLD_REGIONS[index - 1].badgeId)
}

export function regionRequirement(regionId: string) {
  const index = WORLD_REGIONS.findIndex(item => item.id === regionId)
  if (index <= 0) return ''
  return regionGate(WORLD_REGIONS[index - 1], []).requirement
}

export function periodText(periods: HabitatPeriod[]) {
  if (periods.length === 2) return 'Her saat'
  return periods[0] === 'day' ? 'Gündüz' : 'Gece'
}

export function habitatSummary(info: HabitatInfo) {
  if (info.regions.length) return info.regions.map(region => region.regionName).join(' · ')
  if (info.summonRarity || info.evolvesFrom.length) return 'Bu sürümde yalnız çağrı/evrimle'
  return 'Bu sürümde bulunamıyor'
}

export { tierLabel }
