import { describe, expect, it } from 'vitest'
import {
  addBerry,
  canCookRecipe,
  consumeCampBuff,
  cookRecipe,
  EMPTY_BERRY_POUCH,
  recipeById,
  restoreBerryPouch,
  restoreCampBuff,
  totalBerries,
} from './campCooking'

describe('campCooking', () => {
  it('restores invalid pouches safely and caps quantities', () => {
    expect(restoreBerryPouch(null)).toEqual(EMPTY_BERRY_POUCH)
    const restored = restoreBerryPouch({ oran: 150, sitrus: -3, lum: 4 })
    expect(restored.oran).toBe(99)
    expect(restored.sitrus).toBe(0)
    expect(restored.lum).toBe(4)
  })

  it('cooks valid recipes and deducts exact ingredients', () => {
    let pouch = addBerry(EMPTY_BERRY_POUCH, 'oran', 2)
    pouch = addBerry(pouch, 'sitrus', 1)
    expect(totalBerries(pouch)).toBe(3)
    const recipe = recipeById('catch-aroma')!
    expect(canCookRecipe(pouch, recipe)).toBe(true)

    const result = cookRecipe(pouch, 'catch-aroma')
    expect(result).not.toBeNull()
    expect(result!.pouch.oran).toBe(1)
    expect(result!.pouch.sitrus).toBe(0)
    expect(result!.buff).toEqual({ recipeId: 'catch-aroma', remainingBattles: 2 })
  })

  it('consumes and restores camp buffs cleanly', () => {
    const buff = restoreCampBuff({ recipeId: 'ember-curry', remainingBattles: 2 })
    expect(buff).toEqual({ recipeId: 'ember-curry', remainingBattles: 2 })
    const afterOne = consumeCampBuff(buff)
    expect(afterOne).toEqual({ recipeId: 'ember-curry', remainingBattles: 1 })
    expect(consumeCampBuff(afterOne)).toBeNull()
    expect(restoreCampBuff({ recipeId: 'unknown', remainingBattles: 1 })).toBeNull()
  })
})
