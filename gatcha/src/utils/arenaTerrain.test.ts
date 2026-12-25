import { describe, expect, it } from 'vitest'
import { advanceArenaTerrain, isTerrainActive, tickArenaTerrain } from './arenaTerrain'

describe('arenaTerrain', () => {
  it('activates terrain after 2 consecutive elemental moves', () => {
    const first = advanceArenaTerrain(null, 'Fire')
    expect(isTerrainActive(first.next)).toBe(false)

    const second = advanceArenaTerrain(first.next, 'Fire')
    expect(isTerrainActive(second.next)).toBe(true)
    expect(second.next?.kind).toBe('scorched')
    expect(second.announcement).toContain('Kavrulmuş Zemin')
  })

  it('reacts scorched terrain + Water into Steam Veil', () => {
    const scorched = { kind: 'scorched' as const, turnsLeft: 3, lastMoveType: 'Fire' as const, streak: 2 }
    const steam = advanceArenaTerrain(scorched, 'Water')
    expect(steam.next?.kind).toBe('steam')
    expect(steam.announcement).toContain('Buhar Perdesi')
  })

  it('expires terrain cleanly on turn ticks', () => {
    let t: ReturnType<typeof tickArenaTerrain> = { kind: 'bloom', turnsLeft: 2 }
    t = tickArenaTerrain(t)
    expect(t?.turnsLeft).toBe(1)
    t = tickArenaTerrain(t)
    expect(t).toBeNull()
  })
})
