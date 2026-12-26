import { shopEntry, type ShopKey } from '../data/shop'
import type { InventoryState } from '../types/rpg'

export const SUMMON_SHARDS_PER_ORB = 15

export const SUMMON_ITEM_META: Record<'summonShard' | 'summonOrb', { name: string; desc: string }> = {
  summonShard: {
    name: 'Çağırma Parçası',
    desc: `${SUMMON_SHARDS_PER_ORB} parçayı birleştirerek 1 Özel Çağırma Küresi üret`,
  },
  summonOrb: {
    name: 'Özel Çağırma Küresi',
    desc: 'Çağırma Sunağında kristalden daha yüksek Destansı, Efsanevi, IV ve Shiny oranıyla özel çağırma yapar',
  },
}

export function canCraftSummonOrb(shards: number, amount = 1): boolean {
  return Number.isInteger(amount) && amount > 0 && shards >= amount * SUMMON_SHARDS_PER_ORB
}

export function maxCraftableOrbs(shards: number): number {
  return Math.max(0, Math.floor(shards / SUMMON_SHARDS_PER_ORB))
}

export function craftSummonOrbs(inv: InventoryState, amount = 1): InventoryState | null {
  if (!canCraftSummonOrb(inv.summonShard, amount)) return null
  return {
    ...inv,
    summonShard: inv.summonShard - amount * SUMMON_SHARDS_PER_ORB,
    summonOrb: inv.summonOrb + amount,
  }
}

export function itemDisplayName(key: string): string {
  const catalog = shopEntry(key as ShopKey)
  if (catalog) return catalog.name
  if (key === 'summonShard' || key === 'summonOrb') return SUMMON_ITEM_META[key].name
  if (key === 'masterball') return 'Master Ball'
  if (key === 'goldS') return 'Altın Kesesi (+75 G)'
  if (key === 'goldM') return 'Büyük Altın Kesesi (+250 G)'
  if (key === 'goldL') return 'Altın Hazinesi (+750 G)'
  return key
}
