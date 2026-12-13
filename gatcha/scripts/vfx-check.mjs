import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_URL ?? 'http://localhost:4173/'
const out = resolve(process.env.ARENA_OUT ?? 'artifacts/vfx')
mkdirSync(out, { recursive: true })
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const browser = await chromium.launch({ executablePath: chrome, headless: true })
const errors = []

const sample = (page) =>
  page.evaluate(() => {
    const canvas = document.querySelector('canvas.vfx-layer')
    if (!canvas) return { present: false, count: 0, painted: 0 }
    const ctx = canvas.getContext('2d')
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
    let painted = 0
    for (let i = 3; i < data.length; i += 4) if (data[i] > 8) painted += 1
    return { present: true, count: Number(canvas.dataset.vfxCount ?? 0), painted, width: canvas.width, height: canvas.height }
  })

async function enterArena(page) {
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.evaluate(() => localStorage.clear())
  await page.reload({ waitUntil: 'networkidle' })
  await page.getByRole('button', { name: /Serbest Savaş Arenasına Geç/ }).click()
  await page.waitForSelector('.battle-stage', { timeout: 20000 })
}

const page = await browser.newPage({ viewport: { width: 596, height: 849 }, deviceScaleFactor: 1 })
page.on('pageerror', (error) => errors.push(error.message))
await enterArena(page)

const before = await sample(page)
const weatherButton = page.locator('button.stage-weather')
const weatherClickable = await weatherButton.count()
if (weatherClickable) await weatherButton.click()
await page.waitForTimeout(180)
const during = await sample(page)
await page.screenshot({ path: resolve(out, 'weather-shift.png') })
await page.waitForTimeout(1200)
const after = await sample(page)

const reducedPage = await browser.newPage({
  viewport: { width: 596, height: 849 },
  deviceScaleFactor: 1,
  reducedMotion: 'reduce',
})
reducedPage.on('pageerror', (error) => errors.push(error.message))
await enterArena(reducedPage)
const reducedWeather = reducedPage.locator('button.stage-weather')
if (await reducedWeather.count()) await reducedWeather.click()
await reducedPage.waitForTimeout(160)
const reducedStatic = await sample(reducedPage)
await reducedPage.screenshot({ path: resolve(out, 'reduced-motion.png') })
await reducedPage.waitForTimeout(1500)
const reducedCleared = await sample(reducedPage)

console.log(JSON.stringify({
  weatherButton: weatherClickable,
  before,
  during,
  after,
  reduced: { static: reducedStatic, cleared: reducedCleared },
  errors,
}, null, 2))

await browser.close()
