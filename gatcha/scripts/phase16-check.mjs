import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_DEV_URL ?? 'http://localhost:5173/'
const out = resolve(process.env.ARENA_OUT ?? 'artifacts/phase16')
mkdirSync(out, { recursive: true })
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const SAVE_KEY = 'pokebattle_rpg_save_v3'
const GACHA_KEY = 'pokebattle.gacha.v1'

const browser = await chromium.launch({ executablePath: chrome, headless: true })
const page = await browser.newPage({ viewport: { width: 596, height: 849 }, deviceScaleFactor: 1 })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))

const results = {}

async function enterFreeArena() {
  await page.getByRole('button', { name: /Serbest Savaş Arenasına Geç/ }).click()
  await page.waitForSelector('.move-card', { timeout: 15000 })
}

async function openGacha() {
  await page.locator('button[title="Ayarlar & Gacha Takım Seçimi"]').click()
  await page.waitForSelector('[data-gacha-cost]', { timeout: 10000 })
}

// 1) Serbest arena: rank 1 kartları, gacha altın maliyeti, dört status çizimi
await page.goto(base, { waitUntil: 'networkidle' })
await enterFreeArena()
results.rank1 = await page.$$eval('.move-card', (cards) =>
  cards.map((card) => ({
    rank: card.getAttribute('data-rank'),
    dots: card.querySelectorAll('.move-rank i').length,
    on: card.querySelectorAll('.move-rank i.on').length,
    bar: card.querySelector('.move-rank-bar i')?.getAttribute('style') ?? null,
  })),
)

await openGacha()
results.gachaBefore = {
  cost: await page.getAttribute('[data-gacha-cost]', 'data-gacha-cost'),
  pity: await page.getAttribute('[data-gacha-pity]', 'data-gacha-pity'),
  wallet: await page.locator('text=/kristal · .* altın/').first().innerText(),
}
await page.locator('[data-gacha-cost]').click()
await page.waitForSelector('[data-gacha-result]', { timeout: 10000 })
results.gachaAfter = {
  result: await page.getAttribute('[data-gacha-result]', 'data-gacha-result'),
  banner: await page.locator('text=/yuvaya çağrıldı/').first().innerText(),
  pity: await page.getAttribute('[data-gacha-pity]', 'data-gacha-pity'),
  wallet: await page.locator('text=/kristal · .* altın/').first().innerText(),
  stored: await page.evaluate((key) => localStorage.getItem(key), GACHA_KEY),
}
await page.screenshot({ path: resolve(out, 'gacha-result.png') })
await page.getByRole('button', { name: 'Vazgeç' }).click()

results.statusKinds = await page.evaluate(async () => {
  const mod = await import('/src/components/move-status-effects.ts')
  const core = await import('/src/components/move-effects-core.ts')
  const kinds = ['statusHeal', 'statusBuff', 'statusDebuff', 'statusBind']
  const host = document.createElement('div')
  host.id = 'status-kinds'
  host.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#0b1220;display:grid;grid-template-columns:repeat(2,1fr);gap:8px;padding:8px'
  document.body.appendChild(host)
  const painted = {}
  for (const kind of kinds) {
    const cell = document.createElement('div')
    cell.style.cssText = 'position:relative;height:270px;border:1px solid #1e293b;border-radius:10px;overflow:hidden;background:linear-gradient(#132033,#0a1120)'
    const label = document.createElement('span')
    label.textContent = kind
    label.style.cssText = 'position:absolute;left:8px;top:6px;z-index:2;color:#93c5fd;font:700 12px system-ui'
    const canvas = document.createElement('canvas')
    canvas.width = 280
    canvas.height = 260
    canvas.style.cssText = 'width:100%;height:100%'
    cell.append(canvas, label)
    host.appendChild(cell)
    const ctx = canvas.getContext('2d')
    const frame = {
      ctx, id: 'test', kind, type: 'Normal', t: 0.45, p: 0.6, age: 0.2, seed: 7,
      light: '#ffffff', color: '#7ef0a0', dark: '#123', rand: (i) => ((i * 37) % 100) / 100,
      distance: 0, angle: 0, pool: new core.ParticlePool(8),
    }
    mod.drawStatus(frame, false)
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
    let count = 0
    let hash = 0
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] > 8) count += 1
      hash = (hash + data[i] * 3 + data[i + 1] * 5 + data[i + 2] * 7 + data[i + 3]) % 1000000007
    }
    painted[kind] = { count, hash }
  }
  return painted
})
await page.screenshot({ path: resolve(out, 'status-kinds.png') })
await page.evaluate(() => document.getElementById('status-kinds')?.remove())

// 2) Harita: hava katmanı ve keşif sayacı
await page.goto(base, { waitUntil: 'networkidle' })
await page.getByRole('button', { name: /ile Maceraya Başla/ }).click()
await page.waitForSelector('[data-map-weather]', { timeout: 15000 })
results.mapWeather = {
  weather: await page.getAttribute('[data-map-weather]', 'data-map-weather'),
  sunBeams: await page.locator('[data-map-weather] .rotate-\\[20deg\\]').count(),
}
results.mapAmbienceRender = await page.evaluate(async () => {
  let host = null
  let root = null
  try {
    const ReactMod = await import('/@id/react')
    const React = ReactMod.default ?? ReactMod
    const clientMod = await import('/@id/react-dom/client')
    const createRoot = clientMod.createRoot ?? clientMod.default?.createRoot
    if (typeof createRoot !== 'function') throw new Error('createRoot bulunamadı')
    const { MapAmbience } = await import('/src/components/overworld/MapAmbience.tsx')
    host = document.createElement('div')
    host.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#0b1220;pointer-events:none'
    document.body.appendChild(host)
    root = createRoot(host)
    const counts = {}
    for (const weather of ['rain', 'sand', 'aether']) {
      await new Promise((done) => {
        root.render(React.createElement(MapAmbience, { biomeId: 'test', weather }))
        setTimeout(done, 60)
      })
      const node = host.querySelector('[data-map-weather]')
      counts[weather] = {
        attr: node?.getAttribute('data-map-weather') ?? null,
        rain: host.querySelectorAll('.animate-rain-streak').length,
        sand: host.querySelectorAll('.animate-sand-drift').length,
        snow: host.querySelectorAll('.animate-snow-fall').length,
        animation: node?.querySelector('.animate-rain-streak, .animate-sand-drift, .animate-snow-fall')
          ? getComputedStyle(node.querySelector('.animate-rain-streak, .animate-sand-drift, .animate-snow-fall')).animationName
          : null,
      }
    }
    return { ok: true, counts }
  } catch (error) {
    return { ok: false, error: String(error) }
  } finally {
    try { root?.unmount() } catch { /* yoksay */ }
    host?.remove()
  }
})

await page.getByRole('button', { name: /Eğitmenler/ }).click({ force: true })
await page.waitForSelector('[data-explored-percent]:visible', { timeout: 10000 })
results.explorationStart = await page.evaluate(() => {
  const el = [...document.querySelectorAll('[data-explored-percent]')].find((node) => node.getBoundingClientRect().width > 0)
  const bar = el?.parentElement?.nextElementSibling?.firstElementChild
  return {
    percent: el?.getAttribute('data-explored-percent') ?? null,
    bar: bar?.getAttribute('style') ?? null,
  }
})
await page.screenshot({ path: resolve(out, 'map-exploration.png') })
await page.getByRole('button', { name: 'Kapat' }).click()

// 3) Keşif tamamlama ödülü + rank 3 kartı
results.explorationReward = await page.evaluate(async ({ saveKey }) => {
  const save = JSON.parse(localStorage.getItem(saveKey))
  const { WORLD_REGIONS } = await import('/src/data/worldMaps.ts')
  const { walkableTileKeys, EXPLORED_STORAGE_KEY } = await import('/src/utils/exploration.ts')
  const region = WORLD_REGIONS.find((r) => r.id === save.regionId)
  const tiles = walkableTileKeys(region)
  localStorage.setItem(EXPLORED_STORAGE_KEY, JSON.stringify({ [region.id]: { tiles, rewarded: false } }))
  save.party[0].skillRanks = { ...(save.party[0].skillRanks ?? {}), [save.party[0].moves[0].id]: 3 }
  localStorage.setItem(saveKey, JSON.stringify(save))
  return { regionId: region.id, tiles: tiles.length, moveId: save.party[0].moves[0].id, crystalsBefore: save.inventory.evoCrystal }
}, { saveKey: SAVE_KEY })

await page.reload({ waitUntil: 'networkidle' })
await page.waitForSelector('[data-map-weather]', { timeout: 15000 })
await page.waitForTimeout(1400)
results.explorationReward.after = await page.evaluate((saveKey) => {
  const save = JSON.parse(localStorage.getItem(saveKey))
  return { crystals: save.inventory.evoCrystal, banner: document.body.innerText.includes('keşfi tamamlandı') }
}, SAVE_KEY)

await page.getByRole('button', { name: /Eğitmenler/ }).click({ force: true })
await page.waitForSelector('[data-explored-percent]:visible', { timeout: 10000 })
await page.getByRole('button', { name: 'Savaş', exact: true }).first().click({ force: true })
await page.waitForSelector('.move-card', { timeout: 15000 })
results.rank3 = await page.$$eval('.move-card', (cards) =>
  cards.map((card) => ({
    rank: card.getAttribute('data-rank'),
    on: card.querySelectorAll('.move-rank i.on').length,
    gold: card.classList.contains('is-rank-3'),
    border: getComputedStyle(card).borderTopColor,
    shadow: getComputedStyle(card).boxShadow.slice(0, 60),
  })),
)
await page.screenshot({ path: resolve(out, 'rank3.png') })

// 4) Pity garantisi: sayaç 9 iken çekiliş efsanevi ve sayaç 0
await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({ pulls: 9, pity: 9 })), GACHA_KEY)
await page.reload({ waitUntil: 'networkidle' })
await page.waitForSelector('[data-map-weather]', { timeout: 15000 })
await page.locator('button[title="Serbest Savaş Arenası"]').click({ force: true })
await page.waitForSelector('.move-card', { timeout: 15000 })
await openGacha()
results.pityBefore = await page.getAttribute('[data-gacha-pity]', 'data-gacha-pity')
await page.locator('[data-gacha-cost]').click()
await page.waitForSelector('[data-gacha-result]', { timeout: 10000 })
results.pityAfter = {
  pity: await page.getAttribute('[data-gacha-pity]', 'data-gacha-pity'),
  guaranteed: await page.locator('text=Garanti').count(),
  result: await page.getAttribute('[data-gacha-result]', 'data-gacha-result'),
  stored: await page.evaluate((key) => localStorage.getItem(key), GACHA_KEY),
}
await page.screenshot({ path: resolve(out, 'gacha-pity.png') })

results.errors = errors
writeFileSync(resolve(out, 'check-results.json'), JSON.stringify(results, null, 2))
console.log(JSON.stringify(results, null, 2))
await browser.close()
