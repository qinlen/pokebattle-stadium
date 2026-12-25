import { xpNeededForLevel } from '../data/fullPokedexDb'
import { itemDisplayName } from './summonShards'
import type { PokemonInstance } from '../types/battle'
import type { InventoryState, RpgEncounterContext } from '../types/rpg'
import { GOLD_DROP_AMOUNT, GOLD_DROP_LABEL, isGoldDrop, type InventoryDrop, type Spent, type WildDrop } from './battleReceipt'

export type BattleOutcomeKind = 'victory' | 'catch' | 'defeat'
export type BattleOutcomeRewardItem = 'gold' | 'skillShard' | 'evoCrystal' | 'masterball' | InventoryDrop

export interface BattleOutcomeReward {
  id: string
  item?: BattleOutcomeRewardItem
  badge?: { id: string; name: string; color: string }
  label: string
  amount?: number
  sublabel?: string
  highlight?: boolean
}

export interface BattleOutcomePartyEntry {
  uid: string
  speciesId: string
  dexNumber?: number
  name: string
  shiny?: boolean
  fromLevel: number
  toLevel: number
  xpGained: number
  xpCurrent: number
  xpNext: number
  learnedMoves: string[]
  evolvedTo?: string
  ppUsed: number
  participated: boolean
}

export interface BattleOutcomeSpentItem {
  item: keyof Spent & string
  label: string
  spent: number
  remaining: number
}

export interface BattleOutcomeReport {
  outcome: BattleOutcomeKind
  title: string
  subtitle?: string
  rewards: BattleOutcomeReward[]
  party: BattleOutcomePartyEntry[]
  spentItems: BattleOutcomeSpentItem[]
  notes: string[]
}

export interface BattleOutcomePartyResult {
  before: PokemonInstance
  after: PokemonInstance
  gained: number
  learnedNames: string[]
  evolvedTo?: string
  participated: boolean
}

export interface BuildBattleVictoryOutcomeParams {
  encounter: RpgEncounterContext
  caught?: boolean
  title?: string
  subtitle?: string
  gold: number
  drop?: WildDrop | null
  initialStock: InventoryState
  spent: Spent
  partyResults: BattleOutcomePartyResult[]
  teamBeforeBattle: PokemonInstance[]
  teamAfterBattle: PokemonInstance[]
  watchReward?: {
    round: number
    totalRounds: number
    finished: boolean
    gold: number
    skillShard: number
    evoCrystal: number
  } | null
  notes?: string[]
}

export interface BuildBattleDefeatOutcomeParams {
  title?: string
  subtitle: string
  penaltyGold: number
  initialStock: InventoryState
  spent: Spent
  teamBeforeBattle: PokemonInstance[]
  teamAfterBattle: PokemonInstance[]
  notes?: string[]
}

function calcPpUsed(before: PokemonInstance | undefined, after: PokemonInstance | undefined): number {
  if (!before || !after) return 0
  return after.moves.reduce((sum, move) => {
    const old = before.moves.find(m => m.id === move.id)
    return sum + (old ? Math.max(0, old.pp - move.pp) : 0)
  }, 0)
}

function buildSpentItems(initialStock: InventoryState, spent: Spent, drop?: WildDrop | null): BattleOutcomeSpentItem[] {
  const list: BattleOutcomeSpentItem[] = []
  const itemDrop = drop && !isGoldDrop(drop) ? drop : null
  for (const key of Object.keys(spent) as (keyof Spent)[]) {
    const used = spent[key] ?? 0
    if (used <= 0) continue
    const dropped = key === itemDrop ? 1 : 0
    list.push({
      item: key,
      label: itemDisplayName(key),
      spent: used,
      remaining: Math.max(0, (initialStock[key] ?? 0) - used + dropped),
    })
  }
  return list
}

function comparePartyEntries(a: BattleOutcomePartyEntry & { order: number }, b: BattleOutcomePartyEntry & { order: number }) {
  const aMajor = a.evolvedTo ? 1 : a.toLevel > a.fromLevel ? 1 : a.learnedMoves.length > 0 ? 1 : 0
  const bMajor = b.evolvedTo ? 1 : b.toLevel > b.fromLevel ? 1 : b.learnedMoves.length > 0 ? 1 : 0
  if (aMajor !== bMajor) return bMajor - aMajor
  if (a.xpGained !== b.xpGained) return b.xpGained - a.xpGained
  if (a.ppUsed !== b.ppUsed) return b.ppUsed - a.ppUsed
  return a.order - b.order
}

export function buildBattleVictoryOutcome(params: BuildBattleVictoryOutcomeParams): BattleOutcomeReport {
  const {
    encounter,
    caught = false,
    title,
    subtitle,
    gold,
    drop = null,
    initialStock,
    spent,
    partyResults,
    teamBeforeBattle,
    teamAfterBattle,
    watchReward = null,
    notes = [],
  } = params

  const rewards: BattleOutcomeReward[] = []
  if (gold > 0) {
    rewards.push({ id: 'gold', item: 'gold', label: 'Altın', amount: gold })
  }
  if (drop) {
    if (isGoldDrop(drop)) {
      rewards.push({
        id: `drop-${drop}`,
        item: 'gold',
        label: GOLD_DROP_LABEL[drop],
        amount: GOLD_DROP_AMOUNT[drop],
        sublabel: 'Bonus Ganimet',
        highlight: true,
      })
    } else {
      const spentDrop = spent[drop] ?? 0
      const nextCount = Math.max(0, (initialStock[drop] ?? 0) - spentDrop + 1)
      rewards.push({
        id: `drop-${drop}`,
        item: drop,
        label: itemDisplayName(drop),
        amount: 1,
        sublabel: `Çantada ${nextCount}`,
        highlight: true,
      })
    }
  }
  if (encounter.rewardBadge) {
    rewards.push({
      id: `badge-${encounter.rewardBadge.id}`,
      badge: {
        id: encounter.rewardBadge.id,
        name: encounter.rewardBadge.name,
        color: encounter.rewardBadge.color,
      },
      label: encounter.rewardBadge.name,
      highlight: true,
    })
  }
  if ((encounter.rewardShards ?? 0) > 0) {
    rewards.push({ id: 'reward-shards', item: 'skillShard', label: 'Beceri Parçası', amount: encounter.rewardShards! })
  }
  if ((encounter.rewardCrystals ?? 0) > 0) {
    rewards.push({ id: 'reward-crystals', item: 'evoCrystal', label: 'Evrim Kristali', amount: encounter.rewardCrystals! })
  }
  if ((encounter.rewardMasterball ?? 0) > 0) {
    rewards.push({ id: 'reward-masterball', item: 'masterball', label: 'Master Ball', amount: encounter.rewardMasterball! })
  }
  if (watchReward) {
    if (watchReward.gold > 0) {
      rewards.push({ id: 'watch-gold', item: 'gold', label: 'Nöbet Altını', amount: watchReward.gold })
    }
    if (watchReward.skillShard > 0) {
      rewards.push({ id: 'watch-shard', item: 'skillShard', label: 'Beceri Parçası', amount: watchReward.skillShard })
    }
    if (watchReward.evoCrystal > 0) {
      rewards.push({ id: 'watch-crystal', item: 'evoCrystal', label: 'Evrim Kristali', amount: watchReward.evoCrystal })
    }
  }

  const rankedParty: (BattleOutcomePartyEntry & { order: number })[] = []
  for (let i = 0; i < partyResults.length; i++) {
    const res = partyResults[i]
    const beforeBattle = teamBeforeBattle.find(m => m.uid === res.before.uid)
    const afterBattle = teamAfterBattle.find(m => m.uid === res.before.uid)
    const ppUsed = calcPpUsed(beforeBattle, afterBattle)
    const leveled = res.after.level > res.before.level
    const hasChange =
      res.gained > 0 ||
      leveled ||
      res.learnedNames.length > 0 ||
      Boolean(res.evolvedTo) ||
      ppUsed > 0
    if (!hasChange) continue
    rankedParty.push({
      order: i,
      uid: res.before.uid,
      speciesId: res.after.speciesId,
      dexNumber: res.after.dexNumber ?? res.before.dexNumber,
      name: res.after.name,
      shiny: res.before.shiny || res.after.shiny,
      fromLevel: res.before.level,
      toLevel: res.after.level,
      xpGained: res.gained,
      xpCurrent: res.after.xp ?? 0,
      xpNext: res.after.nextLevelXp ?? xpNeededForLevel(res.after.level),
      learnedMoves: res.learnedNames,
      evolvedTo: res.evolvedTo,
      ppUsed,
      participated: res.participated,
    })
  }
  rankedParty.sort(comparePartyEntries)
  const party: BattleOutcomePartyEntry[] = rankedParty.map(entry => ({
    uid: entry.uid,
    speciesId: entry.speciesId,
    dexNumber: entry.dexNumber,
    name: entry.name,
    shiny: entry.shiny,
    fromLevel: entry.fromLevel,
    toLevel: entry.toLevel,
    xpGained: entry.xpGained,
    xpCurrent: entry.xpCurrent,
    xpNext: entry.xpNext,
    learnedMoves: entry.learnedMoves,
    evolvedTo: entry.evolvedTo,
    ppUsed: entry.ppUsed,
    participated: entry.participated,
  }))

  const combinedNotes = [...notes]
  if (watchReward) {
    combinedNotes.push(
      watchReward.finished
        ? `Fener Nöbeti tamamlandı (${watchReward.totalRounds}/${watchReward.totalRounds})`
        : `Fener Nöbeti ${watchReward.round + 1}/${watchReward.totalRounds}`,
    )
  }

  return {
    outcome: caught ? 'catch' : 'victory',
    title: title ?? (caught ? 'Yakalandı!' : 'Zafer!'),
    subtitle: subtitle ?? (encounter.npcName ? `${encounter.npcName} yenildi` : undefined),
    rewards,
    party,
    spentItems: buildSpentItems(initialStock, spent, drop),
    notes: combinedNotes,
  }
}

export function buildBattleDefeatOutcome(params: BuildBattleDefeatOutcomeParams): BattleOutcomeReport {
  const {
    title = 'Yenilgi',
    subtitle,
    penaltyGold,
    initialStock,
    spent,
    teamBeforeBattle,
    teamAfterBattle,
    notes = [],
  } = params

  const rewards: BattleOutcomeReward[] = penaltyGold > 0
    ? [{ id: 'penalty-gold', item: 'gold', label: 'Kayıp Altın', amount: -penaltyGold }]
    : []

  const rankedParty: (BattleOutcomePartyEntry & { order: number })[] = []
  for (let i = 0; i < teamAfterBattle.length; i++) {
    const after = teamAfterBattle[i]
    const before = teamBeforeBattle.find(m => m.uid === after.uid)
    const ppUsed = calcPpUsed(before, after)
    if (ppUsed <= 0) continue
    rankedParty.push({
      order: i,
      uid: after.uid,
      speciesId: after.speciesId,
      dexNumber: after.dexNumber,
      name: after.name,
      shiny: after.shiny,
      fromLevel: after.level,
      toLevel: after.level,
      xpGained: 0,
      xpCurrent: after.xp ?? 0,
      xpNext: after.nextLevelXp ?? xpNeededForLevel(after.level),
      learnedMoves: [],
      ppUsed,
      participated: true,
    })
  }
  rankedParty.sort(comparePartyEntries)
  const party: BattleOutcomePartyEntry[] = rankedParty.map(entry => ({
    uid: entry.uid,
    speciesId: entry.speciesId,
    dexNumber: entry.dexNumber,
    name: entry.name,
    shiny: entry.shiny,
    fromLevel: entry.fromLevel,
    toLevel: entry.toLevel,
    xpGained: entry.xpGained,
    xpCurrent: entry.xpCurrent,
    xpNext: entry.xpNext,
    learnedMoves: entry.learnedMoves,
    evolvedTo: entry.evolvedTo,
    ppUsed: entry.ppUsed,
    participated: entry.participated,
  }))

  return {
    outcome: 'defeat',
    title,
    subtitle,
    rewards,
    party,
    spentItems: buildSpentItems(initialStock, spent),
    notes,
  }
}

export function appendWatchOutcome(
  report: BattleOutcomeReport,
  watchReward: {
    round: number
    totalRounds: number
    finished: boolean
    gold: number
    skillShard: number
    evoCrystal: number
  },
): BattleOutcomeReport {
  const extraRewards: BattleOutcomeReward[] = []
  if (watchReward.gold > 0) {
    extraRewards.push({ id: 'watch-gold', item: 'gold', label: 'Nöbet Altını', amount: watchReward.gold })
  }
  if (watchReward.skillShard > 0) {
    extraRewards.push({ id: 'watch-shard', item: 'skillShard', label: 'Beceri Parçası', amount: watchReward.skillShard })
  }
  if (watchReward.evoCrystal > 0) {
    extraRewards.push({ id: 'watch-crystal', item: 'evoCrystal', label: 'Evrim Kristali', amount: watchReward.evoCrystal })
  }
  const watchNote = watchReward.finished
    ? `Fener Nöbeti tamamlandı (${watchReward.totalRounds}/${watchReward.totalRounds})`
    : `Fener Nöbeti ${watchReward.round + 1}/${watchReward.totalRounds}`
  return {
    ...report,
    rewards: [...report.rewards, ...extraRewards],
    notes: [...report.notes, watchNote],
  }
}
