import { describe, expect, it } from 'vitest'
import { sanitizePlayerPos, tileCode, WORLD_REGIONS } from '../../data/worldMaps'
import { partnerMissions } from '../../data/partnerRoutes'
import { FIELD_NOTES } from '../../data/fieldNotes'
import { dialogueLines, trainerConversation } from '../../data/trainerDialogue'
import { DELTA, distance, mapInteractions, nearbyTarget, routeTo, signRoutes } from './interactions'
import { findPath } from './pathfinding'

describe('Harita etkileşimleri', () => {
  it.each(WORLD_REGIONS)('$name tüm kareler ve dört yönlü geçişler haritayla uyumlu', region => {
    const occupied = new Set(region.npcs.map(n => `${n.x},${n.y}`))
    const open = (x: number, y: number) =>
      'HM,.=^gcsP'.includes(tileCode(region, x, y) ?? '?') && !occupied.has(`${x},${y}`)
    region.tiles.forEach((row, y) => row.forEach((_, x) => {
      const from = { x, y }
      expect(sanitizePlayerPos(region, from)).toEqual(open(x, y) ? from : region.spawn)
      if (!open(x, y)) return
      expect(routeTo(region, region.spawn, from), `${x},${y}`).not.toBeNull()
      for (const delta of Object.values(DELTA)) {
        const to = { x: x + delta.x, y: y + delta.y }
        const path = findPath(region.tiles, from, to, occupied)
        expect(path, `${x},${y} → ${to.x},${to.y}`).toEqual(open(to.x, to.y) ? [to] : [])
      }
    }))
  })

  it.each(WORLD_REGIONS)('$name tabelası ve dört yürüyüş hedefi erişilebilir', region => {
    const sign = FIELD_NOTES[region.id]
    expect(sign.day).not.toBe(sign.night)
    expect(region.tiles[sign.y][sign.x]).toBe('wall')
    expect(distance(sign, region.spawn)).toBe(1)
    expect(routeTo(region, region.spawn, sign)).toHaveLength(0)
    const origins = [region.spawn]
    for (const site of partnerMissions.filter(s => s.region === region.id)) {
      expect(routeTo(region, region.spawn, site), site.id).not.toBeNull()
    }
    for (const npc of region.npcs) {
      const path = routeTo(region, region.spawn, npc)!
      const end = path[path.length - 1] ?? region.spawn
      expect(distance(end, npc)).toBe(1)
      origins.push(end)
    }
    for (const origin of origins) {
      const options = signRoutes(region, origin)
      if (origin === region.spawn) expect(options.map(r => r.target.kind).sort()).toEqual(['heal', 'npc', 'shop', 'shrine'])
      for (const { target, steps } of options) {
        const path = routeTo(region, origin, target)!
        expect(path).toHaveLength(steps)
        const end = path[path.length - 1]
        expect(distance(end, target)).toBe(target.kind === 'npc' ? 1 : 0)
        for (const [i, pt] of path.entries()) {
          expect(distance(i ? path[i - 1] : origin, pt)).toBe(1)
          expect(region.npcs.some(n => !distance(n, pt))).toBe(false)
          if (i < path.length - 1) expect(['shop','portal','shrine']).not.toContain(region.tiles[pt.y][pt.x])
        }
      }
    }
  })

  it('önce bakılan yeri, sonra yakındaki hedefi seçer', () => {
    const targets = mapInteractions(WORLD_REGIONS[0])
    expect(nearbyTarget(targets, { x: 3, y: 2 }, 'left')?.kind).toBe('heal')
    expect(nearbyTarget(targets, { x: 4, y: 8 }, 'down')).toBeUndefined()
    expect(nearbyTarget(targets, { x: 4, y: 8 }, 'down', { x: 4, y: 8.3 })?.kind).toBe('npc')
    expect(nearbyTarget(targets, { x: 4, y: 8 }, 'down', { x: 4.4, y: 8.3 })).toBeUndefined()
    expect(nearbyTarget(targets, { x: 3, y: 3 }, 'right')).toBeUndefined()
    expect(nearbyTarget(targets, { x: 3, y: 3 }, 'right', { x: 3.5, y: 3 })?.kind).toBe('sign')
    expect(nearbyTarget(targets, { x: 2, y: 5 }, 'left')?.kind).toBe('shop')
  })

  it('eşit uzunluktaki rotalardan çime daha az gireni seçer', () => {
    const path = findPath([['path', 'grass'], ['path', 'path']], { x: 0, y: 0 }, { x: 1, y: 1 }, new Set())
    expect(path).toEqual([{ x: 0, y: 1 }, { x: 1, y: 1 }])
  })

  it('yalnız etkin buz üzerindeki suyu geçer, duvardan geçmez', () => {
    const start = { x: 0, y: 0 }, end = { x: 2, y: 0 }
    const ice = new Set(['1,0'])
    const tiles = [['path', 'water', 'path']] as const
    expect(findPath([[...tiles[0]]], start, end, new Set())).toEqual([])
    expect(findPath([[...tiles[0]]], start, end, new Set(), ice)).toHaveLength(2)
    expect(findPath([['path', 'wall', 'path']], start, end, new Set(), ice)).toEqual([])
  })
})

describe('Eğitmen konuşmaları', () => {
  it.each(WORLD_REGIONS.flatMap(r => r.npcs))('$name ilk görüşme, tekrar, rövanş ve konuşma seçenekleri', npc => {
    const first = trainerConversation(npc, 0, false)
    const next = trainerConversation(npc, 1, false)
    const won = trainerConversation(npc, 0, true, 'eski yenilgi')
    expect(dialogueLines[npc.id]).toBeDefined()
    expect(new Set([first.greeting, next.greeting, won.greeting]).size).toBe(3)
    expect(first.topics).toHaveLength(2)
    expect(first.topics[1].answer).toContain(npc.teamSpec.map(m => m.level).join(', '))
    expect(trainerConversation(npc, 0, false, 'son maç').topics[1].answer).toBe('son maç')
    expect(won.topics).toHaveLength(2)
  })
})
