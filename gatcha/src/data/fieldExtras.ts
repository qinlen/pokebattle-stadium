import type { InventoryState } from '../types/rpg'
import type { BerryId } from '../utils/campCooking'

export interface BackPortal {
  regionId: string
  targetRegionId: string
  targetRegionName: string
  x: number
  y: number
}

export interface FishingSpot {
  id: string
  regionId: string
  x: number
  y: number
  label: string
  speciesPool: string[]
}

export interface BerryBush {
  id: string
  regionId: string
  x: number
  y: number
  name: string
  berryId: BerryId
  healRatio: number
  item: keyof Pick<InventoryState, 'potion' | 'superPotion'>
  itemLabel: string
}

export const BACK_PORTALS: BackPortal[] = [
  { regionId: 'azure-coast', targetRegionId: 'verdant-meadow', targetRegionName: 'Verdant Meadow', x: 3, y: 1 },
  { regionId: 'obsidian-mines', targetRegionId: 'azure-coast', targetRegionName: 'Azure Coral Coast', x: 2, y: 6 },
  { regionId: 'crimson-caldera', targetRegionId: 'obsidian-mines', targetRegionName: 'Obsidian Crystal Mines', x: 3, y: 1 },
  { regionId: 'aether-ruins', targetRegionId: 'crimson-caldera', targetRegionName: 'Crimson Magma Caldera', x: 3, y: 1 },
  { regionId: 'apex-sanctum', targetRegionId: 'aether-ruins', targetRegionName: 'Aether Astral Ruins', x: 6, y: 5 },
]

export const FISHING_SPOTS: FishingSpot[] = [
  {
    id: 'fish-meadow',
    regionId: 'verdant-meadow',
    x: 6, y: 11,
    label: 'Dere İskelesi',
    speciesPool: ['magikarp', 'psyduck', 'poliwag', 'marill'],
  },
  {
    id: 'fish-coast',
    regionId: 'azure-coast',
    x: 13, y: 4,
    label: 'Mercan İskelesi',
    speciesPool: ['krabby', 'chinchou', 'starmie', 'buizel', 'dratini'],
  },
  {
    id: 'fish-mines',
    regionId: 'obsidian-mines',
    x: 11, y: 15,
    label: 'Yeraltı Nehri',
    speciesPool: ['wooper', 'shellos', 'barboach', 'poliwhirl', 'lapras'],
  },
  {
    id: 'fish-caldera',
    regionId: 'crimson-caldera',
    x: 8, y: 8,
    label: 'Serin Vaha Kaynağı',
    speciesPool: ['wailmer', 'gyarados', 'tentacruel', 'starmie'],
  },
  {
    id: 'fish-aether',
    regionId: 'aether-ruins',
    x: 9, y: 9,
    label: 'Astral Havuz',
    speciesPool: ['feebas', 'milotic', 'lapras', 'lanturn', 'dratini'],
  },
  {
    id: 'fish-apex',
    regionId: 'apex-sanctum',
    x: 9, y: 7,
    label: 'Bulut Kaynağı',
    speciesPool: ['milotic', 'gyarados', 'lapras', 'kingdra'],
  },
]

export const BERRY_BUSHES: BerryBush[] = [
  { id: 'berry-meadow-1', regionId: 'verdant-meadow', x: 13, y: 5, name: 'Oran Çalısı', berryId: 'oran', healRatio: 0.3, item: 'potion', itemLabel: 'Potion' },
  { id: 'berry-meadow-2', regionId: 'verdant-meadow', x: 10, y: 19, name: 'Sitrus Çalısı', berryId: 'sitrus', healRatio: 0.3, item: 'potion', itemLabel: 'Potion' },
  { id: 'berry-coast-1', regionId: 'azure-coast', x: 17, y: 3, name: 'Oran Çalısı', berryId: 'oran', healRatio: 0.3, item: 'potion', itemLabel: 'Potion' },
  { id: 'berry-coast-2', regionId: 'azure-coast', x: 10, y: 19, name: 'Sitrus Çalısı', berryId: 'sitrus', healRatio: 0.3, item: 'superPotion', itemLabel: 'Super Potion' },
  { id: 'berry-mines-1', regionId: 'obsidian-mines', x: 10, y: 3, name: 'Oran Çalısı', berryId: 'oran', healRatio: 0.3, item: 'superPotion', itemLabel: 'Super Potion' },
  { id: 'berry-mines-2', regionId: 'obsidian-mines', x: 13, y: 19, name: 'Lum Çalısı', berryId: 'lum', healRatio: 0.3, item: 'superPotion', itemLabel: 'Super Potion' },
  { id: 'berry-caldera-1', regionId: 'crimson-caldera', x: 17, y: 2, name: 'Volkan Biberi Çalısı', berryId: 'ember', healRatio: 0.3, item: 'superPotion', itemLabel: 'Super Potion' },
  { id: 'berry-caldera-2', regionId: 'crimson-caldera', x: 14, y: 19, name: 'Lum Çalısı', berryId: 'lum', healRatio: 0.3, item: 'superPotion', itemLabel: 'Super Potion' },
  { id: 'berry-aether-1', regionId: 'aether-ruins', x: 13, y: 2, name: 'Astral Dut Çalısı', berryId: 'astral', healRatio: 0.3, item: 'superPotion', itemLabel: 'Super Potion' },
  { id: 'berry-aether-2', regionId: 'aether-ruins', x: 8, y: 20, name: 'Lum Çalısı', berryId: 'lum', healRatio: 0.3, item: 'superPotion', itemLabel: 'Super Potion' },
  { id: 'berry-apex-1', regionId: 'apex-sanctum', x: 12, y: 2, name: 'Lum Çalısı', berryId: 'lum', healRatio: 0.3, item: 'superPotion', itemLabel: 'Super Potion' },
  { id: 'berry-apex-2', regionId: 'apex-sanctum', x: 5, y: 20, name: 'Altın Meyve', berryId: 'golden', healRatio: 0.35, item: 'superPotion', itemLabel: 'Super Potion' },
]

export function backPortalFor(regionId: string): BackPortal | undefined {
  return BACK_PORTALS.find(p => p.regionId === regionId)
}

export function fishingSpotFor(regionId: string): FishingSpot | undefined {
  return FISHING_SPOTS.find(s => s.regionId === regionId)
}

export function berriesForRegion(regionId: string, harvested: ReadonlySet<string> | string[] = []): BerryBush[] {
  const seen = harvested instanceof Set ? harvested : new Set(harvested)
  return BERRY_BUSHES.filter(b => b.regionId === regionId && !seen.has(b.id))
}
