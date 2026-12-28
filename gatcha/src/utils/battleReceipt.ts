import { itemDisplayName } from './summonShards'
import type { PokemonInstance } from '../types/battle'
import type { InventoryState, RpgEncounterContext } from '../types/rpg'

export type InventoryDrop =
  | 'pokeball'
  | 'greatball'
  | 'ultraball'
  | 'potion'
  | 'superPotion'
  | 'hyperPotion'
  | 'revive'
  | 'xpCandyS'
  | 'xpCandyM'
  | 'xpCandyL'
  | 'summonShard'
  | 'summonOrb'

export type GoldDrop = 'goldS' | 'goldM' | 'goldL'
export type WildDrop = InventoryDrop | GoldDrop

export const GOLD_DROP_AMOUNT: Record<GoldDrop, number> = {
  goldS: 75,
  goldM: 250,
  goldL: 750,
}

export const GOLD_DROP_LABEL: Record<GoldDrop, string> = {
  goldS: 'Altın Kesesi',
  goldM: 'Büyük Altın Kesesi',
  goldL: 'Altın Hazinesi',
}

export function isGoldDrop(drop: WildDrop | null | undefined): drop is GoldDrop {
  return drop === 'goldS' || drop === 'goldM' || drop === 'goldL'
}

export type BattleDropContext = 'wild' | 'shrine' | 'npc' | 'boss'

export interface BattleDropRate {
  item: WildDrop
  chance: number
}

// Savaş türüne göre tek zarla atılan zenginleştirilmiş ganimet tabloları (tek doğruluk kaynağı).
export const BATTLE_DROP_TABLE: Record<BattleDropContext, readonly BattleDropRate[]> = {
  // Vahşi zafer veya yakalama: toplam %47 (toplar %13 · altın %7,6)
  wild: [
    { item: 'pokeball', chance: 0.08 },
    { item: 'greatball', chance: 0.035 },
    { item: 'ultraball', chance: 0.015 },
    { item: 'potion', chance: 0.03 },
    { item: 'superPotion', chance: 0.015 },
    { item: 'revive', chance: 0.005 },
    { item: 'xpCandyS', chance: 0.11 },
    { item: 'xpCandyM', chance: 0.04 },
    { item: 'xpCandyL', chance: 0.01 },
    { item: 'summonShard', chance: 0.05 },
    { item: 'summonOrb', chance: 0.004 },
    { item: 'goldS', chance: 0.05 },
    { item: 'goldM', chance: 0.02 },
    { item: 'goldL', chance: 0.006 },
  ],
  // Sunak vahşi zafer veya yakalama: toplam %67 (toplar %14 · altın %10,5)
  shrine: [
    { item: 'pokeball', chance: 0.03 },
    { item: 'greatball', chance: 0.07 },
    { item: 'ultraball', chance: 0.04 },
    { item: 'superPotion', chance: 0.035 },
    { item: 'hyperPotion', chance: 0.015 },
    { item: 'revive', chance: 0.01 },
    { item: 'xpCandyS', chance: 0.14 },
    { item: 'xpCandyM', chance: 0.08 },
    { item: 'xpCandyL', chance: 0.03 },
    { item: 'summonShard', chance: 0.10 },
    { item: 'summonOrb', chance: 0.015 },
    { item: 'goldS', chance: 0.055 },
    { item: 'goldM', chance: 0.035 },
    { item: 'goldL', chance: 0.015 },
  ],
  // Eğitmen savaşları (ilk zafer ve rövanş): toplam %83 (toplar %16 · altın %13)
  npc: [
    { item: 'pokeball', chance: 0.03 },
    { item: 'greatball', chance: 0.08 },
    { item: 'ultraball', chance: 0.05 },
    { item: 'superPotion', chance: 0.04 },
    { item: 'hyperPotion', chance: 0.025 },
    { item: 'revive', chance: 0.015 },
    { item: 'xpCandyS', chance: 0.18 },
    { item: 'xpCandyM', chance: 0.10 },
    { item: 'xpCandyL', chance: 0.04 },
    { item: 'summonShard', chance: 0.12 },
    { item: 'summonOrb', chance: 0.02 },
    { item: 'goldS', chance: 0.06 },
    { item: 'goldM', chance: 0.045 },
    { item: 'goldL', chance: 0.025 },
  ],
  // Salon lideri / bölge bossu / Fener Nöbeti: toplam %100 (toplar %12 · altın %8)
  boss: [
    { item: 'greatball', chance: 0.04 },
    { item: 'ultraball', chance: 0.08 },
    { item: 'hyperPotion', chance: 0.04 },
    { item: 'revive', chance: 0.03 },
    { item: 'xpCandyS', chance: 0.18 },
    { item: 'xpCandyM', chance: 0.18 },
    { item: 'xpCandyL', chance: 0.12 },
    { item: 'summonShard', chance: 0.20 },
    { item: 'summonOrb', chance: 0.05 },
    { item: 'goldM', chance: 0.05 },
    { item: 'goldL', chance: 0.03 },
  ],
}

export const MIN_DROP_REGION_ORDER = 1
export const MAX_DROP_REGION_ORDER = 6
export const REMATCH_DROP_MULTIPLIER = 0.35

export interface BattleDropOptions {
  fromShrine?: boolean
  /** Savaşın yapıldığı bölge sırası (1..6). Verilmezse geriye dönük uyumluluk için 6 (tam tablo) kullanılır. */
  regionOrder?: number
  /** Savaşa katılan / son vuruşu yapan oyuncu Pokémon'unun (en yüksek) seviyesi. */
  attackerLevel?: number
  /** Yenilen veya yakalanan rakip Pokémon'un (takımda en yüksek) seviyesi. */
  foeLevel?: number
  /** Rövanş savaşlarında drop oranı %35'e düşer; Seviye Şekeri ve Özel Küre düşmez. */
  rematch?: boolean
  /** Eğitmen seviyesi pasif bonusu (örn. 1.05). */
  bonusMult?: number
}

const DROP_ITEM_ORDER: readonly WildDrop[] = [
  'pokeball',
  'greatball',
  'ultraball',
  'potion',
  'superPotion',
  'hyperPotion',
  'revive',
  'xpCandyS',
  'xpCandyM',
  'xpCandyL',
  'summonShard',
  'summonOrb',
  'goldS',
  'goldM',
  'goldL',
]

// Bölge ilerlemesine (1..6) göre eşya açılma ve ölçek çarpanları.
// 6. sütun (Bölge 6) her eşyada 1'dir ve BATTLE_DROP_TABLE referansına birebir eşittir.
const ITEM_REGION_SCALE: Record<WildDrop, readonly [number, number, number, number, number, number]> = {
  pokeball: [1, 1, 1, 1, 1, 1],
  greatball: [0, 0.65, 0.85, 1, 1, 1],
  ultraball: [0, 0, 0.45, 0.7, 0.9, 1],
  potion: [1, 1, 1, 1, 1, 1],
  superPotion: [0, 0.65, 0.85, 1, 1, 1],
  hyperPotion: [0, 0, 0.45, 0.7, 0.9, 1],
  revive: [0, 0.5, 0.75, 0.9, 1, 1],
  xpCandyS: [0.4, 0.75, 1, 1, 1, 1],
  xpCandyM: [0, 0.35, 0.7, 0.9, 1, 1],
  xpCandyL: [0, 0, 0.4, 0.7, 0.9, 1],
  summonShard: [0.7, 0.85, 1, 1, 1, 1],
  summonOrb: [0, 0, 0.4, 0.7, 0.9, 1],
  goldS: [1, 1, 1, 1, 1, 1],
  goldM: [0, 0.6, 0.85, 1, 1, 1],
  goldL: [0, 0, 0.45, 0.7, 0.9, 1],
}

// Kilitli üst kademe eşyaların payının bir kısmı bölgeye uygun alt kademeye aktarılır.
const ITEM_LOCKED_FALLBACK: Partial<Record<number, Partial<Record<WildDrop, { target: WildDrop; ratio: number }>>>> = {
  1: {
    greatball: { target: 'pokeball', ratio: 0.5 },
    ultraball: { target: 'pokeball', ratio: 0.35 },
    superPotion: { target: 'potion', ratio: 0.5 },
    hyperPotion: { target: 'potion', ratio: 0.35 },
    revive: { target: 'potion', ratio: 0.5 },
    xpCandyM: { target: 'xpCandyS', ratio: 0.15 },
    xpCandyL: { target: 'xpCandyS', ratio: 0.1 },
    summonOrb: { target: 'summonShard', ratio: 0.6 },
    goldM: { target: 'goldS', ratio: 0.5 },
    goldL: { target: 'goldS', ratio: 0.35 },
  },
  2: {
    ultraball: { target: 'greatball', ratio: 0.5 },
    hyperPotion: { target: 'superPotion', ratio: 0.5 },
    xpCandyL: { target: 'xpCandyM', ratio: 0.25 },
    summonOrb: { target: 'summonShard', ratio: 0.6 },
    goldL: { target: 'goldM', ratio: 0.5 },
  },
}

function normalizeRegionOrder(regionOrder?: number): number {
  if (typeof regionOrder !== 'number' || !Number.isFinite(regionOrder)) {
    return MAX_DROP_REGION_ORDER
  }
  return Math.max(MIN_DROP_REGION_ORDER, Math.min(MAX_DROP_REGION_ORDER, Math.round(regionOrder)))
}

/**
 * Savaşan/öldüren Pokémon ile yenilen rakip arasındaki seviye farkına göre genel drop çarpanını döndürür.
 * Düşük seviye haritalarda kolay drop farm'ını engellemek için 4+ seviye üstünlükte kademeli azalır.
 */
export function dropLevelGapMultiplier(attackerLevel?: number, foeLevel?: number): number {
  if (
    typeof attackerLevel !== 'number' ||
    typeof foeLevel !== 'number' ||
    !Number.isFinite(attackerLevel) ||
    !Number.isFinite(foeLevel)
  ) {
    return 1
  }
  const gap = attackerLevel - foeLevel
  if (gap <= 3) return 1
  if (gap <= 6) return 0.75
  if (gap <= 9) return 0.5
  if (gap <= 13) return 0.25
  return 0.1
}

/**
 * Yalnızca savaşa katılan veya son vuruşta aktif olan oyuncu Pokémon'ları arasından
 * en yüksek seviyeyi döndürür (yedekteki Pokémon'lar ceza yaratmaz; swap-cheese önlenir).
 */
export function resolveDropAttackerLevel(
  team: readonly Pick<PokemonInstance, 'uid' | 'level'>[],
  participantUids: ReadonlySet<string>,
  activeUid?: string,
): number {
  const levels: number[] = []
  for (const mon of team) {
    if (participantUids.has(mon.uid) || (activeUid && mon.uid === activeUid)) {
      levels.push(mon.level)
    }
  }
  if (levels.length > 0) return Math.max(...levels)
  return team[0]?.level ?? 1
}

export function dropRegionUnlockHint(regionOrder: number): string {
  const order = normalizeRegionOrder(regionOrder)
  if (order === 1) {
    return 'Bölge 1 havuzu: Orta XP Şekeri 2. bölgede, Seviye Şekeri ve üst kademe eşyalar 3. bölgede açılır.'
  }
  if (order === 2) {
    return 'Bölge 2 havuzu: Seviye Şekeri, Ultra Ball, Hyper Potion ve Özel Çağırma Küresi 3. bölgede açılır.'
  }
  if (order < MAX_DROP_REGION_ORDER) {
    return `Bölge ${order} havuzu: Tüm kademeler açık; sonraki bölgelerde üst kademe oranları yükselir.`
  }
  return 'Bölge 6 havuzu: Tüm üst kademe ganimet oranları maksimum seviyede.'
}

export function getBattleDropTable(
  context: BattleDropContext,
  options?: Pick<BattleDropOptions, 'regionOrder' | 'attackerLevel' | 'foeLevel' | 'rematch' | 'bonusMult'>,
): readonly BattleDropRate[] {
  const regionOrder = normalizeRegionOrder(options?.regionOrder)
  const levelMult = dropLevelGapMultiplier(options?.attackerLevel, options?.foeLevel)
  const rematch = options?.rematch === true
  const rematchMult = rematch ? REMATCH_DROP_MULTIPLIER : 1
  const bonusMult = typeof options?.bonusMult === 'number' && Number.isFinite(options.bonusMult) && options.bonusMult > 0 ? options.bonusMult : 1
  if (regionOrder === MAX_DROP_REGION_ORDER && levelMult === 1 && !rematch && bonusMult === 1) {
    return BATTLE_DROP_TABLE[context]
  }

  const acc = new Map<WildDrop, number>()
  const fallbacks = ITEM_LOCKED_FALLBACK[regionOrder]
  for (const entry of BATTLE_DROP_TABLE[context]) {
    if (rematch && (entry.item === 'xpCandyL' || entry.item === 'summonOrb')) continue
    const scale = ITEM_REGION_SCALE[entry.item][regionOrder - 1]
    if (scale > 0) {
      acc.set(entry.item, (acc.get(entry.item) ?? 0) + entry.chance * scale)
    } else {
      const fallback = fallbacks?.[entry.item]
      if (fallback) {
        acc.set(fallback.target, (acc.get(fallback.target) ?? 0) + entry.chance * fallback.ratio)
      }
    }
  }

  const entries = DROP_ITEM_ORDER
    .map(item => ({ item, chance: acc.get(item) ?? 0 }))
    .filter(entry => entry.chance > 0)

  if (context === 'boss' && !rematch) {
    const rawSum = entries.reduce((sum, entry) => sum + entry.chance, 0)
    if (rawSum > 0) {
      for (const entry of entries) entry.chance = entry.chance / rawSum
    }
  }

  const totalMult = levelMult * rematchMult * bonusMult
  const factor = totalMult === 1 ? 10_000 : 1_000_000
  const scaled = entries
    .map(entry => ({
      item: entry.item,
      chance: Math.round(entry.chance * totalMult * factor) / factor,
    }))
    .filter(entry => entry.chance > 0)

  if (context === 'boss' && !rematch && levelMult === 1 && bonusMult === 1 && scaled.length > 0) {
    const roundedSum = Math.round(scaled.reduce((sum, entry) => sum + entry.chance, 0) * factor) / factor
    const diff = Math.round((1 - roundedSum) * factor) / factor
    if (diff !== 0) {
      let largestIdx = 0
      for (let i = 1; i < scaled.length; i++) {
        if (scaled[i].chance > scaled[largestIdx].chance) largestIdx = i
      }
      scaled[largestIdx].chance = Math.round((scaled[largestIdx].chance + diff) * factor) / factor
    }
  }

  return scaled
}

export function battleDropContext(
  kind: RpgEncounterContext['kind'],
  options?: { fromShrine?: boolean },
): BattleDropContext {
  if (kind === 'wild') return options?.fromShrine ? 'shrine' : 'wild'
  return kind
}

export function formatDropPercent(chance: number): string {
  const pct = Number((chance * 100).toFixed(2))
  return `%${String(pct).replace('.', ',')}`
}

export function battleDrop(
  kind: RpgEncounterContext['kind'],
  enabled: boolean,
  random = Math.random,
  options?: BattleDropOptions,
): WildDrop | null {
  if (!enabled) return null
  const table = getBattleDropTable(battleDropContext(kind, options), options)
  const roll = random()
  let cursor = 0
  for (const entry of table) {
    // Ondalık toplama kaymasını önle.
    cursor = Math.round((cursor + entry.chance) * 1_000_000) / 1_000_000
    if (roll < cursor) return entry.item
  }
  return null
}

// Geriye dönük uyumluluk: eski çağrılar `battleDrop` üzerinden çalışır.
export function wildDrop(kind: RpgEncounterContext['kind'], enabled: boolean, random = Math.random): WildDrop | null {
  return battleDrop(kind, enabled, random)
}

type Supply = 'pokeball' | 'greatball' | 'ultraball' | 'masterball' | 'potion' | 'superPotion' | 'hyperPotion' | 'revive'
  | 'xpCandyS' | 'xpCandyM' | 'xpCandyL' | 'summonShard' | 'summonOrb'
export type Spent = Partial<Record<Supply, number>>

export function battleReceipt(initial: InventoryState, spent: Spent, before: PokemonInstance[], after: PokemonInstance[],
  drop: ReturnType<typeof wildDrop> = null, goldMultiplier = 1) {
  const lines: string[] = []
  const itemDrop = drop && !isGoldDrop(drop) ? drop : null
  const keys = new Set(Object.keys(spent) as Supply[])
  if (itemDrop) keys.add(itemDrop)
  for (const key of keys) {
    const count = spent[key] ?? 0
    const added = key === itemDrop ? 1 : 0
    const change = [count ? '−' + count : '', added ? '+1' : ''].filter(Boolean).join(' ')
    lines.push(`${itemDisplayName(key)} ${change} · Çantada ${initial[key] - count + added}`)
  }
  if (isGoldDrop(drop)) {
    lines.push(`${GOLD_DROP_LABEL[drop]} +${GOLD_DROP_AMOUNT[drop] * goldMultiplier} Altın`)
  }
  for (const mon of after) {
    const source = before.find(m => m.uid === mon.uid)
    const used = mon.moves.reduce((sum, move) => {
      const old = source?.moves.find(m => m.id === move.id)
      return sum + (old ? Math.max(0, old.pp - move.pp) : 0)
    }, 0)
    if (used) lines.push(`${mon.name} −${used} PP`)
  }
  return lines.join(' · ')
}

/** Harita bildirim şeridi için özlü savaş özeti: gerekli bilgiyi korur, satır taşmasını önler. */
export function compactBattleReceipt(
  initial: InventoryState,
  spent: Spent,
  before: PokemonInstance[],
  after: PokemonInstance[],
  drop: ReturnType<typeof wildDrop> = null,
  goldMultiplier = 1,
) {
  const parts: string[] = []
  const itemDrop = drop && !isGoldDrop(drop) ? drop : null
  const keys = new Set(Object.keys(spent) as Supply[])
  if (itemDrop) keys.add(itemDrop)
  for (const key of keys) {
    const count = spent[key] ?? 0
    const added = key === itemDrop ? 1 : 0
    if (!count && !added) continue
    const delta = [count ? `−${count}` : '', added ? '+1' : ''].filter(Boolean).join('/')
    const remaining = Math.max(0, (initial[key] ?? 0) - count + added)
    parts.push(`${itemDisplayName(key)} ${delta} (${remaining})`)
  }
  if (isGoldDrop(drop)) {
    parts.push(`+${GOLD_DROP_AMOUNT[drop] * goldMultiplier} G`)
  }
  let totalPpUsed = 0
  let ppActorName = ''
  let ppActors = 0
  for (const mon of after) {
    const source = before.find(m => m.uid === mon.uid)
    const used = mon.moves.reduce((sum, move) => {
      const old = source?.moves.find(m => m.id === move.id)
      return sum + (old ? Math.max(0, old.pp - move.pp) : 0)
    }, 0)
    if (used > 0) {
      totalPpUsed += used
      ppActorName = mon.name
      ppActors += 1
    }
  }
  if (totalPpUsed > 0) {
    parts.push(ppActors === 1 ? `${ppActorName} −${totalPpUsed} PP` : `Takım −${totalPpUsed} PP`)
  }
  return parts.join(' · ')
}
