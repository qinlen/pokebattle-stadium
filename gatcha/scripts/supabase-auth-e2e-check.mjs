import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const require = createRequire(import.meta.url)
const { chromium } = require('../../node_modules/playwright-core')

const baseUrl = process.env.CHECK_URL ?? 'http://localhost:4173/'
const mode = process.env.E2E_MODE ?? 'signup' // 'signup' | 'flow'
const email = process.env.E2E_EMAIL ?? ''
const password = process.env.E2E_PASSWORD ?? 'TestPass123!'
const username = process.env.E2E_USERNAME ?? ''

const outDir = resolve('docs/devlog-assets/v0.45')
mkdirSync(outDir, { recursive: true })

if (!email) {
  console.error('E2E_EMAIL required')
  process.exit(2)
}

const consoleErrors = []
const pageErrors = []

const browser = await chromium.launch()
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } })
  const page = await ctx.newPage()
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()) })
  page.on('pageerror', (e) => pageErrors.push(e.message))

  const readSupabaseTokens = () => page.evaluate(() => {
    const localKeys = Object.keys(localStorage).filter((k) => k.startsWith('sb-') && k.endsWith('-auth-token'))
    const sessionKeys = Object.keys(sessionStorage).filter((k) => k.startsWith('sb-') && k.endsWith('-auth-token'))
    return { localKeys, sessionKeys }
  })

  await page.goto(baseUrl, { waitUntil: 'networkidle' })
  await page.waitForSelector('[data-title-screen]', { timeout: 15000 })

  if (mode === 'signup') {
    await page.click('[data-auth-tab="register"]')
    await page.fill('input[autoComplete="username"]', username)
    await page.fill('input[autoComplete="email"]', email)
    await page.fill('input[autoComplete="new-password"]', password)
    await page.click('[data-auth-submit]')
    await page.waitForTimeout(2500)
    const slotVisible = await page.locator('[data-slot-card="1"]').isVisible().catch(() => false)
    const alertText = await page.locator('[role="alert"]').textContent().catch(() => '')
    console.log(JSON.stringify({ mode, email, username, slotVisible, alertText, consoleErrors, pageErrors }, null, 2))
    process.exit(0)
  }

  // Stage 2: Sign in with Remember Me CHECKED
  await page.click('[data-auth-tab="login"]')
  await page.fill('input[autoComplete="email"]', email)
  await page.fill('input[autoComplete="current-password"]', password)
  const remChecked = await page.locator('[data-remember-me]').isChecked()
  if (!remChecked) await page.locator('[data-remember-me]').check()
  await page.click('[data-auth-submit]')
  await page.waitForSelector('[data-slot-card="1"]', { timeout: 15000 })
  await page.waitForTimeout(600)

  const tokensRememberOn = await readSupabaseTokens()
  await page.screenshot({ path: resolve(outDir, 'cloud-slots-pastel.png'), fullPage: false })

  // Switch theme to Cyber and capture slot card screenshot
  await page.click('button[aria-label="Tema değiştir"]')
  await page.waitForTimeout(350)
  await page.screenshot({ path: resolve(outDir, 'cloud-slots-cyber.png'), fullPage: false })

  // Reload to verify Remember Me keeps session WITHOUT asking for password
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('[data-slot-card="1"]', { timeout: 15000 })
  const stayedSignedInAfterReload = await page.locator('[data-slot-card="1"]').isVisible()

  // Stage 3: Start Slot 1 new adventure -> Charmander -> Map -> wait for cloud save sync
  await page.click('[data-slot-card="1"] button')
  await page.waitForSelector('[data-starter="charmander"]', { timeout: 15000 })
  await page.fill('[data-trainer-name-input]', 'Ash99')
  await page.click('button[aria-label*="Maceraya Başla"]')
  await page.waitForSelector('.world-layout', { timeout: 15000 })
  // Wait for 4s debounced cloud save + network roundtrip
  await page.waitForTimeout(6500)
  const cloudBadge = await page.locator('[data-cloud-badge]').getAttribute('data-cloud-badge').catch(() => null)

  // Open Summon Altar -> claim daily free summon (cloud UTC RPC!)
  await page.click('button[data-label="Menü"]')
  await page.waitForTimeout(250)
  await page.click('[data-summon-trigger]')
  await page.waitForSelector('.summon-hall', { timeout: 10000 })
  await page.waitForTimeout(1500)
  const dailyEnabled = await page.locator('[data-summon-daily]').isEnabled().catch(() => false)
  let dailyClaimed = false
  if (dailyEnabled) {
    await page.click('[data-summon-daily]')
    await page.waitForTimeout(2500)
    dailyClaimed = true
  }
  await page.keyboard.press('Escape')
  await page.waitForTimeout(400)

  // Stage 4: Sign out via Settings -> verify tokens cleared and reload shows login form
  await page.click('button[data-label="Menü"]')
  await page.waitForTimeout(250)
  await page.click('button:has-text("Ayarlar"), button:has-text("Settings")')
  await page.waitForSelector('[data-settings-signout]', { timeout: 5000 })
  await page.click('[data-settings-signout]')
  await page.waitForSelector('[data-auth-submit]', { timeout: 15000 })
  const tokensAfterSignOut = await readSupabaseTokens()

  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('[data-auth-submit]', { timeout: 15000 })
  const loginFormAfterReload = await page.locator('[data-auth-submit]').isVisible()

  // Sign in again with Remember Me UNCHECKED -> verify token is ONLY in sessionStorage
  await page.fill('input[autoComplete="email"]', email)
  await page.fill('input[autoComplete="current-password"]', password)
  await page.locator('[data-remember-me]').uncheck()
  await page.click('[data-auth-submit]')
  await page.waitForSelector('[data-slot-card="1"]', { timeout: 15000 })
  const tokensRememberOff = await readSupabaseTokens()

  const ok =
    consoleErrors.length === 0 &&
    pageErrors.length === 0 &&
    tokensRememberOn.localKeys.length > 0 &&
    tokensRememberOn.sessionKeys.length === 0 &&
    stayedSignedInAfterReload &&
    cloudBadge === 'saved' &&
    dailyClaimed &&
    tokensAfterSignOut.localKeys.length === 0 &&
    tokensAfterSignOut.sessionKeys.length === 0 &&
    loginFormAfterReload &&
    tokensRememberOff.sessionKeys.length > 0 &&
    tokensRememberOff.localKeys.length === 0

  console.log(JSON.stringify({
    ok,
    tokensRememberOn,
    stayedSignedInAfterReload,
    cloudBadge,
    dailyEnabled,
    dailyClaimed,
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
