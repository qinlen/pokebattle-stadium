import { existsSync } from 'node:fs'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_URL ?? 'http://127.0.0.1:5173/'
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const browser = await chromium.launch({ executablePath: chrome, headless: true })

const readState = () => {
  const cards = document.querySelector('.move-cards')
  let phase = null
  if (cards) {
    const key = Object.keys(cards).find(k => k.startsWith('__reactFiber$'))
    let fiber = cards[key]
    while (fiber) {
      if (fiber.memoizedProps && 'phase' in fiber.memoizedProps) { phase = fiber.memoizedProps.phase; break }
      fiber = fiber.return
    }
  }
  const prompt = document.querySelector('.battle-prompt')?.textContent?.trim() ?? null
  let promptProp = null
  if (cards) {
    const key = Object.keys(cards).find(k => k.startsWith('__reactFiber$'))
    let fiber = cards[key]
    while (fiber) {
      if (fiber.memoizedProps && 'promptText' in fiber.memoizedProps) { promptProp = fiber.memoizedProps.promptText; break }
      fiber = fiber.return
    }
  }
  const turn = (document.body.innerText.match(/TUR (\d+)/) ?? [])[1] ?? null
  let lastLog = null
  if (cards) {
    const key = Object.keys(cards).find(k => k.startsWith('__reactFiber$'))
    let fiber = cards[key]
    while (fiber) {
      const logs = fiber.memoizedProps?.logs
      if (Array.isArray(logs) && logs.length) { lastLog = logs[logs.length - 1].text; break }
      fiber = fiber.return
    }
  }
  return { phase, prompt, promptProp, turn, lastLog }
}

async function openArena(page) {
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.evaluate(() => localStorage.clear())
  await page.reload({ waitUntil: 'networkidle' })
  await page.getByRole('button', { name: /Serbest Savaş Arenasına Geç/ }).click()
  await page.waitForSelector('.move-cards', { timeout: 15000 })
  await page.waitForTimeout(800)
}

const results = {}

// 0) Taban: yamasız tıklama turu başlatıyor mu?
{
  const page = await browser.newPage({ viewport: { width: 320, height: 568 } })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await openArena(page)
  await page.locator('.move-card .move-action').first().click()
  await page.waitForTimeout(250)
  const during = await page.evaluate(readState)
  results.baseline = { during, errors }
  await page.close()
}

// 1) Bekçi yolu: 15 sn'lik zamanlayıcıyı 0'a çekip tur kilidinin açıldığını doğrula.
{
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await openArena(page)
  await page.evaluate(() => {
    const orig = window.setTimeout
    window.setTimeout = (fn, ms, ...rest) => orig(fn, ms === 15000 ? 0 : ms * 100, ...rest)
  })
  const before = await page.evaluate(readState)
  await page.locator('.move-card .move-action').first().click()
  await page.waitForTimeout(250)
  const during = await page.evaluate(readState)
  await page.waitForTimeout(1600)
  const after = await page.evaluate(readState)
  const logText = await page.evaluate(() => document.querySelector('.battle-log, .log-list')?.innerText?.slice(0, 300) ?? null)
  const bodyHasMessage = await page.evaluate(() => document.body.innerText.includes('savaş kilidi açıldı'))
  results.watchdog = { before, during, after, logText, bodyHasMessage, errors }
  await page.close()
}

// 2) Normal tur: bekçi karışmadan tur ilerlemeli.
{
  const page = await browser.newPage({ viewport: { width: 320, height: 568 } })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await openArena(page)
  const before = await page.evaluate(readState)
  await page.locator('.move-card .move-action').first().click()
  await page.waitForTimeout(7000)
  const after = await page.evaluate(readState)
  results.normalTurn = { before, after, errors }
  await page.close()
}

await browser.close()
console.log(JSON.stringify(results, null, 2))
