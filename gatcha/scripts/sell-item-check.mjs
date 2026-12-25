import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_DEV_URL ?? 'http://localhost:5173/'
const out = resolve(process.env.ARENA_OUT ?? 'artifacts/sell-item')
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
await page.locator('input[placeholder="Eğitmen Adı"]').fill('QA Satış')
await page.locator('[data-avatar="pikachu"]').click()
await page.getByRole('button', { name: /ile Maceraya Başla/ }).click()
await page.waitForSelector('.map-window', { timeout: 15000 })
await page.waitForTimeout(1200)

await page.keyboard.press('b')
await page.waitForSelector('[role="dialog"][aria-label="Çanta ve PokéMart"]', { timeout: 10000 })
await page.waitForTimeout(400)
await page.getByRole('button', { name: 'Sat', exact: true }).click()
await page.waitForTimeout(400)

const readInv = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').inventory, SAVE_KEY)
const readUi = () => page.evaluate(() => {
  const dialog = document.querySelector('[role="dialog"][aria-label="Çanta ve PokéMart"]')
  const rows = [...(dialog?.querySelectorAll('[data-sell-row]') ?? [])].map((row) => ({
    key: row.getAttribute('data-sell-row'),
    text: row.textContent?.replace(/\s+/g, ' ').trim() ?? '',
    buttons: [...row.querySelectorAll('[data-sell-item]')].map((btn) => ({
      count: Number(btn.getAttribute('data-sell-count')),
      text: btn.textContent?.replace(/\s+/g, ' ').trim() ?? '',
    })),
  }))
  const header = dialog?.querySelector('.inventory-head')?.textContent?.replace(/\s+/g, ' ').trim() ?? ''
  return { rows, header }
})

const before = await readInv()
const initialUi = await readUi()
result.initial = {
  rows: initialUi.rows.map((r) => r.key),
  masterBallListed: initialUi.rows.some((r) => r.key === 'masterball'),
  pokeballRow: initialUi.rows.find((r) => r.key === 'pokeball') ?? null,
  potionRow: initialUi.rows.find((r) => r.key === 'potion') ?? null,
}
await page.screenshot({ path: resolve(out, 'sell-tab.png') })

await page.locator('[data-sell-item="potion"][data-sell-count="1"]').click()
const confirm = page.locator('[data-confirm-action]')
await confirm.waitFor({ timeout: 5000 })
const confirmText = await confirm.evaluate((dialog) => dialog.textContent?.replace(/\s+/g, ' ').trim() ?? '')
await page.screenshot({ path: resolve(out, 'confirm-sell.png') })
await confirm.locator('[data-back]').click()
await page.waitForTimeout(300)
const afterCancel = await readInv()
result.cancel = {
  confirmText,
  unchanged: afterCancel.gold === before.gold && afterCancel.potion === before.potion,
  ok: /Bu eşya satılsın mı\?/.test(confirmText) && /90 altın/.test(confirmText)
    && afterCancel.gold === before.gold && afterCancel.potion === before.potion,
}

await page.locator('[data-sell-item="potion"][data-sell-count="1"]').click()
await confirm.waitFor({ timeout: 5000 })
await confirm.locator('[data-confirm]').click()
await page.waitForTimeout(900)
const afterOne = await readInv()
result.single = {
  goldDelta: afterOne.gold - before.gold,
  potionDelta: afterOne.potion - before.potion,
  header: (await readUi()).header,
  ok: afterOne.gold - before.gold === 90 && afterOne.potion - before.potion === -1,
}

const pokeballsBefore = afterOne.pokeball
await page.locator('[data-sell-item="pokeball"]').filter({ hasText: 'Tümü' }).click()
await confirm.waitFor({ timeout: 5000 })
const allConfirmText = await confirm.evaluate((dialog) => dialog.textContent?.replace(/\s+/g, ' ').trim() ?? '')
await confirm.locator('[data-confirm]').click()
await page.waitForTimeout(900)
const afterAll = await readInv()
const uiAfterAll = await readUi()
result.all = {
  confirmText: allConfirmText,
  goldDelta: afterAll.gold - afterOne.gold,
  pokeballDelta: afterAll.pokeball - pokeballsBefore,
  pokeballRowGone: !uiAfterAll.rows.some((r) => r.key === 'pokeball'),
  ok: afterAll.gold - afterOne.gold === 75 * pokeballsBefore && afterAll.pokeball === 0
    && !uiAfterAll.rows.some((r) => r.key === 'pokeball')
    && new RegExp(`${8 * 75} altın`).test(allConfirmText),
}
await page.screenshot({ path: resolve(out, 'after-sell.png') })

result.ok = !result.initial.masterBallListed && result.initial.rows.includes('potion')
  && result.cancel.ok && result.single.ok && result.all.ok && errors.length === 0
writeFileSync(resolve(out, 'result.json'), JSON.stringify(result, null, 2))
console.log(JSON.stringify(result, null, 2))
await browser.close()
if (!result.ok) process.exit(1)
