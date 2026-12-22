import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const dir = fileURLToPath(new URL('../artifacts/plan10/', import.meta.url))
mkdirSync(dir, {recursive:true})
const executablePath = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()
const browser = await chromium.launch({ executablePath })
const url = process.env.ARENA_DEV_URL ?? 'http://127.0.0.1:5173/'
const page = await browser.newPage({viewport:{width:320,height:568},hasTouch:true,reducedMotion:'reduce'})
const errors = []
page.on('pageerror',e=>errors.push(e.message))
page.setDefaultTimeout(10000)
const wait = ms => page.waitForTimeout(ms)
const button = name => page.getByRole('button',{name,exact:true})
const choose = async text => page.locator('.dialogue-box button').filter({hasText:text}).first().click()
const save = () => page.evaluate(()=>JSON.parse(localStorage.pokebattle_rpg_save_v3))
const tracker = page.locator('[data-tracked]')
const close = async () => {
  await page.keyboard.press('Escape')
  await page.locator('.dialogue-box').waitFor({state:'hidden'})
  await wait(180)
}
const go = page.locator('.tracker-go')
async function advanceGoal() {
  const current = await tracker.innerText()
  await go.click()
  await page.waitForFunction(text => document.querySelector('[data-tracked]')?.innerText !== text, current)
  await page.locator('.courier[data-gait="idle"]').waitFor()
}
const talk = () => page.getByRole('dialog',{name:'Scout Leo diyaloğu'}).waitFor()

try {
  // Yalnızca bu yeni tarayıcı bağlamında rastgele çim savaşını önle.
  await page.addInitScript(() => {
    const original = Math.random
    Math.random = () => 0.6 + original()*0.39
  })
  await page.goto(url)
  await page.locator('[data-starter=squirtle]').click()
  await button('Squirtle ile Maceraya Başla').click()
  await button('Görevi daralt').click()
  await button('Görevi genişlet').click()
  await go.click()
  await talk()
  await choose('Kırk üçüncü iz')
  await choose('Mektubu kim')
  await choose('Mektubu birlikte')
  await choose('Kabul et')
  await close()
  assert.match(await tracker.innerText(),/Kırk üçüncü iz/)
  // 12–17 adım arasında gündüz teklifi Delikli yapraklar.
  await button('Görevi sabitle').click()
  await advanceGoal()
  if ((await save()).journal.steps < 12) await advanceGoal()
  await button('Mini haritayı aç').click()
  await page.locator('.route-map [data-pin=npc]').first().click()
  await talk()
  const offer = page.locator('.dialogue-box button').filter({hasText:'Delikli yapraklar'})
  if (!await offer.isVisible()) await page.locator('.more-topics summary').click()
  await choose('Delikli yapraklar')
  await choose('Kabul et')
  await close()
  await page.getByRole('button',{name:/Görevi değiştir/}).click()
  const side = page.locator('[data-quest-id]').filter({hasText:'Delikli yapraklar'})
  await page.waitForFunction(()=>JSON.parse(localStorage.pokebattle_rpg_save_v3).journal.tracked === document.querySelector('[data-tracked]').dataset.tracked)
  const id = await tracker.getAttribute('data-tracked')
  assert(id && id === (await save()).journal.tracked)
  const bounds = await tracker.boundingBox()
  assert(bounds.height >= 36 && bounds.y + bounds.height <= (await page.locator('.map-window').boundingBox()).y)
  await advanceGoal()
  await advanceGoal()
  assert.match(await tracker.innerText(),/2\/4/)
  await page.screenshot({path:dir+'quest-half.png'})
  await advanceGoal()
  await advanceGoal()
  await page.locator('[data-tracked][data-state=ready]').waitFor()
  assert((await tracker.boundingBox()).height <= 90)
  await page.waitForFunction(id=>JSON.parse(localStorage.pokebattle_rpg_save_v3).journal.entries[id].credit[0].length===4,id)
  await page.reload()
  await page.locator('[data-tracked][data-state=ready]').waitFor()
  assert.equal(await tracker.getAttribute('data-tracked'),id)
  await page.screenshot({path:dir+'quest-ready.png'})
  await tracker.click()
  assert(await side.evaluate(el=>document.activeElement===el))
  await choose('Teslim için git')
  await talk()
  await choose('Teslim et')
  await choose('Şimdilik')
  await close()
  assert.match(await tracker.innerText(),/Ödül bekliyor/)
  assert((await tracker.boundingBox()).height <= 90)
  const before = await save()
  assert.equal(before.inventory.gold,400)
  await page.screenshot({path:dir+'quest-reward.png'})
  await tracker.click()
  assert(await side.evaluate(el=>document.activeElement===el))
  await choose('Ödülü al')
  await close()
  const after = await save()
  assert.equal(after.inventory.gold,470)
  assert.equal(after.inventory.pokeball,10)
  assert.equal(after.journal.entries[id].claimed,true)
  assert.match(await tracker.innerText(),/Kırk üçüncü iz/)
  assert.deepEqual(errors,[])
  console.log('İki görev, sabitleme, ilerleme, yenileme, teslim, ertelenmiş ödül ve otomatik dönüş geçti.')
} catch (error) {
  console.log((await page.locator('body').innerText()).slice(-550))
  throw error
} finally {
  await browser.close()
}
