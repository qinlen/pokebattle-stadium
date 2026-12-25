import { describe, expect, it } from 'vitest'
import { SHINY_RELEASE_MULTIPLIER, releaseReward, releaseRewardLabel } from './releaseReward'
import { speciesTier } from './gachaPool'
import type { PokemonInstance, PokemonType } from '../types/battle'

const mon = (speciesId: string, types: PokemonType[], level: number) => ({
  speciesId, types: types as PokemonInstance['types'], level,
})

describe('serbest bırakma ödülü', () => {
  it('türe uygun doğrudan kullanılabilir malzeme verir', () => {
    expect(releaseReward(mon('bulbasaur', ['Grass'], 5)).key).toBe('potion')
    expect(releaseReward(mon('squirtle', ['Water'], 25)).key).toBe('superPotion')
    expect(releaseReward(mon('snorlax', ['Normal'], 45)).key).toBe('hyperPotion')
    expect(releaseReward(mon('gastly', ['Ghost'], 5)).key).toBe('pokeball')
    expect(releaseReward(mon('abra', ['Psychic'], 25)).key).toBe('greatball')
    expect(releaseReward(mon('articuno', ['Ice', 'Flying'], 45)).key).toBe('ultraball')
    expect(releaseReward(mon('charmander', ['Fire'], 5)).key).toBe('gold')
    expect(releaseReward(mon('charmander', ['Fire'], 25)).key).toBe('skillShard')
    expect(releaseReward(mon('dratini', ['Dragon'], 55)).key).toBe('evoCrystal')
  })

  it('seviye arttıkça ödül miktarı artar', () => {
    const low = releaseReward(mon('bulbasaur', ['Grass'], 5))
    const mid = releaseReward(mon('bulbasaur', ['Grass'], 30))
    const high = releaseReward(mon('bulbasaur', ['Grass'], 60))
    expect(low.amount).toBeLessThan(mid.amount)
    expect(mid.amount).toBeLessThan(high.amount)
    const lowGold = releaseReward(mon('charmander', ['Fire'], 5))
    const highGold = releaseReward(mon('charmander', ['Fire'], 15))
    expect(lowGold.amount).toBeLessThan(highGold.amount)
  })

  it('nadir türlerde miktar artar', () => {
    const common = releaseReward(mon('squirtle', ['Water'], 30))
    const rare = releaseReward(mon('snorlax', ['Normal'], 30))
    expect(speciesTier('squirtle')).toBe('Common')
    expect(speciesTier('snorlax')).toBe('Rare')
    expect(rare.amount).toBeGreaterThan(common.amount)
  })

  it('nadir malzemelerde üst sınırı aşmaz', () => {
    const shard = releaseReward(mon('charizard', ['Fire'], 49))
    expect(shard.key).toBe('skillShard')
    expect(shard.amount).toBeLessThanOrEqual(3)
    const crystal = releaseReward(mon('rayquaza', ['Dragon'], 100))
    expect(crystal.key).toBe('evoCrystal')
    expect(crystal.amount).toBeLessThanOrEqual(2)
  })

  it('ödül etiketi miktar ve adı gösterir', () => {
    expect(releaseRewardLabel({ key: 'gold', amount: 70, shiny: false })).toBe('70 Altın')
    expect(releaseRewardLabel({ key: 'potion', amount: 2, shiny: false })).toBe('2× Potion')
    expect(releaseRewardLabel({ key: 'evoCrystal', amount: 1, shiny: false })).toBe('1× Evrim Kristali')
  })

  it('Shiny Pokémon ödülü iki katına çıkarır', () => {
    const normal = releaseReward(mon('squirtle', ['Water'], 5))
    const shiny = releaseReward({ ...mon('squirtle', ['Water'], 5), shiny: true })
    expect(shiny.key).toBe(normal.key)
    expect(shiny.amount).toBe(normal.amount * SHINY_RELEASE_MULTIPLIER)
    expect(shiny.shiny).toBe(true)
    expect(normal.shiny).toBe(false)
    const normalGold = releaseReward(mon('charmander', ['Fire'], 10))
    const shinyGold = releaseReward({ ...mon('charmander', ['Fire'], 10), shiny: true })
    expect(shinyGold.key).toBe('gold')
    expect(shinyGold.amount).toBe(normalGold.amount * SHINY_RELEASE_MULTIPLIER)
  })

  it('Shiny nadir malzeme üst sınırını biraz yükseltir', () => {
    const shard = releaseReward({ ...mon('charizard', ['Fire'], 49), shiny: true })
    expect(shard.key).toBe('skillShard')
    expect(shard.amount).toBe(3)
    const crystal = releaseReward({ ...mon('rayquaza', ['Dragon'], 100), shiny: true })
    expect(crystal.key).toBe('evoCrystal')
    expect(crystal.amount).toBe(2)
  })

  it('Shiny ödül etiketi bonusu gösterir', () => {
    expect(releaseRewardLabel({ key: 'potion', amount: 4, shiny: true })).toBe('4× Potion · ★ Shiny ×2')
    expect(releaseRewardLabel({ key: 'gold', amount: 280, shiny: true })).toBe('280 Altın · ★ Shiny ×2')
  })
})
