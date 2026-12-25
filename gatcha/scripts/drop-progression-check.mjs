import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_URL ?? 'http://localhost:4173/'
const assetsDir = resolve('docs/devlog-assets/v0.35')
mkdirSync(assetsDir, { recursive: true })

const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const SAVE_KEY = 'pokebattle_rpg_save_v3'
const consoleErrors = []
const pageErrors = []
const browser = await chromium.launch({ executablePath: chrome, headless: true })

async function openRegionPanel({ theme, regionId, badges, leadLevel, label }) {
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

  await page.evaluate(({ key, regionId, badges, leadLevel }) => {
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
    lead.nextLevelXp = Math.round(40 + 8 * leadLevel + 0.25 * leadLevel * leadLevel)
    lead.xp = 0
    save.regionId = regionId
    save.badges = badges
    sessionStorage.setItem('qa-drop-seed', JSON.stringify(save))
  }, { key: SAVE_KEY, regionId, badges, leadLevel })

  await page.addInitScript((key) => {
    const seeded = sessionStorage.getItem('qa-drop-seed')
    if (seeded) {
      localStorage.setItem(key, seeded)
      sessionStorage.removeItem('qa-drop-seed')
    }
  }, SAVE_KEY)

  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('.map-window', { timeout: 15000 })
  await page.waitForTimeout(350)

  await page.locator('button[aria-label="Bölge bilgileri"]').first().click()
  await page.locator('.region-panel').waitFor({ state: 'visible', timeout: 10000 })
  await page.locator('[role="dialog"] button[data-back]').waitFor({ state: 'visible', timeout: 5000 })
  const closeOnTop = await page.evaluate(() => {
    const btn = document.querySelector('[role="dialog"] button[data-back]')
    if (!btn) return false
    const r = btn.getBoundingClientRect()
    const topEl = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)
    return topEl === btn || btn.contains(topEl)
  })
  assert.equal(closeOnTop, true, `${label}: Kapat (X) düğmesi üstte ve tıklanabilir olmalı`)
  await page.waitForTimeout(250)
  return { ctx, page }
}

async function assertNoOverflow(page, name) {
  const overflowX = await page.evaluate(() => {
    const docOverflow = document.documentElement.scrollWidth - document.documentElement.clientWidth
    const drawer = document.querySelector('[role="dialog"]')
    const drawerOverflow = drawer ? drawer.scrollWidth - drawer.clientWidth : 0
    return Math.max(docOverflow, drawerOverflow)
  })
  assert.equal(overflowX, 0, `${name}: yatay taşma olmamalı (overflowX=${overflowX})`)
}

try {
  const shots = []

  // Bölge 1 — Pastel (Eğitmenler, Vahşi Türler, Ganimet)
  {
    const { ctx, page } = await openRegionPanel({
      theme: 'pastel',
      regionId: 'verdant-meadow',
      badges: [],
      leadLevel: 6,
      label: 'r1-pastel',
    })
    await assertNoOverflow(page, 'region-trainers-pastel.png')
    await page.locator('[data-boss-advice]').waitFor({ state: 'visible' })
    await page.screenshot({ path: resolve(assetsDir, 'region-trainers-pastel.png') })
    shots.push('region-trainers-pastel.png')

    await page.locator('[data-region-tab="wild"]').click()
    await page.waitForTimeout(250)
    const wildText = (await page.locator('.region-panel').innerText()).replace(/\s+/g, ' ').trim()
    assert(wildText.includes('Çimen, Böcek ve Uçan'), `Türkçe alt başlık görünmeli -> ${wildText}`)
    assert(!wildText.includes('Grass, Bug'), 'İngilizce tür adı kalmamalı')
    await assertNoOverflow(page, 'region-wild-pastel.png')
    await page.screenshot({ path: resolve(assetsDir, 'region-wild-pastel.png') })
    shots.push('region-wild-pastel.png')

    await page.locator('[data-region-tab="drops"]').click()
    await page.locator('[data-drop-rates]').waitFor({ state: 'visible' })
    await page.waitForTimeout(200)
    const dropsText = (await page.locator('[data-drop-rates]').innerText()).replace(/\s+/g, ' ').trim()
    assert(dropsText.includes('Bölge 1/6'), dropsText)
    assert(dropsText.includes('Küçük XP Şekeri'), dropsText)
    assert(dropsText.includes('Sonraki bölgelerde açılır'), dropsText)
    assert.equal(await page.locator('[data-drop-level-penalty]').count(), 0)
    // Mod geçişi doğrulaması
    await page.locator('[data-drop-mode="boss"]').click()
    await page.waitForTimeout(150)
    const bossText = (await page.locator('[data-drop-rate="boss"]').innerText()).replace(/\s+/g, ' ').trim()
    assert(bossText.includes('Toplam %100'), bossText)
    await page.locator('[data-drop-mode="wild"]').click()
    await page.waitForTimeout(150)
    await assertNoOverflow(page, 'region-drops-r1-pastel.png')
    await page.screenshot({ path: resolve(assetsDir, 'region-drops-r1-pastel.png') })
    shots.push('region-drops-r1-pastel.png')
    await ctx.close()
  }

  // Bölge 1 — Cyber (Eğitmenler + Ganimet)
  {
    const { ctx, page } = await openRegionPanel({
      theme: 'cyber',
      regionId: 'verdant-meadow',
      badges: [],
      leadLevel: 6,
      label: 'r1-cyber',
    })
    await assertNoOverflow(page, 'region-trainers-cyber.png')
    await page.screenshot({ path: resolve(assetsDir, 'region-trainers-cyber.png') })
    shots.push('region-trainers-cyber.png')

    await page.locator('[data-region-tab="drops"]').click()
    await page.waitForTimeout(200)
    await assertNoOverflow(page, 'region-drops-r1-cyber.png')
    await page.screenshot({ path: resolve(assetsDir, 'region-drops-r1-cyber.png') })
    shots.push('region-drops-r1-cyber.png')
    await ctx.close()
  }

  // Bölge 1 — Yüksek seviye Lv.25 cezası (Pastel)
  {
    const { ctx, page } = await openRegionPanel({
      theme: 'pastel',
      regionId: 'verdant-meadow',
      badges: [],
      leadLevel: 25,
      label: 'r1-penalty',
    })
    await page.locator('[data-region-tab="drops"]').click()
    await page.locator('[data-drop-level-penalty]').waitFor({ state: 'visible' })
    await page.waitForTimeout(200)
    const text = (await page.locator('[data-drop-rates]').innerText()).replace(/\s+/g, ' ').trim()
    assert(text.includes('%10'), text)
    assert(text.includes('Liderle ~'), text)
    await assertNoOverflow(page, 'region-drops-penalty-pastel.png')
    await page.screenshot({ path: resolve(assetsDir, 'region-drops-penalty-pastel.png') })
    shots.push('region-drops-penalty-pastel.png')
    await ctx.close()
  }

  // Bölge 3 — Obsidian Crystal Mines (Pastel & Cyber)
  for (const theme of ['pastel', 'cyber']) {
    const { ctx, page } = await openRegionPanel({
      theme,
      regionId: 'obsidian-mines',
      badges: ['meadow-badge', 'tidal-badge'],
      leadLevel: 22,
      label: `r3-${theme}`,
    })
    await page.locator('[data-region-tab="drops"]').click()
    await page.waitForTimeout(200)
    const dropsText = (await page.locator('[data-drop-rates]').innerText()).replace(/\s+/g, ' ').trim()
    assert(dropsText.includes('Bölge 3/6'), dropsText)
    assert(dropsText.includes('Orta XP Şekeri'), dropsText)
    assert(dropsText.includes('Seviye Şekeri'), dropsText)
    assert(dropsText.includes('Ultra Ball'), dropsText)
    const fileName = `region-drops-r3-${theme}.png`
    await assertNoOverflow(page, fileName)
    await page.screenshot({ path: resolve(assetsDir, fileName) })
    shots.push(fileName)
    await ctx.close()
  }

  assert.equal(pageErrors.length, 0, `pageErrors: ${pageErrors.join(' | ')}`)
  assert.equal(consoleErrors.length, 0, `consoleErrors: ${consoleErrors.join(' | ')}`)
  console.log(JSON.stringify({ ok: true, count: shots.length, consoleErrors, pageErrors, shots }, null, 2))
} finally {
  await browser.close()
}
