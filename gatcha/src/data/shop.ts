import type { InventoryState } from '../types/rpg'

export type ShopKey = keyof Omit<InventoryState, 'gold'>

export interface ShopEntry {
  key: ShopKey
  name: string
  cost: number
  desc: string
  category: 'Balls' | 'Healing' | 'Evolution'
}

/**
 * PokéMart kataloğu. Master Ball satılmaz: yalnız ödül ve drop olarak gelir,
 * böylece her yakalamayı parayla garantiye almak mümkün değildir.
 */
export const SHOP_CATALOG: ShopEntry[] = [
  { key: 'pokeball', name: 'Poké Ball', cost: 150, desc: 'Standart top (1.0× yakalama oranı)', category: 'Balls' },
  { key: 'greatball', name: 'Great Ball', cost: 400, desc: 'Yüksek performans (1.6× yakalama oranı)', category: 'Balls' },
  { key: 'ultraball', name: 'Ultra Ball', cost: 900, desc: 'Elit yakalama topu (2.3× yakalama oranı)', category: 'Balls' },
  { key: 'potion', name: 'Potion', cost: 180, desc: "1 Pokémon'a 35 HP yeniler", category: 'Healing' },
  { key: 'superPotion', name: 'Super Potion', cost: 450, desc: "1 Pokémon'a 90 HP yeniler", category: 'Healing' },
  { key: 'hyperPotion', name: 'Hyper Potion', cost: 1000, desc: "1 Pokémon'a 220 HP yeniler", category: 'Healing' },
  { key: 'revive', name: 'Revive', cost: 900, desc: "Bayılan Pokémon'u %50 HP ile canlandırır", category: 'Healing' },
  { key: 'skillShard', name: 'Beceri Parçası', cost: 750, desc: 'Bir hamleyi II. veya III. rütbeye yükseltir', category: 'Evolution' },
  { key: 'evoCrystal', name: 'Evrim Kristali', cost: 2200, desc: 'En fazla 5 seviye erken evrim sağlar', category: 'Evolution' },
]

export function shopEntry(key: ShopKey): ShopEntry | undefined {
  return SHOP_CATALOG.find((entry) => entry.key === key)
}

/** Satın alınabilir mi? Master Ball gibi ödül-only eşyalar katalogda yoktur. */
export function isPurchasable(key: ShopKey) {
  return SHOP_CATALOG.some((entry) => entry.key === key)
}
