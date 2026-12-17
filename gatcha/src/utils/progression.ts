import { statsAtLevel, evolvePokemonInstance, findPokedexTemplate, getMoveById, learnLevelMoves, xpNeededForLevel } from '../data/fullPokedexDb'
import { ivQuality, PERFECT_IVS, rewardShinyIvs, SHINY_MIN_IV, SHINY_PERFECT_COUNT } from './pokemonStats'
import { rankedMove } from './moveRules'
import { baseXp } from '../data/rpgData.json'
import type { PokemonInstance } from '../types/battle'
import type { MapNpc, RpgEncounterContext } from '../types/rpg'

export const CRYSTAL_EARLY_LEVELS = 5

// Yedekte bekleyen üyeler sahaya girenlerin bu oranı kadar XP alır.
// Üç rozetten sonra takım tam pay alır; tek Pokémon'a bağlı oynamayı önler.
export const BENCH_SHARE = 0.75
export const BENCH_SHARE_BADGES = 3

export function benchShareFor(badgeCount: number) {
  return badgeCount >= BENCH_SHARE_BADGES ? 1 : BENCH_SHARE
}

export function restoreProgression(mon: PokemonInstance): PokemonInstance {
  const template = findPokedexTemplate(mon.speciesId)
  const base = mon.baseStats ?? template?.baseStats
  // Eski Shiny kayıtlarını bir kez yükselt. Evrimden sonra IV'leri yeniden dağıtma.
  if (mon.shiny && mon.ivs && base && (ivQuality(mon.ivs).perfect < SHINY_PERFECT_COUNT ||
    Object.values(mon.ivs).some(value => value < SHINY_MIN_IV))) {
    const ivs = rewardShinyIvs(mon.ivs, base)
    const { maxHp, stats } = statsAtLevel(base, mon.level, ivs)
    const currentHp = mon.fainted || mon.currentHp === 0 ? 0 : Math.min(maxHp, mon.currentHp + maxHp - mon.maxHp)
    mon = { ...mon, ivs, stats, maxHp, currentHp }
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
      return base ? rankedMove(base, mon.skillRanks?.[move.id], Math.max(0, move.maxPp - move.pp)) : move
    }),
    evoLevel: unlocked ? mon.evoLevel : template?.evoLevel,
  })
}

export function trainerGold(reward: number, rematch: boolean) {
  return rematch ? Math.round(reward * 0.15) : reward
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
  return gap >= 0 ? 1 + Math.min(0.55, gap * 0.085) : Math.max(0.35, 0.83 ** Math.max(0, -gap - 2))
}

export function wildGold(foe: PokemonInstance, teamLevel: number) {
  const bonus = { Common: 1, Uncommon: 1.15, Rare: 1.4, Epic: 1.75, Legendary: 2.2 }
  const scale = bonus[foe.encounterTier ?? 'Common'] * Math.min(1, difficulty(foe.level, teamLevel))
  return Math.round((8 + 1.4 * foe.level) * scale)
}

export function levelAfterBattle(mon: PokemonInstance, foes: PokemonInstance[], context: RpgEncounterContext,
  participated: boolean, caught: boolean, benchShare = 0.5) {
  const base = context.kind === 'boss' ? 1.65 : context.kind === 'npc' ? 1.3 : 1
  const multiplier = base * (caught ? 0.5 : context.rematch ? 0.55 : 1)
  const total = foes.reduce((sum, foe) => {
    const value = Math.min(1.65, Math.max(0.72, Math.sqrt(baseXp[foe.dexNumber] / 100)))
    return sum + (22 + 4.5 * foe.level) * value * difficulty(foe.level, mon.level)
  }, 0)
  let gained = mon.fainted || mon.level >= 100 ? 0 : Math.round(total * multiplier * (participated ? 1 : benchShare))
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
    shield: mon.maxShield, brokenTurns: 0, awakened: false,
  }
  if (level > mon.level && mon.baseStats) {
    const { maxHp, stats } = statsAtLevel(mon.baseStats, level, mon.ivs)
    updated.maxHp = maxHp
    updated.currentHp = Math.min(updated.maxHp, mon.currentHp + updated.maxHp - mon.maxHp)
    updated.stats = stats
  }
  const evolves = gained > 0 && mon.evoLevel && level >= mon.evoLevel
  const through = evolves ? Math.max(mon.level, mon.evoLevel!) : level
  const trained = level > mon.level ? learnLevelMoves(updated, through) : updated
  const evolved = evolves ? evolvePokemonInstance(trained) : null
  const pokemon = evolved ?? trained
  const learned = (pokemon.learnsetPool ?? []).filter(id => !mon.learnsetPool?.includes(id))
  return { gained, pokemon, learned, evolution: evolved ? { from: trained, to: evolved } : null }
}
