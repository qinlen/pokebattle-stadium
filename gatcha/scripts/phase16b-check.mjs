import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_DEV_URL ?? 'http://localhost:5173/'
const out = resolve(process.env.ARENA_OUT ?? 'artifacts/phase16b')
mkdirSync(out, { recursive: true })
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const browser = await chromium.launch({ executablePath: chrome, headless: true })
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
const results = {}

await page.goto(base, { waitUntil: 'networkidle' })
await page.getByRole('button', { name: /Serbest Savaş Arenasına Geç/ }).click()
await page.waitForSelector('.move-card', { timeout: 15000 })

// 10.5 — tema geçişi 180 ms
const themeButton = page.locator('button[data-label="Tema"]')
await themeButton.click()
results.themeSwitch = await page.evaluate(() => {
  const root = document.documentElement
  const probe = document.querySelector('.battle-layout')
  const style = probe ? getComputedStyle(probe) : null
  return {
    switchingClass: root.classList.contains('theme-switching'),
    duration: style?.transitionDuration ?? null,
    property: style?.transitionProperty ?? null,
    theme: document.querySelector('[data-theme]')?.getAttribute('data-theme') ?? null,
  }
})
await page.waitForTimeout(320)
results.themeSwitch.clearedAfter = await page.evaluate(() => !document.documentElement.classList.contains('theme-switching'))

// 10.6 — tipografi ölçeği
results.typography = await page.evaluate(() => {
  const read = (selector) => {
    const el = document.querySelector(selector)
    if (!el) return null
    const style = getComputedStyle(el)
    return { fontSize: style.fontSize, lineHeight: style.lineHeight }
  }
  return {
    logBody: read('.log-panel .battle-scroll'),
    rosterTitle: read('.team-panel h2, .log-panel h2'),
    tokens: {
      xs: getComputedStyle(document.documentElement).getPropertyValue('--text-xs').trim(),
      sm: getComputedStyle(document.documentElement).getPropertyValue('--text-sm').trim(),
      base: getComputedStyle(document.documentElement).getPropertyValue('--text-base').trim(),
    },
  }
})

// 10.8 — günlük tür ikonları
results.logKinds = await page.evaluate(() => {
  const icons = [...document.querySelectorAll('.log-kind-icon')]
  return {
    count: icons.length,
    tones: [...new Set(icons.map((icon) => icon.getAttribute('data-log-tone')))],
    labels: [...new Set(icons.map((icon) => icon.getAttribute('aria-label')))],
    rows: [...new Set([...document.querySelectorAll('[data-log-kind]')].map((row) => row.getAttribute('data-log-kind')))],
  }
})

// 10.10 — ses düğmesi seviye göstergesi
results.soundMeter = await page.evaluate(() => {
  const button = document.querySelector('.nav-sound')
  const meter = button?.querySelector('.nav-sound-meter i')
  return {
    level: button?.getAttribute('data-volume-level') ?? null,
    meterHeight: meter ? getComputedStyle(meter).height : null,
    label: button?.getAttribute('aria-label') ?? null,
  }
})
await page.locator('.nav-volume').hover()
await page.waitForTimeout(200)
results.soundMeter.panelOnHover = await page.locator('.nav-volume-panel').count()

// 10.7 / 10.9 — HUD rozetleri (izole harness)
results.hud = await page.evaluate(async () => {
  const ReactMod = await import('/@id/react')
  const React = ReactMod.default ?? ReactMod
  const clientMod = await import('/@id/react-dom/client')
  const createRoot = clientMod.createRoot ?? clientMod.default?.createRoot
  const header = await import('/src/components/TopBattleHeader.tsx')
  const log = await import('/src/components/BattleLogPanel.tsx')

  const mon = (over) => ({
    uid: over.uid ?? 'x1',
    speciesId: 'gengar',
    name: 'Gengar',
    dexNumber: 94,
    level: 50,
    types: ['Ghost', 'Poison'],
    baseStats: { hp: 60, atk: 65, def: 60, spa: 130, spd: 75, spe: 110 },
    stats: { hp: 200, atk: 100, def: 90, spa: 200, spd: 100, spe: 150 },
    currentHp: 150,
    maxHp: 200,
    xp: 40,
    nextLevelXp: 100,
    shiny: false,
    fainted: false,
    status: 'none',
    statusTurns: 0,
    shield: 0,
    maxShield: 2,
    brokenTurns: 0,
    awakened: false,
    revealed: true,
    item: { name: 'Yok', description: 'Eşya yok', iconKind: 'orb' },
    itemConsumed: false,
    moves: [],
    ...over,
  })

  const host = document.createElement('div')
  host.id = 'harness'
  document.body.appendChild(host)
  const root = createRoot(host)
  root.render(
    React.createElement(header.ActiveHudRow, {
      turn: 4,
      playerMon: mon({ uid: 'p1', name: 'Gengar-Mega', awakened: true, megaTurnsLeft: 2, brokenTurns: 2 }),
      foeMon: mon({ uid: 'f1', name: 'Snorlax', currentHp: 90 }),
      secondsLeft: 12,
      timerPaused: false,
      tacticalMode: true,
      themeMode: 'pastel',
      hoveredPreview: null,
      onToggleTimer: () => {},
      onInspectPlayer: () => {},
      onInspectFoe: () => {},
    }),
  )
  await new Promise((r) => setTimeout(r, 250))

  const badge = host.querySelector('.mega-badge')
  const shield = host.querySelector('.shield-count[data-broken="true"]')
  const hud = {
    megaText: badge?.textContent?.trim() ?? null,
    megaForm: badge?.getAttribute('data-mega-form') ?? null,
    megaTurns: badge?.getAttribute('data-mega-turns') ?? null,
    shieldText: shield?.textContent?.trim() ?? null,
    shieldTurns: shield?.getAttribute('data-broken-turns') ?? null,
  }

  const logHost = document.createElement('div')
  logHost.style.width = '320px'
  document.body.appendChild(logHost)
  const logRoot = createRoot(logHost)
  const kinds = ['move', 'ability', 'status', 'damage', 'sendout', 'win']
  logRoot.render(
    React.createElement(log.BattleLogPanel, {
      foeTeam: [mon({ uid: 'f1', name: 'Snorlax' })],
      foeActiveIndex: 0,
      logOpen: true,
      themeMode: 'pastel',
      logs: kinds.map((kind, index) => ({
        id: `l${index}`,
        turn: index + 1,
        side: kind === 'win' ? 'system' : 'you',
        kind,
        text: `${kind} satırı`,
        actorName: 'Gengar',
        actorSpeciesId: 'gengar',
      })),
    }),
  )
  await new Promise((r) => setTimeout(r, 250))
  hud.logIcons = logHost.querySelectorAll('.log-kind-icon').length
  hud.logTones = [...new Set([...logHost.querySelectorAll('.log-kind-icon')].map((n) => n.getAttribute('data-log-tone')))]
  return hud
})

await page.screenshot({ path: resolve(out, 'hud-log.png'), fullPage: false })
results.errors = errors
writeFileSync(resolve(out, 'check-results.json'), JSON.stringify(results, null, 2))
console.log(JSON.stringify(results, null, 2))
await browser.close()
if (errors.length) process.exit(1)
