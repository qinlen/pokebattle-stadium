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

export function walkableTileKeys(region: WorldRegion): string[] {
  const keys: string[] = []
  region.tiles.forEach((row, y) => {
    row.forEach((tile, x) => {
      if (isWalkableTile(tile)) keys.push(tileKey(x, y))
    })
  })
  return keys
}

export function explorationPercent(region: WorldRegion, visited: Iterable<string>): number {
  const walkable = walkableTileKeys(region)
  if (walkable.length === 0) return 0
  const seen = visited instanceof Set ? visited : new Set(visited)
  let count = 0
  for (const key of walkable) if (seen.has(key)) count += 1
  return Math.min(100, Math.round((count / walkable.length) * 100))
}

export function loadExploration(): ExplorationMap {
  if (typeof localStorage === 'undefined') return {}
  try {
    const raw = localStorage.getItem(EXPLORED_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as ExplorationMap
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function saveExploration(map: ExplorationMap) {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(EXPLORED_STORAGE_KEY, JSON.stringify(map))
  } catch {
    // Depolama kapalıysa keşif yalnızca oturum boyunca yaşar.
  }
}
