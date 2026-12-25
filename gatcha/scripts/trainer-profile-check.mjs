import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_URL ?? 'http://127.0.0.1:4173/'
const assetsDir = resolve('docs/devlog-assets/v0.37')
mkdirSync(assetsDir, { recursive: true })

const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const SAVE_KEY = 'pokebattle_rpg_save_v3'
const consoleErrors = []
const pageErrors = []
const browser = await chromium.launch({ executablePath: chrome, headless: true })

async function assertNoOverflow(page, name) {
  const overflowX = await page.evaluate(() => {
    const docOverflow = document.documentElement.scrollWidth - document.documentElement.clientWidth
    const dialog = document.querySelector('[data-trainer-card-modal] .tcard-shell')
    const dialogOverflow = dialog ? dialog.scrollWidth - dialog.clientWidth : 0
    return Math.max(docOverflow, dialogOverflow)
  })
  assert.equal(overflowX, 0, `${name}: yatay taşma olmamalı (overflowX=${overflowX})`)
}

async function seedAndOpen({ theme, badges, defeatedNpcIds, totalWins, bestWinStreak, label }) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  page.setDefaultTimeout(20000)
  page.on('pageerror', (err) => pageErrors.push(`${label}: ${err.message}`))
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(`${label}: ${msg.text()}`)
  })

  await page.addInitScript((t) => {
    localStorage.setItem('pokebattle.theme', t)
  }, theme)
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.locator('.starter-content details summary').first().click()
  await page.locator('input[placeholder="Eğitmen Adı"]').fill(`QA ${theme}`)
  await page.locator('[data-avatar="pikachu"]').click()
  await page.getByRole('button', { name: /ile Maceraya Başla/ }).click()
  await page.waitForSelector('.map-window', { timeout: 15000 })

  await page.waitForFunction((key) => {
    try {
      const save = JSON.parse(localStorage.getItem(key) ?? '{}')
      return Array.isArray(save.party) && save.party.length >= 1
    } catch {
      return false
    }
  }, SAVE_KEY, { timeout: 10000 })

  await page.evaluate(({ key, badges, defeatedNpcIds, totalWins, bestWinStreak }) => {
    const save = JSON.parse(localStorage.getItem(key) ?? '{}')
    save.badges = badges
    save.defeatedNpcIds = defeatedNpcIds
    save.tower = { bestFloor: 6, currentFloor: 0, points: 120, relics: [], shinyCharm: false }
    save.fishingBestChain = 6
    save.eggsHatched = 3
    save.trainerProfile = {
      selectedTitleId: 'acemi-yolcu',
      cardThemeId: 'parchment',
      badgePolish: { 'meadow-badge': 2 },
      totalWins,
      bestWinStreak,
    }
    sessionStorage.setItem('qa-v37-seed', JSON.stringify(save))
  }, { key: SAVE_KEY, badges, defeatedNpcIds, totalWins, bestWinStreak })

  await page.addInitScript((key) => {
    const seeded = sessionStorage.getItem('qa-v37-seed')
    if (seeded) {
      localStorage.setItem(key, seeded)
      sessionStorage.removeItem('qa-v37-seed')
    }
  }, SAVE_KEY)

  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('.map-window', { timeout: 15000 })
  await page.waitForTimeout(300)
  return { ctx, page }
}

const shots = []
try {
  // 1) Pastel tema: Genel Bakış, Kariyer & Pasifler, Düello & Paylaşım
  {
    const { ctx, page } = await seedAndOpen({
      theme: 'pastel',
      badges: ['meadow-badge', 'tidal-badge', 'tectonic-badge'],
      defeatedNpcIds: ['meadow-scout-1', 'meadow-scout-2', 'meadow-ranger-3', 'coast-sailor-1'],
      totalWins: 38,
      bestWinStreak: 9,
      label: 'pastel',
    })

    const hudLv = await page.locator('[data-hud-trainer-level]').textContent()
    assert.match(hudLv ?? '', /Lv\.\d+/, `HUD seviyesi görünmeli: ${hudLv}`)
    await page.locator('[data-hud-trainer-level]').click()
    await page.locator('[data-trainer-card-modal]').waitFor({ state: 'visible' })
    await assertNoOverflow(page, 'tcard-overview-pastel')
    await page.screenshot({ path: resolve(assetsDir, 'tcard-overview-pastel.png') })
    shots.push('tcard-overview-pastel.png')

    // Kariyer & Pasifler + Unvan & Tema değiştirme
    await page.locator('[data-tcard-tab="career"]').click()
    await page.waitForTimeout(150)
    await page.locator('[data-title-option="cayir-ustasi"]').click()
    await page.locator('[data-theme-option="emerald"]').click()
    await page.waitForTimeout(150)
    const themeAttr = await page.locator('.tcard-shell').getAttribute('data-card-theme')
    assert.equal(themeAttr, 'emerald', 'Kart teması emerald olmalı')
    await assertNoOverflow(page, 'tcard-career-emerald')
    await page.screenshot({ path: resolve(assetsDir, 'tcard-career-emerald.png') })
    shots.push('tcard-career-emerald.png')

    // Düello & Paylaşım
    await page.locator('[data-tcard-tab="duel"]').click()
    await page.waitForTimeout(150)
    await assertNoOverflow(page, 'tcard-duel-emerald')
    await page.screenshot({ path: resolve(assetsDir, 'tcard-duel-emerald.png') })
    shots.push('tcard-duel-emerald.png')

    await ctx.close()
  }

  // 2) Cyber tema: Genel Bakış (parşömen=koyu cyber) + Kalıcı rozet parlatma + Market indirimi
  {
    const { ctx, page } = await seedAndOpen({
      theme: 'cyber',
      badges: ['meadow-badge', 'tidal-badge', 'tectonic-badge'],
      defeatedNpcIds: ['meadow-scout-1', 'meadow-scout-2', 'meadow-ranger-3'],
      totalWins: 30,
      bestWinStreak: 7,
      label: 'cyber',
    })

    await page.locator('[data-hud-trainer-level]').click()
    await page.locator('[data-trainer-card-modal]').waitFor({ state: 'visible' })
    const beforePolish = Number(await page.locator('[data-badge-polish="meadow-badge"]').getAttribute('data-polish-level'))
    await page.locator('[data-badge-polish="meadow-badge"]').click()
    const afterPolish = Number(await page.locator('[data-badge-polish="meadow-badge"]').getAttribute('data-polish-level'))
    assert.equal(afterPolish, Math.min(3, beforePolish + 1), 'Rozet parlatma seviyesi artmalı')
    await assertNoOverflow(page, 'tcard-overview-cyber')
    await page.screenshot({ path: resolve(assetsDir, 'tcard-overview-cyber.png') })
    shots.push('tcard-overview-cyber.png')
    await page.locator('.tcard-close').click()
    await page.waitForTimeout(150)

    // PokéMart'ta Eğitmen İndirimi banner'ı görünmeli (Lv.5+)
    await page.locator('button[aria-label="Çanta"]').first().click()
    await page.locator('[data-inventory-tab="shop"]').click()
    await page.locator('[data-shop-discount]').waitFor({ state: 'visible' })
    await page.screenshot({ path: resolve(assetsDir, 'shop-discount-cyber.png') })
    shots.push('shop-discount-cyber.png')

    await ctx.close()
  }

  assert.deepEqual(consoleErrors, [], `Console errors: ${consoleErrors.join(' | ')}`)
  assert.deepEqual(pageErrors, [], `Page errors: ${pageErrors.join(' | ')}`)
  console.log(JSON.stringify({ ok: true, shots, consoleErrors, pageErrors }))
} finally {
  await browser.close()
}
