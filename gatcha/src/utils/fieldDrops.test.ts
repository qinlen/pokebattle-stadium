import { describe, expect, it } from 'vitest'
import { mapInteractions, routeTo } from '../components/overworld/interactions'
import { WORLD_REGIONS, tileCode } from '../data/worldMaps'
import { fieldItems, refreshDrops, restoreFieldDrops, takeDrop } from './fieldDrops'

const meadow = WORLD_REGIONS[0]
const fixed = () => .43
const initial = () => refreshDrops(restoreFieldDrops(), meadow, 0, meadow.spawn, [], [], fixed)

describe('Harita meyveleri ve ganimetleri', () => {
  it('altı bölgede her nesne görünür, erişilebilir ve diğer hedeflerden ayrı bir kareye düşer', () => {
    for (const region of WORLD_REGIONS) {
      const avoid = [{ x: 5, y: 5 }, { x: 10, y: 5 }]
      const active = (state: ReturnType<typeof initial>) => {
        const { bushes, loot } = fieldItems(state, region.id)
        return [...bushes, ...loot]
      }
      const locations = new Set<string>()
      for (const n of [0, .34, .72, .99999]) {
        const seed = refreshDrops(restoreFieldDrops(), region, 0, region.spawn, [], avoid, () => n)
        expect(active(seed)).toHaveLength(2)
        const grown = refreshDrops(seed, region, 240_000, region.spawn, [], avoid, () => n)
        const all = active(grown)
        expect(all, region.id).toHaveLength(5)
        const targets = mapInteractions(region, {}, fieldItems(grown, region.id))
        for (const point of all) {
          const { x, y } = point
          expect(routeTo(region, region.spawn, point)?.length, point.id).toBeGreaterThan(0)
          expect(['ground', 'path']).toContain(region.tiles[y][x])
          expect('#XRhmHM').not.toContain(tileCode(region, x, y + 1))
          expect(avoid).not.toContainEqual({ x, y })
          expect(targets.filter(t => t.x === x && t.y === y)).toHaveLength(1)
        }
        locations.add(all[0].x + ',' + all[0].y)
      }
      expect(locations.size).toBeGreaterThan(1)
    }
  })

  it('savaş, bölge değişimi ve kayıt yükleme beklemeyi sıfırlamaz ve yeniden ödül vermez', () => {
    const first = initial()
    const items = fieldItems(first, meadow.id)
    for (const item of [items.bushes[0], items.loot[0]]) {
      const taken = takeDrop(first, item, 1000, fixed)!
      expect(takeDrop(taken, item, 1001)).toBeNull()
      const due = taken.spots[item.id].readyAt
      expect(due).toBeGreaterThan(360_000)
      const coast = WORLD_REGIONS[1]
      const away = refreshDrops(taken, coast, 2000, coast.spawn, [], [], fixed)
      const restored = restoreFieldDrops(JSON.parse(JSON.stringify(away)))
      const waiting = refreshDrops(restored, meadow, due - 1, meadow.spawn, [], [], fixed)
      expect(waiting.spots[item.id]).toEqual(taken.spots[item.id])
      const again = refreshDrops(waiting, meadow, due, item, [], [], fixed)
      const next = again.spots[item.id]
      expect(next.readyAt).toBe(0)
      expect(Math.abs(next.x - item.x) + Math.abs(next.y - item.y)).toBeGreaterThanOrEqual(3)
      expect(takeDrop(again, item, due)).toBeNull()
      expect(refreshDrops(again, meadow, due + 100, meadow.spawn, [], [], fixed)).toBe(again)
    }
  })

  it('eski kayıt hakkını korur, tekrarlı ganimeti bekletir ve Master Ball’u bir kez verir', () => {
    const history = ['loot-meadow-1', 'loot-apex-1']
    const legacy = refreshDrops(restoreFieldDrops(), meadow, 5000, meadow.spawn, history, [], fixed)
    expect(legacy.spots[history[0]].readyAt).toBeGreaterThan(5000)
    const apex = WORLD_REGIONS[5]
    const enter = (collected: string[]) => refreshDrops(restoreFieldDrops(), apex, 0, apex.spawn, collected, [], fixed)
    expect(enter(history).spots[history[1]]).toBeUndefined()
    const state = refreshDrops(enter([]), apex, 250_000, apex.spawn, [], [], fixed)
    const prize = fieldItems(state, apex.id).loot.find(item => item.item === 'masterball')!
    const claimed = takeDrop(state, prize, 300_000)!
    expect(takeDrop(claimed, prize, 300_000)).toBeNull()
    expect(refreshDrops(claimed, apex, 10_000_000, apex.spawn, [prize.id], [], fixed).spots[prize.id]).toBeUndefined()
  })
})
