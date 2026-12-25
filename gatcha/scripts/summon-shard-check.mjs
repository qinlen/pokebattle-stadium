import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_URL ?? 'http://localhost:4173/'
const out = resolve(process.env.ARENA_OUT ?? 'artifacts/summon-shards')
mkdirSync(out, { recursive: true })
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const SAVE_KEY = 'pokebattle_rpg_save_v3'
const browser = await chromium.launch({ executablePath: chrome, headless: true })
const errors = []
const report = { errors }

async function openSummon(page) {
  const trigger = page.locator('[data-summon-trigger]')
  if (!(await trigger.isVisible().catch(() => false))) {
    const menuBtn = page.locator('button[aria-label="Menü"], button[aria-label*="Menü"], .menu-toggle').first()
    if (await menuBtn.count()) {
      await menuBtn.click()
      await page.waitForTimeout(250)
    }
  }
  await trigger.click()
  await page.waitForSelector('[role="dialog"][aria-label="Çağırma"]', { timeout: 10000 })
  await page.waitForTimeout(350)
}

try {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' })
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  page.on('pageerror', (err) => errors.push(err.message))
  await page.addInitScript(() => localStorage.setItem('pokebattle.theme', 'pastel'))

  await page.goto(base, { waitUntil: 'networkidle' })
  await page.locator('.starter-content details summary').first().click()
  await page.locator('input[placeholder="Eğitmen Adı"]').fill('QA Parça')
  await page.locator('[data-avatar="pikachu"]').click()
  await page.getByRole('button', { name: /ile Maceraya Başla/ }).click()
  await page.waitForSelector('.map-window', { timeout: 15000 })

  await page.waitForFunction((key) => {
    try {
      const save = JSON.parse(localStorage.getItem(key) ?? '{}')
      return Boolean(save.inventory)
    } catch {
      return false
    }
  }, SAVE_KEY)

  await page.addInitScript((key) => {
    if (sessionStorage.getItem('qa-shard-seeded')) return
    const save = JSON.parse(localStorage.getItem(key) ?? '{}')
    save.inventory = { ...save.inventory, summonShard: 23, summonOrb: 0 }
    localStorage.setItem(key, JSON.stringify(save))
    sessionStorage.setItem('qa-shard-seeded', '1')
  }, SAVE_KEY)

  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('.map-window', { timeout: 15000 })
  await page.waitForTimeout(450)

  // 1. Bölge panelindeki yeni zengin drop oranlarını doğrula & görüntüle
  await page.locator('button[aria-label="Bölge bilgileri"]').first().click()
  await page.waitForTimeout(250)
  await page.locator('details summary:has-text("Görülme oranları")').first().click()
  await page.waitForTimeout(200)
  const dropRatesEl = page.locator('[data-drop-rates]')
  await dropRatesEl.scrollIntoViewIfNeeded()
  const dropRatesText = (await dropRatesEl.innerText()).replace(/\s+/g, ' ').trim()
  assert(dropRatesText.includes('toplam %47'), dropRatesText)
  assert(dropRatesText.includes('toplam %100'), dropRatesText)
  assert(dropRatesText.includes('Altın Kesesi (+75 G)'), dropRatesText)
  assert(dropRatesText.includes('Büyük Altın Kesesi (+250 G)'), dropRatesText)
  assert(dropRatesText.includes('Altın Hazinesi (+750 G)'), dropRatesText)
  assert(dropRatesText.includes('Çağırma Parçası'), dropRatesText)
  assert(dropRatesText.includes('Özel Çağırma Küresi'), dropRatesText)
  report.dropRatesText = dropRatesText
  await page.screenshot({ path: resolve(out, 'drop-rates-v24.png') })
  const closeDrawer = page.locator('[data-back], button[aria-label="Paneli kapat"], button[aria-label="Kapat"]').first()
  if (await closeDrawer.count()) await closeDrawer.click()
  else await page.keyboard.press('Escape')
  await page.waitForTimeout(250)

  // 2. Çanta içinde Çağırma Parçası + Küre ve doğrudan birleştirme butonunu doğrula
  await page.keyboard.press('b')
  await page.waitForSelector('[role="dialog"][aria-label="Çanta ve PokéMart"]', { timeout: 10000 })
  await page.waitForTimeout(300)
  const bagShard = page.locator('[data-bag-item="summonShard"]')
  await bagShard.scrollIntoViewIfNeeded()
  assert(await page.locator('[data-bag-craft-orb]').isVisible(), 'Çantada birleştir butonu görünmeli')
  await page.screenshot({ path: resolve(out, 'bag-shards-v24.png') })
  await page.keyboard.press('Escape')
  await page.waitForTimeout(250)

  // 3. Çağırma Sunağı -> Özel Küre sekmesi
  await openSummon(page)
  await page.locator('[data-banner="orb"]').click()
  await page.waitForTimeout(350)
  assert.equal(await page.locator('[data-wallet-shard]').getAttribute('data-wallet-shard'), '23')
  assert.equal(await page.locator('[data-wallet-orb]').getAttribute('data-wallet-orb'), '0')
  assert(await page.locator('[data-craft-orb]').isEnabled(), '1 Küre Birleştir butonu aktif olmalı')
  assert(await page.locator('[data-craft-orb-all]').isVisible(), 'Tümünü Birleştir (2 Küre) görünmeli')
  await page.screenshot({ path: resolve(out, 'summon-orb-before-craft.png') })

  // 1 küre birleştir (23 -> 13 parça, 0 -> 1 küre)
  await page.locator('[data-craft-orb]').click()
  await page.waitForTimeout(400)
  assert.equal(await page.locator('[data-wallet-shard]').getAttribute('data-wallet-shard'), '13')
  assert.equal(await page.locator('[data-wallet-orb]').getAttribute('data-wallet-orb'), '1')
  assert(await page.locator('[data-summon-pull]').isEnabled(), 'Özel küre ile çağırma aktif olmalı')
  await page.screenshot({ path: resolve(out, 'summon-orb-ready.png') })

  // Gerçek özel küre çağırması yap
  await page.locator('[data-summon-pull]').click()
  await page.waitForTimeout(700)
  await page.waitForSelector('[data-summon-result]', { timeout: 10000 })
  await page.waitForTimeout(350)
  assert.equal(await page.locator('[data-wallet-orb]').getAttribute('data-wallet-orb'), '0')
  const savedAfter = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}'), SAVE_KEY)
  report.afterPull = {
    summonShard: savedAfter.inventory.summonShard,
    summonOrb: savedAfter.inventory.summonOrb,
    partySize: savedAfter.party.length,
    pcSize: savedAfter.pcBox.length,
  }
  await page.screenshot({ path: resolve(out, 'summon-orb-pulled.png') })

  await context.close()
} finally {
  await browser.close()
}

writeFileSync(resolve(out, 'report.json'), JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))
if (errors.length) process.exit(1)
