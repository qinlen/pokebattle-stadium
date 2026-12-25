import { WORLD_REGIONS } from '../data/worldMaps'

export const MAX_TRAINER_LEVEL = 50

export type TrainerCardThemeId = 'parchment' | 'emerald' | 'obsidian' | 'astral' | 'champion'

export interface TrainerProfilePrefs {
  selectedTitleId?: string
  cardThemeId?: TrainerCardThemeId
  badgePolish?: Record<string, number>
  totalWins?: number
  bestWinStreak?: number
}

export const EMPTY_TRAINER_PROFILE: TrainerProfilePrefs = {
  cardThemeId: 'parchment',
  badgePolish: {},
  totalWins: 0,
  bestWinStreak: 0,
}

export interface TrainerCareerInput {
  badges: readonly string[]
  defeatedNpcIds: readonly string[]
  completedQuests: number
  pokedexCaughtCount: number
  masteredSpecies: number
  completedRegions: number
  masteryCount: number
  towerBestFloor: number
  eggsHatched: number
  fishingBestChain: number
  totalWins: number
  shinyCount?: number
}

export interface TrainerPerkDef {
  id: string
  level: number
  label: string
  description: string
}

export const TRAINER_PERKS: readonly TrainerPerkDef[] = [
  { id: 'shop-discount', level: 5, label: 'PokéMart İndirimi', description: 'Market fiyatlarında kalıcı %5 indirim.' },
  { id: 'egg-speed', level: 10, label: 'Hızlı Kuluçka', description: 'Yeni yumurtaların adım gereksinimi %15 azalır.' },
  { id: 'catch-bonus', level: 15, label: 'Usta El', description: 'Vahşi yakalama şansına kalıcı +%3 bonus.' },
  { id: 'camp-charge', level: 20, label: 'Şef Dokunuşu', description: 'Kamp yemekleri +1 ekstra savaş hakkı verir.' },
  { id: 'extra-preset', level: 25, label: 'Stratejist Çantası', description: 'PC’de +1 ekstra Takım Reçetesi slotu (3 → 4).' },
  { id: 'repair-discount', level: 30, label: 'Zırh Ustası', description: 'Kalkan onarım maliyetinde %20 indirim.' },
  { id: 'drop-bonus', level: 40, label: 'Şanslı Kaşif', description: 'Savaş sonrası ganimet şansına +%5 bonus.' },
  { id: 'champion-seal', level: 50, label: 'Altın Şampiyon Mührü', description: 'Özel Altın Şampiyon çerçevesi ve unvanı.' },
] as const

export interface TrainerPerks {
  shopDiscount: number
  eggStepDiscount: number
  catchBonusPct: number
  campExtraCharge: number
  extraPresetSlot: number
  repairDiscount: number
  dropBonusMult: number
  championFrame: boolean
}

export function trainerPerksForLevel(level: number): TrainerPerks {
  const lv = Number.isFinite(level) ? Math.max(1, Math.floor(level)) : 1
  return {
    shopDiscount: lv >= 5 ? 0.05 : 0,
    eggStepDiscount: lv >= 10 ? 0.15 : 0,
    catchBonusPct: lv >= 15 ? 3 : 0,
    campExtraCharge: lv >= 20 ? 1 : 0,
    extraPresetSlot: lv >= 25 ? 1 : 0,
    repairDiscount: lv >= 30 ? 0.2 : 0,
    dropBonusMult: lv >= 40 ? 1.05 : 1,
    championFrame: lv >= 50,
  }
}

export function effectiveShopCost(baseCost: number, trainerLevel: number): number {
  const discount = trainerPerksForLevel(trainerLevel).shopDiscount
  return Math.max(1, Math.round(baseCost * (1 - discount)))
}

export function effectiveRepairCost(baseCost: number, trainerLevel: number): number {
  if (baseCost <= 0) return 0
  const discount = trainerPerksForLevel(trainerLevel).repairDiscount
  return Math.max(1, Math.round(baseCost * (1 - discount)))
}

export function trainerLevelXpNeeded(level: number): number {
  if (!Number.isFinite(level) || level >= MAX_TRAINER_LEVEL) return 0
  const n = Math.max(1, Math.floor(level)) - 1
  return Math.round(90 + 35 * n + 4.5 * n * n)
}

function countDefeatedRegionTrainers(defeatedNpcIds: readonly string[]): number {
  const trainerIds = new Set(
    WORLD_REGIONS.flatMap(r => r.npcs.filter(n => n.role === 'trainer').map(n => n.id)),
  )
  return defeatedNpcIds.filter(id => trainerIds.has(id)).length
}

export function computeTrainerXp(input: TrainerCareerInput): number {
  const trainerWins = countDefeatedRegionTrainers(input.defeatedNpcIds)
  return Math.max(
    0,
    Math.round(
      trainerWins * 65 +
      input.badges.length * 450 +
      input.completedQuests * 55 +
      input.pokedexCaughtCount * 18 +
      input.masteredSpecies * 60 +
      input.completedRegions * 220 +
      input.masteryCount * 90 +
      input.towerBestFloor * 75 +
      input.eggsHatched * 35 +
      input.fishingBestChain * 15 +
      Math.min(2000, Math.max(0, input.totalWins) * 4),
    ),
  )
}

export function trainerLevelProgress(input: TrainerCareerInput) {
  const totalXp = computeTrainerXp(input)
  let level = 1
  let remaining = totalXp
  while (level < MAX_TRAINER_LEVEL) {
    const need = trainerLevelXpNeeded(level)
    if (remaining < need) break
    remaining -= need
    level++
  }
  const isMax = level >= MAX_TRAINER_LEVEL
  const nextLevelXp = isMax ? 0 : trainerLevelXpNeeded(level)
  const currentXp = isMax ? 0 : remaining
  const progressPct = isMax ? 100 : Math.min(99, Math.round((currentXp / Math.max(1, nextLevelXp)) * 100))
  return { level, totalXp, currentXp, nextLevelXp, progressPct, isMax }
}

export interface TrainerTitleDef {
  id: string
  label: string
  requirement: string
  unlocked: (input: TrainerCareerInput, trainerLevel: number) => boolean
}

export const TRAINER_TITLES: readonly TrainerTitleDef[] = [
  { id: 'acemi-yolcu', label: 'Acemi Yolcu', requirement: 'Başlangıçtan açık', unlocked: () => true },
  { id: 'cayir-ustasi', label: 'Salon Fatihi', requirement: '1+ rozet', unlocked: i => i.badges.length >= 1 },
  { id: 'gorev-izcisi', label: 'Görev İzcisi', requirement: '5+ görev', unlocked: i => i.completedQuests >= 5 },
  { id: 'koleksiyoncu', label: 'Koleksiyoncu', requirement: '25+ yakalanan tür', unlocked: i => i.pokedexCaughtCount >= 25 },
  { id: 'shiny-avcisi', label: 'Shiny Avcısı', requirement: '1+ Shiny Pokémon', unlocked: i => (i.shinyCount ?? 0) >= 1 },
  { id: 'balikci-krali', label: 'Balıkçı Ustası', requirement: '5+ balık zinciri', unlocked: i => i.fishingBestChain >= 5 },
  { id: 'kulucka-ustasi', label: 'Kuluçka Ustası', requirement: '3+ yumurta çatlatma', unlocked: i => i.eggsHatched >= 3 },
  { id: 'kule-fatihi', label: 'Kule Fatihi', requirement: 'Apex Kulesi 5+ kat', unlocked: i => i.towerBestFloor >= 5 },
  { id: 'ustalik-bilgesi', label: 'Ustalık Bilgesi', requirement: '3+ ustalık sınavı', unlocked: i => i.masteryCount >= 3 },
  { id: 'apex-sampiyonu', label: 'Apex Şampiyonu', requirement: '6 rozet veya Lv.50', unlocked: (i, lv) => i.badges.length >= 6 || lv >= 50 },
] as const

export interface TrainerCardThemeDef {
  id: TrainerCardThemeId
  label: string
  requirement: string
  accent: string
  unlocked: (input: TrainerCareerInput, trainerLevel: number) => boolean
  png: { bgTop: string; bgBottom: string; border: string; kicker: string; title: string; text: string; muted: string }
}

export const TRAINER_CARD_THEMES: readonly TrainerCardThemeDef[] = [
  {
    id: 'parchment',
    label: 'Klasik Parşömen',
    requirement: 'Başlangıçtan açık',
    accent: '#d4af68',
    unlocked: () => true,
    png: { bgTop: '#fdf6e3', bgBottom: '#ead9b7', border: '#c49a45', kicker: '#9a5b13', title: '#2b2114', text: '#3d2f1d', muted: '#6b5a42' },
  },
  {
    id: 'emerald',
    label: 'Zümrüt Çayır',
    requirement: '1+ rozet',
    accent: '#10b981',
    unlocked: i => i.badges.length >= 1,
    png: { bgTop: '#064e3b', bgBottom: '#022c22', border: '#34d399', kicker: '#6ee7b7', title: '#ecfdf5', text: '#d1fae5', muted: '#6ee7b7aa' },
  },
  {
    id: 'obsidian',
    label: 'Obsidyen Maden',
    requirement: '3+ rozet',
    accent: '#f59e0b',
    unlocked: i => i.badges.length >= 3,
    png: { bgTop: '#292524', bgBottom: '#0c0a09', border: '#d97706', kicker: '#fbbf24', title: '#fafaf9', text: '#e7e5e4', muted: '#a8a29e' },
  },
  {
    id: 'astral',
    label: 'Astral Yıldız',
    requirement: '5+ rozet veya Lv.25',
    accent: '#a855f7',
    unlocked: (i, lv) => i.badges.length >= 5 || lv >= 25,
    png: { bgTop: '#2e1065', bgBottom: '#0f172a', border: '#c084fc', kicker: '#e9d5ff', title: '#faf5ff', text: '#ede9fe', muted: '#c4b5fd' },
  },
  {
    id: 'champion',
    label: 'Altın Şampiyon',
    requirement: '6 rozet veya Lv.50',
    accent: '#fbbf24',
    unlocked: (i, lv) => i.badges.length >= 6 || lv >= 50,
    png: { bgTop: '#1e1b4b', bgBottom: '#090d1f', border: '#fbbf24', kicker: '#fde68a', title: '#fffbeb', text: '#fef3c7', muted: '#cbd5e1' },
  },
] as const

const VALID_THEME_IDS = new Set<TrainerCardThemeId>(TRAINER_CARD_THEMES.map(t => t.id))
const VALID_TITLE_IDS = new Set<string>(TRAINER_TITLES.map(t => t.id))
const VALID_BADGE_IDS = new Set<string>(WORLD_REGIONS.map(r => r.badgeId))

export function unlockedTitlesFor(input: TrainerCareerInput, trainerLevel: number) {
  return TRAINER_TITLES.filter(t => t.unlocked(input, trainerLevel))
}

export function unlockedCardThemesFor(input: TrainerCareerInput, trainerLevel: number) {
  return TRAINER_CARD_THEMES.filter(t => t.unlocked(input, trainerLevel))
}

export function restoreTrainerProfile(raw: unknown): TrainerProfilePrefs {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { cardThemeId: 'parchment', badgePolish: {}, totalWins: 0, bestWinStreak: 0 }
  }
  const src = raw as Partial<TrainerProfilePrefs>
  const badgePolish: Record<string, number> = {}
  if (src.badgePolish && typeof src.badgePolish === 'object' && !Array.isArray(src.badgePolish)) {
    for (const [badgeId, level] of Object.entries(src.badgePolish)) {
      if (!VALID_BADGE_IDS.has(badgeId)) continue
      if (typeof level === 'number' && Number.isFinite(level) && level > 0) {
        badgePolish[badgeId] = Math.min(3, Math.floor(level))
      }
    }
  }
  const cardThemeId: TrainerCardThemeId =
    typeof src.cardThemeId === 'string' && VALID_THEME_IDS.has(src.cardThemeId as TrainerCardThemeId)
      ? (src.cardThemeId as TrainerCardThemeId)
      : 'parchment'
  const selectedTitleId =
    typeof src.selectedTitleId === 'string' && VALID_TITLE_IDS.has(src.selectedTitleId)
      ? src.selectedTitleId
      : 'acemi-yolcu'
  return {
    selectedTitleId,
    cardThemeId,
    badgePolish,
    totalWins: Number.isSafeInteger(src.totalWins) && src.totalWins! > 0 ? Math.min(999_999, src.totalWins!) : 0,
    bestWinStreak: Number.isSafeInteger(src.bestWinStreak) && src.bestWinStreak! > 0 ? Math.min(999, src.bestWinStreak!) : 0,
  }
}
