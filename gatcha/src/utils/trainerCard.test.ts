import { describe, expect, it } from 'vitest'
import { createPokemonAtLevel } from '../data/fullPokedexDb'
import { decodeGhostTeam, encodeGhostTeam, formatPlaytime } from './trainerCard'

describe('trainerCard', () => {
  it('encodes and decodes ghost team codes losslessly', () => {
    const p1 = createPokemonAtLevel('pikachu', 24)
    p1.shiny = true
    const p2 = createPokemonAtLevel('charizard', 36)
    const code = encodeGhostTeam('Ash', [p1, p2])
    expect(code.startsWith('POKE-TEAM-')).toBe(true)

    const decoded = decodeGhostTeam(code)
    expect(decoded).not.toBeNull()
    expect(decoded!.trainerName).toBe('Ash')
    expect(decoded!.team).toHaveLength(2)
    expect(decoded!.team[0].speciesId).toBe('pikachu')
    expect(decoded!.team[0].shiny).toBe(true)
    expect(decoded!.team[1].level).toBe(36)
  })

  it('rejects malformed ghost team codes', () => {
    expect(decodeGhostTeam('INVALID')).toBeNull()
    expect(decodeGhostTeam('POKE-TEAM-!!!')).toBeNull()
  })

  it('formats playtime cleanly', () => {
    expect(formatPlaytime(125_000)).toBe('2dk')
    expect(formatPlaytime(3_900_000)).toBe('1s 5dk')
  })
})
