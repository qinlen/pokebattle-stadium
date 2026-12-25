import type { BaseStats } from '../types/battle'
import { SHINY_ODDS } from '../data/encounters'

export interface FishingChainTier {
  level: 0 | 1 | 2 | 3
  label: string
  shinyMultiplier: number
  minHighIvStats: number
  minHighIvValue: number
  rarePoolChance: number
  biteWindowMs: number
  badgeTone: 'slate' | 'sky' | 'amber' | 'violet'
}

export const FISHING_TIERS: readonly FishingChainTier[] = [
  {
    level: 0,
    label: 'Sakin Akıntı',
    shinyMultiplier: 1,
    minHighIvStats: 0,
    minHighIvValue: 0,
    rarePoolChance: 0.15,
    biteWindowMs: 1350,
    badgeTone: 'slate',
  },
  {
    level: 1,
    label: 'Gümüş Akıntı',
    shinyMultiplier: 2,
    minHighIvStats: 2,
    minHighIvValue: 24,
    rarePoolChance: 0.3,
    biteWindowMs: 1200,
    badgeTone: 'sky',
  },
  {
    level: 2,
    label: 'Altın Akıntı',
    shinyMultiplier: 4,
    minHighIvStats: 3,
    minHighIvValue: 27,
    rarePoolChance: 0.48,
    biteWindowMs: 1060,
    badgeTone: 'amber',
  },
  {
    level: 3,
    label: 'Efsanevi Gölge',
    shinyMultiplier: 8,
    minHighIvStats: 3,
    minHighIvValue: 31,
    rarePoolChance: 0.68,
    biteWindowMs: 940,
    badgeTone: 'violet',
  },
] as const

export const FISHING_RARE_POOLS: Record<string, string[]> = {
  'verdant-meadow': ['marill', 'poliwag', 'dratini'],
  'azure-coast': ['dratini', 'starmie', 'lapras'],
  'obsidian-mines': ['lapras', 'poliwhirl', 'milotic'],
  'crimson-caldera': ['gyarados', 'starmie', 'kingdra'],
  'aether-ruins': ['milotic', 'dratini', 'lapras'],
  'apex-sanctum': ['milotic', 'kingdra', 'lapras'],
}

export function fishingTierForChain(chain: number): FishingChainTier {
  const safe = Number.isFinite(chain) ? Math.max(0, Math.floor(chain)) : 0
  if (safe >= 6) return FISHING_TIERS[3]
  if (safe >= 4) return FISHING_TIERS[2]
  if (safe >= 2) return FISHING_TIERS[1]
  return FISHING_TIERS[0]
}

export type ReelGrade = 'perfect' | 'good'

export interface ReelZone {
  goodStart: number
  goodWidth: number
  perfectStart: number
  perfectWidth: number
}

/**
 * Seri (chain) arttıkça İyi ve Mükemmel hedef alanları daralır
 * ve her atışta çubuk üzerinde farklı bir konuma yerleşir.
 */
export function generateReelZone(chain: number, rand = Math.random): ReelZone {
  const safe = Number.isFinite(chain) ? Math.max(0, Math.floor(chain)) : 0
  const goodWidth = Number(Math.max(0.24, 0.52 - safe * 0.042).toFixed(3))
  const perfectWidth = Number(Math.max(0.085, 0.22 - safe * 0.022).toFixed(3))

  // Çubuğun en başına veya en sonuna yapışmasın (%10..%90 arası)
  const minStart = 0.1
  const maxStart = Math.max(minStart, 0.9 - goodWidth)
  const goodStart = Number((minStart + rand() * (maxStart - minStart)).toFixed(3))

  const innerSlack = Math.max(0, goodWidth - perfectWidth)
  const perfectStart = Number((goodStart + rand() * innerSlack).toFixed(3))

  return { goodStart, goodWidth, perfectStart, perfectWidth }
}

export function evaluateReelPosition(progress: number, zone: ReelZone): ReelGrade | 'miss' {
  if (!Number.isFinite(progress) || progress < 0 || progress > 1) return 'miss'
  if (progress >= zone.perfectStart && progress <= zone.perfectStart + zone.perfectWidth) {
    return 'perfect'
  }
  if (progress >= zone.goodStart && progress <= zone.goodStart + zone.goodWidth) {
    return 'good'
  }
  return 'miss'
}

export interface WaitSchedule {
  waitMs: number
  nibblesMs: number[]
  wavePeriodMs: number
  secondaryPeriodMs: number
  waveAmplitude: number
}

/**
 * Her atışta farklı bekleme süresi (0.9 sn – 4.7 sn), 0–3 düzensiz sahte dokunuş
 * ve doğal salınım ritmi üretir.
 */
export function rollWaitSchedule(rand = Math.random): WaitSchedule {
  // Bazı atışlar hızlı (~1 sn), bazıları uzun ve gerilimli (~4.5 sn)
  const waitMs = Math.round(900 + Math.pow(rand(), 1.15) * 3800)
  const nibbleCount = waitMs < 1500 ? 0 : Math.min(3, Math.floor(rand() * 4))
  const nibblesMs: number[] = []
  let cursor = 520 + Math.round(rand() * 420)
  for (let i = 0; i < nibbleCount; i++) {
    if (cursor >= waitMs - 480) break
    nibblesMs.push(cursor)
    cursor += 550 + Math.round(rand() * 750)
  }
  return {
    waitMs,
    nibblesMs,
    wavePeriodMs: Math.round(250 + rand() * 210),
    secondaryPeriodMs: Math.round(620 + rand() * 440),
    waveAmplitude: Number((3.6 + rand() * 2.8).toFixed(2)),
  }
}

export function pickFishedSpecies(
  regionId: string,
  basePool: readonly string[],
  chain: number,
  grade: ReelGrade,
  rand = Math.random,
): string {
  const tier = fishingTierForChain(chain)
  const rarePool = FISHING_RARE_POOLS[regionId]
  const bonusChance = grade === 'perfect' ? 0.12 : 0
  const useRare = !!rarePool?.length && rand() < Math.min(0.85, tier.rarePoolChance + bonusChance)
  const pool = useRare ? rarePool : basePool
  return pool[Math.floor(rand() * pool.length)] ?? basePool[0]
}

const STAT_KEYS: (keyof BaseStats)[] = ['hp', 'atk', 'def', 'spa', 'spd', 'spe']

export function applyFishingChainIvs(
  baseIvs: BaseStats,
  chain: number,
  grade: ReelGrade,
  rand = Math.random,
): BaseStats {
  const tier = fishingTierForChain(chain)
  const count = tier.minHighIvStats + (grade === 'perfect' && tier.level > 0 ? 1 : 0)
  if (count <= 0) return { ...baseIvs }

  const floor = Math.min(31, tier.minHighIvValue + (grade === 'perfect' ? 2 : 0))
  const next = { ...baseIvs }
  const pool = [...STAT_KEYS]
  for (let i = 0; i < Math.min(count, STAT_KEYS.length); i++) {
    const idx = Math.floor(rand() * pool.length)
    const key = pool.splice(idx, 1)[0]
    if (next[key] < floor) next[key] = floor
  }
  return next
}

export function fishingShinyChance(
  chain: number,
  grade: ReelGrade = 'good',
  campShinyMultiplier = 1,
): number {
  const tier = fishingTierForChain(chain)
  const gradeBoost = grade === 'perfect' ? 1.5 : 1
  // Oyunun gerçek vahşi taban oranı (1 / 4096) üzerinden hesaplanır; en fazla 1/64 ile sınırlıdır.
  return Math.min(1 / 64, (tier.shinyMultiplier * gradeBoost * Math.max(1, campShinyMultiplier)) / SHINY_ODDS)
}

export function rollFishingShiny(
  baseShiny: boolean,
  chain: number,
  grade: ReelGrade,
  campShinyMultiplier = 1,
  rand = Math.random,
): boolean {
  if (baseShiny) return true
  return rand() < fishingShinyChance(chain, grade, campShinyMultiplier)
}
