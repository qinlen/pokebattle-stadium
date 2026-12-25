import { describe, expect, it } from 'vitest'
import {
  computeTrainerXp,
  effectiveRepairCost,
  effectiveShopCost,
  MAX_TRAINER_LEVEL,
  restoreTrainerProfile,
  TRAINER_PERKS,
  trainerLevelProgress,
  trainerLevelXpNeeded,
  trainerPerksForLevel,
  unlockedCardThemesFor,
  unlockedTitlesFor,
  type TrainerCareerInput,
} from './trainerProfile'

function career(overrides?: Partial<TrainerCareerInput>): TrainerCareerInput {
  return {
    badges: [],
    defeatedNpcIds: [],
    completedQuests: 0,
    pokedexCaughtCount: 1,
    masteredSpecies: 0,
    completedRegions: 0,
    masteryCount: 0,
    towerBestFloor: 0,
    eggsHatched: 0,
    fishingBestChain: 0,
    totalWins: 0,
    shinyCount: 0,
    ...overrides,
  }
}

describe('trainerProfile', () => {
  it('XP eğrisi seviyeyle artar ve Lv.50 tavanında sıfırlanır', () => {
    expect(trainerLevelXpNeeded(1)).toBe(90)
    expect(trainerLevelXpNeeded(10)).toBeGreaterThan(trainerLevelXpNeeded(1))
    expect(trainerLevelXpNeeded(MAX_TRAINER_LEVEL)).toBe(0)
  })

  it('kariyer ilerlemesi eğitmen seviyesini yükseltir ve vahşi zafer katkısını sınırlar', () => {
    const start = trainerLevelProgress(career())
    expect(start.level).toBe(1)

    const grindOnly = computeTrainerXp(career({ totalWins: 1000 }))
    const hugeGrind = computeTrainerXp(career({ totalWins: 50000 }))
    expect(grindOnly).toBe(hugeGrind)

    const veteran = trainerLevelProgress(career({
      badges: ['meadow-badge', 'tidal-badge', 'tectonic-badge', 'inferno-badge'],
      defeatedNpcIds: ['meadow-scout-1', 'meadow-scout-2', 'coast-sailor-1'],
      completedQuests: 18,
      pokedexCaughtCount: 85,
      masteredSpecies: 6,
      completedRegions: 2,
      masteryCount: 4,
      towerBestFloor: 8,
      eggsHatched: 4,
      fishingBestChain: 6,
      totalWins: 120,
      shinyCount: 2,
    }))
    expect(veteran.level).toBeGreaterThanOrEqual(12)
    expect(veteran.level).toBeLessThanOrEqual(25)
    expect(veteran.totalXp).toBeGreaterThan(start.totalXp)
  })

  it('8 eğitmen pasifi doğru seviyelerde açılır ve fiyatları dengeli indirir', () => {
    expect(TRAINER_PERKS).toHaveLength(8)
    expect(trainerPerksForLevel(1)).toEqual({
      shopDiscount: 0,
      eggStepDiscount: 0,
      catchBonusPct: 0,
      campExtraCharge: 0,
      extraPresetSlot: 0,
      repairDiscount: 0,
      dropBonusMult: 1,
      championFrame: false,
    })
    expect(effectiveShopCost(1000, 1)).toBe(1000)
    expect(effectiveShopCost(1000, 5)).toBe(950)
    expect(effectiveRepairCost(200, 10)).toBe(200)
    expect(effectiveRepairCost(200, 30)).toBe(160)
    expect(effectiveRepairCost(0, 30)).toBe(0)

    const max = trainerPerksForLevel(50)
    expect(max.shopDiscount).toBe(0.05)
    expect(max.eggStepDiscount).toBe(0.15)
    expect(max.catchBonusPct).toBe(3)
    expect(max.campExtraCharge).toBe(1)
    expect(max.extraPresetSlot).toBe(1)
    expect(max.repairDiscount).toBe(0.2)
    expect(max.dropBonusMult).toBe(1.05)
    expect(max.championFrame).toBe(true)
  })

  it('unvan ve kart teması kilitleri doğru açılır', () => {
    const base = career()
    expect(unlockedTitlesFor(base, 1).map(t => t.id)).toEqual(['acemi-yolcu'])
    expect(unlockedCardThemesFor(base, 1).map(t => t.id)).toEqual(['parchment'])

    const mid = career({ badges: ['meadow-badge', 'tidal-badge', 'tectonic-badge'], shinyCount: 1, completedQuests: 6 })
    const titles = unlockedTitlesFor(mid, 12).map(t => t.id)
    expect(titles).toContain('cayir-ustasi')
    expect(titles).toContain('gorev-izcisi')
    expect(titles).toContain('shiny-avcisi')
    expect(titles).not.toContain('apex-sampiyonu')

    const themes = unlockedCardThemesFor(mid, 12).map(t => t.id)
    expect(themes).toEqual(['parchment', 'emerald', 'obsidian'])
    expect(unlockedCardThemesFor(base, 50).map(t => t.id)).toContain('champion')
  })

  it('restoreTrainerProfile geçersiz verileri güvenle temizler', () => {
    expect(restoreTrainerProfile(null)).toEqual({
      cardThemeId: 'parchment',
      badgePolish: {},
      totalWins: 0,
      bestWinStreak: 0,
    })
    const cleaned = restoreTrainerProfile({
      selectedTitleId: 'hacked',
      cardThemeId: 'neon',
      badgePolish: { 'meadow-badge': 99, bogus: 2 },
      totalWins: -5,
      bestWinStreak: 12,
    })
    expect(cleaned).toEqual({
      selectedTitleId: 'acemi-yolcu',
      cardThemeId: 'parchment',
      badgePolish: { 'meadow-badge': 3 },
      totalWins: 0,
      bestWinStreak: 12,
    })
  })
})
