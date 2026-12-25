import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_DEV_URL ?? 'http://localhost:5173/'
const out = resolve(process.env.ARENA_OUT ?? 'artifacts/release-reward')
mkdirSync(out, { recursive: true })
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const SAVE_KEY = 'pokebattle_rpg_save_v3'
const browser = await chromium.launch({ executablePath: chrome, headless: true })
const errors = []
const result = { errors }

const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
const page = await context.newPage()
page.on('pageerror', (error) => errors.push(error.message))
await page.goto(base, { waitUntil: 'networkidle' })

await page.locator('.starter-content details summary').first().click()
await page.locator('input[placeholder="Eğitmen Adı"]').fill('QA Ödül')
await page.locator('[data-avatar="pikachu"]').click()
await page.getByRole('button', { name: /ile Maceraya Başla/ }).click()
await page.waitForSelector('.map-window', { timeout: 15000 })
await page.waitForTimeout(1200)

const rawSave = await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY)
await page.close()
const injectedSave = rawSave ? JSON.parse(rawSave) : null
if (!injectedSave?.party?.length) throw new Error('Başlangıç kaydı oluşmadı')
const baseMon = injectedSave.party[0]
injectedSave.pcBox = [
  { ...baseMon, uid: 'qa-release-gold', speciesId: 'pikachu', name: 'QA Altın', level: 5, types: ['Electric'] },
  { ...baseMon, uid: 'qa-release-item', speciesId: 'bulbasaur', name: 'QA Malzeme', level: 5, types: ['Grass'] },
  { ...baseMon, uid: 'qa-release-shiny', speciesId: 'pikachu', name: 'QA Shiny', level: 5, types: ['Electric'], shiny: true },
]

const boxPage = await context.newPage()
boxPage.on('pageerror', (error) => errors.push(error.message))
await boxPage.addInitScript(([key, value]) => {
  localStorage.setItem(key, value)
}, [SAVE_KEY, JSON.stringify(injectedSave)])
await boxPage.goto(base, { waitUntil: 'networkidle' })
await boxPage.waitForSelector('.map-window', { timeout: 15000 })
await boxPage.waitForTimeout(1200)
await boxPage.getByRole('button', { name: 'Menü', exact: true }).click()
await boxPage.getByRole('button', { name: 'PC Kutusu', exact: true }).click()
await boxPage.waitForSelector('[data-pc-box]', { timeout: 15000 })
await boxPage.waitForTimeout(500)

async function release(uid) {
  await boxPage.locator(`[data-pc-uid="${uid}"]`).click()
  await boxPage.locator(`[data-release-uid="${uid}"]`).click()
  const confirm = boxPage.locator('[data-confirm-action]')
  await confirm.waitFor()
  const preview = await confirm.evaluate((dialog) => {
    const reward = dialog.querySelector('[data-release-reward]')
    return {
      key: reward?.getAttribute('data-release-reward') ?? null,
      text: reward?.textContent?.trim() ?? '',
    }
  })
  const before = await boxPage.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').inventory, SAVE_KEY)
  await boxPage.screenshot({ path: resolve(out, `confirm-${uid}.png`) })
  await confirm.locator('[data-confirm]').click()
  await boxPage.waitForFunction(([key, id]) => !JSON.parse(localStorage.getItem(key)).pcBox.some((m) => m.uid === id), [SAVE_KEY, uid])
  await boxPage.waitForTimeout(400)
  const after = await boxPage.evaluate((key) => ({
    inventory: JSON.parse(localStorage.getItem(key) ?? '{}').inventory,
    banner: document.querySelector('.map-message')?.textContent?.trim() ?? '',
  }), SAVE_KEY)
  return { preview, before, after }
}

const goldRelease = await release('qa-release-gold')
const itemRelease = await release('qa-release-item')
const shinyRelease = await release('qa-release-shiny')
await boxPage.screenshot({ path: resolve(out, 'release.png') })

const parseAmount = (text) => Number(text.match(/\d+/)?.[0] ?? -1)
const rewardText = (preview) => preview.text.replace(/^Ödül:\s*/, '')
const goldDelta = goldRelease.after.inventory.gold - goldRelease.before.gold
const potionDelta = itemRelease.after.inventory.potion - itemRelease.before.potion
result.gold = {
  preview: goldRelease.preview,
  delta: goldDelta,
  banner: goldRelease.after.banner,
  ok: goldRelease.preview.key === 'gold' && goldDelta === parseAmount(goldRelease.preview.text)
    && goldRelease.after.banner.includes(rewardText(goldRelease.preview)),
}
result.item = {
  preview: itemRelease.preview,
  delta: potionDelta,
  banner: itemRelease.after.banner,
  ok: itemRelease.preview.key === 'potion' && potionDelta === parseAmount(itemRelease.preview.text)
    && itemRelease.after.banner.includes(rewardText(itemRelease.preview)),
}
const shinyGoldDelta = shinyRelease.after.inventory.gold - shinyRelease.before.gold
result.shiny = {
  preview: shinyRelease.preview,
  delta: shinyGoldDelta,
  banner: shinyRelease.after.banner,
  ok: shinyRelease.preview.key === 'gold' && shinyGoldDelta === goldDelta * 2
    && /★ Shiny ×2/.test(shinyRelease.preview.text) && shinyRelease.after.banner.includes(rewardText(shinyRelease.preview)),
}
result.ok = result.gold.ok && result.item.ok && result.shiny.ok && errors.length === 0
writeFileSync(resolve(out, 'result.json'), JSON.stringify(result, null, 2))
console.log(JSON.stringify(result, null, 2))
await browser.close()
if (!result.ok) process.exit(1)
