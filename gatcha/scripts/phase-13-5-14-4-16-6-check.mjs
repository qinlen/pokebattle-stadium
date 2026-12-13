import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'

const BASE = process.env.BASE_URL || 'http://localhost:5173'
const OUT = path.resolve('artifacts/phase13')
fs.mkdirSync(OUT, { recursive: true })

const candidates = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
]
const executablePath = candidates.find((p) => fs.existsSync(p))
if (!executablePath) throw new Error('Chrome/Edge bulunamadı')

const results = { cost: {}, mega: {}, pool: {}, errors: [] }
const browser = await chromium.launch({ executablePath, headless: true })
const context = await browser.newContext({ viewport: { width: 596, height: 849 } })
const page = await context.newPage()
page.on('pageerror', (error) => results.errors.push(String(error)))
page.on('console', (msg) => { if (msg.type() === 'error') results.errors.push(`${msg.text()} @ ${msg.location().url}`) })
page.on('response', (res) => { if (res.status() >= 400) results.errors.push(`${res.status()} ${res.url()}`) })

const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('pokebattle_rpg_save_v3') || 'null'))

await page.goto(BASE, { waitUntil: 'networkidle' })
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'networkidle' })
await page.getByRole('button', { name: /ile Maceraya Başla/ }).click()
await page.waitForSelector('.world-layout')
await page.waitForFunction(() => Boolean(localStorage.getItem('pokebattle_rpg_save_v3')), null, { timeout: 8000 })

const patched = await page.evaluate(() => {
  const key = 'pokebattle_rpg_save_v3'
  const data = JSON.parse(localStorage.getItem(key))
  data.party[0].level = 25
  data.party[0].evoLevel = 30
  data.inventory.evoCrystal = 2
  data.pokedex = { ...(data.pokedex || {}), gengar: 'caught' }
  localStorage.setItem(key, JSON.stringify(data))
  return { species: data.party[0].speciesId, level: data.party[0].level, evoLevel: data.party[0].evoLevel, crystals: data.inventory.evoCrystal }
})
results.cost.patched = patched
await page.reload({ waitUntil: 'networkidle' })
await page.waitForSelector('.world-layout')

await page.getByRole('button', { name: /^Takım \(/ }).click()
await page.getByRole('button', { name: /İncele \/ Beceri|Evrime Hazır/ }).first().click()
await page.getByRole('button', { name: /Crystal Kullan|Evrimleştir!/ }).click()
const costModal = page.locator('[data-evo-cost="open"]')
await costModal.waitFor()
results.cost.modal = {
  before: await costModal.getAttribute('data-crystals-before'),
  after: await costModal.getAttribute('data-crystals-after'),
  text: (await costModal.innerText()).replace(/\s+/g, ' ').trim(),
}
await page.screenshot({ path: path.join(OUT, 'crystal-cost.png') })
await page.getByRole('button', { name: 'Kristali Harca' }).click()
await page.waitForSelector('[data-evo-stage]')
results.cost.ceremonyStage = await page.locator('[data-evo-stage]').getAttribute('data-evo-stage')
await page.waitForTimeout(500)
results.cost.crystalsAfter = (await save()).inventory.evoCrystal
await page.screenshot({ path: path.join(OUT, 'crystal-evolved.png') })
await page.getByRole('button', { name: /Harika! Maceraya Devam Et/ }).click()
await page.keyboard.press('Escape')
await page.waitForTimeout(250)

await page.setViewportSize({ width: 1280, height: 900 })
await page.getByRole('button', { name: /^Pokédex/ }).click()
await page.getByRole('button', { name: '4v4', exact: true }).click()
await page.getByRole('button', { name: /^#1/ }).first().click()
await page.getByPlaceholder('Ad, #No, yetenek veya hareket ara').fill('Gengar')
await page.waitForTimeout(500)
await page.locator('button', { hasText: 'Gengar' }).first().click()
await page.waitForTimeout(400)
console.log('ASSIGN', JSON.stringify(await page.getByRole('button').evaluateAll((els) => els.map((el) => (el.textContent || '').replace(/\s+/g, ' ')).filter((t) => t.includes('Ata')))))
await page.evaluate(() => {
  const target = [...document.querySelectorAll('button')].find((el) => (el.textContent || '').includes('Ata'))
  if (!target) throw new Error('Slot ata düğmesi bulunamadı')
  target.click()
})
await page.getByRole('button', { name: /Özel 4v4 Savaşı Başlat/ }).click()
await page.waitForSelector('.battle-stage')
await page.setViewportSize({ width: 596, height: 849 })
await page.waitForTimeout(300)

await page.waitForSelector('.move-action:not([disabled])')
await page.waitForTimeout(700)
await page.keyboard.down('e')
await page.waitForTimeout(700)
if ((await page.locator('[data-mega-preview="open"]').count()) === 0) {
  await page.keyboard.up('e')
  await page.waitForTimeout(250)
  await page.keyboard.down('e')
  await page.waitForTimeout(700)
}
const preview = page.locator('[data-mega-preview="open"]')
console.log('DBG', JSON.stringify(await page.evaluate(() => ({
  previews: document.querySelectorAll('[data-mega-preview]').length,
  awaken: [...document.querySelectorAll('.stance-controls button')].map((b) => ({ title: b.getAttribute('title'), disabled: b.disabled })),
  matchup: document.querySelector('.matchup')?.textContent?.replace(/\s+/g, ' ').slice(0, 80),
  active: document.activeElement?.tagName,
}))))
await preview.waitFor()
results.mega.rows = await preview.locator('[data-mega-stat]').count()
results.mega.text = (await preview.innerText()).replace(/\s+/g, ' ').trim()
results.mega.visible = await preview.isVisible()
await page.screenshot({ path: path.join(OUT, 'mega-preview.png') })
await page.setViewportSize({ width: 1280, height: 800 })
await page.waitForTimeout(120)
await page.screenshot({ path: path.join(OUT, 'mega-preview-wide.png') })
await page.setViewportSize({ width: 596, height: 849 })
await page.keyboard.up('e')
await page.waitForTimeout(200)
results.mega.closedAfterRelease = (await page.locator('[data-mega-preview="open"]').count()) === 0

await page.locator('.move-action').first().click()
await page.waitForSelector('[data-move-effect]')
let capacity = null
let maxActive = 0
let statsDuring = null
for (let i = 0; i < 30; i++) {
  const canvas = page.locator('[data-move-effect]').first()
  if ((await canvas.count()) === 0) break
  capacity = await canvas.getAttribute('data-pool-capacity')
  const active = Number((await canvas.getAttribute('data-pool-active')) || 0)
  if (active > maxActive) {
    maxActive = active
    statsDuring = await page.evaluate(() => window.__particlePoolStats?.() ?? null)
  }
  await page.waitForTimeout(40)
}
results.pool.capacity = capacity
results.pool.maxActive = maxActive
results.pool.statsDuring = statsDuring
await page.waitForTimeout(1400)
results.pool.canvasAfter = await page.locator('[data-move-effect]').count()
results.pool.statsAfter = await page.evaluate(() => window.__particlePoolStats?.() ?? null)

fs.writeFileSync(path.join(OUT, 'check-results.json'), JSON.stringify(results, null, 2))
console.log(JSON.stringify(results, null, 2))
await browser.close()
