import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_DEV_URL ?? 'http://localhost:5173/'
const out = resolve(process.env.ARENA_OUT ?? 'artifacts/plan4')
mkdirSync(out, { recursive: true })
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const browser = await chromium.launch({ executablePath: chrome, headless: true })
const errors = []

async function newMapPage() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const page = await context.newPage()
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(`${base}?qa=1&plan4=1&mapdebug=1`, { waitUntil: 'networkidle' })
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
    giantBonus: giant?.getAttribute('data-giant-bonus') ?? null,
    giantButtons: [...document.querySelectorAll('[data-giant-part-btn]')].map((b) => b.getAttribute('data-giant-part-btn')),
    statusCards: document.querySelectorAll('[data-move-status="true"]').length,
    attackCards: document.querySelectorAll('[data-move-status="false"]').length,
    eligibleCards: document.querySelectorAll('[data-mirror-eligible="true"]').length,
    ineligibleCards: document.querySelectorAll('[data-mirror-eligible="false"]').length,
    finished: !!document.querySelector('.move-cards') === false,
  }
})

/** Hamle kartları yeniden etkinleşene kadar bekler; animasyon sırasındaki tıklamalar yutulur. */
async function waitIdle(page) {
  await page.waitForFunction(
    () => document.querySelectorAll('.move-card:not([disabled])').length > 0,
    null,
    { timeout: 10000 },
  ).catch(() => {})
  await page.waitForTimeout(150)
}

/** Dev parça düğmesini boşta bekleyip tıklar ve hedefin gerçekten değiştiğini doğrular. */
async function selectGiantPart(page, part) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    await waitIdle(page)
    const btn = page.locator(`[data-giant-part-btn="${part}"]`)
    if (!(await btn.count())) return { selected: false, attempts: attempt }
    await btn.click({ force: true })
    await page.waitForTimeout(250)
    const current = await page.evaluate(() => document.querySelector('[data-giant-part]')?.getAttribute('data-giant-part') ?? null)
    if (current === part) return { selected: true, attempts: attempt }
  }
  return { selected: false, attempts: 4 }
}

/** Dev savaşı: kanat vuruşu hazırlığı kesene kadar taze sayfayla tekrar dener. */
async function runGiantWingTest() {
  const attempts = []
  for (let attempt = 1; attempt <= 4; attempt++) {
    const page = await newMapPage()
    await gotoRegion(page, 'Obsidian')
    await enterBattle(page)
    const turn1 = await readBattle(page)
    const step1 = await clickUntilTurnAdvances(page, 'attack')
    const turn2 = await readBattle(page)
    const wingSelect = await selectGiantPart(page, 'wing')
    const wingSelected = await readBattle(page)
    let interrupted = null
    let step2 = null
    if (wingSelect.selected) {
      step2 = await clickUntilTurnAdvances(page, 'attack')
      for (let poll = 0; poll < 20; poll++) {
        const snap = await readBattle(page)
        if (snap.giantPrep === 'interrupted') { interrupted = snap; break }
        await page.waitForTimeout(200)
      }
    }
    const after = await readBattle(page)
    attempts.push({ attempt, turn1, step1, turn2, wingSelect, wingSelected, step2, interrupted, after })
    if (interrupted) {
      await page.screenshot({ path: resolve(out, 'giant-wing-cut.png') })
      await page.context().close()
      return { ok: true, attempts }
    }
    await page.context().close()
  }
  return { ok: false, attempts }
}

async function clickCard(page, kind) {
  const selector = kind === 'status' ? '[data-move-status="true"]' : '[data-move-status="false"]'
  const card = page.locator(selector).first()
  if (!(await card.count())) return false
  await card.click({ force: true })
  await page.waitForTimeout(1500)
  return true
}

/** Tıklama bazen animasyon sırasında yutulur; tur ilerleyene kadar tekrar dener. */
async function clickUntilTurnAdvances(page, kind) {
  const before = (await readBattle(page)).turn
  for (let attempt = 0; attempt < 5; attempt++) {
    await clickCard(page, kind)
    const now = (await readBattle(page)).turn
    if (now !== null && before !== null && now > before) return { advanced: true, from: before, to: now, attempts: attempt + 1 }
  }
  return { advanced: false, from: before, to: (await readBattle(page)).turn, attempts: 5 }
}

/** Ayna penceresinde kopyalanabilir hamleyi seçer. */
async function clickEligibleCard(page) {
  const card = page.locator('[data-mirror-eligible="true"]').first()
  if (!(await card.count())) return clickUntilTurnAdvances(page, 'attack')
  const before = (await readBattle(page)).turn
  for (let attempt = 0; attempt < 5; attempt++) {
    await card.click({ force: true })
    await page.waitForTimeout(1500)
    const now = (await readBattle(page)).turn
    if (now !== null && before !== null && now > before) return { advanced: true, from: before, to: now, attempts: attempt + 1 }
  }
  return { advanced: false, from: before, to: (await readBattle(page)).turn, attempts: 5 }
}

// ---------- A) Ayna: ikinci tur kopyalama ----------
const mirrorPage = await newMapPage()
await enterBattle(mirrorPage)
const mirrorTurn1 = await readBattle(mirrorPage)
const mirrorStep1 = await clickUntilTurnAdvances(mirrorPage, 'attack')
const mirrorTurn2 = await readBattle(mirrorPage)
const mirrorStep2 = await clickEligibleCard(mirrorPage)
const mirrorTurn3 = await readBattle(mirrorPage)
await mirrorPage.screenshot({ path: resolve(out, 'mirror-copied.png') })

// ---------- B) Ayna: dördüncü tur penceresi ----------
const latePage = await newMapPage()
await enterBattle(latePage)
const lateTimeline = []
for (let i = 0; i < 4; i++) {
  const before = await readBattle(latePage)
  const step = await clickUntilTurnAdvances(latePage, 'status')
  const after = await readBattle(latePage)
  lateTimeline.push({ before: before.turn, phaseBefore: before.mirrorPhase, after: after.turn, phaseAfter: after.mirrorPhase, step })
  if (after.turn >= 4) break
}
const lateAtTurn4 = await readBattle(latePage)
const lateCopyStep = await clickEligibleCard(latePage)
const lateAfterCopy = await readBattle(latePage)
await latePage.screenshot({ path: resolve(out, 'mirror-late-window.png') })

// ---------- C) Dev: kanat vuruşuyla hazırlık kesintisi ----------
const giant = await runGiantWingTest()

// ---------- D) Altı bölge × iki hız banner taraması ----------
const regions = ['Verdant', 'Azure', 'Crimson', 'Obsidian', 'Aether', 'Apex']
const scan = []
const readBanner = (page) => page.evaluate(() => {
  const banner = document.querySelector('[data-event-phase]')
  const hero = document.querySelector('.map-person.courier')
  return {
    phase: banner?.getAttribute('data-event-phase') ?? null,
    kind: banner?.getAttribute('data-event-kind') ?? null,
    remaining: banner ? Number(banner.getAttribute('data-event-remaining')) : null,
    gait: hero?.getAttribute('data-gait') ?? null,
    text: banner?.querySelector('.map-event-text')?.textContent ?? null,
  }
})

// Adım yere basmadan ölçülür: koşu 120 ms, yürüyüş 200 ms. Yön engelliyse sıradaki denenir.
async function measureGait(page, shift, expected) {
  for (const key of ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) {
    if (shift) await page.keyboard.down('Shift')
    await page.keyboard.down(key)
    await page.waitForTimeout(70)
    const snap = await readBanner(page)
    await page.keyboard.up(key)
    if (shift) await page.keyboard.up('Shift')
    await page.waitForTimeout(240)
    if (snap.gait === expected) return { ...snap, key }
  }
  return { ...(await readBanner(page)), key: null }
}

// Her hız ayrı sayfada ölçülür: adım karşılaşma başlatsa bile diğer ölçüm etkilenmez.
async function measureRegionSpeed(region, shift, expected) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const page = await newMapPage()
    if (region !== 'Verdant') await gotoRegion(page, region)
    const idle = await readBanner(page)
    const snap = await measureGait(page, shift, expected)
    if (snap.gait === expected && snap.phase) {
      await page.screenshot({ path: resolve(out, `scan-${region.toLowerCase()}-${expected}.png`) })
      await page.context().close()
      return { attempt, idle, snap }
    }
    await page.context().close()
  }
  return null
}

for (const region of regions) {
  const walk = await measureRegionSpeed(region, false, 'walk')
  const run = await measureRegionSpeed(region, true, 'run')
  scan.push(walk && run
    ? { region, walk, run }
    : { region, failed: true, walk: !!walk, run: !!run })
}

const result = {
  mirror: { turn1: mirrorTurn1, step1: mirrorStep1, turn2: mirrorTurn2, step2: mirrorStep2, turn3: mirrorTurn3 },
  mirrorLate: { timeline: lateTimeline, atTurn4: lateAtTurn4, copyStep: lateCopyStep, afterCopy: lateAfterCopy },
  giant,
  scan,
  errors,
}
writeFileSync(resolve(out, 'plan4-verify-results.json'), JSON.stringify(result, null, 2))
console.log(JSON.stringify(result, null, 2))
await browser.close()
