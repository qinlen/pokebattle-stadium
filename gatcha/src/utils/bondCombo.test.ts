import { describe, expect, it } from 'vitest'
import { createPokemonAtLevel } from '../data/fullPokedexDb'
import { buildBondComboPlan, comboNameFor, isBondComboReady } from './bondCombo'

describe('bondCombo', () => {
  it('resolves named elemental synergy combos', () => {
    expect(comboNameFor('Water', 'Electric')).toBe('Fırtına Çarpışması')
    expect(comboNameFor('Fire', 'Grass')).toBe('Köz Kasırgası')
    expect(comboNameFor('Normal', 'Rock')).toBe('Can Dostu Yankısı')
  })

  it('unlocks when low HP, high resonance, or seasoned bond turn is met', () => {
    const p = createPokemonAtLevel('pikachu', 12)
    const a = createPokemonAtLevel('charizard', 15)
    expect(isBondComboReady({
      used: false, partner: p, active: a,
      resonance: { lastType: null, comboCount: 0 }, bondRank: 0, turn: 1,
    })).toBe(false)

    expect(isBondComboReady({
      used: false, partner: p, active: a,
      resonance: { lastType: 'Fire', comboCount: 2 }, bondRank: 0, turn: 1,
    })).toBe(true)

    const hurt = { ...a, currentHp: Math.floor(a.maxHp * 0.25) }
    expect(isBondComboReady({
      used: false, partner: p, active: hurt,
      resonance: { lastType: null, comboCount: 0 }, bondRank: 0, turn: 1,
    })).toBe(true)

    expect(isBondComboReady({
      used: true, partner: p, active: hurt,
      resonance: { lastType: 'Fire', comboCount: 3 }, bondRank: 3, turn: 5,
    })).toBe(false)
  })

  it('scales bonus damage ratio by partner bond rank', () => {
    const p = createPokemonAtLevel('pikachu', 12)
    const r0 = buildBondComboPlan('Water', p, 0)
    const r3 = buildBondComboPlan('Water', p, 3)
    expect(r3.bonusDamageRatio).toBeGreaterThan(r0.bonusDamageRatio)
    expect(r3.extraShieldBreak).toBe(1)
  })
})
