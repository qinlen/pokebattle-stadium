import { describe, expect, it } from 'vitest'
import { advanceTrail, planTrail, scareTrail, trailActive, trailComplete, trailStep, TRAIL_TTL_MS } from './trail'
import { WORLD_REGIONS } from '../data/worldMaps'

const region = WORLD_REGIONS[0]
const seeded = (values: number[]) => {
  let i = 0
  return () => values[i++ % values.length]
}

describe('planTrail', () => {
  it('2–4 adımlık geçilebilir rota üretir', () => {
    const trail = planTrail(region, region.spawn, { rand: seeded([0.1, 0.2, 0.3, 0.4]), now: 1000 })
    expect(trail).not.toBeNull()
    expect(trail!.steps.length).toBeGreaterThanOrEqual(2)
    expect(trail!.steps.length).toBeLessThanOrEqual(4)
    for (const step of trail!.steps) {
      const tile = region.tiles[step.y]?.[step.x]
      expect(tile).toBeTruthy()
      expect(tile).not.toBe('wall')
      expect(tile).not.toBe('water')
    }
  })

  it('adımlar tekrar etmez', () => {
    const trail = planTrail(region, region.spawn, { rand: seeded([0.9, 0.1, 0.5, 0.7]), now: 1000 })!
    const keys = trail.steps.map((s) => `${s.x},${s.y}`)
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('NPC ve özel karolara iz koymaz', () => {
    for (let seed = 0; seed < 40; seed++) {
      const trail = planTrail(region, region.spawn, { rand: seeded([seed / 40, (seed * 7 % 40) / 40, 0.3, 0.6]), now: 1000 })
      if (!trail) continue
      for (const step of trail.steps) {
        expect(region.npcs.some((n) => n.x === step.x && n.y === step.y)).toBe(false)
        expect(['heal', 'shop', 'portal', 'shrine']).not.toContain(region.tiles[step.y][step.x])
      }
    }
  })

  it('45 saniyelik ömür verir', () => {
    const trail = planTrail(region, region.spawn, { rand: seeded([0.2, 0.4]), now: 5000 })!
    expect(trail.expiresAt - trail.createdAt).toBe(TRAIL_TTL_MS)
  })
})

describe('trailStep', () => {
  it('sıradaki adımda advance, yanlış karede wrong döner', () => {
    const trail = planTrail(region, region.spawn, { rand: seeded([0.2, 0.4]), now: 0 })!
    expect(trailStep(trail, trail.steps[0])).toBe('advance')
    expect(trailStep(trail, { x: 0, y: 0 })).toBe('none')
    if (trail.steps.length > 1) expect(trailStep(trail, trail.steps[1])).toBe('wrong')
  })

  it('son adımdan sonra tamamlanır', () => {
    let trail = planTrail(region, region.spawn, { rand: seeded([0.2, 0.4]), now: 0 })!
    for (let i = 0; i < trail.steps.length; i++) trail = advanceTrail(trail)
    expect(trailComplete(trail)).toBe(true)
    expect(trailActive(trail, 0)).toBe(false)
  })

  it('ürkme izi hemen kapatır', () => {
    const trail = planTrail(region, region.spawn, { rand: seeded([0.2, 0.4]), now: 0 })!
    const scared = scareTrail(trail, 100)
    expect(trailActive(scared, 100)).toBe(false)
  })

  it('süre bitince etkin değil', () => {
    const trail = planTrail(region, region.spawn, { rand: seeded([0.2, 0.4]), now: 0 })!
    expect(trailActive(trail, TRAIL_TTL_MS - 1)).toBe(true)
    expect(trailActive(trail, TRAIL_TTL_MS)).toBe(false)
  })
})
