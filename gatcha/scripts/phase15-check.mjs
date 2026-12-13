import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_DEV_URL ?? 'http://localhost:5173/'
const out = resolve('artifacts/phase15')
mkdirSync(out, { recursive: true })
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const browser = await chromium.launch({ executablePath: chrome, headless: true })
const errors = []

const page = await browser.newPage({ viewport: { width: 596, height: 849 } })
page.on('pageerror', (e) => errors.push(e.message))
let externalHits = 0
await page.route('**/*', async (route) => {
  const url = route.request().url()
  if (/raw\.githubusercontent\.com|play\.pokemonshowdown\.com/.test(url)) {
    externalHits += 1
    await route.abort('failed')
    return
  }
  await route.continue()
})

await page.goto(base, { waitUntil: 'networkidle' })
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'networkidle' })
await page.getByRole('button', { name: /Serbest Savaş Arenasına Geç/ }).click()
await page.waitForSelector('.battle-stage', { timeout: 20000 })
await page.waitForTimeout(2500)

const offline = await page.evaluate(() => {
  const read = (side) => {
    const root = document.querySelector(`[data-battle-side="${side}"]`)
    const img = root?.querySelector('img')
    return {
      state: img?.getAttribute('data-sprite-state') ?? root?.querySelector('[data-sprite-state]')?.getAttribute('data-sprite-state') ?? null,
      src: img?.getAttribute('src') ?? null,
      natural: img ? [img.naturalWidth, img.naturalHeight] : null,
      breathe: img ? getComputedStyle(img).animationName : null,
    }
  }
  return { player: read('player'), foe: read('foe') }
})
await page.screenshot({ path: resolve(out, 'offline-arena.png') })

const shiny = await page.evaluate(async () => {
  const reactMod = await import('/node_modules/.vite/deps/react.js')
  const React = reactMod.createElement ? reactMod : reactMod.default
  const rdc = await import('/node_modules/.vite/deps/react-dom_client.js')
  const createRoot = rdc.createRoot ?? rdc.default?.createRoot
  const { PokemonSprite } = await import('/src/components/PokemonSprite.tsx')
  const host = document.createElement('div')
  host.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#0b1220;display:flex;gap:16px;padding:16px;align-items:center'
  document.body.appendChild(host)
  createRoot(host).render(
    React.createElement(React.Fragment, null,
      React.createElement('div', { style: { width: 200, height: 200, position: 'relative' } },
        React.createElement(PokemonSprite, { speciesId: 'caterpie', name: 'Caterpie', dexNumber: 10, side: 'front', shiny: true, className: 'w-48 h-48' })),
      React.createElement('div', { style: { width: 200, height: 200, position: 'relative' } },
        React.createElement(PokemonSprite, { speciesId: 'scyther', name: 'Scyther', dexNumber: 123, side: 'front', className: 'w-48 h-48' })),
    ),
  )
  await new Promise((r) => setTimeout(r, 1200))
  const burst = host.querySelector('.shiny-burst')
  const ring = burst ? getComputedStyle(burst, '::before') : null
  const imgs = [...host.querySelectorAll('img')].map((n) => ({ alt: n.getAttribute('alt'), src: n.getAttribute('src'), state: n.getAttribute('data-sprite-state'), nat: n.naturalWidth }))
  const states = [...host.querySelectorAll('[data-sprite-state]')].map((n) => n.getAttribute('data-sprite-state'))
  return {
    burstPresent: Boolean(burst),
    sparkCount: burst ? burst.querySelectorAll('i').length : 0,
    ringAnimation: ring?.animationName ?? null,
    ringDuration: ring?.animationDuration ?? null,
    imgs,
    states,
    html: host.innerHTML.slice(0, 400),
  }
})
await page.screenshot({ path: resolve(out, 'shiny-burst.png') })

const reducedPage = await browser.newPage({ viewport: { width: 596, height: 849 }, reducedMotion: 'reduce' })
reducedPage.on('pageerror', (e) => errors.push(e.message))
await reducedPage.goto(base, { waitUntil: 'networkidle' })
const reduced = await reducedPage.evaluate(async () => {
  const reactMod = await import('/node_modules/.vite/deps/react.js')
  const React = reactMod.createElement ? reactMod : reactMod.default
  const rdc = await import('/node_modules/.vite/deps/react-dom_client.js')
  const createRoot = rdc.createRoot ?? rdc.default?.createRoot
  const { PokemonSprite } = await import('/src/components/PokemonSprite.tsx')
  const host = document.createElement('div')
  host.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#0b1220;padding:16px'
  document.body.appendChild(host)
  createRoot(host).render(
    React.createElement(PokemonSprite, { speciesId: 'caterpie', name: 'Caterpie', dexNumber: 10, side: 'front', shiny: true, className: 'w-48 h-48' }),
  )
  await new Promise((r) => setTimeout(r, 900))
  const img = host.querySelector('img')
  const burst = host.querySelector('.shiny-burst')
  return {
    breathe: img ? getComputedStyle(img).animationName : null,
    ringAnimation: burst ? getComputedStyle(burst, '::before').animationName : null,
    src: img?.getAttribute('src') ?? null,
    state: img?.getAttribute('data-sprite-state') ?? null,
  }
})

console.log(JSON.stringify({ offline, shiny, reduced, externalHits, errors }, null, 2))
await browser.close()
