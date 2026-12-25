import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

const executablePath = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()
const browser = await chromium.launch({ executablePath, headless: true })
const out = 'artifacts/overworld'
mkdirSync(out, { recursive: true })
const errors = []
const start = async (mobile = false) => {
  const page = await browser.newPage({
    viewport: mobile ? { width: 360, height: 640 } : { width: 1280, height: 800 },
    hasTouch: mobile, reducedMotion: mobile ? 'reduce' : 'no-preference',
  })
  page.setDefaultTimeout(9000)
  page.on('pageerror', err => errors.push(err.message))
  await page.goto(process.env.ARENA_DEV_URL ?? 'http://127.0.0.1:5173/')
  if (browser.contexts().length === 1) {
    for (const [id, path] of Object.entries({ bulbasaur:'Grass', charmander:'Fire', pikachu:'Electric', eevee:'Normal' })) {
      await page.locator('[data-starter="' + id + '"]').click()
      await page.locator('[data-partner-path="' + path + '"]').waitFor()
    }
  }
  await page.locator('[data-starter="squirtle"]').click()
  await page.locator('[data-partner-path="Water"]').waitFor()
  await page.getByRole('button', { name: /Squirtle ile Maceraya Başla/ }).click()
  await page.locator('[data-interact-hint="sign"]').waitFor()
  return page
}

const pos = page => page.locator('.map-window').getAttribute('data-player-pos')
const idle = page => page.locator('.courier[data-gait="idle"]').waitFor()
const at = (page, xy) => page.locator(`[data-player-pos="${xy}"]`).waitFor()
const shot = (page, name) => page.screenshot({ path: `${out}/${name}.png` })

try {
  const page = await start()
  const key = k => page.keyboard.press(k)
  // Yalnız izole test profilinde rastgele çim savaşını ve izleri devre dışı bırak.
  await page.evaluate(() => {
    const random = Math.random
    Math.random = () => 0.6 + random() * 0.39
  })
  await shot(page, 'meadow')
  await key('e')
  const sign = page.getByRole('dialog', { name: 'Yol tabelası' })
  await sign.waitFor()
  assert.equal(await sign.locator('[data-route]').count(), 4)
  await key('s')
  assert.equal(await pos(page), '3,3')
  await page.waitForTimeout(250)
  await shot(page, 'sign')
  await sign.locator('[data-route="heal"]').click()
  await at(page, '2,2')
  await idle(page)
  await page.locator('.map-heal .map-badge').click()
  await page.locator('[data-field="heal"]').waitFor()
  await key('Escape')
  await page.locator('.field-sign').click()
  await sign.waitFor()
  await sign.locator('[data-route="shrine"]').click()
  await page.getByText(/Durdur/).waitFor()
  await key('Escape')
  const stopped = await pos(page)
  await page.waitForTimeout(550)
  assert.equal(await pos(page), stopped)
  console.log('Tabela, kamp, otomatik yürüyüş ve iptal geçti')

  // Haritanın tamamını açıp doğrudan eğitmene tıkla.
  await page.locator('[title="Tüm haritayı göster"]').click()
  await page.locator('[data-map-npc="meadow-scout-1"] .map-figure').click()
  const chat = page.locator('[data-dialogue-npc="meadow-scout-1"]')
  await chat.waitFor()
  await key('e')
  await page.waitForTimeout(180)
  assert.equal(await chat.getAttribute('data-dialogue-progress'), '100')
  const first = await chat.locator('.dialogue-quote').innerText()
  await chat.getByText('Ne sayıyorsun?').click()
  await key('e')
  assert.match(await chat.locator('.dialogue-quote').innerText(), /Caterpie/)
  await shot(page, 'chat')
  assert.equal(await chat.getByRole('button', {name: 'Ne sayıyorsun?'}).count(), 0)
  await chat.getByText('İzler nereye gidiyor?').click()
  await key('e')
  await chat.locator('[data-choice="track"]').click()
  await page.locator('[data-field="clue"]').waitFor()
  await at(page, '3,10')
  await shot(page, 'discovery')
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('pokebattle_rpg_save_v3'))?.stories?.['meadow-scout-1'] === 'found')
  await page.reload()
  await page.locator('[data-interact-hint="meadow-scout-1"]').waitFor()
  await key('e')
  await chat.locator('[data-choice="report"]').click()
  await key('e')
  assert.match(await chat.locator('.dialogue-quote').innerText(), /kırk iki uçuşu/)
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('pokebattle_rpg_save_v3'))?.stories?.['meadow-scout-1'] === 'done')
  console.log('Leo, köprüdeki yaprak, kayıt ve dönüş geçti')
  await key('Escape')
  await key('e')
  await chat.waitFor()
  await key('e')
  assert.notEqual(await chat.locator('.dialogue-quote').innerText(), first)
  await chat.getByText('Düellonun şartları?').click()
  await key('e')
  assert.match(await chat.locator('.dialogue-quote').innerText(), /4, 5/)
  await chat.locator('[data-dialogue-challenge]').click()
  await page.getByRole('button', { name: /Savaş Çantası/ }).waitFor()
  console.log('Eğitmen, konu seçimi, tekrar görüşme ve düello geçti')

  const story = await start()
  await story.evaluate(() => {
    const random = Math.random
    Math.random = () => 0.6 + random() * 0.39
  })
  const journal = story.locator('[data-journal]')
  const leo = story.locator('[data-dialogue-npc="meadow-scout-1"]')
  const talk = () => story.getByRole('button', { name: 'Konuş', exact: true }).first().click()
  const read = () => story.evaluate(() => JSON.parse(localStorage.getItem('pokebattle_rpg_save_v3')))
  await story.keyboard.press('j')
  await journal.getByText('Yedinci Fener').waitFor()
  await shot(story, 'journal')
  await story.keyboard.press('Escape')
  await talk()
  for (const line of ['Hikâye · Kırk üçüncü iz', 'Mektubu kim bırakmış?', 'Mektubu birlikte okuyalım.']) {
    await leo.getByRole('button', { name: line }).click()
  }
  await story.keyboard.press('e')
  await shot(story, 'contract')
  await leo.locator('[data-quest="accept"]').click()
  await leo.getByText('Başka bir şey soracağım').click()
  await leo.getByText('Yan görev · Delikli yapraklar').click()
  await leo.locator('[data-quest="accept"]').click()
  await story.keyboard.press('Escape')
  assert.equal(Object.keys((await read()).journal.entries).length, 2)
  for (const [key, xy] of [['d','4,3'],['d','5,3'],['d','6,3'],['d','7,3'],['w','7,2']]) {
    await story.keyboard.press(key)
    await at(story, xy)
    await idle(story)
  }
  await story.keyboard.press('j')
  const deliver = journal.getByRole('button', {name:'Teslim için git · Scout Leo'})
  await deliver.waitFor()
  assert.equal(await journal.locator('.journal-pages > :first-child [data-quest-state="ready"]').count(), 1)
  await shot(story, 'delivery-journal')
  await story.setViewportSize({ width: 360, height: 640 })
  await shot(story, 'delivery-mobile-journal')
  assert(await deliver.evaluate(el => el.getBoundingClientRect().bottom <= innerHeight))
  await deliver.click()
  await leo.getByText('Teslime hazır', {exact:true}).waitFor()
  await story.keyboard.press('e')
  await story.waitForTimeout(280)
  await shot(story, 'delivery-mobile-chat')
  assert(await leo.locator('[data-quest="finish"]').evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().bottom <= innerHeight))
  await story.setViewportSize({ width: 1280, height: 800 })
  await shot(story, 'delivery-chat')
  await leo.locator('[data-quest="finish"]').click()
  await leo.getByText('Görev tamamlandı', {exact:true}).waitFor()
  await story.keyboard.press('e')
  await story.waitForTimeout(260)
  await shot(story, 'delivery-complete')
  await leo.getByText('Şimdilik sende kalsın.').click()
  await story.keyboard.press('Escape')
  assert.equal((await read()).inventory.gold, 400)
  await talk()
  await leo.getByText('Ödül bekliyor').waitFor()
  assert.equal(await leo.locator('[data-quest="finish"]').count(), 0)
  await story.keyboard.press('Escape')
  await story.keyboard.press('j')
  await journal.getByText('Lass Maya · Yanına git').click()
  const maya = story.locator('[data-dialogue-npc="meadow-scout-2"]')
  await maya.locator('[data-quest="visit"]').click()
  await maya.getByRole('button', { name: 'Öbür elinde ne tutuyorsun?' }).click()
  await story.keyboard.press('e')
  await shot(story, 'witness')
  await story.keyboard.press('Escape')
  await story.keyboard.press('j')
  await journal.locator('details.witness summary').click()
  await journal.getByText(/Bir çiçek/).waitFor()
  await shot(story, 'journal-progress')
  await story.reload()
  await story.getByRole('button', { name: 'Macera günlüğü' }).click()
  await journal.locator('details.witness summary').waitFor()
  await journal.getByText('Ödüller (1)').waitFor()
  await journal.getByText('Ödüllere git ›').click()
  await journal.getByText('Görev tamamlandı').waitFor()
  await journal.getByText('Ödülü al').click()
  await journal.getByText('Ödüller (0)').waitFor()
  await story.reload()
  await story.getByRole('button', { name: 'Macera günlüğü' }).click()
  await journal.getByText('Ödüller (0)').waitFor()
  await journal.getByRole('button', { name: 'Arşiv' }).click()
  await journal.getByText('Ödül alındı', { exact:true }).waitFor()
  const saved = await read()
  assert.equal(saved.inventory.gold, 470)
  assert.equal(saved.inventory.pokeball, 10)
  assert.equal(saved.journal.entries['story-meadow-scout-1'].path, 0)
  console.log('Hikâye seçimi, çim keşfi, yan görev teslimi, ertelenen ödül ve yeniden yükleme geçti')

  await story.keyboard.press('Escape')
  await story.evaluate(() => {
    const random = Math.random
    Math.random = () => 0.6 + random() * 0.39
  })
  await talk()
  await leo.getByText('Yoldaş · Dere postası').click()
  await leo.locator('[data-quest="accept"]').click()
  await leo.getByText('İşaretli yere git').click()
  const site = story.locator('[data-field="partner"]')
  await site.waitFor()
  await at(story, '4,10')
  await site.getByText('Şişeyi dibe bastır').click()
  await site.getByText(/başını sallıyor/).waitFor()
  await shot(story, 'partner-puzzle')
  await site.getByText('Arkadan küçük bir dalga gönder').click()
  await site.locator('[data-shortcut]').click()
  await at(story, '2,2')
  await talk()
  await leo.getByText('Teslim et · Dere postası').click()
  await leo.getByText('Görev tamamlandı').waitFor()
  await leo.locator('[data-quest="claim"]').click()
  await leo.getByText('Ödül alındı', {exact:true}).waitFor()
  await story.reload()
  await story.getByRole('button', { name: 'Macera günlüğü' }).click()
  await journal.locator('[data-partner-link]').click()
  await journal.locator('[data-partner-bond="1"]').waitFor()
  await journal.getByText('Kestirmeye git').waitFor()
  assert.equal((await read()).inventory.greatball, 3)
  await shot(story, 'partner-complete')
  console.log('Beş başlangıç yolu, yanlış cevap, keşif, kestirme, teslim, bağ ve kayıt geçti')

  const mobile = await start(true)
  await mobile.getByRole('button', { name: 'Macera günlüğü' }).tap()
  const book = mobile.locator('[data-journal]')
  await book.waitFor()
  await shot(mobile, 'journal-mobile')
  assert(await book.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().bottom <= innerHeight))
  await book.getByRole('button', {name:'Yoldaş',exact:true}).tap()
  await book.locator('[data-partner-bond="0"]').waitFor()
  assert(await book.locator('nav').evaluate(el => el.scrollWidth <= el.clientWidth))
  await shot(mobile, 'partner-mobile')
  await book.locator('.dialogue-close').tap()
  await mobile.locator('[data-interact-hint="sign"]').tap()
  const panel = mobile.locator('.dialogue-box')
  await panel.waitFor()
  await shot(mobile, 'mobile-sign')
  assert(await panel.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().bottom <= innerHeight))
  await panel.locator('.dialogue-close').tap()
  await mobile.locator('[data-joystick]').waitFor()
  await shot(mobile, 'mobile-map')
  const stick = await mobile.locator('[data-joystick]').boundingBox()
  const x = stick.x + stick.width / 2
  const y = stick.y + stick.height / 2
  await mobile.mouse.move(x, y + 30)
  await mobile.mouse.down()
  await at(mobile, '3,4')
  await mobile.mouse.move(x + 31, y)
  await at(mobile, '4,4')
  await mobile.mouse.up()
  await idle(mobile)
  assert.equal(await pos(mobile), '4,4')
  await mobile.locator('button[title="Koşmayı aç"]').tap()
  await mobile.locator('[data-dir="down"]').tap()
  await at(mobile, '4,5')
  await idle(mobile)
  await mobile.locator('.map-shop .map-badge').tap()
  await mobile.getByRole('button', { name: 'Çantayı kapat' }).waitFor()
  console.log('Mobil tabela, sürükleme, koşu ve mağaza geçti')
  const field = await start(true)
  await field.waitForFunction(() => !!localStorage.getItem('pokebattle_rpg_save_v3'))
  // Bu tarayıcı bağlamındaki kayıt dışında veri kullanılmaz.
  await field.addInitScript(() => {
    const key = 'pokebattle_rpg_save_v3'
    const save = JSON.parse(localStorage.getItem(key))
    save.playerPos = { x: 9, y: 13 }
    save.worldMarks = [{ regionId: save.regionId, x: 9, y: 13, kind: 'fire', createdAt: Date.now(),
      expiresAt: Date.now() + 120000, id: 'test', sourceUid: 'test' }]
    localStorage.setItem(key, JSON.stringify(save))
  })
  await field.reload()
  await field.locator('[data-mark-kind="fire"]').tap()
  const info = field.locator('[data-field="mark"]')
  await info.waitFor()
  assert.match(await info.innerText(), /%42/)
  await shot(field, 'mark')
  await info.getByText('Haritaya dön').tap()
  await shot(field, 'south')
  await field.locator('.map-shrine .map-badge').tap()
  await field.locator('[data-field="shrine"]').getByText('Haritaya dön').tap()
  await field.locator('[title="Tüm haritayı göster"]').tap()
  await shot(field, 'south-overview')
  await field.locator('.map-shrine .map-badge').tap()
  const shrine = field.locator('[data-field="shrine"]')
  await shrine.waitFor()
  await shot(field, 'shrine')
  await shrine.getByText('Haritaya dön').tap()
  await field.keyboard.press('e')
  await shrine.waitFor()
  const locked = shrine.getByRole('button', { name: 'Çağrı kilitli' })
  assert(await locked.isDisabled())
  // İki ayrı kazanılmış hakkı yalnız test profiline yükle.
  await field.addInitScript(() => {
    if (!sessionStorage.getItem('grantOnce')) return
    sessionStorage.removeItem('grantOnce')
    const key = 'pokebattle_rpg_save_v3'
    const s = JSON.parse(localStorage.getItem(key))
    s.journal.charges[s.regionId] = { wins: 2, squares: ['3,3','4,3','5,3','6,3','7,3','7,2','4,4','3,4'] }
    localStorage.setItem(key, JSON.stringify(s))
  })
  const reopen = async grant => {
    if (grant) await field.evaluate(() => sessionStorage.setItem('grantOnce', '1'))
    await field.reload()
    await field.locator('.map-shrine .map-badge').tap()
    await shrine.waitFor()
  }
  await reopen(true)
  // Başarısız bir kayıt çağrıyı başlatmamalı, oyuncunun hakkı kalmalı.
  await field.evaluate(() => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key === 'pokebattle_rpg_save_v3') throw new DOMException('test', 'QuotaExceededError')
      return original.call(this, key, value)
    }
    window.restoreWrite = () => { Storage.prototype.setItem = original }
  })
  await shrine.getByText(/Pokémon çağır/).tap()
  await shrine.getByText(/Hakkın harcanmadı/).waitFor()
  await field.evaluate(() => { window.restoreWrite(); Math.random = () => 0.9 })
  await shrine.getByText(/Pokémon çağır/).tap()
  await shrine.getByText(/hiçbir Pokémon/).waitFor()
  assert(await locked.isDisabled())
  await shot(field, 'shrine-spent')
  await reopen(false)
  assert(await locked.isDisabled())
  await reopen(true)
  await field.evaluate(() => {
    const random = Math.random
    Math.random = () => random() * 0.5
  })
  await shrine.getByText(/Pokémon çağır/).tap()
  await field.getByRole('button', {name:/Çanta ve Toplar/}).waitFor()
  const consumed = await field.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('pokebattle_rpg_save_v3'))
    return s.journal.charges[s.regionId]
  })
  assert.deepEqual(consumed, { wins: 0, squares: [] })
  console.log('Pati işareti, kilitli sunak, yanıtsız çağrı, kalıcı hak tüketimi ve savaş geçti')
  assert.deepEqual(errors, [])
} catch (err) {
  console.log(errors)
  for (const ctx of browser.contexts()) for (const page of ctx.pages()) {
    console.log(await page.locator('.map-window').getAttribute('data-player-pos', { timeout: 150 }).catch(() => null))
    await shot(page, 'failed-' + browser.contexts().indexOf(ctx))
  }
  throw err
} finally {
  await browser.close()
}
