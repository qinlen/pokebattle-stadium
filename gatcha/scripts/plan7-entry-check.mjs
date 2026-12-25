import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright-core'

const chrome = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()
const browser = await chromium.launch({ executablePath: chrome, headless: true })
const page = await browser.newPage({ viewport: { width: 320, height: 568 }, hasTouch: true })
const errors = []
page.on('pageerror', error => errors.push(error.message))
page.setDefaultTimeout(12000)
const button = name => page.getByRole('button', { name, exact: true })
const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('pokebattle_rpg_save_v3')))
const map = async () => {
  await page.locator('.map-window').waitFor()
}

try {
  await page.goto(process.env.ARENA_DEV_URL ?? 'http://localhost:5173/')
  await page.locator('[data-starter="squirtle"]').tap()
  await page.getByLabel('Nesil', { exact: true }).selectOption('1')
  const start = button('Squirtle ile Maceraya Başla')
  const rect = await start.boundingBox()
  assert(rect.y >= 0 && rect.y + rect.height <= 568)
  await start.tap()
  await map()
  await button('Çanta').tap()
  await button('Market').tap()
  await page.getByRole('button', { name: /Al · 150 altın/ }).tap()
  await button('Çantayı kapat').tap()
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('pokebattle_rpg_save_v3'))?.inventory.pokeball === 9)
  const initial = await save()
  assert.equal(initial.party[0].speciesId, 'squirtle')
  assert.equal(initial.avatarSpeciesId, 'squirtle')
  assert.equal(initial.inventory.gold, 250)
  console.log('Partner ve mağaza geçti')

  const ids = []
  for (let i = 0; i < 5; i++) {
    await button('Vahşi Pokémon Ara').tap()
    await page.getByRole('button', { name: /Çanta ve Toplar/ }).tap()
    const ball = page.locator('[data-ball="pokeball"]')
    await ball.waitFor()
    // Yalnız bu izole sayfada atışın başarılı olmasını sağla.
    await page.evaluate(() => { window.originalRandom = Math.random; Math.random = () => 0.001 })
    await ball.tap()
    const summary = page.locator('.catch-summary [data-individual]')
    await summary.waitFor()
    await page.evaluate(() => { Math.random = window.originalRandom; delete window.originalRandom })
    const uid = await summary.getAttribute('data-individual')
    assert(uid && !ids.includes(uid))
    ids.push(uid)
    const level = page.getByRole('dialog', { name: 'Seviye atlama özeti' })
    if (await level.isVisible()) await level.getByRole('button').last().tap()
    if (i < 3) await button('Haritaya Dön').tap()
    else {
      assert.match(await page.locator('.catch-summary').innerText(), new RegExp('PC ' + (i - 2) + ' '))
      await button('PC’de incele').tap()
      assert.equal(await page.locator('[data-inspected-uid]').getAttribute('data-inspected-uid'), uid)
      await page.keyboard.press('Escape')
    }
    await map()
  }
  await page.reload()
  await map()
  const end = await save()
  assert.deepEqual(end.party.slice(1).map(m => m.uid), ids.slice(0, 3))
  assert.deepEqual(end.pcBox.map(m => m.uid), ids.slice(3))
  assert.equal(end.inventory.pokeball, 4)
  assert.equal(end.inventory.gold, 250)
  console.log('Yakalama, takım ve PC kaydı geçti')
  await button('Menü').tap()
  await button('PC Kutusu').tap()
  const pc = page.getByRole('dialog', { name: 'PC Depo Kutusu' })
  for (const [index, mon] of end.pcBox.entries()) {
    await pc.locator('[data-pc-uid]').nth(index).tap()
    const inspect = pc.getByRole('button', { name: new RegExp('^İncele · PC ' + (index + 1) + ' ·') })
    assert((await inspect.boundingBox()).height >= 44)
    await inspect.tap()
    assert.equal(await page.locator('[data-inspected-uid]').getAttribute('data-inspected-uid'), mon.uid)
    await page.keyboard.press('Escape')
  }
  assert.deepEqual((await save()).pcBox.map(m => m.uid), ids.slice(3))
  assert.deepEqual(errors, [])
  console.log('PC birey kartı geçti')
} catch (error) {
  console.error((await page.locator('body').innerText()).slice(-440), errors)
  throw error
} finally {
  await browser.close()
}
