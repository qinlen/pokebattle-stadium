import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const require = createRequire(import.meta.url)
const { chromium } = require('../../node_modules/playwright-core')

const outDir = resolve('docs/devlog-assets/v0.44')
mkdirSync(outDir, { recursive: true })
const baseUrl = process.env.CHECK_URL ?? 'http://localhost:4173/'

const VIEWPORTS = [
  { name: '360x740', width: 360, height: 740 },
  { name: '390x844', width: 390, height: 844 },
  { name: '844x390', width: 844, height: 390 },
  { name: '1280x800', width: 1280, height: 800 },
]

const consoleErrors = []
const pageErrors = []
const results = []

const browser = await chromium.launch()
try {
  for (const vp of VIEWPORTS) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } })
    const page = await ctx.newPage()
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(`${vp.name}: ${m.text()}`) })
    page.on('pageerror', (e) => pageErrors.push(`${vp.name}: ${e.message}`))

    await page.goto(baseUrl, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-title-screen]', { timeout: 15000 })
    await page.waitForTimeout(350)
    const titleOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    await page.screenshot({ path: resolve(outDir, `title-${vp.name}.png`), fullPage: false })

    // Enter map
    await page.click('[data-play-guest]')
    await page.waitForSelector('[data-starter="charmander"]', { timeout: 10000 })
    await page.fill('[data-trainer-name-input]', 'Ash99')
    await page.click('button[aria-label*="Maceraya Başla"]')
    await page.waitForSelector('.world-layout', { timeout: 10000 })
    await page.waitForTimeout(500)
    const mapOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    await page.screenshot({ path: resolve(outDir, `map-${vp.name}.png`), fullPage: false })

    results.push({ vp: vp.name, titleOverflow, mapOverflow })
    await ctx.close()
  }

  const ok =
    consoleErrors.length === 0 &&
    pageErrors.length === 0 &&
    results.every((r) => r.titleOverflow <= 1 && r.mapOverflow <= 1)

  console.log(JSON.stringify({ ok, results, consoleErrors, pageErrors }, null, 2))
  if (!ok) process.exitCode = 1
} finally {
  await browser.close()
}
