import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_DEV_URL ?? 'http://localhost:5173/'
const out = resolve(process.env.ARENA_OUT ?? 'artifacts/xp-candy')
mkdirSync(out, { recursive: true })
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const SAVE_KEY = 'pokebattle_rpg_save_v3'
const browser = await chromium.launch({ executablePath: chrome, headless: true })
const errors = []
const result = { errors, themes: {} }

const readSave = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}'), SAVE_KEY)
const readInv = async (page) => (await readSave(page)).inventory
const readParty = async (page) => (await readSave(page)).party ?? []

async function startGame(page, name) {
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.locator('.starter-content details summary').first().click()
  await page.locator('input[placeholder="Eğitmen Adı"]').fill(name)
  await page.locator('[data-avatar="pikachu"]').click()
  await page.getByRole('button', { name: /ile Maceraya Başla/ }).click()
  await page.waitForSelector('.map-window', { timeout: 15000 })
  await page.waitForTimeout(900)
}

async function openBag(page) {
  await page.keyboard.press('b')
  await page.waitForSelector('[role="dialog"][aria-label="Çanta ve PokéMart"]', { timeout: 10000 })
  await page.waitForTimeout(350)
}

for (const theme of ['pastel', 'cyber']) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' })
  const page = await context.newPage()
  page.setDefaultTimeout(12000)
  page.on('pageerror', (error) => errors.push(`${theme}: ${error.message}`))
  await page.addInitScript((t) => localStorage.setItem('pokebattle.theme', t), theme)
  const themeResult = {}
  result.themes[theme] = themeResult

  await startGame(page, `QA Şeker ${theme}`)
  const before = await readInv(page)
  assert.equal(before.gold, 400)
  assert.equal(before.xpCandyS, 0)

  await openBag(page)
  const slots = await page.locator('[data-xp-candy]').evaluateAll((els) => els.map((el) => ({
    key: el.getAttribute('data-xp-candy'),
    text: el.textContent?.replace(/\s+/g, ' ').trim() ?? '',
  })))
  assert.equal(slots.length, 3)
  assert.deepEqual(slots.map((s) => s.key), ['xpCandyS', 'xpCandyM', 'xpCandyL'])
  assert(slots[0].text.includes('Küçük XP Şekeri') && slots[0].text.includes('+300 XP'))
  assert(slots[1].text.includes('Orta XP Şekeri') && slots[1].text.includes('+1.200 XP'))
  assert(slots[2].text.includes('Seviye Şekeri') && slots[2].text.includes('+1 seviye'))
  themeResult.slots = slots

  await page.getByRole('button', { name: 'Market', exact: true }).click()
  await page.waitForTimeout(300)
  const shopText = await page.locator('.inventory-window .battle-scroll').innerText()
  assert(shopText.includes('Küçük XP Şekeri') && shopText.includes('Al · 250 altın'))
  assert(shopText.includes('Orta XP Şekeri') && shopText.includes('Al · 800 altın'))
  assert(shopText.includes('Seviye Şekeri') && shopText.includes('Al · 2200 altın'))
  await page.screenshot({ path: resolve(out, `${theme}-shop.png`) })

  await page.getByRole('button', { name: /Al · 250 altın/ }).click()
  await page.waitForTimeout(500)
  const afterBuy = await readInv(page)
  assert.equal(afterBuy.gold, 150)
  assert.equal(afterBuy.xpCandyS, 1)
  themeResult.afterBuy = { gold: afterBuy.gold, xpCandyS: afterBuy.xpCandyS }

  await page.locator('[data-inventory-tab="bag"]').click()
  await page.waitForTimeout(300)
  const targetText = (await page.locator('[data-candy-target="0"]').innerText()).replace(/\s+/g, ' ')
  assert(targetText.includes('+300 XP') && targetText.includes('Lv.5 → Lv.8'), targetText)
  await page.screenshot({ path: resolve(out, `${theme}-bag.png`) })

  const partyBefore = await readParty(page)
  await page.locator('[data-candy-target="0"]').click()
  await page.waitForTimeout(700)
  const partyAfter = await readParty(page)
  const invAfter = await readInv(page)
  assert.equal(partyBefore[0].level, 5)
  assert.equal(partyAfter[0].level, 8)
  assert.equal(invAfter.xpCandyS, 0)
  await page.screenshot({ path: resolve(out, `${theme}-used.png`) })
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)
  const banner = (await page.locator('.field-status').innerText()).replace(/\s+/g, ' ').trim()
  assert(banner.includes('+300 XP') && banner.includes('Lv.8'), banner)
  themeResult.afterUse = { level: partyAfter[0].level, xp: partyAfter[0].xp, xpCandyS: invAfter.xpCandyS, banner }
  await page.screenshot({ path: resolve(out, `${theme}-banner.png`) })

  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('.map-window', { timeout: 15000 })
  await page.waitForTimeout(700)
  const reloadedParty = await readParty(page)
  const reloadedInv = await readInv(page)
  assert.equal(reloadedParty[0].level, 8)
  assert.equal(reloadedInv.xpCandyS, 0)

  await page.addInitScript((key) => {
    if (sessionStorage.getItem('qa-candy-seeded')) return
    const save = JSON.parse(localStorage.getItem(key) ?? '{}')
    if (!save.inventory) return
    save.inventory = { ...save.inventory, xpCandyS: 3, xpCandyM: 2, xpCandyL: 1 }
    localStorage.setItem(key, JSON.stringify(save))
    sessionStorage.setItem('qa-candy-seeded', '1')
  }, SAVE_KEY)
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('.map-window', { timeout: 15000 })
  await page.waitForTimeout(700)
  await openBag(page)
  await page.locator('[data-xp-candy="xpCandyM"]').click()
  await page.waitForTimeout(300)
  const mediumTarget = (await page.locator('[data-candy-target="0"]').innerText()).replace(/\s+/g, ' ')
  assert(mediumTarget.includes('+1.200 XP'), mediumTarget)
  await page.locator('.inventory-window .battle-scroll').evaluate((el) => { el.scrollTop = 430 })
  await page.waitForTimeout(300)
  await page.screenshot({ path: resolve(out, `${theme}-bag-stocked.png`) })
  await page.locator('[data-xp-candy="xpCandyL"]').click()
  await page.waitForTimeout(200)
  const levelTarget = (await page.locator('[data-candy-target="0"]').innerText()).replace(/\s+/g, ' ')
  assert(levelTarget.includes('Lv.8 → Lv.9'), levelTarget)
  await page.locator('[data-candy-target="0"]').click()
  await page.waitForTimeout(600)
  const levelParty = await readParty(page)
  const levelInv = await readInv(page)
  assert.equal(levelParty[0].level, 9)
  assert.equal(levelInv.xpCandyL, 0)
  themeResult.levelCandy = { level: levelParty[0].level, xpCandyL: levelInv.xpCandyL }
  await page.getByRole('button', { name: 'Market', exact: true }).click()
  await page.waitForTimeout(300)
  await page.locator('.inventory-window .battle-scroll').evaluate((el) => { el.scrollTop = el.scrollHeight })
  await page.waitForTimeout(300)
  await page.screenshot({ path: resolve(out, `${theme}-shop-stocked.png`) })

  await context.close()
}

writeFileSync(resolve(out, 'result.json'), JSON.stringify(result, null, 2))
console.log(JSON.stringify(result, null, 2))
await browser.close()
if (errors.length) process.exit(1)
