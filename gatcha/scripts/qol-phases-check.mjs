import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_URL ?? 'http://localhost:4179/'
const assetsRoot = resolve('docs/devlog-assets')
const out = resolve('artifacts/qol-phases')
for (const dir of [out, resolve(assetsRoot, 'v0.30'), resolve(assetsRoot, 'v0.31'), resolve(assetsRoot, 'v0.32'), resolve(assetsRoot, 'v0.33')]) {
  mkdirSync(dir, { recursive: true })
}

const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const SAVE_KEY = 'pokebattle_rpg_save_v3'
const browser = await chromium.launch({ executablePath: chrome, headless: true })
const errors = []
const report = { errors, checks: {} }

async function startFresh(page, theme) {
  await page.addInitScript((t) => {
    localStorage.setItem('pokebattle.theme', t)
  }, theme)
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.locator('.starter-content details summary').first().click()
  await page.locator('input[placeholder="Eğitmen Adı"]').fill(`QA ${theme}`)
  await page.locator('[data-avatar="pikachu"]').click()
  await page.getByRole('button', { name: /ile Maceraya Başla/ }).click()
  await page.waitForSelector('.map-window', { timeout: 15000 })
}

async function seedRichState(page) {
  await page.waitForFunction((key) => {
    try {
      const save = JSON.parse(localStorage.getItem(key) ?? '{}')
      return Array.isArray(save.party) && save.party.length >= 1
    } catch { return false }
  }, SAVE_KEY, { timeout: 10000 })

  await page.addInitScript((key) => {
    if (sessionStorage.getItem('qa-qol-seeded')) return
    const save = JSON.parse(localStorage.getItem(key) ?? '{}')
    if (!Array.isArray(save.party) || !save.party.length) return
    const base = save.party[0]
    const statAt = (b, lvl, hp) => {
      const core = Math.floor(((2 * b + 31 + 21) * lvl) / 100)
      return hp ? core + lvl + 10 : core + 5
    }
    const cloneMon = (uid, speciesId, name, dexNumber, types, level, shiny = false) => {
      const mon = structuredClone(base)
      mon.uid = uid
      mon.speciesId = speciesId
      mon.name = name
      mon.dexNumber = dexNumber
      mon.types = types
      mon.level = level
      mon.shiny = shiny
      mon.isNfe = false
      delete mon.evoLevel
      mon.maxHp = statAt(70, level, true)
      mon.currentHp = mon.maxHp
      mon.fainted = false
      mon.stats = {
        atk: statAt(80, level, false),
        def: statAt(70, level, false),
        spa: statAt(80, level, false),
        spd: statAt(70, level, false),
        spe: statAt(80, level, false),
      }
      mon.nextLevelXp = Math.round(40 + 8 * level + 0.25 * level * level)
      mon.xp = 10
      return mon
    }
    const lead = cloneMon('qa-char', 'charmeleon', 'Charmeleon', 5, ['Fire'], 6, false)
    lead.evoLevel = 5
    lead.evos = ['charizard']
    const water = cloneMon('qa-squirtle', 'squirtle', 'Squirtle', 7, ['Water'], 6, false)
    const grass = cloneMon('qa-bulba', 'bulbasaur', 'Bulbasaur', 1, ['Grass', 'Poison'], 5, true)
    const pc1 = cloneMon('qa-pika', 'pikachu', 'Pikachu', 25, ['Electric'], 12, false)
    const pc2 = cloneMon('qa-gastly', 'gastly', 'Gastly', 92, ['Ghost', 'Poison'], 10, false)

    save.party = [lead, water, grass]
    save.pcBox = [pc1, pc2]
    save.inventory = {
      ...save.inventory,
      gold: 5000,
      pokeball: 10,
      greatball: 5,
      ultraball: 3,
      potion: 5,
      superPotion: 2,
      revive: 2,
      xpCandyS: 6,
      xpCandyM: 2,
      xpCandyL: 1,
      skillShard: 4,
      evoCrystal: 2,
    }
    save.campBuff = { recipeId: 'ember-curry', remainingBattles: 2 }
    save.eggs = [{
      id: 'qa-egg-1',
      variant: 'meadow',
      speciesId: 'eevee',
      stepsDone: 80,
      stepsRequired: 80,
      sourceLabel: 'Verdant Meadow',
      createdAt: Date.now(),
    }]
    save.fishingBestChain = 4
    save.teamPresets = []
    localStorage.setItem(key, JSON.stringify(save))
    sessionStorage.setItem('qa-qol-seeded', '1')
  }, SAVE_KEY)
}

async function runThemePass(theme) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  page.setDefaultTimeout(20000)
  page.on('pageerror', (err) => errors.push(`${theme}: ${err.message}`))

  await startFresh(page, theme)
  await seedRichState(page)
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('.map-window', { timeout: 15000 })
  await page.waitForTimeout(450)

  // --- v0.31: Overworld multi-pills + grouped menu + region panel + P11-01 ---
  const mapChecks = await page.evaluate(() => {
    const camp = document.querySelector('[data-camp-buff-banner]')
    const hatch = document.querySelector('[data-hatch-banner]')
    const evo = document.querySelector('[data-evo-ready="true"]')
    const fishingPin = document.querySelector('.route-map [data-pin="fishing"]')
    const berryPin = document.querySelector('.route-map [data-pin="berry"]')
    return {
      hasCamp: Boolean(camp),
      hasHatch: Boolean(hatch),
      hasEvoBadge: Boolean(evo),
      hasFishingPin: Boolean(fishingPin),
      hasBerryPin: Boolean(berryPin),
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }
  })
  report.checks[`${theme}_map`] = mapChecks
  assert.equal(mapChecks.hasCamp, true, `${theme}: kamp yemeği hapı görünmeli`)
  assert.equal(mapChecks.hasHatch, true, `${theme}: hazır yumurta hapı kamp yemeğiyle aynı anda görünmeli`)
  assert.equal(mapChecks.hasEvoBadge, true, `${theme}: evrime hazır rozeti görünmeli`)
  assert.equal(mapChecks.overflowX, 0, `${theme}: haritada yatay taşma olmamalı`)
  await page.screenshot({ path: resolve(assetsRoot, 'v0.31', `map-hud-${theme}.png`) })

  // Grouped menu
  await page.locator('button[aria-label="Menü"]').click()
  await page.waitForSelector('.adventure-menu')
  await page.waitForTimeout(200)
  const menuGroups = await page.locator('.menu-group-title').allInnerTexts()
  report.checks[`${theme}_menuGroups`] = menuGroups
  assert.equal(menuGroups.length, 3, `${theme}: Macera menüsünde 3 grup başlığı olmalı`)
  await page.screenshot({ path: resolve(assetsRoot, 'v0.31', `menu-grouped-${theme}.png`) })
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)

  // Region panel & P11-01 boss advice
  await page.locator('button[aria-label="Bölge bilgileri"]').click()
  await page.waitForSelector('[data-boss-advice]')
  await page.waitForTimeout(200)
  const dropDetails = page.locator('details[data-drop-rates]')
  await dropDetails.locator('summary').click()
  await page.waitForTimeout(150)
  await page.screenshot({ path: resolve(assetsRoot, 'v0.31', `region-panel-${theme}.png`) })
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)

  // --- v0.32: GameGuideModal + PokemonInspectorModal ---
  await page.keyboard.press('h')
  await page.waitForSelector('[role="dialog"][aria-label*="Rehberi"]')
  await page.waitForTimeout(200)
  await page.getByRole('button', { name: 'Tür & Hasar Matrisi' }).click()
  await page.waitForTimeout(200)
  const guideTypesText = await page.locator('[role="dialog"][aria-label*="Rehberi"]').innerText()
  assert(guideTypesText.includes('Ejderha') && guideTypesText.includes('Fiziksel ve Özel Saldırılar'), 'Rehber Türkçe tür/saldırı metinlerini içermeli')
  await page.screenshot({ path: resolve(assetsRoot, 'v0.32', `guide-types-${theme}.png`) })
  await page.getByRole('button', { name: 'Kısayollar & İpuçları' }).click()
  await page.waitForTimeout(200)
  const controlsText = await page.locator('[role="dialog"][aria-label*="Rehberi"]').innerText()
  assert(!controlsText.includes('Tactical Relic'), 'Kapalı Relic bölümü kaldırılmış olmalı')
  await page.screenshot({ path: resolve(assetsRoot, 'v0.32', `guide-controls-${theme}.png`) })
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)

  // Inspector Turkish types
  await page.locator('.field-member').first().click()
  await page.waitForSelector('.pokemon-inspector')
  await page.waitForTimeout(200)
  const inspectorText = await page.locator('.pokemon-inspector').innerText()
  assert(inspectorText.includes('Ateş'), 'İnceleme ekranı Türkçe tür adını göstermeli')
  await page.screenshot({ path: resolve(assetsRoot, 'v0.32', `inspector-${theme}.png`) })
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)

  // --- v0.33: Market x5/x10, Bag multi-candy, PC direct add/deposit, Team Presets, Settings JSON ---
  await page.locator('button[aria-label="Çanta"]').click()
  await page.waitForSelector('[data-inventory-tab="shop"]')
  await page.waitForTimeout(200)
  // Bag multi-candy
  const multiCandy = page.locator('[data-candy-multi="0"]')
  assert.equal(await multiCandy.count(), 1, 'Stok >= 2 iken toplu şeker butonu görünmeli')
  await multiCandy.scrollIntoViewIfNeeded()
  await page.waitForTimeout(150)
  await page.screenshot({ path: resolve(assetsRoot, 'v0.33', `bag-multicandy-${theme}.png`) })

  // Shop x5 buy
  await page.locator('[data-inventory-tab="shop"]').click()
  await page.waitForTimeout(200)
  await page.locator('[data-buy-item="pokeball"][data-buy-count="5"]').click()
  await page.waitForTimeout(200)
  await page.screenshot({ path: resolve(assetsRoot, 'v0.33', `shop-bulk-${theme}.png`) })
  await page.keyboard.press('Escape')
  await page.waitForTimeout(250)
  const afterBuy = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').inventory, SAVE_KEY)
  assert.equal(afterBuy.pokeball, 15, `×5 Poké Ball alımı sonrası 15 olmalı (mevcut ${afterBuy.pokeball})`)

  // PC direct add & deposit
  await page.locator('button[aria-label="Menü"]').click()
  await page.locator('button[aria-label="PC Kutusu"]').click()
  await page.waitForSelector('[data-pc-box]')
  await page.locator('[data-pc-uid="qa-pika"]').click()
  await page.waitForTimeout(150)
  const addBtn = page.locator('[data-pc-to-party="qa-pika"]')
  assert.equal(await addBtn.count(), 1, 'Takım < 4 iken doğrudan Takıma Ekle butonu görünmeli')
  await page.screenshot({ path: resolve(assetsRoot, 'v0.33', `pc-direct-${theme}.png`) })
  await addBtn.click()
  await page.waitForTimeout(200)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)
  const partyLenAfterAdd = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').party.length, SAVE_KEY)
  assert.equal(partyLenAfterAdd, 4, 'Takıma Ekle sonrası takım 4 olmalı')

  // Team presets save -> apply -> F5 persistence
  await page.locator('button[aria-label="Takımı yönet"]').click()
  await page.waitForSelector('[data-team-presets]')
  await page.locator('[data-preset-input]').fill('Salon Ekibi')
  await page.locator('[data-preset-save]').click()
  await page.waitForTimeout(200)
  await page.screenshot({ path: resolve(assetsRoot, 'v0.33', `team-presets-${theme}.png`) })
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)
  const presetsSaved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').teamPresets ?? [], SAVE_KEY)
  assert.equal(presetsSaved.length, 1, 'Takım reçetesi kayda yazılmalı')

  // Settings JSON backup buttons
  await page.locator('button[aria-label="Menü"]').click()
  await page.getByRole('button', { name: 'Ayarlar' }).click()
  await page.waitForSelector('[data-download-save]')
  await page.locator('[data-download-save]').scrollIntoViewIfNeeded()
  await page.waitForTimeout(150)
  assert.equal(await page.locator('[data-upload-save]').count(), 1, 'Dosyadan yükle inputu olmalı')
  await page.screenshot({ path: resolve(assetsRoot, 'v0.33', `settings-backup-${theme}.png`) })
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)

  // --- v0.30: Battle HUD (clean stage, stat chips, Fiz/Özl/Drm, quick ball [C], matchup chips) ---
  await page.locator('.wild-search').click()
  await page.waitForSelector('.battle-stage', { timeout: 15000 })
  await page.waitForTimeout(600)
  const battleChecks = await page.evaluate(() => ({
    hasQuickBall: Boolean(document.querySelector('[data-quick-ball]')),
    catChipCount: document.querySelectorAll('.move-cat-chip').length,
    hasStageClock: Boolean(document.querySelector('.stage-info .daylight-clock')),
    hasDupOrder: Boolean(document.querySelector('.stage-info .stage-order')),
    hasDupWeather: Boolean(document.querySelector('.stage-info .stage-condition')),
    overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  }))
  report.checks[`${theme}_battle`] = battleChecks
  assert.equal(battleChecks.hasQuickBall, true, `${theme}: vahşi savaşta hızlı top butonu görünmeli`)
  assert(battleChecks.catChipCount >= 1, `${theme}: hamle kartlarında Fiz/Özl/Drm rozeti olmalı`)
  assert.equal(battleChecks.hasStageClock, false, `${theme}: sahnede gereksiz saat olmamalı`)
  assert.equal(battleChecks.hasDupOrder, false, `${theme}: taktik modda çift sıra etiketi olmamalı`)
  assert.equal(battleChecks.hasDupWeather, false, `${theme}: taktik modda çift hava etiketi olmamalı`)
  assert.equal(battleChecks.overflowX, 0, `${theme}: savaşta yatay taşma olmamalı`)
  await page.screenshot({ path: resolve(assetsRoot, 'v0.30', `battle-hud-${theme}.png`) })

  // Switch panel matchup chips
  await page.keyboard.press('s')
  await page.waitForSelector('[data-team-roster="true"]')
  await page.waitForTimeout(200)
  const rosterText = await page.locator('[data-team-roster="true"]').innerText()
  assert(rosterText.includes('Lv.') && !rosterText.includes('Sv.'), 'Değişim paneli Lv. kullanmalı')
  await page.screenshot({ path: resolve(assetsRoot, 'v0.30', `battle-switch-${theme}.png`) })
  await page.keyboard.press('Escape')

  if (theme === 'pastel') {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(350)
    const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    assert.equal(mobileOverflow, 0, 'Mobil savaşta yatay taşma olmamalı')
    await page.screenshot({ path: resolve(assetsRoot, 'v0.30', 'battle-hud-mobile.png') })
  }

  await ctx.close()
}

try {
  await runThemePass('pastel')
  await runThemePass('cyber')
} finally {
  await browser.close()
}

writeFileSync(resolve(out, 'report.json'), JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))
if (errors.length) process.exit(1)
