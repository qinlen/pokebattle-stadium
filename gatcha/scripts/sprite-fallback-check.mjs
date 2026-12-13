import { existsSync } from 'node:fs'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_DEV_URL ?? 'http://localhost:5173/'
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const browser = await chromium.launch({ executablePath: chrome, headless: true })

async function run(mode) {
  const page = await browser.newPage({ viewport: { width: 596, height: 849 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))

  if (mode === 'hang') {
    await page.route('**/raw.githubusercontent.com/**', () => new Promise(() => {}))
  } else if (mode === 'abort') {
    await page.route('**/raw.githubusercontent.com/**', (route) => route.abort())
  }

  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await page.evaluate(() => localStorage.clear())
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: /Serbest Savaş Arenasına Geç/ }).click()
  await page.waitForSelector('.battle-stage', { timeout: 25000 })

  const read = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('.battle-stage [data-sprite-state]')].map((el) => ({
        state: el.dataset.spriteState,
        src: el.tagName === 'IMG' ? el.currentSrc.slice(-40) : null,
      })),
    )

  const marks = []
  for (const ms of [0, 900, 2600, 4200]) {
    if (ms) await page.waitForTimeout(ms - (marks.at(-1)?.at ?? 0))
    marks.push({ at: ms, sprites: await read() })
  }
  await page.screenshot({ path: `artifacts/vfx/sprite-${mode}.png` })
  await page.close()
  return { mode, marks, errors }
}

const results = []
for (const mode of ['hang', 'abort']) results.push(await run(mode))
console.log(JSON.stringify(results, null, 2))
await browser.close()
