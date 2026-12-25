import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_URL ?? 'http://127.0.0.1:4173/'
const assetsDir = resolve('docs/devlog-assets/v0.38')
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
    return docOverflow
  })
  assert.equal(overflowX, 0, `${name}: yatay taşma olmamalı (overflowX=${overflowX})`)
}

async function seedAndOpen({ theme, label }) {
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

  await page.evaluate(({ key }) => {
    const save = JSON.parse(localStorage.getItem(key) ?? '{}')
    const starterId = save.party[0]?.speciesId ?? 'charmander'
    save.badges = ['meadow-badge', 'tidal-badge', 'tectonic-badge', 'inferno-badge']
    save.inventory = { ...save.inventory, gold: 4500, summonShard: 15, summonOrb: 1 }
    save.pokedex = {
      ...save.pokedex,
      [starterId]: 'caught',
      pikachu: 'caught',
      bulbasaur: 'caught',
      squirtle: 'seen',
    }
    save.research = {
      [starterId]: { caught: true, movesSeen: 3, defeatedOrEvolved: true },
      pikachu: { caught: true, movesSeen: 2, defeatedOrEvolved: false },
      bulbasaur: { caught: true, movesSeen: 0, defeatedOrEvolved: false },
    }
    save.tower = { bestFloor: 5, currentFloor: 2, points: 180, relics: ['swift-start'], shinyCharm: false }
    sessionStorage.setItem('qa-v38-seed', JSON.stringify(save))
  }, { key: SAVE_KEY })

  await page.addInitScript((key) => {
    const seeded = sessionStorage.getItem('qa-v38-seed')
    if (seeded) {
      localStorage.setItem(key, seeded)
      sessionStorage.removeItem('qa-v38-seed')
    }
  }, SAVE_KEY)

  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('.map-window', { timeout: 15000 })
  await page.waitForTimeout(350)
  return { ctx, page }
}

const shots = []
try {
  // 1) Pastel tema: Pokédex Araştırma (Altın 3/3 + 2/3), SummonModal (WebP), Modal Escape & Movement Lock
  {
    const { ctx, page } = await seedAndOpen({ theme: 'pastel', label: 'pastel' })

    // Pokédex Araştırma doğrulama (Altın Dex)
    await page.keyboard.press('p')
    await page.locator('.dex-shell').waitFor({ state: 'visible' })
    await page.waitForTimeout(300)
    const dexHeadText = await page.locator('.dex-head').textContent()
    assert.match(dexHeadText ?? '', /Altın Dex/, `Altın Dex özeti görünmeli: ${dexHeadText}`)
    const masteredCard = page.locator('.dex-research-pill.is-mastered').first()
    assert.ok(await masteredCard.isVisible(), '3/3 Altın Araştırma rozeti kartta görünmeli')
    await page.locator('[data-dex-research]').waitFor({ state: 'visible' })
    await page.locator('.dex-card').filter({ has: page.locator('.dex-research-pill.is-mastered') }).first().click()
    await page.waitForTimeout(200)
    const resText = await page.locator('[data-dex-research]').textContent()
    assert.match(resText ?? '', /Altın Araştırma Tamamlandı/, `Detayda Altın Araştırma görünmeli: ${resText}`)
    await page.locator('[data-dex-research]').scrollIntoViewIfNeeded()
    await page.waitForTimeout(200)
    await assertNoOverflow(page, 'pokedex-research-pastel')
    await page.screenshot({ path: resolve(assetsDir, 'pokedex-research-pastel.png') })
    shots.push('pokedex-research-pastel.png')

    // Escape ile Pokédex kapatma
    await page.keyboard.press('Escape')
    await page.locator('.dex-shell').waitFor({ state: 'hidden' })

    // TrainerCardModal Escape ve arka plan hareket kilidi doğrulama
    const posBefore = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').playerPos, SAVE_KEY)
    await page.locator('[data-hud-trainer-level]').click()
    await page.locator('[data-trainer-card-modal]').waitFor({ state: 'visible' })
    await page.keyboard.down('ArrowRight')
    await page.waitForTimeout(450)
    await page.keyboard.up('ArrowRight')
    await page.keyboard.down('ArrowDown')
    await page.waitForTimeout(450)
    await page.keyboard.up('ArrowDown')
    await page.waitForTimeout(250)
    const posDuring = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').playerPos, SAVE_KEY)
    assert.deepEqual(posDuring, posBefore, 'TrainerCardModal açıkken haritada hareket kilitli olmalı')
    await page.keyboard.press('Escape')
    await page.locator('[data-trainer-card-modal]').waitFor({ state: 'hidden' })

    // ApexTowerModal Escape doğrulama
    await page.locator('button').filter({ hasText: /^Menü/ }).first().click()
    await page.locator('[data-tower-trigger]').click()
    await page.locator('[data-apex-tower-modal]').waitFor({ state: 'visible' })
    await page.waitForTimeout(200)
    await page.keyboard.press('Escape')
    await page.locator('[data-apex-tower-modal]').waitFor({ state: 'hidden' })

    // SummonModal WebP görsel doğrulama (Pastel)
    await page.locator('button').filter({ hasText: /^Menü/ }).first().click()
    await page.locator('[data-summon-trigger]').click()
    await page.locator('.shrine-stage, [data-summon-modal], .summon-modal, [role="dialog"]').first().waitFor({ state: 'visible' })
    await page.waitForTimeout(500)
    const imgCheck = await page.evaluate(() => {
      const imgs = [...document.querySelectorAll('img')].filter(img => img.src.includes('summon-shrine'))
      return imgs.map(img => ({ src: img.src.slice(-45), complete: img.complete, naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight }))
    })
    assert.ok(imgCheck.length > 0, 'summon-shrine.webp görseli DOM içinde olmalı')
    assert.ok(imgCheck.every(i => i.complete && i.naturalWidth >= 1000), `summon-shrine.webp tam yüklenmeli: ${JSON.stringify(imgCheck)}`)
    await assertNoOverflow(page, 'summon-webp-pastel')
    await page.screenshot({ path: resolve(assetsDir, 'summon-webp-pastel.png') })
    shots.push('summon-webp-pastel.png')

    await ctx.close()
  }

  // 2) Cyber tema: Pokédex Araştırma (2/3 kısmi + 3/3 Altın)
  {
    const { ctx, page } = await seedAndOpen({ theme: 'cyber', label: 'cyber' })

    await page.keyboard.press('p')
    await page.locator('.dex-shell').waitFor({ state: 'visible' })
    await page.waitForTimeout(300)
    await page.locator('.dex-card').filter({ hasText: 'Pikachu' }).first().click()
    await page.waitForTimeout(200)
    const pikachuRes = await page.locator('[data-dex-research]').textContent()
    assert.match(pikachuRes ?? '', /2\/3/, `Pikachu araştırması 2/3 görünmeli: ${pikachuRes}`)
    await page.locator('[data-dex-research]').scrollIntoViewIfNeeded()
    await page.waitForTimeout(200)
    await assertNoOverflow(page, 'pokedex-research-cyber')
    await page.screenshot({ path: resolve(assetsDir, 'pokedex-research-cyber.png') })
    shots.push('pokedex-research-cyber.png')

    await ctx.close()
  }

  assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join(' | ')}`)
  assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join(' | ')}`)
  console.log(JSON.stringify({ ok: true, shots, consoleErrors, pageErrors }, null, 2))
} finally {
  await browser.close()
}
