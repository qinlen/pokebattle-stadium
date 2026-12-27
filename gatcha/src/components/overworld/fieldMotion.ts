import type { WorldRegion } from '../../types/rpg'
import { FIELD_NOTES } from '../../data/fieldNotes'
import { cottageAt, dockAt, terrainCode, treeAt } from './fieldScenery'
import type { GridPoint } from './pathfinding'

// One world unit is one tile. Integer coordinates are tile centres.
const RADIUS = .18
const EDGE = .5 + RADIUS
const EPSILON = 1e-7

export function tileAt(p: GridPoint): GridPoint {
  return { x: Math.round(p.x), y: Math.round(p.y) }
}

interface Footprint {
  cell: GridPoint
  left: number
  right: number
  top: number
  bottom: number
  water?: string
}

const shapes = new WeakMap<WorldRegion, Footprint[]>()

export function footprints(region: WorldRegion) {
  const cached = shapes.get(region)
  if (cached) return cached
  const boxes: Footprint[] = []
  const dock = dockAt(region)
  region.tiles.forEach((row, y) => row.forEach((tile, x) => {
    const cell = { x, y }
    const code = terrainCode(region, x, y)
    const add = (left: number, top: number, right: number, bottom: number, water?: string) =>
      boxes.push({ cell, left, top, right, bottom, water })
    if (tile === 'water') {
      const water = `${x},${y}`
      if (dock && y === dock.y && x === dock.x + dock.side) {
        const end = dock.x + dock.side * dock.reach
        add(x - EDGE, y - EDGE, x + EDGE, y - dock.halfWidth, water)
        add(x - EDGE, y + dock.halfWidth, x + EDGE, y + EDGE, water)
        add(dock.side > 0 ? end : x - EDGE, y - EDGE, dock.side < 0 ? end : x + EDGE, y + EDGE, water)
      } else add(x - EDGE, y - EDGE, x + EDGE, y + EDGE, water)
    } else if (code === '~') {
      // Lava, magma, chasms, and sky voids are permanently impassable (even with ice).
      add(x - EDGE, y - EDGE, x + EDGE, y + EDGE)
    } else if (code === '!') {
      add(x - .28, y - .12, x + .28, y + .38)
    } else if (code === '#') {
      const tree = treeAt(region, x, y)
      const palm = tree.species === 5 || tree.species === 8
      const cx = tree.x - .5
      const cy = tree.y - .62 - tree.width * .095
      const rx = RADIUS + tree.width * (palm ? .075 : .115)
      const ry = .12 + tree.width * .075
      // Join neighbouring trunks in a continuous hedge. Leave canopy overhang walkable.
      const joins = (dx: number, dy: number) => terrainCode(region, x + dx, y + dy) === '#'
      add(joins(-1, 0) ? x - .52 : cx - rx, joins(0, -1) ? y - .52 : cy - ry,
          joins(1, 0) ? x + .52 : cx + rx, joins(0, 1) ? y + .52 : cy + ry)
    } else if (code === 'R') {
      // The cliff lip is also the base beneath the logs, rocks and ruined columns.
      const exposed = (dx: number, dy: number) => terrainCode(region, x + dx, y + dy) !== 'R'
      const left = x - (exposed(-1, 0) ? .61 : EDGE)
      const right = x + (exposed(1, 0) ? .61 : EDGE)
      const top = y - (exposed(0, -1) ? .65 : EDGE)
      const bottom = y + (exposed(0, 1) ? .47 : EDGE)
      add(left + .12, top, right - .12, bottom)
      add(left, top + .12, right, bottom - .12)
    } else if (tile === 'heal' || tile === 'shop') {
      const house = cottageAt(region, x, y, tile === 'shop')
      const [west, east] = house.walls
      const left = house.x - .5 - house.size / 2
      const front = house.y - .62 - house.size * .08 + .12
      add(left + west * house.size - RADIUS, front - house.size * .57,
          left + east * house.size + RADIUS, front)
    } else if (tile === 'wall' && code !== 'h' && code !== 'm') {
      // Defensive catch-all so no future wall tile code can ever be walked across.
      add(x - EDGE, y - EDGE, x + EDGE, y + EDGE)
    }
  }))
  for (const { x, y } of region.npcs) {
    boxes.push({ cell: { x, y }, left: x - .54, right: x + .54, top: y - .51, bottom: y + .51 })
  }
  shapes.set(region, boxes)
  return boxes
}

export function movementCell(region: WorldRegion, point: GridPoint, previous: GridPoint) {
  const cell = tileAt(point)
  // A walkable margin under an overhang must never become a saved wall position.
  const tile = region.tiles[cell.y]?.[cell.x]
  if (tile === 'wall') return previous
  if (tile === 'water') {
    const dock = dockAt(region)
    if (dock && cell.x === dock.x + dock.side && previous.x === dock.x && previous.y === dock.y &&
        Math.abs(point.x - dock.x) <= dock.reach + EPSILON && Math.abs(point.y - dock.y) <= dock.halfWidth + EPSILON) return previous
  }
  // Crossing the side of a cottage must not activate its front door.
  if ((tile === 'heal' || tile === 'shop') && point.y < cell.y - .1) return previous
  return cell
}

export function slide(region: WorldRegion, from: GridPoint, delta: GridPoint, ice?: ReadonlySet<string>) {
  const point = { ...from }
  let hit: GridPoint | undefined
  const boxes = footprints(region)
  for (const axis of ['x', 'y'] as const) {
    const amount = delta[axis]
    if (!amount) continue
    const horizontal = axis === 'x'
    const cross = horizontal ? point.y : point.x
    const size = horizontal ? region.width : region.height
    const limitAtEdge = Math.max(0, Math.min(size - 1, point[axis] + amount))
    let end = limitAtEdge
    for (const box of boxes) {
      if (cross <= (horizontal ? box.top : box.left) + EPSILON ||
          cross >= (horizontal ? box.bottom : box.right) - EPSILON) continue
      const limit = amount > 0 ? horizontal ? box.left : box.top : horizontal ? box.right : box.bottom
      if (amount > 0 ? limit < from[axis] - EPSILON || limit >= end
        : limit > from[axis] + EPSILON || limit <= end) continue
      if (box.water && ice?.has(box.water)) continue
      end = limit
      hit = box.cell
    }
    if (end === limitAtEdge && end !== point[axis] + amount) hit = tileAt({ ...point, [axis]: end })
    point[axis] = end
  }
  return { point, hit }
}

function intersects(a: GridPoint, b: GridPoint, box: Footprint) {
  let start = 0, end = 1
  for (const axis of ['x', 'y'] as const) {
    const d = b[axis] - a[axis]
    const min = (axis === 'x' ? box.left : box.top) + EPSILON
    const max = (axis === 'x' ? box.right : box.bottom) - EPSILON
    if (!d) {
      if (a[axis] < min || a[axis] > max) return false
    } else {
      const t1 = (min - a[axis]) / d, t2 = (max - a[axis]) / d
      start = Math.max(start, Math.min(t1, t2))
      end = Math.min(end, Math.max(t1, t2))
      if (start > end) return false
    }
  }
  return true
}

// The route and manual movement use the same physical edges.
function clearLine(region: WorldRegion, a: GridPoint, b: GridPoint, route: Set<string>, ice?: ReadonlySet<string>) {
  for (const box of footprints(region)) {
    if (box.water && ice?.has(box.water)) continue
    if (intersects(a, b, box)) return false
  }
  for (let y = Math.floor(Math.min(a.y, b.y)); y <= Math.ceil(Math.max(a.y, b.y)); y++) {
    for (let x = Math.floor(Math.min(a.x, b.x)); x <= Math.ceil(Math.max(a.x, b.x)); x++) {
      const tile = region.tiles[y]?.[x]
      if (tile === 'wall' || tile === 'ground' || tile === 'path' || route.has(`${x},${y}`)) continue
      if (intersects(a, b, { cell: { x, y }, left: x - .5, top: y - .5, right: x + .5, bottom: y + .5 })) return false
    }
  }
  return true
}

// Clicks under a canopy may fall on a wall tile. Approach from unobstructed ground.
export function marginApproach(region: WorldRegion, aim: GridPoint, start: GridPoint, ice?: ReadonlySet<string>) {
  const cell = tileAt(aim)
  const allowed = new Set<string>()
  const sides: GridPoint[] = []
  for (let y = cell.y - 1; y <= cell.y + 1; y++) {
    for (let x = cell.x - 1; x <= cell.x + 1; x++) {
      const tile = region.tiles[y]?.[x]
      if (tile !== 'ground' && tile !== 'path' && tile !== 'grass' && tile !== 'stairs' && tile !== 'crystal') continue
      if (region.npcs.some(n => n.x === x && n.y === y)) continue
      allowed.clear()
      allowed.add(`${x},${y}`)
      if (clearLine(region, { x, y }, aim, allowed, ice)) sides.push({ x, y })
    }
  }
  const cost = (p: GridPoint) => Math.hypot(p.x - aim.x, p.y - aim.y) + Math.hypot(p.x - start.x, p.y - start.y)
  return sides.sort((a, b) => cost(a) - cost(b))[0]
}

export function steeringPath(region: WorldRegion, from: GridPoint, path: GridPoint[], aim?: GridPoint, ice?: ReadonlySet<string>, start = tileAt(from)) {
  const cells = [start, ...path]
  const allowed = new Set(cells.map(p => `${p.x},${p.y}`))
  const last = cells[cells.length - 1]
  if (aim) {
    const offset = { x: aim.x - last.x, y: aim.y - last.y }
    cells.push(clearLine(region, last, aim, allowed, ice) ? aim : slide(region, last, offset, ice).point)
  }
  // Tighten detours around the post, keeping each segment clear of other obstacles.
  const note = FIELD_NOTES[region.id]
  if (note) {
    const post = footprints(region).find(b => b.cell.x === note.x && b.cell.y === note.y)!
    for (let i = 1; i < cells.length - 1; i++) {
      const dx = cells[i].x - note.x, dy = cells[i].y - note.y
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== 1) continue
      const corner = {
        x: dx ? dx < 0 ? post.left - .07 : post.right + .07 : note.x,
        y: dy ? dy < 0 ? post.top - .07 : post.bottom + .07 : note.y + .13,
      }
      const a = i === 1 ? from : cells[i - 1], b = cells[i + 1]
      const length = (p: GridPoint) => Math.hypot(p.x - a.x, p.y - a.y) + Math.hypot(p.x - b.x, p.y - b.y)
      if (length(corner) < length(cells[i]) && clearLine(region, a, corner, allowed, ice)
          && clearLine(region, corner, b, allowed, ice)) cells[i] = corner
    }
  }
  const points: GridPoint[] = []
  let cursor = from
  for (let i = 0; i < cells.length; i++) {
    let j = cells.length - 1
    while (j > i && !clearLine(region, cursor, cells[j], allowed, ice)) j--
    const next = cells[j]
    if (Math.hypot(next.x - cursor.x, next.y - cursor.y) > EPSILON) points.push(next)
    cursor = next
    i = j
  }
  // Pull bends towards the direct route without clipping trunks, walls or cliff corners.
  for (let i = 0; i + 1 < points.length; i++) {
    const a = i ? points[i - 1] : from, b = points[i + 1], p = points[i]
    const dx = (a.x + b.x) / 2 - p.x, dy = (a.y + b.y) / 2 - p.y
    if (Math.hypot(dx, dy) < .2) continue
    for (const weight of [.75, .5, .25, .125]) {
      const bend = { x: p.x + dx * weight, y: p.y + dy * weight }
      if (clearLine(region, a, bend, allowed, ice) && clearLine(region, bend, b, allowed, ice)) {
        points[i] = bend
        break
      }
    }
  }
  return points
}
