import type { InventoryState } from '../types/rpg'
import type { SaveSlotNumber } from './cloudSave'
import { isCloudConfigured, supabase } from './supabaseClient'

export interface GameAnnouncement {
  id: string
  titleTr: string
  bodyTr: string
  titleEn: string
  bodyEn: string
  severity: 'info' | 'event' | 'warning' | 'maintenance'
  startsAt: string
  endsAt: string | null
  createdAt: string
}

export interface PlayerGift {
  id: string
  slot: SaveSlotNumber | null
  title: string
  message: string
  rewards: Partial<InventoryState>
  createdAt: string
  claimedAt: string | null
  claimedSlot: SaveSlotNumber | null
}

export type ClaimGiftResult =
  | { ok: true; inventory: InventoryState; revision: number; updatedAt: string; rewards: Partial<InventoryState> }
  | { ok: false; error: string }

export async function fetchActiveAnnouncements(): Promise<GameAnnouncement[]> {
  if (!isCloudConfigured || !supabase) return []
  try {
    const { data, error } = await supabase
      .from('game_announcements')
      .select('id, title_tr, body_tr, title_en, body_en, severity, starts_at, ends_at, created_at')
      .order('created_at', { ascending: false })
      .limit(5)
    if (error || !Array.isArray(data)) return []
    return data.map((row) => ({
      id: String(row.id),
      titleTr: String(row.title_tr ?? ''),
      bodyTr: String(row.body_tr ?? ''),
      titleEn: String(row.title_en ?? ''),
      bodyEn: String(row.body_en ?? ''),
      severity: (['info', 'event', 'warning', 'maintenance'].includes(String(row.severity))
        ? String(row.severity)
        : 'info') as GameAnnouncement['severity'],
      startsAt: String(row.starts_at ?? ''),
      endsAt: row.ends_at ? String(row.ends_at) : null,
      createdAt: String(row.created_at ?? ''),
    }))
  } catch {
    return []
  }
}

export async function fetchPlayerGifts(userId: string): Promise<PlayerGift[]> {
  if (!isCloudConfigured || !supabase || !userId) return []
  try {
    const { data, error } = await supabase
      .from('player_gifts')
      .select('id, slot, title, message, rewards, created_at, claimed_at, claimed_slot')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(20)
    if (error || !Array.isArray(data)) return []
    return data.map((row) => ({
      id: String(row.id),
      slot: row.slot === 1 || row.slot === 2 || row.slot === 3 ? row.slot : null,
      title: String(row.title ?? ''),
      message: String(row.message ?? ''),
      rewards: (row.rewards && typeof row.rewards === 'object' ? row.rewards : {}) as Partial<InventoryState>,
      createdAt: String(row.created_at ?? ''),
      claimedAt: row.claimed_at ? String(row.claimed_at) : null,
      claimedSlot: row.claimed_slot === 1 || row.claimed_slot === 2 || row.claimed_slot === 3 ? row.claimed_slot : null,
    }))
  } catch {
    return []
  }
}

export async function claimPlayerGift(giftId: string, slot: SaveSlotNumber): Promise<ClaimGiftResult> {
  if (!isCloudConfigured || !supabase) return { ok: false, error: 'offline' }
  try {
    const { data, error } = await supabase.rpc('rpc_claim_player_gift', {
      p_gift_id: giftId,
      p_slot: slot,
    })
    if (error) return { ok: false, error: error.message }
    const res = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>
    if (!res.ok || !res.inventory) {
      return { ok: false, error: String(res.error ?? 'claim_failed') }
    }
    return {
      ok: true,
      inventory: res.inventory as InventoryState,
      revision: Number(res.revision) || 1,
      updatedAt: String(res.updated_at ?? new Date().toISOString()),
      rewards: (res.rewards && typeof res.rewards === 'object' ? res.rewards : {}) as Partial<InventoryState>,
    }
  } catch (err) {
    return { ok: false, error: String(err) }
  }
}
