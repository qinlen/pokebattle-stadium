import type { EncounterTier, PokemonInstance, PokemonType } from '../types/battle'
import type { InventoryState } from '../types/rpg'
import type { GachaState } from '../utils/gacha'
import {
  normalizeGachaHistoryEntry,
  type GachaBannerKind,
  type GachaHistoryEntry,
  type GachaHistoryPage,
} from '../utils/gachaHistory'
import type { ServerSummonGrant } from '../utils/gachaPool'
import { SAVE_KEY, SAVE_SCHEMA_VERSION, type PersistedRpg } from '../utils/saveSchema'
import { trainerLevelProgress } from '../utils/trainerProfile'
import { normalizeTrainerName } from '../utils/trainerName'
import { PARTY_LIMIT, PC_LIMIT, validRoster } from '../utils/roster'
import { supabase } from './supabaseClient'

export type SaveSlotNumber = 1 | 2 | 3
export const SAVE_SLOTS: SaveSlotNumber[] = [1, 2, 3]
export const SAVE_OWNER_KEY = 'pokebattle.save.owner'
export const ACTIVE_SLOT_KEY = 'pokebattle.save.slot'
const PENDING_REVISION_KEY = 'pokebattle.save.pending'

export type CloudSyncStatus = 'idle' | 'syncing' | 'saved' | 'offline' | 'conflict' | 'error'

export interface CloudSaveSummary {
  trainerName: string
  trainerLevel: number
  badgesCount: number
  regionId: string
  playtimeMs: number
  partySpecies: string[]
  avatarSpeciesId?: string
}

export interface CloudSaveSlot {
  slot: SaveSlotNumber
  revision: number
  schemaVersion: number
  updatedAt: string
  summary: CloudSaveSummary
  isFlagged?: boolean
  flagReason?: string | null
  saveData?: PersistedRpg
}

export interface LeaderboardEntry {
  userId: string
  slot: SaveSlotNumber
  username: string
  trainerName: string
  avatarSpeciesId: string | null
  trainerLevel: number
  careerScore: number
  badgesCount: number
  pokedexCaught: number
  towerBestFloor: number
  totalWins: number
  playtimeMs: number
  isVerified: boolean
  updatedAt: string
}

export type SaveCloudResult =
  | { ok: true; revision: number; updatedAt: string; isFlagged?: boolean; inventory?: InventoryState; gacha?: GachaState }
  | { ok: false; conflict: true; remote: CloudSaveSlot }
  | { ok: false; conflict: false; rejected: true; flagged: boolean; code: string; error: string }
  | { ok: false; conflict: false; rejected?: false; offline: boolean; error: string }

export type ServerEconomyResult =
  | { ok: true; inventory: InventoryState; revision: number; updatedAt: string; totalCost?: number; earnedGold?: number; salesTotal?: number }
  | { ok: false; error: string; offline: boolean }

export type ServerGachaPullResult =
  | {
      ok: true
      pulls: ServerSummonGrant[]
      pullLogs: GachaHistoryEntry[]
      inventory: InventoryState
      gacha: GachaState
      revision: number
      updatedAt: string
      nowMs: number
    }
  | { ok: false; error: string; offline: boolean }

export function readSaveOwner(): string | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(SAVE_OWNER_KEY)
  } catch {
    return null
  }
}

export function writeSaveOwner(userId: string | null): void {
  try {
    if (typeof localStorage === 'undefined') return
    if (userId) localStorage.setItem(SAVE_OWNER_KEY, userId)
    else localStorage.removeItem(SAVE_OWNER_KEY)
  } catch {
    // Depolama kapalıysa yoksay.
  }
}

export function readActiveSlot(): SaveSlotNumber {
  try {
    const raw = typeof localStorage === 'undefined' ? null : Number(localStorage.getItem(ACTIVE_SLOT_KEY))
    return raw === 2 || raw === 3 ? raw : 1
  } catch {
    return 1
  }
}

export function writeActiveSlot(slot: SaveSlotNumber): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(ACTIVE_SLOT_KEY, String(slot))
  } catch {
    // Depolama kapalıysa yoksay.
  }
}

interface PendingWrite {
  saveId: string
  revision: number
  sentIds?: string[]
}

function pendingWrite(saveId: string | undefined): PendingWrite | null {
  try {
    const pending = JSON.parse(localStorage.getItem(PENDING_REVISION_KEY) ?? 'null')
    return saveId && pending?.saveId === saveId && Number.isInteger(pending.revision) && pending.revision > 0
      ? pending : null
  } catch { return null }
}

// Yanıt kaybolursa bir sonraki yerel yazım önceki denemenin kimliğini korur.
export function markPendingSave(saveId: string | undefined, revision: number | null, sentId?: string) {
  try {
    if (!saveId || !revision) {
      localStorage.removeItem(PENDING_REVISION_KEY)
      return
    }
    const prev = pendingWrite(saveId)
    if (prev?.revision === revision && !sentId) return
    const sentIds = sentId ? [...(prev?.revision === revision ? prev.sentIds ?? [] : []), sentId].slice(-8) : undefined
    localStorage.setItem(PENDING_REVISION_KEY, JSON.stringify({ saveId, revision, sentIds }))
  } catch { /* Yerel kayıt ayrı olarak yazılır. */ }
}

export function pendingRevision(saveId: string | undefined, remote?: CloudSaveSlot): number | null {
  const pending = pendingWrite(saveId)
  if (!pending) return null
  if (remote?.revision === pending.revision + 1 && remote.saveData?.saveId === saveId &&
      remote.saveData?.cloudWriteId && pending.sentIds?.includes(remote.saveData.cloudWriteId)) {
    return remote.revision
  }
  return pending.revision
}

export function hasPendingSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    return !!raw && !!pendingRevision(JSON.parse(raw).saveId)
  } catch { return true }
}

// Oturum veya slot değişiminde bekleyen yazımı yalnızca sahibi geri açabilsin.
function pendingKey(id: string, slot: SaveSlotNumber) {
  return `${PENDING_REVISION_KEY}.${id}.${slot}`
}

export function switchPendingSave(userId: string | null, slot: SaveSlotNumber) {
  const owner = readSaveOwner()
  const current = readActiveSlot()
  if (owner === userId && current === slot) return true
  try {
    const target = userId && localStorage.getItem(pendingKey(userId, slot))
    if (owner && hasPendingSave()) {
      const save = localStorage.getItem(SAVE_KEY)
      const pending = save && pendingWrite(JSON.parse(save).saveId)
      if (!save || !pending) return false
      localStorage.setItem(pendingKey(owner, current), JSON.stringify({ save, pending }))
      if (!target) {
        localStorage.removeItem(SAVE_KEY)
        localStorage.removeItem(PENDING_REVISION_KEY)
        localStorage.removeItem(SAVE_OWNER_KEY)
      }
    }
    if (target && userId) {
      const { save, pending } = JSON.parse(target)
      if (!pending?.saveId || JSON.parse(save)?.saveId !== pending.saveId ||
          !Number.isInteger(pending.revision) || pending.revision < 1) return false
      const writes = [
        [SAVE_OWNER_KEY, userId], [ACTIVE_SLOT_KEY, String(slot)],
        [PENDING_REVISION_KEY, JSON.stringify(pending)], [SAVE_KEY, save as string],
      ]
      const previous = writes.map(([key]) => localStorage.getItem(key))
      let completed = 0
      try {
        for (const [key, value] of writes) {
          localStorage.setItem(key, value)
          completed++
        }
      } catch {
        // Kota dolduğunda kayıt verisi ile sahibi birbirinden ayrılmasın.
        while (completed > 0) {
          const [key] = writes[--completed]
          const value = previous[completed]
          if (value === null) localStorage.removeItem(key)
          else localStorage.setItem(key, value)
        }
        return false
      }
      localStorage.removeItem(pendingKey(userId, slot))
    }
    return true
  } catch { return false }
}

export function conflictReason(local: PersistedRpg, remote: PersistedRpg) {
  if (remote.saveId && local.saveId !== remote.saveId) return 'slot_replaced'
  if ((remote.playtimeMs ?? 0) > (local.playtimeMs ?? 0) + 10_000) return 'playtime_regression'
  if ((remote.gacha?.pulls ?? 0) > (local.gacha?.pulls ?? 0)) return 'outdated_pulls'
  return null
}

export function extractSaveSummary(payload: PersistedRpg): CloudSaveSummary {
  const caughtCount = Object.values(payload.pokedex ?? {}).filter(status => status === 'caught').length
  const masteryCount = Object.values(payload.mastery ?? {}).reduce((sum, list) => sum + (Array.isArray(list) ? list.length : 0), 0)
  const completedQuests = Object.values(payload.journal?.entries ?? {}).filter(entry => entry.finished).length
  const trainerLevel = trainerLevelProgress({
    badges: payload.badges ?? [],
    defeatedNpcIds: payload.defeatedNpcIds ?? [],
    completedQuests,
    pokedexCaughtCount: caughtCount,
    masteredSpecies: 0,
    completedRegions: 0,
    masteryCount,
    towerBestFloor: payload.tower?.bestFloor ?? 0,
    eggsHatched: payload.eggsHatched ?? 0,
    fishingBestChain: payload.fishingBestChain ?? 0,
    totalWins: payload.trainerProfile?.totalWins ?? 0,
  }).level

  return {
    trainerName: payload.trainerName || 'Eğitmen',
    trainerLevel,
    badgesCount: payload.badges?.length ?? 0,
    regionId: payload.regionId,
    playtimeMs: payload.playtimeMs ?? 0,
    partySpecies: (payload.party ?? []).slice(0, PARTY_LIMIT).map(mon => mon.speciesId),
    avatarSpeciesId: payload.avatarSpeciesId,
  }
}

function normalizeSummary(raw: unknown): CloudSaveSummary {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Partial<CloudSaveSummary>
  return {
    trainerName: typeof s.trainerName === 'string' && s.trainerName ? s.trainerName : 'Eğitmen',
    trainerLevel: typeof s.trainerLevel === 'number' && Number.isFinite(s.trainerLevel) ? s.trainerLevel : 1,
    badgesCount: typeof s.badgesCount === 'number' && Number.isFinite(s.badgesCount) ? s.badgesCount : 0,
    regionId: typeof s.regionId === 'string' && s.regionId ? s.regionId : 'verdant-meadow',
    playtimeMs: typeof s.playtimeMs === 'number' && Number.isFinite(s.playtimeMs) ? s.playtimeMs : 0,
    partySpecies: Array.isArray(s.partySpecies) ? s.partySpecies.filter((id): id is string => typeof id === 'string').slice(0, 4) : [],
    avatarSpeciesId: typeof s.avatarSpeciesId === 'string' ? s.avatarSpeciesId : undefined,
  }
}

function isNetworkFailure(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true
  const msg = String((error as { message?: string })?.message ?? error ?? '').toLowerCase()
  return /failed to fetch|load failed|fetch failed|network|timeout|timed out|aborted|internet connection/.test(msg)
}

export async function listCloudSlots(userId: string): Promise<{ slots: CloudSaveSlot[]; error?: string; offline?: boolean }> {
  if (!supabase) return { slots: [], offline: true, error: 'Bulut servisi yapılandırılmamış.' }
  const { data, error } = await supabase
    .from('game_saves')
    .select('slot, revision, schema_version, updated_at, summary, is_flagged, flag_reason')
    .eq('user_id', userId)
    .order('slot', { ascending: true })
  if (error) {
    return { slots: [], offline: isNetworkFailure(error), error: error.message }
  }
  const slots: CloudSaveSlot[] = (data ?? []).map(row => ({
    slot: (row.slot === 2 || row.slot === 3 ? row.slot : 1) as SaveSlotNumber,
    revision: Number(row.revision) || 1,
    schemaVersion: Number(row.schema_version) || SAVE_SCHEMA_VERSION,
    updatedAt: String(row.updated_at),
    summary: normalizeSummary(row.summary),
    isFlagged: Boolean(row.is_flagged),
    flagReason: typeof row.flag_reason === 'string' ? row.flag_reason : null,
  }))
  return { slots }
}

export async function loadCloudSlot(userId: string, slot: SaveSlotNumber): Promise<CloudSaveSlot | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('game_saves')
    .select('slot, revision, schema_version, updated_at, summary, is_flagged, flag_reason, save_data')
    .eq('user_id', userId)
    .eq('slot', slot)
    .maybeSingle()
  if (error || !data) return null
  return {
    slot: (data.slot === 2 || data.slot === 3 ? data.slot : 1) as SaveSlotNumber,
    revision: Number(data.revision) || 1,
    schemaVersion: Number(data.schema_version) || SAVE_SCHEMA_VERSION,
    updatedAt: String(data.updated_at),
    summary: normalizeSummary(data.summary),
    isFlagged: Boolean(data.is_flagged),
    flagReason: typeof data.flag_reason === 'string' ? data.flag_reason : null,
    saveData: data.save_data as PersistedRpg,
  }
}

interface RpcSyncResponse {
  ok?: boolean
  conflict?: boolean
  rejected?: boolean
  flagged?: boolean
  code?: string
  reason?: string
  revision?: number
  updated_at?: string
  is_flagged?: boolean
  inventory?: InventoryState
  gacha?: GachaState
}

async function mapSyncRpcResult(
  userId: string,
  slot: SaveSlotNumber,
  data: unknown,
  error: { message?: string } | null,
): Promise<SaveCloudResult> {
  if (error) {
    return { ok: false, conflict: false, offline: isNetworkFailure(error), error: error.message ?? 'Bulut kaydı doğrulanamadı.' }
  }
  const res = (data && typeof data === 'object' ? data : {}) as RpcSyncResponse
  if (res.ok) {
    return {
      ok: true,
      revision: Number(res.revision) || 1,
      updatedAt: String(res.updated_at ?? new Date().toISOString()),
      isFlagged: Boolean(res.is_flagged),
      inventory: res.inventory,
      gacha: res.gacha,
    }
  }
  if (res.conflict) {
    const remote = await loadCloudSlot(userId, slot)
    if (!remote?.saveData) {
      return { ok: false, conflict: false, offline: res.reason !== 'slot_missing', error: res.reason ?? 'slot_unavailable' }
    }
    return { ok: false, conflict: true, remote }
  }
  if (res.rejected) {
    const code = typeof res.code === 'string' ? res.code : 'integrity_rejected'
    return {
      ok: false,
      conflict: false,
      rejected: true,
      flagged: Boolean(res.flagged),
      code,
      error: code,
    }
  }
  return {
    ok: false,
    conflict: false,
    offline: false,
    error: typeof res.reason === 'string' ? res.reason : 'Bulut kaydı güncellenemedi.',
  }
}

function rosterError(payload: PersistedRpg): SaveCloudResult | null {
  if (validRoster(payload.party, payload.pcBox)) return null
  const code = payload.pcBox?.length > PC_LIMIT ? 'pc_capacity' : 'invalid_party'
  return { ok: false, conflict: false, rejected: true, flagged: false, code, error: code }
}

export async function saveCloudSlot(
  userId: string,
  slot: SaveSlotNumber,
  payload: PersistedRpg,
  expectedRevision: number | null,
): Promise<SaveCloudResult> {
  const invalid = rosterError(payload)
  if (invalid) return invalid
  if (!supabase) return { ok: false, conflict: false, offline: true, error: 'Bulut servisi yapılandırılmamış.' }

  if (expectedRevision === null) {
    const { data, error } = await supabase.rpc('rpc_create_cloud_slot', {
      p_slot: slot,
      p_save_data: payload,
    }).abortSignal(AbortSignal.timeout?.(15000) ?? new AbortController().signal)
    const result = await mapSyncRpcResult(userId, slot, data, error)
    // Yanıt yolda kaybolmuşsa sadece aynı maceranın ilk yazımını onayla.
    if (!result.ok && payload.saveId && (result.conflict || error || (result.rejected && result.code === 'trainer_name_taken'))) {
      const slotData = result.conflict ? result.remote : await loadCloudSlot(userId, slot)
      if (slotData?.revision === 1 && slotData.saveData?.saveId === payload.saveId) {
        return { ok: true, revision: 1, updatedAt: slotData.updatedAt }
      }
    }
    return result
  }

  // Sekme istek sırasında kapanırsa sonraki açılışta yalnızca bu yazımı tanı.
  const pendingHere = () => readSaveOwner() === userId && readActiveSlot() === slot &&
    pendingRevision(payload.saveId) === expectedRevision
  if (payload.cloudWriteId && pendingHere()) markPendingSave(payload.saveId, expectedRevision, payload.cloudWriteId)
  const { data, error } = await supabase.rpc('rpc_sync_cloud_save', {
    p_slot: slot,
    p_expected_revision: expectedRevision,
    p_save_data: payload,
    p_force: false,
  }).abortSignal(AbortSignal.timeout?.(15000) ?? new AbortController().signal)
  const result = await mapSyncRpcResult(userId, slot, data, error)
  if (!result.ok && result.conflict) {
    const remote = result.remote
    if (remote.revision === expectedRevision + 1 && remote.saveData?.saveId === payload.saveId) {
      if (payload.cloudWriteId && remote.saveData?.cloudWriteId === payload.cloudWriteId) {
        return { ok: true, revision: remote.revision, updatedAt: remote.updatedAt, isFlagged: remote.isFlagged,
          inventory: remote.saveData.inventory, gacha: remote.saveData.gacha }
      }
      if (pendingHere() && pendingRevision(payload.saveId, remote) === remote.revision) {
        markPendingSave(payload.saveId, remote.revision)
        return saveCloudSlot(userId, slot, payload, remote.revision)
      }
    }
  }
  return result
}

// Kullanıcı seçimini yaptıktan sonra başka cihaz yeniden yazmış olabilir.
export async function forceSaveCloudSlot(
  userId: string,
  slot: SaveSlotNumber,
  payload: PersistedRpg,
  baseRevision: number,
): Promise<SaveCloudResult> {
  return saveCloudSlot(userId, slot, payload, baseRevision)
}

export async function deleteCloudSlot(userId: string, slot: SaveSlotNumber): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'Bulut servisi yapılandırılmamış.' }
  const { error } = await supabase
    .from('game_saves')
    .delete()
    .eq('user_id', userId)
    .eq('slot', slot)
  if (error) return { ok: false, error: error.message }
  try { localStorage.removeItem(pendingKey(userId, slot)) } catch { /* Depolama kapalı. */ }
  return { ok: true }
}

export async function checkTrainerNameAvailable(
  name: string,
  excludeSlot?: SaveSlotNumber,
): Promise<{ available: boolean; offline?: boolean }> {
  if (!supabase) return { available: true, offline: true }
  const cleaned = normalizeTrainerName(name)
  if (!cleaned) return { available: false }
  const { data, error } = await supabase.rpc('rpc_check_trainer_name', {
    p_name: cleaned,
    p_exclude_slot: excludeSlot ?? null,
  })
  if (error) return { available: true, offline: true }
  const res = (data && typeof data === 'object' ? data : {}) as { available?: boolean }
  if (typeof res.available !== 'boolean') return { available: true, offline: true }
  return { available: res.available }
}

// Level 2 — Server-Authoritative Economy & Gacha RPCs
export async function serverShopBuy(slot: SaveSlotNumber, itemKey: string, count = 1): Promise<ServerEconomyResult> {
  if (!supabase) return { ok: false, offline: true, error: 'Bulut servisi yapılandırılmamış.' }
  const { data, error } = await supabase.rpc('rpc_shop_buy', {
    p_slot: slot,
    p_item_key: itemKey,
    p_count: count,
  })
  if (error) return { ok: false, offline: isNetworkFailure(error), error: error.message }
  const res = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>
  if (!res.ok || !res.inventory) {
    return { ok: false, offline: false, error: String(res.error ?? 'purchase_failed') }
  }
  return {
    ok: true,
    inventory: res.inventory as InventoryState,
    revision: Number(res.revision) || 1,
    updatedAt: String(res.updated_at ?? new Date().toISOString()),
    totalCost: Number(res.total_cost) || 0,
  }
}

export async function serverShopSell(slot: SaveSlotNumber, itemKey: string, count = 1): Promise<ServerEconomyResult> {
  if (!supabase) return { ok: false, offline: true, error: 'Bulut servisi yapılandırılmamış.' }
  const { data, error } = await supabase.rpc('rpc_shop_sell', {
    p_slot: slot,
    p_item_key: itemKey,
    p_count: count,
  })
  if (error) return { ok: false, offline: isNetworkFailure(error), error: error.message }
  const res = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>
  if (!res.ok || !res.inventory) {
    return { ok: false, offline: false, error: String(res.error ?? 'sell_failed') }
  }
  return {
    ok: true,
    inventory: res.inventory as InventoryState,
    revision: Number(res.revision) || 1,
    updatedAt: String(res.updated_at ?? new Date().toISOString()),
    earnedGold: Number(res.earned_gold) || 0,
    salesTotal: Number(res.sales_total) || 0,
  }
}

export async function serverCraftSummonOrb(slot: SaveSlotNumber, amount = 1): Promise<ServerEconomyResult> {
  if (!supabase) return { ok: false, offline: true, error: 'Bulut servisi yapılandırılmamış.' }
  const { data, error } = await supabase.rpc('rpc_craft_summon_orb', {
    p_slot: slot,
    p_amount: amount,
  })
  if (error) return { ok: false, offline: isNetworkFailure(error), error: error.message }
  const res = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>
  if (!res.ok || !res.inventory) {
    return { ok: false, offline: false, error: String(res.error ?? 'craft_failed') }
  }
  return {
    ok: true,
    inventory: res.inventory as InventoryState,
    revision: Number(res.revision) || 1,
    updatedAt: String(res.updated_at ?? new Date().toISOString()),
  }
}

export async function serverGachaPull(
  slot: SaveSlotNumber,
  payment: 'gold' | 'crystal' | 'orb',
  count: 1 | 10,
  daily: boolean,
  pinnedType: PokemonType | null,
): Promise<ServerGachaPullResult> {
  if (!supabase) return { ok: false, offline: true, error: 'Bulut servisi yapılandırılmamış.' }
  const { data, error } = await supabase.rpc('rpc_gacha_pull', {
    p_slot: slot,
    p_payment: payment,
    p_count: count,
    p_daily: daily,
    p_pinned_type: pinnedType ?? null,
  })
  if (error) return { ok: false, offline: isNetworkFailure(error), error: error.message }
  const res = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>
  if (!res.ok || !Array.isArray(res.pulls) || !res.inventory || !res.gacha) {
    return { ok: false, offline: false, error: String(res.error ?? 'gacha_failed') }
  }
  const pulls: ServerSummonGrant[] = (res.pulls as Array<Record<string, unknown>>).map((row) => ({
    speciesId: String(row.speciesId ?? ''),
    rarity: (String(row.rarity ?? 'Common') as EncounterTier),
    shiny: Boolean(row.shiny),
    guaranteed: Boolean(row.guaranteed),
    ivs: row.ivs as PokemonInstance['ivs'],
  }))
  const rawLogs = Array.isArray(res.pull_logs) ? res.pull_logs : []
  const pullLogs: GachaHistoryEntry[] = rawLogs
    .map((entry, idx) => normalizeGachaHistoryEntry(entry, idx + 1))
    .filter((entry): entry is GachaHistoryEntry => entry !== null)
  return {
    ok: true,
    pulls,
    pullLogs,
    inventory: res.inventory as InventoryState,
    gacha: res.gacha as GachaState,
    revision: Number(res.revision) || 1,
    updatedAt: String(res.updated_at ?? new Date().toISOString()),
    nowMs: Number(res.now_ms) || Date.now(),
  }
}

export async function fetchCloudGachaHistory(
  slot: SaveSlotNumber,
  opts: {
    banner?: GachaBannerKind | 'all'
    rarity?: EncounterTier | 'all'
    shinyOnly?: boolean
    limit?: number
    offset?: number
  } = {},
): Promise<GachaHistoryPage | null> {
  if (!supabase) return null
  try {
    const { data, error } = await supabase.rpc('rpc_get_gacha_history', {
      p_slot: slot,
      p_banner: opts.banner ?? 'all',
      p_rarity: opts.rarity ?? 'all',
      p_shiny_only: Boolean(opts.shinyOnly),
      p_limit: opts.limit ?? 10,
      p_offset: opts.offset ?? 0,
    })
    if (error || !data || typeof data !== 'object') return null
    const res = data as Record<string, unknown>
    if (!res.ok) return null
    const items = (Array.isArray(res.items) ? res.items : [])
      .map((entry, idx) => normalizeGachaHistoryEntry(entry, idx + 1))
      .filter((entry): entry is GachaHistoryEntry => entry !== null)
    const rawStats = (res.stats && typeof res.stats === 'object' ? res.stats : {}) as Record<string, unknown>
    const rawByBanner = (rawStats.byBanner && typeof rawStats.byBanner === 'object'
      ? rawStats.byBanner
      : {}) as Record<string, unknown>
    return {
      total: Number(res.total) || 0,
      filteredTotal: Number(res.filteredTotal) || 0,
      items,
      stats: {
        totalPulls: Number(rawStats.totalPulls) || 0,
        legendaryCount: Number(rawStats.legendaryCount) || 0,
        epicCount: Number(rawStats.epicCount) || 0,
        rareCount: Number(rawStats.rareCount) || 0,
        shinyCount: Number(rawStats.shinyCount) || 0,
        guaranteedCount: Number(rawStats.guaranteedCount) || 0,
        byBanner: {
          daily: Number(rawByBanner.daily) || 0,
          gold: Number(rawByBanner.gold) || 0,
          crystal: Number(rawByBanner.crystal) || 0,
          orb: Number(rawByBanner.orb) || 0,
        },
      },
    }
  } catch {
    return null
  }
}

export async function fetchLeaderboard(limit = 50): Promise<{ entries: LeaderboardEntry[]; error?: string }> {
  if (!supabase) return { entries: [], error: 'Bulut servisi yapılandırılmamış.' }
  const { data, error } = await supabase.rpc('rpc_get_leaderboard', { p_limit: limit })
  if (error) return { entries: [], error: error.message }
  const entries: LeaderboardEntry[] = (Array.isArray(data) ? data : []).map((row: Record<string, unknown>) => ({
    userId: String(row.user_id ?? ''),
    slot: (Number(row.slot) === 2 || Number(row.slot) === 3 ? Number(row.slot) : 1) as SaveSlotNumber,
    username: String(row.username ?? 'trainer'),
    trainerName: String(row.trainer_name ?? 'Eğitmen'),
    avatarSpeciesId: typeof row.avatar_species_id === 'string' ? row.avatar_species_id : null,
    trainerLevel: Number(row.trainer_level) || 1,
    careerScore: Number(row.career_score) || 0,
    badgesCount: Number(row.badges_count) || 0,
    pokedexCaught: Number(row.pokedex_caught) || 0,
    towerBestFloor: Number(row.tower_best_floor) || 0,
    totalWins: Number(row.total_wins) || 0,
    playtimeMs: Number(row.playtime_ms) || 0,
    isVerified: Boolean(row.is_verified),
    updatedAt: String(row.updated_at ?? ''),
  }))
  return { entries }
}
