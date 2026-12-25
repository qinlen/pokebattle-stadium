import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const dir = fileURLToPath(new URL('../artifacts/plan11/', import.meta.url))
mkdirSync(dir, { recursive: true })
const executablePath = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/msedge.exe',
].find(existsSync) ?? chromium.executablePath()
const url = process.env.ARENA_DEV_URL ?? 'http://127.0.0.1:5173/'
const SAVE_KEY = 'pokebattle_rpg_save_v3'
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' })
const { WORLD_REGIONS } = await vite.ssrLoadModule('/src/data/worldMaps.ts')
const { encountersFor } = await vite.ssrLoadModule('/src/data/encounters.ts')
const { habitatFor } = await vite.ssrLoadModule('/src/utils/habitat.ts')
const { FULL_POKEDEX } = await vite.ssrLoadModule('/src/data/fullPokedexDb.ts')
await vite.close()
const nameOf = id => FULL_POKEDEX.find(mon => mon.speciesId === id)?.name ?? id

const expected = speciesId => {
  const rows = []
  for (const region of WORLD_REGIONS) {
    for (const period of ['day', 'night']) {
      const row = encountersFor(region, period).find(entry => entry.mon.speciesId === speciesId)
      if (row && !rows.some(item => item.regionId === region.id)) rows.push({ regionId: region.id, tier: row.tier })
    }
  }
  return rows
}

const badges = WORLD_REGIONS.slice(0, 2).map(region => region.badgeId)
const lockedRegion = WORLD_REGIONS[3]
const lockedSpecies = lockedRegion.featuredRare[0]
const unlockedSpecies = WORLD_REGIONS[1].commonSpecies[0]
const summonOnly = FULL_POKEDEX.find(mon => {
  const info = habitatFor(mon.speciesId)
  return info.regions.length === 0 && info.summonRarity && info.evolvesFrom.length === 0
})?.speciesId
const evolveOnly = FULL_POKEDEX.find(mon => {
  const info = habitatFor(mon.speciesId)
  return info.regions.length === 0 && info.evolvesFrom.length > 0
})?.speciesId
const discovery = { squirtle: 'caught', [unlockedSpecies]: 'caught', [lockedSpecies]: 'seen' }
if (summonOnly) discovery[summonOnly] = 'seen'
if (evolveOnly) discovery[evolveOnly] = 'seen'

const browser = await chromium.launch({ executablePath })
const errors = []
const first = await browser.newContext({ viewport: { width: 390, height: 844 } })
const starterPage = await first.newPage()
starterPage.setDefaultTimeout(15000)
starterPage.on('pageerror', error => errors.push(error.message))
await starterPage.goto(url, { waitUntil: 'domcontentloaded' })
await starterPage.evaluate(() => localStorage.clear())
await starterPage.reload({ waitUntil: 'domcontentloaded' })
await starterPage.locator('[data-starter="squirtle"]').click()
await starterPage.getByRole('button', { name: 'Squirtle ile Maceraya Başla' }).click()
await starterPage.locator('.map-window').waitFor()
const baseSave = await starterPage.evaluate(key => JSON.parse(localStorage.getItem(key)), SAVE_KEY)
await first.close()

const seededSave = { ...baseSave, badges, pokedex: { ...baseSave.pokedex, ...discovery } }
const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
await context.addInitScript(({ key, save }) => {
  if (!localStorage.getItem('plan11-habitat-seeded')) {
    localStorage.setItem(key, JSON.stringify(save))
    localStorage.setItem('plan11-habitat-seeded', '1')
  }
}, { key: SAVE_KEY, save: seededSave })
const page = await context.newPage()
page.setDefaultTimeout(15000)
page.on('pageerror', error => errors.push(error.message))
await page.goto(url, { waitUntil: 'domcontentloaded' })
await page.locator('.map-window').waitFor()
await page.getByRole('button', { name: 'Pokédex', exact: true }).click()
await page.locator('[data-habitat]').waitFor({ state: 'attached' })

const readHabitat = () => page.evaluate(() => {
  const section = document.querySelector('[data-habitat]')
  return {
    species: section.dataset.habitat,
    regions: [...section.querySelectorAll('[data-habitat-region]')].map(el => ({
      regionId: el.dataset.habitatRegion,
      tier: el.dataset.habitatTier,
      text: el.textContent.replace(/\s+/g, ' ').trim(),
      travel: !!el.querySelector('[data-habitat-travel]'),
      lock: el.querySelector('[data-habitat-lock]')?.textContent.trim() ?? null,
    })),
    none: section.querySelector('[data-habitat-none]')?.textContent.trim() ?? null,
    extra: section.querySelector('[data-habitat-extra]')?.textContent.trim() ?? null,
  }
})

const pick = async name => {
  const card = page.locator(`[data-pokedex-grid] button[aria-label*="${name}"]`).first()
  if (!(await card.isVisible())) {
    await page.locator('.dex-detail [data-back]').click()
    await card.waitFor({ state: 'visible' })
  }
  await card.click()
  await page.waitForTimeout(150)
  return readHabitat()
}

const squirtle = await pick('Squirtle')
const squirtleExpected = expected('squirtle')
assert.equal(squirtle.species, 'squirtle')
assert.deepEqual(squirtle.regions.map(row => row.regionId), squirtleExpected.map(row => row.regionId))
assert.deepEqual(squirtle.regions.map(row => row.tier), squirtleExpected.map(row => row.tier))
const squirtleRegion = WORLD_REGIONS.find(region => region.id === squirtle.regions[0].regionId)
assert.equal(squirtle.regions[0].text.includes(squirtleRegion.name), true)
assert.equal(['Her saat', 'Gündüz', 'Gece'].some(word => squirtle.regions[0].text.includes(word)), true)
assert.equal(squirtle.regions[0].travel, true)
await page.screenshot({ path: dir + 'habitat-390.png' })

const unlocked = await pick(nameOf(unlockedSpecies))
assert.equal(unlocked.regions.some(row => row.regionId === WORLD_REGIONS[1].id && row.travel), true)

const locked = await pick(nameOf(lockedSpecies))
const lockedRow = locked.regions.find(row => row.regionId === lockedRegion.id)
assert.equal(!!lockedRow?.lock, true, 'Kilitli bölge uyarısı yok')
assert.equal(lockedRow.lock.includes('Kilitli'), true)
assert.equal(lockedRow.lock.includes(WORLD_REGIONS[2].badgeName), true)
assert.equal(lockedRow.travel, false)

let summon = null
if (summonOnly) {
  summon = await pick(nameOf(summonOnly))
  assert.equal(summon.none?.includes('yalnız çağrı/evrimle'), true)
  assert.equal(summon.extra?.includes('Çağrı:'), true)
}
let evolve = null
if (evolveOnly) {
  evolve = await pick(nameOf(evolveOnly))
  assert.equal(evolve.none?.includes('yalnız çağrı/evrimle'), true)
  assert.equal(evolve.extra?.includes('Evrimle:'), true)
}

await pick('Squirtle')
await page.locator(`[data-habitat-travel="${WORLD_REGIONS[1].id}"]`).click()
await page.locator('[data-habitat]').waitFor({ state: 'detached' })
await page.waitForTimeout(300)
const travel = await page.evaluate(() => ({
  region: document.querySelector('.region-name')?.textContent.trim(),
  banner: document.querySelector('.field-status')?.textContent.trim(),
}))

const report = {
  seeded: { badges: badges.length, unlockedSpecies, lockedSpecies, summonOnly, evolveOnly },
  squirtle: { regions: squirtle.regions.map(row => [row.regionId, row.tier, row.travel, row.lock]) },
  unlocked: unlocked.regions.map(row => row.regionId),
  locked: locked.regions.map(row => [row.regionId, row.lock]),
  summon,
  evolve,
  travel,
  errors,
}

const narrow = await browser.newContext({ viewport: { width: 320, height: 568 } })
await narrow.addInitScript(({ key, save }) => {
  if (!localStorage.getItem('plan11-habitat-seeded')) {
    localStorage.setItem(key, JSON.stringify(save))
    localStorage.setItem('plan11-habitat-seeded', '1')
  }
}, { key: SAVE_KEY, save: seededSave })
const narrowPage = await narrow.newPage()
narrowPage.setDefaultTimeout(15000)
narrowPage.on('pageerror', error => errors.push(error.message))
await narrowPage.goto(url, { waitUntil: 'domcontentloaded' })
await narrowPage.locator('.map-window').waitFor()
await narrowPage.getByRole('button', { name: 'Pokédex', exact: true }).click()
await narrowPage.locator('[data-habitat]').waitFor({ state: 'attached' })
await narrowPage.locator('[data-pokedex-grid] button[aria-label*="Squirtle"]').first().click()
await narrowPage.waitForTimeout(200)
report.narrow = await narrowPage.evaluate(() => {
  const section = document.querySelector('[data-habitat]')
  const box = section.getBoundingClientRect()
  const root = document.documentElement
  return {
    viewport: [innerWidth, innerHeight],
    section: { x: Math.round(box.x), w: Math.round(box.width) },
    overflowX: section.scrollWidth - section.clientWidth,
    pageOverflowX: root.scrollWidth - innerWidth,
    inside: box.left >= -1 && box.right <= innerWidth + 1,
  }
})
assert.equal(report.narrow.overflowX, 0, '320 px: habitat bölümü yatay taşıyor')
assert.equal(report.narrow.pageOverflowX, 0, '320 px: sayfa yatay taşıyor')
assert.equal(report.narrow.inside, true, '320 px: habitat bölümü görünüm alanının dışında')
await narrowPage.screenshot({ path: dir + 'habitat-320.png' })
await narrow.close()
writeFileSync(dir + 'habitat-check.json', JSON.stringify(report, null, 2))
await browser.close()
assert.deepEqual(errors, [])
console.log(JSON.stringify(report, null, 2))
