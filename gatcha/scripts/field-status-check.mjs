import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_URL ?? 'http://localhost:4173/'
const out = resolve(process.env.ARENA_OUT ?? 'artifacts/field-status-fix')
mkdirSync(out, { recursive: true })
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const SAVE_KEY = 'pokebattle_rpg_save_v3'
const browser = await chromium.launch({ executablePath: chrome, headless: true })
const errors = []
const report = { errors, themes: {} }

for (const theme of ['pastel', 'cyber']) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' })
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  page.on('pageerror', (err) => errors.push(`${theme}: ${err.message}`))
  await page.addInitScript((t) => localStorage.setItem('pokebattle.theme', t), theme)

  await page.goto(base, { waitUntil: 'networkidle' })
  await page.locator('.starter-content details summary').first().click()
  await page.locator('input[placeholder="Eğitmen Adı"]').fill(`QA ${theme}`)
  await page.locator('[data-avatar="pikachu"]').click()
  await page.getByRole('button', { name: /ile Maceraya Başla/ }).click()
  await page.waitForSelector('.map-window', { timeout: 15000 })

  await page.waitForFunction((key) => Boolean(JSON.parse(localStorage.getItem(key) ?? '{}').party?.length), SAVE_KEY)
  await page.addInitScript((key) => {
    if (sessionStorage.getItem('qa-egg-seeded')) return
    const save = JSON.parse(localStorage.getItem(key) ?? '{}')
    save.eggs = [{
      id: 'qa-egg-1',
      regionId: 'verdant-meadow',
      variant: 'meadow',
      speciesId: 'bulbasaur',
      stepsRequired: 120,
      stepsDone: 119,
      acquiredAt: Date.now(),
    }]
    localStorage.setItem(key, JSON.stringify(save))
    sessionStorage.setItem('qa-egg-seeded', '1')
  }, SAVE_KEY)

  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('.map-window', { timeout: 15000 })
  await page.waitForTimeout(500)

  const styles = await page.evaluate(() => {
    const pick = (sel) => {
      const el = document.querySelector(sel)
      if (!el) return null
      const cs = getComputedStyle(el)
      return {
        text: el.textContent?.trim(),
        color: cs.color,
        backgroundColor: cs.backgroundColor,
        backgroundImage: cs.backgroundImage,
        borderColor: cs.borderColor,
      }
    }
    return {
      egg: pick('[data-egg-progress-banner]'),
      outbreak: pick('[data-outbreak-banner]'),
    }
  })

  console.log(`[${theme}] styles:`, JSON.stringify(styles))
  assert(styles.egg, 'Kuluçka bannerı görünmeli')
  if (styles.outbreak) {
    assert.notEqual(styles.outbreak.backgroundImage, 'none', 'Sürü Akını arka plan gradyanı dolu olmalı')
    assert.equal(styles.outbreak.color, 'rgb(255, 249, 233)', 'Sürü Akını açık metin renginde olmalı')
  }

  const box = await page.locator('.field-status').boundingBox()
  if (box) {
    await page.screenshot({
      path: resolve(out, `${theme}-status.png`),
      clip: {
        x: Math.max(0, box.x - 40),
        y: Math.max(0, box.y - 30),
        width: Math.min(1366 - Math.max(0, box.x - 40), box.width + 80),
        height: Math.min(768 - Math.max(0, box.y - 30), box.height + 60),
      },
    })
  }
  await page.screenshot({ path: resolve(out, `${theme}-map.png`) })
  report.themes[theme] = styles
  await context.close()
}

await browser.close()
writeFileSync(resolve(out, 'report.json'), JSON.stringify(report, null, 2))
if (errors.length) process.exit(1)
