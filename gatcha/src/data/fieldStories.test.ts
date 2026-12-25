import { describe, expect, it } from 'vitest'
import { WORLD_REGIONS } from './worldMaps'
import { localClues, restoreStories, stories } from './fieldStories'
import { trainerConversation } from './trainerDialogue'
import { mapInteractions, routeTo } from '../components/overworld/interactions'

const context = { night: false, near: true, hasBadge: false, balls: 2, explored: 10,
  caughtPartner: false, activeTrail: false, hasMark: false, completed: 0 }
for (const region of WORLD_REGIONS) {
  describe(region.name, () => {
    it.each(region.npcs)('$name için ipucu ve dönüş yolu erişilebilir, konuşma ilerler', npc => {
      const clue = stories[npc.id]
      expect(routeTo(region, region.spawn, clue)?.length, clue.name).toBeGreaterThan(0)
      expect(['bridge','path','ground','stairs']).toContain(region.tiles[clue.y]?.[clue.x])
      expect(mapInteractions(region).some(t => t.x === clue.x && t.y === clue.y)).toBe(false)
      expect(routeTo(region, clue, npc)).not.toBeNull()
      expect(localClues(region, { [npc.id]: 'tracking' })[0].name).toBe(clue.name)
      const speak = (stage?: 'tracking' | 'found' | 'done') => trainerConversation(npc, 0, false, undefined, { ...context, stage })
      const first = speak().topics[0]
      expect(first.next?.map(c => c.question)).toEqual([clue.ask, clue.guess])
      expect(first.next?.[0].answer).not.toBe(first.next?.[1].answer)
      expect(first.next?.every(c => c.next?.[0].action === 'track')).toBe(true)
      expect(speak('tracking').topics[0].action).toBe('track')
      expect(speak('found').topics[0]).toMatchObject({ action: 'report', answer: clue.ending })
      expect(speak('done').topics.some(t => t.action === 'report')).toBe(false)
    })
  })
}
it('konu geceye, takıma, topa, izlere ve rozete göre değişir', () => {
  const tip = (change: Partial<typeof context> & { wounded?: string; nextRegion?: string }) =>
    trainerConversation(WORLD_REGIONS[0].npcs[0], 1, false, undefined, { ...context, ...change }).topics[1]
  expect(tip({ night: true }).question).not.toBe(tip({}).question)
  expect(tip({ balls: 0 }).next?.[0].action).toBe('shop')
  expect(tip({ wounded: 'Lider' }).next?.[0].action).toBe('camp')
  expect(tip({ hasMark: true }).question).toContain('pati')
  expect(tip({ hasBadge: true, nextRegion: 'Kıyı' }).next?.[0].action).toBe('portal')
})
it('tanınmayan hikâye ve aşamalar atlanır', () => {
  expect(restoreStories({ 'meadow-scout-1': 'found', 'meadow-boss': 'bad', unknown: 'done' })).toEqual({ 'meadow-scout-1': 'found' })
})
