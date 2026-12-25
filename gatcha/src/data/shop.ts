import type { InventoryState } from '../types/rpg'

export const ballPower = { pokeball: 1, greatball: 1.6, ultraball: 2.3 } as const

export const potionHealing = { potion: 35, superPotion: 90, hyperPotion: 220 } as const

export function healedHp(mon: { currentHp: number, maxHp: number, fainted: boolean }, item: 'potion' | 'superPotion' | 'hyperPotion' | 'revive') {
  if (item === 'revive') return mon.fainted ? Math.max(1, Math.floor(mon.maxHp / 2)) : mon.currentHp
  return mon.fainted ? mon.currentHp : Math.min(mon.maxHp, mon.currentHp + potionHealing[item])
}

export type ShopKey = keyof Omit<InventoryState, 'gold' | 'summonShard' | 'summonOrb'>

export interface ShopEntry {
  key: ShopKey
  name: string
  cost: number
  desc: string
  category: 'Balls' | 'Healing' | 'Evolution'
  minBadges: number
}

/**
 * PokéMart kataloğu. Master Ball satılmaz: yalnız ödül ve drop olarak gelir,
 * böylece her yakalamayı parayla garantiye almak mümkün değildir.
 * Üst kademe eşyalar rozet ilerlemesine göre kademeli açılır.
 */
export const SHOP_CATALOG: ShopEntry[] = [
  { key: 'pokeball', name: 'Poké Ball', cost: 150, desc: `Yakalama çarpanı ${ballPower.pokeball}×`, category: 'Balls', minBadges: 0 },
  { key: 'greatball', name: 'Great Ball', cost: 400, desc: `Yakalama çarpanı ${ballPower.greatball}×`, category: 'Balls', minBadges: 1 },
  { key: 'ultraball', name: 'Ultra Ball', cost: 900, desc: `Yakalama çarpanı ${ballPower.ultraball}×`, category: 'Balls', minBadges: 2 },
  { key: 'potion', name: 'Potion', cost: 180, desc: "1 Pokémon'a 35 HP yeniler", category: 'Healing', minBadges: 0 },
  { key: 'superPotion', name: 'Super Potion', cost: 450, desc: "1 Pokémon'a 90 HP yeniler", category: 'Healing', minBadges: 1 },
  { key: 'hyperPotion', name: 'Hyper Potion', cost: 1000, desc: "1 Pokémon'a 220 HP yeniler", category: 'Healing', minBadges: 3 },
  { key: 'revive', name: 'Revive', cost: 900, desc: "Bayılan Pokémon'u %50 HP ile canlandırır", category: 'Healing', minBadges: 1 },
  { key: 'skillShard', name: 'Beceri Parçası', cost: 900, desc: 'Bir hamleyi II. veya III. rütbeye yükseltir', category: 'Evolution', minBadges: 2 },
  { key: 'evoCrystal', name: 'Evrim Kristali', cost: 3200, desc: 'En fazla 5 seviye erken evrim sağlar', category: 'Evolution', minBadges: 3 },
  { key: 'xpCandyS', name: 'Küçük XP Şekeri', cost: 450, desc: "1 Pokémon'a 200 XP verir", category: 'Evolution', minBadges: 0 },
  { key: 'xpCandyM', name: 'Orta XP Şekeri', cost: 1600, desc: "1 Pokémon'a 900 XP verir", category: 'Evolution', minBadges: 2 },
  { key: 'xpCandyL', name: 'Seviye Şekeri', cost: 4500, desc: "1 Pokémon'u 1 seviye yükseltir (eşiği aşmaz)", category: 'Evolution', minBadges: 4 },
]

export function shopEntry(key: ShopKey): ShopEntry | undefined {
  return SHOP_CATALOG.find((entry) => entry.key === key)
}

export function isShopItemUnlocked(key: ShopKey, badgeCount: number): boolean {
  const entry = shopEntry(key)
  return !!entry && badgeCount >= entry.minBadges
}

/** Satın alınabilir mi? Master Ball gibi ödül-only eşyalar katalogda yoktur. */
export function isPurchasable(key: ShopKey) {
  return SHOP_CATALOG.some((entry) => entry.key === key)
}

/** Çantadaki eşyayı market fiyatının yarısına satabiliriz. */
export const SELL_RATE = 0.5

export function sellPrice(key: ShopKey): number | null {
  const entry = shopEntry(key)
  if (!entry) return null
  return Math.floor(entry.cost * SELL_RATE)
}
