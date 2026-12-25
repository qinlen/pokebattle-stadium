import battleAbilities from './battleAbilities.json'
import abilitiesDictJson from './abilitiesDict.json'
import fullMovesJson from './fullMoves.json'
import fullPokedexJson from './fullPokedex.json'
import { evolveAt } from './rpgData.json'
import { ITEMS } from './pokemonData'
import { balanceMove, rankedMove } from '../utils/moveRules'
import { PERFECT_IVS } from '../utils/pokemonStats'
import {
  AbilityDefinition,
  BallType,
  BaseStats,
  MoveDefinition,
  PokemonInstance,
  PokemonTemplate,
  PokemonType,
} from '../types/battle'

interface RawPokedexEntry {
  speciesId: string
  weightkg: number
  heightm: number
  name: string
  dexNumber: number
  gen: number
  types: string[]
  level: number
  maxHp: number
  stats: Omit<BaseStats, 'hp'>
  baseStats: BaseStats
  bst: number
  isNfe: boolean
  rarity: 'Standard' | 'Rare' | 'Legendary'
  itemId: string
  abilityName: string
  moveIds: string[]
  learnset: Record<string, number>
  evos?: string[]
  prevo?: string
  evoLevel?: number
}

const MOVES_DICT = Object.fromEntries(
  Object.entries(fullMovesJson as Record<string, Omit<MoveDefinition, 'description'>>).map(([id, move]) => [
    id,
    balanceMove({ ...move, description: '' }),
  ]),
)
const ABILITIES_DICT = abilitiesDictJson as Record<string, string>
const RAW_POKEDEX = fullPokedexJson as RawPokedexEntry[]

const alternatives: Record<string, string[]> = battleAbilities

export function supportedAbility(name: string) {
  return Object.prototype.hasOwnProperty.call(ABILITIES_DICT, name)
}

function canEquip(tpl: PokemonTemplate, name: string) {
  return supportedAbility(name) && (tpl.ability.name === name || alternatives[tpl.speciesId]?.includes(name))
}

export function abilityPrice(mon: PokemonInstance, name: string, cost: number) {
  const tpl = findPokedexTemplate(mon.speciesId)
  if (!tpl || mon.ability.name === name || !canEquip(tpl, name)) return null
  return name === tpl.ability.name && !supportedAbility(mon.ability.name) ? 0 : cost
}

export function evolvedAbility(mon: PokemonInstance, target: PokemonTemplate) {
  return canEquip(target, mon.ability.name) ? getAbilityDefinition(mon.ability.name) : target.ability
}

export function getAbilityDefinition(name: string): AbilityDefinition {
  const id = name.toLowerCase().replace(/[^a-z0-9]/g, '')
  return {
    id,
    name,
    description: ABILITIES_DICT[name] || 'Bu pasif yeteneğin mevcut savaş sisteminde bir etkisi yok.',
  }
}

export function getAllDatabaseMoves(): MoveDefinition[] {
  return Object.values(MOVES_DICT).filter(m => m.id !== 'struggle').sort((a, b) => a.name.localeCompare(b.name))
}

export const struggle = rankedMove(MOVES_DICT.struggle)

export function getMoveById(id: string): MoveDefinition | undefined {
  return MOVES_DICT[id]
}

export function calcStatAtLevel(base: number, level: number, isHp: boolean, iv = 31): number {
  const ev = 84
  const core = Math.floor(((2 * base + iv + Math.floor(ev / 4)) * level) / 100)
  return isHp ? core + level + 10 : core + 5
}

export function statsAtLevel(base: BaseStats, level: number, ivs = PERFECT_IVS) {
  const stat = (key: keyof BaseStats) => calcStatAtLevel(base[key], level, key === 'hp', ivs[key])
  return {
    maxHp: stat('hp'),
    stats: { atk: stat('atk'), def: stat('def'), spa: stat('spa'), spd: stat('spd'), spe: stat('spe') },
  }
}

// Seviye başına gereken XP eğrisi tek kaynakta tutulur; tablo testi progression.test.ts içinde.
export const XP_CURVE: readonly number[] = Array.from({ length: 101 }, (_, level) =>
  level >= 100 ? 0 : Math.round(55 + 14 * level + 0.65 * level ** 2 + 0.012 * level ** 3),
)

export function xpNeededForLevel(level: number): number {
  if (!Number.isFinite(level) || level >= 100) return 0
  const index = Math.max(0, Math.min(99, Math.floor(level)))
  return XP_CURVE[index]
}

const entriesById = new Map(RAW_POKEDEX.map(p => [p.speciesId, p]))

export function weightKg(mon: PokemonInstance) {
  return entriesById.get(mon.speciesId)?.weightkg ?? 1
}

export function heightMeters(mon: PokemonInstance) {
  return entriesById.get(mon.speciesId)?.heightm ?? 1
}

function evolutionLevel(entry: RawPokedexEntry): number | undefined {
  if (!entry.evos?.length) return undefined
  const next = entriesById.get(entry.evos[0])
  if (!next) return undefined
  if (evolveAt[next.dexNumber]) return evolveAt[next.dexNumber]
  if (entry.prevo) return Math.max(32, evolveAt[entry.dexNumber] + 8)
  if (next.evos?.length) return 16
  // For two-stage lines without a level trigger, pace the final form by its base stat total.
  return Math.max(16, Math.min(36, 18 + Math.round((next.bst - 400) / 10)))
}

export const FULL_POKEDEX: PokemonTemplate[] = RAW_POKEDEX.map((entry) => {
  const types = (
    entry.types.length >= 2
      ? [entry.types[0] as PokemonType, entry.types[1] as PokemonType]
      : [entry.types[0] as PokemonType]
  ) as [PokemonType] | [PokemonType, PokemonType]

  const moves: MoveDefinition[] = entry.moveIds
    .map((id) => MOVES_DICT[id])
    .filter((m): m is MoveDefinition => Boolean(m))

  while (moves.length < 4) {
    const fallback = MOVES_DICT.tackle || Object.values(MOVES_DICT)[0]
    if (fallback) moves.push(fallback)
    else break
  }

  return {
    speciesId: entry.speciesId,
    name: entry.name,
    dexNumber: entry.dexNumber,
    level: entry.level,
    types,
    maxHp: entry.maxHp,
    stats: entry.stats,
    baseStats: entry.baseStats,
    bst: entry.bst,
    gen: entry.gen,
    evos: entry.evos,
    prevo: entry.prevo,
    evoLevel: evolutionLevel(entry),
    learnset: entry.learnset,
    item: ITEMS[entry.itemId] || ITEMS.leftovers,
    ability: getAbilityDefinition(entry.abilityName),
    moves,
    isNfe: entry.isNfe,
    rarity: entry.rarity,
  }
})

export function findPokedexTemplate(speciesId: string): PokemonTemplate | undefined {
  return FULL_POKEDEX.find((p) => p.speciesId === speciesId)
}

function levelMoveIds(speciesId: string, level: number) {
  return Object.entries(entriesById.get(speciesId)?.learnset ?? {})
    .filter(([, required]) => required <= level)
    .map(([id]) => id)
}

export function learnLevelMoves(mon: PokemonInstance, level = mon.level): PokemonInstance {
  // Old saves stored unearned options in learnsetPool. Ranks track moves actually learned.
  const skillRanks = { ...mon.skillRanks }
  const moves = [...mon.moves]
  for (const move of moves) skillRanks[move.id] ??= 1
  const learned = levelMoveIds(mon.speciesId, level)
  for (const id of learned) {
    skillRanks[id] ??= 1
    if (moves.length < 4 && !moves.some(m => m.id === id)) {
      moves.push(rankedMove(MOVES_DICT[id], skillRanks[id], mon.spentPp?.[id]))
    }
  }
  const learnsetPool = [...new Set([...learned, ...Object.keys(skillRanks).filter(id => MOVES_DICT[id])])]
  return { ...mon, moves, skillRanks, learnsetPool }
}

export function swapLearnedMove(mon: PokemonInstance, slot: number, id: string): PokemonInstance {
  const old = mon.moves[slot]
  if (!old || !mon.learnsetPool?.includes(id) || !MOVES_DICT[id] || mon.moves.some(m => m.id === id)) return mon
  const moves = [...mon.moves]
  const spentPp = { ...mon.spentPp, [old.id]: old.maxPp - old.pp }
  moves[slot] = rankedMove(MOVES_DICT[id], mon.skillRanks?.[id], spentPp[id])
  delete spentPp[id]
  return { ...mon, moves, spentPp }
}

export function createPokemonAtLevel(
  speciesId: string,
  level: number,
  options?: {
    revealed?: boolean
    caughtBall?: BallType
    caughtBiome?: string
    isPlayerOwned?: boolean
    ivs?: BaseStats
  },
): PokemonInstance {
  const tpl = findPokedexTemplate(speciesId) || FULL_POKEDEX[0]
  const bs = tpl.baseStats || {
    hp: 70,
    atk: 70,
    def: 70,
    spa: 70,
    spd: 70,
    spe: 70,
  }
  const ivs = options?.ivs ?? { ...PERFECT_IVS }
  const { maxHp, stats } = statsAtLevel(bs, level, ivs)

  const learnsetPool = levelMoveIds(tpl.speciesId, level)
  const equipped = learnsetPool.slice(-4)
  if (!equipped.some(id => MOVES_DICT[id].power)) {
    const attack = learnsetPool.slice().reverse().find(id => MOVES_DICT[id].power)
    if (attack) equipped[0] = attack
  }
  const moves = equipped.map(id => rankedMove(MOVES_DICT[id]))

  return {
    uid: `${tpl.speciesId}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    speciesId: tpl.speciesId,
    name: tpl.name,
    dexNumber: tpl.dexNumber,
    level,
    types: tpl.types,
    currentHp: maxHp,
    maxHp,
    ivs,
    stats,
    baseStats: bs,
    bst: tpl.bst,
    gen: tpl.gen,
    evos: tpl.evos,
    prevo: tpl.prevo,
    evoLevel: tpl.evoLevel,
    learnsetPool,
    xp: 0,
    nextLevelXp: xpNeededForLevel(level),
    skillRanks: Object.fromEntries(learnsetPool.map(id => [id, 1 as const])),
    caughtBall: options?.caughtBall,
    caughtBiome: options?.caughtBiome,
    stages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    status: 'none',
    item: options?.isPlayerOwned && level < 10 ? ITEMS.berry : tpl.item,
    ability: tpl.ability,
    moves,
    isNfe: tpl.isNfe,
    revealed: options?.revealed ?? true,
    fainted: false,
    itemConsumed: false,
    rarity: tpl.rarity,
    shield: 3,
    maxShield: 3,
    brokenTurns: 0,
    awakened: false,
  }
}

export function evolvePokemonInstance(mon: PokemonInstance, targetSpeciesId?: string): PokemonInstance | null {
  const nextId = targetSpeciesId || mon.evos?.[0]
  if (!nextId) return null
  const tpl = findPokedexTemplate(nextId)
  if (!tpl || !tpl.baseStats) return null

  const { maxHp: newMaxHp, stats: nextStats } = statsAtLevel(tpl.baseStats, mon.level, mon.ivs)
  const hpDiff = Math.max(0, newMaxHp - mon.maxHp)

  return learnLevelMoves({
    ...mon,
    speciesId: tpl.speciesId,
    name: tpl.name,
    dexNumber: tpl.dexNumber,
    types: tpl.types,
    maxHp: newMaxHp,
    currentHp: mon.fainted ? 0 : Math.min(newMaxHp, mon.currentHp + hpDiff),
    stats: nextStats,
    baseStats: tpl.baseStats,
    bst: tpl.bst,
    ability: evolvedAbility(mon, tpl),
    evos: tpl.evos,
    prevo: tpl.prevo,
    evoLevel: tpl.evoLevel,
    isNfe: tpl.isNfe,
    rarity: tpl.rarity,
  })
}


export function rollRandomTeam(count = 4, onlyLegendaries = false): PokemonTemplate[] {
  const pool = onlyLegendaries
    ? FULL_POKEDEX.filter((p) => p.rarity === 'Legendary')
    : FULL_POKEDEX
  const chosen: PokemonTemplate[] = []
  const usedDex = new Set<number>()
  let guard = 0
  while (chosen.length < count && guard < 500) {
    guard++
    const candidate = pool[Math.floor(Math.random() * pool.length)]
    if (!usedDex.has(candidate.dexNumber)) {
      usedDex.add(candidate.dexNumber)
      chosen.push(candidate)
    }
  }
  return chosen
}
