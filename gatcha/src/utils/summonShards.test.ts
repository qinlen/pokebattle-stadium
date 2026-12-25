import { describe, expect, it } from 'vitest'
import { INITIAL_INVENTORY } from './saveSchema'
import {
  SUMMON_SHARDS_PER_ORB,
  canCraftSummonOrb,
  craftSummonOrbs,
  itemDisplayName,
  maxCraftableOrbs,
} from './summonShards'

describe('summonShards', () => {
  it('parça sayısı yeterliyse doğru adet küre üretir', () => {
    expect(SUMMON_SHARDS_PER_ORB).toBe(15)
    expect(canCraftSummonOrb(14)).toBe(false)
    expect(canCraftSummonOrb(15)).toBe(true)
    expect(canCraftSummonOrb(35, 2)).toBe(true)
    expect(canCraftSummonOrb(35, 3)).toBe(false)
    expect(canCraftSummonOrb(15, 0)).toBe(false)
    expect(canCraftSummonOrb(15, -1)).toBe(false)
    expect(maxCraftableOrbs(0)).toBe(0)
    expect(maxCraftableOrbs(14)).toBe(0)
    expect(maxCraftableOrbs(37)).toBe(2)

    const base = { ...INITIAL_INVENTORY, summonShard: 33, summonOrb: 1 }
    expect(craftSummonOrbs(base, 3)).toBeNull()
    expect(craftSummonOrbs(base, 0)).toBeNull()
    expect(craftSummonOrbs(base, 1)).toMatchObject({ summonShard: 18, summonOrb: 2 })
    expect(craftSummonOrbs(base, 2)).toMatchObject({ summonShard: 3, summonOrb: 3 })
  })

  it('özel ve market eşya adlarını tek kaynaktan döndürür', () => {
    expect(itemDisplayName('summonShard')).toBe('Çağırma Parçası')
    expect(itemDisplayName('summonOrb')).toBe('Özel Çağırma Küresi')
    expect(itemDisplayName('masterball')).toBe('Master Ball')
    expect(itemDisplayName('ultraball')).toBe('Ultra Ball')
    expect(itemDisplayName('xpCandyL')).toBe('Seviye Şekeri')
  })
})
