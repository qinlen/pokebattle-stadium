import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_DEV_URL ?? 'http://localhost:5173/'
const out = resolve(process.env.ARENA_OUT ?? 'artifacts/plan4')
mkdirSync(out, { recursive: true })
const sections = (process.env.SECTIONS ?? 'mirror,shiny,giant').split(',')
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const browser = await chromium.launch({ executablePath: chrome, headless: true })
const errors = []

async function newMapPage(query = '?plan4=1&mapdebug=1') {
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
  const page = await newMapPage('?plan4=1&shiny=1&mapdebug=1')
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
  const page = await newMapPage('?plan4=1&shiny=1&mapdebug=1')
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

writeFileSync(resolve(out, 'plan4-mirror-shiny-results.json'), JSON.stringify(result, null, 2))
console.log(JSON.stringify(result, null, 2))
await browser.close().catch(() => {})
process.exit(0)
