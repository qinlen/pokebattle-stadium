import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const dir = fileURLToPath(new URL('../artifacts/plan11/', import.meta.url))
mkdirSync(dir, { recursive: true })
const executablePath = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/msedge.exe',
].find(existsSync) ?? chromium.executablePath()
const url = process.env.ARENA_DEV_URL ?? 'http://127.0.0.1:5173/'
const browser = await chromium.launch({ executablePath })
const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
const page = await context.newPage()
page.setDefaultTimeout(20000)
const errors = []
page.on('pageerror', error => errors.push(error.message))
const report = { errors }

const now = () => Date.now()
const shot = name => page.screenshot({ path: dir + 'playtest-a-' + name + '.png' })

async function clearOverlays() {
  for (let i = 0; i < 4; i++) {
    const devam = page.getByRole('button', { name: /Devam Et|Devam et/ })
    if (await devam.count() && await devam.first().isVisible()) { await devam.first().click(); await page.waitForTimeout(200); continue }
    const back = page.getByRole('button', { name: /Haritaya Dön/ })
    if (await back.count() && await back.first().isVisible()) { await back.first().click(); await page.waitForTimeout(400); continue }
    break
  }
}

async function clickBestMove() {
  const cards = page.locator('.move-card')
  const count = await cards.count()
  if (!count) return false
  let best = -1
  let bestPower = -1
  for (let i = 0; i < count; i++) {
    const card = cards.nth(i)
    const action = card.locator('.move-action')
    if (await action.isDisabled().catch(() => true)) continue
    const text = await card.innerText().catch(() => '')
    let power = -1
    if (text.includes('Bayıltabilir') || text.includes('Bayıltır')) power = 999
    else {
      const match = text.match(/(\d+)\s*[–-]\s*(\d+)\s*HP/)
      if (match) power = Number(match[2])
      else if (!text.includes('Durum') && text.includes('Güç')) power = 0
    }
    if (power > bestPower) { bestPower = power; best = i }
  }
  if (best < 0) return false
  await cards.nth(best).locator('.move-action').click({ force: true }).catch(() => {})
  return true
}

async function fightUntilResult(budgetMs = 150000) {
  const start = now()
  let turns = 0
  let result = null
  while (now() - start < budgetMs) {
    const el = page.locator('[data-battle-result]').first()
    if (await el.count()) { result = await el.getAttribute('data-battle-result'); break }
    const enabled = await page.locator('.move-action:not([disabled])').count()
    if (enabled) {
      if (await clickBestMove()) turns++
      await page.waitForTimeout(500)
      await clearOverlays()
      continue
    }
    await page.waitForTimeout(250)
  }
  if (!result) {
    const el = page.locator('[data-battle-result]').first()
    if (await el.count()) result = await el.getAttribute('data-battle-result')
  }
  return { turns, result }
}

async function fightWild(budgetMs = 150000) {
  const started = now()
  await page.getByRole('button', { name: 'Vahşi Pokémon Ara' }).click()
  await page.waitForSelector('.move-card, [data-battle-result]', { timeout: 20000 })
  const { turns, result } = await fightUntilResult(budgetMs)
  const ms = now() - started
  await clearOverlays()
  await page.locator('.map-window').waitFor({ timeout: 15000 }).catch(() => {})
  return { turns, result, ms }
}

// Görev 1: yoldaş seç ve maceraya başla
const t0 = now()
await page.goto(url, { waitUntil: 'domcontentloaded' })
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'domcontentloaded' })
await page.locator('[data-starter="squirtle"]').waitFor()
const starterVisibleMs = now() - t0
const starter = await page.evaluate(() => {
  const selected = document.querySelector('[data-starter][aria-pressed="true"]')
  const start = document.querySelector('.starter-start')
  const box = start.getBoundingClientRect()
  return {
    defaultSelected: selected?.getAttribute('data-starter') ?? null,
    startLabel: start.getAttribute('aria-label'),
    startText: start.textContent.trim(),
    startDisabled: start.disabled,
    startInViewport: box.top >= 0 && box.bottom <= innerHeight && box.left >= 0 && box.right <= innerWidth,
    cards: document.querySelectorAll('[data-starter]').length,
  }
})
await shot('starter')
const t1 = now()
await page.locator('.starter-start').click()
await page.locator('.map-window').waitFor()
report.task1 = { starterVisibleMs, starter, mapMs: now() - t1 }

// Görev 2: ilk vahşi savaş
await page.waitForTimeout(800)
const wild1 = await fightWild()
report.task2 = wild1
await shot('after-wild')

// Görev 3: ilk yakalama
const t3 = now()
await page.getByRole('button', { name: 'Vahşi Pokémon Ara' }).click()
await page.waitForSelector('.move-card', { timeout: 20000 })
await page.getByRole('button', { name: /Çanta ve Toplar/ }).click()
await page.locator('[data-ball="pokeball"]').waitFor()
const ballState = await page.evaluate(() => {
  const ball = document.querySelector('[data-ball="pokeball"]')
  return { disabled: ball.disabled, text: ball.textContent.replace(/\s+/g, ' ').trim() }
})
await shot('bag')
await page.locator('[data-ball="pokeball"]').click()
await page.waitForTimeout(2500)
const bagClose = page.locator('[aria-label="Çantayı kapat"]')
if (await bagClose.count() && await bagClose.first().isVisible()) {
  await bagClose.first().click()
  await page.waitForTimeout(400)
}
let catchResult = await page.locator('[data-battle-result]').first().getAttribute('data-battle-result').catch(() => null)
let catchTurns = 0
if (!catchResult) {
  // Yakalanmadıysa savaşı bitir
  const rest = await fightUntilResult()
  catchResult = rest.result ?? 'not-caught'
  catchTurns = rest.turns
}
await clearOverlays()
await page.locator('.map-window').waitFor({ timeout: 15000 }).catch(() => {})
report.task3 = { ballState, catchResult, catchTurns, ms: now() - t3 }

// Görev 4: ilk yan görev
const t4 = now()
await page.getByRole('button', { name: 'Macera günlüğü' }).click()
await page.waitForTimeout(500)
const journal = await page.evaluate(() => {
  const dialog = document.querySelector('[role="dialog"]')
  const tabs = [...document.querySelectorAll('nav[aria-label="Günlük sayfaları"] button')].map(b => b.textContent.trim())
  const buttons = [...(dialog?.querySelectorAll('button') ?? [])].map(b => b.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean)
  return { tabs, buttons: buttons.slice(0, 30), text: (dialog?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 400) }
})
await shot('journal')
await page.keyboard.press('Escape')
await page.waitForTimeout(300)
report.task4 = { journal, ms: now() - t4 }

// Görev 5: ilk rozet (Verdant Meadow lideri)
const t5 = now()
await page.getByRole('button', { name: 'Bölge bilgileri' }).click()
await page.waitForTimeout(500)
const bossRow = page.locator('[data-boss-prep]').first()
let bossName = null
let challengeId = null
if (await bossRow.count()) {
  bossName = await bossRow.locator('xpath=ancestor::div[contains(@class,"rounded-xl")][1]').innerText().catch(() => null)
  await bossRow.locator('xpath=ancestor::div[contains(@class,"rounded-xl")][1]').getByRole('button', { name: 'Yanına git' }).click()
  await page.waitForTimeout(2500)
}
const bossNpc = page.locator('[data-map-npc="meadow-boss"]').first()
let hintLabel = null
if (await bossNpc.count()) {
  await bossNpc.click({ force: true })
  await page.waitForTimeout(2500)
  const hint = page.locator('[data-interact-hint]').first()
  if (await hint.count()) {
    hintLabel = await hint.getAttribute('data-interact-label')
    await hint.click()
    await page.waitForTimeout(600)
  }
}
const challenge = page.locator('[data-dialogue-challenge]').first()
if (await challenge.count()) {
  challengeId = await challenge.getAttribute('data-dialogue-challenge')
  await challenge.click()
  await page.waitForSelector('.move-card, [data-battle-result]', { timeout: 20000 })
}
let leaderResult = null
let leaderTurns = 0
if (challengeId) {
  const fight = await fightUntilResult(180000)
  leaderResult = fight.result
  leaderTurns = fight.turns
  await shot('leader-result')
  await clearOverlays()
  await page.locator('.map-window').waitFor({ timeout: 15000 }).catch(() => {})
}
report.task5 = { bossName, hintLabel, challengeId, leaderTurns, leaderResult, ms: now() - t5 }

// Görev 6: klavye turu (Menü, Ayarlar, Bölge bilgileri)
const keyboard = {}
for (const [key, open] of [
  ['menu', async () => { await page.getByRole('button', { name: 'Menü', exact: true }).click(); await page.waitForTimeout(300) }],
  ['settings', async () => {
    await page.getByRole('button', { name: 'Menü', exact: true }).click(); await page.waitForTimeout(200)
    await page.getByRole('button', { name: /Ayarlar/ }).click(); await page.waitForTimeout(300)
  }],
  ['region', async () => { await page.getByRole('button', { name: 'Bölge bilgileri' }).click(); await page.waitForTimeout(300) }],
]) {
  await open()
  const dialog = page.locator('[role="dialog"]:visible, dialog[open]').last()
  let escaped = false
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('Tab')
    const inside = await page.evaluate(() => {
      const active = document.activeElement
      const layer = document.querySelector('[role="dialog"]:not([hidden]), dialog[open]')
      return !layer || !active || layer.contains(active) || active === document.body
    })
    if (!inside) { escaped = true; break }
  }
  keyboard[key] = { escaped }
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
  if (await page.locator('[role="dialog"]:visible, dialog[open]').count()) {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(200)
  }
}
report.task6 = keyboard
await shot('end')

report.errors = errors
writeFileSync(dir + 'playtest-a.json', JSON.stringify(report, null, 2))
await browser.close()
console.log(JSON.stringify(report, null, 2))
