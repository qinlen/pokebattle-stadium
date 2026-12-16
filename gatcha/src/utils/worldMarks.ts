import { isWalkableTile } from '../data/worldMaps'
import type { PokemonType } from '../types/battle'
import type { WorldRegion, MapTileType } from '../types/rpg'

export type MarkKind = 'fire' | 'water' | 'electric' | 'ice' | 'poison' | 'grass' | 'psychic' | 'mist'

export interface WorldMark {
  id: string
  regionId: string
  x: number
  y: number
  kind: MarkKind
  createdAt: number
  expiresAt: number
  sourceUid: string
}

export const MARK_TTL_MS = 120_000
export const MARK_LIMIT = 2
export const MARK_WARN_MS = 10_000

const SINGLE: Partial<Record<PokemonType, MarkKind>> = {
  Fire: 'fire',
  Water: 'water',
  Electric: 'electric',
  Ice: 'ice',
  Poison: 'poison',
  Grass: 'grass',
  Psychic: 'psychic',
}

const PAIRS: Record<string, MarkKind> = {
  'Fire|Ice': 'mist',
  'Ice|Fire': 'mist',
  'Water|Electric': 'electric',
  'Electric|Water': 'electric',
}

/**
 * Haritadaki vahşi savaşta oyuncunun doğrudan hasar verdiği hamlelerin elementleri.
 * Art arda aynı element tek sayılır. Son iki element için tanımlı birleşim varsa o,
 * yoksa son element kullanılır. Uygun karşılık yoksa iz oluşmaz.
 */
export function markFromElements(elements: PokemonType[]): MarkKind | null {
  const deduped = elements.filter((type, index) => index === 0 || elements[index - 1] !== type)
  if (!deduped.length) return null
  const last = deduped[deduped.length - 1]
  const prev = deduped[deduped.length - 2]
  if (prev) {
    const pair = PAIRS[`${prev}|${last}`]
    if (pair) return pair
  }
  return SINGLE[last] ?? null
}

export interface AddMarkInput {
  regionId: string
  x: number
  y: number
  kind: MarkKind
  now: number
  sourceUid: string
}

/**
 * Aynı merkeze gelen yeni iz öncekini değiştirir. Üçüncü iz en eskiyi kapatır.
 */
export function addMark(marks: WorldMark[], input: AddMarkInput): WorldMark[] {
  const sameCenter = marks.filter((m) => !(m.regionId === input.regionId && m.x === input.x && m.y === input.y))
  const next: WorldMark[] = [
    ...sameCenter,
    {
      id: `mark:${input.regionId}:${input.x},${input.y}:${Math.round(input.now)}`,
      regionId: input.regionId,
      x: input.x,
      y: input.y,
      kind: input.kind,
      createdAt: input.now,
      expiresAt: input.now + MARK_TTL_MS,
      sourceUid: input.sourceUid,
    },
  ]
  const regionMarks = next
    .filter((m) => m.regionId === input.regionId)
    .sort((a, b) => a.createdAt - b.createdAt)
  const overflow = regionMarks.length - MARK_LIMIT
  if (overflow <= 0) return next
  const drop = new Set(regionMarks.slice(0, overflow).map((m) => m.id))
  return next.filter((m) => !drop.has(m.id))
}

export function activeMarks(marks: WorldMark[], now: number, regionId?: string): WorldMark[] {
  return marks.filter((m) => now < m.expiresAt && (!regionId || m.regionId === regionId))
}

export function markAt(marks: WorldMark[], now: number, regionId: string, x: number, y: number): WorldMark | null {
  const hits = activeMarks(marks, now, regionId).filter((m) => m.x === x && m.y === y)
  if (!hits.length) return null
  return hits.sort((a, b) => b.createdAt - a.createdAt)[0]
}

export function markRemainingMs(mark: WorldMark, now: number): number {
  return Math.max(0, mark.expiresAt - now)
}

export function markClosing(mark: WorldMark, now: number): boolean {
  return markRemainingMs(mark, now) <= MARK_WARN_MS
}

export const MARK_LABEL: Record<MarkKind, string> = {
  fire: 'Közlenen çim · ateş türleri',
  water: 'Sığ yansıma · su türleri',
  electric: 'Kesik akım · elektrik türleri',
  ice: 'Kırağı · buz türleri',
  poison: 'Spor kümesi · zehir türleri',
  grass: 'Filizlenme · böcek türleri',
  psychic: 'Havalanan çakıl · psişik türler',
  mist: 'Alçak sis · hayalet ve buz türleri',
}

/** İz türüne göre av artışı uygulanacak PokemonType kümesi. */
export const MARK_TYPES: Record<MarkKind, PokemonType[]> = {
  fire: ['Fire'],
  water: ['Water'],
  electric: ['Electric'],
  ice: ['Ice'],
  poison: ['Poison'],
  grass: ['Bug'],
  psychic: ['Psychic'],
  mist: ['Ghost', 'Ice'],
}

export interface IceBridge {
  regionId: string
  tiles: { x: number; y: number }[]
  from: { x: number; y: number }
  to: { x: number; y: number }
}

function reachable(region: WorldRegion, from: { x: number; y: number }): Set<string> {
  const seen = new Set<string>([`${from.x},${from.y}`])
  const queue = [from]
  while (queue.length) {
    const cur = queue.shift()!
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) {
      const nx = cur.x + dx
      const ny = cur.y + dy
      const k = `${nx},${ny}`
      if (seen.has(k)) continue
      const tile = region.tiles[ny]?.[nx]
      if (!tile || !isWalkableTile(tile)) continue
      if (region.npcs.some((n) => n.x === nx && n.y === ny)) continue
      seen.add(k)
      queue.push({ x: nx, y: ny })
    }
  }
  return seen
}

/**
 * Yalnız iki ucu kalıcı olarak erişilebilir, en fazla iki su karesi uzunluğundaki
 * yatay kıyı geçişleri dondurulur. Uçurum/lav/boşluk asla dondurulmaz.
 */
export function iceBridges(region: WorldRegion): IceBridge[] {
  const reach = reachable(region, region.spawn)
  const bridges: IceBridge[] = []
  for (let y = 0; y < region.height; y++) {
    let x = 0
    while (x < region.width) {
      if (region.tiles[y]?.[x] !== 'water') {
        x++
        continue
      }
      const start = x
      while (x < region.width && region.tiles[y]?.[x] === 'water') x++
      const len = x - start
      if (len > 2) continue
      const left = { x: start - 1, y }
      const right = { x: start + len, y }
      if (left.x < 0 || right.x >= region.width) continue
      if (!isWalkableTile(region.tiles[y]?.[left.x]) || !isWalkableTile(region.tiles[y]?.[right.x])) continue
      if (!reach.has(`${left.x},${left.y}`) || !reach.has(`${right.x},${right.y}`)) continue
      // Karşı kıyıda duran eğitmen veya lider geçişi kapatır.
      if (region.npcs.some((n) => n.x === right.x && n.y === right.y)) continue
      if (region.npcs.some((n) => n.x === left.x && n.y === left.y)) continue
      bridges.push({
        regionId: region.id,
        tiles: Array.from({ length: len }, (_, i) => ({ x: start + i, y })),
        from: left,
        to: right,
      })
    }
  }
  return bridges
}

/** Buz izi etkinse geçilebilir kare kümesi; değilse boş. */
export function iceCrossing(region: WorldRegion, marks: WorldMark[], now: number): Set<string> {
  const hasIce = activeMarks(marks, now, region.id).some((m) => m.kind === 'ice' || m.kind === 'mist')
  if (!hasIce) return new Set()
  const out = new Set<string>()
  for (const bridge of iceBridges(region)) {
    for (const tile of bridge.tiles) out.add(`${tile.x},${tile.y}`)
  }
  return out
}

export const MARK_ENCOUNTER_MULTIPLIER = 1.5

/** Buz köprüsü etkinse su karesi geçilebilir sayılır; diğer kurallar değişmez. */
export function stepAllowed(tile: MapTileType | undefined, onIce: boolean): boolean {
  if (isWalkableTile(tile)) return true
  return onIce && tile === 'water'
}

/** Üzerinde durulan karede taze dünya izi varsa karşılaşma oranı yükselir. */
export function encounterMultiplier(
  marks: WorldMark[],
  now: number,
  regionId: string,
  x: number,
  y: number,
): number {
  return markAt(marks, now, regionId, x, y) ? MARK_ENCOUNTER_MULTIPLIER : 1
}
