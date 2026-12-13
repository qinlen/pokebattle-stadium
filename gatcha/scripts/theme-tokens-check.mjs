import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_URL ?? 'http://localhost:4173/'
const out = resolve(process.env.ARENA_OUT ?? 'artifacts/theme')
mkdirSync(out, { recursive: true })
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const browser = await chromium.launch({ executablePath: chrome, headless: true })
const page = await browser.newPage({ viewport: { width: 596, height: 849 }, deviceScaleFactor: 1 })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))

const MODALS = {
  starter: '[class*="max-w-4xl"]',
  pokedex: '[class*="max-w-[1160px]"]',
  guide: '[class*="max-w-5xl"]',
  settings: '[class*="max-w-xl"]',
  bag: '[class*="max-w-2xl"]',
  moveInfo: '[class*="max-w-sm"]',
}

async function measure(selector) {
  return page.evaluate((sel) => {
    const card = document.querySelector(sel)
    if (!card) return { found: false }
    const parse = (s) => (s.match(/[\d.]+/g) || []).slice(0, 3).map(Number)
    const lum = ([r, g, b]) => {
      const f = (c) => {
        const v = c / 255
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
      }
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
    }
    const ratio = (a, b) => {
      const la = lum(a)
      const lb = lum(b)
      const hi = Math.max(la, lb)
      const lo = Math.min(la, lb)
      return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100
    }
    const style = getComputedStyle(card)
    const bg = parse(style.backgroundColor)
    const fg = parse(style.color)
    const mutedEl = card.querySelector('[class*="var(--muted)"]')
    const muted = mutedEl ? parse(getComputedStyle(mutedEl).color) : null
    const rect = card.getBoundingClientRect()
    return {
      found: true,
      bg: style.backgroundColor,
      fg: style.color,
      bodyContrast: ratio(fg, bg),
      mutedContrast: muted ? ratio(muted, bg) : null,
      width: Math.round(rect.width),
      height: Math.round(rect.height),
    }
  }, selector)
}

async function setTheme(theme) {
  await page.evaluate((t) => {
    document.querySelector('.min-h-screen')?.setAttribute('data-theme', t)
  }, theme)
  await page.waitForTimeout(120)
}

async function shot(name) {
  await page.screenshot({ path: resolve(out, `${name}.png`) })
}

const report = {}

await page.goto(base, { waitUntil: 'networkidle' })
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'networkidle' })
await page.waitForSelector(MODALS.starter, { timeout: 20000 })

report.starter = { pastel: await measure(MODALS.starter) }
await shot('starter-pastel')
await setTheme('cyber')
report.starter.cyber = await measure(MODALS.starter)
await shot('starter-cyber')
await setTheme('pastel')

await page.getByRole('button', { name: /Serbest Savaş Arenasına Geç/ }).click()
await page.waitForSelector('.battle-stage', { timeout: 20000 })
await page.waitForTimeout(500)

report.realToggle = await page.evaluate(() => {
  const before = document.querySelector('.game-layout')?.getAttribute('data-theme')
  return { before }
})
await page.getByTitle('Cyber Gece Temasına Geç').click()
await page.waitForTimeout(200)
report.realToggle.after = await page.evaluate(() =>
  document.querySelector('.game-layout')?.getAttribute('data-theme'))
report.realToggle.rootAfter = await page.evaluate(() =>
  document.querySelector('.min-h-screen')?.getAttribute('data-theme'))

for (const [name, selector] of [
  ['pokedex', MODALS.pokedex],
  ['guide', MODALS.guide],
  ['settings', MODALS.settings],
]) {
  const openTitle = { pokedex: /Pokédex ·/, guide: 'Oyun Rehberi [H]', settings: 'Ayarlar & Gacha Takım Seçimi' }[name]
  await page.getByTitle(openTitle).click()
  await page.waitForSelector(selector, { timeout: 10000 })
  await page.waitForTimeout(250)
  report[name] = { cyber: await measure(selector) }
  await shot(`${name}-cyber`)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)
  if (await page.$(selector)) {
    await page.mouse.click(8, 8)
    await page.waitForTimeout(200)
  }
}

await page.getByTitle('Pastel Gündüz Temasına Geç').click()
await page.waitForTimeout(200)

for (const [name, selector] of [
  ['pokedex', MODALS.pokedex],
  ['guide', MODALS.guide],
  ['settings', MODALS.settings],
]) {
  const openTitle = { pokedex: /Pokédex ·/, guide: 'Oyun Rehberi [H]', settings: 'Ayarlar & Gacha Takım Seçimi' }[name]
  await page.getByTitle(openTitle).click()
  await page.waitForSelector(selector, { timeout: 10000 })
  await page.waitForTimeout(250)
  report[name].pastel = await measure(selector)
  await shot(`${name}-pastel`)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)
  if (await page.$(selector)) {
    await page.mouse.click(8, 8)
    await page.waitForTimeout(200)
  }
}

const inspect = page.locator('.inspect-move').first()
if (await inspect.count()) {
  await inspect.click()
  await page.waitForSelector(MODALS.moveInfo, { timeout: 10000 })
  await page.waitForTimeout(250)
  report.moveInfo = { pastel: await measure(MODALS.moveInfo) }
  await shot('moveinfo-pastel')
  await setTheme('cyber')
  report.moveInfo.cyber = await measure(MODALS.moveInfo)
  await shot('moveinfo-cyber')
  await setTheme('pastel')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)
}

try {
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.waitForSelector(MODALS.starter, { timeout: 20000 })
  await page.getByRole('button', { name: /ile Maceraya Başla/ }).click()
  await page.waitForSelector('.world-layout, .map-stage', { timeout: 20000 })
  await page.waitForTimeout(500)
  await page.getByTitle(/Çanta \[B\]/).click()
  await page.waitForSelector(MODALS.bag, { timeout: 10000 })
  await page.waitForTimeout(250)
  report.bag = { pastel: await measure(MODALS.bag) }
  await shot('bag-pastel')
  await setTheme('cyber')
  report.bag.cyber = await measure(MODALS.bag)
  await shot('bag-cyber')
} catch (error) {
  report.bag = { error: String(error).slice(0, 200) }
}

report.errors = errors
console.log(JSON.stringify(report, null, 2))
await browser.close()
