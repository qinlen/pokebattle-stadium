import { describe, expect, it } from 'vitest'
import { abilityPrice, createPokemonAtLevel, evolvePokemonInstance, FULL_POKEDEX, getAbilityDefinition, supportedAbility } from './fullPokedexDb'
import { loadPokedexLore } from './pokedexLore'
import alternatives from './battleAbilities.json'

describe('Yetenek seçimi ve evrim', () => {
  it('savaş seçenekleri tür verisinden sapmaz', async () => {
    const { abilities } = await loadPokedexLore()
    const expected = Object.fromEntries(FULL_POKEDEX.flatMap(m => {
      const extra = abilities[m.speciesId].filter(a => a !== m.ability.name && supportedAbility(a))
      return extra.length ? [[m.speciesId, extra]] : []
    }))
    expect(alternatives).toEqual(expected)
  })

  it('etkisiz, aynı veya türe yabancı yetenek seçilemez, eski kayıtta dönüş ücretsizdir', () => {
    const mon = createPokemonAtLevel('charmander', 5)
    for (const name of ['Blaze', 'Solar Power', 'Torrent']) expect(abilityPrice(mon, name, 1)).toBeNull()
    expect(abilityPrice({ ...mon, ability: getAbilityDefinition('Solar Power') }, 'Blaze', 1)).toBe(0)
  })

  it('ortak yeteneği, PP ve kimliği korur, uyumsuz dalda hedefin varsayılanını kullanır', () => {
    const mon = createPokemonAtLevel('cyndaquil', 16)
    expect(abilityPrice(mon, 'Flash Fire', 1)).toBe(1)
    mon.ability = getAbilityDefinition('Flash Fire')
    mon.moves[0].pp--
    mon.mirrorMoveId = mon.moves[0].id
    const next = evolvePokemonInstance(mon)!
    expect(next).toMatchObject({ uid: mon.uid, ability: mon.ability, ivs: mon.ivs, mirrorMoveId: mon.mirrorMoveId })
    expect(next.moves[0].pp).toBe(mon.moves[0].pp)
    const eevee = createPokemonAtLevel('eevee', 25)
    eevee.ability = getAbilityDefinition('Adaptability')
    expect(evolvePokemonInstance(eevee, 'vaporeon')?.ability.name).toBe('Water Absorb')
  })
})
