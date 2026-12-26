import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const baseUrl = process.env.CHECK_URL ?? 'http://127.0.0.1:4173/'
const outDir = resolve('docs/devlog-assets/v0.52')
mkdirSync(outDir, { recursive: true })

const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const SAVE_KEY = 'pokebattle_rpg_save_v3'
const OUTBREAK_WINDOW_MS = 30 * 60_000
const currentSlot = Math.floor(Date.now() / OUTBREAK_WINDOW_MS)

const consoleErrors = []
const pageErrors = []
const checks = {}

const browser = await chromium.launch({ executablePath: chrome, headless: true })
try {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  page.setDefaultTimeout(15000)
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
  page.on('pageerror', (e) => pageErrors.push(e.message))

  await page.addInitScript(() => {
    if (sessionStorage.getItem('qa-init-pastel')) return
    sessionStorage.setItem('qa-init-pastel', '1')
    localStorage.setItem('pokebattle.theme', 'pastel')
  })
  await page.goto(baseUrl, { waitUntil: 'networkidle' })

  // Start as fresh guest trainer via TitleScreen -> StarterLab
  await page.waitForSelector('[data-title-screen]', { timeout: 15000 })
  await page.click('[data-play-guest]')
  await page.waitForSelector('[data-trainer-name-input]', { timeout: 15000 })
  await page.fill('[data-trainer-name-input]', 'SürüTest52')
  const avatarBtn = page.locator('[data-avatar="pikachu"]')
  if (await avatarBtn.isVisible().catch(() => false)) {
    await avatarBtn.click()
  }
  await page.waitForSelector('[data-start-ready="true"]', { timeout: 8000 })
  await page.locator('button[aria-label*="Maceraya Başla"]').click()
  await page.waitForSelector('.map-window', { timeout: 15000 })
  await page.waitForSelector('[data-outbreak-banner]', { timeout: 10000 })
  await page.waitForTimeout(400)

  // 1) Active outbreak 10/10 — Pastel
  const activeText = (await page.locator('[data-outbreak-banner]').textContent())?.trim() ?? ''
  assert.match(activeText, /10\/10/, `Expected 10/10 on initial outbreak banner, got: ${activeText}`)
  assert.match(activeText, /×3 Shiny/, `Expected ×3 Shiny on initial outbreak banner, got: ${activeText}`)
  assert.match(activeText, /\d{2}:\d{2}/, `Expected MM:SS countdown on initial outbreak banner, got: ${activeText}`)
  checks.initialBanner = activeText
  await page.screenshot({ path: resolve(outDir, 'outbreak-active-pastel.png'), fullPage: false })

  const reloadToMap = async () => {
    await page.reload({ waitUntil: 'networkidle' })
    const isTitle = await page.locator('[data-title-screen]').isVisible({ timeout: 3000 }).catch(() => false)
    if (isTitle) {
      await page.click('[data-play-guest]')
    }
    await page.waitForSelector('.map-window', { timeout: 15000 })
  }

  // 2) Active outbreak 10/10 — Cyber
  await page.addInitScript(() => {
    if (sessionStorage.getItem('qa-init-cyber')) return
    sessionStorage.setItem('qa-init-cyber', '1')
    localStorage.setItem('pokebattle.theme', 'cyber')
  })
  await reloadToMap()
  await page.waitForSelector('[data-outbreak-banner]', { timeout: 15000 })
  await page.waitForTimeout(350)
  await page.screenshot({ path: resolve(outDir, 'outbreak-active-cyber.png'), fullPage: false })

  // 3) Click outbreak -> flee -> verify 9/10 and penalty banner
  await page.locator('[data-outbreak-banner]').click()
  await page.getByRole('button', { name: /^Kaç$/ }).waitFor({ state: 'visible', timeout: 15000 })
  await page.getByRole('button', { name: /^Kaç$/ }).click()
  await page.waitForSelector('.map-window', { timeout: 15000 })
  await page.waitForTimeout(350)

  const afterFleeText = (await page.locator('[data-outbreak-banner]').textContent())?.trim() ?? ''
  assert.match(afterFleeText, /9\/10/, `Expected 9/10 after fleeing outbreak, got: ${afterFleeText}`)
  const savedAfterFlee = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}').outbreakProgress, SAVE_KEY)
  assert.equal(savedAfterFlee?.remaining, 9, `Expected saved remaining=9, got ${JSON.stringify(savedAfterFlee)}`)
  assert.equal(savedAfterFlee?.fled, 1, `Expected saved fled=1, got ${JSON.stringify(savedAfterFlee)}`)
  assert.equal(savedAfterFlee?.chain, 0, `Expected saved chain=0, got ${JSON.stringify(savedAfterFlee)}`)
  const toastAfterFlee = (await page.locator('.field-toast').textContent())?.trim() ?? ''
  assert.match(toastAfterFlee, /Sürüden kaçtın/, `Expected flee penalty notice on map, got: ${toastAfterFlee}`)
  checks.toastAfterFlee = toastAfterFlee
  checks.afterFleeBanner = afterFleeText
  checks.savedAfterFlee = savedAfterFlee

  // 4) Chain 6 (4/10 · ×6 Shiny · Zincir ×6) — Pastel
  await page.addInitScript(({ key, slot }) => {
    if (sessionStorage.getItem('qa-seed-chain')) return
    sessionStorage.setItem('qa-seed-chain', '1')
    localStorage.setItem('pokebattle.theme', 'pastel')
    const save = JSON.parse(localStorage.getItem(key) ?? '{}')
    save.outbreakProgress = { slot, remaining: 4, chain: 6, fled: 0 }
    localStorage.setItem(key, JSON.stringify(save))
  }, { key: SAVE_KEY, slot: currentSlot })
  await reloadToMap()
  await page.waitForSelector('[data-outbreak-banner]', { timeout: 15000 })
  await page.waitForTimeout(350)

  const chainText = (await page.locator('[data-outbreak-banner]').textContent())?.trim() ?? ''
  assert.match(chainText, /4\/10/, `Expected 4/10 in chain banner, got: ${chainText}`)
  assert.match(chainText, /×6 Shiny/, `Expected ×6 Shiny in chain banner, got: ${chainText}`)
  assert.match(chainText, /Zincir ×6/, `Expected Zincir ×6 in chain banner, got: ${chainText}`)
  assert.match(chainText, /\d{2}:\d{2}/, `Expected MM:SS countdown on chain banner, got: ${chainText}`)
  checks.chainBanner = chainText
  await page.screenshot({ path: resolve(outDir, 'outbreak-chain-pastel.png'), fullPage: false })

  // 5) Fleeing from chain 6 -> drops to 3/10, resets chain, shows chain-reset notice
  await page.locator('[data-outbreak-banner]').click()
  await page.getByRole('button', { name: /^Kaç$/ }).waitFor({ state: 'visible', timeout: 15000 })
  await page.getByRole('button', { name: /^Kaç$/ }).click()
  await page.waitForSelector('.map-window', { timeout: 15000 })
  await page.waitForTimeout(350)

  const afterChainFlee = (await page.locator('[data-outbreak-banner]').textContent())?.trim() ?? ''
  assert.match(afterChainFlee, /3\/10/, `Expected 3/10 after chain flee, got: ${afterChainFlee}`)
  assert.match(afterChainFlee, /×3 Shiny/, `Expected ×3 Shiny after chain reset, got: ${afterChainFlee}`)
  assert.doesNotMatch(afterChainFlee, /Zincir/, `Chain label should clear after flee, got: ${afterChainFlee}`)
  const toastAfterChainFlee = (await page.locator('.field-toast').textContent())?.trim() ?? ''
  assert.match(toastAfterChainFlee, /sürü zinciri sıfırlandı/i, `Expected chain-reset message after fleeing, got: ${toastAfterChainFlee}`)
  checks.toastAfterChainFlee = toastAfterChainFlee
  checks.afterChainFleeBanner = afterChainFlee

  // 6) Dispersed 0/10 — Cyber
  await page.addInitScript(({ key, slot }) => {
    if (sessionStorage.getItem('qa-seed-dispersed')) return
    sessionStorage.setItem('qa-seed-dispersed', '1')
    localStorage.setItem('pokebattle.theme', 'cyber')
    const save = JSON.parse(localStorage.getItem(key) ?? '{}')
    save.outbreakProgress = { slot, remaining: 0, chain: 0, fled: 2 }
    localStorage.setItem(key, JSON.stringify(save))
  }, { key: SAVE_KEY, slot: currentSlot })
  await reloadToMap()
  await page.waitForSelector('[data-outbreak-dispersed]', { timeout: 15000 })
  await page.waitForTimeout(350)

  const dispersedText = (await page.locator('[data-outbreak-dispersed]').textContent())?.trim() ?? ''
  assert.match(dispersedText, /0\/10/, `Expected 0/10 on dispersed chip, got: ${dispersedText}`)
  assert.match(dispersedText, /Sürü dağıldı/i, `Expected Sürü dağıldı text, got: ${dispersedText}`)
  assert.match(dispersedText, /\d{2}:\d{2}/, `Expected MM:SS countdown on dispersed chip, got: ${dispersedText}`)
  checks.dispersedText = dispersedText
  await page.screenshot({ path: resolve(outDir, 'outbreak-dispersed-cyber.png'), fullPage: false })

  await ctx.close()

  assert.equal(consoleErrors.length, 0, `Console errors: ${consoleErrors.join('; ')}`)
  assert.equal(pageErrors.length, 0, `Page errors: ${pageErrors.join('; ')}`)
  console.log(JSON.stringify({ ok: true, checks, consoleErrors, pageErrors }, null, 2))
} finally {
  await browser.close()
}
