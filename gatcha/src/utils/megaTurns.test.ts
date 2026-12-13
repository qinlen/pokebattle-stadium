import { describe, expect, it } from 'vitest'
import { awakenMonster, megaFormLabel, shouldFoeAwaken, tickMegaTurns } from './battleEngine'
import { MEGA_TURNS, type PokemonInstance } from '../types/battle'

const base = (over: Partial<PokemonInstance> = {}): PokemonInstance => ({
  uid: 'p1',
  speciesId: 'gengar',
  name: 'Gengar',
  dexNumber: 94,
  level: 50,
  types: ['Ghost', 'Poison'],
  baseStats: { hp: 60, atk: 65, def: 60, spa: 130, spd: 75, spe: 110 },
  bst: 500,
  stats: { atk: 100, def: 90, spa: 200, spd: 110, spe: 160 },
  ability: 'Cursed Body',
  maxHp: 200,
  currentHp: 200,
  fainted: false,
  status: 'none',
  ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
  moves: [],
  shield: 2,
  maxShield: 2,
  brokenTurns: 0,
  awakened: false,
  ...over,
}) as PokemonInstance

describe('rakip uyanışı', () => {
  it('canı yarıdan fazlayken uyanmaz', () => {
    expect(shouldFoeAwaken(base({ currentHp: 120 }), 0.6)).toBe(false)
  })

  it('canı yarıya inince ve mega formu varsa uyanır', () => {
    expect(shouldFoeAwaken(base({ currentHp: 90 }), 0.45)).toBe(true)
  })

  it('mega formu olmayan tür uyanmaz', () => {
    expect(shouldFoeAwaken(base({ speciesId: 'caterpie', name: 'Caterpie', currentHp: 20 }), 0.1)).toBe(false)
  })

  it('zaten uyanmış veya baygın rakip tekrar uyanmaz', () => {
    expect(shouldFoeAwaken(base({ awakened: true, currentHp: 20 }), 0.1)).toBe(false)
    expect(shouldFoeAwaken(base({ fainted: true, currentHp: 0 }), 0)).toBe(false)
  })

  it('uyanış mega forma geçirir ve temel formu saklar', () => {
    const mega = awakenMonster(base({ currentHp: 90 }))
    expect(mega).not.toBeNull()
    expect(mega!.speciesId).toBe('gengarmega')
    expect(mega!.awakened).toBe(true)
    expect(mega!.megaTurnsLeft).toBe(MEGA_TURNS)
    expect(mega!.preMega?.speciesId).toBe('gengar')
    expect(mega!.preMega?.maxHp).toBe(200)
    expect(mega!.currentHp).toBe(90)
    expect(mega!.bst).toBeGreaterThan(500)
  })

  it('uyanış canı yeni maksimuma kırpar', () => {
    const mega = awakenMonster(base({ currentHp: 190, maxHp: 200 }))
    expect(mega!.currentHp).toBeLessThanOrEqual(mega!.maxHp)
  })

  it('uyanış sonrası sayaç üç turda temel forma döner', () => {
    let team = [awakenMonster(base({ currentHp: 90 }))!]
    const seen: number[] = []
    for (let turn = 0; turn < MEGA_TURNS; turn += 1) {
      const tick = tickMegaTurns(team, [])
      team = tick.pTeam
      seen.push(team[0].megaTurnsLeft ?? 0)
    }
    expect(seen).toEqual([2, 1, 0])
    expect(team[0].speciesId).toBe('gengar')
    expect(team[0].awakened).toBe(false)
  })
})

function mon(overrides: Partial<PokemonInstance> = {}): PokemonInstance {
  return {
    uid: 'u1',
    speciesId: 'charizard-mega-x',
    name: 'Mega Charizard X',
    dexNumber: 6,
    level: 50,
    types: ['Fire', 'Dragon'],
    currentHp: 180,
    maxHp: 200,
    stats: { atk: 180, def: 140, spa: 150, spd: 130, spe: 160 },
    stages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0, accuracy: 0, evasion: 0 },
    status: 'none',
    item: { id: 'none', name: 'Yok' },
    ability: { name: 'Tough Claws' },
    moves: [],
    revealed: true,
    fainted: false,
    shield: 3,
    maxShield: 3,
    brokenTurns: 0,
    awakened: true,
    megaTurnsLeft: MEGA_TURNS,
    preMega: {
      speciesId: 'charizard',
      name: 'Charizard',
      dexNumber: 6,
      types: ['Fire', 'Flying'],
      stats: { atk: 120, def: 110, spa: 160, spd: 120, spe: 140 },
      ability: { name: 'Blaze' },
      maxHp: 170,
    },
    ...overrides,
  } as PokemonInstance
}

describe('Mega tur sayacı', () => {
  it('üç turdan sonra temel forma döner', () => {
    let team = [mon()]
    const seen: number[] = []
    for (let turn = 0; turn < MEGA_TURNS; turn += 1) {
      const tick = tickMegaTurns(team, [])
      team = tick.pTeam
      seen.push(team[0].megaTurnsLeft ?? 0)
    }
    expect(seen).toEqual([2, 1, 0])
    expect(team[0].awakened).toBe(false)
    expect(team[0].speciesId).toBe('charizard')
    expect(team[0].name).toBe('Charizard')
    expect(team[0].types).toEqual(['Fire', 'Flying'])
    expect(team[0].ability.name).toBe('Blaze')
    expect(team[0].preMega).toBeUndefined()
  })

  it('dönüşte canı yeni maksimuma kırpar', () => {
    const tick = tickMegaTurns([mon({ currentHp: 195, megaTurnsLeft: 1 })], [])
    expect(tick.pTeam[0].maxHp).toBe(170)
    expect(tick.pTeam[0].currentHp).toBe(170)
  })

  it('dönüşü olay olarak bildirir', () => {
    const tick = tickMegaTurns([mon({ megaTurnsLeft: 1 })], [mon({ uid: 'f1', megaTurnsLeft: 1 })])
    expect(tick.expired).toEqual([
      { side: 'player', name: 'Charizard' },
      { side: 'foe', name: 'Charizard' },
    ])
  })

  it('mega olmayan takımı değiştirmez', () => {
    const plain = mon({ awakened: false, megaTurnsLeft: undefined, preMega: undefined })
    const tick = tickMegaTurns([plain], [])
    expect(tick.pTeam[0]).toBe(plain)
    expect(tick.expired).toHaveLength(0)
  })

  it('sayaç yoksa dokunmaz', () => {
    const odd = mon({ megaTurnsLeft: undefined })
    const tick = tickMegaTurns([odd], [])
    expect(tick.pTeam[0]).toBe(odd)
  })
})

describe('megaFormLabel', () => {
  it('mega form adını sonekten çıkarır', () => {
    expect(megaFormLabel('Gengar-Mega')).toBe('Mega')
    expect(megaFormLabel('Charizard-Mega-X')).toBe('Mega X')
  })

  it('mega olmayan uyanışta genel etiket döner', () => {
    expect(megaFormLabel('Rayquaza')).toBe('Uyanış')
  })
})
