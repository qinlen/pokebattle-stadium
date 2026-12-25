import type { BaseStats } from '../types/battle'
import type { TraceCost } from './traceHunt'
import { isWalkableTile } from '../data/worldMaps'
import type { MapTileType, WorldRegion } from '../types/rpg'

export interface GridPoint {
  x: number
  y: number
}

export type TrailKind = 'shy' | 'water' | 'curious' | 'stalker'
export type TrailStepResult = 'advance' | 'wrong' | 'none'

export interface TrailRoute {
  id: string
  regionId: string
  sourceId: string
  uid: string
  speciesId: string
  trace?: TraceCost
  individual?: { level: number; ivs: BaseStats; shiny: boolean }
  kind: TrailKind
  steps: GridPoint[]
  stepIndex: number
  createdAt: number
  expiresAt: number
  period: 'day' | 'night'
}

export const TRAIL_STEPS = 12
export const TRAIL_TTL_MS = 45_000
export const TRAIL_MIN_STEPS = 2
export const TRAIL_MAX_STEPS = 4

const SPECIAL_TILES = new Set<MapTileType>(['heal', 'shop', 'portal', 'shrine', 'stairs', 'bridge'])

const DIRS: GridPoint[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
]

const key = (p: GridPoint) => `${p.x},${p.y}`

function tileAt(region: WorldRegion, p: GridPoint): MapTileType | undefined {
  return region.tiles[p.y]?.[p.x]
}

function isSafeTrailTile(region: WorldRegion, p: GridPoint): boolean {
  const tile = tileAt(region, p)
  if (!tile || !isWalkableTile(tile)) return false
  if (SPECIAL_TILES.has(tile)) return false
  if (region.npcs.some((n) => n.x === p.x && n.y === p.y)) return false
  return true
}

function isTrailEnd(region: WorldRegion, p: GridPoint): boolean {
  const tile = tileAt(region, p)
  return tile === 'grass' || tile === 'crystal' || tile === 'ground' || tile === 'path'
}

export interface PlanTrailOptions {
  avoid?: GridPoint[]
  rand?: () => number
  now?: number
  kind?: TrailKind
  uid?: string
  speciesId?: string
  sourceId?: string
  period?: 'day' | 'night'
  length?: number
}

/**
 * Geçilebilir, tekrar etmeyen, güvenli 2–4 adımlık rota üretir.
 * Tehlikesiz yol yoksa null döner; çağıran işareti göstermez.
 */
export function planTrail(region: WorldRegion, from: GridPoint, options: PlanTrailOptions = {}): TrailRoute | null {
  const rand = options.rand ?? Math.random
  const now = options.now ?? Date.now()
  const target = Math.max(TRAIL_MIN_STEPS, Math.min(TRAIL_MAX_STEPS, options.length ?? TRAIL_MIN_STEPS + Math.floor(rand() * 3)))
  const steps: GridPoint[] = []
  const used = new Set<string>([key(from)])
  options.avoid?.forEach(point => used.add(key(point)))
  let cursor = from
  const open = (p: GridPoint) => !used.has(key(p)) && isSafeTrailTile(region, p)

  for (let i = 0; i < target; i++) {
    const candidates = DIRS
      .map((d) => ({ x: cursor.x + d.x, y: cursor.y + d.y }))
      .filter(open)
      // Seçilen hedefin izi çıkmaz sokağa ilk adımda sapmasın.
      .filter(p => i > 0 || !options.avoid || DIRS.some(d => open({ x: p.x + d.x, y: p.y + d.y })))
    if (!candidates.length) break
    const next = candidates[Math.floor(rand() * candidates.length) % candidates.length]
    steps.push(next)
    used.add(key(next))
    cursor = next
  }

  if (steps.length < TRAIL_MIN_STEPS) return null
  if (!isTrailEnd(region, steps[steps.length - 1])) return null

  return {
    id: `trail:${region.id}:${options.sourceId ?? 'wild'}:${Math.round(now)}`,
    regionId: region.id,
    sourceId: options.sourceId ?? 'wild',
    uid: options.uid ?? `wild:${region.id}:${Math.round(now)}`,
    speciesId: options.speciesId ?? '',
    kind: options.kind ?? 'shy',
    steps,
    stepIndex: 0,
    createdAt: now,
    expiresAt: now + TRAIL_TTL_MS,
    period: options.period ?? 'day',
  }
}

export function trailActive(route: TrailRoute | null | undefined, now: number): route is TrailRoute {
  return !!route && now < route.expiresAt && route.stepIndex < route.steps.length
}

/** Oyuncunun bastığı kare izin sıradaki adımı mı, yoksa yanlış yön mü? */
export function trailStep(route: TrailRoute, pos: GridPoint): TrailStepResult {
  const next = route.steps[route.stepIndex]
  if (!next) return 'none'
  if (next.x === pos.x && next.y === pos.y) return 'advance'
  const onRoute = route.steps.some((s) => s.x === pos.x && s.y === pos.y)
  return onRoute ? 'wrong' : 'none'
}

export function advanceTrail(route: TrailRoute): TrailRoute {
  return { ...route, stepIndex: Math.min(route.steps.length, route.stepIndex + 1) }
}

export function trailComplete(route: TrailRoute): boolean {
  return route.stepIndex >= route.steps.length
}

/** Çekingen hedef ürkerse iz dağılır; yerine rastgele rakip çıkmaz. */
export function scareTrail(route: TrailRoute, now: number): TrailRoute {
  return { ...route, stepIndex: route.steps.length, expiresAt: now }
}

export function trailRemainingMs(route: TrailRoute, now: number): number {
  return Math.max(0, route.expiresAt - now)
}

export const TRAIL_KIND_LABEL: Record<TrailKind, string> = {
  shy: 'Çekingen birey · son iki adımda koşma',
  water: 'Su altı gölgesi · kıyıdan yaklaş',
  curious: 'Meraklı birey · durunca yaklaşır',
  stalker: 'Takipçi birey · en fazla iki kare yaklaşır',
}
