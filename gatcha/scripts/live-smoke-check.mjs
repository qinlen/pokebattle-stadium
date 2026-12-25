import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const require = createRequire(import.meta.url)
const { chromium } = require('../../node_modules/playwright-core')

const targetUrl = process.env.LIVE_URL ?? 'https://qinlen.github.io/pokebattle-stadium/'
const outDir = resolve('docs/devlog-assets/v0.45')
mkdirSync(outDir, { recursive: true })

const consoleErrors = []
const pageErrors = []
const failedRequests = []

const browser = await chromium.launch()
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const page = await ctx.newPage()
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
  page.on('pageerror', (e) => pageErrors.push(e.message))
  page.on('response', (res) => {
    if (res.status() >= 400 && !res.url().includes('fonts.g')) {
      failedRequests.push(`${res.status()} ${res.url()}`)
    }
  })

  await page.goto(targetUrl, { waitUntil: 'networkidle', timeout: 30000 })
  await page.waitForSelector('[data-title-screen]', { timeout: 20000 })
  await page.waitForTimeout(700)

  const titleImgs = await page.evaluate(() => {
    const imgs = Array.from(document.querySelectorAll('img'))
    return {
      total: imgs.length,
      broken: imgs.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src),
    }
  })

  // Switch TR -> EN and verify
  await page.click('[data-lang-btn="en"]')
  await page.waitForTimeout(300)
  const guestLabel = await page.textContent('[data-play-guest]')
  await page.screenshot({ path: resolve(outDir, 'live-title-en.png'), fullPage: false })

  // Enter guest mode -> Starter Lab -> Map
  await page.click('[data-play-guest]')
  await page.waitForSelector('[data-starter="charmander"]', { timeout: 15000 })
  await page.fill('[data-trainer-name-input]', 'Ash99')
  await page.click('button[aria-label*="Maceraya Başla"]')
  await page.waitForSelector('.world-layout', { timeout: 15000 })
  await page.waitForTimeout(900)

  const mapImgs = await page.evaluate(() => {
    const imgs = Array.from(document.querySelectorAll('img'))
    return {
      total: imgs.length,
      broken: imgs.filter((i) => !i.complete || i.naturalWidth === 0).map((i) => i.src),
    }
  })

  await page.screenshot({ path: resolve(outDir, 'live-production.png'), fullPage: false })

  // Open Menu -> Summon Altar to confirm daily summon does not 404 on static hosting
  await page.click('button[data-label="Menü"]')
  await page.waitForTimeout(250)
  await page.click('[data-summon-trigger]')
  await page.waitForSelector('.summon-hall', { timeout: 10000 })
  await page.waitForTimeout(600)
  const dailyBtnText = await page.textContent('[data-summon-daily]').catch(() => null)
  await page.screenshot({ path: resolve(outDir, 'live-summon-en.png'), fullPage: false })

  const ok =
    consoleErrors.length === 0 &&
    pageErrors.length === 0 &&
    failedRequests.length === 0 &&
    titleImgs.broken.length === 0 &&
    mapImgs.broken.length === 0 &&
    Boolean(guestLabel?.includes('Play as Guest'))

  console.log(JSON.stringify({
    ok,
    targetUrl,
    guestLabel,
    dailyBtnText: dailyBtnText?.trim(),
    titleImgs,
    mapImgs,
    failedRequests,
    consoleErrors,
    pageErrors,
  }, null, 2))
  if (!ok) process.exitCode = 1
} finally {
  await browser.close()
}
