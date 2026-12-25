import { expect, it } from 'vitest'
import { STARTER_AVATAR_IDS } from './avatarUnlock'
import { WORLD_REGIONS } from '../data/worldMaps'
import { createPokemonAtLevel, evolvePokemonInstance } from '../data/fullPokedexDb'
import { partnerMissions, routeOf } from '../data/partnerRoutes'
import { mapInteractions, routeTo, distance } from '../components/overworld/interactions'
import { accept, advance, claim, emptyJournal, finish } from './adventure'
import { INITIAL_INVENTORY, loadSavedRpg, prepareReplacement } from './saveSchema'
import { questChoices } from '../data/questDialogue'
import { bond, missionOf, originOf, partnerEnding, recordPartner, restorePartner, siteAccess, siteSolved } from './partner'

const lab = (id: string) => createPokemonAtLevel(id, 5, { caughtBiome: "Professor's Lab", isPlayerOwned: true })
const region = WORLD_REGIONS[0]
const starters = { Fire:'charmander', Water:'squirtle', Grass:'bulbasaur', Electric:'pikachu', Normal:'eevee' }

it('29 farklı başlangıç, 5 yol ve 30 ayrı görev', () => {
  expect(STARTER_AVATAR_IDS).toHaveLength(29)
  expect(new Set(partnerMissions.map(m => m.title)).size).toBe(30)
  for (const [type, starter] of Object.entries(starters)) expect(routeOf(starter)).toBe(type)
})

it.each(STARTER_AVATAR_IDS)('%s için seçim ve evrimler ilk yolu korur', id => {
  const mon = lab(id)
  const j = restorePartner(emptyJournal(), [mon])
  expect(j.partner?.origin).toBe(id)
  const path = routeOf(id)
  for (const r of WORLD_REGIONS) expect(missionOf(j, r.id)?.route).toBe(path)
  for (const evo of mon.evos ?? []) {
    const evolved = evolvePokemonInstance(mon, evo)!
    expect(originOf(evolved), evo).toBe(id)
    const next = recordPartner(j, [evolved])
    expect(next.partner?.form).toBe(evo)
    expect(missionOf(next, region.id)?.route).toBe(path)
    const last = evolvePokemonInstance(evolved)
    if (last) expect(originOf(last)).toBe(id)
  }
})

it.each(partnerMissions)('$title için işaret ve görev ulaşılabilir', m => {
  const r = WORLD_REGIONS.find(world => world.id === m.region)!
  const targets = mapInteractions(r, Object.fromEntries(r.npcs.map(n => [n.id, 'tracking'])))
  expect(targets.some(t => distance(t, m) === 0)).toBe(false)
  expect(routeTo(r, r.spawn, m)?.length).toBeGreaterThan(0)
  expect(routeTo(r, m, r.npcs[0])).toBeTruthy()
  expect(m.answers).toContain(m.right)
  expect(m.wrong).not.toBe(m.right)
  const mon = lab(starters[m.route])
  const j = restorePartner(emptyJournal(), [mon])
  const options = questChoices(j, m.owner, 'day', 1, 8, 'Ada', true)
  expect(options.find(o => o.question === 'Yoldaş · ' + m.title)?.next?.[0].command).toMatchObject({ type: 'accept', id:m.id })
  const signed = accept(j, m, 0, false)
  expect(siteAccess(signed, [mon], r.id, m)).toBe(m)
  expect(siteAccess(signed, [], r.id, m)).toBeUndefined()
  expect(siteAccess(signed, [{ ...mon, fainted:true }], r.id, m)).toBeUndefined()
  expect(siteAccess(signed, [mon], r.id, r.spawn)).toBeUndefined()
  expect(siteSolved(advance(signed, r.id, { partnerSite:m.id }), m)).toBe(true)
})

it('eski kayıt, PC, evrim ve avatar değişikliği aynı yoldaşı bulur, ödül yinelenmez', () => {
  const mon = lab('eevee')
  const evo = evolvePokemonInstance(mon, 'vaporeon')!
  const other = createPokemonAtLevel('eevee', 12)
  const save = { party:[other], pcBox:[evo], trainerName:'Ada', avatarSpeciesId:'squirtle', regionId:region.id, playerPos:region.spawn }
  const j = loadSavedRpg(JSON.stringify(save)).saved!.journal!
  expect(j.partner).toMatchObject({ uid:mon.uid, origin:'eevee', form:'vaporeon' })
  expect(restorePartner(emptyJournal(), [other]).partner).toBeUndefined()
  const q = missionOf(j, region.id)!
  const wrong = partnerMissions.find(m => m.route === 'Water')!
  expect(accept(j, wrong, 0, false)).toBe(j)
  const signed = accept(j, q, 0, false)
  expect(siteAccess(signed, [other], region.id, q)).toBeUndefined()
  const complete = finish(advance(signed, region.id, { partnerSite:q.id }), q)
  const paid = claim(complete, q, INITIAL_INVENTORY)!
  const raw = prepareReplacement(JSON.stringify({ ...save, ...paid }))!
  const restored = loadSavedRpg(raw).saved!.journal!
  expect(siteSolved(restored,q)).toBe(true)
  expect(claim(restored, q, paid.inventory)).toBeUndefined()
  expect(bond(restored)?.score).toBe(3)
  expect(partnerEnding(restored)).toContain('patikadan')
})

it('yalnız savaşa katılan ilk yoldaşın zaferleri bağı artırır ve bölge hatırlanır', () => {
  const mon = lab('charmander')
  let j = restorePartner(emptyJournal(), [mon])
  expect(recordPartner(j, [mon], region.id, new Set(['other']))).toBe(j)
  for (let i = 1; i <= 18; i++) {
    j = recordPartner(j, [mon], region.id, new Set([mon.uid]))
    expect(bond(j)?.rank).toBe(i < 3 ? 0 : i < 8 ? 1 : i < 18 ? 2 : 3)
  }
  expect(j.partner?.regions).toEqual([region.id])
})
