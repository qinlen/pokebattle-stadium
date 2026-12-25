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
const result = { errors }

const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
const page = await context.newPage()
page.on('pageerror', (error) => errors.push(error.message))
await page.goto(base, { waitUntil: 'networkidle' })

// ---------- A) Giriş / kayıt ekranı: ad + avatar kilidi ----------
result.entry = await page.evaluate(() => {
  const avatars = [...document.querySelectorAll('[data-avatar]')]
  const locked = avatars.filter(a => a.getAttribute('data-avatar-locked') === 'true')
  return {
    nameInput: !!document.querySelector('input[placeholder="Eğitmen Adı"]'),
    avatarCount: avatars.length,
    unlocked: avatars.filter(a => a.getAttribute('data-avatar-locked') === 'false').map(a => a.getAttribute('data-avatar')),
    lockedCount: locked.length,
    caught: Number(document.querySelector('[data-avatar-caught]')?.getAttribute('data-avatar-caught') ?? -1),
    nextThreshold: document.querySelector('[data-avatar-next]')?.getAttribute('data-avatar-next') ?? null,
    lockedTitles: locked.slice(0, 3).map(a => a.getAttribute('title')),
  }
})
result.entry.startersUnlocked = ['bulbasaur', 'charmander', 'squirtle', 'pikachu', 'eevee']
  .every(id => result.entry.unlocked.includes(id))
result.entry.arenaShortcutPresent = /Serbest Savaş Arenasına Geç/.test(await page.evaluate(() => document.body.innerText))
result.entry.ok = result.entry.nameInput && result.entry.avatarCount > 0
  && result.entry.startersUnlocked && result.entry.lockedCount > 0 && result.entry.caught === 0
  && result.entry.arenaShortcutPresent === false
  && result.entry.nextThreshold === '5'
  && result.entry.lockedTitles.every(t => /\d+ tür yakalanınca açılır/.test(t ?? ''))

await page.screenshot({ path: resolve(out, 'entry.png') })

// Ad gir, avatar seç, macerayı başlat.
await page.locator('.starter-content details summary').first().click()
await page.locator('input[placeholder="Eğitmen Adı"]').fill('QA Eğitmen')
await page.locator('[data-avatar="pikachu"]').click()
await page.getByRole('button', { name: /ile Maceraya Başla/ }).click()
await page.waitForSelector('.map-window', { timeout: 15000 })
await page.waitForTimeout(1200)

// ---------- B) Serbest arena kapalı (savaş ekranındaki giriş) ----------
await page.getByRole('button', { name: 'Vahşi Pokémon Ara' }).click({ force: true })
await page.waitForSelector('.move-card', { timeout: 15000 })
await page.waitForTimeout(700)
result.arena = await page.evaluate(() => {
  const btn = document.querySelector('[data-arena]')
  const text = document.body.innerText
  return {
    present: !!btn,
    state: btn?.getAttribute('data-arena') ?? null,
    disabled: btn instanceof HTMLButtonElement ? btn.disabled : null,
    entryLabelPresent: /Arena hazırlığı/.test(text),
    arenaDialogOpen: !!document.querySelector('[role="dialog"][aria-label*="Arena"]'),
  }
})
result.arena.ok = result.arena.present === false && result.arena.entryLabelPresent === false
  && result.arena.arenaDialogOpen === false
await page.screenshot({ path: resolve(out, 'arena-closed.png') })
await page.getByRole('button', { name: /Harita/ }).first().click({ force: true }).catch(() => {})
await page.waitForSelector('.map-window', { timeout: 15000 }).catch(() => {})
await page.waitForTimeout(900)

// ---------- C) Mağaza: Master Ball satılmıyor, fiyatlar dengeli ----------
await page.keyboard.press('b')
await page.waitForTimeout(600)
const shopTab = page.getByRole('button', { name: 'Market', exact: true })
if (await shopTab.count()) { await shopTab.click(); await page.waitForTimeout(500) }
result.shop = await page.evaluate(() => {
  const dialog = document.querySelector('[role="dialog"][aria-label="Çanta ve PokéMart"]')
  const dialogText = dialog?.innerText ?? ''
  const buyButtons = [...(dialog?.querySelectorAll('button') ?? [])].filter((el) => /^Al · \d+ altın/.test(el.textContent?.trim() ?? ''))
  const priceOf = (name) => {
    const btn = buyButtons.find((el) => (el.parentElement?.textContent ?? '').includes(name))
    const match = btn?.textContent?.match(/(\d+)/)
    return match ? Number(match[1]) : null
  }
  return {
    shopTabOpen: /Market/.test(dialogText) && /Poké Ball/.test(dialogText),
    masterBallListed: /Master Ball/.test(dialogText),
    pokeball: priceOf('Poké Ball'),
    greatball: priceOf('Great Ball'),
    ultraball: priceOf('Ultra Ball'),
    potion: priceOf('Potion'),
    evoCrystal: priceOf('Evrim Kristali'),
  }
})
result.shop.ok = result.shop.shopTabOpen === true && result.shop.masterBallListed === false
  && result.shop.pokeball === 150 && result.shop.greatball === 400 && result.shop.ultraball === 900
  && result.shop.potion === 180 && result.shop.evoCrystal === 2200
await page.screenshot({ path: resolve(out, 'shop.png') })
await page.keyboard.press('Escape')
await page.waitForTimeout(500)

// ---------- D) PC kutusundan serbest bırakma ----------
const rawSave = await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY)
await page.close()
const injectedSave = rawSave ? JSON.parse(rawSave) : null
if (injectedSave?.party?.length) {
  injectedSave.pcBox = [{ ...injectedSave.party[0], uid: 'qa-release-1', name: 'QA Bırakma' }]
}
const boxPage = await context.newPage()
boxPage.on('pageerror', (error) => errors.push(error.message))
await boxPage.addInitScript(([key, value]) => {
  localStorage.setItem(key, value)
}, [SAVE_KEY, JSON.stringify(injectedSave)])
await boxPage.goto(base, { waitUntil: 'networkidle' })
await boxPage.waitForSelector('.map-window', { timeout: 15000 })
await boxPage.waitForTimeout(1200)
await boxPage.getByRole('button', { name: 'Menü', exact: true }).click()
await boxPage.getByRole('button', { name: 'PC Kutusu', exact: true }).click()
await boxPage.locator('[data-pc-uid="qa-release-1"]').click()
await boxPage.waitForSelector('[data-pc-box]', { timeout: 15000 })
await boxPage.waitForTimeout(500)
const before = await boxPage.evaluate(() => ({
  box: Number(document.querySelector('[data-pc-box]')?.getAttribute('data-pc-box') ?? -1),
  releaseButtons: document.querySelectorAll('[data-release-uid]').length,
}))
await boxPage.locator('[data-release-uid="qa-release-1"]').click()
const confirm = boxPage.locator('[data-confirm-action]')
await confirm.waitFor()
if (await boxPage.locator('[data-release-uid]').count() !== 1) throw new Error('Onay öncesi PC kaydı değişti')
await confirm.locator('[data-confirm]').click()
await boxPage.waitForFunction(key => JSON.parse(localStorage.getItem(key)).pcBox.length === 0, SAVE_KEY)
const after = await boxPage.evaluate((key) => {
  const parsed = JSON.parse(localStorage.getItem(key) ?? '{}')
  return {
    box: Number(document.querySelector('[data-pc-box]')?.getAttribute('data-pc-box') ?? -1),
    releaseButtons: document.querySelectorAll('[data-release-uid]').length,
    savedPcBox: parsed.pcBox?.length ?? null,
  }
}, SAVE_KEY)
await boxPage.screenshot({ path: resolve(out, 'pcbox.png') })
result.pcBox = { injected: { pcBox: injectedSave?.pcBox?.length ?? 0 }, before, after }
result.pcBox.ok = before.releaseButtons === 1 && after.releaseButtons === 0 && after.box === 0 && after.savedPcBox === 0

// ---------- E) Avatar seçici, ilerleme çubuğu ve sprite boyut eşitliği ----------
const avatarRoster = [
  { speciesId: 'charmander', name: 'Charmander', dexNumber: 4, uid: 'qa-av-1' },
  { speciesId: 'squirtle', name: 'Squirtle', dexNumber: 7, uid: 'qa-av-2' },
  { speciesId: 'bulbasaur', name: 'Bulbasaur', dexNumber: 1, uid: 'qa-av-3' },
  { speciesId: 'eevee', name: 'Eevee', dexNumber: 133, uid: 'qa-av-4' },
]
const avatarSave = injectedSave ? {
  ...injectedSave,
  party: avatarRoster.map((mon) => ({ ...injectedSave.party[0], ...mon, shiny: false, fainted: false })),
  pokedex: Object.fromEntries(avatarRoster.map((mon) => [mon.speciesId, 'caught'])),
} : null

const even = (grid) => !!grid && grid.count > 1 && grid.spread !== null && grid.spread <= 2

async function runAvatarAudit(viewport, tag) {
  const ctx = await browser.newContext({ viewport })
  const page = await ctx.newPage()
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(([key, value]) => {
    localStorage.setItem(key, value)
  }, [SAVE_KEY, JSON.stringify(avatarSave)])
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.waitForSelector('.map-window', { timeout: 15000 })
  await page.waitForTimeout(1200)

  /** Görünen artwork boyutu = kutunun genişliği × opak dolgu oranı. */
  const measureArt = (selector) => page.evaluate((sel) => {
    const scope = document.querySelector(sel)
    if (!scope) return null
    const imgs = [...scope.querySelectorAll('img[data-sprite-state="ready"]')].slice(0, 12)
    const rows = imgs.map((img) => {
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      const ctx2 = canvas.getContext('2d')
      if (!ctx2 || !canvas.width) return null
      ctx2.drawImage(img, 0, 0)
      const { data } = ctx2.getImageData(0, 0, canvas.width, canvas.height)
      let minX = canvas.width, minY = canvas.height, maxX = -1, maxY = -1
      for (let y = 0; y < canvas.height; y++) {
        for (let x = 0; x < canvas.width; x++) {
          if (data[(y * canvas.width + x) * 4 + 3] > 16) {
            if (x < minX) minX = x
            if (x > maxX) maxX = x
            if (y < minY) minY = y
            if (y > maxY) maxY = y
          }
        }
      }
      const fill = maxX < 0 ? 1 : Math.max(maxX - minX + 1, maxY - minY + 1) / canvas.width
      const box = img.getBoundingClientRect().width
      return { alt: img.getAttribute('alt'), art: Math.round(box * fill) }
    }).filter((row) => row && row.art > 0)
    const arts = rows.map((r) => r.art)
    return {
      count: rows.length,
      min: arts.length ? Math.min(...arts) : null,
      max: arts.length ? Math.max(...arts) : null,
      spread: arts.length ? Math.max(...arts) - Math.min(...arts) : null,
      sample: rows.slice(0, 4),
    }
  }, selector)

  const audit = { viewport: `${viewport.width}x${viewport.height}`, trigger: await page.locator('[data-avatar-trigger="map"]').count() }
  await page.locator('[data-avatar-trigger="map"]').click()
  await page.waitForSelector('[data-avatar-picker="open"]', { timeout: 8000 })
  await page.waitForTimeout(900)
  audit.pickerOpen = await page.locator('[data-avatar-picker="open"]').count() === 1
  audit.pickerGrid = await measureArt('[data-avatar-picker="open"] [data-avatar-grid]')
  audit.progress = await page.evaluate(() => {
    const bar = document.querySelector('[data-avatar-picker="open"] [data-avatar-progress]')
    const fill = bar?.querySelector('[data-avatar-progress-bar]')
    return {
      present: !!bar,
      percent: Number(bar?.getAttribute('data-avatar-progress') ?? -1),
      next: bar?.getAttribute('data-avatar-progress-next') ?? null,
      caught: Number(bar?.getAttribute('data-avatar-progress-caught') ?? -1),
      barWidth: fill ? Math.round(fill.getBoundingClientRect().width) : null,
      trackWidth: bar ? Math.round(bar.querySelector('.h-1\\.5')?.getBoundingClientRect().width ?? 0) : null,
    }
  })
  await page.screenshot({ path: resolve(out, `avatar-picker-${tag}.png`) })

  await page.locator('[data-avatar-picker="open"] [data-avatar="eevee"]').click()
  await page.getByRole('button', { name: /Avatarı Kaydet/ }).click()
  await page.waitForTimeout(900)
  audit.afterSave = await page.evaluate((key) => {
    const avatar = document.querySelector('.trainer-profile .trainer-avatar')
    const parsed = JSON.parse(localStorage.getItem(key) ?? '{}')
    return {
      headerSpecies: avatar?.getAttribute('data-avatar-species') ?? null,
      saved: parsed.avatarSpeciesId ?? null,
      pickerClosed: !document.querySelector('[data-avatar-picker="open"]'),
    }
  }, SAVE_KEY)
  await page.screenshot({ path: resolve(out, `avatar-saved-${tag}.png`) })

  await page.getByRole('button', { name: /Pokédex/ }).first().click()
  await page.waitForSelector('[data-pokedex-grid]', { timeout: 15000 })
  await page.waitForTimeout(1200)
  audit.pokedexGrid = await measureArt('[data-pokedex-grid]')
  await page.screenshot({ path: resolve(out, `avatar-pokedex-${tag}.png`) })
  await page.keyboard.press('Escape')
  await page.waitForTimeout(600)

  await page.getByRole('button', { name: 'Vahşi Pokémon Ara' }).click({ force: true })
  await page.waitForSelector('.move-card', { timeout: 15000 })
  await page.waitForTimeout(1200)
  audit.roster = await measureArt('[data-team-roster]')

  // Savaş ekranındaki eğitmen avatarı da seçiciyi açmalı.
  audit.battleTrigger = await page.locator('[data-avatar-trigger="battle"]').count()
  if (audit.battleTrigger === 1) {
    await page.locator('[data-avatar-trigger="battle"]').click()
    await page.waitForSelector('[data-avatar-picker="open"]', { timeout: 8000 })
    await page.waitForTimeout(700)
    audit.battlePickerOpen = await page.locator('[data-avatar-picker="open"]').count() === 1
    audit.battlePickerGrid = await measureArt('[data-avatar-picker="open"] [data-avatar-grid]')
    await page.screenshot({ path: resolve(out, `avatar-battle-picker-${tag}.png`) })
    await page.keyboard.press('Escape')
    await page.waitForTimeout(400)
  }
  await page.screenshot({ path: resolve(out, `avatar-roster-${tag}.png`) })

  audit.ok = audit.trigger === 1 && audit.pickerOpen === true
    && even(audit.pickerGrid) && even(audit.pokedexGrid)
    && (audit.roster === null || audit.roster.count <= 1 || even(audit.roster))
    && audit.afterSave.headerSpecies === 'eevee'
    && audit.afterSave.saved === 'eevee'
    && audit.afterSave.pickerClosed === true
    && audit.progress.present === true && audit.progress.percent === 80
    && audit.progress.next === '5' && audit.progress.caught === 4
    && audit.progress.barWidth !== null && audit.progress.barWidth > 0
    && audit.battleTrigger === 1 && audit.battlePickerOpen === true
    && even(audit.battlePickerGrid)
  await ctx.close()
  return audit
}

result.avatar = {
  desktop: await runAvatarAudit({ width: 1280, height: 900 }, 'desktop'),
  mobile: await runAvatarAudit({ width: 390, height: 844 }, 'mobile'),
}
result.avatar.ok = result.avatar.desktop.ok && result.avatar.mobile.ok

result.ok = result.entry.ok && result.arena.ok && result.shop.ok && result.pcBox.ok && result.avatar.ok && errors.length === 0
writeFileSync(resolve(out, 'plan5-results.json'), JSON.stringify(result, null, 2))
await browser.close()
console.log(JSON.stringify(result, null, 2))
if (!result.ok) process.exitCode = 1
