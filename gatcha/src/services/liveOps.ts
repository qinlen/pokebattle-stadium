import type { InventoryState } from '../types/rpg'
import type { AppLanguage } from './authService'
import type { SaveSlotNumber } from './cloudSave'
import { isCloudConfigured, supabase } from './supabaseClient'

export type AnnouncementSeverity = 'info' | 'event' | 'warning' | 'maintenance'
export type AnnouncementCategory = 'general' | 'event' | 'update' | 'maintenance' | 'reward'
export type AnnouncementPhase = 'upcoming' | 'active' | 'expired'

export type EventKind = 'none' | 'shiny' | 'gold'

export function eventLabel(kind: EventKind | undefined, multiplier: number | undefined, lang: AppLanguage = 'tr') {
  if (!kind || kind === 'none') return ''
  return (kind === 'shiny' ? 'Shiny' : lang === 'en' ? 'Gold' : 'Altın') + ' ×' + multiplier
}

export interface GameAnnouncement {
  eventKind?: EventKind
  multiplier?: number
  updatedAt?: string
  id: string
  titleTr: string
  bodyTr: string
  titleEn: string
  bodyEn: string
  severity: AnnouncementSeverity
  category: AnnouncementCategory
  isPinned: boolean
  showCountdown: boolean
  previewBeforeStart: boolean
  showOnTitle: boolean
  showInGame: boolean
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

export function getAnnouncementPhase(
  ann: Pick<GameAnnouncement, 'startsAt' | 'endsAt'>,
  nowMs = Date.now(),
): AnnouncementPhase {
  const startMs = ann.startsAt ? Date.parse(ann.startsAt) : 0
  const endMs = ann.endsAt ? Date.parse(ann.endsAt) : Number.POSITIVE_INFINITY
  if (Number.isFinite(endMs) && nowMs >= endMs) return 'expired'
  if (Number.isFinite(startMs) && startMs > nowMs) return 'upcoming'
  return 'active'
}

export function formatAnnouncementDelta(ms: number, lang: AppLanguage): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000))
  if (totalSec < 60) return lang === 'en' ? '< 1m' : '< 1 dk'
  const days = Math.floor(totalSec / 86400)
  const hours = Math.floor((totalSec % 86400) / 3600)
  const mins = Math.floor((totalSec % 3600) / 60)
  if (days > 0) {
    return lang === 'en'
      ? (hours > 0 ? `${days}d ${hours}h` : `${days}d`)
      : (hours > 0 ? `${days}g ${hours}s` : `${days} gün`)
  }
  if (hours > 0) {
    return lang === 'en'
      ? (mins > 0 ? `${hours}h ${mins}m` : `${hours}h`)
      : (mins > 0 ? `${hours}s ${mins}dk` : `${hours} saat`)
  }
  return lang === 'en' ? `${mins}m` : `${mins} dk`
}

export function formatAnnouncementTimingLabel(
  ann: Pick<GameAnnouncement, 'startsAt' | 'endsAt' | 'showCountdown'>,
  nowMs: number,
  lang: AppLanguage,
): { phase: AnnouncementPhase; label: string; progress: number | null } {
  const phase = getAnnouncementPhase(ann, nowMs)
  const startMs = ann.startsAt ? Date.parse(ann.startsAt) : 0
  const endMs = ann.endsAt ? Date.parse(ann.endsAt) : NaN

  if (phase === 'expired') {
    return {
      phase,
      label: lang === 'en' ? 'Ended' : 'Süresi doldu',
      progress: 0,
    }
  }
  if (phase === 'upcoming') {
    const delta = Math.max(0, startMs - nowMs)
    const timeStr = formatAnnouncementDelta(delta, lang)
    return {
      phase,
      label: lang === 'en' ? `Starts in ${timeStr}` : `${timeStr} sonra başlıyor`,
      progress: null,
    }
  }
  if (Number.isFinite(endMs) && ann.showCountdown) {
    const remaining = Math.max(0, endMs - nowMs)
    const totalWindow = Number.isFinite(startMs) && endMs > startMs ? endMs - startMs : 0
    const progress = totalWindow > 0 ? Math.max(0.03, Math.min(1, remaining / totalWindow)) : null
    const timeStr = formatAnnouncementDelta(remaining, lang)
    return {
      phase,
      label: lang === 'en' ? `${timeStr} left` : `${timeStr} kaldı`,
      progress,
    }
  }
  return {
    phase,
    label: lang === 'en' ? 'Live Now' : 'Aktif Duyuru',
    progress: null,
  }
}

export function announcementCategoryLabel(category: AnnouncementCategory, lang: AppLanguage): string {
  const map: Record<AnnouncementCategory, [string, string]> = {
    general: ['Duyuru', 'Notice'],
    event: ['Etkinlik', 'Event'],
    update: ['Güncelleme', 'Update'],
    maintenance: ['Bakım', 'Maintenance'],
    reward: ['Ödül', 'Reward'],
  }
  const pair = map[category] ?? map.general
  return lang === 'en' ? pair[1] : pair[0]
}

export function announcementScopeLabel(
  ann: Pick<GameAnnouncement, 'eventKind' | 'category'>,
  lang: AppLanguage,
): string {
  if (ann.eventKind === 'shiny') {
    return lang === 'en'
      ? 'Scope: Wild hunts, Outbreaks, fishing & altar'
      : 'Kapsam: Vahşi av, Sürü Akını, balıkçılık ve sunak'
  }
  if (ann.eventKind === 'gold') {
    return lang === 'en'
      ? 'Scope: Battle gold rewards & trainer victories'
      : 'Kapsam: Savaş altın ödülleri ve eğitmen zaferleri'
  }
  const map: Record<AnnouncementCategory, [string, string]> = {
    general: ['Kapsam: Genel oyun duyurusu', 'Scope: General game notice'],
    event: ['Kapsam: Süreli oyun içi etkinlik', 'Scope: Limited-time in-game event'],
    update: ['Kapsam: Oyun güncellemesi ve sürüm notları', 'Scope: Game update & release notes'],
    maintenance: ['Kapsam: Sunucu ve bulut kayıt erişimi', 'Scope: Server & cloud save access'],
    reward: ['Kapsam: Hesap hediyeleri ve çanta ödülleri', 'Scope: Account gifts & bag rewards'],
  }
  const pair = map[ann.category] ?? map.general
  return lang === 'en' ? pair[1] : pair[0]
}

export function eventRates(items: Pick<GameAnnouncement, 'startsAt' | 'endsAt' | 'multiplier' | 'eventKind'>[], now: number) {
  const rates = { shiny: 1, gold: 1 }
  for (const item of items) {
    const { eventKind: kind, multiplier } = item
    if ((kind === 'shiny' || kind === 'gold') && (multiplier === 2 || multiplier === 4)
      && Date.parse(item.startsAt) <= now && (!item.endsAt || Date.parse(item.endsAt) > now)) {
      rates[kind] = Math.max(rates[kind], multiplier)
    }
  }
  return rates
}

export async function fetchActiveAnnouncements() {
  if (!isCloudConfigured || !supabase) return null
  try {
    const started = performance.now()
    const { data, error } = await supabase.rpc('rpc_game_bulletin').abortSignal(AbortSignal.timeout(8000))
    if (error || !Array.isArray(data?.items) || !Number.isSafeInteger(data.now_ms)) return null
    const offset = Number(data.now_ms) - (started + performance.now()) / 2
    const validSev = ['info', 'event', 'warning', 'maintenance']
    const validCat = ['general', 'event', 'update', 'maintenance', 'reward']
    const items: GameAnnouncement[] = data.items.map((row: Record<string, unknown>) => ({
      id: String(row.id),
      eventKind: row.event_kind === 'shiny' || row.event_kind === 'gold' ? row.event_kind : 'none',
      multiplier: Number(row.event_multiplier ?? 1),
      updatedAt: String(row.updated_at ?? row.created_at),
      titleTr: String(row.title_tr ?? ''),
      bodyTr: String(row.body_tr ?? ''),
      titleEn: String(row.title_en ?? ''),
      bodyEn: String(row.body_en ?? ''),
      severity: (validSev.includes(String(row.severity)) ? String(row.severity) : 'info') as AnnouncementSeverity,
      category: (validCat.includes(String(row.category)) ? String(row.category) : 'general') as AnnouncementCategory,
      isPinned: Boolean(row.is_pinned),
      showCountdown: row.show_countdown !== false,
      previewBeforeStart: Boolean(row.preview_before_start),
      showOnTitle: row.show_on_title !== false,
      showInGame: row.show_in_game !== false,
      startsAt: String(row.starts_at ?? row.created_at ?? ''),
      endsAt: row.ends_at ? String(row.ends_at) : null,
      createdAt: String(row.created_at ?? ''),
    }))
    return { items, offset, nextStart: Date.parse(data.next_start ?? '') }
  } catch {
    return null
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
