import assert from 'node:assert/strict'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const dir = fileURLToPath(new URL('../artifacts/plan10/', import.meta.url))
mkdirSync(dir, {recursive:true})
const executablePath = process.env.CHROME_PATH ?? [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync) ?? chromium.executablePath()
const browser = await chromium.launch({ executablePath })
const sizes = [[320,568],[360,640],[390,844],[568,320],[667,375],[844,390],[768,1024],[980,600],[1024,768],[1280,720],[1366,768],[1920,1080]]
const url = process.env.ARENA_DEV_URL ?? 'http://127.0.0.1:5173/'
const errors = []
async function review(theme) {
  const page = await browser.newPage({ viewport:{width:1366,height:768}, hasTouch:theme==='pastel', reducedMotion:'reduce' })
  page.setDefaultTimeout(10000)
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(t => localStorage.setItem('pokebattle.theme', t), theme)
  const find = s => page.locator(s)
  const button = name => page.getByRole('button',{name,exact:true})
  const wait = (ms=180) => page.waitForTimeout(ms)
  const esc = async () => { await page.keyboard.press('Escape'); await wait() }
  const rows = []
  async function scan(state, selector) {
    await find(selector).first().waitFor()
    for (const [width,height] of sizes) {
      await page.setViewportSize({width,height})
      await wait(110)
      const row = await page.evaluate(({state,selector})=>{
        const rect = el => el.getBoundingClientRect()
        const el = document.querySelector(selector)
        const box = rect(el)
        const viewport = document.documentElement
        const item = { state, w:innerWidth, h:innerHeight, width:Math.round(box.width), height:Math.round(box.height),
          x:Math.round(box.x), y:Math.round(box.y), overX:viewport.scrollWidth-innerWidth, overY:viewport.scrollHeight-innerHeight }
        if ((state==='map' || state==='battle') && innerWidth>=1180) {
          const frame = rect(document.querySelector('.game-layout'))
          item.frame = [Math.round(frame.width), Math.round(frame.height)]
          item.misplaced = frame.width>1160 || frame.height>760 ||
            Math.abs(frame.left+frame.right-innerWidth)>1 || Math.abs(frame.top+frame.bottom-innerHeight)>1
        }
        const grid = state==='starter' ? '[data-starter]' : state==='dex' ? '[data-pokedex-grid] > button' : null
        if (grid) {
          const cards = Array.from(document.querySelectorAll(grid),rect)
          item.visible = cards.filter(c=>c.top>=box.top-1 && c.bottom<=box.bottom+1 && c.right<=box.right+1).length
          item.row = cards.filter(c=>Math.abs(c.top-cards[0].top)<1).length
        }
        if (state==='battle') {
          const stage = rect(document.querySelector('.battle-stage'))
          item.stage = [Math.round(stage.width), Math.round(stage.height)]
          item.clipped = stage.height < 100 || Array.from(document.querySelectorAll('.move-card,.move-dock button,.health-track,.move-head,.battle-ticker')).some(element => {
            const r = rect(element)
            return r.left < -1 || r.right > innerWidth+1 || r.bottom > innerHeight+1 || r.top < -1
          })
        }
        if(state==='journal') {
          const nav=document.querySelector('.journal-body nav')
          item.clipped=nav.scrollHeight>nav.clientHeight || nav.scrollWidth>nav.clientWidth
        }
        if(state==='bag' || state==='shop') item.listHeight=document.querySelector('.inventory-window .battle-scroll').clientHeight
        return item
      },{state,selector})
      rows.push(row)
      if((state==='starter' && row.visible<5) || row.overX || row.overY || row.misplaced || row.clipped || row.visible<row.row || (width===320 && row.visible<4)) errors.push(row)
    }
    await page.setViewportSize({width:320,height:568})
    await wait()
  }
  await page.goto(url)
  await find('[data-starter]').first().waitFor()
  await page.evaluate(()=>document.fonts.ready)
  await page.setViewportSize({width:320,height:568})
  await wait()
  await page.screenshot({path:dir+theme+'-starter.png'})
  await scan('starter','.starter-shell > div')
  const starterCount = await page.evaluate(async () => {
    const select = document.querySelector('.starter-head select')
    const chosen = new Set()
    const nextPaint = () => new Promise(resolve => requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    const start = document.querySelector('.starter-start')
    const reference = start.getBoundingClientRect()
    for (let i=0;i<9;i++) {
      select.value = String(i)
      select.dispatchEvent(new Event('change',{bubbles:true}))
      await nextPaint()
      for (const card of document.querySelectorAll('[data-starter]')) {
        const before = card.getBoundingClientRect()
        card.click()
        await nextPaint()
        if (card.getAttribute('aria-pressed') !== 'true' || document.querySelector('[data-partner]').dataset.partner !== card.dataset.starter) throw Error(card.dataset.starter)
        if (!document.querySelector('[data-starter-move]')) throw Error('Eksik hamle')
        const box = start.getBoundingClientRect()
        if (Math.abs(box.x-reference.x)>1 || Math.abs(box.y-reference.y)>1 || Math.abs(card.getBoundingClientRect().y-before.y)>1) throw Error('Seçim kaydı ' + card.dataset.starter)
        if (card.scrollWidth>card.clientWidth+1 || start.scrollWidth>start.clientWidth+1) throw Error('Kart taştı ' + card.dataset.starter)
        chosen.add(card.dataset.starter)
      }
    }
    return chosen.size
  })
  assert.equal(starterCount,29)
  await page.getByLabel('Nesil',{exact:true}).selectOption('0')
  await find('.starter-content details summary').first().click()
  await find('input[placeholder="Eğitmen Adı"]').fill('UzunEğitmenAdı1234')
  await find('[data-starter="squirtle"]').click()
  await button('Squirtle ile Maceraya Başla').click()
  await scan('map','.map-window')
  await page.screenshot({path:dir+theme+'-map.png'})
  for (const [w,height] of [[320,300],[390,576],[568,110],[667,188],[844,203],[1366,559]]) {
    const row = rows.find(r=>r.w===w && r.state==='map')
    if (row.height<height) errors.push(row)
  }
  await button('Çanta').click()
  await scan('bag','.inventory-window')
  await button('Çantayı kapat').focus()
  await page.keyboard.press('Shift+Tab')
  assert(await find('.inventory-window').evaluate(el=>el.contains(document.activeElement)))
  await page.screenshot({path:dir+theme+'-bag.png'})
  assert(await find('[data-heal-target]').first().isDisabled())
  await button('Market').click()
  await page.screenshot({path:dir+theme+'-shop.png'})
  await scan('shop','.inventory-window')
  const list = find('.inventory-window .battle-scroll')
  const bottom = await list.evaluate(el=>{el.scrollTop=el.scrollHeight;return el.scrollTop})
  assert(bottom>0)
  await find('[data-inventory-tab=bag]').click()
  assert.equal(await list.evaluate(el=>el.scrollTop),0)
  await button('Market').click()
  assert.equal(await list.evaluate(el=>el.scrollTop),bottom)
  await esc()
  await button('Pokédex').click()
  await scan('dex','.dex-results')
  await page.screenshot({path:dir+theme+'-dex.png'})
  await find('.dex-close').focus()
  await page.keyboard.press('Shift+Tab')
  assert(await find('.dex-shell').evaluate(el=>el.contains(document.activeElement)))
  await page.setViewportSize({width:1366,height:768})
  for (const query of ['#0007','0007','Squirtle','Torrent','Tackle']) {
    await find('.dex-tools input').fill(query)
    assert.equal(await find('[data-pokedex-grid] button:enabled').count(),1,query)
    if (query.includes('0007')) assert.equal(await find('[data-pokedex-grid] button').count(),1)
  }
  await find('.dex-tools input').fill('zzzxz')
  assert.equal(await find('.dex-detail').count(),0)
  await button('Temizle').click()
  await page.setViewportSize({width:320,height:568})
  await button('Filtreler').click()
  await page.getByLabel('Keşif durumu').selectOption('caught')
  await find('.dex-tools [aria-expanded=true]').click()
  await find('[data-pokedex-grid] button').first().click()
  await find('.dex-detail').waitFor()
  await esc()
  assert.equal(await find('[data-pokedex-grid] button').count(),1)
  assert(await find('[data-pokedex-grid] button').evaluate(el=>el===document.activeElement))
  await find('[data-pokedex-grid] button').first().click()
  await find('.dex-detail').waitFor()
  await page.setViewportSize({width:844,height:390})
  await find('.dex-tools input').fill('zzzxz')
  await page.setViewportSize({width:390,height:844})
  await find('.dex-tools input').waitFor()
  await button('Temizle').click()
  await find('[data-pokedex-grid] button').first().waitFor()
  await esc()
  await button('Macera günlüğü').click()
  await scan('journal','.journal-pages')
  await esc()
  await button('Vahşi Pokémon Ara').click()
  await scan('battle','.move-deck')
  await page.screenshot({path:dir+theme+'-battle.png'})
  const moves = await find('.move-card').evaluateAll(cards=>cards.map(el=>el.getBoundingClientRect().toJSON()))
  for (const card of moves) {
    assert(card.left >= 0 && card.right <= 320 && card.bottom <= 568)
    for (const other of moves.filter(m => m !== card)) {
      assert(card.right <= other.left || other.right <= card.left || card.top >= other.bottom || other.top >= card.bottom)
      if (card.top === other.top) assert(Math.abs(card.width - other.width) <= 1)
    }
  }

  await page.getByRole('button',{name:/Çanta ve Toplar/}).click()
  await scan('catch','.inventory-window')
  assert.equal(await find('[data-inventory-tab]').count(),0)
  await page.screenshot({path:dir+theme+'-catch.png'})
  for (const bag of rows.filter(r=>r.state==='bag')) {
    const shop = rows.find(r=>r.w===bag.w && r.state==='shop')
    assert.deepEqual([bag.x,bag.y,bag.height],[shop.x,shop.y,shop.height])
  }
  writeFileSync(dir+theme+'.json', JSON.stringify(rows,null,2))
  console.log(theme, rows.length, 'ölçüm', errors.length, 'sorun')
  await page.close()
}

try {
  for(const theme of ['pastel','cyber']) await review(theme)
  assert.deepEqual(errors,[])
} finally {
  await browser.close()
}
