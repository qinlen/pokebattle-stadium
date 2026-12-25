import { SAVE_SCHEMA_VERSION, type PersistedRpg } from '../utils/saveSchema'
import { trainerLevelProgress } from '../utils/trainerProfile'
import { supabase } from './supabaseClient'

export type SaveSlotNumber = 1 | 2 | 3
export const SAVE_SLOTS: SaveSlotNumber[] = [1, 2, 3]
export const SAVE_OWNER_KEY = 'pokebattle.save.owner'
export const ACTIVE_SLOT_KEY = 'pokebattle.save.slot'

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
  saveData?: PersistedRpg
}

export type SaveCloudResult =
  | { ok: true; revision: number; updatedAt: string }
  | { ok: false; conflict: true; remote: CloudSaveSlot | null }
  | { ok: false; conflict: false; offline: boolean; error: string }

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
    partySpecies: (payload.party ?? []).slice(0, 4).map(mon => mon.speciesId),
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
  return msg.includes('failed to fetch') || msg.includes('network') || msg.includes('timeout')
}

export async function listCloudSlots(userId: string): Promise<{ slots: CloudSaveSlot[]; error?: string; offline?: boolean }> {
  if (!supabase) return { slots: [], offline: true, error: 'Bulut servisi yapılandırılmamış.' }
  const { data, error } = await supabase
    .from('game_saves')
    .select('slot, revision, schema_version, updated_at, summary')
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
  }))
  return { slots }
}

export async function loadCloudSlot(userId: string, slot: SaveSlotNumber): Promise<CloudSaveSlot | null> {
  if (!supabase) return null
  const { data, error } = await supabase
    .from('game_saves')
    .select('slot, revision, schema_version, updated_at, summary, save_data')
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
    saveData: data.save_data as PersistedRpg,
  }
}

export async function saveCloudSlot(
  userId: string,
  slot: SaveSlotNumber,
  payload: PersistedRpg,
  expectedRevision: number | null,
): Promise<SaveCloudResult> {
  if (!supabase) return { ok: false, conflict: false, offline: true, error: 'Bulut servisi yapılandırılmamış.' }
  const summary = extractSaveSummary(payload)

  if (expectedRevision === null) {
    const { data, error } = await supabase
      .from('game_saves')
      .insert({
        user_id: userId,
        slot,
        schema_version: SAVE_SCHEMA_VERSION,
        revision: 1,
        summary,
        save_data: payload,
      })
      .select('revision, updated_at')
      .single()
    if (!error && data) {
      return { ok: true, revision: Number(data.revision) || 1, updatedAt: String(data.updated_at) }
    }
    if (error && (error.code === '23505' || error.message.toLowerCase().includes('duplicate'))) {
      const remote = await loadCloudSlot(userId, slot)
      return { ok: false, conflict: true, remote }
    }
    return {
      ok: false,
      conflict: false,
      offline: isNetworkFailure(error),
      error: error?.message ?? 'Bulut kaydı oluşturulamadı.',
    }
  }

  const nextRevision = expectedRevision + 1
  const { data, error } = await supabase
    .from('game_saves')
    .update({
      schema_version: SAVE_SCHEMA_VERSION,
      revision: nextRevision,
      summary,
      save_data: payload,
    })
    .eq('user_id', userId)
    .eq('slot', slot)
    .eq('revision', expectedRevision)
    .select('revision, updated_at')
    .maybeSingle()

  if (error) {
    return { ok: false, conflict: false, offline: isNetworkFailure(error), error: error.message }
  }
  if (!data) {
    const remote = await loadCloudSlot(userId, slot)
    return { ok: false, conflict: true, remote }
  }
  return { ok: true, revision: Number(data.revision) || nextRevision, updatedAt: String(data.updated_at) }
}

export async function forceSaveCloudSlot(
  userId: string,
  slot: SaveSlotNumber,
  payload: PersistedRpg,
  baseRevision = 1,
): Promise<SaveCloudResult> {
  if (!supabase) return { ok: false, conflict: false, offline: true, error: 'Bulut servisi yapılandırılmamış.' }
  const summary = extractSaveSummary(payload)
  const nextRevision = Math.max(1, baseRevision) + 1
  const { data, error } = await supabase
    .from('game_saves')
    .upsert(
      {
        user_id: userId,
        slot,
        schema_version: SAVE_SCHEMA_VERSION,
        revision: nextRevision,
        summary,
        save_data: payload,
      },
      { onConflict: 'user_id,slot' },
    )
    .select('revision, updated_at')
    .single()
  if (error || !data) {
    return {
      ok: false,
      conflict: false,
      offline: isNetworkFailure(error),
      error: error?.message ?? 'Bulut kaydı güncellenemedi.',
    }
  }
  return { ok: true, revision: Number(data.revision) || nextRevision, updatedAt: String(data.updated_at) }
}

export async function deleteCloudSlot(userId: string, slot: SaveSlotNumber): Promise<{ ok: boolean; error?: string }> {
  if (!supabase) return { ok: false, error: 'Bulut servisi yapılandırılmamış.' }
  const { error } = await supabase
    .from('game_saves')
    .delete()
    .eq('user_id', userId)
    .eq('slot', slot)
  if (error) return { ok: false, error: error.message }
  return { ok: true }
}
