import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_DEV_URL ?? 'http://localhost:5173/'
const out = resolve(process.env.ARENA_OUT ?? 'artifacts/battle-types')
mkdirSync(out, { recursive: true })
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const browser = await chromium.launch({ executablePath: chrome, headless: true })
const errors = []
const result = { errors }

async function battle(viewport, tag) {
  const context = await browser.newContext({ viewport })
  const page = await context.newPage()
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: /Maceraya Başla/ }).click()
  await page.waitForSelector('.map-window', { timeout: 15000 })
  await page.waitForTimeout(1200)
  await page.getByRole('button', { name: 'Vahşi Pokémon Ara' }).click({ force: true })
  await page.waitForSelector('.move-card', { timeout: 15000 })
  await page.waitForTimeout(700)
  const rows = await page.evaluate(() => [...document.querySelectorAll('.type-row')].map((row) => {
    const panel = row.closest('.health-panel')
    const chips = [...row.querySelectorAll('.type-chip')]
    const box = row.getBoundingClientRect()
    return {
      side: row.getAttribute('data-side'),
      types: row.getAttribute('data-types'),
      chipTypes: chips.map(c => c.getAttribute('data-type')),
      chipLabels: chips.map(c => c.textContent?.trim() ?? ''),
      chipWidths: chips.map(c => Math.round(c.getBoundingClientRect().width)),
      name: panel?.querySelector('.health-row strong')?.textContent?.trim() ?? null,
      top: Math.round(box.top),
      height: Math.round(box.height),
      overflow: box.right > window.innerWidth + 1 || box.left < -1,
      visible: box.width > 0 && box.height > 0,
    }
  }))
  await page.screenshot({ path: resolve(out, `battle-${tag}.png`) })
  await context.close()
  return rows
}

result.desktop = await battle({ width: 1280, height: 900 }, 'desktop')
result.mobile = await battle({ width: 390, height: 844 }, 'mobile')
result.ok = result.desktop.length === 2
  && result.mobile.length === 2
  && [...result.desktop, ...result.mobile].every(r => r.visible && !r.overflow && r.chipTypes.length > 0
    && r.chipTypes.join(' ') === r.types)
writeFileSync(resolve(out, 'check-results.json'), JSON.stringify(result, null, 2))
await browser.close()
console.log(JSON.stringify(result, null, 2))
if (!result.ok || errors.length > 0) process.exitCode = 1
