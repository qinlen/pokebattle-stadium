import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_DEV_URL ?? 'http://localhost:5173/'
const out = resolve(process.env.ARENA_OUT ?? 'artifacts/plan5')
mkdirSync(out, { recursive: true })
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const SAVE_KEY = 'pokebattle_rpg_save_v3'
const browser = await chromium.launch({ executablePath: chrome, headless: true })
const errors = []

async function runViewport(viewport, tag) {
  const context = await browser.newContext({ viewport })
  const page = await context.newPage()
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: /Maceraya Başla/ }).click()
  await page.waitForSelector('.map-window', { timeout: 15000 })
  await page.waitForTimeout(1100)

  const save = await page.evaluate((key) => {
    const parsed = JSON.parse(localStorage.getItem(key))
    const mk = (id, name, type, category, power, maxPp) => ({
      id, name, type, category, power, accuracy: 100, maxPp, pp: maxPp, description: name,
    })
    parsed.party[0].moves = [
      mk('ember', 'Ember', 'Fire', 'Special', 40, 40),
      mk('watergun', 'Water Gun', 'Water', 'Special', 40, 40),
      mk('strength', 'Strength', 'Normal', 'Physical', 80, 24),
      mk('growl', 'Growl', 'Normal', 'Status', 0, 40),
    ]
    parsed.party[0].skillRanks = { ember: 1, watergun: 1, strength: 1, growl: 1 }
    return JSON.stringify(parsed)
  }, SAVE_KEY)
  await context.addInitScript(([key, value]) => localStorage.setItem(key, value), [SAVE_KEY, save])
  await page.goto(`${base}?qa=1&mapdebug=1&qaHp=4000&qaShield=2`, { waitUntil: 'networkidle' })
  await page.waitForSelector('.map-window', { timeout: 15000 })
  await page.waitForTimeout(800)

  const readCards = () => page.evaluate(() => [...document.querySelectorAll('.move-card')].map((card) => {
    const shield = card.querySelector('.move-shield')
    const range = card.querySelector('.move-meta strong')?.textContent?.trim() ?? ''
    const nums = range.match(/(\d+)\s*[–-]\s*(\d+)/)
    return {
      name: card.querySelector('.move-name')?.textContent?.trim() ?? null,
      break: shield ? Number(shield.getAttribute('data-shield-break')) : 0,
      warn: shield?.getAttribute('data-shield-break-warn') === 'true',
      warnText: card.querySelector('.move-shield-warn')?.textContent?.trim() ?? null,
      aria: card.querySelector('.move-shield-badge')?.getAttribute('aria-label') ?? null,
      status: card.querySelector('.move-power')?.textContent?.trim() === 'Durum',
      maxDamage: nums ? Number(nums[2]) : null,
    }
  }))

  const readFoe = () => page.evaluate(() => {
    const el = document.querySelector('[data-side="foe"][data-shield]')
    const count = document.querySelector('.shield-count[data-side="foe"]')
    const hint = count?.querySelector('.shield-hint')
    const row = count?.parentElement
    const turn = document.querySelector('[data-battle-turn]')
    const cs = hint ? getComputedStyle(hint) : null
    return {
      shield: el ? Number(el.getAttribute('data-shield')) : null,
      shieldMax: el ? Number(el.getAttribute('data-shield-max')) : null,
      hp: el ? Number(el.getAttribute('data-hp')) : null,
      brokenTurns: el ? Number(el.getAttribute('data-broken-turns')) : null,
      breakPeak: el ? Number(el.getAttribute('data-break-peak')) : null,
      turn: turn ? Number(turn.getAttribute('data-battle-turn')) : null,
      text: count?.textContent?.replace(/\s+/g, ' ').trim() ?? null,
      hintVisible: hint ? cs.display !== 'none' && hint.getBoundingClientRect().width > 0 : false,
      hintText: hint?.textContent?.trim() ?? null,
      brokenAttr: count?.getAttribute('data-broken') ?? null,
      rowOverflow: row ? row.scrollWidth > row.clientWidth + 1 : null,
      docOverflow: document.documentElement.scrollWidth > window.innerWidth,
    }
  })

  const waitIdle = async () => {
    await page.waitForFunction(() => document.querySelectorAll('.move-card:not([disabled])').length > 0, null, { timeout: 10000 }).catch(() => {})
    await page.waitForTimeout(250)
  }
  const enterWild = async () => {
    await page.getByRole('button', { name: 'Vahşi Pokémon Ara' }).click({ force: true })
    await page.waitForSelector('.move-card', { timeout: 15000 })
    await page.waitForTimeout(800)
  }
  const backToMap = async () => {
    const btn = page.locator('[data-label="Harita"]')
    if (await btn.count()) {
      await btn.first().click({ force: true })
      await page.waitForSelector('.map-window', { timeout: 10000 })
      await page.waitForTimeout(700)
    }
  }
  const playMove = async (idx, turnBefore) => {
    await page.locator('.move-card').nth(idx).locator('.move-action').click()
    await page.waitForFunction((t) => {
      const el = document.querySelector('[data-battle-turn]')
      return el && Number(el.getAttribute('data-battle-turn')) > t
    }, turnBefore, { timeout: 15000 }).catch(() => {})
    await waitIdle()
  }
  const watchShield = () => page.evaluate(() => {
    const count = document.querySelector('.shield-count[data-side="foe"]')
    window.__shieldLog = []
    const record = () => {
      const el = document.querySelector('[data-side="foe"][data-shield]')
      const entry = el
        ? `${el.getAttribute('data-shield')}/${el.getAttribute('data-broken-turns')}`
        : 'none'
      if (window.__shieldLog[window.__shieldLog.length - 1] !== entry) window.__shieldLog.push(entry)
    }
    record()
    const observer = new MutationObserver(record)
    observer.observe(count, { attributes: true, subtree: true, childList: true, characterData: true })
    window.__shieldStop = () => observer.disconnect()
  })
  const stopWatch = () => page.evaluate(() => {
    window.__shieldStop?.()
    return window.__shieldLog ?? []
  })

  const result = { viewport: `${viewport.width}x${viewport.height}` }
  let found = null
  for (let attempt = 1; attempt <= 15; attempt++) {
    await enterWild()
    const cards = await readCards()
    const foe = await readFoe()
    const breakIdx = cards.findIndex(c => c.break === 2 && c.warn && c.maxDamage !== null && c.maxDamage * 1.5 < (foe.hp ?? 0))
    const hasX1 = cards.some(c => c.break === 1 && !c.warn)
    const hasNone = cards.some(c => c.break === 0)
    if (breakIdx < 0 || !hasX1 || !hasNone) { await backToMap(); continue }
    const badges = {
      x2: cards[breakIdx],
      x1: cards.find(c => c.break === 1 && !c.warn) ?? null,
      none: cards.find(c => c.break === 0) ?? null,
    }
    await playMove(breakIdx, foe.turn)
    const afterBreak = await readFoe()
    if (afterBreak.turn > foe.turn && afterBreak.brokenTurns === 1) {
      found = { cards, foe, badges, afterBreak }
      break
    }
    await backToMap()
  }
  if (!found) {
    result.error = '×2 kırar hamlesiyle kırılma penceresi açılamadı'
    await context.close()
    return result
  }

  result.badges = found.badges
  result.before = found.foe
  result.afterBreak = found.afterBreak
  await page.locator('.battle-hud').screenshot({ path: resolve(out, `shield-window-${tag}-broken.png`) }).catch(() => {})

  const cards2 = await readCards()
  const nonLethal = cards2.findIndex(c => c.maxDamage !== null && c.maxDamage * 1.5 < (result.afterBreak.hp ?? 0))
  const statusIdx = cards2.findIndex(c => c.status && c.break === 0)
  const nextIdx = nonLethal >= 0 ? nonLethal : statusIdx
  if (nextIdx >= 0) {
    await watchShield()
    await playMove(nextIdx, result.afterBreak.turn)
    result.shieldLog = await stopWatch()
    result.afterWindow = await readFoe()
    await page.locator('.battle-hud').screenshot({ path: resolve(out, `shield-window-${tag}-closed.png`) }).catch(() => {})
  }
  await context.close()
  return result
}

const desktop = await runViewport({ width: 1280, height: 900 }, 'desktop')
const mobile = await runViewport({ width: 390, height: 844 }, 'mobile')

function check(run, { expectHint }) {
  if (run.error) return false
  const b = run.badges
  const before = run.before
  const broken = run.afterBreak
  const closed = run.afterWindow
  if (!b.x2 || !b.x1 || !b.none) return false
  if (b.x2.aria !== 'Bu hamle 2 kalkan puanı kırar' || b.x2.warnText !== 'kırar') return false
  if (b.x1.aria !== 'Bu hamle 1 kalkan puanı kırar' || b.x1.warn) return false
  if (before.brokenTurns !== 0 || before.breakPeak !== 0) return false
  if (broken.shield !== 0 || broken.brokenTurns !== 1 || broken.breakPeak !== 2) return false
  if (broken.brokenAttr !== 'true' || !/Kalkan kırık ·\s*1 tur/.test(broken.text ?? '')) return false
  if (broken.hintText !== 'hasar +%35 · hız −%35') return false
  if (broken.hintVisible !== expectHint) return false
  if (broken.rowOverflow || broken.docOverflow) return false
  if (!closed) return false
  if (closed.shield !== closed.shieldMax || closed.brokenTurns !== 0 || closed.breakPeak !== 0) return false
  if (closed.brokenAttr !== 'false' || !/Kalkan \d+\/\d+/.test(closed.text ?? '')) return false
  if (closed.rowOverflow || closed.docOverflow) return false
  if (!Array.isArray(run.shieldLog)) return false
  if (run.shieldLog.some(entry => entry === '0/0')) return false
  return true
}

const result = {
  errors,
  desktop,
  mobile,
  ok: false,
}
result.desktopOk = check(desktop, { expectHint: true })
result.mobileOk = check(mobile, { expectHint: false })
result.ok = result.desktopOk && result.mobileOk && errors.length === 0
writeFileSync(resolve(out, 'plan5-shield-results.json'), JSON.stringify(result, null, 2))
await browser.close()
console.log(JSON.stringify({ ok: result.ok, desktopOk: result.desktopOk, mobileOk: result.mobileOk, errors }, null, 2))
if (!result.ok) process.exitCode = 1
