import { describe, expect, it } from 'vitest'
import { createPokemonAtLevel, xpNeededForLevel } from '../data/fullPokedexDb'
import { applyXpCandy, applyXpCandyBatch, canUseXpCandy } from './xpCandy'

describe('XP şekerleri', () => {
  it('küçük şeker 200 XP ekler, eşik aşılınca seviye ve istatistik atlatır', () => {
    const mon = createPokemonAtLevel('charmander', 5)
    const result = applyXpCandy(mon, 'xpCandyS')!
    expect(result.gainedXp).toBe(200)
    expect(result.levelsGained).toBe(1)
    expect(result.pokemon.level).toBe(6)
    expect(result.pokemon.xp).toBe(57)
    expect(result.pokemon.nextLevelXp).toBe(xpNeededForLevel(6))
    expect(result.pokemon.maxHp).toBeGreaterThan(mon.maxHp)
    expect(result.pokemon.currentHp).toBe(mon.currentHp + result.pokemon.maxHp - mon.maxHp)
    expect(result.pokemon.stats.atk).toBeGreaterThan(mon.stats.atk)
  })

  it('orta şeker 900 XP ekler ve birden fazla seviye atlatabilir', () => {
    const mon = createPokemonAtLevel('charmander', 10)
    const result = applyXpCandy(mon, 'xpCandyM')!
    expect(result.gainedXp).toBe(900)
    expect(result.pokemon.level).toBeGreaterThan(mon.level + 1)
    expect(result.pokemon.xp).toBeLessThan(xpNeededForLevel(result.pokemon.level))
  })

  it('seviye şekeri tam bir seviye atlatır ve XP artığını sıfırlar', () => {
    const mon = { ...createPokemonAtLevel('charmander', 20), xp: 50 }
    const result = applyXpCandy(mon, 'xpCandyL')!
    expect(result.pokemon.level).toBe(21)
    expect(result.levelsGained).toBe(1)
    expect(result.pokemon.xp).toBe(0)
    expect(result.gainedXp).toBe(xpNeededForLevel(20))
    expect(result.pokemon.nextLevelXp).toBe(xpNeededForLevel(21))
  })

  it('Lv.100 Pokémon şeker kullanamaz', () => {
    const mon = createPokemonAtLevel('charmander', 100)
    expect(canUseXpCandy(mon, 'xpCandyS')).toBe(false)
    expect(applyXpCandy(mon, 'xpCandyL')).toBeNull()
  })

  it('baygın Pokémon baygın kalır', () => {
    const mon = { ...createPokemonAtLevel('charmander', 10), currentHp: 0, fainted: true }
    const result = applyXpCandy(mon, 'xpCandyM')!
    expect(result.pokemon.fainted).toBe(true)
    expect(result.pokemon.currentHp).toBe(0)
    expect(result.pokemon.level).toBeGreaterThan(10)
  })

  it('toplu şeker kullanımı en fazla Lv.100’e kadar uygular ve kullanılan adedi bildirir', () => {
    const mon = createPokemonAtLevel('charmander', 98)
    const batch = applyXpCandyBatch(mon, 'xpCandyL', 5)!
    expect(batch.used).toBe(2)
    expect(batch.pokemon.level).toBe(100)
    expect(batch.levelsGained).toBe(2)

    const low = createPokemonAtLevel('charmander', 5)
    const multi = applyXpCandyBatch(low, 'xpCandyS', 3)!
    expect(multi.used).toBe(3)
    expect(multi.gainedXp).toBe(600)
    expect(multi.pokemon.level).toBeGreaterThan(7)
  })
})
