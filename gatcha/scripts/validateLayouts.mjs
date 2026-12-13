import fs from 'node:fs'
import path from 'node:path'

const LAYOUTS_PATH = path.resolve(process.cwd(), 'src/data/mapLayouts.json')
const VALID_CHARS = new Set(['#', 'R', '~', 'h', 'H', 'm', 'M', ',', '.', '=', '^', 'g', 'w', 'c', 's', 'P'])
const WALL_CHARS = new Set(['#', 'R', '~', 'h', 'm', 'w'])
const PLAIN_WALKABLE = new Set([',', '.', '=', '^', 'g', 'c'])
const REQUIRED_SPECIAL = new Set(['H', 'M', 'P', 's'])

const raw = fs.readFileSync(LAYOUTS_PATH, 'utf8')
const layouts = JSON.parse(raw)

let hasError = false

for (const [regionId, data] of Object.entries(layouts)) {
  const errs = []
  const { spawn, npcs, rows } = data

  if (!Array.isArray(rows) || rows.length !== 15) {
    errs.push(`Expected 15 rows, got ${Array.isArray(rows) ? rows.length : typeof rows}`)
  } else {
    rows.forEach((row, y) => {
      if (typeof row !== 'string' || row.length !== 12) {
        errs.push(`Row ${y} length is ${row?.length}, expected 12`)
      } else {
        for (let x = 0; x < 12; x++) {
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
      for (const [dx, dy] of dirs) {
        const nx = cx + dx
        const ny = cy + dy
        if (nx < 0 || ny < 0 || nx >= 12 || ny >= 15) continue
        const key = `${nx},${ny}`
        if (visited.has(key)) continue
        const ch = at(nx, ny)
        if (WALL_CHARS.has(ch)) continue
        if (npcSet.has(key)) continue
        visited.add(key)
        queue.push([nx, ny])
      }
    }

    for (let y = 0; y < 15; y++) {
      for (let x = 0; x < 12; x++) {
        const ch = at(x, y)
        if (REQUIRED_SPECIAL.has(ch) && !visited.has(`${x},${y}`)) {
          errs.push(`Unreachable special tile '${ch}' at (${x},${y})`)
        }
      }
    }

    for (const [npcId, [nx, ny]] of Object.entries(npcs || {})) {
      const adjReachable = dirs.some(([dx, dy]) => visited.has(`${nx + dx},${ny + dy}`))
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
