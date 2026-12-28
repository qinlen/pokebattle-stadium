// Üretim derlemesini yerel Vite preview üzerinde, dış istekleri keserek çalıştırır.
const { chromium } = require('playwright-core')
const openGame = require('./check-live-db.cjs')
const {mkdirSync} = require('node:fs')
const assert = require('node:assert/strict')
const url = 'http://127.0.0.1:5276/'
const native = process.env.CHECK_DEVICE_TRANSLATION === '1'
const out = native ? 'artifacts/live77' : 'artifacts/live76'
const user = {id:'00000000-0000-4000-8000-000000000001',email:'admin@example.invalid',user_metadata:{}}
mkdirSync(out,{recursive:true})

async function run(browser,db) {
  await db.exec(`reset role;update auth.users set email='admin@example.invalid',email_confirmed_at=now();
    insert into private.admin_users(user_id,email,role) select id,email,'admin' from auth.users;
    insert into public.profiles(id,username) values(auth.uid(),'Trainer76'); set role authenticated`)
  const page = await browser.newPage({viewport:{width:1440,height:960},serviceWorkers:'block'})
  page.setDefaultTimeout(6500)
  if (!native) await page.addInitScript(() => Object.defineProperty(window,'Translator',{value:undefined}))
  const errors = []
  page.on('pageerror',e => { errors.push(e.message); console.error(e.message) })
  await page.routeWebSocket('**/*',() => {})
  let logins = 0
  let oldClient = false
  await page.route('**/*', async route => {
    const req = route.request()
    if (req.url().startsWith(url)) {
      if (req.isNavigationRequest() && new URL(req.url()).searchParams.has('v')) oldClient = false
      return route.continue()
    }
    const path = new URL(req.url()).pathname
    const send = (json,status=200) => route.fulfill({json,status,headers:{'access-control-allow-origin':'*'}})
    if (path.includes('/auth/v1/token')) {
      logins++
      return send({user,access_token:'local-browser-test',refresh_token:'local',token_type:'bearer',expires_in:3600})
    }
    if (path.endsWith('/user')) return send(user)
    if (path.endsWith('/profiles')) return send({id:user.id,username:'Trainer76',language:'tr',theme:'pastel'})
    if (path.endsWith('/translate-tr')) { errors.push('Beklenmeyen uzak çeviri isteği'); return send({},403) }
    if (path.endsWith('/release_translations')) return send((await db.query('select * from public.release_translations')).rows)
    if (!path.includes('/rpc/')) return send([])
    const rpc = path.split('/').pop()
    if (rpc==='rpc_ingest_telemetry') return send({ok:true})
    const args = req.postDataJSON() ?? {}
    assert([rpc,...Object.keys(args)].every(s => /^[a-z0-9_]+$/.test(s)))
    const headers = req.headers()
    try {
      await db.query("select set_config('request.headers',$1,false)",[JSON.stringify({'x-game-version':oldClient ? 'v0.75' : headers['x-game-version'],'x-game-hash':headers['x-game-hash']})])
      const params = Object.keys(args).map((k,i) => k+' => $'+(i+1)).join(',')
      const r = await db.query('select public.'+rpc+'('+params+') as data',Object.values(args))
      return send(r.rows[0].data)
    } catch (e) {
      console.error(rpc,e.message)
      return send({message:e.message,code:e.code},e.code==='PT426'?426:400)
    }
  })
  const click = selector => page.locator(selector).first().click()
  const shot = async (selector,name) => {
    await page.waitForTimeout(320)
    await page.locator(selector).first().screenshot({path:out+'/'+name+'.png'})
  }
  try {
    await page.goto(url+'#admin')
    await page.waitForSelector('input[type=email]')
    await page.waitForSelector('[data-mandatory-update]',{state:'detached'})
    await page.fill('input[type=email]',user.email)
    await page.fill('input[type=password]','local-only')
    await click('button[type=submit]')
    await click('[data-admin-tab=announcements]')
    await click('[data-ann-event=species]')
    await page.selectOption('[aria-label="Hedef ekle"]','pikachu')
    await page.selectOption('[aria-label="Hedef ekle"]','eevee')
    await page.fill('[aria-label="Özel çarpan"]','3.5')
    await page.getByText('İngilizceyi önizle',{exact:true}).click()
    await page.getByText('Başlık · Otomatik').waitFor()
    await shot('[data-admin-announcement-studio]','admin')
    await click('[title="Tema değiştir"]')
    await shot('[data-admin-announcement-studio]','admin-cyber')
    await click('[data-ann-submit]')
    await page.locator('.adm-ann-row').first().waitFor()
    await click('[title="Duraklat"]')
    await page.waitForSelector('[title="Aktifleştir"]')
    await click('[title="Aktifleştir"]')
    await page.waitForSelector('[title="Duraklat"]')
    await click('[title="Düzenle"]')
    await page.fill('[aria-label="Özel çarpan"]','3')
    await click('[data-ann-submit]')
    await page.locator('.adm-ann-row strong').filter({hasText:/×3$/}).first().waitFor()
    await click('[data-ann-event=exp]')
    await page.fill('[aria-label="Özel çarpan"]','2.5')
    await click('[data-ann-submit]')
    await page.locator('.adm-ann-row').nth(1).waitFor()
    await page.selectOption('[data-ann-category]','update')
    await page.fill('[data-ann-title-tr]','Etkinlik takvimi')
    await page.fill('[data-ann-body-tr]','Merhaba {name}! Bu hafta sonu **iki kat** deneyim puanı kazanacaksın.')
    await page.getByText('İngilizceyi önizle',{exact:true}).click()
    if (native) {
      await page.getByText('Metin · Otomatik').waitFor({timeout:120000})
      const body = await page.locator('.adm-ann-form-grid textarea').last().inputValue()
      console.log('Chrome TR → EN', body)
      assert.match(body,/experience/i)
      assert.match(body,/\{name\}.*\*\*[^*]+\*\*/)
      await page.getByText('Canlı duyuru yayınlandı!',{exact:true}).waitFor({state:'hidden'})
      await shot('[data-admin-announcement-studio]','translation-cyber')
      await click('[title="Tema değiştir"]')
      await shot('[data-admin-announcement-studio]','translation-pastel')
      await page.fill('[data-ann-body-tr]','Bakım saat 18.00’de sona erecek.')
      await page.getByText('İngilizceyi önizle',{exact:true}).click()
      await page.getByText('Metin · Otomatik').waitFor()
      assert.match(await page.locator('.adm-ann-form-grid textarea').last().inputValue(),/maintenance/i)
    } else {
      await page.getByText('Yeniden dene',{exact:true}).first().click()
      await page.getByText('Metin · Çeviri başarısız').waitFor()
    }
    await page.locator('.adm-ann-form-grid input[maxlength="120"]').last().fill('Event calendar')
    if (!native) await page.locator('.adm-ann-form-grid textarea').last().fill('Hello {name}! You will earn **double** experience points this weekend.')
    await click('[data-ann-submit]')
    await page.locator('.adm-ann-row').nth(2).waitFor()
    if (native) {
      await page.waitForFunction(() => document.querySelector('details.adm-card summary')?.textContent.includes('eksik veya eski'),null,{timeout:100000})
      const counts = await db.query('select count(*) as total from public.release_translations')
      console.log('Arşiv',counts.rows[0])
      assert.equal(counts.rows[0].total,76)
    }
    await page.goto(url+'?player=1')
    await page.waitForSelector('[data-title-announcement]')
    await click('[data-lang-btn=tr]')
    await page.getByText('Etkinlik takvimi',{exact:true}).first().waitFor()
    await click('[data-home-theme]')
    await shot('[data-title-bulletin]','tr')
    await click('[data-home-theme]')
    await click('[data-lang-btn=en]')
    await page.getByText('Event calendar',{exact:true}).first().waitFor()
    await shot('[data-title-bulletin]','en')
    await click('[data-title-bulletin-tab=updates]')
    assert((await page.locator('[data-title-updates]').innerText()).includes('Battle EXP and summon events'))
    if (native) {
      const content = await page.locator('[data-title-updates]').innerText()
      assert.match(content,/maintenance/i)
      assert(!content.includes('[TR]'))
    }
    await shot('[data-title-bulletin]','notes')
    await db.exec("reset role;insert into public.game_releases(platform,current_version,minimum_version,code_hash) values('web','v0.78','v0.78','0000000000000000');set role authenticated")
    await page.evaluate(() => window.dispatchEvent(new Event('online')))
    await page.waitForSelector('[data-update-version="v0.78"]')
    await shot('[data-mandatory-update]','update')
    await click('[data-mandatory-reload]')
    await page.waitForFunction(() => document.querySelector('dialog[open]')?.textContent.match(/retry|yeniden dene/i))
    const {version,codeHash} = require('../dist/asset-manifest.json')
    oldClient = true
    await db.exec('reset role')
    await db.query('update public.game_releases set current_version=$1, minimum_version=$1, code_hash=$2',[version,codeHash])
    await db.exec('set role authenticated')
    await page.evaluate(() => window.dispatchEvent(new Event('online')))
    await page.waitForSelector('[data-update-version="'+version+'"]')
    await page.evaluate(() => localStorage.setItem('local-test-progress','preserve'))
    await Promise.all([page.waitForEvent('framenavigated'), click('[data-mandatory-reload]')])
    await page.waitForSelector('[data-title-screen]')
    await page.waitForSelector('[data-mandatory-update]',{state:'detached'})
    assert.equal(await page.evaluate(() => localStorage.getItem('local-test-progress')),'preserve')
    assert.equal(oldClient,false)
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear() })
    oldClient = true
    await page.goto(url+'?login=1#admin')
    await page.waitForSelector('[data-update-version="'+version+'"]')
    assert.equal(await page.evaluate(() => document.querySelector('[data-mandatory-update]').matches(':modal')),true)
    await page.waitForSelector('form')
    await page.evaluate(() => {
      const form = document.querySelector('form')
      form.querySelector('input[type=email]').value = 'admin@example.invalid'
      form.querySelector('input[type=password]').value = 'local-only'
      form.requestSubmit()
    })
    await page.waitForFunction(() => document.body.textContent.includes('Sürümü kontrol'))
    assert.equal(logins,1)
    assert.deepEqual(errors,[])
    console.log('OK · Chrome · yönetici, iki etkinlik, çeviri hatası, düzeltme, TR/EN, sürüm engeli')
  } catch(e) {
    console.error((await page.locator('body').innerText()).slice(0,800))
    await page.screenshot({path:out+'/debug.png'})
    throw e
  }
}
async function main(){
  const db = await openGame(user.id)
  const browser = await chromium.launch({channel:'chrome',headless:true,ignoreDefaultArgs:native ? ['--disable-component-update','--disable-background-networking'] : []})
  try { await run(browser,db) } finally { await browser.close(); await db.close() }
}
main().catch(e=>{console.error(e);process.exitCode=1})
