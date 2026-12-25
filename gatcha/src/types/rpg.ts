import { BallType, PokemonType, WeatherBiome } from './battle'
import type { WatchModifierId } from '../utils/watch'

export type PokedexDiscoveryStatus = 'unseen' | 'seen' | 'caught'

export interface InventoryState {
  gold: number
  pokeball: number
  greatball: number
  ultraball: number
  masterball: number
  potion: number
  superPotion: number
  hyperPotion: number
  revive: number
  skillShard: number
  evoCrystal: number
  xpCandyS: number
  xpCandyM: number
  xpCandyL: number
  summonShard: number
  summonOrb: number
}

export type MapTileType =
  | 'path'
  | 'ground'
  | 'bridge'
  | 'stairs'
  | 'grass'
  | 'water'
  | 'crystal'
  | 'shrine'
  | 'heal'
  | 'shop'
  | 'wall'
  | 'portal'

export interface MapNpc {
  id: string
  name: string
  title: string
  role: 'trainer' | 'boss'
  x: number
  y: number
  quote: string
  teamSpec: { speciesId: string; level: number }[]
  rewardGold: number
  rewardBadge?: {
    id: string
    name: string
    regionName: string
    color: string
  }
}

export interface WorldRegion {
  id: string
  order: number
  name: string
  subtitle: string
  badgeId: string
  badgeName: string
  badgeColor: string
  biomeWeather: WeatherBiome
  themeBg: string
  pathColor: string
  grassColor: string
  wallColor: string
  levelRange: [number, number]
  preferredTypes: PokemonType[]
  commonSpecies: string[]
  featuredRare: string[]
  featuredLegendary: string[]
  width: number
  height: number
  spawn: { x: number; y: number }
  tiles: MapTileType[][]
  npcs: MapNpc[]
  ambientSpecies: string[]
}

export interface RpgEncounterContext {
  kind: 'wild' | 'npc' | 'boss'
  fromShrine?: boolean
  rematch?: boolean
  rewardShards?: number
  rewardCrystals?: number
  rewardMasterball?: number
  regionId: string
  regionName: string
  npcId?: string
  npcName?: string
  rewardGold: number
  masteryRegionId?: string
  watch?: { round: number; modifier: WatchModifierId }
  rewardBadge?: {
    id: string
    name: string
    regionName: string
    color: string
  }
}

export interface RpgSaveState {
  trainerName: string
  currentRegionId: string
  playerPos: { x: number; y: number }
  badges: string[]
  defeatedNpcIds: string[]
  inventory: InventoryState
  pokedex: Record<string, PokedexDiscoveryStatus>
  lastBallUsed: BallType
}
