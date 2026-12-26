import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const baseUrl = process.env.CHECK_URL ?? 'http://127.0.0.1:4173/'
const outDir = resolve('docs/devlog-assets/v0.55')
mkdirSync(outDir, { recursive: true })

const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const SAVE_KEY = 'pokebattle_rpg_save_v3'
const consoleErrors = []
const pageErrors = []
const results = {}

async function openSummon(page) {
  const trigger = page.locator('[data-summon-trigger]')
  if (!(await trigger.isVisible().catch(() => false))) {
    const menuBtn = page.locator('button[aria-label="Menü"], button[aria-label*="Menü"]').first()
    if (await menuBtn.count()) {
      await menuBtn.click()
      await page.waitForTimeout(250)
    }
  }
  await trigger.click()
  await page.waitForSelector('[role="dialog"][aria-label="Çağırma"]', { timeout: 10000 })
  await page.waitForTimeout(300)
}

async function assertBannerAlignment(page, label) {
  const metrics = await page.evaluate(() => {
    const bar = document.querySelector('.summon-banners')
    const buttons = [...document.querySelectorAll('.summon-banners button')]
    return {
      barOverflow: bar ? bar.scrollWidth - bar.clientWidth : -1,
      buttons: buttons.map((btn) => {
        const r = btn.getBoundingClientRect()
        const dot = btn.querySelector('i')
        const dotRect = dot ? dot.getBoundingClientRect() : null
        return {
          banner: btn.getAttribute('data-banner'),
          height: Math.round(r.height),
          width: Math.round(r.width),
          overflowX: btn.scrollWidth - btn.clientWidth,
          hasDot: Boolean(dot),
          dotInside: dotRect ? (dotRect.right <= r.right - 2 && dotRect.top >= r.top + 2) : true,
        }
      }),
    }
  })
  assert.equal(metrics.barOverflow, 0, `${label}: banner bar overflow (${metrics.barOverflow}px)`)
  for (const b of metrics.buttons) {
    assert.ok(b.height <= 46, `${label}: button ${b.banner} wrapped (height=${b.height}px)`)
    assert.equal(b.overflowX, 0, `${label}: button ${b.banner} clipped (overflowX=${b.overflowX}px)`)
    assert.equal(b.dotInside, true, `${label}: button ${b.banner} indicator dot clipped`)
  }
  const heights = new Set(metrics.buttons.map(b => b.height))
  assert.equal(heights.size, 1, `${label}: banner buttons have mismatched heights: ${JSON.stringify(metrics.buttons)}`)
  const orbBtn = metrics.buttons.find(b => b.banner === 'orb')
  assert.equal(orbBtn?.hasDot, true, `${label}: orb ready dot should be present in test`)
  results[label] = metrics
}

async function seedWithOrbs(page, theme) {
  await page.addInitScript(({ t }) => {
    if (sessionStorage.getItem('qa-v055-theme')) return
    sessionStorage.setItem('qa-v055-theme', '1')
    localStorage.setItem('pokebattle.theme', t)
  }, { t: theme })

  await page.goto(baseUrl, { waitUntil: 'networkidle' })
  await page.waitForSelector('[data-title-screen]', { timeout: 15000 })
  await page.click('[data-play-guest]')
  await page.waitForSelector('[data-trainer-name-input]', { timeout: 15000 })
  await page.fill('[data-trainer-name-input]', 'HizaQA55')
  const avatarBtn = page.locator('[data-avatar="pikachu"]')
  if (await avatarBtn.isVisible().catch(() => false)) await avatarBtn.click()
  await page.waitForSelector('[data-start-ready="true"]', { timeout: 8000 })
  await page.locator('button[aria-label*="Maceraya Başla"]').click()
  await page.waitForSelector('.map-window', { timeout: 15000 })

  await page.waitForFunction((key) => {
    try { return Boolean(JSON.parse(localStorage.getItem(key) ?? '{}').inventory) } catch { return false }
  }, SAVE_KEY)

  // Seed orbs/shards via initScript on reload so App boots directly with orbReady=true
  await page.addInitScript((key) => {
    if (sessionStorage.getItem('qa-v055-seeded')) return
    sessionStorage.setItem('qa-v055-seeded', '1')
    const save = JSON.parse(localStorage.getItem(key) ?? '{}')
    save.inventory = { ...save.inventory, gold: 20000, evoCrystal: 5, summonShard: 20, summonOrb: 2 }
    localStorage.setItem(key, JSON.stringify(save))
  }, SAVE_KEY)

  await page.reload({ waitUntil: 'networkidle' })
  const isTitle = await page.locator('[data-title-screen]').isVisible({ timeout: 2500 }).catch(() => false)
  if (isTitle) await page.click('[data-play-guest]')
  await page.waitForSelector('.map-window', { timeout: 15000 })
  await page.waitForTimeout(300)
}

const browser = await chromium.launch({ executablePath: chrome, headless: true })
try {
  // 1) Desktop 1366x768 Cyber (orbReady=true)
  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' })
    const page = await ctx.newPage()
    page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()) })
    page.on('pageerror', e => pageErrors.push(e.message))
    await seedWithOrbs(page, 'cyber')
    await openSummon(page)
    await page.locator('[data-banner="orb"]').click()
    await page.waitForTimeout(250)
    assert.equal(await page.locator('[data-wallet-orb]').getAttribute('data-wallet-orb'), '2')
    await assertBannerAlignment(page, 'desktop-1366-cyber')
    await page.screenshot({ path: resolve(outDir, 'summon-banners-cyber-1366.png') })

    // 2) Tight desktop 1024x768 (just above 1000px breakpoint)
    await page.setViewportSize({ width: 1024, height: 768 })
    await page.waitForTimeout(250)
    await assertBannerAlignment(page, 'desktop-1024-cyber')
    await page.screenshot({ path: resolve(outDir, 'summon-banners-cyber-1024.png') })
    await ctx.close()
  }

  // 3) Desktop 1366x768 Pastel (orbReady=true)
  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' })
    const page = await ctx.newPage()
    page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()) })
    page.on('pageerror', e => pageErrors.push(e.message))
    await seedWithOrbs(page, 'pastel')
    await openSummon(page)
    await page.locator('[data-banner="orb"]').click()
    await page.waitForTimeout(250)
    await assertBannerAlignment(page, 'desktop-1366-pastel')
    await page.screenshot({ path: resolve(outDir, 'summon-banners-pastel-1366.png') })
    await ctx.close()
  }

  // 4) Mobile 390x844 (orbReady=true)
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
    const page = await ctx.newPage()
    page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()) })
    page.on('pageerror', e => pageErrors.push(e.message))
    await seedWithOrbs(page, 'cyber')
    await openSummon(page)
    await page.locator('[data-banner="orb"]').click()
    await page.waitForTimeout(250)
    await assertBannerAlignment(page, 'mobile-390-cyber')
    await page.screenshot({ path: resolve(outDir, 'summon-banners-mobile-390.png') })
    await ctx.close()
  }

  assert.deepEqual(consoleErrors, [], `Console errors: ${consoleErrors.join(' | ')}`)
  assert.deepEqual(pageErrors, [], `Page errors: ${pageErrors.join(' | ')}`)
  console.log(JSON.stringify({ ok: true, results, consoleErrors, pageErrors }, null, 2))
} finally {
  await browser.close()
}
