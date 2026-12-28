import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  conflictReason, extractSaveSummary, forceSaveCloudSlot, hasPendingSave, markPendingSave,
  pendingRevision, readActiveSlot, readSaveOwner, saveCloudSlot, switchPendingSave,
  writeActiveSlot, writeSaveOwner, type CloudSaveSlot,
} from './cloudSave'
import { isValidUsername, normalizeUsername, translateAuthError } from './authService'
import { createSummonFromServer } from '../utils/gachaPool'
import { INITIAL_INVENTORY, SAVE_KEY, type PersistedRpg } from '../utils/saveSchema'

describe('cihazda bekleyen kayıt', () => {
  const saveId = 'adventure'
  const raw = JSON.stringify({ saveId, cloudWriteId: 'latest' })

  beforeEach(() => {
    const cache = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => cache.get(k) ?? null,
      setItem: (k: string, v: string) => cache.set(k, v),
      removeItem: (k: string) => cache.delete(k),
    })
    writeSaveOwner('player')
    writeActiveSlot(1)
    localStorage.setItem(SAVE_KEY, raw)
    markPendingSave(saveId, 12)
  })
  afterEach(() => { vi.unstubAllGlobals() })

  it('yanıt kaybolunca yalnızca aynı maceranın kendi yazdığı bir sonraki sürümü tanır', () => {
    const remote = { revision: 13, saveData: { saveId, cloudWriteId: 'first' } } as CloudSaveSlot
    markPendingSave(saveId, 12, 'first')
    markPendingSave(saveId, 12, 'latest')
    markPendingSave(saveId, 12)
    expect(pendingRevision(saveId, remote)).toBe(13)
    expect(pendingRevision(saveId, { ...remote, revision: 14 })).toBe(12)
    remote.saveData!.saveId = 'new'
    expect(pendingRevision(saveId, remote)).toBe(12)
    remote.saveData!.saveId = saveId
    remote.saveData!.cloudWriteId = 'other-device'
    expect(pendingRevision(saveId, remote)).toBe(12)
  })

  it('misafir, farklı kullanıcı ve farklı yuvaya bekleyen kaydı karıştırmaz', () => {
    expect(switchPendingSave(null, 1)).toBe(true)
    expect(localStorage.getItem(SAVE_KEY)).toBeNull()
    expect(switchPendingSave('another', 1)).toBe(true)
    expect(hasPendingSave()).toBe(false)
    expect(switchPendingSave('player', 2)).toBe(true)
    expect(localStorage.getItem(SAVE_KEY)).toBeNull()
    expect(switchPendingSave('player', 1)).toBe(true)
    expect(readSaveOwner()).toBe('player')
    expect(readActiveSlot()).toBe(1)
    expect(localStorage.getItem(SAVE_KEY)).toBe(raw)
    expect(pendingRevision(saveId)).toBe(12)
  })

  it('cihazda yeterli yer kalmadığında asıl kopyayı silmez', () => {
    localStorage.setItem = () => { throw new Error('QuotaExceededError') }
    expect(switchPendingSave(null, 1)).toBe(false)
    expect(localStorage.getItem(SAVE_KEY)).toBe(raw)
    expect(readSaveOwner()).toBe('player')
    expect(pendingRevision(saveId)).toBe(12)
  })

  it('eski oyun süresini, çağırmaları ve değiştirilmiş macerayı ayırır', () => {
    const local = { saveId, playtimeMs: 50_000, gacha: { pulls: 1, pity: 0 } } as PersistedRpg
    expect(conflictReason(local, { ...local, playtimeMs: 60_000 })).toBeNull()
    expect(conflictReason(local, { ...local, playtimeMs: 60_001 })).toBe('playtime_regression')
    expect(conflictReason(local, { ...local, gacha: { pulls: 2, pity: 0 } })).toBe('outdated_pulls')
    expect(conflictReason(local, { ...local, saveId: 'new' })).toBe('slot_replaced')
  })
})

describe('cloudSave & authService yardımcıları', () => {
  it('kullanıcı adı normalleştirme ve doğrulama kuralları çalışır', () => {
    expect(normalizeUsername('  Ash Ketchum  ')).toBe('Ash_Ketchum')
    expect(isValidUsername('Ash_Ketchum')).toBe(true)
    expect(isValidUsername('ab')).toBe(false)
    expect(isValidUsername('bad user!')).toBe(false)
    expect(isValidUsername('a'.repeat(25))).toBe(false)
  })

  it('yaygın Supabase auth hatalarını ve e-posta kota uyarısını anlaşılır çevirir', () => {
    expect(translateAuthError('Invalid login credentials')).toContain('E-posta veya şifre')
    expect(translateAuthError('Email not confirmed')).toContain('onayla')
    expect(translateAuthError('User already registered')).toContain('zaten kayıtlı')
    expect(translateAuthError('Failed to fetch')).toContain('İnternet')
    expect(translateAuthError('email rate limit exceeded', 'tr')).toContain('Confirm email')
    expect(translateAuthError('over_email_send_rate_limit', 'en')).toContain('Confirm Email')
    expect(translateAuthError('email_address_not_authorized', 'tr')).toContain('SMTP')
  })

  it('createSummonFromServer sunucunun belirlediği tür, shiny ve IV değerlerini birebir korur', () => {
    const mon = createSummonFromServer(
      {
        speciesId: 'pikachu',
        rarity: 'Epic',
        shiny: true,
        guaranteed: false,
        ivs: { hp: 31, atk: 20, def: 31, spa: 15, spd: 31, spe: 25 },
      },
      12,
      'Verdant Meadow',
    )
    expect(mon.speciesId).toBe('pikachu')
    expect(mon.level).toBe(12)
    expect(mon.shiny).toBe(true)
    expect(mon.ivs).toEqual({ hp: 31, atk: 20, def: 31, spa: 15, spd: 31, spe: 25 })
    expect(mon.caughtBiome).toBe('Verdant Meadow')
  })

  it.each([[0, 0, 'invalid_party'], [5, 2, 'invalid_party'], [4, 301, 'pc_capacity']] as const)(
    'takım %i, PC %i iken geçersiz kaydı sunucuya göndermeden durdurur', async (party, pc, code) => {
      const save = { party: Array(party), pcBox: Array(pc) } as PersistedRpg
      for (const send of [saveCloudSlot, forceSaveCloudSlot]) {
        expect(await send('user', 1, save, 1)).toMatchObject({ ok: false, rejected: true, flagged: false, code })
      }
    },
  )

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
