import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createClient } from '@supabase/supabase-js'

function readEnvLocal() {
  const txt = readFileSync(resolve('.env.local'), 'utf8')
  const env = {}
  for (const line of txt.split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/)
    if (m) env[m[1]] = m[2].trim()
  }
  return env
}

const env = readEnvLocal()
const url = process.env.VITE_SUPABASE_URL ?? env.VITE_SUPABASE_URL
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? env.VITE_SUPABASE_PUBLISHABLE_KEY
const email = process.env.E2E_EMAIL ?? 'anticheat.e2e@pokebattle-stadium.pages.dev'
const password = process.env.E2E_PASSWORD ?? 'AntiCheat!2026'

if (!url || !key) throw new Error('Missing Supabase env vars')
const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

function assert(cond, msg, detail) {
  if (!cond) {
    console.error('FAIL:', msg, detail ?? '')
    process.exitCode = 1
    throw new Error(`Assertion failed: ${msg}`)
  }
  console.log('PASS:', msg)
}

function makeStarterSave(overrides = {}) {
  return {
    schemaVersion: 3,
    saveId: 'starter-e2e-1',
    trainerName: 'RankedTester',
    avatarSpeciesId: 'charmander',
    regionId: 'verdant-meadow',
    playerPos: { x: 10, y: 10 },
    party: [
      {
        uid: 'mon-starter-1',
        speciesId: 'charmander',
        name: 'Charmander',
        level: 5,
        currentHp: 20,
        maxHp: 20,
        ivs: { hp: 15, atk: 15, def: 15, spa: 15, spd: 15, spe: 15 },
      },
    ],
    pcBox: [],
    badges: [],
    defeatedNpcIds: [],
    inventory: {
      gold: 400, pokeball: 8, greatball: 2, ultraball: 0, masterball: 0,
      potion: 5, superPotion: 2, hyperPotion: 0, revive: 1, skillShard: 1,
      evoCrystal: 0, xpCandyS: 0, xpCandyM: 0, xpCandyL: 0, summonShard: 0, summonOrb: 0,
    },
    pokedex: { charmander: 'caught' },
    gacha: { pulls: 0, pity: 0 },
    playtimeMs: 1000,
    ...overrides,
  }
}

async function run() {
  // Sign in (or sign up if not yet created; Confirm Email is disabled on this project)
  let auth = await supabase.auth.signInWithPassword({ email, password })
  if (auth.error) {
    auth = await supabase.auth.signUp({ email, password, options: { data: { username: 'anticheat_e2e' } } })
  }
  assert(!auth.error && auth.data.user && auth.data.session, 'Signed in disposable E2E user', auth.error?.message)
  const userId = auth.data.user.id

  // Ensure profile exists
  await supabase.from('profiles').upsert({ id: userId, username: 'anticheat_e2e', language: 'tr', theme: 'pastel' }, { onConflict: 'id' })

  // Clean any leftover slot 1 from earlier run
  await supabase.from('game_saves').delete().eq('user_id', userId).eq('slot', 1)

  // 1. Direct INSERT on game_saves MUST fail (42501 permission denied)
  const directInsert = await supabase.from('game_saves').insert({
    user_id: userId,
    slot: 1,
    schema_version: 3,
    revision: 1,
    summary: {},
    save_data: makeStarterSave(),
  })
  assert(Boolean(directInsert.error), 'Direct game_saves INSERT blocked', directInsert.error)
  assert(directInsert.error.code === '42501', 'Direct INSERT returned 42501 permission denied', directInsert.error)

  // 2a. rpc_create_cloud_slot MUST reject forged starter (badge + level 50)
  const forged = await supabase.rpc('rpc_create_cloud_slot', {
    p_slot: 1,
    p_save_data: makeStarterSave({
      badges: ['meadow-badge'],
      party: [{ uid: 'mon-1', speciesId: 'mewtwo', name: 'Mewtwo', level: 50, currentHp: 180, maxHp: 180 }],
    }),
  })
  assert(!forged.error && forged.data?.ok === false && forged.data?.rejected === true, 'Forged starter rejected', forged.data ?? forged.error)

  // 2b. rpc_create_cloud_slot creates legitimate starter & force-resets gold to 400
  const created = await supabase.rpc('rpc_create_cloud_slot', {
    p_slot: 1,
    p_save_data: makeStarterSave({
      inventory: {
        gold: 999999, pokeball: 99, greatball: 2, ultraball: 0, masterball: 0,
        potion: 5, superPotion: 2, hyperPotion: 0, revive: 1, skillShard: 1,
        evoCrystal: 0, xpCandyS: 0, xpCandyM: 0, xpCandyL: 0, summonShard: 0, summonOrb: 0,
      },
    }),
  })
  assert(!created.error && created.data?.ok === true, 'Legitimate starter slot created', created.data ?? created.error)
  assert(created.data.inventory.gold === 400 && created.data.inventory.pokeball === 8, 'Starter inventory force-overwritten to defaults', created.data.inventory)
  let rev = created.data.revision

  // 3. Direct UPDATE on game_saves MUST fail (42501 permission denied)
  const directUpdate = await supabase
    .from('game_saves')
    .update({ save_data: makeStarterSave() })
    .eq('user_id', userId)
    .eq('slot', 1)
  assert(Boolean(directUpdate.error) && directUpdate.error.code === '42501', 'Direct game_saves UPDATE blocked (42501)', directUpdate.error)

  // 4. rpc_shop_buy (pokeball x2 => -300 gold => 100, pokeball 8 -> 10) + locked item + insufficient gold
  const buyOk = await supabase.rpc('rpc_shop_buy', { p_slot: 1, p_item_key: 'pokeball', p_count: 2 })
  assert(!buyOk.error && buyOk.data?.ok === true && buyOk.data.inventory.gold === 100 && buyOk.data.inventory.pokeball === 10, 'rpc_shop_buy deducted 300 gold and added 2 pokeballs', buyOk.data ?? buyOk.error)
  rev = buyOk.data.revision

  const buyLocked = await supabase.rpc('rpc_shop_buy', { p_slot: 1, p_item_key: 'ultraball', p_count: 1 })
  assert(!buyLocked.error && buyLocked.data?.ok === false && buyLocked.data?.error === 'item_locked', 'rpc_shop_buy rejected locked item (ultraball)', buyLocked.data)

  const buyPoor = await supabase.rpc('rpc_shop_buy', { p_slot: 1, p_item_key: 'pokeball', p_count: 5 })
  assert(!buyPoor.error && buyPoor.data?.ok === false && buyPoor.data?.error === 'insufficient_gold', 'rpc_shop_buy rejected insufficient gold', buyPoor.data)

  // 5. rpc_shop_sell (pokeball x2 => +150 gold => 250, pokeball 10 -> 8) + reject masterball
  const sellOk = await supabase.rpc('rpc_shop_sell', { p_slot: 1, p_item_key: 'pokeball', p_count: 2 })
  assert(!sellOk.error && sellOk.data?.ok === true && sellOk.data.inventory.gold === 250 && sellOk.data.inventory.pokeball === 8, 'rpc_shop_sell credited 150 gold', sellOk.data ?? sellOk.error)
  rev = sellOk.data.revision

  const sellMaster = await supabase.rpc('rpc_shop_sell', { p_slot: 1, p_item_key: 'masterball', p_count: 1 })
  assert(!sellMaster.error && sellMaster.data?.ok === false && sellMaster.data?.error === 'not_sellable', 'rpc_shop_sell rejected masterball', sellMaster.data)

  // 6. rpc_gacha_pull (daily free) + reject second daily in same window
  const gacha1 = await supabase.rpc('rpc_gacha_pull', { p_slot: 1, p_payment: 'gold', p_count: 1, p_daily: true, p_pinned_type: null })
  assert(!gacha1.error && gacha1.data?.ok === true && gacha1.data.pulls.length === 1 && gacha1.data.gacha.pulls === 1, 'rpc_gacha_pull daily rolled on server', gacha1.data ?? gacha1.error)
  rev = gacha1.data.revision
  const srvGacha = gacha1.data.gacha

  const gacha2 = await supabase.rpc('rpc_gacha_pull', { p_slot: 1, p_payment: 'gold', p_count: 1, p_daily: true, p_pinned_type: null })
  assert(!gacha2.error && gacha2.data?.ok === false && gacha2.data?.error === 'already_claimed', 'rpc_gacha_pull rejected duplicate daily claim', gacha2.data)

  // 7. rpc_craft_summon_orb rejected at 0 shards, succeeds after valid +15 shard sync
  const craftFail = await supabase.rpc('rpc_craft_summon_orb', { p_slot: 1, p_amount: 1 })
  assert(!craftFail.error && craftFail.data?.ok === false && craftFail.data?.error === 'insufficient_shards', 'rpc_craft_summon_orb rejected <15 shards', craftFail.data)

  // 8. Legitimate sync (+250 gold, +15 shards, +10s playtime) updates leaderboard with is_verified=true
  const legitSync = await supabase.rpc('rpc_sync_cloud_save', {
    p_slot: 1,
    p_expected_revision: rev,
    p_save_data: makeStarterSave({
      inventory: { ...sellOk.data.inventory, gold: 500, summonShard: 15 },
      gacha: srvGacha,
      playtimeMs: 12000,
    }),
    p_force: false,
  })
  assert(!legitSync.error && legitSync.data?.ok === true && legitSync.data.is_flagged === false, 'Legitimate rpc_sync_cloud_save accepted', legitSync.data ?? legitSync.error)
  rev = legitSync.data.revision

  const craftOk = await supabase.rpc('rpc_craft_summon_orb', { p_slot: 1, p_amount: 1 })
  assert(!craftOk.error && craftOk.data?.ok === true && craftOk.data.inventory.summonShard === 0 && craftOk.data.inventory.summonOrb === 1, 'rpc_craft_summon_orb succeeded (15 shards -> 1 orb)', craftOk.data ?? craftOk.error)
  rev = craftOk.data.revision

  const lbBefore = await supabase.rpc('rpc_get_leaderboard', { p_limit: 50 })
  assert(!lbBefore.error && Array.isArray(lbBefore.data) && lbBefore.data.some((r) => r.user_id === userId && r.is_verified === true), 'Verified slot appears on rpc_get_leaderboard', lbBefore.data)

  // 9. Cheated sync (gold spike -> 999999) MUST be rejected, flagged, and hidden from leaderboard
  const cheatSync = await supabase.rpc('rpc_sync_cloud_save', {
    p_slot: 1,
    p_expected_revision: rev,
    p_save_data: makeStarterSave({
      inventory: { ...craftOk.data.inventory, gold: 999999 },
      gacha: srvGacha,
      playtimeMs: 15000,
    }),
    p_force: false,
  })
  assert(!cheatSync.error && cheatSync.data?.ok === false && cheatSync.data?.rejected === true && cheatSync.data?.flagged === true && cheatSync.data?.code === 'gold_spike', 'Cheated gold_spike rejected & flagged', cheatSync.data ?? cheatSync.error)

  const lbAfter = await supabase.rpc('rpc_get_leaderboard', { p_limit: 50 })
  assert(!lbAfter.error && Array.isArray(lbAfter.data) && !lbAfter.data.some((r) => r.user_id === userId), 'Flagged slot removed from rpc_get_leaderboard', lbAfter.data)

  // Verify economy_ledger rows recorded
  const ledger = await supabase.from('economy_ledger').select('action, delta_gold').eq('user_id', userId).order('id', { ascending: true })
  assert(!ledger.error && Array.isArray(ledger.data) && ledger.data.length >= 5, 'economy_ledger recorded all server actions', ledger.data)

  console.log('\nALL ANTI-CHEAT & SERVER AUTHORITY CHECKS PASSED:', {
    userId,
    ledgerActions: ledger.data.map((r) => `${r.action}(${r.delta_gold})`),
    rolledSpecies: gacha1.data.pulls[0].speciesId,
  })
}

run().catch((err) => {
  console.error(err)
  process.exit(1)
})
