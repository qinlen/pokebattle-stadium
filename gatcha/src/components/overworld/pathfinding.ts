import { stepAllowed } from '../../utils/worldMarks'
import { MapTileType } from '../../types/rpg'

export interface GridPoint {
  x: number
  y: number
}

const DIRS: GridPoint[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
]

export const interruptsWalk = (tile: MapTileType) =>
  tile === 'shop' || tile === 'portal' || tile === 'shrine'

export function encounterSteps(tiles: MapTileType[][], path: GridPoint[]) {
  return path.filter(p => ['water', 'grass', 'crystal'].includes(tiles[p.y][p.x])).length
}

/**
 * 4-directional BFS shortest path from `from` to `to`.
 * Returns steps excluding `from` and including `to`, or [] if unreachable.
 */
export function findPath(
  tiles: MapTileType[][],
  from: GridPoint,
  to: GridPoint,
  blocked: Set<string>,
  ice?: ReadonlySet<string>,
): GridPoint[] {
  const height = tiles.length
  const width = tiles[0]?.length ?? 0
  if (to.x < 0 || to.y < 0 || to.x >= width || to.y >= height) return []
  if (from.x === to.x && from.y === to.y) return []
  const targetTile = tiles[to.y]?.[to.x]
  if (!stepAllowed(targetTile, !!ice?.has(`${to.x},${to.y}`))) return []
  if (blocked.has(`${to.x},${to.y}`)) return []

  const startKey = `${from.x},${from.y}`
  const targetKey = `${to.x},${to.y}`
  // BFS processes an entire depth before the next. An equally short, safer
  // approach can therefore update the parent before that tile is expanded.
  const visited = new Map([[startKey, { depth: 0, risk: 0 }]])
  const parent = new Map<string, string>()
  const queue: GridPoint[] = [from]

  while (queue.length > 0) {
    const curr = queue.shift()!
    const currKey = `${curr.x},${curr.y}`
    if (currKey === targetKey) {
      const path: GridPoint[] = []
      let stepKey: string | undefined = targetKey
      while (stepKey && stepKey !== startKey) {
        const [sx, sy] = stepKey.split(',').map(Number)
        path.push({ x: sx, y: sy })
        stepKey = parent.get(stepKey)
      }
      path.reverse()
      return path
    }

    const { depth, risk } = visited.get(currKey)!
    for (const dir of DIRS) {
      const nx = curr.x + dir.x
      const ny = curr.y + dir.y
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
      const nKey = `${nx},${ny}`
      const previous = visited.get(nKey)
      if (previous && previous.depth <= depth) continue
      const tile = tiles[ny]?.[nx]
      if (!stepAllowed(tile, !!ice?.has(nKey))) continue
      if (blocked.has(nKey)) continue
      // Do not trigger a shop, shrine or region transfer en route to another destination.
      if (nKey !== targetKey && interruptsWalk(tile)) continue
      const nextRisk = risk + Number(tile === 'grass' || tile === 'crystal' || tile === 'water')
      if (previous && previous.risk <= nextRisk) continue
      visited.set(nKey, { depth: depth + 1, risk: nextRisk })
      parent.set(nKey, currKey)
      if (!previous) queue.push({ x: nx, y: ny })
    }
  }

  return []
}
