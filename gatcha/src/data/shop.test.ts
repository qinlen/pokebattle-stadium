import { describe, expect, it } from 'vitest'
import { SHOP_CATALOG, isPurchasable, shopEntry } from './shop'

describe('shop kataloğu', () => {
  it('Master Ball satılmaz', () => {
    expect(isPurchasable('masterball')).toBe(false)
    expect(shopEntry('masterball')).toBeUndefined()
  })

  it('toplar kademeli olarak pahalanır', () => {
    const costs = ['pokeball', 'greatball', 'ultraball'].map((key) => shopEntry(key as 'pokeball')!.cost)
    expect(costs[0]).toBeLessThan(costs[1])
    expect(costs[1]).toBeLessThan(costs[2])
  })

  it('şifa eşyaları kademeli olarak pahalanır', () => {
    const costs = ['potion', 'superPotion', 'hyperPotion'].map((key) => shopEntry(key as 'potion')!.cost)
    expect(costs[0]).toBeLessThan(costs[1])
    expect(costs[1]).toBeLessThan(costs[2])
  })

  it('her katalog girdisinin pozitif fiyatı ve açıklaması var', () => {
    for (const entry of SHOP_CATALOG) {
      expect(entry.cost).toBeGreaterThan(0)
      expect(entry.desc.length).toBeGreaterThan(0)
    }
  })

  it('katalog anahtarları benzersiz', () => {
    const keys = SHOP_CATALOG.map((entry) => entry.key)
    expect(new Set(keys).size).toBe(keys.length)
  })
})
