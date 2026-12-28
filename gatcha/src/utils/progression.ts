import { statsAtLevel, evolvePokemonInstance, findPokedexTemplate, getMoveById, learnLevelMoves, xpNeededForLevel } from '../data/fullPokedexDb'
import { ivQuality, PERFECT_IVS, rewardShinyIvs, SHINY_MIN_IV, SHINY_PERFECT_COUNT } from './pokemonStats'
import { rankedMove } from './moveRules'
import { baseXp } from '../data/rpgData.json'
import type { PokemonInstance } from '../types/battle'
import type { MapNpc, RpgEncounterContext } from '../types/rpg'

export const CRYSTAL_EARLY_LEVELS = 5

// Yedekte bekleyen üyeler sahaya girenlerin bu oranı kadar XP alır.
// Üç rozetten sonra pay artar ama takım rotasyonu önemini korur.
export const BENCH_SHARE = 0.45
export const BENCH_SHARE_HIGH = 0.65
export const BENCH_SHARE_BADGES = 3

export function benchShareFor(badgeCount: number) {
  return badgeCount >= BENCH_SHARE_BADGES ? BENCH_SHARE_HIGH : BENCH_SHARE
}

// Rozet sayısına göre yumuşak seviye eşiği (Soft Level Cap).
// Sınıra ulaşan Pokémon'un XP kazancı %15'e düşer; eski kayıttaki üst seviyeler düşürülmez.
export const BADGE_LEVEL_CAPS = [14, 22, 32, 44, 56, 74, 100] as const
export const SOFT_CAP_XP_MULTIPLIER = 0.15

export function softLevelCapForBadges(badgeCount: number): number {
  const idx = Math.max(0, Math.min(BADGE_LEVEL_CAPS.length - 1, Math.floor(badgeCount)))
  return BADGE_LEVEL_CAPS[idx]
}

export interface BattleXpOptions {
  softCap?: number
  firstSpeciesCatch?: boolean
  cleanVictory?: boolean
  winStreak?: number
}

export function winStreakBonus(streak: number): { xpMult: number; goldMult: number; tier: 0 | 1 | 2 | 3 } {
  const s = Number.isFinite(streak) ? Math.max(0, Math.floor(streak)) : 0
  if (s >= 8) return { xpMult: 1.15, goldMult: 1.1, tier: 3 }
  if (s >= 5) return { xpMult: 1.1, goldMult: 1, tier: 2 }
  if (s >= 3) return { xpMult: 1.05, goldMult: 1, tier: 1 }
  return { xpMult: 1, goldMult: 1, tier: 0 }
}

export function firstCatchGoldBonus(regionOrder: number): number {
  return 40 + Math.max(1, Math.round(regionOrder)) * 20
}

export function restoreProgression(mon: PokemonInstance): PokemonInstance {
  const currentHp = mon.fainted ? 0 : Math.min(mon.maxHp, Math.max(0, mon.currentHp))
  mon = { ...mon, currentHp, fainted: currentHp === 0 }
  const maxShield = Number.isInteger(mon.maxShield) && mon.maxShield >= 1 && mon.maxShield <= 4 ? mon.maxShield : 3
  const valid = Number.isInteger(mon.shield) && mon.shield >= 0 && mon.shield <= maxShield
  const brokenTurns = valid && mon.shield < maxShield && [1, 2].includes(mon.brokenTurns) ? mon.brokenTurns : 0
  mon = { ...mon, maxShield, brokenTurns, shield: valid && (mon.shield > 0 || brokenTurns > 0) ? mon.shield : maxShield }
  if (!Number.isSafeInteger(mon.shieldBreaks) || (mon.shieldBreaks ?? 0) < 0) delete mon.shieldBreaks
  const template = findPokedexTemplate(mon.speciesId)
  const base = mon.baseStats ?? template?.baseStats
  // Eski Shiny kayıtlarını bir kez yükselt. Evrimden sonra IV'leri yeniden dağıtma.
  if (mon.shiny && mon.ivs && base && (ivQuality(mon.ivs).perfect < SHINY_PERFECT_COUNT ||
    Object.values(mon.ivs).some(value => value < SHINY_MIN_IV))) {
    const ivs = rewardShinyIvs(mon.ivs, base)
    const { maxHp, stats } = statsAtLevel(base, mon.level, ivs)
    const currentHp = mon.fainted || mon.currentHp === 0 ? 0 : Math.min(maxHp, mon.currentHp + maxHp - mon.maxHp)
    mon = { ...mon, ivs, stats, maxHp, currentHp, fainted: currentHp === 0 }
  }
  const nextLevelXp = xpNeededForLevel(mon.level)
  const progress = (mon.xp ?? 0) / (mon.nextLevelXp || nextLevelXp || 1)
  // Preserve an already unlocked evolution or crystal window on older saves.
  const unlocked = mon.evoLevel && mon.level + CRYSTAL_EARLY_LEVELS >= mon.evoLevel
  return learnLevelMoves({
    ...mon,
    ivs: mon.ivs ?? { ...PERFECT_IVS },
    xp: nextLevelXp ? Math.min(nextLevelXp - 1, Math.round(progress * nextLevelXp)) : 0,
    nextLevelXp,
    moves: mon.moves.map(move => {
      const base = getMoveById(move.id)
      if (!base) return move
      const spent = Number.isInteger(move.maxPp) && Number.isInteger(move.pp) ? Math.max(0, move.maxPp - move.pp) : 0
      return rankedMove(base, mon.skillRanks?.[move.id], spent)
    }),
    evoLevel: unlocked ? mon.evoLevel : template?.evoLevel,
  })
}

export const REMATCH_XP = 0.35
export const REMATCH_GOLD = 0.1

export function trainerGold(reward: number, rematch: boolean) {
  return rematch ? Math.round(reward * REMATCH_GOLD) : reward
}

export function trainerRewards(npc: Pick<MapNpc, 'rewardGold' | 'rewardBadge' | 'role'>, rematch: boolean) {
  const rewardBadge = rematch ? undefined : npc.rewardBadge
  const firstBossWin = !rematch && npc.role === 'boss' && Boolean(rewardBadge)
  return {
    rewardGold: trainerGold(npc.rewardGold, rematch),
    rewardBadge,
    rewardShards: rewardBadge ? 1 : 0,
    rewardCrystals: rewardBadge ? 1 : 0,
    rewardMasterball: firstBossWin ? 1 : 0,
  }
}

export function difficulty(foe: number, own: number) {
  const gap = foe - own
  return gap >= 0 ? 1 + Math.min(0.5, gap * 0.08) : Math.max(0.08, 0.78 ** Math.max(0, -gap - 2))
}

export function wildGold(foe: PokemonInstance, teamLevel: number) {
  const bonus = { Common: 1, Uncommon: 1.15, Rare: 1.4, Epic: 1.75, Legendary: 2.2 }
  const scale = bonus[foe.encounterTier ?? 'Common'] * Math.min(1, difficulty(foe.level, teamLevel))
  return Math.round((8 + 1.4 * foe.level) * scale)
}

export function finalizeXpGain(mon: PokemonInstance, rawGained: number, softCap?: number) {
  let gained = mon.level >= 100 ? 0 : Math.max(0, Math.round(rawGained))
  let softCapApplied = false
  if (gained > 0 && typeof softCap === 'number' && softCap < 100) {
    if (mon.level >= softCap) {
      gained = Math.max(1, Math.round(gained * SOFT_CAP_XP_MULTIPLIER))
      softCapApplied = true
    } else {
      let tempLevel = mon.level
      let tempXp = (mon.xp ?? 0) + gained
      let neededBeforeCap = 0
      while (tempLevel < softCap && tempXp >= xpNeededForLevel(tempLevel)) {
        const need = xpNeededForLevel(tempLevel)
        tempXp -= need
        neededBeforeCap += need
        tempLevel++
      }
      if (tempLevel >= softCap && tempXp > 0) {
        const preCap = Math.max(0, neededBeforeCap - (mon.xp ?? 0))
        const overCap = Math.max(0, gained - preCap)
        gained = preCap + Math.round(overCap * SOFT_CAP_XP_MULTIPLIER)
        softCapApplied = true
      }
    }
  }

  let level = mon.level
  let xp = (mon.xp ?? 0) + gained
  while (level < 100 && xp >= xpNeededForLevel(level)) {
    xp -= xpNeededForLevel(level)
    level++
  }
  if (level === 100) {
    gained = Math.max(0, gained - xp)
    xp = 0
  }

  const updated = {
    ...mon, level, xp, nextLevelXp: xpNeededForLevel(level),
    stages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    awakened: false,
  }
  if (level > mon.level && mon.baseStats) {
    const { maxHp, stats } = statsAtLevel(mon.baseStats, level, mon.ivs)
    updated.maxHp = maxHp
    updated.currentHp = mon.fainted ? 0 : Math.min(updated.maxHp, mon.currentHp + updated.maxHp - mon.maxHp)
    updated.stats = stats
  }
  const eligible = gained > 0 && !!mon.evoLevel && level >= mon.evoLevel
  const options = eligible ? (mon.evos ?? []).filter(id => findPokedexTemplate(id)) : []
  const needsChoice = options.length > 1 && mon.level < mon.evoLevel!
  const through = options.length === 1 ? Math.max(mon.level, mon.evoLevel!) : level
  const trained = level > mon.level ? learnLevelMoves(updated, through) : updated
  const evolved = options.length === 1 ? evolvePokemonInstance(trained, options[0]) : null
  const pokemon = evolved ?? trained
  const learned = (pokemon.learnsetPool ?? []).filter(id => !mon.learnsetPool?.includes(id))
  return { gained, pokemon, learned, needsChoice, evolution: evolved ? { from: trained, to: evolved } : null, softCapApplied }
}

export function applyBonusXp(mon: PokemonInstance, amount: number, softCap?: number) {
  if (mon.fainted || mon.level >= 100 || amount <= 0) {
    return { gained: 0, pokemon: mon, learned: [] as string[], needsChoice: false, evolution: null, softCapApplied: false }
  }
  return finalizeXpGain(mon, amount, softCap)
}

export function levelAfterBattle(...args: Parameters<typeof rawBattleXp>) {
  return finalizeXpGain(args[0], rawBattleXp(...args), args[6]?.softCap)
}

export function rawBattleXp(
  mon: PokemonInstance,
  foes: PokemonInstance[],
  context: RpgEncounterContext,
  participated: boolean,
  caught: boolean,
  benchShare = 0.5,
  options?: BattleXpOptions,
) {
  const base = context.kind === 'boss' ? 1.6 : context.kind === 'npc' ? 1.25 : 1
  const outcomeMult = caught ? (options?.firstSpeciesCatch ? 1 : 0.5) : context.rematch ? REMATCH_XP : 1
  const maxFoeLevel = foes.length ? Math.max(...foes.map(f => f.level)) : mon.level
  const cleanMult = options?.cleanVictory && !context.rematch && maxFoeLevel >= mon.level - 2 ? 1.15 : 1
  const streakMult = !context.rematch && maxFoeLevel >= mon.level - 3 ? winStreakBonus(options?.winStreak ?? 0).xpMult : 1
  const multiplier = base * outcomeMult * cleanMult * streakMult
  const total = foes.reduce((sum, foe) => {
    const value = Math.min(1.65, Math.max(0.72, Math.sqrt(baseXp[foe.dexNumber] / 100)))
    return sum + (22 + 4.5 * foe.level) * value * difficulty(foe.level, mon.level)
  }, 0)
  const rawGained = mon.fainted || mon.level >= 100 ? 0 : total * multiplier * (participated ? 1 : benchShare)
  return rawGained
}

export function individualRepairCost(mon: PokemonInstance) {
  return 40 * Math.max(0, mon.maxShield - mon.shield)
}

export function shieldRepairCost(party: PokemonInstance[]) {
  const total = party.reduce((sum, m) => sum + individualRepairCost(m), 0)
  return total ? Math.max(120, total) : 0
}

export function restoreShield(mon: PokemonInstance): PokemonInstance {
  return { ...mon, shield: mon.maxShield, brokenTurns: 0 }
}

export function healAtCamp(mon: PokemonInstance): PokemonInstance {
  return {
    ...mon, currentHp: mon.maxHp, fainted: false, status: 'none', itemConsumed: false, spentPp: {},
    moves: mon.moves.map(move => ({ ...move, pp: move.maxPp })),
  }
}

// Yenilgiden sonra HP/PP kampta dolar ama kırık kalkanlar bedavaya tamir edilmez (en fazla 1 temel kalkan kalır).
export function recoverAfterDefeat(mon: PokemonInstance): PokemonInstance {
  const healed = healAtCamp(mon)
  const preservedShield = Math.max(Math.min(mon.shield, mon.maxShield), Math.min(1, mon.maxShield))
  return { ...healed, shield: preservedShield, brokenTurns: 0 }
}

export const DEFEAT_PENALTY_CAPS = [250, 450, 750, 1100, 1500, 2000] as const

export function defeatPenalty(gold: number, regionOrder = 1) {
  if (gold <= 0) return 0
  const idx = Math.max(0, Math.min(DEFEAT_PENALTY_CAPS.length - 1, Math.round(regionOrder) - 1))
  const cap = DEFEAT_PENALTY_CAPS[idx]
  return Math.min(gold, Math.min(cap, Math.max(30, Math.floor(gold * 0.08))))
}
