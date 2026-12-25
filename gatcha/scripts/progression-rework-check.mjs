import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_URL ?? 'http://localhost:4173/'
const assetsDir = resolve('docs/devlog-assets/v0.36')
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
    const dialog = document.querySelector('[role="dialog"]')
    const dialogOverflow = dialog ? dialog.scrollWidth - dialog.clientWidth : 0
    return Math.max(docOverflow, dialogOverflow)
  })
  assert.equal(overflowX, 0, `${name}: yatay taşma olmamalı (overflowX=${overflowX})`)
}

async function seedAndOpen({ theme, badges, defeatedNpcIds, gold, leadLevel, summonShard, label }) {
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

  await page.evaluate(({ key, badges, defeatedNpcIds, gold, leadLevel, summonShard }) => {
    const save = JSON.parse(localStorage.getItem(key) ?? '{}')
    const statAt = (b, lvl, hp) => {
      const core = Math.floor(((2 * b + 31 + 21) * lvl) / 100)
      return hp ? core + lvl + 10 : core + 5
    }
    const lead = save.party[0]
    lead.level = leadLevel
    lead.maxHp = statAt(70, leadLevel, true)
    lead.currentHp = lead.maxHp
    lead.fainted = false
    lead.stats = {
      atk: statAt(80, leadLevel, false),
      def: statAt(70, leadLevel, false),
      spa: statAt(80, leadLevel, false),
      spd: statAt(70, leadLevel, false),
      spe: statAt(80, leadLevel, false),
    }
    lead.nextLevelXp = Math.round(55 + 14 * leadLevel + 0.65 * leadLevel ** 2 + 0.012 * leadLevel ** 3)
    lead.xp = 0
    save.badges = badges
    save.defeatedNpcIds = defeatedNpcIds
    save.inventory.gold = gold
    save.inventory.summonShard = summonShard
    save.inventory.xpCandyS = 3
    sessionStorage.setItem('qa-v36-seed', JSON.stringify(save))
  }, { key: SAVE_KEY, badges, defeatedNpcIds, gold, leadLevel, summonShard })

  await page.addInitScript((key) => {
    const seeded = sessionStorage.getItem('qa-v36-seed')
    if (seeded) {
      localStorage.setItem(key, seeded)
      sessionStorage.removeItem('qa-v36-seed')
    }
  }, SAVE_KEY)

  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('.map-window', { timeout: 15000 })
  await page.waitForTimeout(350)
  return { ctx, page }
}

const shots = []
try {
  // 1) Pastel tema — 0 rozet (erken oyun kilitleri)
  {
    const { ctx, page } = await seedAndOpen({
      theme: 'pastel',
      badges: [],
      defeatedNpcIds: [],
      gold: 4000,
      leadLevel: 14,
      summonShard: 7,
      label: 'early-pastel',
    })

    // Bölge Paneli: Salon Kilidi + Eşik Lv.14
    await page.locator('button[aria-label="Bölge bilgileri"]').first().click()
    await page.locator('[data-boss-gate-locked]').waitFor({ state: 'visible' })
    const capText = await page.locator('[data-region-level-cap]').textContent()
    assert.match(capText ?? '', /Lv\.14/, `Eşik Lv.14 görünmeli: ${capText}`)
    await assertNoOverflow(page, 'region-gate-pastel')
    await page.screenshot({ path: resolve(assetsDir, 'region-gate-pastel.png') })
    shots.push('region-gate-pastel.png')
    await page.locator('[role="dialog"] button[data-back]').click()
    await page.waitForTimeout(200)

    // Macera Günlüğü: Yol Haritası sekmesi
    await page.locator('.journal-open').first().click()
    await page.locator('[data-roadmap-tab]').click()
    await page.locator('[data-roadmap-panel]').waitFor({ state: 'visible' })
    const rmCap = await page.locator('[data-roadmap-level-cap]').textContent()
    assert.match(rmCap ?? '', /Lv\.14/)
    await assertNoOverflow(page, 'roadmap-pastel')
    await page.screenshot({ path: resolve(assetsDir, 'roadmap-pastel.png') })
    shots.push('roadmap-pastel.png')
    await page.locator('button[aria-label="Diyaloğu kapat"]').first().click()
    await page.waitForTimeout(200)

    // PokéMart: kilitli ürünler (0 rozet)
    await page.locator('button[aria-label="Çanta"]').first().click()
    await page.locator('[data-inventory-tab="shop"]').click()
    const lockedCount = await page.locator('[data-shop-locked="true"]').count()
    assert.ok(lockedCount >= 6, `0 rozette en az 6 ürün kilitli olmalı, bulunan=${lockedCount}`)
    await assertNoOverflow(page, 'shop-locked-pastel')
    await page.screenshot({ path: resolve(assetsDir, 'shop-locked-pastel.png') })
    shots.push('shop-locked-pastel.png')
    await page.locator('button[aria-label="Çantayı kapat"]').first().click()
    await page.waitForTimeout(200)

    // Çağırma Sunağı: 1.800 G / 60 pity / Çırak Havuzu
    await page.locator('button[aria-label="Menü"]').first().click()
    const towerLocked = await page.locator('[data-tower-locked="true"]').count()
    assert.equal(towerLocked, 1, '0 rozette Apex Kulesi kilitli olmalı')
    await page.locator('[data-summon-trigger]').click()
    await page.locator('[data-gacha-tier="1"]').waitFor({ state: 'visible' })
    await page.locator('[data-banner="gold"]').click()
    await page.waitForTimeout(150)
    const pullCostText = await page.locator('[data-summon-pull]').textContent()
    assert.match(pullCostText ?? '', /1\.800/, `Altın çağrısı 1.800 olmalı: ${pullCostText}`)
    const pityText = await page.locator('[data-gacha-pity]').textContent()
    assert.match(pityText ?? '', /\/60/, `Pity /60 olmalı: ${pityText}`)
    const legendTierText = await page.locator('[data-tier="Legendary"]').textContent()
    assert.match(legendTierText ?? '', /Kilitli/, `0 rozette Efsanevi kademesi Kilitli görünmeli: ${legendTierText}`)
    assert.match(legendTierText ?? '', /0 tür/, `0 rozette Efsanevi 0 tür olmalı: ${legendTierText}`)
    await assertNoOverflow(page, 'summon-early-pastel')
    await page.screenshot({ path: resolve(assetsDir, 'summon-early-pastel.png') })
    shots.push('summon-early-pastel.png')

    await ctx.close()
  }

  // 2) Cyber tema — 0 rozet (Yol Haritası & Salon Kilidi & Çağırma)
  {
    const { ctx, page } = await seedAndOpen({
      theme: 'cyber',
      badges: [],
      defeatedNpcIds: ['meadow-scout-1', 'meadow-scout-2', 'meadow-ranger-3'],
      gold: 20000,
      leadLevel: 12,
      summonShard: 12,
      label: 'mid-cyber',
    })

    // Yol Haritası: "İlk Salon Anahtarı" kilometre taşı alınabilir olmalı
    await page.locator('.journal-open').first().click()
    await page.locator('[data-roadmap-tab]').click()
    await page.locator('[data-milestone-claim="ilk-3-egitmen"]').waitFor({ state: 'visible' })
    await assertNoOverflow(page, 'roadmap-cyber')
    await page.screenshot({ path: resolve(assetsDir, 'roadmap-cyber.png') })
    shots.push('roadmap-cyber.png')
    await page.locator('[data-milestone-claim="ilk-3-egitmen"]').click()
    await page.waitForTimeout(200)
    const afterClaim = await page.locator('[data-milestone-claim="ilk-3-egitmen"]').count()
    assert.equal(afterClaim, 0, 'Alınan kilometre taşı tekrar alınamamalı')
    await page.locator('button[aria-label="Diyaloğu kapat"]').first().click()
    await page.waitForTimeout(200)

    // Çağırma Sunağı Cyber: 10'lu altın 16.500 G
    await page.locator('button[aria-label="Menü"]').first().click()
    await page.locator('[data-summon-trigger]').click()
    await page.locator('[data-banner="gold"]').click()
    await page.locator('[data-summon-count="10"]').click()
    await page.waitForTimeout(150)
    const tenText = await page.locator('[data-summon-pull]').textContent()
    assert.match(tenText ?? '', /16\.500/, `10lu altın çağrısı 16.500 olmalı: ${tenText}`)
    await assertNoOverflow(page, 'summon-cyber')
    await page.screenshot({ path: resolve(assetsDir, 'summon-cyber.png') })
    shots.push('summon-cyber.png')

    await ctx.close()
  }

  // 3) 4 Rozet (oyun ortası/sonu) — Apex Kulesi ve tüm Market ürünleri açık
  {
    const { ctx, page } = await seedAndOpen({
      theme: 'cyber',
      badges: ['meadow-badge', 'tidal-badge', 'tectonic-badge', 'inferno-badge'],
      defeatedNpcIds: ['meadow-scout-1', 'meadow-scout-2', 'meadow-ranger-3'],
      gold: 8000,
      leadLevel: 50,
      summonShard: 15,
      label: 'late-cyber',
    })
    await page.locator('button[aria-label="Çanta"]').first().click()
    await page.locator('[data-inventory-tab="shop"]').click()
    const lockedCount = await page.locator('[data-shop-locked="true"]').count()
    assert.equal(lockedCount, 0, `4 rozette markette kilitli ürün kalmamalı, bulunan=${lockedCount}`)
    await assertNoOverflow(page, 'shop-unlocked-cyber')
    await page.screenshot({ path: resolve(assetsDir, 'shop-unlocked-cyber.png') })
    shots.push('shop-unlocked-cyber.png')
    await page.locator('button[aria-label="Çantayı kapat"]').first().click()
    await page.waitForTimeout(200)

    await page.locator('button[aria-label="Menü"]').first().click()
    const towerLocked = await page.locator('[data-tower-locked="true"]').count()
    assert.equal(towerLocked, 0, '4 rozette Apex Kulesi açık olmalı')
    await ctx.close()
  }

  assert.deepEqual(consoleErrors, [], `Console errors: ${consoleErrors.join(' | ')}`)
  assert.deepEqual(pageErrors, [], `Page errors: ${pageErrors.join(' | ')}`)
  console.log(JSON.stringify({ ok: true, shots, consoleErrors, pageErrors }))
} finally {
  await browser.close()
}
