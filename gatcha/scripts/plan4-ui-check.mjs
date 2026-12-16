import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_DEV_URL ?? 'http://localhost:5173/'
const out = resolve(process.env.ARENA_OUT ?? 'artifacts/plan4')
mkdirSync(out, { recursive: true })
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const browser = await chromium.launch({ executablePath: chrome, headless: true })
const errors = []

async function openMap(page) {
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(`${base}?qa=1&plan4=1&mapdebug=1`, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: /Maceraya Başla/ }).click()
  await page.waitForSelector('.map-window', { timeout: 15000 })
  await page.waitForTimeout(1200)
}

async function gotoRegion(page, name) {
  await page.locator('.region-name').click()
  await page.waitForSelector('.region-menu', { timeout: 5000 })
  await page.locator('.region-menu button', { hasText: name }).first().click()
  await page.waitForTimeout(1400)
}

async function readBanner(page) {
  return page.evaluate(() => {
    const banner = document.querySelector('[data-event-phase]')
    return banner
      ? {
          phase: banner.getAttribute('data-event-phase'),
          kind: banner.getAttribute('data-event-kind'),
          remaining: Number(banner.getAttribute('data-event-remaining')),
          label: banner.querySelector('.map-event-phase')?.textContent ?? null,
          text: banner.querySelector('.map-event-text')?.textContent ?? null,
        }
      : null
  })
}

const mapPage = await browser.newPage({ viewport: { width: 1280, height: 900 } })
await openMap(mapPage)
const verdantBanner = await readBanner(mapPage)
await mapPage.screenshot({ path: resolve(out, 'map-event.png') })

await gotoRegion(mapPage, 'Azure')
const azureBanner = await readBanner(mapPage)
const azureIce = await mapPage.evaluate(() => {
  const ice = document.querySelector('[data-ice-count]')
  return {
    iceCount: ice?.getAttribute('data-ice-count') ?? null,
    iceTiles: document.querySelectorAll('[data-ice-tile]').length,
    region: document.querySelector('[data-stage]')?.getAttribute('data-stage') ?? null,
  }
})
await mapPage.screenshot({ path: resolve(out, 'azure-ice.png') })

await mapPage.getByRole('button', { name: 'Vahşi Pokémon Ara' }).click({ force: true })
await mapPage.waitForSelector('.move-card', { timeout: 15000 })
await mapPage.waitForTimeout(900)
const mirror = await mapPage.evaluate(() => {
  const chip = document.querySelector('[data-mirror-phase]')
  return {
    phase: chip?.getAttribute('data-mirror-phase') ?? null,
    move: chip?.getAttribute('data-mirror-move') ?? null,
    text: chip?.textContent ?? null,
    giantChip: document.querySelector('[data-giant-part]')?.getAttribute('data-giant-part') ?? null,
  }
})
await mapPage.screenshot({ path: resolve(out, 'battle-mirror.png') })

const giantPage = await browser.newPage({ viewport: { width: 1280, height: 900 } })
await openMap(giantPage)
await gotoRegion(giantPage, 'Obsidian')
const obsidianBanner = await readBanner(giantPage)
await giantPage.getByRole('button', { name: 'Vahşi Pokémon Ara' }).click({ force: true })
await giantPage.waitForSelector('.move-card', { timeout: 15000 })
await giantPage.waitForTimeout(900)

const giantBefore = await giantPage.evaluate(() => {
  const chip = document.querySelector('[data-giant-part]')
  return {
    part: chip?.getAttribute('data-giant-part') ?? null,
    prep: chip?.getAttribute('data-giant-prep') ?? null,
    bonus: chip?.getAttribute('data-giant-bonus') ?? null,
    buttons: [...document.querySelectorAll('[data-giant-part-btn]')].map((b) => ({
      part: b.getAttribute('data-giant-part-btn'),
      pressed: b.getAttribute('aria-pressed'),
      label: b.querySelector('.giant-part-label')?.textContent ?? null,
    })),
  }
})

let giantAfter = null
const armorBtn = giantPage.locator('[data-giant-part-btn="armor"]')
if (await armorBtn.count()) {
  await armorBtn.click({ force: true })
  await giantPage.waitForTimeout(400)
  giantAfter = await giantPage.evaluate(() => ({
    target: document.querySelector('[data-giant-target]')?.getAttribute('data-giant-target') ?? null,
    pressed: [...document.querySelectorAll('[data-giant-part-btn]')].map((b) => ({
      part: b.getAttribute('data-giant-part-btn'),
      pressed: b.getAttribute('aria-pressed'),
    })),
  }))
}
await giantPage.screenshot({ path: resolve(out, 'battle-giant.png') })

const result = {
  verdantBanner,
  azureBanner,
  azureIce,
  mirror,
  obsidianBanner,
  giantBefore,
  giantAfter,
  errors,
}
writeFileSync(resolve(out, 'ui-check-results.json'), JSON.stringify(result, null, 2))
console.log(JSON.stringify(result, null, 2))
await browser.close()
