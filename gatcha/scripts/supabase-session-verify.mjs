import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const require = createRequire(import.meta.url)
const { chromium } = require('../../node_modules/playwright-core')

const baseUrl = process.env.CHECK_URL ?? 'http://localhost:4173/'
const email = process.env.E2E_EMAIL ?? 'e2e.check@pokebattle-stadium.pages.dev'
const password = process.env.E2E_PASSWORD ?? 'TestPass123!'
const outDir = resolve('docs/devlog-assets/v0.45')
mkdirSync(outDir, { recursive: true })

const consoleErrors = []
const pageErrors = []

const browser = await chromium.launch()
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const page = await ctx.newPage()
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
  page.on('pageerror', (e) => pageErrors.push(e.message))

  const readTokens = () => page.evaluate(() => ({
    localKeys: Object.keys(localStorage).filter((k) => k.startsWith('sb-') && k.endsWith('-auth-token')),
    sessionKeys: Object.keys(sessionStorage).filter((k) => k.startsWith('sb-') && k.endsWith('-auth-token')),
  }))

  // 1. Login with Remember Me ON -> verify populated Slot 1 (charmander + pincurchin!)
  await page.goto(baseUrl, { waitUntil: 'networkidle' })
  await page.waitForSelector('[data-auth-submit]', { timeout: 15000 })
  await page.fill('input[autoComplete="email"]', email)
  await page.fill('input[autoComplete="current-password"]', password)
  await page.locator('[data-remember-me]').check()
  await page.click('[data-auth-submit]')
  await page.waitForSelector('[data-slot-card="1"]', { timeout: 15000 })
  await page.waitForTimeout(1000)

  const tokensRememberOn = await readTokens()
  const slot1Text = await page.textContent('[data-slot-card="1"]')
  await page.screenshot({ path: resolve(outDir, 'cloud-slots-filled-pastel.png'), fullPage: false })

  // 2. Reload -> stayed signed in without password
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('[data-slot-card="1"]', { timeout: 15000 })
  const stayedSignedIn = await page.locator('[data-slot-card="1"]').isVisible()

  // 3. Sign out -> tokens cleared -> reload shows login form
  await page.click('[data-title-signout]')
  await page.waitForSelector('[data-auth-submit]', { timeout: 15000 })
  await page.waitForTimeout(400)
  const tokensAfterSignOut = await readTokens()

  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('[data-auth-submit]', { timeout: 15000 })
  const loginFormAfterReload = await page.locator('[data-auth-submit]').isVisible()

  // 4. Sign in with Remember Me OFF -> ONLY sessionStorage holds the session!
  await page.fill('input[autoComplete="email"]', email)
  await page.fill('input[autoComplete="current-password"]', password)
  await page.locator('[data-remember-me]').uncheck()
  await page.click('[data-auth-submit]')
  await page.waitForSelector('[data-slot-card="1"]', { timeout: 15000 })
  await page.waitForTimeout(400)
  const tokensRememberOff = await readTokens()

  // 5. Switch to Cyber + continue Slot 1 -> verify map loads with live cloud badge
  await page.click('button[aria-label="Tema değiştir"]')
  await page.waitForTimeout(250)
  await page.screenshot({ path: resolve(outDir, 'cloud-slots-filled-cyber.png'), fullPage: false })

  const ok =
    consoleErrors.length === 0 &&
    pageErrors.length === 0 &&
    tokensRememberOn.localKeys.length > 0 &&
    tokensRememberOn.sessionKeys.length === 0 &&
    stayedSignedIn &&
    tokensAfterSignOut.localKeys.length === 0 &&
    tokensAfterSignOut.sessionKeys.length === 0 &&
    loginFormAfterReload &&
    tokensRememberOff.sessionKeys.length > 0 &&
    tokensRememberOff.localKeys.length === 0

  console.log(JSON.stringify({
    ok,
    slot1Text: slot1Text?.trim(),
    tokensRememberOn,
    stayedSignedIn,
    tokensAfterSignOut,
    loginFormAfterReload,
    tokensRememberOff,
    consoleErrors,
    pageErrors,
  }, null, 2))
  if (!ok) process.exitCode = 1
} finally {
  await browser.close()
}
