import { isWalkableTile } from '../../data/worldMaps'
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

/**
 * 4-directional BFS shortest path from `from` to `to`.
 * Returns steps excluding `from` and including `to`, or [] if unreachable.
 */
export function findPath(
  tiles: MapTileType[][],
  from: GridPoint,
  to: GridPoint,
  blocked: Set<string>,
): GridPoint[] {
  const height = tiles.length
  const width = tiles[0]?.length ?? 0
  if (to.x < 0 || to.y < 0 || to.x >= width || to.y >= height) return []
  if (from.x === to.x && from.y === to.y) return []
  const targetTile = tiles[to.y]?.[to.x]
  if (!targetTile || !isWalkableTile(targetTile)) return []
  if (blocked.has(`${to.x},${to.y}`)) return []

  const startKey = `${from.x},${from.y}`
  const targetKey = `${to.x},${to.y}`
  const visited = new Set<string>([startKey])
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

    for (const dir of DIRS) {
      const nx = curr.x + dir.x
      const ny = curr.y + dir.y
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
      const nKey = `${nx},${ny}`
      if (visited.has(nKey)) continue
      const tile = tiles[ny]?.[nx]
      if (!tile || !isWalkableTile(tile)) continue
      if (blocked.has(nKey)) continue
      visited.add(nKey)
      parent.set(nKey, currKey)
      queue.push({ x: nx, y: ny })
    }
  }

  return []
}
