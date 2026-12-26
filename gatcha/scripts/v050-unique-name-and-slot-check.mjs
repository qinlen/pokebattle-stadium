import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const baseUrl = process.env.CHECK_URL ?? 'http://127.0.0.1:4173/'
const outDir = resolve('docs/devlog-assets/v0.50')
mkdirSync(outDir, { recursive: true })

const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

// Read project ref from .env or .env.local so we seed the exact Supabase auth storage key.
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

const USER_ID = '11111111-1111-4111-8111-111111111111'
const USER_EMAIL = 'qa-v050@example.com'

function makeSave(trainerName, saveId = 'charmander-qa-v050') {
  return {
    schemaVersion: 3,
    saveId,
    trainerName,
    avatarSpeciesId: 'charmander',
    regionId: 'verdant-meadow',
    playerPos: { x: 10, y: 12 },
    party: [
      {
        uid: saveId,
        speciesId: 'charmander',
        name: 'Charmander',
        dexNumber: 4,
        types: ['Fire'],
        level: 5,
        xp: 0,
        xpToNext: 100,
        currentHp: 21,
        maxHp: 21,
        fainted: false,
        shiny: false,
        nature: 'Hardy',
        ivs: { hp: 15, atk: 15, def: 15, spa: 15, spd: 15, spe: 15 },
        evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
        stats: { hp: 21, atk: 11, def: 10, spa: 12, spd: 11, spe: 12 },
        ability: { id: 'blaze', name: 'Blaze', description: 'Powers up Fire-type moves.' },
        item: { id: 'none', name: 'None', description: '' },
        moves: [
          {
            id: 'scratch',
            name: 'Scratch',
            type: 'Normal',
            category: 'Physical',
            power: 40,
            accuracy: 100,
            pp: 35,
            maxPp: 35,
            priority: 0,
            description: 'Scratches the target.',
          },
        ],
        caughtBall: 'pokeball',
        caughtBiome: "Professor's Lab",
      },
    ],
    pcBox: [],
    badges: [],
    defeatedNpcIds: [],
    collectedLoot: [],
    inventory: {
      gold: 400,
      pokeball: 10,
      greatball: 3,
      ultraball: 0,
      masterball: 0,
      potion: 5,
      superPotion: 2,
      hyperPotion: 0,
      revive: 2,
      maxRevive: 0,
      ether: 0,
      fullHeal: 0,
      evoCrystal: 0,
      summonOrb: 0,
      summonShard: 0,
      skillShard: 0,
      xpCandyS: 0,
      xpCandyM: 0,
      xpCandyL: 0,
      abilityCapsule: 0,
      repel: 0,
    },
    pokedex: { charmander: 'caught' },
    journal: { entries: {}, activeQuestId: null, partner: { uid: saveId, form: 'blaze', wins: 0, rank: 1, completed: [] } },
    gacha: { pulls: 0, pity: 0 },
    playtimeMs: 12000,
  }
}

function makeSlotRow(slot, trainerName, revision = 1) {
  const saveData = makeSave(trainerName, `charmander-slot-${slot}`)
  return {
    slot,
    revision,
    schema_version: 3,
    updated_at: new Date().toISOString(),
    is_flagged: false,
    flag_reason: null,
    summary: {
      trainerName,
      trainerLevel: 1,
      badgesCount: 0,
      regionId: 'verdant-meadow',
      playtimeMs: 12000,
      partySpecies: ['charmander'],
      avatarSpeciesId: 'charmander',
    },
    save_data: saveData,
  }
}

function keyOf(name) {
  return String(name ?? '').trim().toLowerCase().replace(/\u0307/g, '')
}

async function attachMockSupabase(page, state) {
  const fakeSession = {
    access_token: 'mock-access-token',
    refresh_token: 'mock-refresh-token',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    token_type: 'bearer',
    user: {
      id: USER_ID,
      aud: 'authenticated',
      role: 'authenticated',
      email: USER_EMAIL,
      email_confirmed_at: new Date().toISOString(),
      app_metadata: { provider: 'email' },
      user_metadata: { username: 'qa_trainer' },
      created_at: new Date().toISOString(),
    },
  }

  await page.addInitScript(({ ref, session }) => {
    localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify(session))
    localStorage.setItem('pokebattle.auth.remember', '1')
  }, { ref: supaRef, session: fakeSession })

  await page.route('https://*.supabase.co/**', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    const method = req.method()
    const path = url.pathname

    const json = (body, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(body),
      })

    if (path.includes('/auth/v1/user')) {
      return json(fakeSession.user)
    }
    if (path.includes('/auth/v1/token')) {
      return json(fakeSession)
    }
    if (path.includes('/rest/v1/profiles')) {
      const profile = { id: USER_ID, username: 'qa_trainer', language: 'tr', theme: 'pastel' }
      if (req.headers().accept?.includes('vnd.pgrst.object+json')) return json(profile)
      return json([profile])
    }
    if (path.includes('/rest/v1/game_saves')) {
      const slotParam = url.searchParams.get('slot')
      const slotNum = slotParam ? Number(slotParam.replace('eq.', '')) : null

      if (method === 'DELETE') {
        if (slotNum) state.slots.delete(slotNum)
        return json([])
      }
      if (method === 'GET') {
        const wantSingle = req.headers().accept?.includes('vnd.pgrst.object+json') || url.searchParams.get('select')?.includes('save_data')
        if (slotNum) {
          const row = state.slots.get(slotNum) ?? null
          return wantSingle ? json(row) : json(row ? [row] : [])
        }
        return json([...state.slots.values()].sort((a, b) => a.slot - b.slot))
      }
    }
    if (path.includes('/rest/v1/rpc/rpc_check_trainer_name')) {
      const payload = req.postDataJSON() ?? {}
      const k = keyOf(payload.p_name)
      const excludeSlot = payload.p_exclude_slot
      const takenLocal = [...state.slots.values()].some(
        (row) => keyOf(row.summary.trainerName) === k && row.slot !== excludeSlot,
      )
      const takenRemote = state.remoteTaken.has(k)
      return json({ available: !(takenLocal || takenRemote) })
    }
    if (path.includes('/rest/v1/rpc/rpc_create_cloud_slot')) {
      const payload = req.postDataJSON() ?? {}
      const slot = Number(payload.p_slot)
      const saveData = payload.p_save_data
      const k = keyOf(saveData?.trainerName)
      const taken = [...state.slots.values()].some((r) => keyOf(r.summary.trainerName) === k) || state.remoteTaken.has(k)
      if (taken) {
        return json({ ok: false, rejected: true, flagged: false, code: 'trainer_name_taken' })
      }
      const row = {
        slot,
        revision: 1,
        schema_version: 3,
        updated_at: new Date().toISOString(),
        is_flagged: false,
        flag_reason: null,
        summary: {
          trainerName: saveData.trainerName,
          trainerLevel: 1,
          badgesCount: 0,
          regionId: saveData.regionId,
          playtimeMs: saveData.playtimeMs ?? 0,
          partySpecies: (saveData.party ?? []).map((m) => m.speciesId),
          avatarSpeciesId: saveData.avatarSpeciesId,
        },
        save_data: saveData,
      }
      state.slots.set(slot, row)
      return json({
        ok: true,
        revision: 1,
        updated_at: row.updated_at,
        inventory: saveData.inventory,
        gacha: { pulls: 0, pity: 0 },
      })
    }
    if (path.includes('/rest/v1/rpc/rpc_sync_cloud_save')) {
      const payload = req.postDataJSON() ?? {}
      const slot = Number(payload.p_slot)
      const existing = state.slots.get(slot)
      if (!existing) return json({ ok: false, conflict: true, reason: 'slot_missing' })
      const saveData = payload.p_save_data
      const k = keyOf(saveData?.trainerName)
      const taken = [...state.slots.values()].some((r) => r.slot !== slot && keyOf(r.summary.trainerName) === k) || state.remoteTaken.has(k)
      if (taken) {
        return json({ ok: false, rejected: true, flagged: false, code: 'trainer_name_taken' })
      }
      const nextRev = existing.revision + 1
      existing.revision = nextRev
      existing.updated_at = new Date().toISOString()
      existing.save_data = saveData
      existing.summary.trainerName = saveData.trainerName
      return json({
        ok: true,
        revision: nextRev,
        updated_at: existing.updated_at,
        is_flagged: false,
        inventory: saveData.inventory,
        gacha: saveData.gacha ?? { pulls: 0, pity: 0 },
      })
    }
    return json({})
  })
}

const consoleErrors = []
const pageErrors = []

const browser = await chromium.launch({ executablePath: chrome, headless: true })
try {
  // === Scenario 1: Duplicate trainer name (local slot + remote RPC) in Pastel ===
  const state1 = {
    slots: new Map([[1, makeSlotRow(1, 'Qinlen', 10)]]),
    remoteTaken: new Set(['remoteonly']),
  }
  const ctx1 = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
  const page1 = await ctx1.newPage()
  page1.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
  page1.on('pageerror', (e) => pageErrors.push(e.message))
  await attachMockSupabase(page1, state1)

  await page1.goto(baseUrl, { waitUntil: 'networkidle' })
  await page1.waitForSelector('[data-slot-card="1"]', { timeout: 15000 })
  await page1.locator('[data-slot-card="2"] button', { hasText: /Yeni Macera Başlat|Start New Adventure/ }).click()
  await page1.waitForSelector('[data-trainer-name-input]', { timeout: 15000 })

  const startBtn1 = page1.locator('button[aria-label*="Maceraya Başla"]')
  await page1.fill('[data-trainer-name-input]', 'qinlen')
  await page1.waitForSelector('[data-trainer-name-error="duplicate"]', { timeout: 5000 })
  await startBtn1.click({ force: true })
  assert.ok(await page1.locator('[data-trainer-name-input]').isVisible(), 'Çift adla (qinlen) başlanamamalı')
  await page1.locator('[data-trainer-name-error="duplicate"]').scrollIntoViewIfNeeded()
  await page1.waitForTimeout(200)
  await page1.screenshot({ path: resolve(outDir, 'duplicate-name-pastel.png'), fullPage: false })

  // Remote-only duplicate check via rpc_check_trainer_name
  await page1.fill('[data-trainer-name-input]', 'RemoteOnly')
  await page1.waitForSelector('[data-trainer-name-error="duplicate"]', { timeout: 6000 })
  await startBtn1.click({ force: true })
  assert.ok(await page1.locator('[data-trainer-name-input]').isVisible(), 'Sunucuda mevcut adla (RemoteOnly) başlanamamalı')

  // Unique name succeeds and enters map
  await page1.fill('[data-trainer-name-input]', 'YeniAd99')
  await page1.waitForSelector('[data-start-ready="true"]', { timeout: 6000 })
  await startBtn1.click()
  await page1.waitForSelector('.map-window', { timeout: 15000 })
  await ctx1.close()

  // === Scenario 2: Cyber screenshot of duplicate name ===
  const stateCyber = {
    slots: new Map([[1, makeSlotRow(1, 'Qinlen', 10)]]),
    remoteTaken: new Set(),
  }
  const ctxCyber = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
  const pageCyber = await ctxCyber.newPage()
  await attachMockSupabase(pageCyber, stateCyber)
  await pageCyber.goto(baseUrl, { waitUntil: 'networkidle' })
  await pageCyber.waitForSelector('[data-slot-card="1"]', { timeout: 15000 })
  await pageCyber.click('button[aria-label="Tema değiştir"], button[aria-label="Switch theme"]')
  await pageCyber.locator('[data-slot-card="2"] button', { hasText: /Yeni Macera Başlat|Start New Adventure/ }).click()
  await pageCyber.waitForSelector('[data-trainer-name-input]', { timeout: 15000 })
  await pageCyber.fill('[data-trainer-name-input]', 'QINLEN')
  await pageCyber.waitForSelector('[data-trainer-name-error="duplicate"]', { timeout: 5000 })
  await pageCyber.locator('[data-trainer-name-error="duplicate"]').scrollIntoViewIfNeeded()
  await pageCyber.waitForTimeout(200)
  await pageCyber.screenshot({ path: resolve(outDir, 'duplicate-name-cyber.png'), fullPage: false })
  await ctxCyber.close()

  // === Scenario 3: Enter Slot 1 -> Return to Slots -> Delete Slot 1 -> Reopen Slot 1 ===
  const state3 = {
    slots: new Map([[1, makeSlotRow(1, 'Qinlen', 12)]]),
    remoteTaken: new Set(),
  }
  const ctx3 = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
  const page3 = await ctx3.newPage()
  page3.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
  page3.on('pageerror', (e) => pageErrors.push(e.message))
  await attachMockSupabase(page3, state3)

  await page3.goto(baseUrl, { waitUntil: 'networkidle' })
  await page3.waitForSelector('[data-slot-card="1"]', { timeout: 15000 })
  await page3.locator('[data-slot-card="1"] button', { hasText: /Devam Et|Continue/ }).click()
  await page3.waitForSelector('.map-window', { timeout: 15000 })
  await page3.waitForTimeout(1200)
  assert.ok(await page3.locator('.map-window').isVisible(), 'Slot 1 açıldıktan sonra harita açık kalmalı')

  // Return to title / slots screen from map header cloud/slots button
  await page3.locator('button[title*="Slot"], button[aria-label*="Slot"], button[data-open-title]').first().click()
  await page3.waitForSelector('[data-slot-card="1"]', { timeout: 15000 })

  // Delete Slot 1
  await page3.locator('[data-slot-card="1"] button[aria-label*="Slot 1"]').click()
  await page3.locator('[data-slot-card="1"] button', { hasText: /Sil Onayla|Confirm Delete/ }).click()
  await page3.locator('[data-slot-card="1"] button', { hasText: /Yeni Macera Başlat|Start New Adventure/ }).waitFor({ timeout: 10000 })

  // Reopen Slot 1 right away!
  await page3.locator('[data-slot-card="1"] button', { hasText: /Yeni Macera Başlat|Start New Adventure/ }).click()
  await page3.waitForSelector('[data-trainer-name-input]', { timeout: 15000 })
  await page3.fill('[data-trainer-name-input]', 'YeniSlot1')
  await page3.waitForSelector('[data-start-ready="true"]', { timeout: 6000 })
  await page3.locator('button[aria-label*="Maceraya Başla"]').click()
  await page3.waitForSelector('.map-window', { timeout: 15000 })
  await page3.waitForTimeout(1200)
  assert.ok(await page3.locator('.map-window').isVisible(), 'Slot 1 silinip tekrar açıldığında harita açık kalmalı')
  const hudText = await page3.textContent('.trainer-profile')
  assert.ok(hudText?.includes('YeniSlot1'), `HUD içinde YeniSlot1 görünmeli, gelen: ${hudText}`)
  await page3.screenshot({ path: resolve(outDir, 'slot-reopen-map.png'), fullPage: false })
  await ctx3.close()

  assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join('; ')}`)
  assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join('; ')}`)
  console.log(JSON.stringify({ ok: true, consoleErrors, pageErrors }, null, 2))
} finally {
  await browser.close()
}
