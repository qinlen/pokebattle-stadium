import { existsSync } from 'node:fs'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_DEV_URL ?? 'http://localhost:5173/'
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const browser = await chromium.launch({ executablePath: chrome, headless: true })
const page = await browser.newPage({ viewport: { width: 596, height: 849 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))

let blockSprites = true
await page.route('**/*', async (route) => {
  const url = route.request().url()
  const isSprite = /raw\.githubusercontent\.com|play\.pokemonshowdown\.com/.test(url)
  if (isSprite && blockSprites) {
    await route.abort('failed')
    return
  }
  await route.continue()
})

await page.goto(base, { waitUntil: 'networkidle' })

const probe = async () =>
  page.evaluate(async () => {
    const loader = await import('/src/utils/spriteLoader.ts')
    const data = await import('/src/data/pokemonData.ts')
    const urls = data.getSpriteUrls('caterpie', 'front', 10, false)
    const chain = [urls.primary, urls.fallback, urls.tertiary].filter(Boolean)
    const key = loader.spriteKey('caterpie', 'front', false, 10)
    const started = performance.now()
    const src = await loader.resolveChain(key, chain)
    return { src, ms: Math.round(performance.now() - started) }
  })

const blocked = await probe()
blockSprites = false
const immediate = await probe()
await page.waitForTimeout(16000)
const afterTtl = await probe()

console.log(JSON.stringify({ blocked, immediate, afterTtl, errors }, null, 2))
await browser.close()
