// "Devam Et" sonrası sayfa yenilenince oyuncunun haritaya girdiğini doğrular.
// StrictMode (geliştirme) ilk render'ı iki kez çalıştırdığı için giriş işareti
// başlatıcıda silinirse oyuncu kapak ekranına geri düşüyordu.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const base = process.env.ARENA_DEV_URL ?? 'http://127.0.0.1:5173/'
const outDir = resolve(process.env.SHOT_DIR ?? 'artifacts/continue-reload')
mkdirSync(outDir, { recursive: true })
const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()

const SAVE_KEY = 'pokebattle_rpg_save_v3'
const browser = await chromium.launch({ executablePath: chrome, headless: true })
try {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  page.setDefaultTimeout(20000)

  // 1) Yeni slot akışı: reload + enter=starter → başlangıç ekranı açılmalı.
  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await page.evaluate(() => { localStorage.clear(); sessionStorage.setItem('pokebattle.enter', 'starter') })
  await page.reload({ waitUntil: 'networkidle' })
  await page.locator('[data-trainer-name-input]').waitFor({ state: 'attached' })
  assert.equal(await page.evaluate(() => sessionStorage.getItem('pokebattle.enter')), null, 'giriş işareti temizlenmeli')

    await page.locator('[data-trainer-name-input]').fill('DevamQA')
  await page.getByRole('button', { name: /ile Maceraya Başla/ }).click()
  await page.waitForSelector('.map-window', { timeout: 15000 })
  await page.waitForFunction((key) => {
    try { return JSON.parse(localStorage.getItem(key) ?? '{}').party?.length >= 1 } catch { return false }
  }, SAVE_KEY)

  // 2) Kayıtlı slota "Devam Et": reload + enter=map → harita açılmalı, kapağa düşmemeli.
  await page.evaluate(() => sessionStorage.setItem('pokebattle.enter', 'map'))
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForSelector('.map-window', { timeout: 15000 })
  await page.waitForTimeout(1500)
  assert.ok(await page.locator('.map-window').isVisible(), '1.5 sn sonra hâlâ haritada olmalı')
  assert.equal(await page.evaluate(() => sessionStorage.getItem('pokebattle.enter')), null, 'giriş işareti temizlenmeli')
  await page.screenshot({ path: resolve(outDir, 'continue-map.png') })

  // 3) İşaret tüketildi: sıradaki normal yenileme kapak ekranını açmalı.
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  assert.equal(await page.locator('.map-window').count(), 0, 'işaretsiz yenileme kapak ekranında açılmalı')
  console.log('continue-reload-check: OK')
  await ctx.close()
} finally {
  await browser.close()
}


