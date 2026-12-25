import type { InventoryState } from '../types/rpg'

export interface FieldLoot {
  id: string
  regionId: string
  x: number
  y: number
  item: keyof InventoryState
  amount: number
  label: string
  ballVisual: 'pokeball' | 'greatball' | 'ultraball'
}

export const FIELD_LOOT: FieldLoot[] = [
  // Verdant Meadow (3)
  { id: 'loot-meadow-1', regionId: 'verdant-meadow', x: 18, y: 5, item: 'potion', amount: 2, label: '2× Potion', ballVisual: 'pokeball' },
  { id: 'loot-meadow-2', regionId: 'verdant-meadow', x: 17, y: 15, item: 'greatball', amount: 2, label: '2× Great Ball', ballVisual: 'greatball' },
  { id: 'loot-meadow-3', regionId: 'verdant-meadow', x: 4, y: 19, item: 'gold', amount: 250, label: '250 Altın', ballVisual: 'pokeball' },

  // Azure Coral Coast (3)
  { id: 'loot-coast-1', regionId: 'azure-coast', x: 17, y: 10, item: 'superPotion', amount: 2, label: '2× Super Potion', ballVisual: 'greatball' },
  { id: 'loot-coast-2', regionId: 'azure-coast', x: 18, y: 16, item: 'ultraball', amount: 2, label: '2× Ultra Ball', ballVisual: 'ultraball' },
  { id: 'loot-coast-3', regionId: 'azure-coast', x: 4, y: 18, item: 'skillShard', amount: 1, label: '1× Beceri Parçası', ballVisual: 'greatball' },

  // Obsidian Crystal Mines (3)
  { id: 'loot-mines-1', regionId: 'obsidian-mines', x: 17, y: 8, item: 'revive', amount: 1, label: '1× Revive', ballVisual: 'greatball' },
  { id: 'loot-mines-2', regionId: 'obsidian-mines', x: 18, y: 15, item: 'evoCrystal', amount: 1, label: '1× Evrim Kristali', ballVisual: 'ultraball' },
  { id: 'loot-mines-3', regionId: 'obsidian-mines', x: 2, y: 18, item: 'ultraball', amount: 2, label: '2× Ultra Ball', ballVisual: 'greatball' },

  // Crimson Magma Caldera (3)
  { id: 'loot-caldera-1', regionId: 'crimson-caldera', x: 17, y: 5, item: 'hyperPotion', amount: 2, label: '2× Hyper Potion', ballVisual: 'ultraball' },
  { id: 'loot-caldera-2', regionId: 'crimson-caldera', x: 11, y: 14, item: 'skillShard', amount: 1, label: '1× Beceri Parçası', ballVisual: 'ultraball' },
  { id: 'loot-caldera-3', regionId: 'crimson-caldera', x: 3, y: 19, item: 'gold', amount: 650, label: '650 Altın', ballVisual: 'greatball' },

  // Aether Astral Ruins (3)
  { id: 'loot-aether-1', regionId: 'aether-ruins', x: 17, y: 9, item: 'evoCrystal', amount: 1, label: '1× Evrim Kristali', ballVisual: 'ultraball' },
  { id: 'loot-aether-2', regionId: 'aether-ruins', x: 18, y: 15, item: 'revive', amount: 2, label: '2× Revive', ballVisual: 'ultraball' },
  { id: 'loot-aether-3', regionId: 'aether-ruins', x: 2, y: 19, item: 'hyperPotion', amount: 2, label: '2× Hyper Potion', ballVisual: 'greatball' },

  // Apex Sky Sanctum (3)
  { id: 'loot-apex-1', regionId: 'apex-sanctum', x: 16, y: 9, item: 'masterball', amount: 1, label: '1× Master Ball', ballVisual: 'ultraball' },
  { id: 'loot-apex-2', regionId: 'apex-sanctum', x: 17, y: 14, item: 'evoCrystal', amount: 2, label: '2× Evrim Kristali', ballVisual: 'ultraball' },
  { id: 'loot-apex-3', regionId: 'apex-sanctum', x: 2, y: 18, item: 'skillShard', amount: 2, label: '2× Beceri Parçası', ballVisual: 'ultraball' },
]

export function lootForRegion(regionId: string, collected: ReadonlySet<string> | string[] = []): FieldLoot[] {
  const seen = collected instanceof Set ? collected : new Set(collected)
  return FIELD_LOOT.filter(item => item.regionId === regionId && !seen.has(item.id))
}

export function restoreCollectedLoot(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const valid = new Set(FIELD_LOOT.map(l => l.id))
  return [...new Set(raw.filter((id): id is string => typeof id === 'string' && valid.has(id)))]
}
