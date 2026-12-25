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
const { campaign } = await vite.ssrLoadModule('/src/data/campaign.ts')
const { WORLD_REGIONS } = await vite.ssrLoadModule('/src/data/worldMaps.ts')
await vite.close()
const badges = WORLD_REGIONS.map(region => region.badgeId)
const bossIds = WORLD_REGIONS.map(region => region.npcs.find(npc => npc.role === 'boss').id)
const campaignEntries = Object.fromEntries(campaign.map(quest => [quest.id, {
  path: 0,
  credit: quest.paths[0].goals.map(goal => Array.from({ length: Array.isArray(goal) ? goal[1] : 1 }, (_, index) => 'seed-' + index)),
  won: true,
  finished: true,
  claimed: true,
}]))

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

const seededSave = {
  ...baseSave,
  badges,
  defeatedNpcIds: bossIds,
  mastery: { 'verdant-meadow': ['no-bag'] },
  journal: { ...baseSave.journal, entries: { ...baseSave.journal?.entries, ...campaignEntries } },
}
delete seededSave.endingSeen
const seeded = { hasParty: seededSave.party.length > 0, journal: Object.keys(seededSave.journal.entries).length }

const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
await context.addInitScript(({ key, save }) => {
  if (!localStorage.getItem('plan11-seeded')) {
    localStorage.setItem(key, JSON.stringify(save))
    localStorage.setItem('plan11-seeded', '1')
  }
}, { key: SAVE_KEY, save: seededSave })
const page = await context.newPage()
page.setDefaultTimeout(15000)
page.on('pageerror', error => errors.push(error.message))
await page.goto(url, { waitUntil: 'domcontentloaded' })
await page.locator('[data-ending-ceremony]').waitFor()
const ending = await page.evaluate(() => {
  const dialog = document.querySelector('[data-ending-ceremony]')
  return {
    open: dialog.open,
    title: dialog.querySelector('#ending-title')?.textContent,
    stats: [...dialog.querySelectorAll('[data-ending-stat]')].map(el => [el.dataset.endingStat, el.textContent.trim()]),
  }
})
assert.equal(ending.open, true)
assert.equal(ending.title, 'Yolculuk tamamlandı')
assert.equal(ending.stats.length, 6)
assert.equal(ending.stats.find(([key]) => key === 'badges')[1].includes('6'), true)
await page.screenshot({ path: dir + 'ending-390.png' })

await page.keyboard.press('Escape')
await page.locator('[data-ending-ceremony]').waitFor({ state: 'detached' })
await page.reload({ waitUntil: 'domcontentloaded' })
await page.locator('.map-window').waitFor()
await page.waitForTimeout(600)
assert.equal(await page.locator('[data-ending-ceremony]').count(), 0, 'Kapanış töreni yenilemede tekrar açıldı')

const announcer = await page.evaluate(() => {
  const el = document.querySelector('[data-live-announcer]')
  return el ? { live: el.getAttribute('aria-live'), atomic: el.getAttribute('aria-atomic') } : null
})
assert.deepEqual(announcer, { live: 'polite', atomic: 'true' })

await page.getByRole('button', { name: 'Menü', exact: true }).click()
await page.locator('[data-watch-trigger]').click()
await page.locator('[data-watch-modal]').waitFor()
const watch = await page.evaluate(() => {
  const dialog = document.querySelector('[data-watch-modal]')
  return {
    best: dialog.querySelector('[data-watch-best]')?.textContent.trim(),
    rounds: [...dialog.querySelectorAll('[data-watch-round]')].map(el => el.dataset.watchState),
  }
})
assert.equal(watch.best, '0 / 6')
assert.deepEqual(watch.rounds, ['current', 'waiting', 'waiting', 'waiting', 'waiting', 'waiting'])
await page.screenshot({ path: dir + 'watch-390.png' })
await page.locator('[data-watch-start]').click()
await page.locator('.battle-stage').waitFor()
await page.keyboard.press('b')
await page.waitForTimeout(700)
const watchBattle = await page.evaluate(() => ({
  bagOpen: !!document.querySelector('.inventory-window'),
  blocked: document.body.innerText.includes('Çanta bu turda kapalı'),
  announced: document.querySelector('[data-live-announcer]')?.textContent ?? '',
}))
assert.equal(watchBattle.bagOpen, false)
assert.equal(watchBattle.blocked, true)
assert.equal(watchBattle.announced.includes('Çanta bu turda kapalı'), true)
await page.reload({ waitUntil: 'domcontentloaded' })
await page.locator('.map-window').waitFor()

await page.getByRole('button', { name: 'Bölge bilgileri' }).click()
await page.locator('[data-mastery-panel]').waitFor()
const mastery = await page.evaluate(() => {
  const panel = document.querySelector('[data-mastery-panel]')
  return {
    text: panel.textContent,
    rules: [...panel.querySelectorAll('[data-mastery-rule]')].map(el => [el.dataset.masteryRule, el.dataset.masteryDone]),
  }
})
assert.equal(mastery.rules.length, 3)
assert.deepEqual(mastery.rules.find(([id]) => id === 'no-bag'), ['no-bag', 'true'])
assert.equal(mastery.text.includes('Çırağı'), true)
await page.screenshot({ path: dir + 'mastery-390.png' })
await page.keyboard.press('Escape')

await page.getByRole('button', { name: 'Menü', exact: true }).click()
await page.getByRole('button', { name: 'Ayarlar', exact: true }).click()
await page.locator('[aria-labelledby="settings-title"]').waitFor()
const settings = await page.evaluate(() => {
  const dialog = document.querySelector('[aria-labelledby="settings-title"]')
  return {
    sliders: [...dialog.querySelectorAll('input[type="range"]')].length,
    labels: dialog.textContent,
    paces: [...dialog.querySelectorAll('[data-battle-pace]')].map(el => el.dataset.battlePace),
    motions: [...dialog.querySelectorAll('[data-motion-pref]')].map(el => el.dataset.motionPref),
    sizes: [...dialog.querySelectorAll('[data-text-size]')].map(el => el.dataset.textSize),
  }
})
assert.equal(settings.sliders, 4)
assert.equal(settings.labels.includes('Ortam'), true)
assert.deepEqual(settings.paces, ['normal', 'fast', 'rapid'])
assert.deepEqual(settings.motions, ['system', 'reduce'])
assert.deepEqual(settings.sizes, ['normal', 'large'])

await page.locator('[data-battle-pace="rapid"]').click()
await page.locator('[data-motion-pref="reduce"]').click()
await page.locator('[data-text-size="large"]').click()
const applied = await page.evaluate(() => ({
  fontSize: getComputedStyle(document.documentElement).fontSize,
  reduce: document.documentElement.classList.contains('a11y-reduce-motion'),
  pace: localStorage.getItem('pokebattle_battle_pace'),
}))
assert.equal(applied.fontSize, '19px')
assert.equal(applied.reduce, true)
assert.equal(applied.pace, 'rapid')
await page.screenshot({ path: dir + 'settings-390.png' })

await page.reload({ waitUntil: 'domcontentloaded' })
await page.locator('.map-window').waitFor()
const persisted = await page.evaluate(() => ({
  fontSize: getComputedStyle(document.documentElement).fontSize,
  reduce: document.documentElement.classList.contains('a11y-reduce-motion'),
  pace: localStorage.getItem('pokebattle_battle_pace'),
}))
assert.deepEqual(persisted, applied)

const report = { seeded, ending, announcer, watch, mastery, settings: { sliders: settings.sliders, paces: settings.paces }, applied, persisted, errors }
writeFileSync(dir + 'check.json', JSON.stringify(report, null, 2))
await browser.close()
assert.deepEqual(errors, [])
console.log(JSON.stringify(report, null, 2))
