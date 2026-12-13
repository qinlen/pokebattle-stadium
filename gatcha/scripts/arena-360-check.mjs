import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_URL ?? 'http://127.0.0.1:4173/'
const out = resolve(process.env.ARENA_OUT ?? 'artifacts/arena')
mkdirSync(out, { recursive: true })
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const browser = await chromium.launch({ executablePath: chrome, headless: true })
const page = await browser.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 })
const errors = []
page.on('pageerror', e => errors.push(e.message))
await page.goto(base, { waitUntil: 'networkidle' })
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'networkidle' })
await page.getByRole('button', { name: /Serbest Savaş Arenasına Geç/ }).click()
await page.waitForSelector('.battle-stage', { timeout: 15000 })
await page.waitForTimeout(700)

const row = await page.evaluate(() => {
  const el = document.querySelector('.move-cards')
  if (!el) return null
  const cards = [...el.querySelectorAll('.move-card')].map(c => Math.round(c.getBoundingClientRect().width))
  return {
    clientWidth: el.clientWidth,
    scrollWidth: el.scrollWidth,
    scrollable: el.scrollWidth - el.clientWidth,
    cards,
    rows: new Set([...el.querySelectorAll('.move-card')].map(c => Math.round(c.getBoundingClientRect().top))).size,
  }
})

await page.locator('.stance-slot').screenshot({ path: resolve(out, 'stance-360.png') })
await page.screenshot({ path: resolve(out, 'arena-360x640.png') })

await page.evaluate(() => {
  const el = document.querySelector('.move-cards')
  if (el) el.scrollLeft = el.scrollWidth
})
await page.waitForTimeout(300)
const scrolled = await page.evaluate(() => {
  const el = document.querySelector('.move-cards')
  return el ? { scrollLeft: Math.round(el.scrollLeft), max: el.scrollWidth - el.clientWidth } : null
})
await page.locator('.move-deck').screenshot({ path: resolve(out, 'moves-360-scrolled.png') })

await browser.close()
console.log(JSON.stringify({ row, scrolled, errors }, null, 2))
