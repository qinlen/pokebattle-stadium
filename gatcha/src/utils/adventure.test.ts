import { describe, expect, it } from 'vitest'
import { campaign, epilogue, goalParts } from '../data/campaign'
import { errands } from '../data/errands'
import { questChoices } from '../data/questDialogue'
import { WORLD_REGIONS, isWalkableTile } from '../data/worldMaps'
import { routeTo, mapInteractions } from '../components/overworld/interactions'
import { INITIAL_INVENTORY } from './saveSchema'
import { accept, advance, chargeOf, charged, claim, decline, done, emptyJournal, finish, goalsOf, nextScene,
  offerFor, quests, questStatus, restoreJournal, spendCharge, victory, walk, type Journal, type Quest } from './adventure'

const first = campaign[0]
const region = first.region
const win = { wild: true, caught: false, boss: false, shrine: false, species: 'caterpie', clean: true, team: false, noItems: true }
function explore(j: Journal) {
  for (const [x, y] of [[3,3],[4,3],[5,3],[6,3],[7,3],[7,2],[4,4],[3,4]]) j = walk(j, region, 'grass', x, y, 'day')
  return j
}

it('sunak için aynı bölgede farklı kareler ve iki doğal karşılaşma gerekir', () => {
  let j = emptyJournal()
  for (let i = 0; i < 10; i++) j = walk(j, region, 'path', 3, 3, 'day')
  j = victory(j, region, { ...win, wild: false })
  j = victory(j, region, { ...win, shrine: true })
  expect(chargeOf(j, region)).toEqual({ squares: ['3,3'], wins: 0 })
  j = victory(explore(j), region, win)
  const coast = WORLD_REGIONS[1].id
  j = victory(j, coast, win)
  expect(spendCharge(j, region)).toBe(j)
  j = restoreJournal(victory(j, region, { ...win, caught: true }))
  expect(charged(chargeOf(j, region))).toBe(true)
  const spent = restoreJournal(spendCharge(j, region))
  expect(chargeOf(spent, region)).toEqual({ squares: [], wins: 0 })
  expect(chargeOf(spent, coast).wins).toBe(1)
  expect(spendCharge(spent, region)).toBe(spent)
  expect(charged(chargeOf(explore(victory(victory(spent, region, win), region, win)), region))).toBe(true)
})

it('teklif bazen çıkmaz, koşulla değişir, reddedilirse bekler ve aktif sayı üçü geçmez', () => {
  let j = emptyJournal()
  const offer = (steps: number) => offerFor({ ...j, steps }, first.owner, 'day', 1, 8)
  expect(offer(0)).toBe(errands[0])
  expect(offer(6)).toBeUndefined()
  j = decline(j, errands[0])
  expect(offer(0)).not.toBe(errands[0])
  expect(offer(36)).toBe(errands[0])
  j = accept({ ...j, steps: 36 }, errands[0], 0, false)
  expect(offer(36)).toBeUndefined()
  for (const i of [5, 8]) j = accept(j, errands[i], 0, false)
  expect(accept(j, errands[11], 0, false)).toBe(j)
  expect(accept(j, first, 0, false)).not.toBe(j)
  expect(decline(j, errands[0]).entries[errands[0].id]).toBeUndefined()
})

it('teslim öncesi veya ikinci kez ödül alınamaz, teslim edilen görev tekrarlanmaz', () => {
  const q = errands[0]
  let j = accept(explore(emptyJournal()), q, 0, false)
  j = walk(j, WORLD_REGIONS[1].id, 'grass', 1, 2, 'day')
  expect(j.entries[q.id].credit).toEqual([[]])
  expect(finish(j, q)).toBe(j)
  j = explore(j)
  expect(claim(j, q, INITIAL_INVENTORY)).toBeUndefined()
  j = restoreJournal(finish(j, q))
  const paid = claim(j, q, INITIAL_INVENTORY)!
  expect(paid.inventory).toMatchObject({ gold: 470, pokeball: 10, summonShard: 1 })
  expect(claim(restoreJournal(paid.journal), q, paid.inventory)).toBeUndefined()
  expect(accept(paid.journal, q, 0, false)).toBe(paid.journal)
  expect(decline(paid.journal, q)).toBe(paid.journal)
})

it('birden fazla teslim, bekleyen ödülden önce gelir ve alınınca listeden kalkar', () => {
  const side = errands[0]
  let j = accept(accept(emptyJournal(), first, 1, false), side, 0, false)
  const chat = () => questChoices(j, first.owner, 'day', 1, 8, 'Ada', true)
  expect(questStatus(j, side)).toBe('active')
  j = victory(victory(explore(j), region, win), region, { ...win, species: 'weedle' })
  expect(questStatus(j, side)).toBe('ready')
  expect(chat().slice(0,2).map(c => c.command?.type)).toEqual(['finish','finish'])
  j = finish(j, side)
  expect(questStatus(j, side)).toBe('reward')
  expect(chat()[0].command).toEqual({ type: 'finish', id: first.id })
  expect(chat()[1].pendingReward).toBe(side.id)
  expect(chat()[1].next?.[0].command).toEqual({ type: 'claim', id: side.id })
  j = restoreJournal(claim(j, side, INITIAL_INVENTORY)!.journal)
  expect(questStatus(j, side)).toBe('claimed')
  expect(chat().some(c => c.pendingReward)).toBe(false)
})

it('önce zafer, ardından kamp gerekir, farklı tür hedefi aynı türü iki kez saymaz', () => {
  const q = errands.find(s => s.goals[0] === 'witness')!
  let j = accept(accept(emptyJournal(), q, 0, false), first, 1, false)
  expect(advance(j, region, { camp: true })).toBe(j)
  j = victory(victory(j, region, win), region, win)
  expect(j.entries[first.id].credit[1]).toEqual(['caterpie'])
  expect(done(q, j.entries[q.id])).toBe(false)
  j = advance(restoreJournal(j), region, { camp: true })
  expect(done(q, j.entries[q.id])).toBe(true)
})

describe('Yedinci Fener', () => {
  it('ana hikâyedeki her eğitmenin sahnesi ve teklif edilebilen üç ayrı işi var', () => {
    expect(new Set(quests.map(q => q.id)).size).toBe(110)
    const allNpcIds = new Set(WORLD_REGIONS.flatMap(r => r.npcs.map(n => n.id)))
    for (const s of campaign) {
      expect(allNpcIds.has(s.owner), s.owner).toBe(true)
      expect(campaign.filter(item => item.owner === s.owner)).toHaveLength(1)
      const offered = new Set()
      for (const period of ['day','night'] as const) for (let i = 0; i < 12; i++) {
        const job = offerFor({ ...emptyJournal(), steps: i * 6 }, s.owner, period, 3, 8)
        if (job) offered.add(job.id)
      }
      expect(offered.size, s.owner).toBe(3)
    }
  })

  it('teklif yokken bölge sohbeti açılır, uzaktan tanık ilerlemez', () => {
    const j = emptyJournal()
    const maya = campaign[1].owner
    const options = questChoices(j, maya, 'day', 1, 8, 'Deniz', false)
    expect(options).toHaveLength(1)
    expect(options[0].command).toBeUndefined()
    expect(options[0].next?.[0].answer).toContain('duymuş gibi')
    const signed = accept(j, first, 0, false)
    expect(questChoices(signed, maya, 'day', 1, 8, 'Deniz', false)[0].command).toBeUndefined()
    expect(questChoices(signed, maya, 'day', 1, 8, 'Deniz', true)[0].command).toEqual({ type: 'visit', event: { interview: maya } })
  })

  // Gerçek haritaların erişilebilir kareleriyle tüm amaçları çalıştır.
  const routes = WORLD_REGIONS.map(r => ({
    r, targets: mapInteractions(r).filter(t => routeTo(r, r.spawn, t)),
    tiles: r.tiles.flatMap((row, y) => row.flatMap((tile, x) =>
      isWalkableTile(tile) && !r.npcs.some(n => n.x === x && n.y === y) && routeTo(r, r.spawn, { x, y }) ? [{ x, y, tile }] : [])),
  }))
  function complete(j: Journal, q: Quest, path: number) {
    const { r, targets, tiles } = routes.find(m => m.r.id === q.region)!
    expect(targets.some(t => t.kind === 'npc' && t.npc.id === q.owner), q.title).toBe(true)
    j = accept(j, q, path, true)
    for (const period of ['day', 'night'] as const) for (const p of tiles) j = walk(j, r.id, p.tile, p.x, p.y, period)
    for (const t of targets) {
      if (t.kind === 'npc') {
        j = advance(j, r.id, { talk: t.npc.id })
        const interview = questChoices(j, t.npc.id, 'day', 2, 4, 'Deniz', true).find(c => c.command?.type === 'visit')
        if (interview?.command?.type === 'visit') {
          expect(interview.next?.[0].answer.length).toBeGreaterThan(10)
          j = advance(j, r.id, interview.command.event)
        }
      }
      if (t.kind === 'shop') j = advance(j, r.id, { buy: true })
      if (t.kind === 'sign') j = advance(j, r.id, { sign: true })
    }
    for (const species of r.commonSpecies) j = victory(j, r.id, { ...win, species, caught: true, team: true })
    for (let i = 0; i < 3; i++) j = victory(j, r.id, { ...win, wild: false })
    if (targets.some(t => t.kind === 'heal')) j = advance(j, r.id, { camp: true })
    if (targets.some(t => t.kind === 'shrine')) j = spendCharge(j, r.id)
    j = advance(j, r.id, { trail: true, mark: true })
    const entry = j.entries[q.id]
    for (const [i, goal] of goalsOf(q, path).entries()) {
      expect(entry.credit[i].length, q.title + ' ' + goal).toBe(goalParts(goal)[1])
    }
    return finish(j, q)
  }
  it.each([0, 1])('tüm sahneler sırayla tamamlanır, yol %i', path => {
    let j = emptyJournal()
    expect(accept(j, campaign[1], path, false)).toBe(j)
    for (const q of campaign) {
      expect(nextScene(j)).toBe(q)
      const intro = questChoices(j, q.owner, 'day', 3, 8, 'Deniz', true)[0]
      expect(intro.next?.[0].next?.[path].next?.[0].command).toEqual({ type: 'accept', id: q.id, path })
      j = restoreJournal(complete(j, q, path))
      const memory = questChoices(j, q.owner, 'day', 3, 8, 'Deniz', true).pop()!
      expect(memory.next?.[0].answer.length).toBeGreaterThan(10)
      if (q === first) expect(memory.answer).toContain(path ? 'kalem' : 'kopya')
    }
    expect(nextScene(j)).toBeUndefined()
    expect(epilogue(campaign.map(q => j.entries[q.id].path), 'Deniz')).toContain(path ? 'iki sandalye' : 'kalabalığın')
  })
  it('bütün yan görevler kendi bölgelerinde tamamlanır', () => {
    for (const q of errands) expect(complete(emptyJournal(), q, 0).entries[q.id].finished).toBe(true)
  })
})
