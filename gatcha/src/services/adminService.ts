import type { BaseStats } from '../types/battle'
import type { InventoryState } from '../types/rpg'
import type { AnnouncementCategory, AnnouncementSeverity, EventKind, Translation } from './liveOps'
import { isCloudConfigured, supabase } from './supabaseClient'

export type StaffRole = 'super_admin' | 'admin' | 'moderator'
export type AccountRole = StaffRole | 'player'
export type PlayerFilter = 'all' | 'active7d' | 'flagged' | 'nosave' | 'review' | 'banned' | 'staff'
export type PlayerSort = 'recent' | 'name' | 'level' | 'playtime' | 'newest'
export interface AdminAccessResult {
  isAdmin: boolean
  banned?: boolean
  ban?: { reason: string; expires_at: string | null }
  unavailable?: boolean
  moderation?: boolean
  userId?: string
  email?: string
  username?: string
  role?: StaffRole
}

export interface AdminDailyRow {
  day: string
  cloud_sessions: number
  guest_sessions: number
  total_play_sec: number
  battles_total: number
  battles_won: number
  battles_lost: number
  catches_total: number
  balls_thrown: number
  quests_completed: number
  gacha_pulls: number
  gold_earned: number
  gold_spent: number
  client_errors: number
}

export interface AdminOverviewData {
  kpis: {
    totalUsers: number
    totalProfiles: number
    totalSlots: number
    flaggedSlots: number
    bannedUsers?: number
    staffUsers?: number
    livePlayers15m?: number
    dau: number
    wau: number
    mau: number
    cloudSessions: number
    guestSessions: number
    avgSessionSec: number
    totalPlaytimeMs: number
    battlesTotal: number
    catchesTotal: number
    gachaPulls: number
    totalGachaLogs?: number
    gachaLegendaryTotal?: number
    gachaShinyTotal?: number
    questsCompleted: number
    totalEventsAllTime?: number
    totalRegionTravels?: number
    errors24h: number
    anticheat24h: number
    activeAnnouncements: number
    scheduledAnnouncements?: number
  }
  daily: AdminDailyRow[]
  funnel: {
    registered: number
    createdSlot: number
    caught3Plus: number
    badge1: number
    badge3: number
    badge6: number
    apexTower: number
  }
  splits: {
    devices: Record<string, number>
    languages: Record<string, number>
    themes: Record<string, number>
    versions?: Record<string, number>
  }
  storage: {
    rawEvents: number
    sessions: number
    economyLedger: number
    gachaLogs?: number
    dbSizeMb: number
  }
}

export interface AdminPlayerSummary {
  user_id: string
  email: string | null
  role?: AccountRole
  avatar?: string | null
  is_banned?: boolean
  banned_until?: string | null
  recent_at?: string
  username: string
  language: string
  theme: string
  created_at: string
  last_sign_in_at: string | null
  slot_count: number
  max_trainer_level: number
  max_badges: number
  total_playtime_ms: number
  total_gold?: number
  caught_count?: number
  last_region?: string | null
  is_flagged: boolean
  trainer_names: string[]
  last_save_at: string | null
  session_count: number
  last_seen_at: string | null
  app_version?: string | null
  device_type?: string | null
  event_count?: number
  gacha_pull_count?: number
  gacha_shiny_count?: number
  anticheat_count: number
  is_admin: boolean
}

export interface AdminPokemon {
  speciesId: string
  name: string
  level: number
  shiny: boolean
  moves?: string[]
  types?: string[]
  hp?: number
  maxHp?: number
  xp?: number
  nextLevelXp?: number
  ability?: string
  item?: string
  stats?: Record<string, number>
  ivs?: BaseStats
  skillRanks?: Record<string, number>
  caughtBall?: string
  caughtBiome?: string
}

export interface AdminPlayerDetailSlot {
  slot: number
  revision: number
  updated_at: string
  is_flagged: boolean
  flag_reason: string | null
  summary: Record<string, unknown>
  regionId: string | null
  badges: string[]
  inventory: Partial<InventoryState>
  gacha: Record<string, unknown>
  tower: Record<string, unknown>
  fishingBestChain: number
  eggsHatched: number
  winStreak: number
  totalWins: number
  pokedexSeen: number
  pokedexCaught: number
  questsCompleted: number
  defeatedTrainers: number
  pcCount: number
  masteryCount?: number
  claimedMilestonesCount?: number
  avatar?: string
  party: AdminPokemon[]
  topPc: AdminPokemon[]
  pc?: AdminPokemon[]
}

export interface AdminPlayerSession {
  session_id: string
  slot: number | null
  app_version: string
  device_type: string
  language: string
  theme: string
  started_at: string
  last_seen_at: string
  duration_sec: number
  screen_secs: Record<string, number>
}

export interface AdminGachaLogEntry {
  id: number
  created_at: string
  user_id?: string
  username?: string
  email?: string
  slot: number
  pull_seq: number
  banner: 'daily' | 'gold' | 'crystal' | 'orb'
  payment: 'gold' | 'crystal' | 'orb'
  is_daily: boolean
  batch_size: number
  species_id: string
  rarity: string
  shiny: boolean
  guaranteed: boolean
  pity_before: number
  pity_after: number
  pinned_type: string | null
  ivs: Record<string, number>
  iv_percent: number
}

export interface AdminPlayerDetail {
  found: boolean
  role?: AccountRole
  ban?: { id: string; reason: string; created_at: string; expires_at: string | null } | null
  history?: Array<{ id: number; action: string; details: Record<string, unknown>; actor: string | null; created_at: string }>
  user?: {
    user_id: string
    email?: string
    email_confirmed_at: string | null
    created_at: string
    last_sign_in_at: string | null
    username: string
    language: string
    theme: string
    sessions_count: number
    total_session_sec: number
    total_events?: number
    total_gacha_pulls?: number
  }
  slots: AdminPlayerDetailSlot[]
  sessions?: AdminPlayerSession[]
  events: Array<{
    id: number
    created_at: string
    slot: number | null
    session_id?: string
    event_type: string
    region_id: string | null
    species_id: string | null
    payload: Record<string, unknown>
  }>
  ledger: Array<{
    id: number
    created_at: string
    slot: number
    action: string
    delta_gold: number
    payload: Record<string, unknown>
  }>
  gachaSummary?: {
    totalPulls: number
    legendaryCount: number
    epicCount: number
    rareCount: number
    shinyCount: number
    guaranteedCount: number
    dailyCount: number
    goldCount: number
    crystalCount: number
    orbCount: number
    avgIvPct: number
  }
  gachaLogs?: AdminGachaLogEntry[]
  anticheat: Array<{ id: number; created_at: string; slot: number; severity: string; code: string; details: Record<string, unknown> }>
  gifts: Array<{ id: string; slot: number | null; title: string; message: string; rewards: Record<string, number>; created_at: string; claimed_at: string | null; claimed_slot: number | null }>
}

export interface AdminUserLogEntry {
  id: number
  created_at: string
  user_id: string | null
  guest_id: string | null
  is_guest: boolean
  username: string
  email: string | null
  slot: number | null
  session_id: string
  event_type: string
  region_id: string | null
  species_id: string | null
  payload: Record<string, unknown>
}

export interface AdminUserLogsData {
  total: number
  typeCounts: Record<string, number>
  logs: AdminUserLogEntry[]
}

export interface AdminGachaLogsData {
  total: number
  summary: {
    totalPulls: number
    legendaryCount: number
    epicCount: number
    rareCount: number
    shinyCount: number
    guaranteedCount: number
    avgIvPct: number
    byBanner: Record<'daily' | 'gold' | 'crystal' | 'orb', number>
  }
  logs: AdminGachaLogEntry[]
}

export interface AdminPokemonSkillsData {
  starters: Array<{ species_id: string; starter_picks: number }>
  pokemon: Array<{
    species_id: string
    starter_picks: number
    encountered: number
    caught: number
    ko_wild: number
    fled_wild: number
    shiny_seen: number
    shiny_caught: number
    battle_deployed: number
    battle_lead: number
    battle_wins: number
    gacha_pulled: number
    evolved_into: number
    released: number
    egg_hatched: number
  }>
  livePartyMeta: Array<{ species_id: string; in_parties: number; avg_level: number; shiny_count: number }>
  topSkills: Array<{
    move_id: string
    times_used: number
    super_effective: number
    crits: number
    wins_used_in: number
    shard_upgrades: number
    species_count: number
  }>
  speciesSkills: Array<{
    species_id: string
    move_id: string
    times_used: number
    super_effective: number
    crits: number
    wins_used_in: number
    shard_upgrades: number
  }>
}

export interface AdminBattlesDropsData {
  battles: Array<{
    battle_kind: string
    region_id: string
    total: number
    wins: number
    losses: number
    flees: number
    catches: number
    total_turns: number
    mega_uses: number
    bond_uses: number
    terrain_triggers: number
  }>
  opponents: Array<{
    battle_kind: string
    region_id: string
    opponent_id: string
    total: number
    wins: number
    losses: number
    flees: number
    total_turns: number
  }>
  balls: Array<{
    item_key: string
    thrown: number
    catch_success: number
    bought: number
    dropped_wild: number
    dropped_trainer: number
    dropped_boss: number
    field_looted: number
  }>
  items: Array<{
    item_key: string
    thrown: number
    catch_success: number
    used_in_battle: number
    used_in_bag: number
    dropped_wild: number
    dropped_trainer: number
    dropped_boss: number
    dropped_penalty: number
    field_looted: number
    bought: number
    sold: number
    gold_spent: number
    gold_earned: number
  }>
  minigames: {
    fishingGrades: Record<string, number>
    campRecipes: Array<{ recipe_id: string; cnt: number }>
    eggsHatched: number
  }
}

export interface AdminEconomyGachaData {
  gachaSummary: {
    totalTransactions: number
    totalPulls: number
    dailyPulls: number
    goldPulls: number
    crystalPulls: number
    orbPulls: number
    tenPullPacks: number
    goldSpent: number
    avgIvPct?: number
    shinyPulls?: number
  }
  rarityDist: Record<string, { count: number; shiny: number }>
  pinnedDist: Array<{ pinned_type: string; cnt: number }>
  topPulled?: Array<{ species_id: string; rarity: string; cnt: number; shiny_cnt: number }>
  shopLedger: Array<{ action: string; item_key: string; tx_count: number; qty_total: number; net_gold: number }>
  wealth: {
    avgGold: number
    maxGold: number
    totalGoldCirculating: number
    totalEvoCrystals: number
    totalSummonOrbs: number
    totalMasterballs: number
  }
}

export interface AdminQuestsWorldData {
  quests: Array<{ quest_id: string; archetype: string; accepted: number; completed: number; declined: number }>
  archetypes: Array<{ archetype: string; accepted: number; completed: number; declined: number }>
  regions: Array<{ region_id: string; active_slots: number }>
  participation: {
    totalSlots: number
    slotsWithCompletedQuests: number
    avgCompletedPerSlot: number
    totalCompletedAcrossSaves: number
  }
}

export interface AdminAnnouncementRow {
  cancelled_at?: string | null
  id: string
  title_tr: string
  body_tr: string
  title_en: string
  body_en: string
  severity: AnnouncementSeverity
  category?: AnnouncementCategory
  event_kind?: EventKind
  event_targets?: string[]
  translation?: Translation
  event_multiplier?: number
  is_active: boolean
  is_pinned?: boolean
  show_countdown?: boolean
  preview_before_start?: boolean
  show_on_title?: boolean
  show_in_game?: boolean
  starts_at: string
  ends_at: string | null
  created_at: string
  updated_at: string
}

export interface AdminSecurityHealthData {
  anticheat: Array<{ id: number; user_id: string; username: string; slot: number; severity: string; code: string; details: Record<string, unknown>; created_at: string }>
  errors: Array<{ id: number; created_at: string; user_id: string | null; guest_id: string | null; is_guest: boolean; slot: number | null; payload: Record<string, unknown> }>
  audit: Array<{ id: number; actor_user_id: string | null; actor_email: string | null; actor?: string; target?: string; action: string; allowed: boolean; target_user_id: string | null; details: Record<string, unknown>; created_at: string }>
  announcements: AdminAnnouncementRow[]
  gifts: Array<{ id: string; user_id: string; username: string; slot: number | null; title: string; message: string; rewards: Record<string, number>; created_at: string; claimed_at: string | null; claimed_slot: number | null }>
}

export async function checkAdminAccess(): Promise<AdminAccessResult> {
  if (!isCloudConfigured || !supabase) return { isAdmin: false, unavailable: true }
  try {
    const { data, error } = await supabase.rpc('rpc_admin_check_access')
    if (error || !data || typeof data !== 'object') return { isAdmin: false, unavailable: true }
    const res = data as Record<string, unknown>
    if (res.is_admin !== true) return { isAdmin: false, banned: res.banned === true, ban: res.ban as AdminAccessResult['ban'] }
    if (res.role !== 'super_admin' && res.role !== 'admin' && res.role !== 'moderator') return { isAdmin: false }
    return {
      isAdmin: true,
      userId: String(res.user_id ?? ''),
      email: String(res.email ?? ''),
      username: String(res.username ?? 'admin'),
      role: res.role,
      moderation: res.moderation === true,
    }
  } catch {
    return { isAdmin: false, unavailable: true }
  }
}

async function callAdminRpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  if (!isCloudConfigured || !supabase) throw new Error('Bulut servisi bağlı değil.')
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw new Error(error.code === '42501' ? 'Bu işlem için yetkiniz yok. Oturumunuzu kontrol edin.' : error.message)
  return data as T
}

export const fetchAdminOverview = (days = 30) =>
  callAdminRpc<AdminOverviewData>('rpc_admin_overview', { p_days: days })

export const fetchAdminPlayers = (search = '', filter: PlayerFilter = 'all', limit = 50, offset = 0, sort?: PlayerSort) =>
  callAdminRpc<{ total: number; players: AdminPlayerSummary[] }>(sort ? 'rpc_admin_player_directory' : 'rpc_admin_players', {
    p_search: search,
    p_filter: filter,
    p_limit: limit,
    p_offset: offset,
    ...(sort && { p_sort: sort }),
  })

export const adminModerate = (params: {
  userId: string
  action: 'ban' | 'unban' | 'role' | 'note'
  reason: string
  hours?: number | null
  banId?: string
  role?: AccountRole
  previousRole?: AccountRole
}) => callAdminRpc<{ ok: boolean; error?: string }>('rpc_admin_moderate', {
  p_user_id: params.userId,
  p_action: params.action,
  p_reason: params.reason,
  p_hours: params.hours ?? null,
  p_ban_id: params.banId ?? null,
  p_role: params.role ?? null,
  p_previous_role: params.previousRole ?? null,
})

export const fetchAdminPlayerDetail = (userId: string) =>
  callAdminRpc<AdminPlayerDetail>('rpc_admin_player_detail', { p_user_id: userId })

export const fetchAdminUserLogs = (opts: {
  userId?: string | null
  eventType?: string
  search?: string
  slot?: number | null
  days?: number
  limit?: number
  offset?: number
} = {}) =>
  callAdminRpc<AdminUserLogsData>('rpc_admin_user_logs', {
    p_user_id: opts.userId ?? null,
    p_event_type: opts.eventType ?? '',
    p_search: opts.search ?? '',
    p_slot: opts.slot ?? null,
    p_days: opts.days ?? 30,
    p_limit: opts.limit ?? 80,
    p_offset: opts.offset ?? 0,
  })

export const fetchAdminGachaLogs = (opts: {
  userId?: string | null
  banner?: string
  rarity?: string
  shinyOnly?: boolean
  search?: string
  days?: number
  limit?: number
  offset?: number
} = {}) =>
  callAdminRpc<AdminGachaLogsData>('rpc_admin_gacha_logs', {
    p_user_id: opts.userId ?? null,
    p_banner: opts.banner ?? 'all',
    p_rarity: opts.rarity ?? 'all',
    p_shiny_only: Boolean(opts.shinyOnly),
    p_search: opts.search ?? '',
    p_days: opts.days ?? 30,
    p_limit: opts.limit ?? 80,
    p_offset: opts.offset ?? 0,
  })

export const fetchAdminPokemonAndSkills = (speciesFilter = '') =>
  callAdminRpc<AdminPokemonSkillsData>('rpc_admin_pokemon_and_skills', { p_species_filter: speciesFilter })

export const fetchAdminBattlesDropsBalls = (days = 30) =>
  callAdminRpc<AdminBattlesDropsData>('rpc_admin_battles_drops_balls', { p_days: days })

export const fetchAdminEconomyGacha = (days = 30) =>
  callAdminRpc<AdminEconomyGachaData>('rpc_admin_economy_gacha', { p_days: days })

export const fetchAdminQuestsWorld = () =>
  callAdminRpc<AdminQuestsWorldData>('rpc_admin_quests_world')

export const fetchAdminSecurityHealth = (days = 30) =>
  callAdminRpc<AdminSecurityHealthData>('rpc_admin_security_health', { p_days: days })

export const adminSetSlotFlag = (userId: string, slot: number, flagged: boolean, reason?: string) =>
  callAdminRpc<{ ok: boolean; error?: string }>('rpc_admin_set_slot_flag', {
    p_user_id: userId,
    p_slot: slot,
    p_flagged: flagged,
    p_reason: reason ?? null,
  })

export const adminSendGift = (params: {
  userId: string
  slot: number | null
  title: string
  message: string
  rewards: Partial<InventoryState>
}) =>
  callAdminRpc<{ ok: boolean; gift_id?: string; error?: string }>('rpc_admin_send_gift', {
    p_user_id: params.userId,
    p_slot: params.slot,
    p_title: params.title,
    p_message: params.message,
    p_rewards: params.rewards,
  })

export const adminUpsertAnnouncement = (params: {
  id?: string | null
  titleTr: string
  bodyTr: string
  titleEn?: string
  bodyEn?: string
  severity: AnnouncementSeverity
  category?: AnnouncementCategory
  eventKind?: EventKind
  targets?: string[]
  translation: Translation
  updatedAt?: string
  multiplier?: number
  isActive: boolean
  isPinned?: boolean
  showCountdown?: boolean
  previewBeforeStart?: boolean
  showOnTitle?: boolean
  showInGame?: boolean
  startsAt?: string | null
  durationMinutes?: number
  endsAt?: string | null
}) =>
  callAdminRpc<{ ok: boolean; id?: string; error?: string }>('rpc_admin_write_bulletin', {
    p_targets: params.targets ?? [],
    p_translation: params.translation,
    p_updated_at: params.updatedAt ?? null,
    p_id: params.id ?? null,
    p_title_tr: params.titleTr,
    p_body_tr: params.bodyTr,
    p_title_en: params.titleEn ?? '',
    p_body_en: params.bodyEn ?? '',
    p_severity: params.severity,
    p_is_active: params.isActive,
    p_starts_at: params.startsAt ?? null,
    p_duration_minutes: params.durationMinutes ?? null,
    p_ends_at: params.endsAt ?? null,
    p_category: params.category ?? 'general',
    p_is_pinned: params.isPinned ?? false,
    p_show_countdown: params.showCountdown ?? true,
    p_preview_before_start: params.previewBeforeStart ?? false,
    p_show_on_title: params.showOnTitle ?? true,
    p_show_in_game: params.showInGame ?? true,
    p_event_kind: params.eventKind ?? 'none',
    p_event_multiplier: params.eventKind && params.eventKind !== 'none' ? params.multiplier : 1,
  })

export type EventAction = 'pause' | 'resume' | 'cancel' | 'restore' | 'delete'
export const fetchAdminEvents = () => callAdminRpc<AdminAnnouncementRow[]>('rpc_admin_events')
export const controlEvent = (row: AdminAnnouncementRow, action: EventAction) =>
  callAdminRpc<{ ok:boolean; error?:string; updated_at:string | null }>('rpc_admin_control_event', {
    p_id:row.id, p_action:action, p_updated_at:row.updated_at,
  })

export const adminDeleteAnnouncement = (id: string) =>
  callAdminRpc<{ ok: boolean }>('rpc_admin_delete_announcement', { p_id: id })

export const adminPurgeOldTelemetry = (retentionDays = 60) =>
  callAdminRpc<{ ok: boolean; deleted_events: number; deleted_sessions: number; retention_days: number }>(
    'rpc_admin_purge_old_telemetry',
    { p_retention_days: retentionDays },
  )

export function downloadExportFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function rowsToCsv(rows: Array<Record<string, unknown>>): string {
  if (!rows.length) return ''
  const headers = Object.keys(rows[0])
  const esc = (v: unknown) => {
    let raw = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)
    if (typeof v === 'string' && /^[\s]*[=+@-]/.test(raw)) raw = "'" + raw
    return /[",\n\r]/.test(raw) ? `"${raw.replace(/"/g, '""')}"` : raw
  }
  return [headers.join(','), ...rows.map((r) => headers.map((h) => esc(r[h])).join(','))].join('\n')
}
