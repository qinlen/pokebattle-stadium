import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const baseUrl = process.env.CHECK_URL ?? 'http://127.0.0.1:4173/'
const outDir = resolve('artifacts/admin-telemetry-check')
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
const INTRUDER_UID = '22222222-2222-4222-8222-222222222222'
const INTRUDER_EMAIL = 'intruder@example.com'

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

const MOCK_OVERVIEW = {
  kpis: {
    totalUsers: 48,
    totalProfiles: 48,
    totalSlots: 64,
    flaggedSlots: 1,
    dau: 19,
    wau: 37,
    mau: 48,
    cloudSessions: 142,
    guestSessions: 53,
    avgSessionSec: 1840,
    totalPlaytimeMs: 394200000,
    battlesTotal: 2684,
    catchesTotal: 912,
    gachaPulls: 418,
    questsCompleted: 274,
    errors24h: 0,
    anticheat24h: 1,
    activeAnnouncements: 1,
  },
  daily: [
    { day: '2026-12-20', cloud_sessions: 14, guest_sessions: 6, total_play_sec: 19800, battles_total: 240, battles_won: 215, battles_lost: 18, catches_total: 84, balls_thrown: 190, quests_completed: 29, gacha_pulls: 41, gold_earned: 62000, gold_spent: 54000, client_errors: 0 },
    { day: '2026-12-21', cloud_sessions: 18, guest_sessions: 8, total_play_sec: 25400, battles_total: 315, battles_won: 282, battles_lost: 22, catches_total: 108, balls_thrown: 245, quests_completed: 34, gacha_pulls: 55, gold_earned: 81000, gold_spent: 72000, client_errors: 0 },
    { day: '2026-12-22', cloud_sessions: 16, guest_sessions: 5, total_play_sec: 22100, battles_total: 290, battles_won: 261, battles_lost: 19, catches_total: 97, balls_thrown: 210, quests_completed: 31, gacha_pulls: 48, gold_earned: 74000, gold_spent: 68500, client_errors: 0 },
    { day: '2026-12-23', cloud_sessions: 21, guest_sessions: 9, total_play_sec: 31200, battles_total: 410, battles_won: 370, battles_lost: 27, catches_total: 142, balls_thrown: 318, quests_completed: 45, gacha_pulls: 72, gold_earned: 105000, gold_spent: 93000, client_errors: 0 },
    { day: '2026-12-24', cloud_sessions: 25, guest_sessions: 10, total_play_sec: 36800, battles_total: 465, battles_won: 418, battles_lost: 31, catches_total: 159, balls_thrown: 362, quests_completed: 48, gacha_pulls: 84, gold_earned: 118000, gold_spent: 102000, client_errors: 0 },
    { day: '2026-12-25', cloud_sessions: 23, guest_sessions: 7, total_play_sec: 33400, battles_total: 448, battles_won: 404, battles_lost: 29, catches_total: 152, balls_thrown: 340, quests_completed: 42, gacha_pulls: 64, gold_earned: 112000, gold_spent: 96000, client_errors: 0 },
    { day: '2026-12-26', cloud_sessions: 25, guest_sessions: 8, total_play_sec: 35900, battles_total: 516, battles_won: 466, battles_lost: 34, catches_total: 170, balls_thrown: 385, quests_completed: 45, gacha_pulls: 54, gold_earned: 124000, gold_spent: 108000, client_errors: 0 },
  ],
  funnel: { registered: 48, createdSlot: 45, caught3Plus: 38, badge1: 31, badge3: 17, badge6: 6, apexTower: 5 },
  splits: { devices: { desktop: 128, mobile: 59, tablet: 8 }, languages: { tr: 161, en: 34 }, themes: { pastel: 104, cyber: 91 } },
  storage: { rawEvents: 4820, sessions: 195, economyLedger: 612, dbSizeMb: 28.4 },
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
      last_sign_in_at: '2026-12-26T15:10:00Z',
      slot_count: 1,
      max_trainer_level: 18,
      max_badges: 4,
      total_playtime_ms: 14400000,
      is_flagged: false,
      trainer_names: ['Qinlen'],
      last_save_at: '2026-12-26T15:09:00Z',
      session_count: 12,
      last_seen_at: '2026-12-26T15:11:00Z',
      anticheat_count: 0,
      is_admin: true,
    },
    {
      user_id: INTRUDER_UID,
      email: 'rival@example.com',
      username: 'red_trainer',
      language: 'tr',
      theme: 'pastel',
      created_at: '2026-12-26T10:00:00Z',
      last_sign_in_at: '2026-12-26T14:40:00Z',
      slot_count: 1,
      max_trainer_level: 9,
      max_badges: 2,
      total_playtime_ms: 5400000,
      is_flagged: true,
      trainer_names: ['RedTR'],
      last_save_at: '2026-12-26T14:38:00Z',
      session_count: 4,
      last_seen_at: '2026-12-26T14:41:00Z',
      anticheat_count: 1,
      is_admin: false,
    },
  ],
}

const MOCK_DETAIL = {
  found: true,
  user: {
    user_id: ADMIN_UID,
    email: ADMIN_EMAIL,
    email_confirmed_at: '2026-12-25T16:38:47Z',
    created_at: '2026-12-25T16:38:47Z',
    last_sign_in_at: '2026-12-26T15:10:00Z',
    username: 'qinlen',
    language: 'tr',
    theme: 'cyber',
    sessions_count: 12,
    total_session_sec: 14400,
  },
  slots: [
    {
      slot: 1,
      revision: 28,
      updated_at: '2026-12-26T15:09:00Z',
      is_flagged: false,
      flag_reason: null,
      summary: { trainerName: 'Qinlen', trainerLevel: 18, badgesCount: 4 },
      regionId: 'crimson-caldera',
      badges: ['meadow-badge', 'tidal-badge', 'tectonic-badge', 'inferno-badge'],
      inventory: { gold: 14850, pokeball: 18, greatball: 9, ultraball: 6, summonOrb: 2, evoCrystal: 3 },
      gacha: { pulls: 24, pity: 14 },
      tower: { bestFloor: 7, points: 45 },
      fishingBestChain: 11,
      eggsHatched: 4,
      winStreak: 6,
      totalWins: 118,
      pokedexSeen: 146,
      pokedexCaught: 62,
      questsCompleted: 19,
      defeatedTrainers: 16,
      pcCount: 58,
      party: [
        { speciesId: 'charizard', name: 'Charizard', level: 42, shiny: false, moves: ['flamethrower', 'airslash', 'dragonclaw', 'roost'] },
        { speciesId: 'greninja', name: 'Greninja', level: 40, shiny: true, moves: ['surf', 'darkpulse', 'icebeam', 'uturn'] },
        { speciesId: 'garchomp', name: 'Garchomp', level: 41, shiny: false, moves: ['earthquake', 'dragonclaw', 'rockslide', 'swordsdance'] },
        { speciesId: 'pikachu', name: 'Pikachu', level: 39, shiny: false, moves: ['thunderbolt', 'voltswitch', 'grassknot', 'quickattack'] },
      ],
      topPc: [],
    },
  ],
  events: [
    { id: 1, created_at: '2026-12-26T15:08:00Z', slot: 1, event_type: 'battle_end', region_id: 'crimson-caldera', species_id: 'magmar', payload: { kind: 'wild', outcome: 'caught' } },
    { id: 2, created_at: '2026-12-26T15:02:00Z', slot: 1, event_type: 'quest_event', region_id: 'crimson-caldera', species_id: null, payload: { action: 'complete', questId: 'caldera-forge-1' } },
  ],
  ledger: [
    { id: 10, created_at: '2026-12-26T14:55:00Z', slot: 1, action: 'gacha_pull', delta_gold: -1800, payload: { count: 1 } },
    { id: 11, created_at: '2026-12-26T14:40:00Z', slot: 1, action: 'shop_buy', delta_gold: -1800, payload: { item: 'ultraball', count: 2 } },
  ],
  anticheat: [],
  gifts: [],
}

const MOCK_POKE_SKILLS = {
  starters: [
    { species_id: 'charmander', starter_picks: 14 },
    { species_id: 'froakie', starter_picks: 9 },
    { species_id: 'pikachu', starter_picks: 7 },
    { species_id: 'bulbasaur', starter_picks: 6 },
    { species_id: 'gible', starter_picks: 4 },
  ],
  pokemon: [
    { species_id: 'charizard', starter_picks: 0, encountered: 0, caught: 0, ko_wild: 0, fled_wild: 0, shiny_seen: 0, shiny_caught: 0, battle_deployed: 312, battle_lead: 194, battle_wins: 278, gacha_pulled: 5, evolved_into: 11, released: 0, egg_hatched: 1 },
    { species_id: 'pikachu', starter_picks: 7, encountered: 88, caught: 54, ko_wild: 26, fled_wild: 8, shiny_seen: 2, shiny_caught: 2, battle_deployed: 245, battle_lead: 110, battle_wins: 204, gacha_pulled: 8, evolved_into: 0, released: 4, egg_hatched: 2 },
    { species_id: 'greninja', starter_picks: 0, encountered: 0, caught: 0, ko_wild: 0, fled_wild: 0, shiny_seen: 0, shiny_caught: 0, battle_deployed: 221, battle_lead: 132, battle_wins: 198, gacha_pulled: 3, evolved_into: 8, released: 0, egg_hatched: 0 },
  ],
  livePartyMeta: [
    { species_id: 'charizard', in_parties: 18, avg_level: 38.4, shiny_count: 1 },
    { species_id: 'pikachu', in_parties: 15, avg_level: 27.1, shiny_count: 2 },
    { species_id: 'greninja', in_parties: 12, avg_level: 36.2, shiny_count: 1 },
  ],
  topSkills: [
    { move_id: 'flamethrower', times_used: 842, super_effective: 318, crits: 56, wins_used_in: 412, shard_upgrades: 19, species_count: 14 },
    { move_id: 'thunderbolt', times_used: 731, super_effective: 290, crits: 48, wins_used_in: 365, shard_upgrades: 15, species_count: 11 },
    { move_id: 'earthquake', times_used: 615, super_effective: 274, crits: 39, wins_used_in: 320, shard_upgrades: 14, species_count: 12 },
  ],
  speciesSkills: [
    { species_id: 'charizard', move_id: 'flamethrower', times_used: 410, super_effective: 165, crits: 28, wins_used_in: 215, shard_upgrades: 11 },
    { species_id: 'pikachu', move_id: 'thunderbolt', times_used: 388, super_effective: 152, crits: 24, wins_used_in: 192, shard_upgrades: 9 },
    { species_id: 'garchomp', move_id: 'earthquake', times_used: 344, super_effective: 148, crits: 21, wins_used_in: 178, shard_upgrades: 8 },
  ],
}

const MOCK_BATTLES = {
  battles: [
    { battle_kind: 'wild', region_id: 'verdant-meadow', total: 1140, wins: 980, losses: 32, flees: 128, catches: 420, total_turns: 3420, mega_uses: 18, bond_uses: 54, terrain_triggers: 72 },
    { battle_kind: 'boss', region_id: 'crimson-caldera', total: 44, wins: 29, losses: 15, flees: 0, catches: 0, total_turns: 396, mega_uses: 24, bond_uses: 31, terrain_triggers: 19 },
  ],
  opponents: [
    { battle_kind: 'boss', region_id: 'crimson-caldera', opponent_id: 'caldera-boss', total: 44, wins: 29, losses: 15, flees: 0, total_turns: 396 },
    { battle_kind: 'boss', region_id: 'verdant-meadow', opponent_id: 'meadow-boss', total: 68, wins: 59, losses: 9, flees: 0, total_turns: 410 },
  ],
  balls: [
    { item_key: 'pokeball', thrown: 920, catch_success: 448, bought: 610, dropped_wild: 42, dropped_trainer: 18, dropped_boss: 0, field_looted: 15 },
    { item_key: 'greatball', thrown: 510, catch_success: 318, bought: 320, dropped_wild: 14, dropped_trainer: 24, dropped_boss: 8, field_looted: 22 },
    { item_key: 'ultraball', thrown: 220, catch_success: 172, bought: 150, dropped_wild: 4, dropped_trainer: 12, dropped_boss: 16, field_looted: 18 },
    { item_key: 'masterball', thrown: 6, catch_success: 6, bought: 0, dropped_wild: 0, dropped_trainer: 0, dropped_boss: 6, field_looted: 0 },
  ],
  items: [
    { item_key: 'xpCandyS', thrown: 0, catch_success: 0, used_in_battle: 0, used_in_bag: 148, dropped_wild: 66, dropped_trainer: 42, dropped_boss: 14, dropped_penalty: 9, field_looted: 0, bought: 84, sold: 6, gold_spent: 37800, gold_earned: 1350 },
    { item_key: 'potion', thrown: 0, catch_success: 0, used_in_battle: 185, used_in_bag: 112, dropped_wild: 19, dropped_trainer: 28, dropped_boss: 0, dropped_penalty: 3, field_looted: 44, bought: 210, sold: 10, gold_spent: 37800, gold_earned: 900 },
  ],
  minigames: { fishingGrades: { perfect: 74, good: 118, miss: 46 }, campRecipes: [{ recipe_id: 'catch-stew', cnt: 39 }], eggsHatched: 42 },
}

const MOCK_ECON = {
  gachaSummary: { totalTransactions: 214, totalPulls: 418, dailyPulls: 164, goldPulls: 190, crystalPulls: 14, orbPulls: 50, tenPullPacks: 16, goldSpent: 321000 },
  rarityDist: { Common: { count: 235, shiny: 1 }, Uncommon: { count: 112, shiny: 0 }, Rare: { count: 48, shiny: 1 }, Epic: { count: 19, shiny: 0 }, Legendary: { count: 4, shiny: 0 } },
  pinnedDist: [{ pinned_type: 'Dragon', cnt: 42 }, { pinned_type: 'Fire', cnt: 35 }, { pinned_type: 'none', cnt: 137 }],
  shopLedger: [
    { action: 'shop_buy', item_key: 'pokeball', tx_count: 85, qty_total: 610, net_gold: -91500 },
    { action: 'shop_buy', item_key: 'ultraball', tx_count: 34, qty_total: 150, net_gold: -135000 },
    { action: 'craft_orb', item_key: '-', tx_count: 28, qty_total: 36, net_gold: 0 },
  ],
  wealth: { avgGold: 8420, maxGold: 42150, totalGoldCirculating: 538880, totalEvoCrystals: 64, totalSummonOrbs: 29, totalMasterballs: 9 },
}

const MOCK_QUESTS = {
  quests: [
    { quest_id: 'meadow-patrol-1', archetype: 'Keşif', accepted: 36, completed: 31, declined: 2 },
    { quest_id: 'coast-anglers-2', archetype: 'Av', accepted: 24, completed: 18, declined: 4 },
  ],
  archetypes: [
    { archetype: 'Keşif', accepted: 94, completed: 79, declined: 7 },
    { archetype: 'Savaş', accepted: 86, completed: 71, declined: 11 },
    { archetype: 'Av', accepted: 72, completed: 58, declined: 9 },
    { archetype: 'Saha', accepted: 64, completed: 52, declined: 6 },
  ],
  regions: [
    { region_id: 'verdant-meadow', active_slots: 22 },
    { region_id: 'azure-coast', active_slots: 16 },
    { region_id: 'obsidian-mines', active_slots: 12 },
    { region_id: 'crimson-caldera', active_slots: 9 },
    { region_id: 'aether-ruins', active_slots: 5 },
  ],
  participation: { totalSlots: 64, slotsWithCompletedQuests: 49, avgCompletedPerSlot: 4.28, totalCompletedAcrossSaves: 274 },
}

const MOCK_SECURITY = {
  anticheat: [
    { id: 1, user_id: INTRUDER_UID, username: 'red_trainer', slot: 1, severity: 'flag', code: 'gold_spike', details: { delta: 95000 }, created_at: '2026-12-26T14:38:00Z' },
  ],
  errors: [],
  audit: [
    { id: 1, actor_user_id: ADMIN_UID, actor_email: ADMIN_EMAIL, action: 'access_granted', allowed: true, target_user_id: null, details: { source: 'check_access' }, created_at: '2026-12-26T15:11:00Z' },
    { id: 2, actor_user_id: INTRUDER_UID, actor_email: 'rival@example.com', action: 'access_denied', allowed: false, target_user_id: null, details: { source: 'check_access' }, created_at: '2026-12-26T14:42:00Z' },
  ],
  announcements: [
    {
      id: 'ann-1',
      title_tr: 'Hafta Sonu Sürü Akını Etkinliği!',
      body_tr: 'Tüm bölgelerde Shiny şansı yüksek Sürü Akınları aktif. Yeni Komuta Merkezi yayında!',
      title_en: 'Weekend Mass Outbreak Event!',
      body_en: 'Mass Outbreaks are live across all regions!',
      severity: 'event',
      is_active: true,
      starts_at: '2026-12-26T10:00:00Z',
      ends_at: null,
      created_at: '2026-12-26T10:00:00Z',
      updated_at: '2026-12-26T10:00:00Z',
    },
  ],
  gifts: [
    { id: 'gift-1', user_id: ADMIN_UID, username: 'qinlen', slot: 1, title: 'Açılış Hediyesi', message: 'İyi oyunlar!', rewards: { gold: 1500, ultraball: 5 }, created_at: '2026-12-26T12:00:00Z', claimed_at: null, claimed_slot: null },
  ],
}

async function setupRoutes(page, roleMode) {
  await page.route(`https://${supaRef}.supabase.co/**`, async (route) => {
    const url = route.request().url()
    const json = (body, status = 200) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })

    if (url.includes('/auth/v1/user')) {
      if (roleMode === 'admin') return json(makeSession(ADMIN_UID, ADMIN_EMAIL, 'qinlen').user)
      if (roleMode === 'intruder') return json(makeSession(INTRUDER_UID, INTRUDER_EMAIL, 'intruder').user)
      return json({ error: 'unauthorized' }, 401)
    }
    if (url.includes('/rest/v1/profiles')) {
      const u = roleMode === 'admin'
        ? { id: ADMIN_UID, username: 'qinlen', language: 'tr', theme: 'pastel', created_at: '2026-12-25T16:38:47Z', updated_at: '2026-12-26T15:00:00Z' }
        : { id: INTRUDER_UID, username: 'intruder', language: 'tr', theme: 'pastel', created_at: '2026-12-26T10:00:00Z', updated_at: '2026-12-26T10:00:00Z' }
      return json(u)
    }
    if (url.includes('/rest/v1/game_saves')) return json([])
    if (url.includes('/rest/v1/game_announcements')) return json(MOCK_SECURITY.announcements)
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
      if (url.includes('rpc_admin_pokemon_and_skills')) return json(MOCK_POKE_SKILLS)
      if (url.includes('rpc_admin_battles_drops_balls')) return json(MOCK_BATTLES)
      if (url.includes('rpc_admin_economy_gacha')) return json(MOCK_ECON)
      if (url.includes('rpc_admin_quests_world')) return json(MOCK_QUESTS)
      if (url.includes('rpc_admin_security_health')) return json(MOCK_SECURITY)
      return json({ ok: true })
    }
    return json({})
  })
}

const browser = await chromium.launch({ executablePath: chrome, headless: true })
const consoleErrors = []
const pageErrors = []

try {
  // 1. GUEST CHECK: No admin button visible; #admin shows stealth login gate only
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
    const page = await ctx.newPage()
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
    page.on('pageerror', (e) => pageErrors.push(String(e)))
    await setupRoutes(page, 'guest')
    await page.goto(baseUrl, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-title-screen]')
    assert.equal(await page.locator('[data-open-admin]').count(), 0, 'Guest must NOT see Admin button')

    await page.goto(`${baseUrl}#admin`, { waitUntil: 'networkidle' })
    await page.waitForSelector('.adm-gate-card')
    assert.equal(await page.locator('[data-admin-panel="ready"]').count(), 0, 'Guest must NOT enter Admin Panel')
    await ctx.close()
  }

  // 2. INTRUDER CHECK: Non-admin signed-in user sees NO Admin button and #admin bounces them out!
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
    const page = await ctx.newPage()
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
    page.on('pageerror', (e) => pageErrors.push(String(e)))
    await page.addInitScript(({ ref, session }) => {
      localStorage.setItem('pokebattle.auth.remember', '1')
      localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify(session))
    }, { ref: supaRef, session: makeSession(INTRUDER_UID, INTRUDER_EMAIL, 'intruder') })
    await setupRoutes(page, 'intruder')
    await page.goto(`${baseUrl}#admin`, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-title-screen]', { timeout: 8000 })
    assert.equal(await page.locator('[data-admin-panel="ready"]').count(), 0, 'Intruder must be bounced out of Admin Panel')
    assert.equal(await page.locator('[data-open-admin]').count(), 0, 'Intruder must NOT see Admin button')
    await ctx.close()
  }

  // 3. VERIFIED ADMIN (qinlen) CHECK + SCREENSHOTS (Pastel, Cyber, Player Inspector, LiveOps, Mobile)
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 820 } })
    const page = await ctx.newPage()
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
    page.on('pageerror', (e) => pageErrors.push(String(e)))
    await page.addInitScript(({ ref, session }) => {
      localStorage.setItem('pokebattle.auth.remember', '1')
      localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify(session))
    }, { ref: supaRef, session: makeSession(ADMIN_UID, ADMIN_EMAIL, 'qinlen') })
    await setupRoutes(page, 'admin')

    await page.goto(baseUrl, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-title-screen]')
    await page.waitForSelector('[data-open-admin]')
    await page.screenshot({ path: resolve(outDir, 'title-liveops-admin-badge-pastel.png'), fullPage: false })

    // Open Admin Panel via verified Admin button
    await page.click('[data-open-admin]')
    await page.waitForSelector('[data-admin-panel="ready"]')
    await page.waitForSelector('.adm-highlights')
    const overflowDesktop = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    assert.equal(overflowDesktop, 0, 'Admin desktop must have 0 horizontal overflow')
    await page.screenshot({ path: resolve(outDir, 'admin-overview-pastel.png'), fullPage: false })

    // Switch to Cyber theme inside Admin Panel
    await page.click('button[title="Tema değiştir"]')
    await page.waitForTimeout(200)
    await page.screenshot({ path: resolve(outDir, 'admin-overview-cyber.png'), fullPage: false })

    // Players tab + open Deep Player Inspector
    await page.click('[data-admin-tab="players"]')
    await page.waitForSelector('.adm-table')
    await page.locator('[data-inspect-player]').first().click()
    await page.waitForSelector('[data-player-xray]')
    await page.screenshot({ path: resolve(outDir, 'admin-player-inspector-cyber.png'), fullPage: false })

    await page.keyboard.press('Escape')
    // Walk remaining tabs to guarantee zero runtime errors
    for (const tabId of ['pokemon', 'skills', 'battles', 'economy', 'quests', 'liveops']) {
      await page.click(`[data-admin-tab="${tabId}"]`)
      await page.waitForTimeout(180)
      if (tabId === 'battles') {
        await page.screenshot({ path: resolve(outDir, 'admin-battles-balls-cyber.png'), fullPage: false })
      }
      if (tabId === 'liveops') {
        await page.screenshot({ path: resolve(outDir, 'admin-security-liveops-cyber.png'), fullPage: false })
      }
    }

    // Mobile 390x844 check
    await page.setViewportSize({ width: 390, height: 844 })
    await page.click('.adm-menu')
    await page.click('dialog [data-admin-tab="overview"]')
    await page.waitForTimeout(200)
    const overflowMobile = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    assert.equal(overflowMobile, 0, 'Admin mobile must have 0 horizontal overflow')
    await page.screenshot({ path: resolve(outDir, 'admin-overview-mobile.png'), fullPage: false })
    await ctx.close()
  }

  assert.deepEqual(consoleErrors, [], `Console errors: ${consoleErrors.join('; ')}`)
  assert.deepEqual(pageErrors, [], `Page errors: ${pageErrors.join('; ')}`)
  console.log(JSON.stringify({ ok: true, consoleErrors, pageErrors }))
} finally {
  await browser.close()
}
