import { isWalkableTile } from '../data/worldMaps'
import type { WorldRegion } from '../types/rpg'

export const EXPLORED_STORAGE_KEY = 'pokebattle.explored.v1'

export interface RegionExploration {
  tiles: string[]
  rewarded: boolean
}

export type ExplorationMap = Record<string, RegionExploration>

export function tileKey(x: number, y: number): string {
  return `${x},${y}`
}

// Eğitmenler geçişi engeller. Açık geçide basmak karakteri başka bölgeye taşır.
const regionKeys = new WeakMap<WorldRegion, string[]>()
export function walkableTileKeys(region: WorldRegion): string[] {
  const cached = regionKeys.get(region)
  if (cached) return cached
  const occupied = new Set(region.npcs?.map(npc => tileKey(npc.x, npc.y)))
  const keys: string[] = []
  const seen = new Set<string>()
  const visit = (x: number, y: number) => {
    const key = tileKey(x, y)
    const tile = region.tiles[y]?.[x]
    if (seen.has(key) || occupied.has(key) || tile === 'portal' || !isWalkableTile(tile)) return
    seen.add(key)
    keys.push(key)
  }
  if (region.spawn) {
    visit(region.spawn.x, region.spawn.y)
    for (const key of keys) {
      const [x, y] = key.split(',').map(Number)
      visit(x - 1, y)
      visit(x + 1, y)
      visit(x, y - 1)
      visit(x, y + 1)
    }
  } else {
    region.tiles.forEach((row, y) => row.forEach((_, x) => visit(x, y)))
  }
  regionKeys.set(region, keys)
  return keys
}

export function explorationProgress(region: WorldRegion, visited: Iterable<string>) {
  const walkable = walkableTileKeys(region)
  const seen = visited instanceof Set ? visited : new Set(visited)
  const count = walkable.reduce((n, key) => n + Number(seen.has(key)), 0)
  const complete = walkable.length > 0 && count === walkable.length
  const percent = complete ? 100 : Math.min(99, Math.round(100 * count / (walkable.length || 1)))
  return { complete, percent }
}

export function explorationPercent(region: WorldRegion, visited: Iterable<string>) {
  return explorationProgress(region, visited).percent
}

export function isExplorationMap(value: unknown): value is ExplorationMap {
  return !!value && typeof value === 'object' && !Array.isArray(value) &&
    Object.values(value as ExplorationMap).every(entry => Array.isArray(entry?.tiles) &&
      entry.tiles.every(tile => typeof tile === 'string') &&
      (entry.rewarded === undefined || typeof entry.rewarded === 'boolean'))
}

export function loadExploration(): ExplorationMap | null {
  try {
    const raw = localStorage.getItem(EXPLORED_STORAGE_KEY)
    if (raw === null) return {}
    const parsed = JSON.parse(raw) as ExplorationMap
    return isExplorationMap(parsed) ? parsed : null
  } catch {
    return null
  }
}

export function saveExploration(map: ExplorationMap) {
  try {
    localStorage.setItem(EXPLORED_STORAGE_KEY, JSON.stringify(map))
    return true
  } catch {
    return false
  }
}
