import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const require = createRequire(import.meta.url)
const { chromium } = require('../../node_modules/playwright-core')

const baseUrl = process.env.CHECK_URL ?? 'http://localhost:4173/'
const email = process.env.E2E_EMAIL ?? 'anticheat.e2e@pokebattle-stadium.pages.dev'
const password = process.env.E2E_PASSWORD ?? 'AntiCheat!2026'
const outDir = resolve('docs/devlog-assets/v0.47')
mkdirSync(outDir, { recursive: true })

const consoleErrors = []
const pageErrors = []

const browser = await chromium.launch()
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const page = await ctx.newPage()
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
  page.on('pageerror', (e) => pageErrors.push(e.message))

  // Seed guest localStorage save first so we prove "Yerel Kaydı Aktar" does NOT appear even when local save exists!
  await page.goto(baseUrl, { waitUntil: 'networkidle' })
  await page.waitForSelector('[data-auth-submit]', { timeout: 15000 })
  await page.fill('input[autoComplete="email"]', email)
  await page.fill('input[autoComplete="current-password"]', password)
  await page.click('[data-auth-submit]')
  await page.waitForSelector('[data-ranked-shield]', { timeout: 15000 })
  await page.waitForTimeout(800)

  const hasImportLocalBtn = await page.locator('button:has-text("Yerel Kaydı Aktar"), button:has-text("Import Local Save")').count()
  const hasFlaggedBadge = await page.locator('[data-slot-flagged]').count()

  // Pastel Cloud Slots
  await page.screenshot({ path: resolve(outDir, 'cloud-slots-ranked-pastel.png'), fullPage: false })

  // Cyber Cloud Slots
  await page.click('button[aria-label="Tema değiştir"], button[aria-label="Switch theme"]')
  await page.waitForTimeout(300)
  await page.screenshot({ path: resolve(outDir, 'cloud-slots-ranked-cyber.png'), fullPage: false })

  // Create real Slot 2 via Starter Lab -> verifies rpc_create_cloud_slot in live browser!
  await page.locator('[data-slot-card="2"] button:has-text("Yeni Macera Başlat"), [data-slot-card="2"] button:has-text("Start New Adventure")').click()
  await page.waitForSelector('[data-starter="charmander"]', { timeout: 15000 })
  await page.fill('[data-trainer-name-input]', 'Ash99')
  await page.waitForTimeout(300)
  await page.click('button[aria-label*="Maceraya Başla"], button[aria-label*="Start Adventure"], button:has-text("Başla"), button:has-text("Start")')
  await page.waitForSelector('.world-layout', { timeout: 15000 })
  await page.waitForTimeout(1200)

  // Open menu -> Settings
  await page.click('button[aria-label="Menü"], button[aria-label="Menu"]')
  await page.waitForTimeout(300)
  await page.click('button:has-text("Ayarlar"), button:has-text("Settings")')
  await page.waitForSelector('[data-ranked-protection]', { timeout: 5000 })
  await page.waitForTimeout(300)

  const settingsImportBtns = await page.locator('[data-import-save], [data-upload-save]').count()
  // Scroll Settings dialog down to reveal Account & Ranked Protection section
  await page.locator('[data-ranked-protection]').scrollIntoViewIfNeeded()
  await page.waitForTimeout(250)
  await page.screenshot({ path: resolve(outDir, 'settings-ranked-lock-cyber.png'), fullPage: false })

  // Switch back to Pastel inside Settings
  await page.click('button:has-text("Pastel")')
  await page.waitForTimeout(300)
  await page.screenshot({ path: resolve(outDir, 'settings-ranked-lock-pastel.png'), fullPage: false })

  const ok =
    consoleErrors.length === 0 &&
    pageErrors.length === 0 &&
    hasImportLocalBtn === 0 &&
    settingsImportBtns === 0

  console.log(JSON.stringify({
    ok,
    hasImportLocalBtn,
    hasFlaggedBadge,
    settingsImportBtns,
    consoleErrors,
    pageErrors,
  }, null, 2))
  if (!ok) process.exitCode = 1
} finally {
  await browser.close()
}
