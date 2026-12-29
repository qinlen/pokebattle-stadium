import type { EncounterTier, PokemonType } from '../types/battle'

export const GACHA_PITY_LIMIT = 60
export const GACHA_CRYSTAL_COST = 1
export const GACHA_ORB_COST = 1
export const GACHA_GOLD_COST = 1800
export const GACHA_GOLD_TEN_COST = 16500
export const GACHA_STORAGE_KEY = 'pokebattle.gacha.v1'

export interface GachaState {
  pulls: number
  pity: number
  trialPity?: number
  lastDailyDate?: string
  // Kader İpliği: yalnızca garanti anında türü öne alır, normal çekiliş oranını değiştirmez.
  pinnedType?: PokemonType | null
}

export interface GachaCost {
  kind: 'crystal' | 'gold' | 'orb'
  amount: number
}

const DAILY_WINDOW_MS = 12 * 60 * 60 * 1000

export function dailyWindowStart(now: Date) {
  return Math.floor(now.getTime() / DAILY_WINDOW_MS) * DAILY_WINDOW_MS
}

export function nextDailyReset(now: Date) {
  return new Date(dailyWindowStart(now) + DAILY_WINDOW_MS)
}

export function dailyAvailable(state: GachaState, now: Date) {
  return Number.isFinite(now.getTime()) && (!state.lastDailyDate || Date.parse(state.lastDailyDate) < dailyWindowStart(now))
}

export function claimDaily(state: GachaState, payment: GachaCost['kind'], trial: boolean, count: 1 | 10, now: Date) {
  if (payment !== 'gold' || trial || count !== 1 || !dailyAvailable(state, now)) return null
  return { ...state, lastDailyDate: new Date(dailyWindowStart(now)).toISOString() }
}

export const GACHA_RARITY_WEIGHTS: Record<EncounterTier, number> = {
  Common: 55,
  Uncommon: 25,
  Rare: 16,
  Epic: 3,
  Legendary: 1,
}

// Kristal çağırma: Yaygın yok, Destansı ve Efsanevi belirgin şekilde daha yüksek.
export const GACHA_CRYSTAL_WEIGHTS: Record<EncounterTier, number> = {
  Common: 0, Uncommon: 35, Rare: 45, Epic: 15, Legendary: 5,
}

// Özel Küre çağırma: Yaygın yok, Kristale göre daha az Seyrek ve daha yüksek Destansı/Efsanevi.
export const GACHA_ORB_WEIGHTS: Record<EncounterTier, number> = {
  Common: 0, Uncommon: 20, Rare: 48, Epic: 24, Legendary: 8,
}

export type SummonBoosts = Record<string, number>

// Kademe toplamı da aynı oranda değişir. Böylece tür ve nadirlik bonusları çarpılmaz.
export function weightBoost(boosts: SummonBoosts, speciesId?: string, tier?: string) {
  return Math.max(1, boosts['species:' + speciesId] ?? 1, boosts['rarity:' + tier] ?? 1)
}

export function adjustedPool<T extends SummonCandidate>(pool: T[], boosts: SummonBoosts) {
  if (!Object.keys(boosts).length) return pool
  return pool.map(mon => {
    const factor = weightBoost(boosts, mon.speciesId, mon.rarity)
    return { ...mon, baseWeight: weightOf(mon, 'gold'), baseCrystal: weightOf(mon, 'crystal'),
      summonWeight: weightOf(mon, 'gold') * factor, crystalWeight: weightOf(mon, 'crystal') * factor }
  })
}

function bannerWeights(payment: GachaCost['kind'], pool?: SummonCandidate[]): Record<EncounterTier, number> {
  if (pool?.[0]?.baseWeight) {
    const weights = { ...bannerWeights(payment) }
    for (const tier of RARITY_ORDER) {
      const members = pool.filter(m => m.rarity === tier)
      const base = members.reduce((sum,m) => sum + (payment === 'gold' ? m.baseWeight! : m.baseCrystal!), 0)
      if (base) weights[tier] *= totalWeightOf(members, payment) / base
    }
    return weights
  }
  if (payment === 'orb') return GACHA_ORB_WEIGHTS
  if (payment === 'crystal') return GACHA_CRYSTAL_WEIGHTS
  return GACHA_RARITY_WEIGHTS
}

export interface GachaOdds {
  rarity: EncounterTier
  label: string
  percent: number
}

const RARITY_ORDER: Array<EncounterTier> = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary']

export function rarityOdds(payment: GachaCost['kind'] = 'gold', pool?: SummonCandidate[]): GachaOdds[] {
  const weights = bannerWeights(payment, pool)
  const total = RARITY_ORDER.reduce((sum, rarity) => sum + weights[rarity], 0)
  return RARITY_ORDER.map((rarity) => ({
    rarity,
    label: rarityStyle(rarity).label,
    percent: (weights[rarity] * 100) / total,
  }))
}

const EMPTY_STATE: GachaState = { pulls: 0, pity: 0 }

export function normalizeGachaState(raw: unknown): GachaState {
  const parsed = (raw && typeof raw === 'object' ? raw : {}) as Partial<GachaState>
  const state: GachaState = {
    pulls: Math.max(0, Math.floor(Number(parsed.pulls) || 0)),
    pity: Math.max(0, Math.min(GACHA_PITY_LIMIT - 1, Math.floor(Number(parsed.pity) || 0))),
  }
  if (parsed.trialPity != null) state.trialPity = Math.max(0, Math.min(GACHA_PITY_LIMIT - 1, Math.floor(Number(parsed.trialPity) || 0)))
  const day = parsed.lastDailyDate
  // Saat içermeyen eski kayıtlar o günün ilk UTC hakkını kullanmış sayılır.
  if (typeof day === 'string' && /^\d{4}-\d{2}-\d{2}(?:T(?:00|12):00:00\.000Z)?$/.test(day)) {
    const date = new Date(day)
    if (Number.isFinite(date.getTime()) && date.toISOString().startsWith(day)) state.lastDailyDate = date.toISOString()
  }
  if (typeof parsed.pinnedType === 'string') state.pinnedType = parsed.pinnedType as PokemonType
  return state
}

export function loadGachaState(): GachaState {
  if (typeof localStorage === 'undefined') return { ...EMPTY_STATE }
  try {
    const raw = localStorage.getItem(GACHA_STORAGE_KEY)
    if (!raw) return { ...EMPTY_STATE }
    return normalizeGachaState(JSON.parse(raw))
  } catch {
    return { ...EMPTY_STATE }
  }
}

export function saveGachaState(state: GachaState) {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(GACHA_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Depolama kapalıysa sayaç yalnızca oturum boyunca yaşar.
  }
}

export function gachaGoldPrice(count: 1 | 10 = 1): number {
  return count === 10 ? GACHA_GOLD_TEN_COST : count * GACHA_GOLD_COST
}

export function gachaCost(
  inventory: { evoCrystal: number; gold: number; summonOrb?: number },
  payment?: GachaCost['kind'],
  count: 1 | 10 = 1,
): GachaCost | null {
  const orbs = count * GACHA_ORB_COST
  const crystals = count * GACHA_CRYSTAL_COST
  const gold = gachaGoldPrice(count)
  if (payment === 'orb') {
    return (inventory.summonOrb ?? 0) >= orbs ? { kind: 'orb', amount: orbs } : null
  }
  if (payment !== 'gold' && inventory.evoCrystal >= crystals) return { kind: 'crystal', amount: crystals }
  if (payment !== 'crystal' && inventory.gold >= gold) return { kind: 'gold', amount: gold }
  return null
}

// İplik doluluğu: 0–1 arası, garanti anına yaklaştıkça kalınlaşır.
export function threadFill(pity: number): number {
  return Math.max(0, Math.min(1, pity / GACHA_PITY_LIMIT))
}

export function threadLabel(pity: number, pinnedType?: PokemonType | null): string {
  const remaining = Math.max(0, GACHA_PITY_LIMIT - pity)
  const base = remaining === 1 ? 'İplik gergin: sıradaki çekiliş garantili' : `Garantiye ${remaining} çekiliş`
  return pinnedType ? `${base} · ${pinnedType} öne alınır` : base
}

export function guaranteedPool<T extends { rarity?: string; types?: PokemonType[] }>(pool: T[], state: GachaState) {
  const legends = pool.filter(entry => entry.rarity === 'Legendary')
  const pin = state.pinnedType
  const matches = pin ? legends.filter(entry => entry.types?.includes(pin)) : []
  return matches.length ? matches : legends.length ? legends : pool
}

type SummonCandidate = { baseWeight?: number; baseCrystal?: number; speciesId?: string; rarity?: string; types?: PokemonType[]; summonWeight?: number; crystalWeight?: number }

function weightOf(entry: SummonCandidate, payment: GachaCost['kind']) {
  return (payment !== 'gold' ? entry.crystalWeight : undefined) ?? entry.summonWeight ?? 1
}

function totalWeightOf(entries: SummonCandidate[], payment: GachaCost['kind']) {
  return entries.reduce((total, entry) => total + weightOf(entry, payment), 0)
}

export function speciesShare(entries: SummonCandidate[], entry: SummonCandidate, payment: GachaCost['kind'] = 'gold') {
  return weightOf(entry, payment) / totalWeightOf(entries, payment)
}

export function pickSpecies<T extends SummonCandidate>(entries: T[], rng: () => number, payment: GachaCost['kind']): T {
  let roll = rng() * totalWeightOf(entries, payment)
  for (const entry of entries) {
    roll -= weightOf(entry, payment)
    if (roll < 0) return entry
  }
  return entries[entries.length - 1]
}

export function rollGacha<T extends SummonCandidate>(
  pool: T[],
  state: GachaState,
  rng: () => number = Math.random,
  payment: GachaCost['kind'] = 'gold',
  trial = false,
): { pick: T; guaranteed: boolean; state: GachaState } {
  const progress = trial ? state.trialPity ?? 0 : state.pity
  const guaranteed = progress + 1 >= GACHA_PITY_LIMIT
  const source = guaranteed ? guaranteedPool(pool, state) : pool
  let pick: T
  if (guaranteed) {
    pick = pickSpecies(source, rng, payment)
  } else {
    const weights = bannerWeights(payment, pool)
    const buckets = RARITY_ORDER
      .filter(rarity => weights[rarity] > 0)
      .map((rarity) => ({ rarity, entries: pool.filter((entry) => entry.rarity === rarity || (rarity === 'Common' && entry.rarity === 'Standard')) }))
      .filter((bucket) => bucket.entries.length > 0)
    if (buckets.length === 0) {
      pick = pickSpecies(pool, rng, payment)
    } else {
      const totalWeight = buckets.reduce((sum, bucket) => sum + weights[bucket.rarity], 0)
      let roll = rng() * totalWeight
      let chosen = buckets[buckets.length - 1]
      for (const bucket of buckets) {
        roll -= weights[bucket.rarity]
        if (roll < 0) {
          chosen = bucket
          break
        }
      }
      pick = pickSpecies(chosen.entries, rng, payment)
    }
  }
  const pity = guaranteed || pick.rarity === 'Legendary' ? 0 : progress + 1
  const next = trial ? { ...state, trialPity: pity } : { ...state, pulls: state.pulls + 1, pity }
  return { pick, guaranteed, state: next }
}

export function rarityStyle(rarity?: string): { label: string; color: string; bg: string; border: string } {
  switch (rarity) {
    case 'Legendary':
      return { label: 'Efsanevi', color: '#7c2d12', bg: '#fde68a', border: '#f59e0b' }
    case 'Epic':
      return { label: 'Destansı', color: '#5b21b6', bg: '#ede9fe', border: '#8b5cf6' }
    case 'Uncommon':
      return { label: 'Seyrek', color: '#065f46', bg: '#d1fae5', border: '#059669' }
    case 'Rare':
      return { label: 'Nadir', color: '#1e3a8a', bg: '#dbeafe', border: '#3b82f6' }
    default:
      return { label: 'Yaygın', color: '#334155', bg: '#e2e8f0', border: '#94a3b8' }
  }
}
