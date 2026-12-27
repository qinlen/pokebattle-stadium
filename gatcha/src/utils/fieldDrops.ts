import { backPortalFor, BERRY_BUSHES, fishingSpotFor, type BerryBush } from '../data/fieldExtras'
import { FIELD_LOOT, type FieldLoot } from '../data/fieldLoot'
import { FIELD_NOTES } from '../data/fieldNotes'
import { stories } from '../data/fieldStories'
import { partnerMissions } from '../data/partnerRoutes'
import { isWalkableTile, tileCode } from '../data/worldMaps'
import { interruptsWalk, type GridPoint } from '../components/overworld/pathfinding'
import type { WorldRegion } from '../types/rpg'

type Drop = BerryBush | FieldLoot
type Spot = GridPoint & { readyAt: number }
export type FieldDrops = { revision: number; spots: Record<string, Spot> }
export type FieldItems = { bushes: BerryBush[]; loot: FieldLoot[] }

const definitions: Drop[] = [...BERRY_BUSHES, ...FIELD_LOOT]
const key = (p: GridPoint) => p.x + ',' + p.y
const distance = (a: GridPoint, b: GridPoint) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y)
const between = (a: number, b: number, rand: () => number) => Math.floor((a + (b - a) * rand()) * 60_000)

// Timers use saved play time. Changing the system date or reopening a map cannot advance them.
function cooldown(drop: Drop, rand: () => number) {
  if ('berryId' in drop) return between(6, 12, rand)
  if (drop.item === 'evoCrystal' || drop.item === 'skillShard') return between(45, 90, rand)
  if (drop.item === 'gold' || drop.item === 'ultraball' || drop.item === 'revive') return between(25, 45, rand)
  return between(12, 24, rand)
}

export function restoreFieldDrops(raw?: FieldDrops): FieldDrops {
  const spots: Record<string, Spot> = {}
  for (const { id } of definitions) {
    const slot = raw?.spots?.[id]
    if (slot && Number.isSafeInteger(slot.readyAt) && slot.readyAt >= 0 &&
        Number.isSafeInteger(slot.x) && Number.isSafeInteger(slot.y)) {
      spots[id] = { x: slot.x, y: slot.y, readyAt: slot.readyAt }
    }
  }
  return { revision: raw && Number.isSafeInteger(raw.revision) && raw.revision >= 0 ? raw.revision : 0, spots }
}

const berriesEn = { oran: 'Oran', sitrus: 'Sitrus', lum: 'Lum', ember: 'Volcanic Pepper', astral: 'Astral Berry', golden: 'Golden Berry' }
export function fieldItems(state: FieldDrops, regionId: string, english = false): FieldItems {
  function visible<T extends Drop>(entries: T[]) {
    return entries.flatMap(entry => {
      const slot = state.spots[entry.id]
      return entry.regionId === regionId && slot?.readyAt === 0 ? [{ ...entry, x: slot.x, y: slot.y }] : []
    })
  }
  const bushes = visible(BERRY_BUSHES)
  const loot = visible(FIELD_LOOT)
  if (english) {
    for (const berry of bushes) berry.name = berriesEn[berry.berryId]
    for (const item of loot) item.label = item.label.replace('Altın', 'Gold').replace('Beceri Parçası', 'Skill Shard').replace('Evrim Kristali', 'Evolution Crystal')
  }
  return { bushes, loot }
}

const candidates = new WeakMap<WorldRegion, GridPoint[]>()
function availableCells(region: WorldRegion) {
  const cached = candidates.get(region)
  if (cached) return cached
  const note = FIELD_NOTES[region.id]
  const occupied = new Set<string>()
  for (const point of [region.spawn, note, backPortalFor(region.id), fishingSpotFor(region.id),
    ...region.npcs, ...region.npcs.map(npc => stories[npc.id]),
    ...partnerMissions.filter(site => site.region === region.id)]) {
    if (point) occupied.add(key(point))
  }
  const blocked = new Set(region.npcs.map(key))
  if (note) blocked.add(key(note))
  const reachable: GridPoint[] = []
  const queue = [region.spawn]
  const visited = new Set([key(region.spawn)])
  for (let i = 0; i < queue.length; i++) {
    const point = queue[i]
    const tile = region.tiles[point.y][point.x]
    const south = tileCode(region, point.x, point.y + 1)
    if ((tile === 'ground' || tile === 'path') && !occupied.has(key(point)) && distance(region.spawn, point) >= 2 &&
        south && !'#XRhmHM'.includes(south)) {
      reachable.push(point)
    }
    for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const p = { x: point.x + dx, y: point.y + dy }
      const cell = region.tiles[p.y]?.[p.x]
      if (!cell || !isWalkableTile(cell) || interruptsWalk(cell) || visited.has(key(p)) || blocked.has(key(p))) continue
      visited.add(key(p))
      queue.push(p)
    }
  }
  candidates.set(region, reachable)
  return reachable
}

export function refreshDrops(state: FieldDrops, region: WorldRegion, elapsed: number, player: GridPoint,
  collected: string[], avoid: GridPoint[], rand = Math.random): FieldDrops {
  const local = definitions.filter(d => d.regionId === region.id)
  const cells = availableCells(region)
  const occupied: GridPoint[] = []
  const spots = { ...state.spots }
  let changed = false
  const due: Drop[] = []
  for (const drop of local) {
    const slot = spots[drop.id]
    const claimed = collected.includes(drop.id)
    // The Apex Master Ball is a one-time prize, including saves from before the map update.
    if (drop.item === 'masterball' && claimed) {
      if (slot) { delete spots[drop.id]; changed = true }
      continue
    }
    if (slot?.readyAt === 0 && cells.some(c => distance(c, slot) === 0) && !occupied.some(c => distance(c, slot) === 0)) {
      occupied.push(slot)
      continue
    }
    if (slot && slot.readyAt > elapsed) continue
    if (!slot) {
      const first = 'berryId' in drop ? local[0] : local.find(d => !('berryId' in d) && d.item !== 'masterball')
      const delay = claimed ? cooldown(drop, rand) : first === drop ? 0 : between(.75, 4, rand)
      if (delay) {
        spots[drop.id] = { x: -1, y: -1, readyAt: elapsed + delay }
        changed = true
        continue
      }
    }
    due.push(drop)
  }
  for (const drop of due) {
    const last = spots[drop.id]
    const free = cells.filter(p => distance(player, p) >= 3 && (!last || distance(last, p) >= 3)
      && !avoid.some(a => distance(p, a) === 0) && occupied.every(other => distance(p, other) >= 3))
    const ground = free.filter(p => region.tiles[p.y][p.x] === 'ground')
    const pool = ground.length >= 4 ? ground : free
    const position = pool[Math.floor(rand() * pool.length)]
    if (position) {
      spots[drop.id] = { ...position, readyAt: 0 }
      occupied.push(position)
    } else {
      spots[drop.id] = { x: last?.x ?? -1, y: last?.y ?? -1, readyAt: elapsed + 15_000 }
    }
    changed = true
  }
  return changed ? { revision: state.revision + 1, spots } : state
}

export function takeDrop(state: FieldDrops, drop: Drop, elapsed: number, rand = Math.random): FieldDrops | null {
  const active = state.spots[drop.id]
  if (!active || active.readyAt !== 0 || distance(active, drop) !== 0) return null
  const spots = { ...state.spots }
  if (drop.item === 'masterball') delete spots[drop.id]
  else spots[drop.id] = { ...active, readyAt: elapsed + cooldown(drop, rand) }
  return { revision: state.revision + 1, spots }
}
