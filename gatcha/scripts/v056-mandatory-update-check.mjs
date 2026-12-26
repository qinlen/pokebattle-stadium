import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const baseUrl = process.env.CHECK_URL ?? 'http://127.0.0.1:4173/'
const outDir = resolve('docs/devlog-assets/v0.56')
mkdirSync(outDir, { recursive: true })

const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const FAKE_LIVE_MANIFEST = {
  version: 'v0.99',
  buildId: 'v0.99-mathfix1',
  codeHash: 'ffffffffffffffff',
  mandatory: true,
  generatedAt: '2026-12-26T20:45:00.000Z',
  totalBytes: 0,
  assets: [],
}

const consoleErrors = []
const pageErrors = []
const checks = {}

const browser = await chromium.launch({ executablePath: chrome, headless: true })
try {
  // 1) Up-to-date build must NOT trigger mandatory update
  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' })
    const page = await ctx.newPage()
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(`uptodate: ${m.text()}`) })
    page.on('pageerror', (e) => pageErrors.push(`uptodate: ${e.message}`))
    await page.goto(baseUrl, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-title-screen]', { timeout: 15000 })
    await page.waitForTimeout(800)
    assert.equal(await page.locator('[data-mandatory-update]').count(), 0, 'Up-to-date build should not show mandatory overlay')
    checks.upToDateNoForcedReload = true
    await ctx.close()
  }

  // 2) Live mandatory update on TitleScreen (Pastel) -> auto-reloads WITHOUT user click, then loop-guard holds blocking manual button
  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' })
    const page = await ctx.newPage()
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(`pastel: ${m.text()}`) })
    page.on('pageerror', (e) => pageErrors.push(`pastel: ${e.message}`))
    await page.addInitScript(() => localStorage.setItem('pokebattle.theme', 'pastel'))

    let manifestHits = 0
    await page.route('**/asset-manifest.json*', async (route) => {
      manifestHits += 1
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(FAKE_LIVE_MANIFEST),
      })
    })

    const navEvents = []
    page.on('framenavigated', (frame) => {
      if (frame === page.mainFrame()) navEvents.push(frame.url())
    })

    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('[data-mandatory-update][data-update-phase="applying"]', { timeout: 15000 })
    await page.screenshot({ path: resolve(outDir, 'mandatory-update-overlay-pastel.png') })

    // Wait for automatic reload to happen WITHOUT clicking anything!
    await page.waitForFunction(() => {
      const el = document.querySelector('[data-mandatory-update]')
      return el && el.getAttribute('data-update-phase') === 'manual'
    }, { timeout: 15000 })

    // Verify auto-reload occurred once, ?v= was stripped, and loop guard prevented infinite reloads
    assert.ok(navEvents.length >= 2, `Expected automatic reload navigation, got: ${JSON.stringify(navEvents)}`)
    assert.equal(page.url().includes('v='), false, `Expected ?v= to be cleaned from URL, got: ${page.url()}`)
    assert.ok(manifestHits >= 2, `Expected manifest re-check after reload, got ${manifestHits}`)
    assert.equal(await page.locator('[data-mandatory-reload]').isVisible(), true, 'Loop guard should expose manual clear-cache reload button')
    checks.autoReloadTriggeredWithoutClick = true
    checks.autoReloadNavCount = navEvents.length
    checks.cleanedUrl = page.url()
    await ctx.close()
  }

  // 3) Cyber theme screenshot of mandatory overlay & loop-guard manual screen
  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' })
    const page = await ctx.newPage()
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(`cyber: ${m.text()}`) })
    page.on('pageerror', (e) => pageErrors.push(`cyber: ${e.message}`))
    await page.addInitScript(() => localStorage.setItem('pokebattle.theme', 'cyber'))
    await page.route('**/asset-manifest.json*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(FAKE_LIVE_MANIFEST),
      })
    })
    await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('[data-mandatory-update][data-update-phase="applying"]', { timeout: 15000 })
    await page.screenshot({ path: resolve(outDir, 'mandatory-update-overlay-cyber.png') })

    await page.waitForSelector('[data-mandatory-update][data-update-phase="manual"]', { timeout: 15000 })
    await page.screenshot({ path: resolve(outDir, 'mandatory-update-loopguard-cyber.png') })
    await ctx.close()
  }

  // 4) Mid-battle live update -> deferred non-dismissable banner during battle, auto-update on return to map
  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' })
    const page = await ctx.newPage()
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(`battle: ${m.text()}`) })
    page.on('pageerror', (e) => pageErrors.push(`battle: ${e.message}`))
    await page.addInitScript(() => localStorage.setItem('pokebattle.theme', 'pastel'))

    let serveNewManifest = false
    await page.route('**/asset-manifest.json*', async (route) => {
      if (!serveNewManifest) {
        await route.continue()
        return
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(FAKE_LIVE_MANIFEST),
      })
    })

    await page.goto(baseUrl, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-title-screen]', { timeout: 15000 })
    await page.click('[data-play-guest]')
    await page.waitForSelector('[data-trainer-name-input]', { timeout: 15000 })
    await page.fill('[data-trainer-name-input]', 'GuncelQA56')
    const avatarBtn = page.locator('[data-avatar="pikachu"]')
    if (await avatarBtn.isVisible().catch(() => false)) await avatarBtn.click()
    await page.waitForSelector('[data-start-ready="true"]', { timeout: 8000 })
    await page.locator('button[aria-label*="Maceraya Başla"]').click()
    await page.waitForSelector('.map-window', { timeout: 15000 })

    // Enter a battle via outbreak banner (or first wild trigger)
    await page.locator('[data-outbreak-banner]').click()
    await page.getByRole('button', { name: /^Kaç$/ }).waitFor({ state: 'visible', timeout: 15000 })

    // Simulate live update going out while player is mid-battle & online event triggers immediate check
    serveNewManifest = true
    await page.evaluate(() => window.dispatchEvent(new Event('online')))
    await page.waitForSelector('[data-battle-update-banner]', { timeout: 10000 })
    assert.equal(await page.locator('[data-mandatory-update]').count(), 0, 'Must not block active battle mid-turn')
    const bannerText = (await page.locator('[data-battle-update-banner]').innerText()).replace(/\s+/g, ' ').trim()
    assert.match(bannerText, /v0\.99/, `Expected v0.99 in battle banner, got: ${bannerText}`)
    checks.battleDeferredBanner = bannerText
    await page.screenshot({ path: resolve(outDir, 'battle-deferred-update-banner-pastel.png') })

    // Flee battle -> returning to map must immediately escalate to mandatory overlay & auto-reload!
    const navsBeforeFlee = []
    page.on('framenavigated', (frame) => {
      if (frame === page.mainFrame()) navsBeforeFlee.push(frame.url())
    })
    await page.getByRole('button', { name: /^Kaç$/ }).click()
    await page.waitForSelector('[data-mandatory-update]', { timeout: 10000 })
    await page.waitForFunction(() => {
      const el = document.querySelector('[data-mandatory-update]')
      return el && el.getAttribute('data-update-phase') === 'manual'
    }, { timeout: 15000 })
    assert.ok(navsBeforeFlee.length >= 1, 'Returning from battle must trigger automatic reload')
    checks.postBattleAutoReload = true
    await ctx.close()
  }

  assert.deepEqual(consoleErrors, [], `Console errors: ${consoleErrors.join(' | ')}`)
  assert.deepEqual(pageErrors, [], `Page errors: ${pageErrors.join(' | ')}`)
  console.log(JSON.stringify({ ok: true, checks, consoleErrors, pageErrors }, null, 2))
} finally {
  await browser.close()
}
