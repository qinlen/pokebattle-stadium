import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const baseUrl = process.env.CHECK_URL ?? 'http://127.0.0.1:4173/'
const outDir = resolve('docs/devlog-assets/v0.64')
mkdirSync(outDir, { recursive: true })

const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

let supaRef = 'pnviwvtxjaywboyfodxl'
for (const envFile of ['.env.local', '.env']) {
  if (existsSync(envFile)) {
    const content = readFileSync(envFile, 'utf8')
    const match = content.match(/VITE_SUPABASE_URL\s*=\s*https:\/\/([a-z0-9-]+)\.supabase\.co/i)
    if (match) {
      supaRef = match[1]
      break
    }
  }
}

const ADMIN_UID = 'f61ae043-a6da-4258-95c1-024aced2d8b6'
const ADMIN_EMAIL = 'salihcetin.gozeker@gmail.com'
const RIVAL_UID = '22222222-2222-4222-8222-222222222222'

const NOW = Date.now()
const isoOffset = (ms) => new Date(NOW + ms).toISOString()

function makeSession(uid, email, username) {
  return {
    access_token: 'mock-access-token-' + uid,
    refresh_token: 'mock-refresh-token-' + uid,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: {
      id: uid,
      aud: 'authenticated',
      role: 'authenticated',
      email,
      email_confirmed_at: '2026-12-25T16:38:47Z',
      user_metadata: { username },
      app_metadata: { provider: 'email' },
      created_at: '2026-12-25T16:38:47Z',
    },
  }
}

const MOCK_ANNOUNCEMENTS = [
  {
    id: 'ann-live-1',
    title_tr: 'Yılsonu Özel Küre & Shiny Hafta Sonu!',
    body_tr: 'Özel Çağırma Kürelerinde Shiny şansı aktif, ayrıca tüm çağrılar artık Genshin tarzı geçmişte kalıcı olarak kaydediliyor.',
    title_en: 'Year-End Special Orb & Shiny Weekend!',
    body_en: 'Special Summon Orbs are boosted and every pull is now archived in Summon History.',
    severity: 'event',
    category: 'event',
    is_active: true,
    is_pinned: true,
    show_countdown: true,
    preview_before_start: false,
    show_on_title: true,
    show_in_game: true,
    starts_at: isoOffset(-6 * 3600_000),
    ends_at: isoOffset(18 * 3600_000),
    created_at: isoOffset(-6 * 3600_000),
    updated_at: isoOffset(-6 * 3600_000),
  },
  {
    id: 'ann-sched-2',
    title_tr: 'Yaklaşan: Apex Kulesi Sezon 2 Bakımı',
    body_tr: 'Kısa bakım sonrası yeni yadigârlar ve bölge lideri rövanş dengesi devreye alınacak.',
    title_en: 'Upcoming: Apex Tower Season 2 Maintenance',
    body_en: 'Short maintenance for new tower relics and leader rematch tuning.',
    severity: 'maintenance',
    category: 'maintenance',
    is_active: true,
    is_pinned: false,
    show_countdown: true,
    preview_before_start: true,
    show_on_title: true,
    show_in_game: true,
    starts_at: isoOffset(3 * 3600_000),
    ends_at: isoOffset(5 * 3600_000),
    created_at: isoOffset(-1 * 3600_000),
    updated_at: isoOffset(-1 * 3600_000),
  },
]

const MOCK_OVERVIEW = {
  kpis: {
    totalUsers: 52,
    totalProfiles: 52,
    totalSlots: 71,
    flaggedSlots: 1,
    livePlayers15m: 7,
    dau: 24,
    wau: 41,
    mau: 52,
    cloudSessions: 178,
    guestSessions: 61,
    avgSessionSec: 1920,
    totalPlaytimeMs: 428400000,
    battlesTotal: 3120,
    catchesTotal: 1084,
    gachaPulls: 486,
    totalGachaLogs: 486,
    gachaLegendaryTotal: 27,
    gachaShinyTotal: 8,
    questsCompleted: 319,
    totalEventsAllTime: 6490,
    totalRegionTravels: 384,
    errors24h: 0,
    anticheat24h: 1,
    activeAnnouncements: 1,
    scheduledAnnouncements: 1,
  },
  daily: [
    { day: '2026-12-21', cloud_sessions: 18, guest_sessions: 8, total_play_sec: 25400, battles_total: 315, battles_won: 282, battles_lost: 22, catches_total: 108, balls_thrown: 245, quests_completed: 34, gacha_pulls: 55, gold_earned: 81000, gold_spent: 72000, client_errors: 0 },
    { day: '2026-12-22', cloud_sessions: 16, guest_sessions: 5, total_play_sec: 22100, battles_total: 290, battles_won: 261, battles_lost: 19, catches_total: 97, balls_thrown: 210, quests_completed: 31, gacha_pulls: 48, gold_earned: 74000, gold_spent: 68500, client_errors: 0 },
    { day: '2026-12-23', cloud_sessions: 21, guest_sessions: 9, total_play_sec: 31200, battles_total: 410, battles_won: 370, battles_lost: 27, catches_total: 142, balls_thrown: 318, quests_completed: 45, gacha_pulls: 72, gold_earned: 105000, gold_spent: 93000, client_errors: 0 },
    { day: '2026-12-24', cloud_sessions: 25, guest_sessions: 10, total_play_sec: 36800, battles_total: 465, battles_won: 418, battles_lost: 31, catches_total: 159, balls_thrown: 362, quests_completed: 48, gacha_pulls: 84, gold_earned: 118000, gold_spent: 102000, client_errors: 0 },
    { day: '2026-12-25', cloud_sessions: 23, guest_sessions: 7, total_play_sec: 33400, battles_total: 448, battles_won: 404, battles_lost: 29, catches_total: 152, balls_thrown: 340, quests_completed: 42, gacha_pulls: 64, gold_earned: 112000, gold_spent: 96000, client_errors: 0 },
    { day: '2026-12-26', cloud_sessions: 28, guest_sessions: 9, total_play_sec: 38400, battles_total: 540, battles_won: 489, battles_lost: 35, catches_total: 184, balls_thrown: 402, quests_completed: 51, gacha_pulls: 78, gold_earned: 132000, gold_spent: 114000, client_errors: 0 },
    { day: '2026-12-27', cloud_sessions: 31, guest_sessions: 11, total_play_sec: 41200, battles_total: 612, battles_won: 554, battles_lost: 38, catches_total: 206, balls_thrown: 441, quests_completed: 58, gacha_pulls: 85, gold_earned: 145000, gold_spent: 121000, client_errors: 0 },
  ],
  funnel: { registered: 52, createdSlot: 49, caught3Plus: 42, badge1: 35, badge3: 19, badge6: 8, apexTower: 7 },
  splits: {
    devices: { desktop: 149, mobile: 78, tablet: 12 },
    languages: { tr: 198, en: 41 },
    themes: { pastel: 124, cyber: 115 },
    versions: { 'v0.64': 112, 'v0.63': 84, 'v0.62': 43 },
  },
  storage: { rawEvents: 6490, sessions: 239, economyLedger: 780, gachaLogs: 486, dbSizeMb: 31.2 },
}

const MOCK_PLAYERS = {
  total: 2,
  players: [
    {
      user_id: ADMIN_UID,
      email: ADMIN_EMAIL,
      username: 'qinlen',
      language: 'tr',
      theme: 'cyber',
      created_at: '2026-12-25T16:38:47Z',
      last_sign_in_at: isoOffset(-300_000),
      slot_count: 2,
      max_trainer_level: 22,
      max_badges: 5,
      total_playtime_ms: 18900000,
      total_gold: 24650,
      caught_count: 84,
      last_region: 'aether-ruins',
      is_flagged: false,
      trainer_names: ['Qinlen', 'ApexRun'],
      last_save_at: isoOffset(-240_000),
      session_count: 16,
      last_seen_at: isoOffset(-120_000),
      app_version: 'v0.64',
      device_type: 'desktop',
      event_count: 428,
      gacha_pull_count: 42,
      gacha_shiny_count: 2,
      anticheat_count: 0,
      is_admin: true,
    },
    {
      user_id: RIVAL_UID,
      email: 'rival@example.com',
      username: 'red_trainer',
      language: 'tr',
      theme: 'pastel',
      created_at: '2026-12-26T10:00:00Z',
      last_sign_in_at: isoOffset(-3600_000),
      slot_count: 1,
      max_trainer_level: 11,
      max_badges: 2,
      total_playtime_ms: 5900000,
      total_gold: 4200,
      caught_count: 29,
      last_region: 'azure-coast',
      is_flagged: true,
      trainer_names: ['RedTR'],
      last_save_at: isoOffset(-3700_000),
      session_count: 5,
      last_seen_at: isoOffset(-3500_000),
      app_version: 'v0.64',
      device_type: 'mobile',
      event_count: 114,
      gacha_pull_count: 14,
      gacha_shiny_count: 0,
      anticheat_count: 1,
      is_admin: false,
    },
  ],
}

const MOCK_GACHA_LOGS = [
  { id: 501, created_at: isoOffset(-120_000), user_id: ADMIN_UID, username: 'qinlen', email: ADMIN_EMAIL, slot: 1, pull_seq: 42, banner: 'orb', payment: 'orb', is_daily: false, batch_size: 1, species_id: 'rayquaza', rarity: 'Legendary', shiny: true, guaranteed: true, pity_before: 59, pity_after: 0, pinned_type: 'Dragon', ivs: { hp: 31, atk: 31, def: 28, spa: 31, spd: 26, spe: 31 }, iv_percent: 96 },
  { id: 500, created_at: isoOffset(-240_000), user_id: ADMIN_UID, username: 'qinlen', email: ADMIN_EMAIL, slot: 1, pull_seq: 41, banner: 'crystal', payment: 'crystal', is_daily: false, batch_size: 10, species_id: 'garchomp', rarity: 'Epic', shiny: false, guaranteed: false, pity_before: 58, pity_after: 59, pinned_type: 'Dragon', ivs: { hp: 27, atk: 31, def: 24, spa: 22, spd: 25, spe: 30 }, iv_percent: 85 },
  { id: 499, created_at: isoOffset(-900_000), user_id: RIVAL_UID, username: 'red_trainer', email: 'rival@example.com', slot: 1, pull_seq: 14, banner: 'daily', payment: 'gold', is_daily: true, batch_size: 1, species_id: 'charizard', rarity: 'Epic', shiny: false, guaranteed: false, pity_before: 13, pity_after: 14, pinned_type: null, ivs: { hp: 25, atk: 29, def: 20, spa: 31, spd: 22, spe: 28 }, iv_percent: 83 },
  { id: 498, created_at: isoOffset(-1800_000), user_id: ADMIN_UID, username: 'qinlen', email: ADMIN_EMAIL, slot: 1, pull_seq: 40, banner: 'gold', payment: 'gold', is_daily: false, batch_size: 1, species_id: 'pikachu', rarity: 'Rare', shiny: false, guaranteed: false, pity_before: 57, pity_after: 58, pinned_type: null, ivs: { hp: 21, atk: 24, def: 19, spa: 28, spd: 23, spe: 31 }, iv_percent: 78 },
]

const MOCK_USER_LOGS = {
  total: 5,
  typeCounts: { region_travel: 2, gacha_pull: 1, auth_event: 1, heal_camp: 1 },
  logs: [
    { id: 901, created_at: isoOffset(-90_000), user_id: ADMIN_UID, guest_id: null, is_guest: false, username: 'qinlen', email: ADMIN_EMAIL, slot: 1, session_id: 's1', event_type: 'gacha_pull', region_id: 'aether-ruins', species_id: 'rayquaza', payload: { banner: 'orb', count: 1, shinyCount: 1, legendaryCount: 1 } },
    { id: 900, created_at: isoOffset(-180_000), user_id: ADMIN_UID, guest_id: null, is_guest: false, username: 'qinlen', email: ADMIN_EMAIL, slot: 1, session_id: 's1', event_type: 'region_travel', region_id: 'aether-ruins', species_id: null, payload: { fromRegion: 'crimson-caldera', toRegion: 'aether-ruins', via: 'portal' } },
    { id: 899, created_at: isoOffset(-420_000), user_id: RIVAL_UID, guest_id: null, is_guest: false, username: 'red_trainer', email: 'rival@example.com', slot: 1, session_id: 's2', event_type: 'heal_camp', region_id: 'azure-coast', species_id: null, payload: { kind: 'rest', x: 5, y: 8 } },
    { id: 898, created_at: isoOffset(-600_000), user_id: ADMIN_UID, guest_id: null, is_guest: false, username: 'qinlen', email: ADMIN_EMAIL, slot: 1, session_id: 's1', event_type: 'auth_event', region_id: null, species_id: null, payload: { action: 'slot_loaded', slot: 1, revision: 34 } },
    { id: 897, created_at: isoOffset(-900_000), user_id: RIVAL_UID, guest_id: null, is_guest: false, username: 'red_trainer', email: 'rival@example.com', slot: 1, session_id: 's2', event_type: 'region_travel', region_id: 'azure-coast', species_id: null, payload: { fromRegion: 'verdant-meadow', toRegion: 'azure-coast', via: 'portal_step' } },
  ],
}

const MOCK_DETAIL = {
  found: true,
  user: {
    user_id: ADMIN_UID,
    email: ADMIN_EMAIL,
    email_confirmed_at: '2026-12-25T16:38:47Z',
    created_at: '2026-12-25T16:38:47Z',
    last_sign_in_at: isoOffset(-300_000),
    username: 'qinlen',
    language: 'tr',
    theme: 'cyber',
    sessions_count: 16,
    total_session_sec: 18900,
    total_events: 428,
    total_gacha_pulls: 42,
  },
  slots: [
    {
      slot: 1,
      revision: 34,
      updated_at: isoOffset(-240_000),
      is_flagged: false,
      flag_reason: null,
      summary: { trainerName: 'Qinlen', trainerLevel: 22, badgesCount: 5 },
      regionId: 'aether-ruins',
      badges: ['meadow-badge', 'tidal-badge', 'tectonic-badge', 'inferno-badge', 'aether-badge'],
      inventory: { gold: 24650, pokeball: 18, greatball: 12, ultraball: 8, summonOrb: 3, evoCrystal: 5 },
      gacha: { pulls: 42, pity: 0 },
      tower: { bestFloor: 11, points: 90 },
      fishingBestChain: 14,
      eggsHatched: 6,
      winStreak: 9,
      totalWins: 162,
      pokedexSeen: 174,
      pokedexCaught: 84,
      questsCompleted: 26,
      defeatedTrainers: 22,
      pcCount: 80,
      masteryCount: 4,
      claimedMilestonesCount: 7,
      party: [
        { speciesId: 'rayquaza', name: 'Rayquaza', level: 50, shiny: true, moves: ['dragonclaw', 'airslash', 'extremespeed', 'dragondance'] },
        { speciesId: 'charizard', name: 'Charizard', level: 48, shiny: false, moves: ['flamethrower', 'airslash', 'dragonclaw', 'roost'] },
        { speciesId: 'greninja', name: 'Greninja', level: 46, shiny: true, moves: ['surf', 'darkpulse', 'icebeam', 'uturn'] },
        { speciesId: 'garchomp', name: 'Garchomp', level: 47, shiny: false, moves: ['earthquake', 'dragonclaw', 'rockslide', 'swordsdance'] },
      ],
      topPc: [],
    },
  ],
  sessions: [
    { session_id: 's1', slot: 1, app_version: 'v0.64', device_type: 'desktop', language: 'tr', theme: 'cyber', started_at: isoOffset(-3600_000), last_seen_at: isoOffset(-120_000), duration_sec: 3480, screen_secs: { map: 2100, battle: 1380 } },
    { session_id: 's0', slot: 1, app_version: 'v0.63', device_type: 'mobile', language: 'tr', theme: 'pastel', started_at: isoOffset(-86400_000), last_seen_at: isoOffset(-83000_000), duration_sec: 3400, screen_secs: { map: 1900, battle: 1500 } },
  ],
  events: MOCK_USER_LOGS.logs.filter((l) => l.user_id === ADMIN_UID),
  ledger: [
    { id: 10, created_at: isoOffset(-120_000), slot: 1, action: 'gacha_pull', delta_gold: 0, payload: { banner: 'orb', count: 1 } },
    { id: 11, created_at: isoOffset(-900_000), slot: 1, action: 'shop_buy', delta_gold: -1800, payload: { item: 'ultraball', count: 2 } },
  ],
  gachaSummary: {
    totalPulls: 42,
    legendaryCount: 4,
    epicCount: 9,
    rareCount: 15,
    shinyCount: 2,
    guaranteedCount: 2,
    dailyCount: 16,
    goldCount: 14,
    crystalCount: 6,
    orbCount: 6,
    avgIvPct: 79,
  },
  gachaLogs: MOCK_GACHA_LOGS.filter((g) => g.user_id === ADMIN_UID),
  anticheat: [],
  gifts: [],
}

const MOCK_SECURITY = {
  anticheat: [
    { id: 1, user_id: RIVAL_UID, username: 'red_trainer', slot: 1, severity: 'flag', code: 'gold_spike', details: { delta: 95000 }, created_at: isoOffset(-7200_000) },
  ],
  errors: [],
  audit: [
    { id: 1, actor_user_id: ADMIN_UID, actor_email: ADMIN_EMAIL, action: 'access_granted', allowed: true, target_user_id: null, details: { source: 'check_access' }, created_at: isoOffset(-60_000) },
  ],
  announcements: MOCK_ANNOUNCEMENTS,
  gifts: [
    { id: 'gift-1', user_id: ADMIN_UID, username: 'qinlen', slot: 1, title: 'v0.64 Hoş Geldin Hediyesi', message: 'Yeni sürüm kutlaması!', rewards: { gold: 2500, summonOrb: 1 }, created_at: isoOffset(-1200_000), claimed_at: null, claimed_slot: null },
  ],
}

function makeLocalSeedSave() {
  const speciesPool = [
    ['rayquaza', 'Legendary', true, true, 'orb', 'orb'],
    ['garchomp', 'Epic', false, false, 'crystal', 'crystal'],
    ['charizard', 'Epic', false, false, 'gold', 'gold'],
    ['pikachu', 'Rare', true, false, 'daily', 'gold'],
    ['dragonite', 'Epic', false, false, 'orb', 'orb'],
    ['mewtwo', 'Legendary', false, true, 'orb', 'orb'],
    ['lucario', 'Rare', false, false, 'gold', 'gold'],
    ['greninja', 'Epic', false, false, 'crystal', 'crystal'],
    ['eevee', 'Uncommon', false, false, 'daily', 'gold'],
    ['bulbasaur', 'Common', false, false, 'gold', 'gold'],
    ['squirtle', 'Common', false, false, 'gold', 'gold'],
    ['gengar', 'Rare', false, false, 'crystal', 'crystal'],
  ]
  const gachaHistory = Array.from({ length: 24 }, (_, idx) => {
    const seq = 24 - idx
    const [sp, rarity, shiny, guaranteed, banner, payment] = speciesPool[idx % speciesPool.length]
    const ivs = shiny
      ? { hp: 31, atk: 31, def: 26, spa: 31, spd: 25, spe: 31 }
      : { hp: 22 + (seq % 9), atk: 24 + (seq % 7), def: 20 + (seq % 10), spa: 23 + (seq % 8), spd: 21 + (seq % 9), spe: 25 + (seq % 6) }
    const ivPct = Math.round(((ivs.hp + ivs.atk + ivs.def + ivs.spa + ivs.spd + ivs.spe) / 186) * 100)
    return {
      id: `seed-pull-${seq}`,
      pullSeq: seq,
      createdAt: isoOffset(-idx * 18 * 60_000),
      banner,
      payment,
      isDaily: banner === 'daily',
      batchSize: seq % 5 === 0 ? 10 : 1,
      speciesId: sp,
      rarity,
      shiny,
      guaranteed,
      pityBefore: guaranteed ? 59 : (seq - 1) % 60,
      pityAfter: guaranteed ? 0 : seq % 60,
      pinnedType: banner === 'orb' ? 'Dragon' : null,
      ivs,
      ivPercent: ivPct,
    }
  })

  return {
    schemaVersion: 3,
    saveId: 'seed-v064-guest',
    trainerName: 'AshV64',
    avatarSpeciesId: 'pikachu',
    regionId: 'verdant-meadow',
    playerPos: { x: 9, y: 11 },
    party: [
      {
        uid: 'seed-p1',
        speciesId: 'pikachu',
        name: 'Pikachu',
        dexNumber: 25,
        level: 28,
        types: ['Electric'],
        currentHp: 82,
        maxHp: 82,
        stats: { atk: 54, def: 42, spa: 60, spd: 48, spe: 78 },
        ivs: { hp: 28, atk: 26, def: 24, spa: 31, spd: 27, spe: 31 },
        stages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
        status: 'none',
        item: { id: 'oran-berry', name: 'Oran Berry', description: '' },
        ability: { name: 'Static', description: '' },
        moves: [
          { id: 'thunderbolt', name: 'Thunderbolt', type: 'Electric', category: 'Special', power: 90, accuracy: 100, pp: 15, maxPp: 15, description: '' },
        ],
        revealed: true,
        fainted: false,
        shield: 2,
        maxShield: 2,
        brokenTurns: 0,
        awakened: false,
      },
    ],
    pcBox: [],
    badges: ['meadow-badge', 'tidal-badge'],
    defeatedNpcIds: [],
    collectedLoot: [],
    inventory: {
      gold: 25000,
      pokeball: 15,
      greatball: 8,
      ultraball: 5,
      masterball: 1,
      potion: 10,
      superPotion: 5,
      hyperPotion: 2,
      revive: 3,
      skillShard: 5,
      evoCrystal: 6,
      xpCandyS: 4,
      xpCandyM: 2,
      xpCandyL: 1,
      summonShard: 12,
      summonOrb: 4,
    },
    pokedex: { pikachu: 'caught', charmander: 'caught', squirtle: 'seen', bulbasaur: 'seen', gyarados: 'seen' },
    gacha: { pulls: 24, pity: 14, pinnedType: 'Dragon' },
    gachaHistory,
    playtimeMs: 3600000,
  }
}

async function setupRoutes(page, roleMode) {
  await page.route(`https://${supaRef}.supabase.co/**`, async (route) => {
    const url = route.request().url()
    const json = (body, status = 200) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })

    if (url.includes('/auth/v1/user')) {
      if (roleMode === 'admin') return json(makeSession(ADMIN_UID, ADMIN_EMAIL, 'qinlen').user)
      return json({ error: 'unauthorized' }, 401)
    }
    if (url.includes('/rest/v1/profiles')) {
      return json({ id: ADMIN_UID, username: 'qinlen', language: 'tr', theme: 'pastel', created_at: '2026-12-25T16:38:47Z', updated_at: isoOffset(-60_000) })
    }
    if (url.includes('/rest/v1/game_saves')) return json([])
    if (url.includes('/rest/v1/game_announcements')) return json(MOCK_ANNOUNCEMENTS)
    if (url.includes('/rest/v1/player_gifts')) return json(roleMode === 'admin' ? MOCK_SECURITY.gifts : [])
    if (url.includes('/rest/v1/rpc/rpc_ingest_telemetry')) return json({ ok: true, accepted: 1 })
    if (url.includes('/rest/v1/rpc/rpc_admin_check_access')) {
      if (roleMode === 'admin') {
        return json({ is_admin: true, user_id: ADMIN_UID, email: ADMIN_EMAIL, username: 'qinlen', role: 'super_admin' })
      }
      return json({ is_admin: false })
    }
    if (url.includes('/rest/v1/rpc/rpc_admin_')) {
      if (roleMode !== 'admin') return json({ code: '42501', message: 'forbidden' }, 403)
      if (url.includes('rpc_admin_overview')) return json(MOCK_OVERVIEW)
      if (url.includes('rpc_admin_players')) return json(MOCK_PLAYERS)
      if (url.includes('rpc_admin_player_detail')) return json(MOCK_DETAIL)
      if (url.includes('rpc_admin_user_logs')) return json(MOCK_USER_LOGS)
      if (url.includes('rpc_admin_gacha_logs')) {
        return json({
          total: MOCK_GACHA_LOGS.length,
          summary: {
            totalPulls: 486,
            legendaryCount: 27,
            epicCount: 84,
            rareCount: 162,
            shinyCount: 8,
            guaranteedCount: 14,
            avgIvPct: 77,
            byBanner: { daily: 180, gold: 194, crystal: 48, orb: 64 },
          },
          logs: MOCK_GACHA_LOGS,
        })
      }
      if (url.includes('rpc_admin_security_health')) return json(MOCK_SECURITY)
      if (url.includes('rpc_admin_economy_gacha')) {
        return json({
          gachaSummary: { totalTransactions: 214, totalPulls: 486, dailyPulls: 180, goldPulls: 194, crystalPulls: 48, orbPulls: 64, tenPullPacks: 19, goldSpent: 342000, avgIvPct: 77, shinyPulls: 8 },
          rarityDist: { Legendary: { count: 27, shiny: 2 }, Epic: { count: 84, shiny: 3 }, Rare: { count: 162, shiny: 2 } },
          pinnedDist: [{ pinned_type: 'Dragon', cnt: 52 }],
          topPulled: [{ species_id: 'rayquaza', rarity: 'Legendary', cnt: 6, shiny_cnt: 1 }],
          shopLedger: [{ action: 'shop_buy', item_key: 'ultraball', tx_count: 34, qty_total: 150, net_gold: -135000 }],
          wealth: { avgGold: 9100, maxGold: 42150, totalGoldCirculating: 589000, totalEvoCrystals: 72, totalSummonOrbs: 34, totalMasterballs: 11 },
        })
      }
      return json({ ok: true })
    }
    return json({})
  })
}

async function assertZeroOverflow(page, label) {
  const diff = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  assert.ok(diff <= 1, `${label}: horizontal overflow detected (${diff}px)`)
}

const browser = await chromium.launch({ executablePath: chrome, headless: true })
const consoleErrors = []
const pageErrors = []

try {
  // ── 1. REWORKED TITLE SCREEN: Announcements (timed + scheduled), First 5 Updates, Version Selector & Archive ──
  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 840 } })
    const page = await ctx.newPage()
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
    page.on('pageerror', (e) => pageErrors.push(String(e)))
    await setupRoutes(page, 'guest')
    await page.goto(baseUrl, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-title-screen]')

    // Verify Announcements tab displays both live timed + upcoming scheduled announcements
    await page.click('[data-title-bulletin-tab="announcements"]')
    await page.waitForSelector('[data-title-announcement="ann-live-1"]')
    await page.waitForSelector('[data-title-announcement="ann-sched-2"]')
    const livePhase = await page.getAttribute('[data-title-announcement="ann-live-1"]', 'data-phase')
    const schedPhase = await page.getAttribute('[data-title-announcement="ann-sched-2"]', 'data-phase')
    assert.equal(livePhase, 'active', 'Live announcement should be active')
    assert.equal(schedPhase, 'upcoming', 'Scheduled announcement should show as upcoming')
    await assertZeroOverflow(page, 'TitleScreen Pastel 1366')
    await page.screenshot({ path: resolve(outDir, 'title-rework-pastel.png'), fullPage: false })

    // Switch to Cyber theme
    await page.click('button[aria-label="Tema değiştir"]')
    await page.waitForTimeout(220)
    await assertZeroOverflow(page, 'TitleScreen Cyber 1366')
    await page.screenshot({ path: resolve(outDir, 'title-rework-cyber.png'), fullPage: false })

    // Switch to Updates tab -> assert STRICTLY 5 initial updates (v0.64 -> v0.60)
    await page.click('[data-title-bulletin-tab="updates"]')
    await page.waitForSelector('[data-changelog-latest-list]')
    const initialCount = await page.locator('[data-changelog-latest-list] [data-changelog-item]').count()
    assert.equal(initialCount, 5, `Expected strictly 5 visible updates initially, got ${initialCount}`)
    const firstVer = await page.locator('[data-changelog-latest-list] [data-changelog-item]').first().getAttribute('data-changelog-item')
    assert.equal(firstVer, 'v0.64', 'Latest update must be v0.64')
    await page.screenshot({ path: resolve(outDir, 'title-updates-five-cyber.png'), fullPage: false })

    // Jump to v0.1 via version dropdown
    await page.selectOption('[data-changelog-select]', 'v0.1')
    await page.waitForSelector('[data-changelog-item="v0.1"]')
    // Open Archive modal and verify full version access
    await page.click('[data-changelog-archive-btn]')
    await page.waitForSelector('[data-changelog-archive-modal]')
    const archiveCount = await page.locator('[data-archive-version]').count()
    assert.ok(archiveCount >= 64, `Archive should expose all past versions (found ${archiveCount})`)
    await page.click('[data-archive-version="v0.1"]')
    await page.waitForSelector('[data-archive-detail="v0.1"]')
    await page.screenshot({ path: resolve(outDir, 'title-changelog-archive-cyber.png'), fullPage: false })
    await page.keyboard.press('Escape')

    // Mobile 390x844 & 360x740 TitleScreen checks
    await page.setViewportSize({ width: 390, height: 844 })
    await page.click('[data-title-bulletin-tab="announcements"]')
    await page.waitForTimeout(180)
    await assertZeroOverflow(page, 'TitleScreen Mobile 390')
    await page.screenshot({ path: resolve(outDir, 'title-rework-mobile.png'), fullPage: false })

    await page.setViewportSize({ width: 360, height: 740 })
    await page.waitForTimeout(120)
    await assertZeroOverflow(page, 'TitleScreen Mobile 360')
    await ctx.close()
  }

  // ── 2. GENSHIN-STYLE SUMMON HISTORY + WARP-ONLY MAP/POKEDEX CHECK ──
  {
    const seed = makeLocalSeedSave()
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 840 } })
    const page = await ctx.newPage()
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
    page.on('pageerror', (e) => pageErrors.push(String(e)))
    await page.addInitScript((saveObj) => {
      localStorage.setItem('pokebattle_rpg_save_v3', JSON.stringify(saveObj))
      localStorage.setItem('pokebattle.gacha.history.v1', JSON.stringify(saveObj.gachaHistory))
      localStorage.setItem('pokebattle.theme', 'pastel')
    }, seed)
    await setupRoutes(page, 'guest')

    await page.goto(baseUrl, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-title-screen]')
    await page.click('[data-play-guest]')
    await page.waitForSelector('.world-layout', { timeout: 10000 })

    // 2a. Verify Map Region Menu is Warp-Only (no teleport buttons, notice visible)
    await page.click('.region-name')
    await page.waitForSelector('.region-menu')
    await page.waitForSelector('[data-warp-only-notice]')
    const menuTeleportBtns = await page.locator('.region-menu button').count()
    assert.equal(menuTeleportBtns, 0, `Region menu must have 0 teleport buttons, found ${menuTeleportBtns}`)
    await page.screenshot({ path: resolve(outDir, 'map-warp-only-region-menu.png'), fullPage: false })
    // Close region menu
    await page.click('button[aria-label="Bölgeleri kapat"]')

    // 2b. Verify Pokédex has 0 habitat teleport buttons
    await page.click('.game-nav button[aria-label="Pokédex"]')
    await page.waitForTimeout(350)
    const habitatTeleportBtns = await page.locator('[data-habitat-travel]').count()
    assert.equal(habitatTeleportBtns, 0, 'Pokédex must NOT have habitat teleport buttons')
    await page.keyboard.press('Escape')
    await page.waitForTimeout(200)

    // 2c. Open Summon Altar -> Click History button -> Verify Genshin-style Summon History
    await page.click('.game-nav button:has-text("Menü")')
    await page.waitForTimeout(180)
    await page.click('.adventure-menu button:has-text("Çağırma")')
    await page.waitForSelector('[data-summon-history-btn]')
    await page.click('[data-summon-history-btn]')
    await page.waitForSelector('[data-summon-history-modal]')

    // Verify newest -> oldest ordering (#24 first, #15 tenth)
    const seqTexts = await page.locator('.shist-table tbody tr[data-history-row] .shist-col-seq').allTextContents()
    assert.equal(seqTexts.length, 10, 'Page 1 must display 10 records')
    assert.equal(seqTexts[0].trim(), '#24', 'First record must be newest (#24)')
    assert.equal(seqTexts[9].trim(), '#15', 'Tenth record on page 1 must be #15')

    // Expand first row to verify 6-IV details and zero clipping/overflow
    await page.locator('.shist-table tbody tr[data-history-row]').first().click()
    await page.waitForSelector('[data-history-detail="seed-pull-24"]')

    const desktopLayoutCheck = await page.evaluate(() => {
      const dlg = document.querySelector('.shist-modal')
      const body = document.querySelector('.shist-body')
      const table = document.querySelector('.shist-table')
      const dlgRect = dlg?.getBoundingClientRect()
      const cells = Array.from(document.querySelectorAll('.shist-table tbody tr[data-history-row] td'))
      const clippedCells = cells.filter((td) => td.scrollWidth > td.clientWidth + 2).length
      return {
        docOverflow: document.documentElement.scrollWidth - window.innerWidth,
        dlgOverflow: dlg ? dlg.scrollWidth - dlg.clientWidth : -1,
        bodyOverflow: body ? body.scrollWidth - body.clientWidth : -1,
        tableFits: Boolean(table && dlgRect && table.getBoundingClientRect().right <= dlgRect.right + 1),
        clippedCells,
      }
    })
    assert.ok(desktopLayoutCheck.docOverflow <= 1, `Desktop history doc overflow: ${desktopLayoutCheck.docOverflow}`)
    assert.ok(desktopLayoutCheck.dlgOverflow <= 1, `Desktop history modal overflow: ${desktopLayoutCheck.dlgOverflow}`)
    assert.ok(desktopLayoutCheck.bodyOverflow <= 1, `Desktop history body overflow: ${desktopLayoutCheck.bodyOverflow}`)
    assert.equal(desktopLayoutCheck.tableFits, true, 'History table must fit inside dialog without clipping')
    assert.equal(desktopLayoutCheck.clippedCells, 0, `Expected 0 clipped cells in desktop history table, got ${desktopLayoutCheck.clippedCells}`)
    await page.screenshot({ path: resolve(outDir, 'summon-history-desktop-pastel.png'), fullPage: false })

    // Test pagination -> Page 2 (#14 -> #5)
    await page.click('[data-history-next]')
    await page.waitForTimeout(120)
    const page2First = await page.locator('.shist-table tbody tr[data-history-row] .shist-col-seq').first().textContent()
    assert.equal(page2First?.trim(), '#14', 'Page 2 must start at #14')

    // Test Orb banner filter + Shiny filter
    await page.click('[data-history-banner="orb"]')
    await page.waitForTimeout(120)
    await page.click('[data-history-shiny]')
    await page.waitForTimeout(120)
    const shinyOrbCount = await page.locator('.shist-table tbody tr[data-history-row]').count()
    assert.ok(shinyOrbCount >= 1, 'Shiny + Orb filter must match seeded Shiny Rayquaza')

    // Reset filters for narrow desktop & mobile layout checks
    await page.click('[data-history-shiny]')
    await page.click('[data-history-banner="all"]')
    await page.waitForTimeout(120)

    // Narrow desktop 1024x768 check
    await page.setViewportSize({ width: 1024, height: 768 })
    await page.waitForTimeout(150)
    await assertZeroOverflow(page, 'SummonHistory 1024x768')

    // Mobile 390x844 check (adaptive cards, 0 overflow, zero clipping)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(180)
    const mobileCardsCount = await page.locator('.shist-cards .shist-card').count()
    assert.equal(mobileCardsCount, 10, 'Mobile must render 10 adaptive history cards')
    await page.locator('.shist-cards .shist-card-btn').first().click()
    await page.waitForSelector('.shist-cards [data-history-detail="seed-pull-24"]')
    const mobileLayoutCheck = await page.evaluate(() => {
      const dlg = document.querySelector('.shist-modal')
      const body = document.querySelector('.shist-body')
      const dlgRect = dlg?.getBoundingClientRect()
      const cards = Array.from(document.querySelectorAll('.shist-cards .shist-card'))
      const overflowCards = cards.filter((c) => dlgRect && c.getBoundingClientRect().right > dlgRect.right + 1).length
      return {
        docOverflow: document.documentElement.scrollWidth - window.innerWidth,
        dlgOverflow: dlg ? dlg.scrollWidth - dlg.clientWidth : -1,
        bodyOverflow: body ? body.scrollWidth - body.clientWidth : -1,
        overflowCards,
      }
    })
    assert.ok(mobileLayoutCheck.docOverflow <= 1, `Mobile 390 history doc overflow: ${mobileLayoutCheck.docOverflow}`)
    assert.ok(mobileLayoutCheck.dlgOverflow <= 1, `Mobile 390 history modal overflow: ${mobileLayoutCheck.dlgOverflow}`)
    assert.ok(mobileLayoutCheck.bodyOverflow <= 1, `Mobile 390 history body overflow: ${mobileLayoutCheck.bodyOverflow}`)
    assert.equal(mobileLayoutCheck.overflowCards, 0, `Mobile cards overflowing modal: ${mobileLayoutCheck.overflowCards}`)
    await page.screenshot({ path: resolve(outDir, 'summon-history-mobile.png'), fullPage: false })

    // Extra-narrow mobile 360x740 check
    await page.setViewportSize({ width: 360, height: 740 })
    await page.waitForTimeout(150)
    await assertZeroOverflow(page, 'SummonHistory Mobile 360')

    // Cyber theme desktop screenshot
    await page.setViewportSize({ width: 1366, height: 840 })
    await page.evaluate(() => {
      localStorage.setItem('pokebattle.theme', 'cyber')
      document.querySelector('[data-theme]')?.setAttribute('data-theme', 'cyber')
    })
    await page.waitForTimeout(150)
    await page.screenshot({ path: resolve(outDir, 'summon-history-desktop-cyber.png'), fullPage: false })
    await ctx.close()
  }

  // ── 3. ADMIN PANEL v2: Overview, Player X-Ray, User Logs, Gacha Logs, Announcement Studio ──
  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 840 } })
    const page = await ctx.newPage()
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
    page.on('pageerror', (e) => pageErrors.push(String(e)))
    await page.addInitScript(({ ref, session }) => {
      localStorage.setItem('pokebattle.auth.remember', '1')
      localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify(session))
    }, { ref: supaRef, session: makeSession(ADMIN_UID, ADMIN_EMAIL, 'qinlen') })
    await setupRoutes(page, 'admin')

    await page.goto(`${baseUrl}#admin`, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-admin-panel="ready"]')
    await page.waitForSelector('.adm-kpi-grid')
    await assertZeroOverflow(page, 'Admin v2 Overview Pastel')

    // Switch to Cyber theme
    await page.click('button[title="Tema değiştir"]')
    await page.waitForTimeout(180)
    await page.screenshot({ path: resolve(outDir, 'admin-overview-v2-cyber.png'), fullPage: false })

    // Players tab + Player Röntgen all 5 subtabs
    await page.click('[data-admin-tab="players"]')
    await page.waitForSelector('[data-inspect-player]')
    await page.click('[data-inspect-player]')
    await page.waitForSelector('[data-player-xray]')
    for (const st of ['sessions', 'logs', 'gacha', 'moderation']) {
      await page.click(`[data-player-subtab="${st}"]`)
      await page.waitForTimeout(120)
      if (st === 'gacha') {
        await page.screenshot({ path: resolve(outDir, 'admin-player-xray-gacha-cyber.png'), fullPage: false })
      }
    }

    // User Logs tab + JSON expand
    await page.click('[data-admin-tab="logs"]')
    await page.waitForSelector('[data-admin-user-logs] tbody tr')
    await page.locator('[data-admin-user-logs] tbody button:has-text("JSON")').first().click()
    await page.waitForSelector('.adm-json-pre')
    await assertZeroOverflow(page, 'Admin User Logs Desktop')
    await page.screenshot({ path: resolve(outDir, 'admin-user-logs-cyber.png'), fullPage: false })

    // Gacha Logs tab
    await page.click('[data-admin-tab="gacha"]')
    await page.waitForSelector('[data-admin-gacha-logs]')
    await assertZeroOverflow(page, 'Admin Gacha Logs Desktop')
    await page.screenshot({ path: resolve(outDir, 'admin-gacha-logs-cyber.png'), fullPage: false })

    // Security & Scheduled Announcement Studio (Pastel theme to prove contrast in both themes)
    await page.click('[data-admin-tab="liveops"]')
    await page.waitForSelector('[data-admin-announcement-studio]')
    await page.click('button[title="Tema değiştir"]')
    await page.fill('[data-ann-title-tr]', 'Hafta Sonu 2× Shiny Etkinliği')
    await page.fill('[data-ann-body-tr]', 'Cumartesi 12:00’de başlayıp 24 saat boyunca tüm biyomlarda geçerli olacak!')
    await page.click('[data-ann-schedule="scheduled"]')
    await page.click('[data-ann-duration="24h"]')
    await page.waitForSelector('[data-announcement-preview]')
    await assertZeroOverflow(page, 'Admin Announcement Studio Pastel')
    await page.screenshot({ path: resolve(outDir, 'admin-announcement-studio-pastel.png'), fullPage: false })

    // Mobile 390x844 Admin v2 check
    await page.setViewportSize({ width: 390, height: 844 })
    await page.click('[data-admin-tab="gacha"]')
    await page.waitForTimeout(200)
    await assertZeroOverflow(page, 'Admin v2 Mobile 390')
    await page.screenshot({ path: resolve(outDir, 'admin-v2-mobile.png'), fullPage: false })
    await ctx.close()
  }

  assert.deepEqual(consoleErrors, [], `Console errors: ${consoleErrors.join('; ')}`)
  assert.deepEqual(pageErrors, [], `Page errors: ${pageErrors.join('; ')}`)
  console.log(JSON.stringify({ ok: true, screenshotsDir: outDir, consoleErrors, pageErrors }))
} finally {
  await browser.close()
}
