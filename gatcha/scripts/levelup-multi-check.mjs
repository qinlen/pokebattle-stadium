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
  const targetLevel = 20
  const statAt = (base, level, isHp) => {
    const core = Math.floor(((2 * base + 31 + 21) * level) / 100)
    return isHp ? core + level + 10 : core + 5
  }
  const baseOf = (stat, level, isHp) => {
    const core = isHp ? stat - level - 10 : stat - 5
    return Math.max(1, Math.round((100 * core / level - 52) / 2))
  }
  const tune = (mon) => {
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
    return mon
  }
  tune(save.party[0])
  if (save.party.length < 2) {
    const clone = JSON.parse(JSON.stringify(save.party[0]))
    clone.uid = 'charmeleon-bench-0001'
    clone.speciesId = 'charmeleon'
    clone.name = 'Charmeleon'
    clone.dexNumber = 5
    clone.types = ['Fire']
    clone.isNfe = false
    delete clone.evoLevel
    save.party.push(clone)
  } else {
    tune(save.party[1])
  }
  localStorage.setItem(key, JSON.stringify(save))
  return save.party.map(m => ({ name: m.name, level: m.level, xp: m.xp, next: m.nextLevelXp }))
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
let summary = null
let turns = 0

for (let attempt = 1; attempt <= 6 && !summary; attempt += 1) {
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
  if (outcome === 'summary') summary = true
  attempts.push({ attempt, outcome })
  if (!summary) await page.waitForTimeout(800)
}

let report = null
if (summary) {
  const evo = page.locator('[role="dialog"][aria-label="Pokémon Evolution Ceremony"]')
  if (await evo.count()) {
    const cont = evo.getByRole('button', { name: /Devam Et/ })
    if (await cont.count()) await cont.first().click()
    await page.waitForTimeout(700)
  }
  const entryCards = dialog.locator('div.space-y-2 > div')
  const heading = await dialog.locator('h2').innerText()
  const entries = await entryCards.evaluateAll(nodes => nodes.map(node => node.innerText.replace(/\n/g, ' | ')))
  await page.screenshot({ path: resolve(out, 'levelup-multi-596.png') })
  await page.setViewportSize({ width: 360, height: 640 })
  await page.waitForTimeout(400)
  const fits = await dialog.evaluate(el => {
    const box = el.querySelector('div')
    return {
      dialogOverflowX: el.scrollWidth - el.clientWidth,
      cardOverflowX: box ? box.scrollWidth - box.clientWidth : null,
      cardHeight: box ? Math.round(box.getBoundingClientRect().height) : null,
    }
  })
  await page.screenshot({ path: resolve(out, 'levelup-multi-360.png') })
  await page.setViewportSize({ width: 596, height: 849 })
  await page.waitForTimeout(300)
  await dialog.getByRole('button', { name: /Devam Et/ }).first().click()
  await page.waitForTimeout(500)
  report = { heading, entryCount: entries.length, entries, fits, closedAfterContinue: (await dialog.count()) === 0 }
}

const finalState = await page.evaluate(() => {
  const save = JSON.parse(localStorage.getItem('pokebattle_rpg_save_v3') ?? 'null')
  return { party: save?.party?.map(m => ({ name: m.name, level: m.level, xp: m.xp, next: m.nextLevelXp })) }
})

await browser.close()
console.log(JSON.stringify({ patched, attempts, turns, report, finalState, errors }, null, 2))
