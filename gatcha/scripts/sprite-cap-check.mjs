import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_DEV_URL ?? 'http://localhost:5173/'
const out = resolve(process.env.ARENA_OUT ?? 'artifacts/sprite-cap')
mkdirSync(out, { recursive: true })
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const browser = await chromium.launch({ executablePath: chrome, headless: true })
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
await page.addInitScript(() => {
  window.__spriteFailures = []
  const t0 = performance.now()
  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      const nodes = mutation.type === 'attributes'
        ? [mutation.target]
        : [...mutation.addedNodes].flatMap((node) => (node.querySelectorAll ? [node, ...node.querySelectorAll('[data-sprite-state]')] : []))
      for (const node of nodes) {
        if (node.getAttribute?.('data-sprite-state') === 'failed') {
          window.__spriteFailures.push([Math.round(performance.now() - t0), node.getAttribute('title')])
        }
      }
    }
  }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-sprite-state'] })
})

await page.goto(base, { waitUntil: 'networkidle' })
await page.getByRole('button', { name: /Serbest Savaş Arenasına Geç/ }).click()
await page.waitForSelector('.move-card', { timeout: 15000 })
const tips = page.getByRole('button', { name: 'Anladım' })
if (await tips.count()) await tips.first().click()

const turns = Number(process.env.TURNS ?? 6)
for (let index = 0; index < turns; index += 1) {
  const cards = await page.$$('.move-card:not([disabled])')
  if (cards.length) await cards[index % cards.length].click({ force: true }).catch(() => {})
  await page.waitForTimeout(2500)
}
await page.waitForTimeout(12000)

const result = {
  failures: await page.evaluate(() => window.__spriteFailures),
  failedNow: await page.$$eval('[data-sprite-state="failed"]', (nodes) => nodes.map((node) => node.getAttribute('title'))),
  readyNow: await page.$$eval('[data-sprite-state="ready"]', (nodes) => nodes.length),
  battleSprites: await page.$$eval('img[data-sprite-state="ready"].sprite-breathe', (nodes) =>
    nodes.map((node) => {
      let opacity = 1
      for (let el = node; el; el = el.parentElement) opacity *= Number(getComputedStyle(el).opacity)
      return { alt: node.alt, opacity: Number(opacity.toFixed(2)), width: Math.round(node.getBoundingClientRect().width) }
    }),
  ),
  errors,
}
await page.screenshot({ path: resolve(out, 'battle-after-idle.png') })
writeFileSync(resolve(out, 'check-results.json'), JSON.stringify(result, null, 2))
console.log(JSON.stringify(result, null, 2))
await browser.close()
if (result.failures.length || result.failedNow.length || errors.length) process.exit(1)
