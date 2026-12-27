import { FIELD_NOTES } from '../../data/fieldNotes'
import { fishingSpotFor } from '../../data/fieldExtras'
import { tileCode } from '../../data/worldMaps'
import type { WorldRegion } from '../../types/rpg'

// The terrain canvas and collision geometry use the same rock and forest boundaries.
export function terrainCode(region: WorldRegion, x: number, y: number) {
  const sign = FIELD_NOTES[region.id]
  if (sign?.x === x && sign.y === y) return '!'
  const code = tileCode(region, x, y) ?? ' '
  if (code === 'X' || code === '#') return region.order < 3 ? '#' : 'R'
  return code
}

export function treeAt(region: WorldRegion, x: number, y: number) {
  const seed = 113 * x + 73 * y + region.order * 37
  const a = Math.sin(seed * 3.17)
  const b = Math.cos(seed * 7.53)
  const neighbours = [region.tiles[y][x - 1], region.tiles[y][x + 1], region.tiles[y - 1]?.[x], region.tiles[y + 1]?.[x]]
  const besideLandmark = neighbours.some(t => ['portal', 'shrine', 'heal', 'shop'].includes(t))
  const border = y === region.height - 1
  const coast = region.id === 'azure-coast'
  const dock = dockAt(region)
  const acrossPier = dock && x === dock.x + dock.side * 2 && Math.abs(y - dock.y) <= 1
  // Yatay ve dikey komşuların siluetleri farklı kalır.
  const kind = (2*x + 3*y + region.order + 5 + Number(a > 0)) % 5
  const species = (coast ? 5 : 0) + kind
  const scale = [1, 1.14, .92, .91, 1.09, 1.06, .92, 1, .98, .87][species]
  const raised = tileCode(region, x, y) === 'R'
  return {
    x: x + .5 + a * .12,
    y: y + (border ? 1.34 : raised ? .87 : .96) + b * .1,
    width: ((besideLandmark || acrossPier ? 1.25 : border || raised ? 1.54 : 1.77) + b * .16) * scale,
    kind: 'tree' as const, species, flip: acrossPier ? dock.side === -1 : b > 0,
    depth: 30 + y * 2, tint: a,
  }
}

// Güverte, çarpışma ve olta aynı kıyı yönünü kullanır. Kayıt noktası kıyıda kalır.
export function dockAt(region: WorldRegion) {
  const spot = fishingSpotFor(region.id)
  if (!spot) return
  const { x, y } = spot
  const side = region.tiles[y]?.[x - 1] === 'water' ? -1 : region.tiles[y]?.[x + 1] === 'water' ? 1 : 0
  if (!side) return
  return { x, y, side, landing: { x: x + .72 * side, y }, reach: .91, halfWidth: .19 }
}

// lodges.webp hücrelerinde duvar, lamba ve baca konumları. Kapılar tüm çizimlerde %72,2'de.
const lodges = [
  { walls: [.147, .921], lights: [[.35, .694], [.639, .415], [.536, .719]], chimney: [.288, .109] },
  { walls: [.143, .921], lights: [[.641, .403], [.907, .695]], chimney: [.286, .108] },
  { walls: [.163, .938], lights: [[.336, .655], [.537, .716]], chimney: [.298, .096] },
  { walls: [.074, .916], lights: [[.587, .394]], chimney: [.242, .099] },
  { walls: [.113, .921], lights: [[.884, .646]] },
  { walls: [.106, .921], lights: [[.374, .63], [.57, .614]] },
  { walls: [.117, .921], lights: [[.374, .703]], chimney: [.337, .106] },
  { walls: [.082, .921], lights: [[.301, .677], [.913, .647]], chimney: [.22, .111] },
  { walls: [.101, .921], lights: [[.383, .711], [.547, .377]] },
  { walls: [.074, .911], lights: [[.503, .402]] },
  { walls: [.203, .921], lights: [[.575, .486]] },
  { walls: [.126, .921], lights: [[.896, .687]] },
] as const

export function cottageAt(region: WorldRegion, x: number, y: number, shop: boolean) {
  const sprite = (region.order - 1) * 2 + Number(shop)
  const lodge = lodges[sprite]
  return {
    x: x - .02, y: y + .61, size: 2.34, sprite,
    walls: lodge.walls, lights: lodge.lights, chimney: 'chimney' in lodge ? lodge.chimney : undefined,
  }
}

export const gateLight = ['#a581ff', '#39e6f6', '#9c8bff', '#ff7744', '#ce84ff', '#ffd57a']

// Doğu sütunu kaya veya boşluğa taşmasın. Harita ve etkileşim karesi sabit kalır.
export function gateAt(region: WorldRegion, x: number, y: number) {
  const edge = terrainCode(region, x + 1, y)
  const inset = edge === 'R' || edge === '~'
  return { offset: inset ? -.26 : 0, size: inset ? 1.64 : 1.84 }
}
