import { describe, expect, it } from 'vitest'
import { createPokemonAtLevel } from '../data/fullPokedexDb'
import { INITIAL_INVENTORY, SAVE_SCHEMA_VERSION, migrateSave, type PersistedRpg } from './saveSchema'

function baseSave(): PersistedRpg {
  return {
    trainerName: 'Eğitmen',
    regionId: 'verdant-meadow',
    playerPos: { x: 1, y: 1 },
    party: [createPokemonAtLevel('charmander', 5, { isPlayerOwned: true })],
    pcBox: [],
    badges: [],
    defeatedNpcIds: [],
    inventory: { ...INITIAL_INVENTORY },
    pokedex: {},
  }
}

describe('migrateSave', () => {
  it('sürüm alanı olmayan eski kaydı güncel şemaya taşır', () => {
    const legacy = baseSave()
    const migrated = migrateSave(legacy)
    expect(migrated?.schemaVersion).toBe(SAVE_SCHEMA_VERSION)
  })

  it('eksik çanta alanlarını varsayılanlarla tamamlar', () => {
    const legacy = { ...baseSave(), inventory: { gold: 12 } as PersistedRpg['inventory'] }
    const migrated = migrateSave(legacy)
    expect(migrated?.inventory.gold).toBe(12)
    expect(migrated?.inventory.masterball).toBe(0)
    expect(migrated?.inventory.evoCrystal).toBe(INITIAL_INVENTORY.evoCrystal)
  })

  it('gacha durumunu normalize eder', () => {
    const legacy = { ...baseSave(), gacha: { pulls: -3, pity: 99 } as PersistedRpg['gacha'] }
    const migrated = migrateSave(legacy)
    expect(migrated?.gacha).toEqual({ pulls: 0, pity: 9 })
  })

  it('daha yeni şema sürümünü reddeder', () => {
    expect(migrateSave({ ...baseSave(), schemaVersion: SAVE_SCHEMA_VERSION + 1 })).toBeNull()
  })
})
