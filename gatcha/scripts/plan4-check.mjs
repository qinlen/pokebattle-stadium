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
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))

await page.goto(`${base}?qa=1&plan4=1`, { waitUntil: 'networkidle' })
await page.getByRole('button', { name: /Maceraya Başla/ }).click()
await page.waitForSelector('.map-window', { timeout: 15000 })
await page.waitForTimeout(1200)

const map = await page.evaluate(() => {
  const trail = document.querySelector('[data-trail-steps]')
  const marks = document.querySelector('[data-mark-count]')
  const ice = document.querySelector('[data-ice-count]')
  return {
    trailSteps: trail?.getAttribute('data-trail-steps') ?? null,
    trailIndex: trail?.getAttribute('data-trail-index') ?? null,
    trailNodes: document.querySelectorAll('[data-trail-step]').length,
    trailNext: document.querySelectorAll('[data-trail-state="next"]').length,
    markCount: marks?.getAttribute('data-mark-count') ?? null,
    markKinds: [...document.querySelectorAll('[data-mark-kind]')].map((n) => n.getAttribute('data-mark-kind')),
    markInfo: [...document.querySelectorAll('.map-mark-info')].map((n) => n.textContent),
    iceCount: ice?.getAttribute('data-ice-count') ?? null,
    iceTiles: document.querySelectorAll('[data-ice-tile]').length,
  }
})
await page.screenshot({ path: resolve(out, 'map-layers.png') })

await page.getByRole('button', { name: 'Vahşi Pokémon Ara' }).click({ force: true })
await page.waitForSelector('.move-card', { timeout: 15000 })
await page.waitForTimeout(600)

const battleBefore = await page.evaluate(() => ({
  fieldChip: document.querySelector('[data-field-chip]')?.getAttribute('data-field-chip') ?? null,
  surface: document.querySelector('[data-field-type]')?.getAttribute('data-field-type') ?? null,
}))

let moveRank = null
let fieldAfter = null
for (let i = 0; i < 6; i++) {
  const cards = await page.$$('.move-card:not([disabled])')
  if (!cards.length) break
  await cards[i % cards.length].click({ force: true }).catch(() => {})
  await page.waitForTimeout(1400)
  const snap = await page.evaluate(() => ({
    rank: document.querySelector('[data-move-rank]')?.getAttribute('data-move-rank') ?? null,
    field: document.querySelector('[data-field-chip]')?.getAttribute('data-field-chip') ?? null,
    surface: document.querySelector('[data-field-type]')?.getAttribute('data-field-type') ?? null,
  }))
  if (snap.rank) moveRank = snap.rank
  if (snap.field) fieldAfter = snap
  if (moveRank && fieldAfter) break
}
await page.screenshot({ path: resolve(out, 'battle-field.png') })

const result = { map, battleBefore, moveRank, fieldAfter, errors }
writeFileSync(resolve(out, 'check-results.json'), JSON.stringify(result, null, 2))
console.log(JSON.stringify(result, null, 2))
await browser.close()
