import { describe, expect, it } from 'vitest'
import { WORLD_REGIONS } from './worldMaps'
import { FIELD_NOTES } from './fieldNotes'
import { FIELD_LOOT, lootForRegion, restoreCollectedLoot } from './fieldLoot'
import { mapInteractions, routeTo } from '../components/overworld/interactions'
import { migrateSave, INITIAL_INVENTORY, type PersistedRpg } from '../utils/saveSchema'

describe('Yerdeki Poké Ball ganimetleri', () => {
  it('her bölgede tam 3 benzersiz ganimet vardır ve tümü erişilebilirdir', () => {
    const ids = new Set<string>()
    for (const region of WORLD_REGIONS) {
      const items = lootForRegion(region.id)
      expect(items, region.id).toHaveLength(3)
      const sign = FIELD_NOTES[region.id]
      for (const loot of items) {
        expect(ids.has(loot.id)).toBe(false)
        ids.add(loot.id)
        const tile = region.tiles[loot.y]?.[loot.x]
        expect(['ground', 'path', 'grass', 'crystal', 'stairs', 'bridge'], loot.id).toContain(tile)
        expect(region.npcs.some(n => n.x === loot.x && n.y === loot.y), loot.id).toBe(false)
        expect(sign && sign.x === loot.x && sign.y === loot.y, loot.id).toBe(false)
        expect(loot.amount).toBeGreaterThan(0)
        expect(routeTo(region, region.spawn, loot), loot.id).not.toBeNull()
      }
    }
    expect(FIELD_LOOT).toHaveLength(18)
  })

  it('toplanan ganimetler harita etkileşimlerinden kalkar ve kayıt göçü güvenli çalışır', () => {
    const meadow = WORLD_REGIONS[0]
    const first = lootForRegion(meadow.id)[0]
    expect(mapInteractions(meadow, {}, []).some(t => t.kind === 'loot' && t.loot.id === first.id)).toBe(true)
    expect(mapInteractions(meadow, {}, [first.id]).some(t => t.kind === 'loot' && t.loot.id === first.id)).toBe(false)
    expect(restoreCollectedLoot([first.id, first.id, 'gecersiz-id', 42])).toEqual([first.id])

    const migrated = migrateSave({
      schemaVersion: 3,
      trainerName: 'Red',
      regionId: 'verdant-meadow',
      playerPos: { x: 3, y: 3 },
      party: [],
      pcBox: [],
      badges: [],
      defeatedNpcIds: [],
      collectedLoot: [first.id, 'unknown'],
      inventory: INITIAL_INVENTORY,
      pokedex: {},
    } as PersistedRpg)
    expect(migrated?.collectedLoot).toEqual([first.id])
  })
})
