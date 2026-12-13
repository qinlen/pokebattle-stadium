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
const page = await browser.newPage({ viewport: { width: 596, height: 849 }, deviceScaleFactor: 1 })
const errors = []
page.on('pageerror', e => errors.push(e.message))
page.setDefaultTimeout(20000)

const dialog = page.locator('[role="dialog"][aria-label="Seviye atlama özeti"]')
const patchXp = () => page.evaluate(() => {
  const key = 'pokebattle_rpg_save_v3'
  const save = JSON.parse(localStorage.getItem(key))
  const mon = save.party[0]
  const targetLevel = 20
  // Oyunun stat formülü: core = floor(((2*base + 31 + 21) * level) / 100)
  const baseOf = (stat, level, isHp) => {
    const core = isHp ? stat - level - 10 : stat - 5
    return Math.max(1, Math.round((100 * core / level - 52) / 2))
  }
  const statAt = (base, level, isHp) => {
    const core = Math.floor(((2 * base + 31 + 21) * level) / 100)
    return isHp ? core + level + 10 : core + 5
  }
  const bases = {
    hp: baseOf(mon.maxHp, mon.level, true),
    atk: baseOf(mon.stats.atk, mon.level, false),
    def: baseOf(mon.stats.def, mon.level, false),
    spa: baseOf(mon.stats.spa, mon.level, false),
    spd: baseOf(mon.stats.spd, mon.level, false),
    spe: baseOf(mon.stats.spe, mon.level, false),
  }
  mon.level = targetLevel
  mon.maxHp = statAt(bases.hp, targetLevel, true)
  mon.currentHp = mon.maxHp
  mon.fainted = false
  mon.stats = {
    atk: statAt(bases.atk, targetLevel, false),
    def: statAt(bases.def, targetLevel, false),
    spa: statAt(bases.spa, targetLevel, false),
    spd: statAt(bases.spd, targetLevel, false),
    spe: statAt(bases.spe, targetLevel, false),
  }
  mon.nextLevelXp = Math.round(40 + 8 * targetLevel + 0.25 * targetLevel * targetLevel)
  mon.xp = mon.nextLevelXp - 1
  localStorage.setItem(key, JSON.stringify(save))
  return { level: mon.level, xp: mon.xp, nextLevelXp: mon.nextLevelXp, maxHp: mon.maxHp, stats: mon.stats }
})

await page.goto(base, { waitUntil: 'networkidle' })
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'networkidle' })
await page.getByRole('button', { name: /Charmander ile Maceraya Başla/ }).click()
await page.waitForSelector('.wild-search', { timeout: 20000 })

const patched = await patchXp()
await page.reload({ waitUntil: 'networkidle' })
await page.waitForSelector('.wild-search', { timeout: 20000 })

const attempts = []
let summaryText = null
let turns = 0

for (let attempt = 1; attempt <= 6 && !summaryText; attempt += 1) {
  await patchXp()
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('.wild-search', { timeout: 20000 })
  await page.locator('.wild-search').click()
  await page.waitForSelector('.battle-stage', { timeout: 20000 })

  let outcome = 'timeout'
  for (let i = 0; i < 45; i += 1) {
    if (await dialog.count()) { outcome = 'summary'; break }
    const ended = await page.evaluate(() => [...document.querySelectorAll('button')].some(b => /Haritaya Dön/.test(b.textContent)))
    if (ended) { outcome = 'ended'; break }
    const move = page.locator('.move-action').first()
    if (!(await move.count())) { outcome = 'left-battle'; break }
    if (await move.isDisabled()) { await page.waitForTimeout(500); continue }
    const best = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('.move-action')]
      let bestIdx = 0
      let bestPower = -1
      cards.forEach((card, idx) => {
        const match = card.textContent.match(/Güç\s*(\d+)/)
        const power = match ? Number(match[1]) : 0
        if (power > bestPower && !card.disabled) { bestPower = power; bestIdx = idx }
      })
      return bestIdx
    })
    await page.locator('.move-action').nth(best).click()
    turns += 1
    await page.waitForTimeout(2200)
    if (await dialog.count()) { outcome = 'summary'; break }
  }
  if (outcome === 'summary') summaryText = await dialog.innerText()
  attempts.push({ attempt, outcome })
  if (outcome !== 'summary') await page.waitForTimeout(800)
}

if (summaryText) {
  const evo = page.locator('[role="dialog"][aria-label="Pokémon Evolution Ceremony"]')
  if (await evo.count()) {
    const cont = evo.getByRole('button', { name: /Devam Et/ })
    if (await cont.count()) await cont.first().click()
    await page.waitForTimeout(700)
  }
  await page.screenshot({ path: resolve(out, 'levelup-summary.png') })
  const stillOpen = await dialog.count()
  if (stillOpen) {
    await dialog.getByRole('button', { name: /Devam Et/ }).first().click()
    await page.waitForTimeout(500)
  }
  const closed = await dialog.count()
  summaryText = { text: summaryText, closedAfterContinue: closed === 0 }
}

const finalState = await page.evaluate(() => {
  const save = JSON.parse(localStorage.getItem('pokebattle_rpg_save_v3') ?? 'null')
  return {
    party: save?.party?.map(m => ({ name: m.name, level: m.level, xp: m.xp, next: m.nextLevelXp })),
    dialogs: [...document.querySelectorAll('[role="dialog"]')].map(d => d.getAttribute('aria-label')),
  }
})

await browser.close()
console.log(JSON.stringify({ patched, attempts, turns, summaryVisible: Boolean(summaryText), summaryText, finalState, errors }, null, 2))
