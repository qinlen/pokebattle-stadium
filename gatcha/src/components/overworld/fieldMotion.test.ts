import { describe, expect, it } from 'vitest'
import { WORLD_REGIONS } from '../../data/worldMaps'
import { footprints, marginApproach, movementCell, slide, steeringPath, tileAt } from './fieldMotion'
import { dockAt, terrainCode, treeAt } from './fieldScenery'
import { routeTo } from './interactions'

describe('Serbest harita hareketi', () => {
  const meadow = WORLD_REGIONS[0]
  it('çapraz hareketi ve aynı karodaki kesirli tıklamayı korur', () => {
    const start = { x: 3, y: 5 }
    const aim = { x: 3.25, y: 4.75 }
    const { point } = slide(meadow, start, { x: .25, y: -.25 })
    expect(point).toEqual(aim)
    expect(tileAt(point)).toEqual(start)
    expect(steeringPath(meadow, start, [], aim)).toEqual([aim])
    const end = { x: 4, y: 4 }
    expect(steeringPath(meadow, start, routeTo(meadow, start, end)!)).toEqual([end])
  })

  it('engele çapraz yaklaşınca kayar ve köşeden duvarı geçemez', () => {
    let point = { x: 4, y: 4 }
    for (let i = 0; i < 10; i++) point = slide(meadow, point, { x: .05, y: .03 }).point
    expect(point.x).toBeCloseTo(4.39)
    expect(point.y).toBeCloseTo(4.3)
    const corner = slide(meadow, { x: 4.39, y: 4.5 }, { x: .2, y: -.2 })
    expect(corner.point.y).toBeCloseTo(4.47)
    expect(slide(meadow, { x: 4.39, y: 4.5 }, { x: 1, y: 0 }).hit).toBeUndefined()
  })

  it.each(WORLD_REGIONS)('$name gövdeleri, kayaları ve bina duvarları zemine oturur', region => {
    const boxes = footprints(region)
    const inside = (x: number, y: number) => boxes.some(b => x > b.left && x < b.right && y > b.top && y < b.bottom)
    region.tiles.forEach((row, y) => row.forEach((tile, x) => {
      const code = terrainCode(region, x, y)
      if (code === '#') {
        const tree = treeAt(region, x, y)
        expect(inside(tree.x - .5, tree.y - .62 - tree.width * .15)).toBe(true)
      } else if (code === 'R') {
        expect(inside(x, y)).toBe(true)
        if (terrainCode(region, x, y + 1) !== 'R' && region.tiles[y+1]?.[x] === 'path') {
          const face = slide(region, { x, y: y + 1 }, { x: 0, y: -1 })
          expect(face.point.y).toBeCloseTo(y + .47)
        }
      } else if (tile === 'heal' || tile === 'shop') {
        expect(inside(x, y)).toBe(false)
        expect(inside(x - 1, y - .3)).toBe(true)
        expect(slide(region, { x, y }, { x: 0, y: -1 }).point.y).toBeCloseTo(y - .0772)
        expect(slide(region, { x: x + 1, y }, { x: -1, y: 0 }).point).toEqual({ x, y })
      }
    }))
  })

  it('ağacın yapraklarının altında yürünür ve kayıt son açık karede kalır', () => {
    const start = { x: 10, y: 5 }
    const tree = treeAt(meadow, 11, 5)
    const side = slide(meadow, start, { x: 1, y: 0 })
    expect(side.point.x).toBeCloseTo(tree.x - .5 - .18 - tree.width * .115)
    const aim = { x: 10.55, y: 5 }
    expect(marginApproach(meadow, aim, start)).toEqual(start)
    expect(movementCell(meadow, aim, start)).toEqual(start)
    expect(steeringPath(meadow, start, [], aim)).toEqual([aim])
    expect(marginApproach(meadow, { x: 11, y: 5 }, start)).toBeUndefined()
  })

  it('tabelanın sadece direği yolu kapatır ve direğin karesi kayda geçmez', () => {
    const { point, hit } = slide(meadow, meadow.spawn, { x: 1, y: 0 })
    expect(hit).toEqual({ x: 4, y: 3 })
    expect(point.x).toBeCloseTo(3.72)
    expect(movementCell(meadow, point, meadow.spawn)).toEqual(meadow.spawn)
    expect(slide(meadow, point, { x: 0, y: .9 }).point.y).toBeCloseTo(3.9)
    const above = { x: 3, y: 2.75 }
    expect(slide(meadow, above, { x: 1.5, y: 0 }).hit).toBeUndefined()
    const end = { x: 5, y: 3 }
    const route = steeringPath(meadow, meadow.spawn, routeTo(meadow, meadow.spawn, end)!)
    expect(route[route.length - 1]).toEqual(end)
    expect(route.every(p => Math.abs(p.y - 3) < .5)).toBe(true)
  })

  it('eğitmen, buz ve su sınırlarını uygular', () => {
    const down = { x: 0, y: 1 }
    expect(slide(meadow, { x: 4, y: 8 }, down).hit).toEqual({ x: 4, y: 9 })
    expect(slide(meadow, { x: 2, y: 8 }, down).hit).toEqual({ x: 2, y: 9 })
    expect(slide(meadow, { x: 2, y: 8 }, down, new Set(['2,9'])).point.y).toBe(9)
  })

  it.each(WORLD_REGIONS)('$name iskelesinde yalnızca tahtalar suya doğru geçiş verir', region => {
    const dock = dockAt(region)!
    const { x, y, side, landing, reach, halfWidth } = dock
    expect(region.tiles[y][x + side]).toBe('water')
    expect(slide(region, dock, { x: 2 * side, y: 0 }).point.x).toBeCloseTo(x + reach * side)
    expect(slide(region, landing, { x: 0, y: -1 }).point.y).toBeCloseTo(y - halfWidth)
    expect(slide(region, landing, { x: 0, y: 1 }).point.y).toBeCloseTo(y + halfWidth)
    const alongBank = { x, y: y + .28 }
    expect(slide(region, alongBank, { x: 2 * side, y: 0 }).point.x).toBeCloseTo(x + .32 * side)
    expect(movementCell(region, landing, { x, y })).toEqual({ x, y })
    expect(slide(region, landing, { x: x - landing.x, y: 0 }).point).toEqual({ x, y })
  })

  it.each(WORLD_REGIONS)('$name lav, magma ve gökyüzü boşluğu karelerini tamamen kapatır', region => {
    const boxes = footprints(region)
    const inside = (x: number, y: number) => boxes.some(b => x > b.left && x < b.right && y > b.top && y < b.bottom)
    const dirs = [
      { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 },
    ]
    const allIce = new Set<string>()
    region.tiles.forEach((row, y) => row.forEach((_, x) => allIce.add(`${x},${y}`)))

    region.tiles.forEach((row, y) => row.forEach((tile, x) => {
      if (terrainCode(region, x, y) !== '~') return
      expect(inside(x, y), `${region.id} (${x},${y})`).toBe(true)
      for (const dir of dirs) {
        const nx = x - dir.x
        const ny = y - dir.y
        const adj = region.tiles[ny]?.[nx]
        if (!adj || adj === 'wall' || adj === 'water') continue
        if (region.npcs.some(n => n.x === nx && n.y === ny)) continue
        const res = slide(region, { x: nx, y: ny }, dir, allIce)
        expect(res.hit, `${region.id} (${nx},${ny}) -> (${x},${y})`).toEqual({ x, y })
        const moved = Math.abs(res.point.x - nx) + Math.abs(res.point.y - ny)
        expect(moved, `${region.id} (${nx},${ny}) -> (${x},${y})`).toBeLessThan(0.5)
      }
      expect(tile).toBe('wall')
    }))
  })

  it('Crimson Magma Caldera köprüsü geçilebilir, yanındaki lav kareleri geçirmez', () => {
    const caldera = WORLD_REGIONS.find(r => r.id === 'crimson-caldera')!
    // (3,6) köprüdür; (2,6) ve (4,6) lavdır.
    expect(caldera.tiles[6][3]).toBe('bridge')
    expect(terrainCode(caldera, 2, 6)).toBe('~')
    expect(terrainCode(caldera, 4, 6)).toBe('~')
    expect(slide(caldera, { x: 3, y: 5 }, { x: 0, y: 2 }).point).toEqual({ x: 3, y: 7 })
    expect(slide(caldera, { x: 3, y: 6 }, { x: -1, y: 0 }).hit).toEqual({ x: 2, y: 6 })
    expect(slide(caldera, { x: 3, y: 6 }, { x: 1, y: 0 }).hit).toEqual({ x: 4, y: 6 })
  })

  it.each(WORLD_REGIONS)('$name kısaltılan rotalar engellere takılmadan hedefe varır', region => {
    region.tiles.forEach((row, y) => row.forEach((_, x) => {
      const path = routeTo(region, region.spawn, { x, y })
      if (!path?.length) return
      let point = region.spawn
      for (const target of steeringPath(region, point, path)) {
        for (let i = 0; i < 180; i++) {
          const dx = target.x - point.x, dy = target.y - point.y
          const d = Math.hypot(dx, dy)
          if (d < 1e-6) break
          const s = Math.min(1, .14 / d)
          point = slide(region, point, { x: dx * s, y: dy * s }).point
        }
        expect(Math.hypot(point.x - target.x, point.y - target.y), `${x},${y}`).toBeLessThan(1e-6)
      }
      expect(tileAt(point)).toEqual(path[path.length - 1])
    }))
  })
})
