import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_DEV_URL ?? 'http://localhost:5173/'
const out = resolve(process.env.ARENA_OUT ?? 'artifacts/plan4')
mkdirSync(out, { recursive: true })
const sections = (process.env.SECTIONS ?? 'mirror,shiny,giant,giantshiny,armor,break,boundary,guard,guardreal,save,types').split(',')
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const browser = await chromium.launch({ executablePath: chrome, headless: true })
const errors = []

async function newMapPage(query = '?qa=1&plan4=1&mapdebug=1') {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const page = await context.newPage()
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(`${base}${query}`, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: /Maceraya Başla/ }).click()
  await page.waitForSelector('.map-window', { timeout: 15000 })
  await page.waitForTimeout(1200)
  return page
}

async function gotoRegion(page, name) {
  await page.locator('.region-name').click()
  await page.waitForSelector('.region-menu', { timeout: 5000 })
  await page.locator('.region-menu button', { hasText: name }).first().click()
  await page.waitForTimeout(1400)
}

async function enterBattle(page) {
  await page.getByRole('button', { name: 'Vahşi Pokémon Ara' }).click({ force: true })
  await page.waitForSelector('.move-card', { timeout: 15000 })
  await page.waitForTimeout(700)
}

const readBattle = (page) => page.evaluate(() => {
  const turnEl = document.querySelector('[data-battle-turn]')
  const mirror = document.querySelector('[data-mirror-phase]')
  const giant = document.querySelector('[data-giant-part]')
  return {
    turn: turnEl ? Number(turnEl.getAttribute('data-battle-turn')) : null,
    mirrorPhase: mirror?.getAttribute('data-mirror-phase') ?? null,
    mirrorMove: mirror?.getAttribute('data-mirror-move') ?? null,
    giantPart: giant?.getAttribute('data-giant-part') ?? null,
    giantPrep: giant?.getAttribute('data-giant-prep') ?? null,
    giantPrepTurn: Number(giant?.getAttribute('data-giant-prep-turn') ?? 0),
    giantBonus: giant?.getAttribute('data-giant-bonus') ?? null,
    giantArmorHits: Number(giant?.getAttribute('data-giant-armor-hits') ?? 0),
    giantArmorOpen: giant?.getAttribute('data-giant-armor-open') === 'true',
    foeShield: (() => {
      const el = document.querySelector('[data-side="foe"][data-shield]')
      return el ? Number(el.getAttribute('data-shield')) : null
    })(),
    foeShieldMax: (() => {
      const el = document.querySelector('[data-side="foe"][data-shield-max]')
      return el ? Number(el.getAttribute('data-shield-max')) : null
    })(),
    foeBrokenTurns: (() => {
      const el = document.querySelector('[data-side="foe"][data-broken-turns]')
      return el ? Number(el.getAttribute('data-broken-turns')) : null
    })(),
    foeBroken: (() => {
      const el = document.querySelector('[data-side="foe"][data-broken]')
      return el ? el.getAttribute('data-broken') === 'true' : null
    })(),
    foeBreakPeak: (() => {
      const el = document.querySelector('[data-side="foe"][data-break-peak]')
      return el ? Number(el.getAttribute('data-break-peak')) : null
    })(),
    playerShield: (() => {
      const el = document.querySelector('[data-side="player"][data-shield]')
      return el ? Number(el.getAttribute('data-shield')) : null
    })(),
    playerShieldMax: (() => {
      const el = document.querySelector('[data-side="player"][data-shield-max]')
      return el ? Number(el.getAttribute('data-shield-max')) : null
    })(),
    battleOver: document.querySelectorAll('.move-card').length === 0,
    statusCards: document.querySelectorAll('[data-move-status="true"]').length,
    attackCards: document.querySelectorAll('[data-move-status="false"]').length,
    eligibleCards: document.querySelectorAll('[data-mirror-eligible="true"]').length,
    ineligibleCards: document.querySelectorAll('[data-mirror-eligible="false"]').length,
  }
})

const readShiny = (page) => page.evaluate(() => ({
  ring: !!document.querySelector('.shiny-encounter'),
  ringText: document.querySelector('.shiny-encounter')?.textContent?.trim() ?? null,
  spriteShiny: document.querySelectorAll('.battle-stage [data-shiny="true"]').length,
  headerShiny: document.body.textContent?.includes('Shiny şansı') ?? false,
  prompt: document.querySelector('.battle-prompt')?.textContent?.trim() ?? null,
}))

async function waitIdle(page) {
  await page.waitForFunction(
    () => document.querySelectorAll('.move-card:not([disabled])').length > 0,
    null,
    { timeout: 10000 },
  ).catch(() => {})
  await page.waitForTimeout(150)
}

async function clickCard(page, kind) {
  const selector = kind === 'status' ? '[data-move-status="true"]:not([disabled])' : '[data-move-status="false"]:not([disabled])'
  const card = page.locator(selector).first()
  if (!(await card.count())) return false
  await card.click({ force: true })
  await page.waitForTimeout(1500)
  return true
}

async function clickUntilTurnAdvances(page, kind) {
  const before = (await readBattle(page)).turn
  for (let attempt = 0; attempt < 5; attempt++) {
    await waitIdle(page)
    await clickCard(page, kind)
    const now = (await readBattle(page)).turn
    if (now !== null && before !== null && now > before) return { advanced: true, from: before, to: now, attempts: attempt + 1 }
  }
  return { advanced: false, from: before, to: (await readBattle(page)).turn, attempts: 5 }
}

/** Iska ve bagisiklik vurusu ilerletmedigi icin kosul saglanana kadar saldiri tekrarlanir. */
async function clickUntil(page, kind, predicate, maxTurns = 8) {
  const start = await readBattle(page)
  for (let attempt = 0; attempt < maxTurns; attempt++) {
    const state = await readBattle(page)
    if (predicate(state)) return { reached: true, attempts: attempt, turn: state.turn, state }
    await waitIdle(page)
    await clickCard(page, kind)
    await page.waitForTimeout(400)
  }
  const final = await readBattle(page)
  return { reached: predicate(final), attempts: maxTurns, turn: final.turn, state: final, from: start.turn }
}

async function clickEligibleCard(page) {
  const card = page.locator('[data-mirror-eligible="true"]').first()
  if (!(await card.count())) return clickUntilTurnAdvances(page, 'attack')
  const before = (await readBattle(page)).turn
  for (let attempt = 0; attempt < 5; attempt++) {
    await waitIdle(page)
    await card.click({ force: true })
    await page.waitForTimeout(1500)
    const now = (await readBattle(page)).turn
    if (now !== null && before !== null && now > before) return { advanced: true, from: before, to: now, attempts: attempt + 1 }
  }
  return { advanced: false, from: before, to: (await readBattle(page)).turn, attempts: 5 }
}

const result = { sections, errors }

// ---------- A) Ayna: pencerede başarısız (uygunsuz) hamle ----------
if (sections.includes('mirror')) {
  const page = await newMapPage()
  await enterBattle(page)
  const timeline = []
  const snap = async (label) => {
    const s = await readBattle(page)
    timeline.push({ label, ...s })
    return s
  }
  await snap('tur1')
  const step1 = await clickUntilTurnAdvances(page, 'status')
  const atTurn2 = await snap('tur2-pencere')
  const failStep = await clickUntilTurnAdvances(page, 'status')
  const afterFail = await snap('tur3-basarisiz-sonrasi')
  const step3 = await clickUntilTurnAdvances(page, 'status')
  const atTurn4 = await snap('tur4-pencere')
  const copyStep = await clickEligibleCard(page)
  const afterCopy = await snap('tur5-kopya')
  await page.screenshot({ path: resolve(out, 'mirror-failed-turn.png') })
  result.mirrorFailed = { step1, atTurn2, failStep, afterFail, step3, atTurn4, copyStep, afterCopy, timeline }
  await page.context().close()
}

// ---------- B) Ayna: Shiny varyantı ----------
if (sections.includes('shiny')) {
  const page = await newMapPage('?qa=1&plan4=1&shiny=1&mapdebug=1')
  await enterBattle(page)
  const shinyAtStart = await readShiny(page)
  const turn1 = await readBattle(page)
  const step1 = await clickUntilTurnAdvances(page, 'attack')
  const turn2 = await readBattle(page)
  const shinyAtWindow = await readShiny(page)
  const attempts = []
  let copied = null
  for (let i = 0; i < 4; i++) {
    const before = await readBattle(page)
    if (before.mirrorPhase === 'copied') { copied = before; break }
    const step = await clickEligibleCard(page)
    const after = await readBattle(page)
    attempts.push({
      before: before.turn,
      phaseBefore: before.mirrorPhase,
      step,
      after: after.turn,
      phaseAfter: after.mirrorPhase,
      move: after.mirrorMove,
      log: await page.locator('.battle-log li').last().textContent().catch(() => null),
    })
    if (after.mirrorPhase === 'copied') { copied = after; break }
    if (after.turn !== null && after.turn >= 5) break
  }
  const shinyAfterCopy = await readShiny(page)
  await page.screenshot({ path: resolve(out, 'mirror-shiny.png') })
  result.mirrorShiny = { shinyAtStart, turn1, step1, turn2, shinyAtWindow, attempts, copied, shinyAfterCopy }
  await page.context().close()
}

// ---------- C) Dev: hazırlığın kendiliğinden çözülmesi ----------
if (sections.includes('giant')) {
  const attempts = []
  for (let attempt = 1; attempt <= 3; attempt++) {
    const page = await newMapPage()
    await gotoRegion(page, 'Obsidian')
    await enterBattle(page)
    const timeline = []
    const snap = async (label) => {
      const s = await readBattle(page)
      timeline.push({ label, turn: s.turn, prep: s.giantPrep, prepTurn: s.giantPrepTurn, part: s.giantPart })
      return s
    }
    await snap('tur1')
    const steps = []
    for (let i = 0; i < 4; i++) {
      const step = await clickUntilTurnAdvances(page, 'attack')
      steps.push(step)
      await snap(`tur${step.to ?? '?'}`)
      if (step.to !== null && step.to >= 5) break
    }
    const final = await readBattle(page)
    await page.screenshot({ path: resolve(out, 'giant-auto-resolve.png') })
    attempts.push({ attempt, timeline, steps, final })
    await page.context().close()
    if (timeline.some((t) => t.prep === 'resolved')) break
  }
  result.giantAutoResolve = { attempts }
}

// ---------- D) Dev + Shiny: parça kesintisi Shiny varyantında ----------
if (sections.includes('giantshiny')) {
  const page = await newMapPage('?qa=1&plan4=1&shiny=1&mapdebug=1')
  await gotoRegion(page, 'Obsidian')
  await enterBattle(page)
  const shinyAtStart = await readShiny(page)
  const turn1 = await readBattle(page)
  const buttons = await page.$$eval('[data-giant-part-btn]', (nodes) =>
    nodes.map((node) => node.getAttribute('data-giant-part-btn')),
  )
  let wingSelect = null
  const wingButton = page.locator('[data-giant-part-btn="wing"]')
  if (await wingButton.count()) {
    await wingButton.first().click({ force: true })
    await waitIdle(page)
    wingSelect = await readBattle(page)
  }
  const step = await clickUntilTurnAdvances(page, 'attack')
  const after = await readBattle(page)
  const shinyAfter = await readShiny(page)
  await page.screenshot({ path: resolve(out, 'giant-shiny-cut.png') })
  result.giantShiny = { shinyAtStart, turn1, buttons, wingSelect, step, after, shinyAfter }
  await page.context().close()
}

// ---------- E) Dev + Shiny: zırh açma ve kalkan bonusu ----------
if (sections.includes('armor')) {
  const page = await newMapPage('?qa=1&plan4=1&shiny=1&mapdebug=1&qaHp=4000')
  await gotoRegion(page, 'Obsidian')
  await enterBattle(page)
  const shinyAtStart = await readShiny(page)
  const buttons = await page.$$eval('[data-giant-part-btn]', (nodes) =>
    nodes.map((node) => node.getAttribute('data-giant-part-btn')),
  )
  const timeline = []
  const snap = async (label) => {
    const s = await readBattle(page)
    timeline.push({
      label, turn: s.turn, part: s.giantPart, armorHits: s.giantArmorHits,
      armorOpen: s.giantArmorOpen, bonus: s.giantBonus, foeShield: s.foeShield,
    })
    return s
  }
  const start = await snap('tur1-baslangic')
  const armorButton = page.locator('[data-giant-part-btn="armor"]')
  let armorSelect = null
  if (await armorButton.count()) {
    await armorButton.first().click({ force: true })
    await waitIdle(page)
    armorSelect = await snap('zirh-secili')
  }
  const step1 = await clickUntil(page, 'attack', (s) => s.giantArmorHits >= 1)
  const afterHit1 = await snap('zirh-vurus-1')
  const step2 = await clickUntil(page, 'attack', (s) => s.giantArmorOpen)
  const afterHit2 = await snap('zirh-vurus-2-eklem-acik')
  const bodyButton = page.locator('[data-giant-part-btn="body"]')
  let bodySelect = null
  if (await bodyButton.count()) {
    await waitIdle(page)
    await bodyButton.first().click({ force: true })
    await waitIdle(page)
    bodySelect = await snap('govde-secili')
  }
  const step3 = await clickUntil(page, 'attack', (s) => s.giantBonus !== '0' && s.giantBonus !== null)
  const afterBody = await snap('govde-vurus-kalkan-bonus')
  await page.screenshot({ path: resolve(out, 'giant-armor-shield.png') })
  result.giantArmor = {
    shinyAtStart, buttons, start, armorSelect, step1, afterHit1, step2, afterHit2,
    bodySelect, step3, afterBody, timeline,
    shieldDelta: start.foeShield !== null && afterBody.foeShield !== null
      ? start.foeShield - afterBody.foeShield
      : null,
  }
  await page.context().close()
}

// ---------- E2) Dev + Shiny: kalkan sıfıra inince kırılma turu sayacı ----------
if (sections.includes('break')) {
  const page = await newMapPage('?qa=1&plan4=1&shiny=1&mapdebug=1&qaHp=4000&qaShield=1')
  await gotoRegion(page, 'Obsidian')
  await enterBattle(page)
  const timeline = []
  const snap = async (label) => {
    const s = await readBattle(page)
    timeline.push({
      label, turn: s.turn, part: s.giantPart, shield: s.foeShield,
      brokenTurns: s.foeBrokenTurns, broken: s.foeBroken, peak: s.foeBreakPeak, over: s.battleOver,
    })
    return s
  }
  const start = await snap('tur1-baslangic')
  const armorButton = page.locator('[data-giant-part-btn="armor"]')
  let armorSelect = null
  if (await armorButton.count()) {
    await armorButton.first().click({ force: true })
    await waitIdle(page)
    armorSelect = await snap('zirh-secili')
  }
  const armorStep = await clickUntil(page, 'attack', (s) => s.giantArmorOpen || s.battleOver, 8)
  const armorOpen = await snap('zirh-acik-kalkan-1')
  const bodyButton = page.locator('[data-giant-part-btn="body"]')
  let bodySelect = null
  if (await bodyButton.count()) {
    await waitIdle(page)
    await bodyButton.first().click({ force: true })
    await waitIdle(page)
    bodySelect = await snap('govde-secili')
  }
  const breakStep = await clickUntil(page, 'attack', (s) => s.foeShield === 0 || s.battleOver, 8)
  const afterBreak = await snap('kalkan-sifir')
  const breakLogs = await page.locator('.battle-log li').allTextContents()
  const skipLogs = breakLogs.filter((text) => text.includes('kalkanı kırıldığı için'))
  const turn1Step = await clickUntilTurnAdvances(page, 'attack')
  const afterBrokenTurn1 = await snap('kirik-tur-1')
  const turn2Step = await clickUntilTurnAdvances(page, 'attack')
  const afterBrokenTurn2 = await snap('kirik-tur-2')
  await page.screenshot({ path: resolve(out, 'giant-shield-break.png') })
  result.giantBreak = {
    start, armorSelect, armorStep, armorOpen, bodySelect, breakStep, afterBreak, skipLogs,
    turn1Step, afterBrokenTurn1, turn2Step, afterBrokenTurn2, timeline,
    breakPeak: afterBreak.foeBreakPeak,
    shieldRestored: afterBrokenTurn2.foeShield === start.foeShield,
  }
  await page.context().close()
}

// ---------- E3) Dev + Shiny: zırh bonusu kalan kalkanı tam sıfıra indirir ----------
if (sections.includes('boundary')) {
  const page = await newMapPage('?qa=1&plan4=1&shiny=1&mapdebug=1&qaHp=4000&qaShield=2')
  await gotoRegion(page, 'Obsidian')
  await enterBattle(page)
  const timeline = []
  const snap = async (label) => {
    const s = await readBattle(page)
    timeline.push({
      label, turn: s.turn, part: s.giantPart, armorHits: s.giantArmorHits,
      armorOpen: s.giantArmorOpen, bonus: s.giantBonus, shield: s.foeShield,
      brokenTurns: s.foeBrokenTurns, over: s.battleOver,
    })
    return s
  }
  const start = await snap('tur1-baslangic')
  const armorButton = page.locator('[data-giant-part-btn="armor"]')
  let armorSelect = null
  if (await armorButton.count()) {
    await armorButton.first().click({ force: true })
    await waitIdle(page)
    armorSelect = await snap('zirh-secili')
  }
  const armorStep = await clickUntil(page, 'attack', (s) => s.giantArmorOpen || s.battleOver, 8)
  const armorOpen = await snap('zirh-acik-kalkan-2')
  const bodyAgain = page.locator('[data-giant-part-btn="body"]')
  let bodySelect = null
  if (await bodyAgain.count()) {
    await waitIdle(page)
    await bodyAgain.first().click({ force: true })
    await waitIdle(page)
    bodySelect = await snap('govde-secili')
  }
  const bonusStep = await clickUntil(
    page, 'attack',
    (s) => (s.giantBonus !== '0' && s.giantBonus !== null) || s.battleOver,
    8,
  )
  const afterBonus = await snap('bonus-kalkan-1')
  await page.screenshot({ path: resolve(out, 'giant-shield-boundary.png') })
  result.giantBoundary = {
    start, armorSelect, armorStep, armorOpen, bodySelect, bonusStep, afterBonus, timeline,
    shieldBefore: armorOpen.foeShield,
    shieldAfter: afterBonus.foeShield,
    bonus: afterBonus.giantBonus,
    stayedPositive: afterBonus.foeShield !== null && afterBonus.foeShield > 0,
    broke: afterBonus.foeBrokenTurns !== null && afterBonus.foeBrokenTurns > 0,
  }
  await page.context().close()
}

// ---------- E4) Savunma duruşu: tur sonunda +1 kalkan ----------
if (sections.includes('guard')) {
  const page = await newMapPage('?qa=1&plan4=1&mapdebug=1&qaHp=4000&qaPlayerShield=1')
  await gotoRegion(page, 'Obsidian')
  await enterBattle(page)
  const timeline = []
  const snap = async (label) => {
    const s = await readBattle(page)
    timeline.push({
      label, turn: s.turn, playerShield: s.playerShield, playerShieldMax: s.playerShieldMax,
      foeShield: s.foeShield, over: s.battleOver,
    })
    return s
  }
  const start = await snap('tur1-baslangic')
  const guardButton = page.locator('[data-stance-btn="guard"]')
  let guardSelect = null
  if (await guardButton.count()) {
    await guardButton.first().click({ force: true })
    await page.waitForTimeout(200)
    guardSelect = await snap('savunma-secili')
  }
  const guardPressed = await guardButton.first().getAttribute('aria-pressed').catch(() => null)
  const step = await clickUntilTurnAdvances(page, 'attack')
  const afterGuard = await snap('kalkan-artti')
  await page.screenshot({ path: resolve(out, 'guard-shield-regen.png') })
  result.guardRegen = {
    start, guardSelect, guardPressed, step, afterGuard, timeline,
    shieldBefore: start.playerShield,
    shieldAfter: afterGuard.playerShield,
    shieldDelta: start.playerShield !== null && afterGuard.playerShield !== null
      ? afterGuard.playerShield - start.playerShield
      : null,
    cappedAtMax: afterGuard.playerShield !== null && afterGuard.playerShieldMax !== null
      ? afterGuard.playerShield <= afterGuard.playerShieldMax
      : null,
  }
  await page.context().close()
}

// ---------- E5) Savunma duruşu: gerçek hasar sonrası yenilenme (yapay kalkan yok) ----------
if (sections.includes('guardreal')) {
  const page = await newMapPage('?qa=1&plan4=1&mapdebug=1&qaHp=4000')
  await gotoRegion(page, process.env.GUARD_REGION ?? 'Obsidian')
  await enterBattle(page)
  const timeline = []
  const snap = async (label) => {
    const s = await readBattle(page)
    timeline.push({
      label, turn: s.turn, playerShield: s.playerShield, playerShieldMax: s.playerShieldMax,
      foeShield: s.foeShield, over: s.battleOver,
    })
    return s
  }
  const start = await snap('tur1-baslangic')
  const dropStep = await clickUntil(page, 'attack', (s) => s.playerShield < s.playerShieldMax || s.battleOver, 8)
  const afterDrop = await snap('kalkan-dustu')
  let guardSelect = null
  let guardPressed = null
  let regenStep = null
  let afterGuard = null
  if (!afterDrop.battleOver && afterDrop.playerShield < afterDrop.playerShieldMax) {
    const guardButton = page.locator('[data-stance-btn="guard"]')
    if (await guardButton.count()) {
      await guardButton.first().click({ force: true })
      await page.waitForTimeout(200)
      guardSelect = await snap('savunma-secili')
      guardPressed = await guardButton.first().getAttribute('aria-pressed').catch(() => null)
      regenStep = await clickUntilTurnAdvances(page, 'attack')
      afterGuard = await snap('kalkan-yenilendi')
    }
  }
  await page.screenshot({ path: resolve(out, 'guard-real-regen.png') })
  result.guardRealRegen = {
    start, dropStep, afterDrop, guardSelect, guardPressed, regenStep, afterGuard, timeline,
    shieldBefore: afterDrop.playerShield,
    shieldAfter: afterGuard ? afterGuard.playerShield : null,
    shieldDelta: afterGuard && afterDrop.playerShield !== null && afterGuard.playerShield !== null
      ? afterGuard.playerShield - afterDrop.playerShield
      : null,
    droppedNaturally: afterDrop.playerShield !== null && afterDrop.playerShieldMax !== null
      ? afterDrop.playerShield < afterDrop.playerShieldMax
      : false,
    cappedAtMax: afterGuard && afterGuard.playerShield !== null && afterGuard.playerShieldMax !== null
      ? afterGuard.playerShield <= afterGuard.playerShieldMax
      : null,
  }
  await page.context().close()
}
// ---------- F) Eski kayıt ve yeni macera zinciri ----------
if (sections.includes('save')) {
  const SAVE_KEY = 'pokebattle_rpg_save_v3'
  const page = await newMapPage()
  await page.waitForTimeout(900)
  const fresh = await page.evaluate((key) => {
    const raw = localStorage.getItem(key)
    if (!raw) return { present: false }
    const parsed = JSON.parse(raw)
    return { present: true, keys: Object.keys(parsed).sort(), party: parsed.party?.length ?? 0, regionId: parsed.regionId ?? null }
  }, SAVE_KEY)

  const legacy = await page.evaluate((key) => {
    const raw = localStorage.getItem(key)
    const parsed = JSON.parse(raw)
    const legacyPayload = {
      trainerName: parsed.trainerName,
      regionId: parsed.regionId,
      playerPos: parsed.playerPos,
      party: parsed.party,
      pcBox: parsed.pcBox,
      badges: parsed.badges,
      defeatedNpcIds: parsed.defeatedNpcIds,
      inventory: parsed.inventory,
      pokedex: parsed.pokedex,
    }
    localStorage.setItem(key, JSON.stringify(legacyPayload))
    return { keys: Object.keys(legacyPayload).sort(), bytes: JSON.stringify(legacyPayload).length }
  }, SAVE_KEY)

  const errorsBefore = errors.length
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('.map-window', { timeout: 15000 })
  await page.waitForTimeout(1200)
  const restored = await page.evaluate((key) => {
    const raw = localStorage.getItem(key)
    const parsed = raw ? JSON.parse(raw) : null
    return {
      mapVisible: !!document.querySelector('.map-window'),
      region: document.querySelector('.region-name')?.textContent?.trim() ?? null,
      party: parsed?.party?.length ?? 0,
      cycleMs: parsed?.cycleMs ?? null,
      keys: parsed ? Object.keys(parsed).sort() : [],
    }
  }, SAVE_KEY)

  await enterBattle(page)
  const battleAfterRestore = await readBattle(page)
  const battleCards = await page.locator('.move-card').count()
  await page.screenshot({ path: resolve(out, 'save-restore.png') })
  result.saveChain = {
    fresh, legacy, restored, battleAfterRestore, battleCards,
    errorsDuringRestore: errors.length - errorsBefore,
  }
  await page.context().close()
}

// ---------- G) Savaş ekranı tür rozetleri ve gizleme penceresi ----------
if (sections.includes('types')) {
  const readTypeRows = (page) => page.evaluate(() => [...document.querySelectorAll('.type-row')].map((row) => {
    const panel = row.closest('.health-panel')
    const box = row.getBoundingClientRect()
    return {
      side: row.getAttribute('data-side'),
      hidden: row.getAttribute('data-types-hidden') === 'true',
      types: row.getAttribute('data-types') ?? '',
      chips: [...row.querySelectorAll('.type-chip')].map(c => c.getAttribute('data-type')),
      labels: [...row.querySelectorAll('.type-chip')].map(c => c.textContent?.trim() ?? ''),
      name: panel?.querySelector('.health-row strong')?.textContent?.trim() ?? null,
      width: Math.round(box.width),
      height: Math.round(box.height),
      overflow: box.right > window.innerWidth + 1 || box.left < -1,
    }
  }))

  const run = async (viewport, tag) => {
    const context = await browser.newContext({ viewport })
    const page = await context.newPage()
    page.on('pageerror', (error) => errors.push(error.message))
    await page.goto(`${base}?qa=1&mapdebug=1`, { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: /Maceraya Başla/ }).click()
    await page.waitForSelector('.map-window', { timeout: 15000 })
    await page.waitForTimeout(1200)
    await page.getByRole('button', { name: 'Vahşi Pokémon Ara' }).click({ force: true })
    await page.waitForSelector('.type-row', { timeout: 15000 })
    // Sahaya çıkış animasyonu sürerken rakip türleri gizli olmalı.
    const duringEnter = await readTypeRows(page)
    await page.waitForTimeout(900)
    const settled = await readTypeRows(page)
    // Günlükte tür etiketli süper etkili kayıtları topla; nötr eşleşmede yeni savaş denenir.
    const readTags = () => page.evaluate(() => [...document.querySelectorAll('.log-type-chip')].map((chip) => {
      const row = chip.closest('[data-log-kind]')
      return {
        type: chip.getAttribute('data-log-type'),
        eff: Number(chip.getAttribute('data-log-eff')),
        text: chip.textContent?.trim() ?? '',
        kind: row?.getAttribute('data-log-kind') ?? null,
      }
    }))
    let logTags = []
    let logTagBattles = 0
    for (let battle = 0; battle < 3 && logTags.length === 0; battle++) {
      logTagBattles++
      for (let turn = 0; turn < 8 && logTags.length === 0; turn++) {
        await waitIdle(page)
        // Süper etkili hamle kartı varsa onu seç; yoksa ilk saldırı hamlesi.
        const superCard = page.locator('.move-card:has(.move-effect[data-kind="super"]) .move-action:not([disabled])').first()
        const attackCard = page.locator('[data-move-status="false"]:not([disabled])').first()
        const card = (await superCard.count()) ? superCard : attackCard
        if (!(await card.count())) break
        await card.click({ force: true })
        await page.waitForTimeout(1400)
        logTags = await readTags()
      }
      if (logTags.length === 0) {
        const back = page.getByRole('button', { name: /Harita/ }).first()
        if (await back.count()) {
          await back.click({ force: true }).catch(() => {})
          await page.waitForSelector('.map-window', { timeout: 15000 }).catch(() => {})
          await page.waitForTimeout(900)
          await page.getByRole('button', { name: 'Vahşi Pokémon Ara' }).click({ force: true }).catch(() => {})
          await page.waitForSelector('.move-card', { timeout: 15000 }).catch(() => {})
          await page.waitForTimeout(700)
        }
      }
    }
    await page.screenshot({ path: resolve(out, `types-${tag}.png`) })
    await context.close()
    return { duringEnter, settled, logTags, logTagBattles }
  }

  const desktop = await run({ width: 1280, height: 900 }, 'desktop')
  const mobile = await run({ width: 390, height: 844 }, 'mobile')
  const both = [desktop, mobile]
  const tags = both.flatMap(r => r.logTags)
  result.types = {
    desktop,
    mobile,
    enterHidden: both.every(r => r.duringEnter.find(row => row.side === 'foe')?.hidden === true),
    settledVisible: both.every(r => {
      const foe = r.settled.find(row => row.side === 'foe')
      return !!foe && !foe.hidden && foe.chips.length > 0 && foe.chips.join(' ') === foe.types
    }),
    playerAlwaysVisible: both.every(r => r.settled.find(row => row.side === 'player')?.chips.length > 0),
    noOverflow: both.every(r => [...r.duringEnter, ...r.settled].every(row => !row.overflow)),
    logTagCount: tags.length,
    logTagBattles: both.reduce((sum, r) => sum + r.logTagBattles, 0),
    logTagsValid: tags.every(t => t.eff >= 2 && t.kind === 'damage' && !!t.type),
  }
  result.types.ok = result.types.enterHidden && result.types.settledVisible
    && result.types.playerAlwaysVisible && result.types.noOverflow
    && result.types.logTagsValid && result.types.logTagCount > 0
}

writeFileSync(resolve(out, 'plan4-mirror-shiny-results.json'), JSON.stringify(result, null, 2))
console.log(JSON.stringify(result, null, 2))
await browser.close().catch(() => {})
process.exit(0)
