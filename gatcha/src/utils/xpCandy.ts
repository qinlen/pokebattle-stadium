import { learnLevelMoves, statsAtLevel, xpNeededForLevel } from '../data/fullPokedexDb'
import type { PokemonInstance } from '../types/battle'

export type XpCandyKey = 'xpCandyS' | 'xpCandyM' | 'xpCandyL'

export const XP_CANDY_KEYS: readonly XpCandyKey[] = ['xpCandyS', 'xpCandyM', 'xpCandyL']

// Küçük ve orta şeker sabit XP verir; seviye şekeri tam bir seviye atlatır.
export const XP_CANDY_XP: Record<XpCandyKey, number> = { xpCandyS: 200, xpCandyM: 900, xpCandyL: 0 }

export interface XpCandyResult {
  pokemon: PokemonInstance
  gainedXp: number
  levelsGained: number
  learned: string[]
  cappedByBadge?: boolean
}

export function canUseXpCandy(mon: PokemonInstance, key: XpCandyKey, softCap = 100) {
  const cap = Math.max(1, Math.min(100, Math.floor(softCap)))
  return mon.level < cap && (key === 'xpCandyL' || XP_CANDY_XP[key] > 0)
}

export function applyXpCandy(mon: PokemonInstance, key: XpCandyKey, softCap = 100): XpCandyResult | null {
  const cap = Math.max(1, Math.min(100, Math.floor(softCap)))
  if (!canUseXpCandy(mon, key, cap)) return null
  let level = mon.level
  let xp = mon.xp ?? 0
  let gainedXp: number
  let cappedByBadge = false
  if (key === 'xpCandyL') {
    gainedXp = xpNeededForLevel(level)
    level = Math.min(cap, level + 1)
    xp = 0
    if (level === cap && cap < 100) cappedByBadge = true
  } else {
    gainedXp = XP_CANDY_XP[key]
    xp += gainedXp
    while (level < cap && xp >= xpNeededForLevel(level)) {
      xp -= xpNeededForLevel(level)
      level++
    }
    if (level >= cap) {
      if (cap < 100 && (xp > 0 || level === cap)) cappedByBadge = true
      xp = 0
    }
  }
  const updated: PokemonInstance = {
    ...mon,
    level,
    xp,
    nextLevelXp: xpNeededForLevel(level),
  }
  if (level > mon.level && mon.baseStats) {
    const { maxHp, stats } = statsAtLevel(mon.baseStats, level, mon.ivs)
    updated.maxHp = maxHp
    updated.currentHp = mon.fainted ? 0 : Math.min(maxHp, mon.currentHp + maxHp - mon.maxHp)
    updated.stats = stats
  }
  const trained = learnLevelMoves(updated, level)
  const learned = (trained.learnsetPool ?? []).filter(id => !mon.learnsetPool?.includes(id))
  return { pokemon: trained, gainedXp, levelsGained: level - mon.level, learned, cappedByBadge }
}

export interface XpCandyBatchResult extends XpCandyResult {
  used: number
}

export function applyXpCandyBatch(
  mon: PokemonInstance,
  key: XpCandyKey,
  count: number,
  softCap = 100,
): XpCandyBatchResult | null {
  const cap = Math.max(1, Math.min(100, Math.floor(softCap)))
  const maxCount = Math.max(0, Math.floor(count))
  if (maxCount < 1 || !canUseXpCandy(mon, key, cap)) return null
  let current = mon
  let totalXp = 0
  let totalLevels = 0
  const allLearned: string[] = []
  let used = 0
  let cappedByBadge = false
  for (let i = 0; i < maxCount; i++) {
    const step = applyXpCandy(current, key, cap)
    if (!step) break
    current = step.pokemon
    totalXp += step.gainedXp
    totalLevels += step.levelsGained
    if (step.cappedByBadge) cappedByBadge = true
    for (const id of step.learned) {
      if (!allLearned.includes(id)) allLearned.push(id)
    }
    used++
    if (current.level >= cap) break
  }
  if (!used) return null
  return {
    pokemon: current,
    gainedXp: totalXp,
    levelsGained: totalLevels,
    learned: allLearned,
    used,
    cappedByBadge,
  }
}
