import { describe, expect, it } from 'vitest'
import {
  isValidTrainerName,
  normalizeTrainerName,
  TRAINER_NAME_MAX,
  TRAINER_NAME_MIN,
  validateTrainerName,
} from './trainerName'

describe('trainerName validator', () => {
  it('enforces 3–16 character bounds', () => {
    expect(TRAINER_NAME_MIN).toBe(3)
    expect(TRAINER_NAME_MAX).toBe(16)
    expect(validateTrainerName('')).toBe('empty')
    expect(validateTrainerName('   ')).toBe('empty')
    expect(validateTrainerName('Ab')).toBe('too_short')
    expect(validateTrainerName('A'.repeat(17))).toBe('too_long')
    expect(validateTrainerName('A'.repeat(3))).toBeNull()
    expect(validateTrainerName('A'.repeat(16))).toBeNull()
  })

  it('rejects special characters, spaces, and emojis', () => {
    for (const bad of ['Ash@99', 'Ash_99', 'Ash-99', 'Ash.99', 'Ash!', 'Ash 99', 'Red🔥', 'a/b']) {
      expect(validateTrainerName(bad)).toBe('invalid_chars')
      expect(isValidTrainerName(bad)).toBe(false)
    }
  })

  it('accepts Turkish letters, Latin letters, and digits', () => {
    for (const ok of ['Qinlen', 'Ash123', 'Çağlar99', 'ÖmerŞahin', 'IşıkÜnlü', '  Red99  ']) {
      expect(validateTrainerName(ok)).toBeNull()
      expect(isValidTrainerName(ok)).toBe(true)
    }
    expect(normalizeTrainerName('  Çağlar99  ')).toBe('Çağlar99')
  })
})
