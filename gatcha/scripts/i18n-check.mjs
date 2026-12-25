import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const require = createRequire(import.meta.url)
const { chromium } = require('../../node_modules/playwright-core')

const outDir = resolve('docs/devlog-assets/v0.43')
mkdirSync(outDir, { recursive: true })
const baseUrl = process.env.CHECK_URL ?? 'http://localhost:4173/'

const consoleErrors = []
const pageErrors = []

const browser = await chromium.launch()
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const page = await ctx.newPage()
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
  page.on('pageerror', (e) => pageErrors.push(e.message))

  await page.goto(baseUrl, { waitUntil: 'networkidle' })
  await page.waitForSelector('[data-title-screen]', { timeout: 15000 })
  await page.click('[data-lang-btn="en"]')
  await page.waitForTimeout(300)

  const titleOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  const enTitleText = await page.textContent('[data-play-guest]')
  await page.screenshot({ path: resolve(outDir, 'title-en.png'), fullPage: false })

  // Enter guest mode -> Starter Lab -> Map
  await page.click('[data-play-guest]')
  await page.waitForSelector('[data-starter="charmander"]', { timeout: 10000 })
  await page.fill('[data-trainer-name-input]', 'Ash99')
  await page.click('button[aria-label*="Maceraya Başla"]')
  await page.waitForSelector('[data-cloud-badge="guest"]', { timeout: 10000 })
  await page.waitForTimeout(600)
  const mapOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  await page.screenshot({ path: resolve(outDir, 'map-en.png'), fullPage: false })

  // Open Hamburger -> Settings (EN)
  await page.click('button[aria-label="Menü"], header button:has(svg.lucide-menu)')
  await page.waitForTimeout(250)
  await page.click('button:has-text("Settings")')
  await page.waitForSelector('#settings-title', { timeout: 5000 })
  await page.waitForTimeout(300)
  await page.screenshot({ path: resolve(outDir, 'settings-en.png'), fullPage: false })

  const ok =
    consoleErrors.length === 0 &&
    pageErrors.length === 0 &&
    titleOverflow <= 1 &&
    mapOverflow <= 1 &&
    Boolean(enTitleText?.includes('Play as Guest'))

  console.log(JSON.stringify({ ok, enTitleText, titleOverflow, mapOverflow, consoleErrors, pageErrors }, null, 2))
  if (!ok) process.exitCode = 1
} finally {
  await browser.close()
}
