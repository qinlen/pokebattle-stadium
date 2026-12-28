import { itemDisplayName } from './summonShards'
import type { PokemonInstance } from '../types/battle'
import type { InventoryState, RpgEncounterContext, WorldRegion } from '../types/rpg'
import { GOLD_DROP_AMOUNT, GOLD_DROP_LABEL, isGoldDrop, type InventoryDrop, type Spent, type WildDrop } from './battleReceipt'

export interface SeasonRewardItem {
  item: 'gold' | 'skillShard' | 'evoCrystal' | 'masterball' | InventoryDrop
  label: string
  amount: number
}

export interface SeasonPartyEntry {
  uid: string
  speciesId: string
  name: string
  shiny?: boolean
  fromLevel: number
  toLevel: number
  xpGained: number
  learnedMoves: string[]
  evolvedTo?: string
  ppUsed: number
}

export interface SeasonSpentSupply {
  item: keyof Spent & string
  label: string
  spent: number
  remaining: number
}

export interface SeasonReport {
  regionId: string
  regionName: string
  bossName?: string
  bossTitle?: string
  badge?: {
    id: string
    name: string
    color: string
    regionName: string
  }
  badgeCount: number
  totalBadges: number
  rewards: SeasonRewardItem[]
  party: SeasonPartyEntry[]
  unlockedRegion?: {
    id: string
    name: string
    subtitle: string
    badgeColor: string
  } | null
  journeyComplete: boolean
  masteryLabels: string[]
  spentSupplies: SeasonSpentSupply[]
}

export interface SeasonPartyResult {
  before: PokemonInstance
  after: PokemonInstance
  gained: number
  learnedNames: string[]
  evolvedTo?: string
}

export interface BuildSeasonReportParams {
  encounter: RpgEncounterContext
  region?: WorldRegion
  nextRegion?: WorldRegion
  badgesAfter: string[]
  totalRegions: number
  gold: number
  partyResults: SeasonPartyResult[]
  teamBeforeBattle: PokemonInstance[]
  teamAfterBattle: PokemonInstance[]
  initialStock: InventoryState
  spent: Spent
  masteryLabels: string[]
  drop?: WildDrop | null
  goldMultiplier?: number
}

function calcPpUsed(before: PokemonInstance | undefined, after: PokemonInstance | undefined) {
  if (!before || !after) return 0
  return after.moves.reduce((sum, move) => {
    const old = before.moves.find(m => m.id === move.id)
    return sum + (old ? Math.max(0, old.pp - move.pp) : 0)
  }, 0)
}

export function buildSeasonReport(params: BuildSeasonReportParams): SeasonReport {
  const {
    encounter,
    region,
    nextRegion,
    badgesAfter,
    totalRegions,
    gold,
    partyResults,
    teamBeforeBattle,
    teamAfterBattle,
    initialStock,
    spent,
    masteryLabels,
    drop,
  } = params

  const bossNpc = encounter.npcId
    ? region?.npcs.find(npc => npc.id === encounter.npcId)
    : region?.npcs.find(npc => npc.role === 'boss')

  const rewards: SeasonRewardItem[] = []
  if (gold > 0) rewards.push({ item: 'gold', label: 'Altın', amount: gold })
  if ((encounter.rewardShards ?? 0) > 0) {
    rewards.push({ item: 'skillShard', label: 'Beceri Parçası', amount: encounter.rewardShards! })
  }
  if ((encounter.rewardCrystals ?? 0) > 0) {
    rewards.push({ item: 'evoCrystal', label: 'Evrim Kristali', amount: encounter.rewardCrystals! })
  }
  if ((encounter.rewardMasterball ?? 0) > 0) {
    rewards.push({ item: 'masterball', label: 'Master Ball', amount: encounter.rewardMasterball! })
  }
  if (drop) {
    if (isGoldDrop(drop)) {
      rewards.push({ item: 'gold', label: GOLD_DROP_LABEL[drop], amount: GOLD_DROP_AMOUNT[drop] * (params.goldMultiplier ?? 1) })
    } else {
      rewards.push({ item: drop, label: itemDisplayName(drop), amount: 1 })
    }
  }

  const party: SeasonPartyEntry[] = []
  for (const res of partyResults) {
    const beforeBattle = teamBeforeBattle.find(m => m.uid === res.before.uid)
    const afterBattle = teamAfterBattle.find(m => m.uid === res.before.uid)
    const ppUsed = calcPpUsed(beforeBattle, afterBattle)
    const hasChange =
      res.gained > 0 ||
      res.after.level > res.before.level ||
      res.learnedNames.length > 0 ||
      Boolean(res.evolvedTo) ||
      ppUsed > 0
    if (!hasChange) continue
    party.push({
      uid: res.before.uid,
      speciesId: res.after.speciesId,
      name: res.after.name,
      shiny: res.before.shiny,
      fromLevel: res.before.level,
      toLevel: res.after.level,
      xpGained: res.gained,
      learnedMoves: res.learnedNames,
      evolvedTo: res.evolvedTo,
      ppUsed,
    })
  }

  const spentSupplies: SeasonSpentSupply[] = []
  for (const key of Object.keys(spent) as (keyof Spent)[]) {
    const used = spent[key] ?? 0
    if (used <= 0) continue
    spentSupplies.push({
      item: key,
      label: itemDisplayName(key),
      spent: used,
      remaining: Math.max(0, (initialStock[key] ?? 0) - used),
    })
  }

  const hasBadge = Boolean(encounter.rewardBadge)
  const uniqueBadgeCount = new Set(badgesAfter).size
  const journeyComplete = hasBadge && !nextRegion

  return {
    regionId: encounter.regionId,
    regionName: region?.name ?? encounter.regionName,
    bossName: bossNpc?.name ?? encounter.npcName,
    bossTitle: bossNpc?.title,
    badge: encounter.rewardBadge,
    badgeCount: uniqueBadgeCount,
    totalBadges: totalRegions,
    rewards,
    party,
    unlockedRegion: hasBadge && nextRegion
      ? {
          id: nextRegion.id,
          name: nextRegion.name,
          subtitle: nextRegion.subtitle,
          badgeColor: nextRegion.badgeColor,
        }
      : null,
    journeyComplete,
    masteryLabels,
    spentSupplies,
  }
}
