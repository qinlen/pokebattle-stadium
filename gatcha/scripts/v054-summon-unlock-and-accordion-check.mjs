import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const baseUrl = process.env.CHECK_URL ?? 'http://127.0.0.1:4173/'
const outDir = resolve('docs/devlog-assets/v0.54')
mkdirSync(outDir, { recursive: true })

const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const SAVE_KEY = 'pokebattle_rpg_save_v3'
const consoleErrors = []
const pageErrors = []
const checks = {}

async function assertNoOverflow(page, label) {
  const overflowX = await page.evaluate(() => {
    const docOverflow = document.documentElement.scrollWidth - document.documentElement.clientWidth
    const dialog = document.querySelector('[role="dialog"] .summon-hall')
    const dialogOverflow = dialog ? dialog.scrollWidth - dialog.clientWidth : 0
    return Math.max(docOverflow, dialogOverflow)
  })
  assert.equal(overflowX, 0, `${label}: horizontal overflow detected (${overflowX}px)`)
}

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
  await page.waitForTimeout(350)
}

const browser = await chromium.launch({ executablePath: chrome, headless: true })
try {
  // 1) Desktop Pastel — 0 badges fresh trainer
  {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' })
    const page = await ctx.newPage()
    page.setDefaultTimeout(15000)
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(`pastel: ${m.text()}`) })
    page.on('pageerror', (e) => pageErrors.push(`pastel: ${e.message}`))

    await page.addInitScript(() => {
      if (sessionStorage.getItem('qa-v054-init')) return
      sessionStorage.setItem('qa-v054-init', '1')
      localStorage.setItem('pokebattle.theme', 'pastel')
    })

    await page.goto(baseUrl, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-title-screen]', { timeout: 15000 })
    await page.click('[data-play-guest]')
    await page.waitForSelector('[data-trainer-name-input]', { timeout: 15000 })
    await page.fill('[data-trainer-name-input]', 'SunakQA54')
    const avatarBtn = page.locator('[data-avatar="pikachu"]')
    if (await avatarBtn.isVisible().catch(() => false)) await avatarBtn.click()
    await page.waitForSelector('[data-start-ready="true"]', { timeout: 8000 })
    await page.locator('button[aria-label*="Maceraya Başla"]').click()
    await page.waitForSelector('.map-window', { timeout: 15000 })

    // Give some shards/orbs while keeping 0 badges
    await page.evaluate((key) => {
      const save = JSON.parse(localStorage.getItem(key) ?? '{}')
      save.badges = []
      save.inventory = { ...save.inventory, gold: 20000, evoCrystal: 5, summonShard: 20, summonOrb: 2 }
      localStorage.setItem(key, JSON.stringify(save))
    }, SAVE_KEY)
    await page.reload({ waitUntil: 'networkidle' })
    const isTitle = await page.locator('[data-title-screen]').isVisible({ timeout: 2500 }).catch(() => false)
    if (isTitle) await page.click('[data-play-guest]')
    await page.waitForSelector('.map-window', { timeout: 15000 })
    await page.waitForTimeout(300)

    await openSummon(page)

    // Verify zero tier/lock badge
    assert.equal(await page.locator('[data-gacha-tier]').count(), 0, 'Tier lock badge must not exist')

    // Switch to Gold banner -> all 5 rarities unlocked at 0 badges, accordion collapsed by default
    await page.locator('[data-banner="gold"]').click()
    await page.waitForTimeout(250)
    assert.equal(await page.locator('[data-species-odds]').count(), 0, 'Accordion should start collapsed')

    const goldLegText = (await page.locator('[data-accordion-tier="Legendary"]').innerText()).replace(/\s+/g, ' ').trim()
    const goldEpicText = (await page.locator('[data-accordion-tier="Epic"]').innerText()).replace(/\s+/g, ' ').trim()
    assert.doesNotMatch(goldLegText, /Kilitli/, `Legendary must not be locked at 0 badges: ${goldLegText}`)
    assert.match(goldLegText, /%1/, `Gold Legendary should be %1: ${goldLegText}`)
    assert.match(goldEpicText, /%3/, `Gold Epic should be %3: ${goldEpicText}`)
    checks.goldLegHeader = goldLegText
    checks.goldEpicHeader = goldEpicText

    await assertNoOverflow(page, 'gold-collapsed-pastel')
    await page.screenshot({ path: resolve(outDir, 'summon-gold-collapsed-pastel.png') })

    // Expand Legendary accordion
    await page.locator('[data-accordion-tier="Legendary"]').click()
    await page.waitForTimeout(250)
    assert.equal(await page.locator('[data-accordion-tier="Legendary"]').getAttribute('aria-expanded'), 'true')
    const legRows = await page.locator('[data-species-odds="Legendary"] tbody tr[data-species]').count()
    assert.ok(legRows >= 30, `Expected >=30 Legendary rows at 0 badges, got ${legRows}`)
    checks.legendaryRowCountAt0Badges = legRows
    await assertNoOverflow(page, 'legendary-expanded-pastel')
    await page.screenshot({ path: resolve(outDir, 'summon-legendary-expanded-pastel.png') })

    // Collapse Legendary accordion again
    await page.locator('[data-accordion-tier="Legendary"]').click()
    await page.waitForTimeout(200)
    assert.equal(await page.locator('[data-accordion-tier="Legendary"]').getAttribute('aria-expanded'), 'false')
    assert.equal(await page.locator('[data-species-odds]').count(), 0, 'Accordion should collapse cleanly')

    // Search auto-expands matching rarity
    const searchInput = page.locator('[data-gacha-odds] input[aria-label="Pokémon ara"]')
    await searchInput.fill('pikachu')
    await page.waitForTimeout(200)
    assert.equal(await page.locator('[data-species="pikachu"]').count(), 1, 'Search should reveal pikachu inside its rarity group')
    await page.locator('[data-gacha-odds] button[aria-label="Aramayı temizle"]').click()
    await page.waitForTimeout(200)
    assert.equal(await page.locator('[data-species-odds]').count(), 0, 'Clearing search restores collapsed state')

    // Switch to Special Orb banner -> verify improved odds (%8 Leg, %24 Epic, %48 Rare, %20 Uncommon, 1/512 Shiny)
    await page.locator('[data-banner="orb"]').click()
    await page.waitForTimeout(250)
    assert.equal(await page.locator('[data-gacha-odds]').getAttribute('data-odds-payment'), 'orb')
    assert.equal(await page.locator('[data-shiny-odds]').getAttribute('data-shiny-odds'), '512')

    const orbLegText = (await page.locator('[data-accordion-tier="Legendary"]').innerText()).replace(/\s+/g, ' ').trim()
    const orbEpicText = (await page.locator('[data-accordion-tier="Epic"]').innerText()).replace(/\s+/g, ' ').trim()
    const orbRareText = (await page.locator('[data-accordion-tier="Rare"]').innerText()).replace(/\s+/g, ' ').trim()
    const orbUncommonText = (await page.locator('[data-accordion-tier="Uncommon"]').innerText()).replace(/\s+/g, ' ').trim()
    const orbCommonDisabled = await page.locator('[data-accordion-tier="Common"]').isDisabled()
    assert.match(orbLegText, /%8/, `Orb Legendary should be %8: ${orbLegText}`)
    assert.match(orbEpicText, /%24/, `Orb Epic should be %24: ${orbEpicText}`)
    assert.match(orbRareText, /%48/, `Orb Rare should be %48: ${orbRareText}`)
    assert.match(orbUncommonText, /%20/, `Orb Uncommon should be %20: ${orbUncommonText}`)
    assert.equal(orbCommonDisabled, true, 'Common should be disabled in Special Orb banner')
    checks.orbHeaders = { orbLegText, orbEpicText, orbRareText, orbUncommonText }

    // Expand Epic in Special Orb
    await page.locator('[data-accordion-tier="Epic"]').click()
    await page.waitForTimeout(250)
    assert.ok((await page.locator('[data-species-odds="Epic"] tbody tr[data-species]').count()) >= 10)
    await assertNoOverflow(page, 'orb-expanded-pastel')
    await page.screenshot({ path: resolve(outDir, 'summon-orb-expanded-pastel.png') })

    // Switch to Cyber theme on the same page
    await page.evaluate(() => localStorage.setItem('pokebattle.theme', 'cyber'))
    await page.reload({ waitUntil: 'networkidle' })
    const isTitle2 = await page.locator('[data-title-screen]').isVisible({ timeout: 2500 }).catch(() => false)
    if (isTitle2) await page.click('[data-play-guest]')
    await page.waitForSelector('.map-window', { timeout: 15000 })
    await openSummon(page)
    await page.locator('[data-banner="orb"]').click()
    await page.waitForTimeout(250)
    await page.locator('[data-accordion-tier="Legendary"]').click()
    await page.waitForTimeout(250)
    await assertNoOverflow(page, 'orb-cyber')
    await page.screenshot({ path: resolve(outDir, 'summon-orb-cyber.png') })

    // Verify IV distribution tab for Special Orb
    await page.getByRole('button', { name: 'IV dağılımı' }).click()
    await page.waitForTimeout(250)
    const ivText = (await page.locator('[data-iv-bands="Legendary"]').innerText()).replace(/\s+/g, ' ').trim()
    assert.match(ivText, /%80–89.*%28/, `Orb IV 80-89 should be %28: ${ivText}`)
    assert.match(ivText, /%100.*%1/, `Orb IV 100 should be %1: ${ivText}`)
    checks.orbIvTable = ivText
    await assertNoOverflow(page, 'orb-iv-cyber')
    await page.screenshot({ path: resolve(outDir, 'summon-orb-iv-cyber.png') })

    await ctx.close()
  }

  // 2) Mobile 390x844 — Odds tab collapsible accordion
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
    const page = await ctx.newPage()
    page.setDefaultTimeout(15000)
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(`mobile: ${m.text()}`) })
    page.on('pageerror', (e) => pageErrors.push(`mobile: ${e.message}`))

    await page.addInitScript(() => {
      if (sessionStorage.getItem('qa-v054-mob')) return
      sessionStorage.setItem('qa-v054-mob', '1')
      localStorage.setItem('pokebattle.theme', 'cyber')
    })

    await page.goto(baseUrl, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-title-screen]', { timeout: 15000 })
    await page.click('[data-play-guest]')
    await page.waitForSelector('[data-trainer-name-input]', { timeout: 15000 })
    await page.fill('[data-trainer-name-input]', 'MobilQA54')
    const avatarBtn = page.locator('[data-avatar="pikachu"]')
    if (await avatarBtn.isVisible().catch(() => false)) await avatarBtn.click()
    await page.waitForSelector('[data-start-ready="true"]', { timeout: 8000 })
    await page.locator('button[aria-label*="Maceraya Başla"]').click()
    await page.waitForSelector('.map-window', { timeout: 15000 })

    await openSummon(page)
    await page.locator('[data-banner="orb"]').click()
    await page.waitForTimeout(200)
    await page.locator('.summon-pages button', { hasText: 'Olasılıklar' }).click()
    await page.waitForTimeout(250)
    await page.locator('[data-accordion-tier="Legendary"]').click()
    await page.waitForTimeout(250)
    await assertNoOverflow(page, 'mobile-odds-accordion')
    await page.screenshot({ path: resolve(outDir, 'summon-odds-mobile.png') })
    await ctx.close()
  }

  assert.deepEqual(consoleErrors, [], `Console errors: ${consoleErrors.join(' | ')}`)
  assert.deepEqual(pageErrors, [], `Page errors: ${pageErrors.join(' | ')}`)
  console.log(JSON.stringify({ ok: true, checks, consoleErrors, pageErrors }, null, 2))
} finally {
  await browser.close()
}
