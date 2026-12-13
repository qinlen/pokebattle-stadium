import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_URL ?? 'http://localhost:4173/'
const out = resolve(process.env.ARENA_OUT ?? 'artifacts/arena')
mkdirSync(out, { recursive: true })
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const browser = await chromium.launch({ executablePath: chrome, headless: true })
const report = {}

async function openArena(page) {
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.evaluate(() => localStorage.clear())
  await page.reload({ waitUntil: 'networkidle' })
  await page.getByRole('button', { name: /Serbest Savaş Arenasına Geç/ }).click()
  await page.waitForSelector('.battle-stage', { timeout: 20000 })
  await page.waitForTimeout(600)
}

// 1) Overlay konumu + gerçekleşti işareti + combo vurgusu
try {
  const page = await browser.newPage({ viewport: { width: 596, height: 849 }, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await openArena(page)

  const overlay = await page.evaluate(() => {
    const stage = document.querySelector('.battle-stage')
    const ov = document.querySelector('.chrono-overlay')
    if (!stage || !ov) return null
    const s = stage.getBoundingClientRect()
    const o = ov.getBoundingClientRect()
    const info = document.querySelector('.stage-info')?.getBoundingClientRect()
    return {
      insideStage: o.top >= s.top && o.bottom <= s.bottom && o.left >= s.left && o.right <= s.right,
      overlayTop: Math.round(o.top - s.top),
      overlayHeight: Math.round(o.height),
      stageInfoTop: info ? Math.round(info.top - s.top) : null,
      overlap: info ? o.bottom > info.top : null,
      text: ov.innerText.replace(/\n/g, ' | '),
      pointerEvents: getComputedStyle(ov).pointerEvents,
    }
  })

  let resolvedSeen = false
  let resolvedText = null
  let comboSeen = false
  const turns = []
  for (let i = 0; i < 6; i += 1) {
    const move = page.locator('.move-action').first()
    if (!(await move.count()) || await move.isDisabled()) break
    const best = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('.move-action')]
      let bestIdx = 0
      let bestPower = -1
      cards.forEach((card, idx) => {
        const m = card.textContent.match(/Güç\s*(\d+)/)
        const power = m ? Number(m[1]) : 0
        if (power > bestPower && !card.disabled) { bestPower = power; bestIdx = idx }
      })
      return bestIdx
    })
    await page.locator('.move-action').nth(best).click()
    for (let t = 0; t < 20; t += 1) {
      const state = await page.evaluate(() => ({
        resolved: document.querySelectorAll('.chrono-chip[data-resolved]').length,
        resolvedText: document.querySelector('.chrono-done')?.textContent ?? null,
        combo: document.querySelector('.battle-stage')?.classList.contains('is-combo') ?? false,
      }))
      if (state.resolved > 0 && !resolvedSeen) { resolvedSeen = true; resolvedText = state.resolvedText }
      if (state.combo) comboSeen = true
      if (state.resolved > 0 && state.combo) break
      await page.waitForTimeout(150)
    }
    turns.push(await page.evaluate(() => document.querySelector('.turn-clock span')?.textContent ?? null))
    await page.waitForTimeout(900)
  }

  await page.screenshot({ path: resolve(out, 'chrono-overlay-596.png') })
  report.overlay = overlay
  report.resolved = { seen: resolvedSeen, text: resolvedText }
  report.combo = { seen: comboSeen }
  report.turns = turns
  report.errors596 = errors
  await page.close()
} catch (error) { report.block1Error = String(error) }

// 2) 360 px kompakt şerit + taşma
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2 })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await openArena(page)
  const compact = await page.evaluate(() => {
    const ov = document.querySelector('.chrono-overlay')
    const more = document.querySelector('.chrono-more')
    const chips = [...document.querySelectorAll('.chrono-chip')]
    return {
      text: ov?.innerText.replace(/\n/g, ' | ') ?? null,
      visibleChips: chips.filter(c => c.getBoundingClientRect().width > 0).length,
      totalChips: chips.length,
      moreText: more ? more.textContent : null,
      moreVisible: more ? more.getBoundingClientRect().width > 0 : false,
      overlayOverflowX: ov ? ov.scrollWidth - ov.clientWidth : null,
      docOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }
  })
  await page.locator('.chrono-overlay').screenshot({ path: resolve(out, 'chrono-360.png') })
  await page.screenshot({ path: resolve(out, 'arena-360-phase9.png') })
  report.compact360 = compact
  report.errors360 = errors
  await page.close()
} catch (error) { report.block2Error = String(error) }

// 3) Inspector sonraki seviye önizlemesi (RPG takım inspector'ı)
try {
  const page = await browser.newPage({ viewport: { width: 596, height: 849 }, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.evaluate(() => localStorage.clear())
  await page.reload({ waitUntil: 'networkidle' })
  await page.getByRole('button', { name: /Charmander ile Maceraya Başla/ }).click()
  await page.waitForSelector('.wild-search', { timeout: 20000 })
  await page.getByRole('button', { name: /^Takım \(/ }).click()
  await page.waitForTimeout(400)
  await page.getByRole('button', { name: /İncele|Evrime Hazır/ }).first().click()
  await page.waitForSelector('[aria-label^="Detailed Inspector"]', { timeout: 10000 })
  await page.waitForTimeout(400)
  const preview = await page.evaluate(() => {
    const dialog = document.querySelector('[aria-label^="Detailed Inspector"]')
    const text = dialog?.innerText ?? ''
    const match = text.match(/Lv\.(\d+) → (\d+)([\s\S]{0,160})/)
    return { found: Boolean(match), snippet: match ? match[0].replace(/\n/g, ' | ') : null }
  })
  await page.screenshot({ path: resolve(out, 'inspector-next-level.png') })
  report.inspector = preview
  report.errorsInspector = errors
  await page.close()
} catch (error) { report.block3Error = String(error) }

// 4) Rehber "İlk 5 Dakika" sekmesi
try {
  const page = await browser.newPage({ viewport: { width: 596, height: 849 }, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await openArena(page)
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find(b => (b.getAttribute('title') ?? '').includes('Oyun Rehberi'))
    if (btn instanceof HTMLElement) btn.click()
  })
  await page.waitForTimeout(700)
  const guide = await page.evaluate(() => {
    const dialogs = [...document.querySelectorAll('[role="dialog"]')]
    const dialog = dialogs.find(d => /Rehber|Guide/i.test(d.getAttribute('aria-label') ?? '')) ?? dialogs[dialogs.length - 1]
    const text = dialog?.innerText ?? ''
    const activeTab = [...(dialog?.querySelectorAll('button') ?? [])].find(b => b.className.includes('bg-[#1D243B]'))
    return {
      activeTab: activeTab?.textContent?.trim() ?? null,
      hasHeading: text.includes('İlk 5 dakikada dört şey yeter'),
      items: ['Duruşunu seç', 'Kalkanı kır', 'Rezonans zincirini kur', 'Sıra şeridini oku'].filter(t => text.includes(t)).length,
      overflowX: dialog ? dialog.scrollWidth - dialog.clientWidth : null,
    }
  })
  await page.screenshot({ path: resolve(out, 'guide-first5.png') })
  report.guide = guide
  report.errorsGuide = errors
  await page.close()
} catch (error) { report.block4Error = String(error) }

await browser.close()
console.log(JSON.stringify(report, null, 2))
