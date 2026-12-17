import { describe, expect, it } from 'vitest'
import {
  AVATAR_UNLOCK_TIERS,
  STARTER_AVATAR_IDS,
  avatarCandidates,
  avatarUnlockThreshold,
  isAvatarUnlocked,
  nextAvatarThreshold,
  unlockedAvatarCount,
} from './avatarUnlock'

describe('avatarUnlock', () => {
  it('başlangıç Pokémon avatarları yakalama olmadan açık', () => {
    for (const id of STARTER_AVATAR_IDS) {
      expect(avatarUnlockThreshold(id)).toBe(0)
      expect(isAvatarUnlocked(id, 0)).toBe(true)
    }
  })

  it('diğer avatarlar kendi eşiğine kadar kilitli', () => {
    const sample = avatarCandidates().find((mon) => !STARTER_AVATAR_IDS.includes(mon.speciesId))!
    const threshold = avatarUnlockThreshold(sample.speciesId)
    expect(threshold).toBeGreaterThan(0)
    expect(isAvatarUnlocked(sample.speciesId, threshold - 1)).toBe(false)
    expect(isAvatarUnlocked(sample.speciesId, threshold)).toBe(true)
  })

  it('eşikler yakalama ilerlemesiyle kademeli artar', () => {
    const thresholds = avatarCandidates()
      .filter((mon) => !STARTER_AVATAR_IDS.includes(mon.speciesId))
      .map((mon) => avatarUnlockThreshold(mon.speciesId))
    expect(new Set(thresholds).size).toBe(AVATAR_UNLOCK_TIERS.length)
    expect(Math.max(...thresholds)).toBe(AVATAR_UNLOCK_TIERS[AVATAR_UNLOCK_TIERS.length - 1])
  })

  it('efsanevi türler avatar havuzunda yok', () => {
    const pool = avatarCandidates()
    expect(pool.length).toBeGreaterThan(0)
    expect(pool.some((mon) => mon.rarity === 'Legendary')).toBe(false)
  })

  it('açık avatar sayısı yakalamayla artar', () => {
    const base = unlockedAvatarCount(0)
    expect(base).toBe(STARTER_AVATAR_IDS.length)
    for (let i = 1; i < AVATAR_UNLOCK_TIERS.length; i++) {
      expect(unlockedAvatarCount(AVATAR_UNLOCK_TIERS[i])).toBeGreaterThan(unlockedAvatarCount(AVATAR_UNLOCK_TIERS[i - 1]))
    }
    expect(unlockedAvatarCount(AVATAR_UNLOCK_TIERS[AVATAR_UNLOCK_TIERS.length - 1])).toBe(avatarCandidates().length)
  })

  it('sıradaki eşik yakalamaya göre ilerler', () => {
    expect(nextAvatarThreshold(0)).toBe(AVATAR_UNLOCK_TIERS[0])
    expect(nextAvatarThreshold(AVATAR_UNLOCK_TIERS[0])).toBe(AVATAR_UNLOCK_TIERS[1])
    expect(nextAvatarThreshold(999)).toBeNull()
  })
})
