const { readdirSync, readFileSync } = require('node:fs')
const path = require('node:path')
// Test için @electric-sql/pglite çözümlemesi yerel Node modül yolundan yapılır.
const { PGlite } = require('@electric-sql/pglite')

async function openGame (userId) {
  const db = new PGlite('memory://')
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    grant usage on schema auth to anon, authenticated, service_role;
    create table auth.users (
      id uuid primary key, email text, created_at timestamptz default now(),
      email_confirmed_at timestamptz default now(), last_sign_in_at timestamptz default now()
    );
    create table auth.sessions (id uuid primary key, user_id uuid references auth.users(id));
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create function auth.jwt() returns jsonb language sql stable as $$
      select jsonb_build_object('sub', auth.uid(), 'role', current_user)
    $$;
  `)
  const dir = path.resolve(__dirname, '../supabase/migrations')
  const migrations = readdirSync(dir).filter(f => /^[0-9]{4}_.*\.sql$/.test(f)).sort()

  for (const f of migrations) {
    try {
      await db.exec(readFileSync(path.join(dir, f), 'utf8'))
    } catch (e) {
      e.message = f + ': ' + e.message
      throw e
    }
  }
  await db.query('insert into auth.users(id, email) values ($1::uuid, $2)', [userId, userId + '@example.invalid'])
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [userId])
  await db.exec('set role authenticated')
  return db
}

module.exports = openGame
const assert = require('node:assert/strict')
async function run(db) {
  const exec = sql => db.exec(sql)
  const first = async (sql,params=[]) => (await db.query(sql,params)).rows[0]
  const rpc = async sql => (await first('select public.' + sql + ' as result')).result
  const write = (kind='exp', rate=2.5, targets='{}', end="now()+interval '1 hour'") =>
    rpc(`rpc_admin_write_bulletin(null,'Deneme','Metin','Test','Body','event',true,null,${end},
      'event',false,true,false,true,true,'${kind}',${rate},null,'${targets}','{"title":"manual","body":"auto"}',null)`)
  assert.equal((await rpc('rpc_game_access()')).allowed,true)
  assert.equal(await rpc('rpc_can_translate()'),false)
  const list = () => rpc('rpc_admin_events()')
  const control = async (row, action) => (await first('select public.rpc_admin_control_event($1,$2,$3) as result',
    [row.id,action,row.updated_at])).result
  await assert.rejects(write(), /forbidden/)
  await assert.rejects(list(), /forbidden/)
  await assert.rejects(control({},'delete'), /forbidden/)
  await exec(`reset role;
    update auth.users set email_confirmed_at=now();
    insert into private.admin_users(user_id,email,role) select id,email,'admin' from auth.users;
    insert into public.game_saves(user_id,slot,save_data)
      values (auth.uid(),1,'{"inventory":{"gold":10000},"gacha":{"pity":59}}');
    set role authenticated`)
  assert.equal(await rpc('rpc_can_translate()'),true)
  await assert.rejects(write('species',2,'{invalid}'),/invalid_event/)
  await assert.rejects(write('wild_species',2,'{invalid}'),/invalid_event/)
  await assert.rejects(write('wild_rarity',2,'{Mythic}'),/invalid_event/)
  await assert.rejects(write('wild_species',2,'{pikachu,pikachu}'),/invalid_event/)
  await assert.rejects(write('rarity',2,'{Mythic}'),/invalid_event/)
  await assert.rejects(write('exp',0),/announcement_event_valid/)
  await assert.rejects(write('exp',10.1),/announcement_event_valid/)
  await assert.rejects(write('exp',2,'{}',"now()-interval '1 hour'"),/invalid_window/)
  await assert.rejects(rpc('rpc_battle_exp(array[-1])'),/invalid_battle_exp/)
  const exp = () => rpc('rpc_battle_exp(array[12,0,11.6])')
  assert.equal((await exp()).rate,1)
  const revision = async () => (await first('select revision from public.bulletin_revision')).revision
  await exec("reset role;update private.admin_users set role='moderator';set role authenticated")
  await assert.rejects(list(),/forbidden/)
  await assert.rejects(control({},'cancel'),/forbidden/)
  await exec("reset role;update private.admin_users set role='admin';set role authenticated")
  const before = await revision()
  assert((await write()).ok)
  assert.deepEqual((await exp()).xp,[30,0,29])
  const [original] = await list()
  assert.equal((await control(original,'bogus')).ok,false)
  assert.equal((await rpc("rpc_admin_delete_announcement('"+original.id+"')")).ok,false)
  assert((await control(original,'cancel')).ok)
  assert.equal((await exp()).rate,1)
  assert.equal((await rpc('rpc_game_bulletin()')).items.length,0)
  assert((await revision())>before)
  assert.equal((await control(original,'delete')).ok,false)
  const [cancelled] = await list()
  assert(cancelled.cancelled_at && !cancelled.is_active)
  assert.equal((await control(cancelled,'resume')).ok,false)
  assert((await control(cancelled,'restore')).ok)
  const [paused] = await list()
  assert(!paused.cancelled_at && !paused.is_active)
  assert.equal(paused.ends_at,original.ends_at)
  assert((await control(paused,'resume')).ok)
  assert.equal((await exp()).rate,2.5)
  assert((await control((await list())[0],'delete')).ok)
  assert.equal((await list()).length,0)
  assert.equal((await exp()).rate,1)
  await exec('begin')
  const testEvent = await write('exp',4)
  const announcement = await write('none',1)
  for(let i=0;i<51;i++) await write('gold',2)
  const events = await list()
  assert.equal(events.length,52)
  assert(events.some(event=>event.id===testEvent.id))
  const plain = (await rpc('rpc_admin_security_health(7)')).announcements.find(event=>event.id===announcement.id)
  const plainVersion = await first('select now()::text as updated_at')
  assert.equal((await control(plain ?? {id:announcement.id,...plainVersion},'delete')).ok,false)
  assert((await rpc("rpc_admin_delete_announcement('"+announcement.id+"')")).ok)
  await exec('rollback')
  assert((await write()).ok)
  assert((await write('exp',4)).ok)
  assert.equal((await exp()).rate,4)
  const row = (await rpc('rpc_admin_security_health(7)')).announcements[0]
  assert.equal(row.translation.title,'manual')
  assert((await rpc('rpc_game_bulletin()')).items.length===2)
  await exec(`reset role; begin;
    update public.game_announcements set starts_at=now(),ends_at=now()+interval '1 second';`)
  assert.equal((await exp()).rate,4)
  await exec("update public.game_announcements set starts_at=now()-interval '1 day',ends_at=now()")
  assert.equal((await exp()).rate,1)
  await exec("update public.game_announcements set starts_at=now()+interval '1 hour',ends_at=null")
  assert.equal((await exp()).rate,1)
  await exec("update public.game_announcements set starts_at=now(),is_active=false; commit")
  assert.equal((await exp()).rate,1)
  const species = (await first("select species_id from private.gacha_species where rarity='Rare' order by species_id limit 1")).species_id
  const distribution = (pay='gold') => first(`select sum(weight) total,min(weight) low,max(weight) high,
    sum(weight) filter(where rarity='Rare') rare,coalesce(sum(weight) filter(where rarity='Common'),0) common,
    max(weight) filter(where species_id=$1) mon from private.event_pool('${pay}',false,null)`,[species])
  const base = await distribution()
  assert(Math.abs(base.rare-0.16)<1e-8)
  await exec('set role authenticated')
  assert((await write('wild_species',4,'{pikachu,doublade}')).ok)
  assert((await write('wild_rarity',2,'{Rare}')).ok)
  await exec('reset role')
  assert.deepEqual(await distribution(),base)
  await exec('set role authenticated')
  assert((await write('rarity',2,'{Rare}')).ok)
  assert((await write('species',4,'{'+species+'}')).ok)
  await exec('reset role')
  const boosted = await distribution()
  assert(Math.abs(boosted.mon-4*base.mon/(1+base.rare+2*base.mon))<1e-8)
  for (const pay of ['gold','crystal','orb']) {
    const odds = await distribution(pay)
    assert(odds.low>=0 && odds.high<=1 && Math.abs(odds.total-1)<1e-8)
    if (pay!=='gold') assert.equal(odds.common,0)
  }
  await exec('set role authenticated')
  const pull = () => rpc("rpc_gacha_pull(1::smallint,'gold',1,false,null)")
  assert.equal((await pull()).pulls[0].rarity,'Legendary')
  assert.equal((await pull()).inventory.gold,6400)
  const note = await rpc("rpc_admin_release_translation('v0.76','{TR,Metin}','{EN,Body}',true,null)")
  assert.equal(note.manual,true)
  await assert.rejects(rpc("rpc_admin_release_translation('v0.76','{TR,Metin}','{EN,Overwrite}',false,null)"),/translation_conflict/)
  const release = "insert into public.game_releases(platform,current_version,minimum_version,code_hash) values('web','v0.76','v0.76','0123456789abcdef')"
  await assert.rejects(exec(release),/permission denied|row-level security/)
  await exec('reset role')
  await assert.rejects(exec(release.replace("'v0.76','v0.76'", "'v0.76','v0.80'")),/check constraint/)
  await exec(release+'; set role authenticated')
  const access = () => rpc('rpc_game_access()')
  assert.equal((await access()).allowed,false)
  const client = version => first("select set_config('request.headers',$1,false)",[JSON.stringify({'x-game-version':version,'x-game-hash':'0123456789abcdef'})])
  await client('v0.9')
  assert.equal((await access()).allowed,false)
  await assert.rejects(list(),/game_update_required/)
  await assert.rejects(control(original,'delete'),/game_update_required/)
  await assert.rejects(pull(),/game_update_required/)
  await assert.rejects(exp(),/game_update_required/)
  assert.equal((await first('select count(*) as n from public.game_saves')).n,0)
  await client('v0.76')
  assert.equal((await access()).allowed,true)
  assert.equal((await first('select count(*) as n from public.game_saves')).n,1)
  await rpc('get_daily_summon_status()')
  await exp()
  await exec("reset role;update public.game_releases set current_version='v0.77', minimum_version='v0.77';set role authenticated")
  await assert.rejects(list(),/game_update_required/)
  await assert.rejects(control(original,'delete'),/game_update_required/)
  await assert.rejects(pull(),/game_update_required/)
  console.log('OK · PostgreSQL · yönetici, çeviri, EXP, ağırlık, çekiliş, giriş ve açık oturum')
}
if (require.main === module) openGame('00000000-0000-4000-8000-000000000001')
  .then(async db => { try { await run(db) } finally { await db.close() } })
  .catch(e => { console.error(e.stack,e.where); process.exitCode=1 })
