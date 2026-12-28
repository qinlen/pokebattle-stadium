import { campaign } from '../data/campaign'
import { bossChallengeGate, WORLD_REGIONS } from '../data/worldMaps'
import type { InventoryState, WorldRegion } from '../types/rpg'
import type { Journal } from './adventure'
import { explorationProgress, type ExplorationMap } from './exploration'
import { MASTERY_RULES, type MasteryRecord } from './mastery'
import { softLevelCapForBadges } from './progression'

export interface RoadmapSnapshot {
  badges: readonly string[]
  defeatedNpcIds: readonly string[]
  journal: Journal
  exploration?: ExplorationMap | null
  mastery?: MasteryRecord
  pokedexCaughtCount: number
  towerBestFloor: number
  claimedSecretShrines?: readonly string[]
}

export interface TrainerRankTier {
  id: string
  title: string
  minPoints: number
  color: string
}

export const TRAINER_RANKS: readonly TrainerRankTier[] = [
  { id: 'apprentice', title: 'Çırak', minPoints: 0, color: '#64748b' },
  { id: 'explorer', title: 'Kaşif', minPoints: 120, color: '#10b981' },
  { id: 'scout', title: 'İzci', minPoints: 280, color: '#0ea5e9' },
  { id: 'tactician', title: 'Taktisyen', minPoints: 500, color: '#6366f1' },
  { id: 'veteran', title: 'Kıdemli', minPoints: 780, color: '#a855f7' },
  { id: 'master', title: 'Usta', minPoints: 1120, color: '#f59e0b' },
  { id: 'apex', title: 'Apex Şampiyonu', minPoints: 1550, color: '#ef4444' },
] as const

function countCompletedQuests(journal: Journal): number {
  return Object.values(journal.entries).filter(e => e.finished).length
}

function countCompletedRegions(exploration?: ExplorationMap | null): number {
  if (!exploration) return 0
  return WORLD_REGIONS.filter(region => {
    const tiles = exploration[region.id]?.tiles ?? []
    return explorationProgress(region, tiles).complete
  }).length
}

function countTotalMastery(mastery?: MasteryRecord): number {
  if (!mastery) return 0
  return Object.values(mastery).reduce((sum, list) => sum + list.length, 0)
}

function countDefeatedTrainers(defeatedNpcIds: readonly string[]): number {
  const trainerIds = new Set(
    WORLD_REGIONS.flatMap(r => r.npcs.filter(n => n.role === 'trainer').map(n => n.id)),
  )
  return defeatedNpcIds.filter(id => trainerIds.has(id)).length
}

export function trainerRankFor(state: RoadmapSnapshot) {
  const badges = state.badges.length
  const trainers = countDefeatedTrainers(state.defeatedNpcIds)
  const questsDone = countCompletedQuests(state.journal)
  const regionsComplete = countCompletedRegions(state.exploration)
  const masteryDone = countTotalMastery(state.mastery)
  const points = Math.round(
    badges * 100 +
    trainers * 10 +
    questsDone * 8 +
    regionsComplete * 35 +
    masteryDone * 25 +
    state.pokedexCaughtCount * 1.5 +
    state.towerBestFloor * 12,
  )

  let currentIdx = 0
  for (let i = 0; i < TRAINER_RANKS.length; i++) {
    if (points >= TRAINER_RANKS[i].minPoints) currentIdx = i
  }
  const current = TRAINER_RANKS[currentIdx]
  const next = TRAINER_RANKS[currentIdx + 1]
  const progressPct = next
    ? Math.max(0, Math.min(100, Math.round(((points - current.minPoints) / (next.minPoints - current.minPoints)) * 100)))
    : 100

  return {
    points,
    rankIndex: currentIdx + 1,
    totalRanks: TRAINER_RANKS.length,
    current,
    next,
    progressPct,
    levelCap: softLevelCapForBadges(badges),
  }
}

export interface RegionRoadmapStep {
  id: 'trainers' | 'boss' | 'story' | 'exploration' | 'mastery'
  label: string
  done: boolean
  detail: string
}

export function regionRoadmapSteps(region: WorldRegion, state: RoadmapSnapshot): RegionRoadmapStep[] {
  const gate = bossChallengeGate(region, state.defeatedNpcIds, state.badges)
  const badgeDone = state.badges.includes(region.badgeId)
  const scenes = campaign.filter(s => s.region === region.id)
  const scenesDone = scenes.filter(s => state.journal.entries[s.id]?.finished).length
  const tiles = state.exploration?.[region.id]?.tiles ?? []
  const exp = explorationProgress(region, tiles)
  const shrineClaimed = (state.claimedSecretShrines ?? []).includes(region.id)
  const masteryCount = state.mastery?.[region.id]?.length ?? 0

  return [
    {
      id: 'trainers',
      label: 'Eğitmenler',
      done: gate.unlocked,
      detail: `${gate.defeated}/${gate.required} (toplam ${gate.total})`,
    },
    {
      id: 'boss',
      label: 'Rozet',
      done: badgeDone,
      detail: badgeDone ? region.badgeName : gate.unlocked ? 'Lidere hazır' : 'Kilitli',
    },
    {
      id: 'story',
      label: 'Hikâye',
      done: scenes.length > 0 && scenesDone >= scenes.length,
      detail: `${scenesDone}/${scenes.length} sahne`,
    },
    {
      id: 'exploration',
      label: 'Keşif',
      done: exp.complete && shrineClaimed,
      detail: `%${exp.percent}${shrineClaimed ? ' · Sunak ✓' : ''}`,
    },
    {
      id: 'mastery',
      label: 'Ustalık',
      done: masteryCount >= MASTERY_RULES.length,
      detail: `${masteryCount}/${MASTERY_RULES.length}`,
    },
  ]
}

export interface MilestoneReward {
  gold: number
  summonShard?: number
  skillShard?: number
  greatball?: number
  ultraball?: number
  evoCrystal?: number
  label: string
}

export interface RoadmapMilestone {
  id: string
  title: string
  description: string
  target: number
  progress: (state: RoadmapSnapshot) => number
  reward: MilestoneReward
}

export const ROADMAP_MILESTONES: readonly RoadmapMilestone[] = [
  {
    id: 'ilk-3-egitmen',
    title: 'İlk Salon Anahtarı',
    description: '3 farklı bölge eğitmenini yen.',
    target: 3,
    progress: state => countDefeatedTrainers(state.defeatedNpcIds),
    reward: { gold: 250, greatball: 2, summonShard: 2, label: '250 G · 2 Great Ball · +2 Parça' },
  },
  {
    id: 'ilk-rozet',
    title: 'İlk Rozet',
    description: 'Verdant Meadow rozetini kazan.',
    target: 1,
    progress: state => state.badges.length,
    reward: { gold: 350, summonShard: 3, skillShard: 1, label: '350 G · 1 Beceri Parçası · +3 Parça' },
  },
  {
    id: 'gorev-5',
    title: 'Saha Günlükçüsü',
    description: 'Toplam 5 görevi tamamla.',
    target: 5,
    progress: state => countCompletedQuests(state.journal),
    reward: { gold: 300, greatball: 2, summonShard: 2, label: '300 G · 2 Great Ball · +2 Parça' },
  },
  {
    id: 'pokedex-25',
    title: 'Koleksiyoncu I',
    description: 'Pokédex’te 25 farklı tür yakala.',
    target: 25,
    progress: state => state.pokedexCaughtCount,
    reward: { gold: 400, ultraball: 1, summonShard: 3, label: '400 G · 1 Ultra Ball · +3 Parça' },
  },
  {
    id: '3-rozet',
    title: 'Orta Yol Ustası',
    description: '3 bölge rozeti kazan.',
    target: 3,
    progress: state => state.badges.length,
    reward: { gold: 600, skillShard: 1, summonShard: 5, label: '600 G · 1 Beceri Parçası · +5 Parça' },
  },
  {
    id: 'gorev-15',
    title: 'Yedinci Fener İzcisi',
    description: 'Toplam 15 görevi tamamla.',
    target: 15,
    progress: state => countCompletedQuests(state.journal),
    reward: { gold: 700, ultraball: 2, summonShard: 4, label: '700 G · 2 Ultra Ball · +4 Parça' },
  },
  {
    id: 'kesif-2-bolge',
    title: 'Harita Ustası',
    description: '2 bölgeyi %100 keşfet.',
    target: 2,
    progress: state => countCompletedRegions(state.exploration),
    reward: { gold: 650, evoCrystal: 1, summonShard: 4, label: '650 G · 1 Evrim Kristali · +4 Parça' },
  },
  {
    id: 'pokedex-75',
    title: 'Koleksiyoncu II',
    description: 'Pokédex’te 75 farklı tür yakala.',
    target: 75,
    progress: state => state.pokedexCaughtCount,
    reward: { gold: 900, ultraball: 2, evoCrystal: 1, summonShard: 6, label: '900 G · 2 Ultra Ball · 1 Kristal · +6 Parça' },
  },
  {
    id: 'kule-5-kat',
    title: 'Kule Fatihi',
    description: 'Apex Kulesi’nde 5. kata ulaş.',
    target: 5,
    progress: state => state.towerBestFloor,
    reward: { gold: 900, skillShard: 2, summonShard: 6, label: '900 G · 2 Beceri Parçası · +6 Parça' },
  },
  {
    id: '6-rozet',
    title: 'Apex Şampiyonluğu',
    description: 'Tüm 6 bölge rozetini topla.',
    target: 6,
    progress: state => state.badges.length,
    reward: { gold: 1500, evoCrystal: 2, skillShard: 2, summonShard: 10, label: '1.500 G · 2 Kristal · 2 Beceri · +10 Parça' },
  },
] as const

const VALID_MILESTONE_IDS = new Set(ROADMAP_MILESTONES.map(m => m.id))

export function restoreClaimedMilestones(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return [...new Set(raw.filter((id): id is string => typeof id === 'string' && VALID_MILESTONE_IDS.has(id)))]
}

export function milestoneReward(base: MilestoneReward, multiplier: number) {
  if (multiplier === 1) return base
  const gold = base.gold * multiplier
  return { ...base, gold, label: base.label.replace(/^[\d.]+ G/, gold.toLocaleString('tr-TR') + ' G') }
}

export function claimRoadmapMilestone(
  id: string,
  claimed: readonly string[],
  state: RoadmapSnapshot,
  inventory: InventoryState,
  goldMultiplier = 1,
): { claimed: string[]; inventory: InventoryState; reward: MilestoneReward } | null {
  if (claimed.includes(id)) return null
  const milestone = ROADMAP_MILESTONES.find(m => m.id === id)
  if (!milestone) return null
  if (milestone.progress(state) < milestone.target) return null
  const r = milestoneReward(milestone.reward, goldMultiplier)
  return {
    claimed: [...claimed, id],
    inventory: {
      ...inventory,
      gold: inventory.gold + r.gold,
      summonShard: inventory.summonShard + (r.summonShard ?? 0),
      skillShard: inventory.skillShard + (r.skillShard ?? 0),
      greatball: inventory.greatball + (r.greatball ?? 0),
      ultraball: inventory.ultraball + (r.ultraball ?? 0),
      evoCrystal: inventory.evoCrystal + (r.evoCrystal ?? 0),
    },
    reward: r,
  }
}
