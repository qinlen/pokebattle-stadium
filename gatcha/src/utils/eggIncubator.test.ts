import { describe, expect, it } from 'vitest'
import {
  createMysteryEgg,
  eggVariantForRegion,
  hatchMysteryEgg,
  hatchOriginBonus,
  restoreEggs,
  stepEggs,
} from './eggIncubator'

describe('eggIncubator', () => {
  it('maps regions to thematic egg variants and creates valid eggs', () => {
    expect(eggVariantForRegion('verdant-meadow')).toBe('meadow')
    expect(eggVariantForRegion('azure-coast')).toBe('tidal')
    expect(eggVariantForRegion('crimson-caldera')).toBe('ember')
    expect(eggVariantForRegion('aether-ruins')).toBe('astral')

    const egg = createMysteryEgg('azure-coast', 'Kamp Emaneti', 1000, () => 0.1)
    expect(egg.variant).toBe('tidal')
    expect(egg.stepsDone).toBe(0)
    expect(egg.stepsRequired).toBe(100)
  })

  it('advances step progress and flags ready eggs', () => {
    const egg = createMysteryEgg('verdant-meadow', 'Test', 1000, () => 0.2)
    const mid = stepEggs([egg], 40)
    expect(mid.next[0].stepsDone).toBe(40)
    expect(mid.ready).toBeNull()

    const done = stepEggs(mid.next, 50)
    expect(done.next[0].stepsDone).toBe(80)
    expect(done.ready?.id).toBe(egg.id)
  })

  it('grants region+period Origin Mark, Egg Move, and 3+ high IVs on hatch', () => {
    const egg = createMysteryEgg('aether-ruins', 'Test', 1000, () => 0.1)
    const { pokemon, origin } = hatchMysteryEgg(egg, 'aether-ruins', 'night', false, () => 0.5)
    expect(origin.markLabel).toBe(hatchOriginBonus('aether-ruins', 'night').markLabel)
    expect(pokemon.caughtBiome).toBe(origin.markLabel)
    expect(pokemon.moves.some(m => m.id === origin.moveId)).toBe(true)
    const highIvs = Object.values(pokemon.ivs!).filter(v => v >= 26).length
    expect(highIvs).toBeGreaterThanOrEqual(3)
  })

  it('Shiny etkinliğini yumurtanın mevcut şansına uygular', () => {
    const egg = createMysteryEgg('verdant-meadow', 'Test', 1000, () => 0.2)
    const roll = (rate: number) => hatchMysteryEgg(egg, 'verdant-meadow', 'night', false, () => 5 / 4096, rate).pokemon
    expect(roll(2).shiny).toBe(false)
    expect(roll(4).shiny).toBe(true)
  })

  it('restores saved eggs safely and filters malformed entries', () => {
    const valid = createMysteryEgg('crimson-caldera', 'Test', 1000, () => 0.2)
    const restored = restoreEggs([valid, { id: 'bad', variant: 'unknown' }, null])
    expect(restored).toHaveLength(1)
    expect(restored[0].id).toBe(valid.id)
  })
})
