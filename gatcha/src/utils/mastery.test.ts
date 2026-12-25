import { describe, expect, it } from 'vitest'
import type { PokemonInstance } from '../types/battle'
import { MASTERY_RULES, evaluateMastery, masteryTitle, recordMastery, restoreMastery, sharedType } from './mastery'

const mon = (types: string[]) => ({ types }) as unknown as PokemonInstance

describe('ustalık sınavları', () => {
  it('takımın ortak türünü bulur', () => {
    expect(sharedType([mon(['fire', 'flying']), mon(['fire'])])).toBe('fire')
    expect(sharedType([mon(['water']), mon(['fire'])])).toBeNull()
    expect(sharedType([])).toBeNull()
  })

  it('üç kuralı savaş sonucundan değerlendirir', () => {
    expect(evaluateMastery({ party: [mon(['grass'])], bagUsed: false, shieldLost: false }))
      .toEqual(['no-bag', 'single-type', 'no-shield-break'])
    expect(evaluateMastery({ party: [mon(['grass']), mon(['fire'])], bagUsed: true, shieldLost: true }))
      .toEqual([])
    expect(evaluateMastery({ party: [mon(['water']), mon(['water', 'ice'])], bagUsed: false, shieldLost: true }))
      .toEqual(['no-bag', 'single-type'])
  })

  it('kazanılanları tekrar eklemeden kaydeder', () => {
    const first = recordMastery({}, 'verdant-meadow', ['no-bag'])
    expect(first.next).toEqual({ 'verdant-meadow': ['no-bag'] })
    expect(first.added).toEqual(['no-bag'])
    const second = recordMastery(first.next, 'verdant-meadow', ['no-bag', 'single-type'])
    expect(second.next).toEqual({ 'verdant-meadow': ['no-bag', 'single-type'] })
    expect(second.added).toEqual(['single-type'])
    const third = recordMastery(second.next, 'verdant-meadow', ['no-bag'])
    expect(third.next).toBe(second.next)
    expect(third.added).toEqual([])
  })

  it('bozuk kaydı temizler', () => {
    expect(restoreMastery(null)).toEqual({})
    expect(restoreMastery({ 'bilinmeyen': ['no-bag'], 'verdant-meadow': ['no-bag', 'uydurma', 'no-bag'] }))
      .toEqual({ 'verdant-meadow': ['no-bag'] })
    expect(restoreMastery({ 'verdant-meadow': 'no-bag' })).toEqual({})
  })

  it('tamamlanan sınav sayısına göre unvan verir', () => {
    expect(masteryTitle('Çayır', 0)).toBe('')
    expect(masteryTitle('Çayır', 1)).toBe('Çayır Çırağı')
    expect(masteryTitle('Çayır', MASTERY_RULES.length)).toBe('Çayır Ustası')
  })
})
