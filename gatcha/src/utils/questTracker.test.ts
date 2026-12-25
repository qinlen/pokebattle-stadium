import { expect, it } from 'vitest'
import { campaign } from '../data/campaign'
import { errands } from '../data/errands'
import { accept, advance, claim, decline, emptyJournal, finish, restoreJournal, walk, type Journal } from './adventure'
import { INITIAL_INVENTORY } from './saveSchema'
import { questTracker } from './questTracker'

const main = campaign[0]
const side = errands.find(q => q.title === 'Delikli yapraklar')!
const track = (j: Journal) => questTracker(j, main.region)
const start = () => accept(accept(emptyJournal(), main, 0, false), side, 0, false)
const step = (j: Journal, x: number) => walk(j, side.region, 'grass', x, 8, 'day')

it('aynı kare iki kez sayılmaz, seçilen hikâye yolunda ilk eksik adım değişir', () => {
  const j = start()
  expect(track(j).target).toMatchObject({ q:main, progress:'0/2' })
  const crossed = advance(advance(j, main.region, {bridge:'a'}), main.region, {bridge:'b'})
  expect(track(crossed).target?.action).toBe('Tanıklara sor')
  const pinned = { ...j, tracked:side.id }
  expect(track(step(step(pinned,1),1)).target).toMatchObject({ q:side, progress:'1/4' })
  expect(questTracker(pinned, 'azure-coast').target?.action).toContain('Verdant Meadow')
})

it('sabit görev başka teslimle değişmez, ödül erteleme ve alma ayrı işlenir', () => {
  const ready = [1,2,3,4].reduce(step,start())
  expect(track(ready).target?.q).toBe(side)
  const pinned = track({ ...ready, tracked:main.id })
  expect(pinned.ready).toBe(1)
  expect(pinned.target?.q).toBe(main)
  const delivered = restoreJournal(finish({ ...ready, tracked:side.id }, side))
  expect(track(delivered)).toMatchObject({ ready:0, rewards:1, target:{ state:'reward', q:side } })
  const result = claim(delivered,side,INITIAL_INVENTORY)!
  expect(result.inventory.gold).toBe(INITIAL_INVENTORY.gold + 70)
  expect(result.inventory.pokeball).toBe(INITIAL_INVENTORY.pokeball + 2)
  expect(claim(result.journal,side,result.inventory)).toBeUndefined()
  expect(track(result.journal).target?.q).toBe(main)
  expect(result.journal.tracked).toBeUndefined()
})

it('takibi kapatmak ilerlemeyi silmez, geçersiz ve bırakılmış kimlikler temizlenir', () => {
  const initial = step(start(),1)
  const off = restoreJournal({ ...initial, tracked:null })
  expect(track(off).target).toBeUndefined()
  expect(off.entries[side.id].credit[0]).toHaveLength(1)
  for (const tracked of ['__proto__', 'unknown', 1, campaign[1].id]) {
    expect(restoreJournal({ ...initial, tracked }).tracked).toBeUndefined()
  }
  expect(decline({ ...initial, tracked:side.id }, side).tracked).toBeUndefined()
  expect(track(emptyJournal()).target).toBeUndefined()
})
