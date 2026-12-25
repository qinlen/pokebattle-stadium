import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const require = createRequire(import.meta.url)
const { chromium } = require('../../node_modules/playwright-core')

const outDir = resolve('docs/devlog-assets/v0.42')
mkdirSync(outDir, { recursive: true })
const baseUrl = process.env.CHECK_URL ?? 'http://localhost:4173/'

const consoleErrors = []
const pageErrors = []

const browser = await chromium.launch()
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const page = await context.newPage()
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })
  page.on('pageerror', (err) => pageErrors.push(err.message))

  await page.goto(baseUrl, { waitUntil: 'networkidle' })
  await page.waitForSelector('[data-title-screen]', { timeout: 15000 })
  await page.waitForTimeout(600)

  // Pastel Kapak Ekranı
  const overflowPastel = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  await page.screenshot({ path: resolve(outDir, 'title-pastel.png'), fullPage: false })

  // Hakkında & Yasal Bildirim modalı
  await page.click('[data-open-about]')
  await page.waitForSelector('#about-modal-title', { timeout: 5000 })
  await page.waitForTimeout(250)
  await page.screenshot({ path: resolve(outDir, 'about-modal-pastel.png'), fullPage: false })
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)

  // Cyber tema Kapak Ekranı + Kayıt Ol sekmesi
  await page.click('button[aria-label="Tema değiştir"]')
  await page.click('[data-auth-tab="register"]')
  await page.waitForTimeout(350)
  const overflowCyber = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  await page.screenshot({ path: resolve(outDir, 'title-register-cyber.png'), fullPage: false })

  // Misafir olarak oyna -> Starter Lab -> Charmander seç -> Harita (İlk Adımlar rehberi + Misafir rozeti)
  await page.click('[data-play-guest]')
  await page.waitForSelector('[data-starter="charmander"]', { timeout: 10000 })
  await page.fill('[data-trainer-name-input]', 'Ash99')
  await page.waitForTimeout(300)
  await page.click('button[aria-label*="Maceraya Başla"]')
  await page.waitForSelector('[data-cloud-badge="guest"]', { timeout: 10000 })
  await page.waitForTimeout(700)
  await page.screenshot({ path: resolve(outDir, 'map-first-steps-cyber.png'), fullPage: false })

  // Mobil görünüm (390×844) Kapak Ekranı kontrolü
  const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const mobilePage = await mobileCtx.newPage()
  mobilePage.on('pageerror', (err) => pageErrors.push(err.message))
  await mobilePage.goto(baseUrl, { waitUntil: 'networkidle' })
  await mobilePage.waitForSelector('[data-title-screen]', { timeout: 15000 })
  await mobilePage.waitForTimeout(450)
  const overflowMobile = await mobilePage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  await mobilePage.screenshot({ path: resolve(outDir, 'title-mobile-pastel.png'), fullPage: false })
  await mobileCtx.close()

  console.log(JSON.stringify({
    ok: consoleErrors.length === 0 && pageErrors.length === 0 && overflowPastel <= 1 && overflowCyber <= 1 && overflowMobile <= 1,
    overflowPastel,
    overflowCyber,
    overflowMobile,
    consoleErrors,
    pageErrors,
  }, null, 2))
} finally {
  await browser.close()
}
