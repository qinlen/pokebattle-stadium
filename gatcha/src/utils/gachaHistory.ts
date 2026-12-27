import type { BaseStats, EncounterTier, PokemonType } from '../types/battle'
import { ivQuality } from './pokemonStats'

export type GachaBannerKind = 'daily' | 'gold' | 'crystal' | 'orb'

export interface GachaHistoryEntry {
  id: string
  pullSeq: number
  createdAt: string
  banner: GachaBannerKind
  payment: 'gold' | 'crystal' | 'orb'
  isDaily: boolean
  batchSize: 1 | 10
  speciesId: string
  rarity: EncounterTier
  shiny: boolean
  guaranteed: boolean
  pityBefore: number
  pityAfter: number
  pinnedType?: PokemonType | null
  ivs: BaseStats
  ivPercent: number
}

export interface GachaHistoryStats {
  totalPulls: number
  legendaryCount: number
  epicCount: number
  rareCount: number
  shinyCount: number
  guaranteedCount: number
  byBanner: Record<GachaBannerKind, number>
}

export interface GachaHistoryPage {
  total: number
  filteredTotal: number
  items: GachaHistoryEntry[]
  stats: GachaHistoryStats
}

export interface GachaHistoryFilter {
  banner?: GachaBannerKind | 'all'
  rarity?: EncounterTier | 'all'
  shinyOnly?: boolean
}

export const GACHA_HISTORY_STORAGE_KEY = 'pokebattle.gacha.history.v1'
export const GACHA_HISTORY_MAX_LOCAL = 500

const VALID_BANNERS = new Set<GachaBannerKind>(['daily', 'gold', 'crystal', 'orb'])
const VALID_PAYMENTS = new Set<'gold' | 'crystal' | 'orb'>(['gold', 'crystal', 'orb'])
const VALID_RARITIES = new Set<EncounterTier>(['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'])

function clampIv(val: unknown): number {
  const n = Number(val)
  if (!Number.isFinite(n)) return 0
  return Math.max(0, Math.min(31, Math.floor(n)))
}

export function normalizeGachaHistoryEntry(raw: unknown, fallbackSeq = 1): GachaHistoryEntry | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const speciesId = typeof r.speciesId === 'string' && r.speciesId.trim() ? r.speciesId.trim() : ''
  if (!speciesId) return null

  const payment = VALID_PAYMENTS.has(r.payment as 'gold' | 'crystal' | 'orb')
    ? (r.payment as 'gold' | 'crystal' | 'orb')
    : 'gold'
  const isDaily = Boolean(r.isDaily) || r.banner === 'daily'
  const banner: GachaBannerKind = VALID_BANNERS.has(r.banner as GachaBannerKind)
    ? (r.banner as GachaBannerKind)
    : isDaily ? 'daily' : payment
  const rarity: EncounterTier = VALID_RARITIES.has(r.rarity as EncounterTier)
    ? (r.rarity as EncounterTier)
    : 'Common'

  const rawIvs = (r.ivs && typeof r.ivs === 'object' ? r.ivs : {}) as Record<string, unknown>
  const ivs: BaseStats = {
    hp: clampIv(rawIvs.hp),
    atk: clampIv(rawIvs.atk),
    def: clampIv(rawIvs.def),
    spa: clampIv(rawIvs.spa),
    spd: clampIv(rawIvs.spd),
    spe: clampIv(rawIvs.spe),
  }
  const computedPct = ivQuality(ivs).percent
  const ivPercent = Number.isFinite(Number(r.ivPercent))
    ? Math.max(0, Math.min(100, Math.round(Number(r.ivPercent))))
    : computedPct

  const pullSeq = Number.isSafeInteger(Number(r.pullSeq)) && Number(r.pullSeq) >= 1
    ? Number(r.pullSeq)
    : Math.max(1, fallbackSeq)

  const createdAt = typeof r.createdAt === 'string' && Number.isFinite(Date.parse(r.createdAt))
    ? r.createdAt
    : new Date().toISOString()

  const id = typeof r.id === 'string' && r.id
    ? r.id
    : `local-${pullSeq}-${speciesId}-${createdAt}`

  return {
    id,
    pullSeq,
    createdAt,
    banner,
    payment,
    isDaily,
    batchSize: Number(r.batchSize) === 10 ? 10 : 1,
    speciesId,
    rarity,
    shiny: Boolean(r.shiny),
    guaranteed: Boolean(r.guaranteed),
    pityBefore: Math.max(0, Math.min(59, Math.floor(Number(r.pityBefore) || 0))),
    pityAfter: Math.max(0, Math.min(59, Math.floor(Number(r.pityAfter) || 0))),
    pinnedType: typeof r.pinnedType === 'string' && r.pinnedType ? (r.pinnedType as PokemonType) : null,
    ivs,
    ivPercent,
  }
}

/** Keeps entries sorted newest -> oldest and capped cleanly for local persistence. */
export function restoreGachaHistory(raw: unknown): GachaHistoryEntry[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const out: GachaHistoryEntry[] = []
  for (let i = 0; i < raw.length; i += 1) {
    const entry = normalizeGachaHistoryEntry(raw[i], raw.length - i)
    if (!entry || seen.has(entry.id)) continue
    seen.add(entry.id)
    out.push(entry)
  }
  return sortGachaHistoryNewestFirst(out).slice(0, GACHA_HISTORY_MAX_LOCAL)
}

export function sortGachaHistoryNewestFirst(entries: readonly GachaHistoryEntry[]): GachaHistoryEntry[] {
  return [...entries].sort((a, b) => {
    const seqDiff = b.pullSeq - a.pullSeq
    if (seqDiff !== 0) return seqDiff
    const timeDiff = Date.parse(b.createdAt) - Date.parse(a.createdAt)
    if (timeDiff !== 0) return timeDiff
    return b.id.localeCompare(a.id)
  })
}

export function prependGachaHistory(
  existing: readonly GachaHistoryEntry[],
  added: readonly GachaHistoryEntry[],
): GachaHistoryEntry[] {
  const map = new Map<string, GachaHistoryEntry>()
  for (const item of added) map.set(item.id, item)
  for (const item of existing) {
    if (!map.has(item.id)) map.set(item.id, item)
  }
  return sortGachaHistoryNewestFirst(Array.from(map.values())).slice(0, GACHA_HISTORY_MAX_LOCAL)
}

export function loadLocalGachaHistory(): GachaHistoryEntry[] {
  if (typeof localStorage === 'undefined') return []
  try {
    const raw = localStorage.getItem(GACHA_HISTORY_STORAGE_KEY)
    if (!raw) return []
    return restoreGachaHistory(JSON.parse(raw))
  } catch {
    return []
  }
}

export function saveLocalGachaHistory(entries: readonly GachaHistoryEntry[]): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(GACHA_HISTORY_STORAGE_KEY, JSON.stringify(entries.slice(0, GACHA_HISTORY_MAX_LOCAL)))
  } catch {
    // ignore storage quota errors
  }
}

export function computeGachaHistoryStats(entries: readonly GachaHistoryEntry[]): GachaHistoryStats {
  const byBanner: Record<GachaBannerKind, number> = { daily: 0, gold: 0, crystal: 0, orb: 0 }
  let legendaryCount = 0
  let epicCount = 0
  let rareCount = 0
  let shinyCount = 0
  let guaranteedCount = 0
  for (const e of entries) {
    byBanner[e.banner] = (byBanner[e.banner] ?? 0) + 1
    if (e.rarity === 'Legendary') legendaryCount += 1
    else if (e.rarity === 'Epic') epicCount += 1
    else if (e.rarity === 'Rare') rareCount += 1
    if (e.shiny) shinyCount += 1
    if (e.guaranteed) guaranteedCount += 1
  }
  return {
    totalPulls: entries.length,
    legendaryCount,
    epicCount,
    rareCount,
    shinyCount,
    guaranteedCount,
    byBanner,
  }
}

export function queryLocalGachaHistory(
  entries: readonly GachaHistoryEntry[],
  filter: GachaHistoryFilter = {},
  limit = 10,
  offset = 0,
): GachaHistoryPage {
  const ordered = sortGachaHistoryNewestFirst(entries)
  const stats = computeGachaHistoryStats(ordered)
  const filtered = ordered.filter((item) => {
    if (filter.banner && filter.banner !== 'all' && item.banner !== filter.banner) return false
    if (filter.rarity && filter.rarity !== 'all' && item.rarity !== filter.rarity) return false
    if (filter.shinyOnly && !item.shiny) return false
    return true
  })
  return {
    total: ordered.length,
    filteredTotal: filtered.length,
    items: filtered.slice(offset, offset + limit),
    stats,
  }
}
