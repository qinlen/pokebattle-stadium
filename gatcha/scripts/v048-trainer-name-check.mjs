import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const require = createRequire(import.meta.url)
const { chromium } = require('../../node_modules/playwright-core')

const baseUrl = process.env.CHECK_URL ?? 'http://localhost:4173/'
const outDir = resolve('docs/devlog-assets/v0.48')
mkdirSync(outDir, { recursive: true })

const consoleErrors = []
const pageErrors = []

const browser = await chromium.launch()
try {
  // Desktop Pastel
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const page = await ctx.newPage()
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
  page.on('pageerror', (e) => pageErrors.push(e.message))

  await page.goto(baseUrl, { waitUntil: 'networkidle' })
  await page.waitForSelector('[data-title-screen]', { timeout: 15000 })
  await page.click('[data-play-guest]')
  await page.waitForSelector('[data-trainer-name-input]', { timeout: 15000 })

  const startBtn = page.locator('button[aria-label*="Maceraya Başla"]')

  // 1. Empty -> blocked with error="empty" (click works even with aria-disabled="true")
  await startBtn.click({ force: true })
  await page.waitForSelector('[data-trainer-name-error="empty"]', { timeout: 5000 })
  const stillStarterAfterEmpty = await page.locator('[data-trainer-name-input]').isVisible()

  // 2. Too short ("Ab") -> blocked with error="too_short"
  await page.fill('[data-trainer-name-input]', 'Ab')
  await startBtn.click({ force: true })
  await page.waitForSelector('[data-trainer-name-error="too_short"]', { timeout: 5000 })

  // 3. Invalid chars ("Ash@99") -> live error="invalid_chars"
  await page.fill('[data-trainer-name-input]', 'Ash@99')
  await page.waitForSelector('[data-trainer-name-error="invalid_chars"]', { timeout: 5000 })
  await page.locator('[data-trainer-name-input]').scrollIntoViewIfNeeded()
  await page.waitForTimeout(250)
  await page.screenshot({ path: resolve(outDir, 'starter-name-error-pastel.png'), fullPage: false })

  // 4. Valid Turkish + digits ("Çağlar99") -> ready="true"
  await page.fill('[data-trainer-name-input]', 'Çağlar99')
  await page.waitForSelector('[data-start-ready="true"]', { timeout: 5000 })
  await page.waitForTimeout(200)
  await page.screenshot({ path: resolve(outDir, 'starter-name-valid-pastel.png'), fullPage: false })

  // 5. Cyber theme screenshot
  const cyberCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const cyberPage = await cyberCtx.newPage()
  await cyberPage.goto(baseUrl, { waitUntil: 'networkidle' })
  await cyberPage.click('button[aria-label="Tema değiştir"], button[aria-label="Switch theme"]')
  await cyberPage.click('[data-play-guest]')
  await cyberPage.waitForSelector('[data-trainer-name-input]', { timeout: 15000 })
  await cyberPage.fill('[data-trainer-name-input]', 'Çağlar99')
  await cyberPage.locator('[data-trainer-name-input]').scrollIntoViewIfNeeded()
  await cyberPage.waitForTimeout(250)
  await cyberPage.screenshot({ path: resolve(outDir, 'starter-name-valid-cyber.png'), fullPage: false })
  await cyberCtx.close()

  // 6. Start adventure -> enters map and HUD shows "Çağlar99"
  await startBtn.click()
  await page.waitForSelector('.world-layout', { timeout: 15000 })
  await page.waitForTimeout(600)
  const hudText = await page.textContent('.trainer-profile')

  // 7. Mobile 390x844 check (no horizontal overflow)
  const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const mobilePage = await mobileCtx.newPage()
  await mobilePage.goto(baseUrl, { waitUntil: 'networkidle' })
  await mobilePage.click('[data-play-guest]')
  await mobilePage.waitForSelector('[data-trainer-name-input]', { timeout: 15000 })
  await mobilePage.fill('[data-trainer-name-input]', 'Ash@99')
  await mobilePage.locator('[data-trainer-name-error="invalid_chars"]').scrollIntoViewIfNeeded()
  await mobilePage.waitForTimeout(250)
  const mobileOverflow = await mobilePage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  await mobilePage.screenshot({ path: resolve(outDir, 'starter-name-mobile.png'), fullPage: false })
  await mobileCtx.close()

  const ok =
    consoleErrors.length === 0 &&
    pageErrors.length === 0 &&
    stillStarterAfterEmpty &&
    Boolean(hudText?.includes('Çağlar99')) &&
    mobileOverflow <= 1

  console.log(JSON.stringify({
    ok,
    stillStarterAfterEmpty,
    hudContainsName: Boolean(hudText?.includes('Çağlar99')),
    mobileOverflow,
    consoleErrors,
    pageErrors,
  }, null, 2))
  if (!ok) process.exitCode = 1
} finally {
  await browser.close()
}
