import fs from 'node:fs'
import path from 'node:path'

const LAYOUTS_PATH = path.resolve(process.cwd(), 'src/data/mapLayouts.json')
const VALID_CHARS = new Set(['#', 'R', 'X', '~', 'h', 'H', 'm', 'M', ',', '.', '=', '^', 'g', 'w', 'c', 's', 'P'])
const WALL_CHARS = new Set(['#', 'R', 'X', '~', 'h', 'm', 'w'])
const PLAIN_WALKABLE = new Set([',', '.', '=', '^', 'g', 'c'])
const STOPS_WALK = new Set(['M', 'P', 's'])

const raw = fs.readFileSync(LAYOUTS_PATH, 'utf8')
const layouts = JSON.parse(raw)

let hasError = false

for (const [regionId, data] of Object.entries(layouts)) {
  const errs = []
  const { spawn, npcs, rows } = data
  const height = Array.isArray(rows) ? rows.length : 0
  const width = height > 0 && typeof rows[0] === 'string' ? rows[0].length : 0

  if (!Array.isArray(rows) || height < 15 || width < 12) {
    errs.push(`Expected at least 12x15 grid, got ${width}x${height}`)
  } else {
    rows.forEach((row, y) => {
      if (typeof row !== 'string' || row.length !== width) {
        errs.push(`Row ${y} length is ${row?.length}, expected ${width}`)
      } else {
        for (let x = 0; x < width; x++) {
          if (!VALID_CHARS.has(row[x])) {
            errs.push(`Invalid char '${row[x]}' at (${x},${y})`)
          }
        }
      }
    })
  }

  if (errs.length === 0) {
    const at = (x, y) => rows[y]?.[x]
    const [sx, sy] = spawn || []
    if (sx == null || sy == null || !PLAIN_WALKABLE.has(at(sx, sy))) {
      errs.push(`Spawn (${sx},${sy}) is not on plain walkable tile (${at(sx, sy)})`)
    }

    const npcSet = new Set()
    for (const [npcId, pos] of Object.entries(npcs || {})) {
      const [nx, ny] = pos
      const ch = at(nx, ny)
      if (!PLAIN_WALKABLE.has(ch)) {
        errs.push(`NPC ${npcId} at (${nx},${ny}) is on invalid tile '${ch}'`)
      }
      if (nx === sx && ny === sy) {
        errs.push(`NPC ${npcId} overlaps spawn (${sx},${sy})`)
      }
      const key = `${nx},${ny}`
      if (npcSet.has(key)) errs.push(`NPC ${npcId} overlaps another NPC at ${key}`)
      npcSet.add(key)
    }

    // BFS from spawn; walls and NPC tiles are blocked
    const visited = new Set()
    const queue = []
    if (PLAIN_WALKABLE.has(at(sx, sy))) {
      visited.add(`${sx},${sy}`)
      queue.push([sx, sy])
    }

    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]

    while (queue.length > 0) {
      const [cx, cy] = queue.shift()
      if (STOPS_WALK.has(at(cx, cy))) continue
      for (const [dx, dy] of dirs) {
        const nx = cx + dx
        const ny = cy + dy
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue
        const key = `${nx},${ny}`
        if (visited.has(key)) continue
        const ch = at(nx, ny)
        if (WALL_CHARS.has(ch)) continue
        if (npcSet.has(key)) continue
        visited.add(key)
        queue.push([nx, ny])
      }
    }

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const ch = at(x, y)
        const key = `${x},${y}`
        if (!WALL_CHARS.has(ch) && !npcSet.has(key) && !visited.has(key)) {
          errs.push(`Unreachable tile '${ch}' at (${x},${y})`)
        }
        if (regionId === 'crimson-caldera' && ch === '~') {
          for (const [dx, dy] of dirs) {
            if (at(x + dx, y + dy) === 'w') {
              errs.push(`Lava '~' at (${x},${y}) directly touches water 'w' at (${x + dx},${y + dy})`)
            }
          }
        }
      }
    }

    for (const [npcId, [nx, ny]] of Object.entries(npcs || {})) {
      const adjReachable = dirs.some(([dx, dy]) =>
        !STOPS_WALK.has(at(nx + dx, ny + dy)) && visited.has(`${nx + dx},${ny + dy}`))
      if (!adjReachable) {
        errs.push(`NPC ${npcId} at (${nx},${ny}) has no reachable adjacent tile`)
      }
    }
  }

  if (errs.length > 0) {
    hasError = true
    console.error(`ERR ${regionId}:`)
    errs.forEach((e) => console.error(`  - ${e}`))
  } else {
    console.log(`OK ${regionId}`)
  }
}

process.exit(hasError ? 1 : 0)
