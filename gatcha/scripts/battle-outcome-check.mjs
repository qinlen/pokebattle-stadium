import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_URL ?? 'http://localhost:4173/'
const out = resolve(process.env.ARENA_OUT ?? 'artifacts/battle-summary')
mkdirSync(out, { recursive: true })
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const SAVE_KEY = 'pokebattle_rpg_save_v3'
const browser = await chromium.launch({ executablePath: chrome, headless: true })
const errors = []
const report = { errors, themes: {} }

async function seedFourMonParty(page) {
  await page.waitForFunction((key) => {
    try {
      const save = JSON.parse(localStorage.getItem(key) ?? '{}')
      return Array.isArray(save.party) && save.party.length >= 1
    } catch {
      return false
    }
  }, SAVE_KEY, { timeout: 10000 })
  await page.addInitScript((key) => {
    if (sessionStorage.getItem('qa-outcome-seeded')) return
    const save = JSON.parse(localStorage.getItem(key) ?? '{}')
    const base = save.party?.[0]
    if (!base) return
    const statAt = (b, lvl, hp) => {
      const core = Math.floor(((2 * b + 31 + 21) * lvl) / 100)
      return hp ? core + lvl + 10 : core + 5
    }
    const cloneMon = (uid, speciesId, name, dexNumber, types, level, xpRatio, shiny = false) => {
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
        atk: statAt(85, level, false),
        def: statAt(70, level, false),
        spa: statAt(80, level, false),
        spd: statAt(70, level, false),
        spe: statAt(80, level, false),
      }
      mon.nextLevelXp = Math.round(40 + 8 * level + 0.25 * level * level)
      mon.xp = Math.max(0, Math.round(mon.nextLevelXp * xpRatio))
      return mon
    }
    save.party = [
      cloneMon('qa-ceruledge', 'ceruledge', 'Ceruledge', 937, ['Fire', 'Ghost'], 36, 0.45, false),
      cloneMon('qa-gyarados', 'gyarados', 'Gyarados', 130, ['Water', 'Flying'], 19, 0.99, false),
      cloneMon('qa-copperajah', 'copperajah', 'Copperajah', 879, ['Steel'], 24, 0.35, false),
      cloneMon('qa-wailmer', 'wailmer', 'Wailmer', 320, ['Water'], 22, 0.99, true),
    ]
    save.badges = ['meadow-badge']
    save.inventory = {
      ...save.inventory,
      gold: 500,
      potion: 4,
      xpCandyS: 1,
      xpCandyM: 0,
      xpCandyL: 0,
    }
    localStorage.setItem(key, JSON.stringify(save))
    sessionStorage.setItem('qa-outcome-seeded', '1')
  }, SAVE_KEY)
}

async function runBattleVictoryCheck(theme) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' })
  const page = await context.newPage()
  page.setDefaultTimeout(20000)
  page.on('pageerror', (err) => errors.push(`${theme}: ${err.message}`))

  // Tema ayarla (doğal karşılaşma üretmek için Math.random savaş başlayana kadar normal kalsın).
  await page.addInitScript((t) => {
    localStorage.setItem('pokebattle.theme', t)
  }, theme)

  await page.goto(base, { waitUntil: 'networkidle' })
  await page.locator('.starter-content details summary').first().click()
  await page.locator('input[placeholder="Eğitmen Adı"]').fill(`QA ${theme}`)
  await page.locator('[data-avatar="pikachu"]').click()
  await page.getByRole('button', { name: /ile Maceraya Başla/ }).click()
  await page.waitForSelector('.map-window', { timeout: 15000 })

  await seedFourMonParty(page)
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('.map-window', { timeout: 15000 })
  await page.waitForTimeout(500)
  const seededCount = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').party?.length ?? 0, SAVE_KEY)
  console.log(`[${theme}] seededCount:`, seededCount)
  assert.equal(seededCount, 4, 'Reload sonrası takımda 4 Pokémon olmalı')

  // Bölge panelindeki yeni ganimet oranlarını doğrula (ilk temada)
  if (theme === 'pastel') {
    const regionBtn = page.locator('button[aria-label="Bölge bilgileri"]').first()
    await regionBtn.waitFor({ state: 'visible', timeout: 10000 })
    await regionBtn.click()
    await page.waitForTimeout(300)
    const dropSummary = page.locator('details summary:has-text("Görülme oranları")').first()
    await dropSummary.waitFor({ state: 'visible', timeout: 10000 })
    await dropSummary.click()
    await page.waitForTimeout(250)
    const dropRatesEl = page.locator('[data-drop-rates]')
    await dropRatesEl.scrollIntoViewIfNeeded()
    await page.waitForTimeout(150)
    const dropRatesText = (await dropRatesEl.innerText()).replace(/\s+/g, ' ').trim()
    report.themes[theme] = { ...report.themes[theme], dropRatesText }
    assert(dropRatesText.includes('Küçük XP Şekeri %8'), dropRatesText)
    assert(dropRatesText.includes('Eğitmen savaşı'), dropRatesText)
    assert(dropRatesText.includes('Salon lideri'), dropRatesText)
    await page.screenshot({ path: resolve(out, `${theme}-drop-rates.png`) })
    const closeBtn = page.locator('[data-back], button[aria-label="Paneli kapat"], button[aria-label="Kapat"]').first()
    if (await closeBtn.count()) await closeBtn.click()
    else await page.keyboard.press('Escape')
    await page.waitForTimeout(300)
  }

  // Vahşi savaş başlat
  const searchBtn = page.locator('.wild-search').first()
  await searchBtn.waitFor({ state: 'visible', timeout: 10000 })
  if (await searchBtn.isDisabled()) {
    await page.screenshot({ path: resolve(out, `${theme}-before-battle-debug.png`) })
    throw new Error(`${theme}: .wild-search hâlâ devre dışı`)
  }
  await searchBtn.click()
  await page.waitForSelector('.battle-stage', { timeout: 15000 })
  // Düşüş zarının deterministik olarak Küçük XP Şekeri (0.025 <= 0.03 < 0.105) vermesi için savaş içinde sabitle.
  await page.evaluate(() => { Math.random = () => 0.03 })

  let victory = false
  for (let i = 0; i < 40; i++) {
    // Seviye atlama veya evrim diyalogu açılırsa kapat
    const lvlDialog = page.locator('[role="dialog"][aria-label="Seviye atlama özeti"]')
    if (await lvlDialog.count()) {
      const btn = lvlDialog.getByRole('button', { name: /Devam Et/ }).first()
      if (await btn.count()) await btn.click()
      await page.waitForTimeout(400)
    }
    const evoDialog = page.locator('[role="dialog"][aria-label="Pokémon Evolution Ceremony"]')
    if (await evoDialog.count()) {
      const btn = evoDialog.getByRole('button', { name: /Devam Et/ }).first()
      if (await btn.count()) await btn.click()
      await page.waitForTimeout(400)
    }
    if (await page.locator('[data-battle-outcome="victory"]').count()) {
      victory = true
      break
    }
    const bestIdx = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('.move-action')]
      let best = -1
      let bestPower = -1
      cards.forEach((card, idx) => {
        if (card.disabled) return
        const text = card.textContent ?? ''
        if (text.includes('Etkisiz')) return
        const m = text.match(/Güç\s*(\d+)/)
        const p = m ? Number(m[1]) : 0
        if (p > bestPower) { bestPower = p; best = idx }
      })
      return best
    })
    if (bestIdx >= 0) {
      await page.locator('.move-action').nth(bestIdx).click()
      await page.waitForTimeout(1600)
    } else {
      await page.waitForTimeout(500)
    }
  }
  if (!victory) {
    await page.screenshot({ path: resolve(out, `${theme}-battle-debug.png`) })
  }

  // Kalan diyalog varsa kapat
  for (let k = 0; k < 3; k++) {
    const dlg = page.locator('[role="dialog"][aria-label="Seviye atlama özeti"], [role="dialog"][aria-label="Pokémon Evolution Ceremony"]').first()
    if (await dlg.count()) {
      const btn = dlg.getByRole('button', { name: /Devam Et/ }).first()
      if (await btn.count()) await btn.click()
      await page.waitForTimeout(400)
    }
  }

  assert.equal(victory, true, `${theme}: zafer ekranı açılmadı`)
  await page.waitForTimeout(450)

  const metrics = await page.evaluate(() => {
    const stageCard = document.querySelector('[data-stage-outcome-card]')
    const stageOutcome = stageCard?.querySelector('[data-battle-outcome]')
    const deckOutcome = document.querySelector('.move-deck [data-battle-outcome]')
    const deckBar = document.querySelector('[data-outcome-desktop-bar]')
    const stage = document.querySelector('.battle-stage')
    const terrain = document.querySelector('[data-arena-terrain]')
    const playerImg = document.querySelector('.home-side img[data-sprite-state]') ?? document.querySelector('.home-side')
    const cardRect = stageCard?.getBoundingClientRect()
    const stageRect = stage?.getBoundingClientRect()
    const playerRect = playerImg?.getBoundingClientRect()
    const rewards = [...(stageCard ?? document).querySelectorAll('[data-outcome-rewards] .outcome-reward-chip')]
      .map(el => el.textContent?.replace(/\s+/g, ' ').trim() ?? '')
    const party = [...(stageCard ?? document).querySelectorAll('[data-outcome-party] .outcome-party-card')]
      .map(el => ({
        text: el.textContent?.replace(/\s+/g, ' ').trim() ?? '',
        leveled: el.getAttribute('data-leveled') === 'true',
      }))
    const visible = (el) => {
      if (!el) return false
      const cs = getComputedStyle(el)
      return cs.display !== 'none' && cs.visibility !== 'hidden' && el.getBoundingClientRect().width > 0
    }
    return {
      outcomeAttr: stageOutcome?.getAttribute('data-battle-outcome'),
      stageCardVisible: visible(stageCard),
      deckOutcomeVisible: visible(deckOutcome),
      deckBarVisible: visible(deckBar),
      cardHeight: cardRect ? Math.round(cardRect.height) : 0,
      stageHeight: stageRect ? Math.round(stageRect.height) : 0,
      cardInsideStage: Boolean(cardRect && stageRect && cardRect.top >= stageRect.top - 1 && cardRect.bottom <= stageRect.bottom + 1 && cardRect.right <= stageRect.right + 1),
      playerClearOfCard: Boolean(cardRect && playerRect && playerRect.right <= cardRect.left + 8),
      playerRight: playerRect ? Math.round(playerRect.right) : 0,
      cardLeft: cardRect ? Math.round(cardRect.left) : 0,
      terrainVisibleOnEnd: Boolean(terrain),
      rewards,
      party,
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }
  })

  console.log(`[${theme}] metrics:`, JSON.stringify(metrics))
  assert.equal(metrics.terrainVisibleOnEnd, false, 'Savaş bitince arenaTerrain gizli olmalı')
  assert.equal(metrics.stageCardVisible, true, 'Masaüstünde arena içi zafer kartı görünmeli')
  assert.equal(metrics.deckOutcomeVisible, false, 'Masaüstünde alt bardaki tam özet gizli olmalı')
  assert.equal(metrics.deckBarVisible, true, 'Masaüstünde sade alt aksiyon çubuğu görünmeli')
  assert.equal(metrics.cardInsideStage, true, 'Zafer kartı arena sınırları içinde olmalı')
  assert.equal(metrics.playerClearOfCard, true, `Zafer kartı oyuncu spriteını kapatmamalı (playerRight=${metrics.playerRight}, cardLeft=${metrics.cardLeft})`)
  assert(metrics.party.length >= 2, 'En az 2 takım kartı görünmeli')
  assert(metrics.rewards.some(r => r.includes('Küçük XP Şekeri')), `Drop görünmeli: ${JSON.stringify(metrics.rewards)}`)
  assert(metrics.stageHeight >= 350, `Arena yüksekliği sağlıklı olmalı: ${metrics.stageHeight}px`)

  await page.screenshot({ path: resolve(out, `${theme}-victory-1366.png`) })

  if (theme === 'pastel') {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(450)
    const narrow = await page.evaluate(() => {
      const visible = (el) => {
        if (!el) return false
        const cs = getComputedStyle(el)
        return cs.display !== 'none' && cs.visibility !== 'hidden' && el.getBoundingClientRect().width > 0
      }
      return {
        narrowOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        stageCardVisible: visible(document.querySelector('[data-stage-outcome-card]')),
        deckOutcomeVisible: visible(document.querySelector('.move-deck [data-battle-outcome]')),
      }
    })
    assert.equal(narrow.stageCardVisible, false, 'Dar ekranda arena içi kart gizli olmalı')
    assert.equal(narrow.deckOutcomeVisible, true, 'Dar ekranda alt bardaki tam özet görünmeli')
    assert.equal(narrow.narrowOverflowX, 0, 'Dar ekranda yatay taşma olmamalı')
    Object.assign(metrics, narrow)
    await page.screenshot({ path: resolve(out, `${theme}-victory-390.png`) })
  }

  report.themes[theme] = { ...report.themes[theme], ...metrics }
  await context.close()
}

try {
  await runBattleVictoryCheck('pastel')
  await runBattleVictoryCheck('cyber')
} finally {
  await browser.close()
}

writeFileSync(resolve(out, 'report.json'), JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))
if (errors.length) process.exit(1)
