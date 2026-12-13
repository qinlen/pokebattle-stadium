import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const root = resolve('.')
const dexPath = resolve(root, 'src/data/fullPokedex.json')
const outFront = resolve(root, 'public/sprites/front')
const outIcon = resolve(root, 'public/sprites/icon')
const outShiny = resolve(root, 'public/sprites/shiny')
const manifestPath = resolve(root, 'src/data/spriteManifest.json')
const shinyManifestPath = resolve(root, 'src/data/spriteShinyManifest.json')
mkdirSync(outFront, { recursive: true })
mkdirSync(outIcon, { recursive: true })
mkdirSync(outShiny, { recursive: true })

const limit = Number(process.env.SPRITE_LIMIT ?? 0)
const concurrency = Number(process.env.SPRITE_CONCURRENCY ?? 8)
const dexNumbers = [...new Set(
  JSON.parse(readFileSync(dexPath, 'utf8')).map((entry) => entry.dexNumber).filter((n) => Number.isFinite(n) && n > 0),
)].sort((a, b) => a - b)
const targets = limit > 0 ? dexNumbers.slice(0, limit) : dexNumbers

const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const browser = await chromium.launch({ executablePath: chrome, headless: true })
const page = await browser.newPage()
await page.goto('about:blank')

const convert = (url, size) =>
  page.evaluate(async ({ url, size }) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    const loaded = await new Promise((res) => {
      const timer = setTimeout(() => res(false), 12000)
      img.onload = () => { clearTimeout(timer); res(img.naturalWidth > 0) }
      img.onerror = () => { clearTimeout(timer); res(false) }
      img.src = url
    })
    if (!loaded) return null
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, size, size)
    return canvas.toDataURL('image/webp', 0.86).split(',')[1] ?? null
  }, { url, size })

const results = { front: 0, icon: 0, shiny: 0, failed: [] }
const queue = [...targets]
const done = []
const doneShiny = []

async function worker() {
  while (queue.length > 0) {
    const dex = queue.shift()
    if (dex === undefined) break
    const frontFile = resolve(outFront, `${dex}.webp`)
    const iconFile = resolve(outIcon, `${dex}.webp`)
    const shinyFile = resolve(outShiny, `${dex}.webp`)
    let ok = true
    if (!existsSync(frontFile)) {
      const b64 = await convert(`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${dex}.png`, 256)
      if (b64) { writeFileSync(frontFile, Buffer.from(b64, 'base64')); results.front += 1 } else ok = false
    } else results.front += 1
    if (!existsSync(iconFile)) {
      const b64 = await convert(`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${dex}.png`, 96)
      if (b64) { writeFileSync(iconFile, Buffer.from(b64, 'base64')); results.icon += 1 } else ok = false
    } else results.icon += 1
    if (!existsSync(shinyFile)) {
      const b64 = await convert(`https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/shiny/${dex}.png`, 256)
      if (b64) { writeFileSync(shinyFile, Buffer.from(b64, 'base64')); results.shiny += 1; doneShiny.push(dex) }
    } else { results.shiny += 1; doneShiny.push(dex) }
    if (ok) done.push(dex)
    else results.failed.push(dex)
  }
}

await Promise.all(Array.from({ length: concurrency }, () => worker()))
await browser.close()

const manifest = done.sort((a, b) => a - b)
writeFileSync(manifestPath, JSON.stringify(manifest) + '\n')
writeFileSync(shinyManifestPath, JSON.stringify(doneShiny.sort((a, b) => a - b)) + '\n')
console.log(JSON.stringify({
  targets: targets.length,
  front: results.front,
  icon: results.icon,
  shiny: results.shiny,
  manifest: manifest.length,
  shinyManifest: doneShiny.length,
  failed: results.failed.length,
  failedSample: results.failed.slice(0, 12),
}, null, 2))
