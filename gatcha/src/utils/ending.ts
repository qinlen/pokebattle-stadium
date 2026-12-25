import type { PokemonInstance } from '../types/battle'
import type { PokedexDiscoveryStatus } from '../types/rpg'
import { campaign, epilogue } from '../data/campaign'
import { WORLD_REGIONS } from '../data/worldMaps'
import { walkableTileKeys, type ExplorationMap } from './exploration'
import { bond, partnerEnding } from './partner'
import type { Journal } from './adventure'

export function journeyComplete(journal: Journal, badges: string[]) {
  return WORLD_REGIONS.every(region => badges.includes(region.badgeId)) &&
    campaign.every(quest => journal.entries[quest.id]?.finished)
}

export function overallExplorationPercent(explored: ExplorationMap | null | undefined) {
  if (!explored) return 0
  let seen = 0
  let total = 0
  for (const region of WORLD_REGIONS) {
    const walkable = walkableTileKeys(region)
    const visited = new Set(explored[region.id]?.tiles ?? [])
    total += walkable.length
    seen += walkable.reduce((count, key) => count + Number(visited.has(key)), 0)
  }
  return total ? Math.round(100 * seen / total) : 0
}

export function formatPlaytime(ms: number) {
  const totalMinutes = Math.floor(Math.max(0, ms) / 60000)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return hours ? `${hours} sa ${minutes} dk` : `${minutes} dk`
}

export interface EndingSummary {
  epilogue: string
  partnerEnding: string
  playtime: string
  badges: number
  caught: number
  shiny: number
  bondRank: number
  bondTitle: string
  bondName: string
  exploration: number
}

export function endingSummary(input: {
  journal: Journal
  badges: string[]
  pokedex: Record<string, PokedexDiscoveryStatus>
  party: PokemonInstance[]
  pcBox: PokemonInstance[]
  playtimeMs: number
  explored: ExplorationMap | null | undefined
  trainerName: string
}): EndingSummary {
  const owned = [...input.party, ...input.pcBox]
  const caught = Object.values(input.pokedex).filter(status => status === 'caught').length
  const shiny = owned.filter(mon => mon.shiny).length
  const partner = bond(input.journal)
  const choices = campaign.map(quest => input.journal.entries[quest.id]?.path ?? 0)
  return {
    epilogue: epilogue(choices, input.trainerName),
    partnerEnding: partnerEnding(input.journal),
    playtime: formatPlaytime(input.playtimeMs),
    badges: input.badges.length,
    caught,
    shiny,
    bondRank: partner?.rank ?? 0,
    bondTitle: partner?.title ?? 'Yoldaş yok',
    bondName: partner?.name ?? '',
    exploration: overallExplorationPercent(input.explored),
  }
}
