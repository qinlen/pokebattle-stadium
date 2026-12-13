import { existsSync } from 'node:fs'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_URL ?? 'http://localhost:4173/'
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const browser = await chromium.launch({ executablePath: chrome, headless: true })
const page = await browser.newPage({ viewport: { width: 596, height: 849 }, deviceScaleFactor: 1 })
page.setDefaultTimeout(20000)

await page.goto(base, { waitUntil: 'networkidle' })
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'networkidle' })
await page.getByRole('button', { name: /Serbest Savaş Arenasına Geç/ }).click()
await page.waitForSelector('.stance-slot')

const read = () => page.evaluate(() => {
  const slot = document.querySelector('.stance-slot')
  const buttons = [...slot.querySelectorAll('button')].map(b => ({
    label: b.textContent.trim(),
    active: /text-white/.test(b.className),
  }))
  return {
    buttons,
    field: slot.innerText.replace(/\n/g, ' | '),
    chrono: document.querySelector('.chrono-slots')?.textContent?.trim() ?? null,
  }
})

const before = await read()
await page.locator('.stance-slot button', { hasText: 'Savunma' }).click()
await page.waitForTimeout(400)
const afterGuard = await read()
await page.locator('.stance-slot button', { hasText: 'Hız' }).click()
await page.waitForTimeout(400)
const afterSpeed = await read()
const weatherBtn = page.locator('.stance-slot button').last()
await weatherBtn.click()
await page.waitForTimeout(400)
const afterWeather = await read()

await browser.close()
console.log(JSON.stringify({ before, afterGuard, afterSpeed, afterWeather }, null, 2))
