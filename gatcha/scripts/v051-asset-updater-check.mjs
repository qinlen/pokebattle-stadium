import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const baseUrl = process.env.CHECK_URL ?? 'http://127.0.0.1:4173/'
const outDir = resolve('docs/devlog-assets/v0.51')
mkdirSync(outDir, { recursive: true })

const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const consoleErrors = []
const pageErrors = []

const browser = await chromium.launch({ executablePath: chrome, headless: true })
try {
  // 1) Initial download state — Pastel
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
  page.on('pageerror', (e) => pageErrors.push(e.message))

  await page.goto(baseUrl, { waitUntil: 'networkidle' })
  await page.waitForSelector('[data-updater-status="initial-download"]', { timeout: 15000 })
  await page.waitForTimeout(250)
  await page.screenshot({ path: resolve(outDir, 'updater-preload-pastel.png'), fullPage: false })

  // 2) Cyber theme screenshot of initial-download
  await page.click('button[aria-label="Tema değiştir"], button[aria-label="Switch theme"]')
  await page.waitForTimeout(250)
  await page.screenshot({ path: resolve(outDir, 'updater-preload-cyber.png'), fullPage: false })

  // Switch back to pastel and run preload download
  await page.click('button[aria-label="Tema değiştir"], button[aria-label="Switch theme"]')
  await page.waitForTimeout(150)
  await page.click('[data-updater-start]')
  await page.waitForSelector('[data-updater-ready]', { timeout: 30000 })
  const installedBuild = await page.evaluate(() => localStorage.getItem('pokebattle.installedBuild'))
  assert.ok(installedBuild && installedBuild.startsWith('v0.51-'), `installedBuild expected v0.51-*, got ${installedBuild}`)

  // 3) Simulate older installed build -> update-available state
  await page.evaluate(() => localStorage.setItem('pokebattle.installedBuild', 'v0.50-old'))
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('[data-updater-status="update-available"]', { timeout: 15000 })
  await page.waitForTimeout(250)
  await page.screenshot({ path: resolve(outDir, 'updater-update-pastel.png'), fullPage: false })

  await ctx.close()

  assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join('; ')}`)
  assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join('; ')}`)
  console.log(JSON.stringify({ ok: true, installedBuild, consoleErrors, pageErrors }, null, 2))
} finally {
  await browser.close()
}
