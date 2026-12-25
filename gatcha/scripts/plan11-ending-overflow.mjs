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
const A11Y_KEY = 'pokebattle.accessibility.v1'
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
  journal: { ...baseSave.journal, entries: { ...baseSave.journal?.entries, ...campaignEntries } },
}
delete seededSave.endingSeen

const measure = async (width, height, textSize) => {
  const context = await browser.newContext({ viewport: { width, height } })
  await context.addInitScript(({ key, save, a11yKey, a11y }) => {
    if (!localStorage.getItem('plan11-overflow-seeded')) {
      localStorage.setItem(key, JSON.stringify(save))
      localStorage.setItem(a11yKey, JSON.stringify(a11y))
      localStorage.setItem('plan11-overflow-seeded', '1')
    }
  }, { key: SAVE_KEY, save: seededSave, a11yKey: A11Y_KEY, a11y: { motion: 'system', textSize } })
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.locator('[data-ending-ceremony]').waitFor()
  await page.waitForTimeout(250)
  const result = await page.evaluate(() => {
    const dialog = document.querySelector('[data-ending-ceremony]')
    const box = dialog.getBoundingClientRect()
    const stats = [...dialog.querySelectorAll('[data-ending-stat]')].map(el => {
      const r = el.getBoundingClientRect()
      return {
        key: el.dataset.endingStat,
        insideX: r.left >= box.left - 1 && r.right <= box.right + 1,
        clippedX: el.scrollWidth > el.clientWidth + 1,
      }
    })
    const close = dialog.querySelector('[data-back]')
    const closeBox = close.getBoundingClientRect()
    const closeVisible = closeBox.top >= 0 && closeBox.bottom <= innerHeight + 1 && closeBox.left >= 0 && closeBox.right <= innerWidth + 1
    dialog.scrollTop = dialog.scrollHeight
    const closeAfterScroll = close.getBoundingClientRect()
    const closeReachable = closeAfterScroll.top >= 0 && closeAfterScroll.bottom <= innerHeight + 1 && closeAfterScroll.left >= 0 && closeAfterScroll.right <= innerWidth + 1
    dialog.scrollTop = 0
    const root = document.documentElement
    return {
      viewport: [innerWidth, innerHeight],
      fontSize: getComputedStyle(root).fontSize,
      dialog: { x: Math.round(box.x), y: Math.round(box.y), w: Math.round(box.width), h: Math.round(box.height) },
      dialogInside: box.left >= -1 && box.right <= innerWidth + 1 && box.top >= -1 && box.bottom <= innerHeight + 1,
      scroll: { x: dialog.scrollWidth - dialog.clientWidth, y: dialog.scrollHeight - dialog.clientHeight },
      pageOverflow: { x: root.scrollWidth - innerWidth, y: root.scrollHeight - innerHeight },
      stats,
      closeVisible,
      closeReachable,
      title: dialog.querySelector('#ending-title')?.textContent,
    }
  })
  await page.screenshot({ path: `${dir}ending-${width}x${height}-${textSize}.png` })
  await context.close()
  return result
}

const report = {}
for (const [width, height] of [[320, 568], [1366, 768]]) {
  for (const textSize of ['normal', 'large']) {
    const key = `${width}x${height}-${textSize}`
    const row = await measure(width, height, textSize)
    report[key] = row
    assert.equal(row.title, 'Yolculuk tamamlandı', key)
    assert.equal(row.stats.length, 6, key)
    assert.equal(row.dialogInside, true, `${key}: pencere görünüm alanının dışına taşıyor`)
    assert.equal(row.scroll.x, 0, `${key}: yatay kaydırma var`)
    assert.equal(row.pageOverflow.x, 0, `${key}: sayfa yatay taşıyor`)
    assert.equal(row.stats.every(stat => stat.insideX), true, `${key}: istatistik kartı yatay olarak pencerenin dışında`)
    assert.equal(row.stats.every(stat => !stat.clippedX), true, `${key}: istatistik kartı yatay kırpılmış`)
    assert.equal(row.closeReachable, true, `${key}: kapat düğmesine kaydırarak ulaşılamıyor`)
  }
}

writeFileSync(dir + 'ending-overflow.json', JSON.stringify({ report, errors }, null, 2))
await browser.close()
assert.deepEqual(errors, [])
console.log(JSON.stringify(report, null, 2))
