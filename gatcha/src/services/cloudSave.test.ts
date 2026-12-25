import { describe, expect, it } from 'vitest'
import { extractSaveSummary } from './cloudSave'
import { isValidUsername, normalizeUsername, translateAuthError } from './authService'
import { INITIAL_INVENTORY, type PersistedRpg } from '../utils/saveSchema'

describe('cloudSave & authService yardımcıları', () => {
  it('kullanıcı adı normalleştirme ve doğrulama kuralları çalışır', () => {
    expect(normalizeUsername('  Ash Ketchum  ')).toBe('Ash_Ketchum')
    expect(isValidUsername('Ash_Ketchum')).toBe(true)
    expect(isValidUsername('ab')).toBe(false)
    expect(isValidUsername('bad user!')).toBe(false)
    expect(isValidUsername('a'.repeat(25))).toBe(false)
  })

  it('yaygın Supabase auth hatalarını anlaşılır Türkçeye çevirir', () => {
    expect(translateAuthError('Invalid login credentials')).toContain('E-posta veya şifre')
    expect(translateAuthError('Email not confirmed')).toContain('onayla')
    expect(translateAuthError('User already registered')).toContain('zaten kayıtlı')
    expect(translateAuthError('Failed to fetch')).toContain('İnternet')
  })

  it('kayıt özetini hafif ve doğru biçimde çıkarır', () => {
    const save: PersistedRpg = {
      trainerName: 'Deniz',
      avatarSpeciesId: 'pikachu',
      regionId: 'azure-coast',
      playerPos: { x: 4, y: 5 },
      party: [
        { speciesId: 'pikachu' } as PersistedRpg['party'][number],
        { speciesId: 'charizard' } as PersistedRpg['party'][number],
      ],
      pcBox: [],
      badges: ['verdant-meadow', 'azure-coast'],
      defeatedNpcIds: ['n1', 'n2', 'n3'],
      inventory: INITIAL_INVENTORY,
      pokedex: { pikachu: 'caught', charizard: 'caught', mew: 'seen' },
      playtimeMs: 3_600_000,
    }
    const summary = extractSaveSummary(save)
    expect(summary.trainerName).toBe('Deniz')
    expect(summary.badgesCount).toBe(2)
    expect(summary.regionId).toBe('azure-coast')
    expect(summary.playtimeMs).toBe(3_600_000)
    expect(summary.partySpecies).toEqual(['pikachu', 'charizard'])
    expect(summary.trainerLevel).toBeGreaterThanOrEqual(1)
  })
})
