import { existsSync } from 'node:fs'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_URL ?? 'http://127.0.0.1:5173/'
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const browser = await chromium.launch({ executablePath: chrome, headless: true })
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
const errors = []
page.on('pageerror', e => errors.push(e.message))
const out = {}

await page.goto(base, { waitUntil: 'networkidle' })
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'networkidle' })

// --- Özellik 1: savaş özeti ---
await page.getByRole('button', { name: /Serbest Savaş Arenasına Geç/ }).click()
await page.waitForSelector('.move-cards', { timeout: 15000 })
for (let i = 0; i < 70; i++) {
  if (await page.locator('[data-replay-open]').count()) break
  const phase = await page.evaluate(() => {
    const cards = document.querySelector('.move-cards')
    if (!cards) return 'no-cards'
    const key = Object.keys(cards).find(k => k.startsWith('__reactFiber$'))
    let fiber = cards[key]
    while (fiber) {
      if (fiber.memoizedProps && 'phase' in fiber.memoizedProps) return fiber.memoizedProps.phase
      fiber = fiber.return
    }
    return 'unknown'
  })
  if (phase === 'FORCE_SWITCH') {
    const swap = page.locator('.battle-side button:not([disabled])')
      .filter({ hasText: /Girafarig|Tentacool|Porygon|Charmander|Squirtle|Bulbasaur/ }).first()
    if (await swap.count()) await swap.click().catch(() => {})
    await page.waitForTimeout(1200)
    continue
  }
  const best = await page.locator('.move-card').evaluateAll(cards => {
    let bestIndex = -1
    let bestDamage = -1
    cards.forEach((card, index) => {
      const button = card.querySelector('.move-action')
      if (!button || button.disabled) return
      const match = /(\d+)\s*[–-]\s*(\d+)\s*HP/.exec(card.textContent || '')
      const damage = match ? Number(match[2]) : 0
      if (damage > bestDamage) { bestDamage = damage; bestIndex = index }
    })
    return bestIndex
  })
  if (best < 0) { await page.waitForTimeout(700); continue }
  await page.locator('.move-card').nth(best).locator('.move-action').click().catch(() => {})
  await page.waitForTimeout(1300)
}
const replayButton = page.locator('[data-replay-open]')
out.replayButtonVisible = await replayButton.isVisible().catch(() => false)
out.battlePhase = await page.evaluate(() => {
  const cards = document.querySelector('.move-cards')
  if (!cards) return 'no-cards'
  const key = Object.keys(cards).find(k => k.startsWith('__reactFiber$'))
  let fiber = cards[key]
  while (fiber) {
    if (fiber.memoizedProps && 'phase' in fiber.memoizedProps) return fiber.memoizedProps.phase
    fiber = fiber.return
  }
  return 'unknown'
})
out.battleTail = (await page.locator('body').innerText()).slice(0, 120)
if (out.battlePhase === 'FORCE_SWITCH') {
  out.switchButtons = await page.locator('.move-cards button').evaluateAll(list => list.map(b => ({
    cls: b.className.slice(0, 30), disabled: b.disabled, text: (b.textContent || '').trim().slice(0, 18),
  })))
}
if (out.replayButtonVisible) {
  await replayButton.click()
  await page.waitForSelector('[data-replay-beat]', { timeout: 5000 })
  out.replayFirstBeat = await page.locator('[data-replay-beat]').getAttribute('data-replay-beat')
  out.replayText = (await page.locator('[role=dialog][aria-label="Savaş özeti"]').innerText()).slice(0, 160)
  await page.screenshot({ path: 'artifacts/arena-viewport/replay.png' })
  await page.waitForTimeout(1700)
  out.replayIndexAdvanced = await page.locator('[data-replay-index]').getAttribute('data-replay-index')
  await page.getByRole('button', { name: 'Özeti bitir' }).click()
  await page.waitForTimeout(400)
  await page.getByRole('button', { name: 'Kapat', exact: true }).click()
  await page.waitForTimeout(400)
  out.replayClosed = (await page.locator('[data-replay-beat]').count()) === 0
}

// --- Özellik 2: Kader İpliği ---
try {
  await page.getByRole('button', { name: 'Arena hazırlığı' }).click({ timeout: 8000 })
} catch {
  out.arenaButtonMissing = (await page.locator('body').innerText()).slice(0, 200)
  out.arenaButtons = await page.locator('button[aria-label]').evaluateAll(list => list.map(b => b.getAttribute('aria-label')))
}
if (!out.arenaButtonMissing) {
await page.waitForSelector('[data-gacha-thread]', { timeout: 8000 })
out.threadPity = await page.locator('[data-gacha-thread]').getAttribute('data-gacha-thread')
out.threadKnots = await page.locator('[data-gacha-thread] span').count()
out.threadLabel = (await page.locator('[data-gacha-thread] p').innerText()).trim()
await page.locator('[data-gacha-pin]').selectOption('Fire')
await page.waitForTimeout(300)
out.pinAfterSelect = await page.locator('[data-gacha-pin]').inputValue()
out.pinStored = await page.evaluate(() => JSON.parse(localStorage.getItem('pokebattle.gacha.v1') || '{}').pinnedType ?? null)
out.threadLabelPinned = (await page.locator('[data-gacha-thread] p').innerText()).trim()
await page.screenshot({ path: 'artifacts/arena-viewport/gacha-thread.png' })
await page.reload({ waitUntil: 'networkidle' })
out.pinAfterReload = await page.evaluate(() => JSON.parse(localStorage.getItem('pokebattle.gacha.v1') || '{}').pinnedType ?? null)
}

// --- Özellik 3: kayıt yedekleri ---
try {
await page.evaluate(() => localStorage.removeItem('pokebattle.snapshots.v1'))
await page.reload({ waitUntil: 'networkidle' })
await page.getByRole('button', { name: /Charmander ile Maceraya/ }).click()
await page.waitForSelector('.world-main', { timeout: 15000 })
await page.waitForTimeout(1600)
await page.keyboard.down('ArrowDown')
await page.waitForTimeout(900)
await page.keyboard.up('ArrowDown')
await page.waitForTimeout(1400)
await page.getByRole('button', { name: 'Menü', exact: true }).click({ timeout: 8000 })
await page.waitForSelector('[aria-label="Macera menüsü"]', { timeout: 8000 })
await page.getByRole('button', { name: 'Ayarlar' }).first().click()
await page.waitForSelector('[role=dialog][aria-labelledby="settings-title"]', { timeout: 8000 })
out.snapshotCountBefore = await page.locator('[data-snapshot-count]').count()
await page.locator('[aria-labelledby="settings-title"] summary').click()
await page.locator('[data-export-save]').click()
await page.waitForTimeout(300)
const code = await page.locator('[data-save-code]').inputValue()
out.exportCodeLength = code.length
out.exportCodePrefix = code.slice(0, 12)
await page.locator('[data-save-code]').fill('bozuk-kod')
await page.locator('[data-import-save]').click()
await page.waitForTimeout(300)
out.importError = (await page.locator('[role=alert]').innerText().catch(() => null))?.trim() ?? null
await page.screenshot({ path: 'artifacts/arena-viewport/save-tools.png' })
} catch (error) {
  out.feature3Error = String(error).slice(0, 220)
}

out.errors = errors
await browser.close()
console.log(JSON.stringify(out, null, 2))
