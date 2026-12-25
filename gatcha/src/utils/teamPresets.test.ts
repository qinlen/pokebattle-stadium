import { describe, expect, it } from 'vitest'
import { createPokemonAtLevel } from '../data/fullPokedexDb'
import { applyTeamPreset, createTeamPreset, restoreTeamPresets, TEAM_PRESET_LIMIT } from './teamPresets'

const makeMon = (uid: string, speciesId: string, level = 15) => ({
  ...createPokemonAtLevel(speciesId, level),
  uid,
})

describe('Takım reçeteleri', () => {
  it('en fazla 3 geçerli reçeteyi geri yükler ve bozuk girdileri eler', () => {
    const raw = [
      { id: 'p1', name: 'Ana Takım', uids: ['a', 'b', 'a'] },
      { id: 'p1', name: 'Kopya ID', uids: ['c'] },
      { id: 'p2', name: '   ', uids: ['c'] },
      { id: 'p3', name: 'Su Ekibi', uids: ['c'] },
      { id: 'p4', name: 'Ateş Ekibi', uids: ['d'] },
      { id: 'p5', name: 'Fazla', uids: ['e'] },
    ]
    const restored = restoreTeamPresets(raw)
    expect(restored).toHaveLength(TEAM_PRESET_LIMIT)
    expect(restored[0]).toEqual({ id: 'p1', name: 'Ana Takım', uids: ['a', 'b'] })
    expect(restored.map(r => r.id)).toEqual(['p1', 'p3', 'p4'])
  })

  it('reçeteyi uygularken kopya veya kayıp birey oluşmaz, sıra ve lider korunur', () => {
    const a = makeMon('a', 'charmander')
    const b = makeMon('b', 'squirtle')
    const c = makeMon('c', 'bulbasaur')
    const d = makeMon('d', 'pikachu')

    const preset = createTeamPreset('Salon', [c, a], 'salon-1')!
    const res = applyTeamPreset([a, b], [c, d], preset)

    expect(res.missingCount).toBe(0)
    expect(res.party.map(m => m.uid)).toEqual(['c', 'a'])
    expect(res.pcBox.map(m => m.uid).sort()).toEqual(['b', 'd'])
    expect(res.party.length + res.pcBox.length).toBe(4)
  })

  it('serbest bırakılan UID atlanır, tüm UID eksikse mevcut takım korunur', () => {
    const a = makeMon('a', 'charmander')
    const b = makeMon('b', 'squirtle')
    const partial = applyTeamPreset([a], [b], { id: 'p1', name: 'Eksik', uids: ['gone', 'b'] })
    expect(partial.missingCount).toBe(1)
    expect(partial.party.map(m => m.uid)).toEqual(['b'])
    expect(partial.pcBox.map(m => m.uid)).toEqual(['a'])

    const allGone = applyTeamPreset([a], [b], { id: 'p2', name: 'Yok', uids: ['x', 'y'] })
    expect(allGone.missingCount).toBe(2)
    expect(allGone.party.map(m => m.uid)).toEqual(['a'])
    expect(allGone.pcBox.map(m => m.uid)).toEqual(['b'])
  })
})
