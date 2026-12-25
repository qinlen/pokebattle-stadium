import { describe, expect, it } from 'vitest'
import { WORLD_REGIONS, tileCode } from './worldMaps'
import { FIELD_NOTES } from './fieldNotes'
import { FIELD_LOOT } from './fieldLoot'
import {
  BACK_PORTALS,
  BERRY_BUSHES,
  FISHING_SPOTS,
  backPortalFor,
  berriesForRegion,
  fishingSpotFor,
} from './fieldExtras'
import { routeTo } from '../components/overworld/interactions'

describe('Önceki bölge geçidi, balıkçılık ve meyve çalıları', () => {
  it('2.–6. bölgelerde geri dönüş geçidi vardır ve hedefi önceki bölgedir', () => {
    expect(backPortalFor(WORLD_REGIONS[0].id)).toBeUndefined()
    for (const region of WORLD_REGIONS.slice(1)) {
      const portal = backPortalFor(region.id)
      expect(portal, region.id).toBeDefined()
      expect(portal!.targetRegionId).toBe(WORLD_REGIONS[region.order - 2].id)
      expect(['ground', 'path', 'grass', 'bridge', 'stairs', 'crystal']).toContain(region.tiles[portal!.y]?.[portal!.x])
      expect(region.npcs.some(n => n.x === portal!.x && n.y === portal!.y)).toBe(false)
      expect(FIELD_LOOT.some(l => l.regionId === region.id && l.x === portal!.x && l.y === portal!.y)).toBe(false)
      expect(routeTo(region, region.spawn, portal!), region.id).not.toBeNull()
    }
    expect(BACK_PORTALS).toHaveLength(5)
  })

  it('her bölgede suya komşu erişilebilir balık tutma noktası vardır', () => {
    expect(FISHING_SPOTS).toHaveLength(6)
    for (const region of WORLD_REGIONS) {
      const spot = fishingSpotFor(region.id)!
      expect(spot, region.id).toBeDefined()
      expect(spot.speciesPool.length).toBeGreaterThan(0)
      const adjWater = [[1,0],[-1,0],[0,1],[0,-1]].some(([dx, dy]) => region.tiles[spot.y + dy]?.[spot.x + dx] === 'water')
      expect(adjWater, spot.id).toBe(true)
      expect(['ground', 'path', 'bridge']).toContain(region.tiles[spot.y]?.[spot.x])
      expect(region.npcs.some(n => n.x === spot.x && n.y === spot.y), spot.id).toBe(false)
      expect(routeTo(region, region.spawn, spot), spot.id).not.toBeNull()
    }
  })

  it('her bölgede 2 meyve çalısı vardır, tümü erişilebilir ve toplanınca gizlenir', () => {
    expect(BERRY_BUSHES).toHaveLength(12)
    for (const region of WORLD_REGIONS) {
      const list = berriesForRegion(region.id)
      expect(list, region.id).toHaveLength(2)
      const sign = FIELD_NOTES[region.id]
      for (const berry of list) {
        expect(['ground', 'path', 'grass']).toContain(region.tiles[berry.y]?.[berry.x])
        // Güneyinde ağaç/duvar/çatı olmamalı ki çalı asla ağaç arkasında kalmasın.
        expect(['#', 'X', 'R', 'h', 'm', 'H', 'M'], berry.id).not.toContain(tileCode(region, berry.x, berry.y + 1))
        expect(region.npcs.some(n => n.x === berry.x && n.y === berry.y), berry.id).toBe(false)
        expect(sign.x === berry.x && sign.y === berry.y, berry.id).toBe(false)
        expect(FIELD_LOOT.some(l => l.regionId === region.id && l.x === berry.x && l.y === berry.y), berry.id).toBe(false)
        expect(routeTo(region, region.spawn, berry), berry.id).not.toBeNull()
      }
      expect(berriesForRegion(region.id, [list[0].id])).toHaveLength(1)
    }
  })
})
