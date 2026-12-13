import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_DEV_URL ?? 'http://localhost:5173/'
const out = resolve(process.env.ARENA_OUT ?? 'artifacts/map-tint')
mkdirSync(out, { recursive: true })
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const browser = await chromium.launch({ executablePath: chrome, headless: true })
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))

await page.goto(base, { waitUntil: 'networkidle' })
await page.getByRole('button', { name: /Maceraya Başla/ }).click()
await page.waitForSelector('.map-window', { timeout: 15000 })
await page.waitForTimeout(1600)

const map = await page.evaluate(() => {
  const layer = document.querySelector('.map-tint-layer')
  const win = document.querySelector('.map-window')
  const style = layer ? getComputedStyle(layer) : null
  return {
    phase: win?.getAttribute('data-map-phase') ?? null,
    color: layer?.getAttribute('data-map-tint') ?? null,
    opacity: layer?.getAttribute('data-map-tint-opacity') ?? null,
    blend: style?.mixBlendMode ?? null,
    background: style?.backgroundColor ?? null,
    hour: new Date().getHours(),
  }
})

async function meanLuminance(selector) {
  const box = await page.locator(selector).first().boundingBox()
  if (!box) return null
  const shot = await page.screenshot({
    clip: { x: box.x, y: box.y, width: Math.min(box.width, 900), height: Math.min(box.height, 700) },
  })
  return page.evaluate(async (b64) => {
    const img = new Image()
    img.src = `data:image/png;base64,${b64}`
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = img.width
    canvas.height = img.height
    const ctx = canvas.getContext('2d')
    ctx.drawImage(img, 0, 0)
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
    let sum = 0
    let count = 0
    for (let i = 0; i < data.length; i += 4) {
      sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]
      count += 1
    }
    return Number((sum / count).toFixed(2))
  }, shot.toString('base64'))
}

const results = { map, mapLuma: await meanLuminance('.map-window') }
await page.screenshot({ path: resolve(out, 'map.png') })

await page.locator('button[title="Serbest Savaş Arenası"]').click({ force: true })
await page.waitForSelector('.move-card', { timeout: 15000 })
await page.waitForTimeout(900)
results.battleLuma = await meanLuminance('.battle-field')
results.battleTintLayer = await page.locator('.map-tint-layer').count()
await page.screenshot({ path: resolve(out, 'battle.png') })

results.delta = results.mapLuma !== null && results.battleLuma !== null
  ? Number((results.battleLuma - results.mapLuma).toFixed(2))
  : null
results.errors = errors
writeFileSync(resolve(out, 'check-results.json'), JSON.stringify(results, null, 2))
console.log(JSON.stringify(results, null, 2))
await browser.close()
