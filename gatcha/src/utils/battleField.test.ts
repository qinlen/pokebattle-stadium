import { describe, expect, it } from 'vitest'
import {
  applyField, EMPTY_FIELD, fieldLabel, frozenSurface, glassSurface, reactionFor, REACTIONS,
} from './battleField'

describe('reactionFor', () => {
  it('yedi tepkime tanımlı', () => {
    expect(REACTIONS).toHaveLength(7)
  })

  it('su üstüne elektrik Conductive Shock üretir', () => {
    expect(reactionFor('Water', 'Electric')?.id).toBe('conductive-shock')
  })

  it('ters yön çalışmaz', () => {
    expect(reactionFor('Electric', 'Water')).toBeNull()
  })

  it('tek yönlü Aether Eclipse tersine çalışmaz', () => {
    expect(reactionFor('Psychic', 'Ghost')?.id).toBe('aether-eclipse')
    expect(reactionFor('Ghost', 'Psychic')).toBeNull()
  })

  it('tanımsız çiftte tepkime yok', () => {
    expect(reactionFor('Water', 'Grass')).toBeNull()
  })
})

describe('applyField', () => {
  it('ıska alanı korur', () => {
    const field = { type: 'Water' as const, appliedAtTurn: 1 }
    const result = applyField({ field, incoming: 'Electric', hit: false, turn: 2 })
    expect(result.field).toBe(field)
    expect(result.reaction).toBeNull()
  })

  it('tepkime alanı tüketir', () => {
    const result = applyField({ field: { type: 'Water', appliedAtTurn: 1 }, incoming: 'Electric', hit: true, turn: 2 })
    expect(result.reaction?.id).toBe('conductive-shock')
    expect(result.consumed).toBe(true)
    expect(result.field.type).toBeNull()
  })

  it('tepkime yoksa yeni yüzey öncekinin yerini alır', () => {
    const result = applyField({ field: { type: 'Water', appliedAtTurn: 1 }, incoming: 'Grass', hit: true, turn: 2 })
    expect(result.reaction).toBeNull()
    expect(result.field.type).toBe('Grass')
  })

  it('boş alandan başlar', () => {
    expect(EMPTY_FIELD.type).toBeNull()
    expect(fieldLabel(null)).toBe('Nötr zemin')
  })
})

describe('sınır durumları', () => {
  it('su üstüne buz yüzeyi dondurur', () => {
    expect(frozenSurface({ type: 'Water', appliedAtTurn: 1 }, 'Ice', 2)?.type).toBe('Ice')
    expect(frozenSurface({ type: 'Fire', appliedAtTurn: 1 }, 'Ice', 2)).toBeNull()
  })

  it('kumda elektrik cam üretir', () => {
    expect(glassSurface({ type: 'Ground', appliedAtTurn: 1 }, 'Electric')).toBe(true)
    expect(glassSurface({ type: 'Ground', appliedAtTurn: 1 }, 'Water')).toBe(false)
  })
})
