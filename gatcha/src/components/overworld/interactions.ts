import { localClues, type StoryLog } from '../../data/fieldStories'
import type { FieldItems } from '../../utils/fieldDrops'
import { lootForRegion, type FieldLoot } from '../../data/fieldLoot'
import { backPortalFor, berriesForRegion, fishingSpotFor, type BerryBush, type FishingSpot } from '../../data/fieldExtras'
import { FIELD_NOTES } from '../../data/fieldNotes'
import type { MapNpc, WorldRegion } from '../../types/rpg'
import { encounterSteps, findPath, interruptsWalk, type GridPoint } from './pathfinding'

export const DELTA = {
  up: { x: 0, y: -1 }, down: { x: 0, y: 1 },
  left: { x: -1, y: 0 }, right: { x: 1, y: 0 },
}
export type FacingDir = keyof typeof DELTA
export const distance = (a: GridPoint, b: GridPoint) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y)
export function direction(a: GridPoint, b: GridPoint): FacingDir {
  if (Math.abs(b.x - a.x) >= Math.abs(b.y - a.y)) return b.x > a.x ? 'right' : 'left'
  return b.y > a.y ? 'down' : 'up'
}

const places = {
  heal: ['Şifa kampı', 'İyileş'], shop: ['PokéMart', 'Alışveriş'],
  shrine: ['Nadir sunak', 'İncele'], portal: ['Geçit', 'Geçide git'],
} as const

export type Interaction = GridPoint & { name: string; action: string } & (
  | { kind: 'npc' | 'clue'; npc: MapNpc }
  | { kind: 'loot'; loot: FieldLoot }
  | { kind: 'backPortal'; targetRegionId: string; targetRegionName: string }
  | { kind: 'fishing'; spot: FishingSpot }
  | { kind: 'berry'; berry: BerryBush }
  | { kind: 'partner' | 'sign' | keyof typeof places }
)

export function mapInteractions(
  region: WorldRegion,
  log: StoryLog = {},
  items: FieldItems | ReadonlySet<string> | string[] = [],
): Interaction[] {
  const targets: Interaction[] = region.npcs.map(npc => ({
    x: npc.x, y: npc.y, kind: 'npc', name: npc.name, action: 'Konuş', npc,
  }))
  for (const clue of localClues(region, log)) {
    targets.push({ x: clue.x, y: clue.y, npc: clue.npc, kind: 'clue', name: clue.name, action: 'İncele' })
  }
  const active = 'bushes' in items ? items : { loot: lootForRegion(region.id, items), bushes: berriesForRegion(region.id) }
  for (const loot of active.loot) {
    targets.push({ x: loot.x, y: loot.y, kind: 'loot', name: loot.label, action: 'Al', loot })
  }
  const back = backPortalFor(region.id)
  if (back) {
    targets.push({
      x: back.x, y: back.y, kind: 'backPortal',
      name: `← ${back.targetRegionName}`, action: 'Dön',
      targetRegionId: back.targetRegionId, targetRegionName: back.targetRegionName,
    })
  }
  const fish = fishingSpotFor(region.id)
  if (fish) {
    targets.push({ x: fish.x, y: fish.y, kind: 'fishing', name: fish.label, action: 'Olta at', spot: fish })
  }
  for (const berry of active.bushes) {
    targets.push({ x: berry.x, y: berry.y, kind: 'berry', name: berry.name, action: 'Topla', berry })
  }
  const note = FIELD_NOTES[region.id]
  if (note) targets.push({ x: note.x, y: note.y, kind: 'sign', name: 'Yol tabelası', action: 'Oku' })
  region.tiles.forEach((row, y) => row.forEach((kind, x) => {
    if (kind === 'heal' || kind === 'shop' || kind === 'shrine' || kind === 'portal') {
      const [name, action] = places[kind]
      targets.push({ x, y, kind, name, action })
    }
  }))
  return targets
}

export function withinReach(point: GridPoint, target: GridPoint, kind: 'sign' | 'npc') {
  return Math.hypot(point.x - target.x, point.y - target.y) <= (kind === 'npc' ? .74 : .6)
}

export function nearbyTarget(targets: Interaction[], pos: GridPoint, facing: FacingDir, point = pos) {
  const front = DELTA[facing]
  const reachable = targets.filter(t => t.kind === 'npc' || t.kind === 'sign'
    ? withinReach(point, t, t.kind)
    : distance(pos, t) <= 1)
  return reachable.find(t => (t.kind === 'clue' || t.kind === 'partner' || t.kind === 'loot' || t.kind === 'berry' || t.kind === 'fishing' || t.kind === 'backPortal') && !distance(pos, t))
    ?? reachable.find(t => t.x === pos.x + front.x && t.y === pos.y + front.y)
    ?? reachable.find(t => t.kind === 'npc' || t.kind === 'sign')
    ?? reachable.find(t => !distance(pos, t))
    ?? reachable[0]
}

// Solid targets are reached from the nearest unoccupied side.
export function routeTo(region: WorldRegion, from: GridPoint, to: GridPoint, ice?: ReadonlySet<string>) {
  const blocked = new Set(region.npcs.map(n => `${n.x},${n.y}`))
  const note = FIELD_NOTES[region.id]
  const adjacent = blocked.has(`${to.x},${to.y}`) || (note && !distance(note, to))
  const destinations = adjacent
    ? Object.values(DELTA).map(d => ({ x: to.x + d.x, y: to.y + d.y }))
    : [to]
  if (destinations.some(p => !distance(p, from))) return []
  return destinations
    .filter(p => !adjacent || !interruptsWalk(region.tiles[p.y]?.[p.x]))
    .map(p => findPath(region.tiles, from, p, blocked, ice))
    .filter(path => path.length)
    .sort((a, b) => a.length - b.length || encounterSteps(region.tiles, a) - encounterSteps(region.tiles, b))[0] ?? null
}

export function signRoutes(region: WorldRegion, from: GridPoint, ice?: ReadonlySet<string>) {
  const options = mapInteractions(region).filter(t =>
    t.kind !== 'sign' && t.kind !== 'portal' && t.kind !== 'loot' && t.kind !== 'backPortal' && t.kind !== 'fishing' && t.kind !== 'berry' &&
    (t.kind !== 'npc' || t.npc.role === 'boss'))
  const routes = options.flatMap(target => {
    const path = routeTo(region, from, target, ice)
    return path?.length ? [{ target, steps: path.length, risk: encounterSteps(region.tiles, path) }] : []
  })
  // Only show the nearest reachable shrine in regions with multiple shrines.
  const nearest = routes.filter(r => r.target.kind === 'shrine').sort((a, b) => a.steps - b.steps || a.risk - b.risk)[0]
  return routes.filter(r => r.target.kind !== 'shrine' || r === nearest)
}
