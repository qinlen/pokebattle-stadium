import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_URL ?? 'http://127.0.0.1:4173/'
const out = resolve(process.env.ARENA_OUT ?? 'artifacts/arena')
mkdirSync(out, { recursive: true })
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const browser = await chromium.launch({ executablePath: chrome, headless: true })
const results = []

for (const [width, height] of [[360, 640], [596, 849], [1280, 800]]) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.evaluate(() => localStorage.clear())
  await page.reload({ waitUntil: 'networkidle' })
  await page.getByRole('button', { name: /Serbest Savaş Arenasına Geç/ }).click()
  await page.waitForSelector('.battle-stage', { timeout: 15000 })
  await page.waitForTimeout(700)

  const metrics = await page.evaluate(() => {
    const box = (sel) => {
      const el = document.querySelector(sel)
      if (!el) return null
      const r = el.getBoundingClientRect()
      return {
        w: Math.round(r.width), h: Math.round(r.height),
        overflowX: el.scrollWidth - el.clientWidth,
        overflowY: el.scrollHeight - el.clientHeight,
      }
    }
    const docOverflow = document.documentElement.scrollWidth - document.documentElement.clientWidth
    return {
      docOverflow,
      field: box('.battle-field'),
      hud: box('.battle-hud'),
      chrono: box('.chrono-slot'),
      stance: box('.stance-slot'),
      stage: box('.battle-stage'),
      deck: box('.move-deck'),
      side: box('.battle-side'),
      team: box('.team-panel'),
      log: box('.log-panel'),
      stanceText: document.querySelector('.stance-slot')?.innerText.replace(/\n/g, ' | ') ?? null,
      chronoText: document.querySelector('.chrono-slot')?.innerText.replace(/\n/g, ' | ') ?? null,
    }
  })
  await page.screenshot({ path: resolve(out, `arena-${width}x${height}.png`), fullPage: false })
  results.push({ viewport: `${width}x${height}`, errors, metrics })
  await page.close()
}

await browser.close()
console.log(JSON.stringify(results, null, 2))
