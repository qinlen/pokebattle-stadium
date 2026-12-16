import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_DEV_URL ?? 'http://localhost:5173/'
const out = resolve(process.env.ARENA_OUT ?? 'artifacts/audit')
mkdirSync(out, { recursive: true })
const sections = (process.env.SECTIONS ?? 'qa,save,rank,ice,trail,mirror,special').split(',')
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const browser = await chromium.launch({ executablePath: chrome, headless: true })
const errors = []
const result = { sections, errors }

async function newPage(query = '') {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const page = await context.newPage()
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(`${base}${query}`, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: /Maceraya Başla/ }).click()
  await page.waitForSelector('.map-window', { timeout: 15000 })
  await page.waitForTimeout(1200)
  return page
}

async function enterBattle(page) {
  await page.getByRole('button', { name: 'Vahşi Pokémon Ara' }).click({ force: true })
  await page.waitForSelector('.move-card', { timeout: 15000 })
  await page.waitForTimeout(700)
}

const readSave = (page) => page.evaluate(() => {
  const keys = Object.keys(localStorage)
  const saveKey = keys.find(k => k === 'pokebattle_rpg_save_v3')
    ?? keys.find(k => k.toLowerCase().includes('save') && !k.includes('snapshot') && !k.includes('before'))
  const value = saveKey ? localStorage.getItem(saveKey) : null
  let parsed = null
  try { parsed = JSON.parse(value ?? 'null') } catch { parsed = null }
  return { saveKey, keys, parsed }
})

if (sections.includes('qa')) {
  // 1) ?qa=1 oturumunda kayıt hiç yazılmamalı.
  const page = await newPage('?qa=1&qaHp=4000')
  await enterBattle(page)
  const hp = await page.evaluate(() => {
    const el = document.querySelector('[data-side="player"][data-hp]')
    return el ? Number(el.getAttribute('data-hp')) : null
  })
  const save = await readSave(page)
  result.qaIsolation = {
    playerHp: hp,
    saveWritten: save.parsed !== null,
    saveHp: save.parsed?.party?.[0]?.maxHp ?? null,
  }
  await page.screenshot({ path: resolve(out, 'qa-isolation.png') })
  await page.context().close()

  // 2) ?qa parametresi olmadan qaHp etkisiz olmalı.
  const plain = await newPage('?qaHp=4000')
  await enterBattle(plain)
  const plainHp = await plain.evaluate(() => {
    const el = document.querySelector('[data-side="player"][data-hp]')
    return el ? Number(el.getAttribute('data-hp')) : null
  })
  result.qaIgnoredWithoutFlag = { playerHp: plainHp, inflated: plainHp !== null && plainHp >= 4000 }
  await plain.context().close()
}

if (sections.includes('save')) {
  const page = await newPage('')
  await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(900)
  const save = await readSave(page)
  const p = save.parsed ?? {}
  result.saveFields = {
    saveKey: save.saveKey,
    hasTrail: 'trail' in p,
    hasWorldMarks: 'worldMarks' in p,
    hasNaturalEvent: 'naturalEvent' in p,
    hasEventSteps: 'eventSteps' in p,
    hasSpecialKind: 'specialKind' in p,
    hasWildMemory: 'wildMemory' in p,
    hasPlaytime: 'playtimeMs' in p,
    hasSpecialEncounter: 'specialEncounter' in p,
    playtimeMs: p.playtimeMs ?? null,
    bytes: JSON.stringify(p).length,
  }
  await page.screenshot({ path: resolve(out, 'save-fields.png') })
  await page.context().close()
}

if (sections.includes('rank')) {
  const page = await newPage('?qa=1&qaRank=3')
  await enterBattle(page)
  await page.locator('.move-card').first().click({ force: true })
  await page.waitForTimeout(900)
  const rank = await page.evaluate(() => {
    const el = document.querySelector('[data-move-effect]')
    return el ? { id: el.getAttribute('data-move-effect'), rank: Number(el.getAttribute('data-move-rank')) } : null
  })
  result.vfxRank = rank
  await page.screenshot({ path: resolve(out, 'vfx-rank.png') })
  await page.context().close()
}

if (sections.includes('ice')) {
  const page = await newPage('?qa=1&plan4=1&mapdebug=1')
  await page.locator('.region-name').click()
  await page.waitForSelector('.region-menu', { timeout: 5000 })
  await page.locator('.region-menu button', { hasText: 'Azure' }).first().click()
  await page.waitForTimeout(1400)
  const ice = await page.evaluate(() => {
    const el = document.querySelector('.map-window')
    return {
      count: Number(el?.getAttribute('data-ice-count') ?? 0),
      tiles: (el?.getAttribute('data-ice-tiles') ?? '').split(' ').filter(Boolean),
      pos: el?.getAttribute('data-player-pos') ?? null,
    }
  })
  result.iceCrossing = { ...ice, bridgeTileListed: ice.tiles.includes('3,12') }
  await page.screenshot({ path: resolve(out, 'ice-crossing.png') })
  await page.context().close()
}

if (sections.includes('trail')) {
  const page = await newPage('?qa=1&plan4=1&mapdebug=1')
  const readTrail = () => page.evaluate(() => {
    const el = document.querySelector('.map-window')
    return {
      step: Number(el?.getAttribute('data-trail-step') ?? -1),
      steps: Number(el?.getAttribute('data-trail-steps') ?? 0),
      next: el?.getAttribute('data-trail-next') ?? '',
      pos: el?.getAttribute('data-player-pos') ?? '',
    }
  })
  const start = await readTrail()
  let advanced = 0
  let encounterStarted = false
  for (let i = 0; i < 8; i++) {
    const now = await readTrail()
    if (!now.next) { encounterStarted = true; break }
    const [px, py] = now.pos.split(',').map(Number)
    const [tx, ty] = now.next.split(',').map(Number)
    const key = tx > px ? 'ArrowRight' : tx < px ? 'ArrowLeft' : ty > py ? 'ArrowDown' : 'ArrowUp'
    await page.keyboard.press(key)
    await page.waitForTimeout(420)
    const after = await readTrail()
    if (after.step > now.step) advanced++
    if (!after.pos) { encounterStarted = true; break }
  }
  const end = await readTrail()
  result.trail = { start, end, advanced, stepGrew: advanced > 0, encounterStarted }
  await page.screenshot({ path: resolve(out, 'trail.png') })
  await page.context().close()
}

if (sections.includes('mirror')) {
  const page = await newPage('?qa=1&plan4=1&mapdebug=1&qaHp=4000')
  await enterBattle(page)
  const readMirror = () => page.evaluate(() => {
    const el = document.querySelector('[data-mirror-phase]')
    return {
      phase: el?.getAttribute('data-mirror-phase') ?? null,
      move: el?.getAttribute('data-mirror-move') ?? null,
      turn: Number(document.querySelector('[data-battle-turn]')?.getAttribute('data-battle-turn') ?? 0),
      logs: [...document.querySelectorAll('[role="log"] [data-log-kind]')].map(li => li.textContent ?? ''),
    }
  })
  const clickDamaging = async () => {
    const dmg = page.locator('.move-card:has([data-move-status="false"]):not([disabled])')
    if (await dmg.count()) await dmg.first().click({ force: true })
    else await page.locator('.move-card:not([disabled])').first().click({ force: true })
  }
  let copied = null
  for (let i = 0; i < 6; i++) {
    const state = await readMirror()
    if (state.phase === 'copied') { copied = state; break }
    await clickDamaging()
    await page.waitForTimeout(1600)
  }
  const afterCopy = await readMirror()
  // Kopyadan sonraki turlarda rakip yansıtmayı kullanmalı; faz 'copied' iken harcanmamış demektir.
  let spent = null
  for (let i = 0; i < 6; i++) {
    await clickDamaging()
    await page.waitForTimeout(1800)
    const now = await readMirror()
    if (now.phase !== 'copied' || now.logs.some(t => t.includes('yansıttı'))) { spent = now; break }
  }
  const afterReflect = spent ?? await readMirror()
  result.mirror = {
    copiedPhase: copied?.phase ?? null,
    copiedMove: copied?.move ?? null,
    afterCopyPhase: afterCopy.phase,
    afterReflectPhase: afterReflect.phase,
    reflectedLog: afterReflect.logs.some(t => t.includes('yansıttı')),
    logTail: afterReflect.logs.slice(-4),
  }
  await page.screenshot({ path: resolve(out, 'mirror-reflect.png') })
  await page.context().close()
}

if (sections.includes('special')) {
  const page = await newPage('?qa=1&plan4=1&mapdebug=1&qaHp=4000')
  const eventUid = await page.evaluate(() => {
    const el = document.querySelector('[data-event-uid]')
    return el ? el.getAttribute('data-event-uid') : null
  })
  await enterBattle(page)
  const foeUid = await page.evaluate(() => document.querySelector('.battle-main')?.getAttribute('data-foe-uid') ?? null)
  await page.getByRole('button', { name: /Poké Ball Fırlat/ }).click({ force: true })
  await page.waitForSelector('[data-ball="masterball"]', { timeout: 8000 })
  const ballState = await page.evaluate(() => {
    const el = document.querySelector('[data-ball="masterball"]')
    return el ? { disabled: el.disabled, text: el.textContent ?? '' } : null
  })
  await page.locator('[data-ball="masterball"]').first().click({ force: true })
  await page.waitForTimeout(3500)
  const afterCatch = await page.evaluate(() => ({
    foeUid: document.querySelector('.battle-main')?.getAttribute('data-foe-uid') ?? null,
    playerUid: document.querySelector('.battle-main')?.getAttribute('data-player-uid') ?? null,
    victory: Boolean(document.querySelector('[data-log-kind="win"]')),
    logs: [...document.querySelectorAll('[role="log"] [data-log-kind]')].map(el => el.textContent ?? '').slice(-6),
  }))
  // Haritaya dönüp olayın kapandığını doğrula.
  const back = page.getByRole('button', { name: /Haritaya Dön|Devam/ })
  if (await back.count()) await back.first().click({ force: true }).catch(() => {})
  await page.waitForTimeout(1500)
  const eventAfter = await page.evaluate(() => {
    const el = document.querySelector('[data-event-phase]')
    return el ? el.getAttribute('data-event-phase') : null
  })
  result.specialEncounter = {
    eventUid,
    foeUid,
    uidMatchesEvent: Boolean(eventUid) && foeUid === eventUid,
    ballState,
    ...afterCatch,
    caught: afterCatch.logs.some(t => t.includes('yakalandı') || t.includes('Yakalandı')),
    eventPhaseAfterCatch: eventAfter,
    eventClosed: eventAfter === null,
  }
  await page.screenshot({ path: resolve(out, 'special-catch.png') })
  await page.context().close()
}

writeFileSync(resolve(out, 'audit-fix-results.json'), JSON.stringify(result, null, 2))
await browser.close()
console.log(JSON.stringify(result, null, 2))
