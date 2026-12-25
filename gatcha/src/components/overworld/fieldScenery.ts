import { FIELD_NOTES } from '../../data/fieldNotes'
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
  return {
    x: x + .5 + a * .12,
    y: y + (border ? 1.39 : .99) + b * .09,
    width: (besideLandmark ? 1.23 : border ? 1.52 : 1.76) + b * .18,
    sprite: region.id === 'azure-coast' ? 15 : 11,
    depth: 30 + y * 2, tint: a,
  }
}

export function cottageAt(region: WorldRegion, x: number, y: number, shop: boolean) {
  const sprite = region.order <= 4 ? (region.order - 1) * 2 : 6
  return { x: x - .02, y: y + .61, size: 2.34, sprite: sprite + Number(shop) }
}
