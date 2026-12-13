import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_DEV_URL ?? 'http://localhost:5173/'
const out = resolve(process.env.ARENA_OUT ?? 'artifacts/phase17')
mkdirSync(out, { recursive: true })
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const SAVE_KEY = 'pokebattle_rpg_save_v3'
const AUDIO_KEY = 'pokebattle.audio.v1'
const layouts = JSON.parse(readFileSync('src/data/mapLayouts.json', 'utf8'))
const WALKABLE = new Set(['.', ',', '=', '^', 'g', 'c', 's', 'H', 'M', 'P'])

const browser = await chromium.launch({ executablePath: chrome, headless: true })
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
const results = {}

await page.addInitScript(() => {
  window.__screenFx = []
  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node.nodeType === 1 && node.matches?.('[data-screen-fx]')) {
          window.__screenFx.push([node.getAttribute('data-screen-fx'), getComputedStyle(node).animationDuration])
        }
      }
    }
  }).observe(document, { childList: true, subtree: true })
})

await page.goto(base, { waitUntil: 'networkidle' })
await page.getByRole('button', { name: /Maceraya Başla/ }).click()
await page.waitForSelector('.map-window', { timeout: 15000 })
await page.waitForTimeout(1600)

// 12.1 — E ile diyalog: oyuncuyu bir eğitmenin yanına taşı
const regionId = 'verdant-meadow'
const layout = layouts[regionId]
const npcEntry = Object.entries(layout.npcs)[0]
const [npcId, npcPos] = npcEntry
const [nx, ny] = npcPos
const candidates = [[nx, ny + 1], [nx, ny - 1], [nx + 1, ny], [nx - 1, ny]]
const spot = candidates.find(([x, y]) => WALKABLE.has(layout.rows[y]?.[x] ?? '')) ?? [nx, ny + 1]
await page.evaluate(({ key, pos, regionId }) => {
  const raw = localStorage.getItem(key)
  const save = JSON.parse(raw)
  save.currentRegionId = regionId
  save.playerPos = { x: pos[0], y: pos[1] }
  localStorage.setItem(key, JSON.stringify(save))
}, { key: SAVE_KEY, pos: spot, regionId })
await page.reload({ waitUntil: 'networkidle' })
await page.waitForSelector('.map-window', { timeout: 15000 })
await page.waitForTimeout(900)

results.interactHint = await page.evaluate(() => {
  const hint = document.querySelector('.interact-hint')
  return {
    present: Boolean(hint),
    npc: hint?.getAttribute('data-interact-hint') ?? null,
    label: hint?.getAttribute('data-interact-label') ?? null,
    text: hint?.textContent?.trim() ?? null,
  }
})

await page.keyboard.press('e')
await page.waitForTimeout(120)
results.dialogueTyping = await page.evaluate(() => {
  const box = document.querySelector('.dialogue-box')
  return {
    open: box?.getAttribute('data-dialogue-open') ?? null,
    npc: box?.getAttribute('data-dialogue-npc') ?? null,
    typing: box?.getAttribute('data-dialogue-typing') ?? null,
    progress: Number(box?.getAttribute('data-dialogue-progress') ?? -1),
    portrait: box?.querySelector('[data-portrait]')?.getAttribute('data-portrait') ?? null,
    challenge: Boolean(box?.querySelector('[data-dialogue-challenge]')),
  }
})
await page.waitForTimeout(2200)
results.dialogueDone = await page.evaluate(() => {
  const box = document.querySelector('.dialogue-box')
  return {
    typing: box?.getAttribute('data-dialogue-typing') ?? null,
    progress: Number(box?.getAttribute('data-dialogue-progress') ?? -1),
    text: box?.querySelector('.dialogue-quote')?.textContent?.trim() ?? null,
  }
})
await page.screenshot({ path: resolve(out, 'dialogue.png') })
await page.keyboard.press('Escape')
await page.waitForTimeout(150)
results.dialogueClosed = await page.evaluate(() => !document.querySelector('.dialogue-box'))

// 12.3 — gündüz-gece tonu
results.mapTint = await page.evaluate(() => {
  const win = document.querySelector('.map-window')
  const layer = document.querySelector('.map-tint-layer')
  return {
    phase: win?.getAttribute('data-map-phase') ?? null,
    color: layer?.getAttribute('data-map-tint') ?? null,
    opacity: Number(layer?.getAttribute('data-map-tint-opacity') ?? -1),
    transition: layer ? getComputedStyle(layer).transitionDuration : null,
  }
})

// 11.4 / 11.5 / 12.1 / 15.5 / 17.7 — izole harness
results.harness = await page.evaluate(async () => {
  const ReactMod = await import('/@id/react')
  const React = ReactMod.default ?? ReactMod
  const clientMod = await import('/@id/react-dom/client')
  const createRoot = clientMod.createRoot ?? clientMod.default?.createRoot
  const avatarMod = await import('/src/components/TrainerAvatar.tsx')
  const portraitMod = await import('/src/components/PokemonPortrait.tsx')
  const dialogueMod = await import('/src/components/overworld/DialogueBox.tsx')
  const maps = await import('/src/data/worldMaps.ts')
  const sound = await import('/src/utils/soundEngine.ts')

  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  const variants = Object.keys(maps.TRAINER_AVATARS)
  root.render(
    React.createElement('div', null,
      variants.map((id) => React.createElement(avatarMod.TrainerAvatar, { key: id, regionId: id, leader: id === 'apex-sanctum', className: 'w-10 h-10' })),
      React.createElement(portraitMod.PokemonPortrait, { speciesId: 'gengar', name: 'Gengar', size: 96 }),
    ),
  )
  await new Promise((r) => setTimeout(r, 400))
  const avatars = [...host.querySelectorAll('.trainer-avatar')].map((node) => ({
    variant: node.getAttribute('data-avatar-variant'),
    accessory: node.getAttribute('data-avatar-accessory'),
    leader: node.getAttribute('data-avatar-leader'),
    crown: Boolean(node.querySelector('[data-avatar-crown]')),
    background: getComputedStyle(node).backgroundImage.slice(0, 40),
  }))
  const portrait = host.querySelector('[data-portrait]')
  const portraitBox = portrait?.getBoundingClientRect()

  const dialogueHost = document.createElement('div')
  document.body.appendChild(dialogueHost)
  const dialogueRoot = createRoot(dialogueHost)
  const npc = { id: 'test-npc', name: 'Test Eğitmen', title: 'Deneme', role: 'trainer', x: 0, y: 0, quote: 'Merhaba, bu bir diyalog denemesidir.', teamSpec: [], rewardGold: 0 }
  dialogueRoot.render(React.createElement(dialogueMod.DialogueBox, { npc, open: true, onClose: () => {}, portraitSpeciesId: 'gengar' }))
  await new Promise((r) => setTimeout(r, 60))
  const typing = dialogueHost.querySelector('.dialogue-box')?.getAttribute('data-dialogue-typing')
  const earlyProgress = Number(dialogueHost.querySelector('.dialogue-box')?.getAttribute('data-dialogue-progress') ?? -1)
  await new Promise((r) => setTimeout(r, 2500))
  const finished = dialogueHost.querySelector('.dialogue-box')?.getAttribute('data-dialogue-typing')
  const finalProgress = Number(dialogueHost.querySelector('.dialogue-box')?.getAttribute('data-dialogue-progress') ?? -1)
  host.remove()
  dialogueHost.remove()

  return {
    avatars,
    avatarCount: avatars.length,
    portrait: { size: portrait?.getAttribute('data-portrait'), width: Math.round(portraitBox?.width ?? 0), height: Math.round(portraitBox?.height ?? 0) },
    dialogue: { typing, finished, earlyProgress, finalProgress },
    typeVoices: Object.keys(sound.TYPE_VOICE).length,
    typeSweeps: [...new Set(Object.values(sound.TYPE_VOICE).map((v) => v.sweep))].sort(),
    ambienceDuckDb: sound.AMBIENCE_DUCK_DB,
  }
})

// 15.5 — hamle kartı açıklaması
results.preBattle = await page.evaluate(() => ({
  navTitles: [...document.querySelectorAll('.game-nav button')].map((n) => n.getAttribute('title')),
  mapWindow: Boolean(document.querySelector('.map-window')),
  starter: Boolean(document.querySelector('[data-starter-lab]')),
  bodyText: document.body.innerText.slice(0, 120),
}))
try {
  await page.locator('button[title="Serbest Savaş Arenası"]').click({ force: true, timeout: 5000 })
} catch (error) {
  results.preBattle.clickError = String(error).slice(0, 120)
  writeFileSync(resolve(out, 'check-results.json'), JSON.stringify(results, null, 2))
  console.log(JSON.stringify(results, null, 2))
  await browser.close()
  process.exit(2)
}
await page.waitForSelector('.move-card', { timeout: 15000 })
await page.waitForTimeout(600)
results.moveDescriptions = await page.evaluate(() => {
  const cards = [...document.querySelectorAll('.move-card')]
  return {
    total: cards.length,
    withDesc: cards.filter((c) => c.querySelector('[data-move-desc]')).length,
    statusCards: cards.filter((c) => c.querySelector('[data-move-status="true"]')).length,
    statusWithDesc: cards.filter((c) => c.querySelector('[data-move-desc][data-move-status="true"]')?.textContent?.trim()).length,
    sample: cards.slice(0, 3).map((c) => ({
      id: c.querySelector('[data-move-desc]')?.getAttribute('data-move-desc'),
      text: c.querySelector('[data-move-desc]')?.textContent?.trim(),
    })),
  }
})

// 12.5 — 320 ms iris geçişi
results.screenFx = await page.evaluate(() => ({
  events: window.__screenFx ?? [],
  present: Boolean(document.querySelector('[data-screen-fx]')),
}))

// 17.6 / 17.7 — ortam sesi, kısma ve erişilebilirlik anahtarları
results.audio = await page.evaluate(async (audioKey) => {
  const engine = window.__soundEngine
  const stored = JSON.parse(localStorage.getItem(audioKey) ?? '{}')
  return {
    engineFound: Boolean(engine),
    ambienceKind: engine?.currentAmbience ?? null,
    duckDb: engine?.ambienceDuckDb ?? null,
    reducedSound: engine?.reducedSound ?? null,
    startMuted: engine?.startMuted ?? null,
    storedReduced: stored.reducedSound ?? null,
    storedStartMuted: stored.startMuted ?? null,
  }
}, AUDIO_KEY)

await page.locator('.nav-volume').hover()
await page.waitForTimeout(200)
results.a11yToggles = await page.evaluate(() => {
  const reduced = document.querySelector('[data-a11y-reduced-sound]')
  const muted = document.querySelector('[data-a11y-start-muted]')
  return {
    reduced: reduced?.getAttribute('data-a11y-reduced-sound') ?? null,
    startMuted: muted?.getAttribute('data-a11y-start-muted') ?? null,
    reducedLabel: reduced?.getAttribute('aria-label') ?? null,
  }
})
await page.locator('[data-a11y-reduced-sound]').click({ force: true })
await page.waitForTimeout(150)
results.a11yToggles.afterToggle = await page.evaluate((audioKey) => {
  const stored = JSON.parse(localStorage.getItem(audioKey) ?? '{}')
  return {
    reduced: document.querySelector('[data-a11y-reduced-sound]')?.getAttribute('data-a11y-reduced-sound') ?? null,
    storedReduced: stored.reducedSound ?? null,
  }
}, AUDIO_KEY)

await page.screenshot({ path: resolve(out, 'battle-moves.png') })
results.errors = errors
writeFileSync(resolve(out, 'check-results.json'), JSON.stringify(results, null, 2))
console.log(JSON.stringify(results, null, 2))
await browser.close()
if (errors.length) process.exit(1)
