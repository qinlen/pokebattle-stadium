import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { lazyWithRetry } from './utils/lazyWithRetry'
import { menuIsOpen, useMenuLayer } from './hooks/useMenuLayer'
import { useDailySummon } from './hooks/useDailySummon'
import { SummonReveal } from './components/SummonReveal'
import { LiveOpsBar } from './components/LiveOpsBar'
import { LiveUpdateGuard } from './components/LiveUpdateGuard'
import { telemetry } from './services/telemetry'
import { checkAdminAccess } from './services/adminService'
import {
  claimPlayerGift,
  battleExp, eventLabel, type EventKind,
  fetchPlayerGifts,
  formatAnnouncementTimingLabel,
  getAnnouncementPhase,
  type PlayerGift,
} from './services/liveOps'
import { EventContext, useLiveBulletin } from './services/useLiveBulletin'
const AdminPanel = lazyWithRetry(() => import('./components/admin/AdminPanel').then(m => ({ default: m.AdminPanel })))
const SeasonSummary = lazyWithRetry(() => import('./components/SeasonSummary').then(m => ({ default: m.SeasonSummary })))
import { buildSeasonReport, type SeasonReport } from './utils/seasonReport'
import { restoreCollectedLoot } from './data/fieldLoot'
import { fieldItems, refreshDrops, restoreFieldDrops, takeDrop } from './utils/fieldDrops'
import type { FishingSpot } from './data/fieldExtras'
import {
  applyFishingChainIvs,
  fishingTierForChain,
  pickFishedSpecies,
  rollFishingShiny,
  type ReelGrade,
} from './utils/fishingChain'
import {
  addBerry,
  berryDefById,
  consumeCampBuff,
  cookRecipe,
  EMPTY_BERRY_POUCH,
  recipeById,
  restoreBerryPouch,
  restoreCampBuff,
  type ActiveCampBuff,
  type BerryPouch,
  type CampBuffId,
} from './utils/campCooking'
import {
  createMysteryEgg,
  EGG_CARE_COST,
  EGG_VARIANT_INFO,
  hatchMysteryEgg,
  MAX_EGG_SLOTS,
  restoreEggs,
  stepEggs,
  type HatchedEggResult,
  type MysteryEgg,
} from './utils/eggIncubator'
const EggHatchModal = lazyWithRetry(() => import('./components/EggHatchModal').then(m => ({ default: m.EggHatchModal })))
import { BondCameoOverlay } from './components/BondCameoOverlay'
const ApexTowerModal = lazyWithRetry(() => import('./components/ApexTowerModal').then(m => ({ default: m.ApexTowerModal })))
const TrainerCardModal = lazyWithRetry(() => import('./components/TrainerCardModal').then(m => ({ default: m.TrainerCardModal })))
import {
  applyTowerRelicsToParty,
  buildTowerTeam,
  EMPTY_TOWER_STATE,
  restoreTowerState,
  TOWER_MIN_BADGES,
  TOWER_SHOP_ITEMS,
  towerRewardForFloor,
  type ApexTowerState,
  type TowerRelicId,
  type TowerShopItem,
} from './utils/apexTower'
import { claimRoadmapMilestone, restoreClaimedMilestones, type RoadmapSnapshot } from './utils/roadmap'
import {
  EMPTY_TRAINER_PROFILE,
  effectiveRepairCost,
  effectiveShopCost,
  restoreTrainerProfile,
  trainerLevelProgress,
  trainerPerksForLevel,
  type TrainerCareerInput,
  type TrainerProfilePrefs,
} from './utils/trainerProfile'
import {
  masteredSpeciesCount,
  recordResearchEvent,
  restoreClaimedSecretShrines,
  restoreResearch,
  SECRET_SHRINE_REWARDS,
  type ResearchRecord,
} from './utils/pokedexResearch'
import {
  advanceArenaTerrain,
  isTerrainActive,
  tickArenaTerrain,
  type ArenaTerrainState,
} from './utils/arenaTerrain'
import {
  buildBondComboPlan,
  findAlivePartner,
  isBondComboReady,
  type BondComboPlan,
} from './utils/bondCombo'
import {
  consumeOutbreakEncounter,
  currentMassOutbreak,
  instantiateRoamingLegend,
  outbreakChainBonuses,
  relocateRoamingLegend,
  resolveOutbreakOutcome,
  restoreOutbreakProgress,
  restoreRoamingLegend,
  ROAMING_MIN_BADGES,
  rollOutbreakEncounter,
  spawnRoamingLegend,
  syncOutbreakProgress,
  type OutbreakProgress,
  type RoamingLegendState,
} from './utils/worldEvents'
import { bond as partnerBond } from './utils/partner'
const EndingCeremony = lazyWithRetry(() => import('./components/EndingCeremony').then(m => ({ default: m.EndingCeremony })))
const WatchModal = lazyWithRetry(() => import('./components/WatchModal').then(m => ({ default: m.WatchModal })))
import { LiveAnnouncer } from './components/LiveAnnouncer'
import { GlobalModals } from './components/GlobalModals'
import { levelUpEntry, type LevelUpEntry } from './components/LevelUpSummary'
import { FAINT_MS, RECALL_MS, TRAINER_ENTRY_MS } from './components/BattlePresence'
import { releaseAllParticlePools } from './components/move-effects-core'
import { useBattle } from './hooks/useBattle'
import { battlePace, cycleBattlePace } from './utils/battlePace'
import { prefersReducedMotion } from './utils/accessibility'
import { announce } from './utils/announcer'
import { endingSummary, journeyComplete } from './utils/ending'
import { MASTERY_RULES, evaluateMastery, recordMastery, restoreMastery, type MasteryRecord } from './utils/mastery'
import {
  emptyWatch, restoreWatch, watchDefeat, watchModifier, watchRegion, watchVictory,
  WATCH_ROUNDS, WATCH_WEATHER, type WatchState,
} from './utils/watch'
import { useDaylight } from './components/Daylight'
import { canReceive, PARTY_LIMIT, PC_LIMIT } from './utils/roster'
import { reviewReasonKey } from './i18n/cloudReview'
import { gameTimeAt } from './utils/dayNight'
import {
  GOLD_DROP_AMOUNT,
  MAX_DROP_REGION_ORDER,
  REMATCH_DROP_MULTIPLIER,
  battleDrop,
  battleReceipt,
  compactBattleReceipt,
  dropLevelGapMultiplier,
  isGoldDrop,
  resolveDropAttackerLevel,
  type Spent,
} from './utils/battleReceipt'
import { craftSummonOrbs } from './utils/summonShards'
import {
  appendWatchOutcome,
  buildBattleDefeatOutcome,
  buildBattleVictoryOutcome,
  type BattleOutcomeReport,
} from './utils/battleOutcome'
import {
  calculateFishingShinyOddsBreakdown,
  calculateGoldEventBreakdown,
  calculateShinyOddsBreakdown,
  resolveWildEncounterShinyOdds,
  type ShinyOddsBreakdown,
} from './utils/eventBonuses'
import { applyXpCandy, applyXpCandyBatch, type XpCandyKey } from './utils/xpCandy'
import { applyTeamPreset, createTeamPreset, restoreTeamPresets, TEAM_PRESET_LIMIT, type TeamPreset } from './utils/teamPresets'
import { releaseReward, releaseRewardLabel } from './utils/releaseReward'
import { hash32, HIGHLIGHT_LABEL } from './utils/individuality'
import { addGift, farewellGift, restoreTraces, spendTrace, SUPPORT_SALES, traceIvs } from './utils/traceHunt'
import { traceTargets } from './utils/traceTargets'
import { healedHp, isShopItemUnlocked, sellPrice, shopEntry, type ShopKey } from './data/shop'
import { mapInteractions } from './components/overworld/interactions'
import { MegaFormChoice } from './components/MegaFormChoice'
import { StarterLabModal } from './components/StarterLabModal'
import { useI18n } from './i18n'
const MapScreen = lazyWithRetry(() => import('./components/MapScreen').then(m => ({ default: m.MapScreen })))
const loadBattleScreen = () => import('./components/BattleScreen')
const BattleScreen = lazyWithRetry(() => loadBattleScreen().then(m => ({ default: m.BattleScreen })))
import {
  createPokemonAtLevel,
  evolvePokemonInstance,
  abilityPrice,
  getAbilityDefinition,
  findPokedexTemplate,
  getMoveById,
  rollRandomTeam,
  statsAtLevel,
  struggle,
  swapLearnedMove,
} from './data/fullPokedexDb'
import { SHINY_ODDS, SHRINE_CALL_CHANCE, activity, encountersFor, rollWildIndividual, rollWildPokemonForRegion } from './data/encounters'
import { ivQuality, rollWildIvs } from './utils/pokemonStats'
import {
  CRYSTAL_EARLY_LEVELS,
  applyBonusXp,
  benchShareFor,
  defeatPenalty,
  firstCatchGoldBonus,
  healAtCamp,
  individualRepairCost,
  rawBattleXp, finalizeXpGain,
  recoverAfterDefeat,
  restoreShield,
  shieldRepairCost,
  softLevelCapForBadges,
  trainerRewards,
  wildGold,
  winStreakBonus,
} from './utils/progression'
import { moveUnavailable, changeStages, rankedMove, STAGE_LIMIT } from './utils/moveRules'
import {
  DEFAULT_PLAYER_TEAM,
  ITEMS,
  OPPONENT_PRESETS,
  instantiateTeam,
} from './data/pokemonData'
import { bossChallengeGate, regionGate, sanitizePlayerPos, WORLD_REGIONS } from './data/worldMaps'
import {
  BallType,
  BattlePhase,
  BotDifficulty,
  GameMode,
  LogEntry,
  MoveInstance,
  OpponentPreset,
  PokemonInstance,
  PokemonTemplate,
  PokemonType,
  MEGA_TURNS,
  RelicDefinition,
  ResonanceState,
  StanceType,
  ThemeMode,
  WeatherBiome,
} from './types/battle'
import {
  InventoryState,
  MapNpc,
  PokedexDiscoveryStatus,
  RpgEncounterContext,
} from './types/rpg'
import {
  calculateCatchChance,
  computeTimelineSlots,
  compareOrder,
  pickBotReplacement,
  switchPreview, fieldWeather, getEffectiveStat, guardRecipient, guardTransfer,
  previewMoveOutcome,
  awakenMonster, type MegaChoice,
} from './utils/battleEngine'
import { soundEngine } from './utils/soundEngine'
import type { AudioBus, AudioVolumes } from './utils/soundEngine'
import { CAPTURE_MS, captureDuration, makeVfxEvent, type VfxEvent, type VfxKind, type VfxSide } from './types/vfx'
import { prefetchSprite, spriteRequest } from './utils/spriteLoader'
import { prepareBattleMaterials } from './components/vfx/materials'
import { setVfxQuality, getVfxQuality, type VfxQuality } from './utils/vfxQuality'
import { Moment } from './components/vfx/Moment'
import { paintFlee } from './components/vfx/flee'
import { EXPLORED_STORAGE_KEY, explorationProgress, loadExploration, saveExploration, type ExplorationMap } from './utils/exploration'
import { missionOf, recordPartner, restorePartner, siteAccess, siteSolved } from './utils/partner'
import { accept, advance, claim, decline, emptyJournal, finish, offerFor, questById, quests, questStatus, reward, spendCharge, trackable, victory, walk,
  type Journal, type JournalCommand, type ShrineResult } from './utils/adventure'
import type { StoryLog } from './data/fieldStories'
import { WILD_STEP_CHANCE, activeMarks, addMark, encounterMultiplier, iceCrossing, iceCrossingEndsAt, markAt, markFromElements, stepAllowed, type WorldMark } from './utils/worldMarks'
import { rememberWild, returnEligible, completeReturn, memoryFor, missPeriod, type RememberedWild } from './utils/wildMemory'
import {
  advanceEvent, EVENT_STEP_THRESHOLD,
  eventProfile,
  startEvent,
  EVENT_PHASE_LABEL,
  type NaturalEvent,
} from './utils/naturalEvents'
import {
  announceMirror,
  initialMirrorState,
  openWindow,
  tryCopy,
  spendReflection,
  mirrorEligible,
  type MirrorState,
} from './utils/mirrorMove'
import {
  announcePreparation,
  applyGiantHit,
  giantEligible,
  pickGiantSpecies,
  initialGiantState,
  giantMovePlan, prepareGiantMove, preparationResolves,
  type GiantState,
} from './utils/giantTargets'
import type { GridPoint, TrailRoute } from './utils/trail'
import { advanceTrail, planTrail, scareTrail, trailActive, trailComplete, trailStep } from './utils/trail'
import {
  clearSnapshots,
  exportSaveCode,
  exportSaveJson,
  importSaveJson,
  importSavePackage,
  loadSnapshots,
  pushSnapshot,

  type SaveSnapshot,
} from './utils/saveHistory'
import { adjustedPool, GACHA_STORAGE_KEY, claimDaily, gachaCost, loadGachaState, rollGacha, saveGachaState, type GachaState } from './utils/gacha'
import { buildGachaPool, createSummon, createSummonFromServer, resolveSummonLevel, speciesTier, type SummonPull, type SummonResult } from './utils/gachaPool'
import {
  GACHA_HISTORY_STORAGE_KEY,
  loadLocalGachaHistory,
  prependGachaHistory,
  restoreGachaHistory,
  saveLocalGachaHistory,
  type GachaHistoryEntry,
} from './utils/gachaHistory'
import {
  INITIAL_INVENTORY,
  LEGACY_BACKUP_KEY,
  SAVE_KEY,
  SAVE_SCHEMA_VERSION,
  baseForm,
  loadSavedRpg,
  persistentForm,
  prepareReplacement,
  recordSeasonEvent,
  type RegionSeasons,
  type PersistedRpg,
} from './utils/saveSchema'
import {
  cancelPendingSave,
  commitScheduledSave,
  createSaveScheduleState,
  flushSaveOnLeave,
  scheduleSave,
  type SaveSchedulerEnv,
} from './utils/saveScheduler'
import type { User } from '@supabase/supabase-js'
import { supabase } from './services/supabaseClient'
import { serverNow, syncServerTime } from './services/serverClock'
import {
  ensureUserProfile,
  sendPasswordReset,
  signInWithEmail,
  signOutUser,
  signUpWithEmail,
  updateUserProfile,
  type AppLanguage,
  type UserProfile,
} from './services/authService'
import { isTrainerNameTaken, isValidTrainerName, normalizeTrainerName, trainerNameKey } from './utils/trainerName'
import {
  checkTrainerNameAvailable,
  conflictReason,
  deleteCloudSlot,
  extractSaveSummary,
  forceSaveCloudSlot,
  hasPendingSave,
  listCloudSlots,
  loadCloudSlot,
  markPendingSave,
  pendingRevision,
  readActiveSlot,
  readSaveOwner,
  saveCloudSlot,
  serverCraftSummonOrb,
  serverGachaPull,
  serverShopBuy,
  serverShopSell,
  switchPendingSave,
  writeActiveSlot,
  writeSaveOwner,
  type CloudSaveSlot,
  type CloudSyncStatus,
  type SaveSlotNumber,
} from './services/cloudSave'
import { TitleScreen } from './components/TitleScreen'
import { AboutDisclaimerModal } from './components/AboutDisclaimerModal'
import { CloudConflictModal } from './components/CloudConflictModal'

const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms))
const THEME_SWITCH_MS = 180
const SCREEN_FX_MS = 320

type AppScreen = 'title' | 'starter' | 'map' | 'rpg-battle' | 'free-arena'
type SaveUpdate = Pick<PersistedRpg, 'journal' | 'inventory'>
  | (Required<Pick<PersistedRpg, 'gacha' | 'party' | 'pcBox' | 'pokedex'>> & { gachaHistory?: GachaHistoryEntry[]; inventory?: InventoryState })
  | Pick<PersistedRpg, 'inventory' | 'traces'>
  | Required<Pick<PersistedRpg, 'traces' | 'trail'>>
  | Required<Pick<PersistedRpg, 'fieldDrops' | 'party' | 'inventory' | 'berries' | 'collectedLoot'>>
  | (Required<Pick<PersistedRpg, 'traces' | 'inventory'>> & { pcBox?: PokemonInstance[] })

// Serbest arena kapatıldı: savaşlar yalnız macera haritasından başlar.
const FREE_ARENA_ENABLED = false
const ABILITY_CHANGE_COST = 1
const HELD_ITEM_CHANGE_COST = 250

function prepareBattleArt(player: PokemonInstance[], foe: PokemonInstance[], lead = 0) {
  const still = prefersReducedMotion()
  const load = (mon: PokemonInstance, side: 'front' | 'back') => {
    const { key, chain } = spriteRequest(mon.speciesId, side, mon.dexNumber, mon.shiny, true, still)
    return prefetchSprite(key, chain)
  }
  const pair = Promise.all([load(player[lead], 'back'), load(foe[0], 'front')])
  void loadBattleScreen().catch(() => undefined)
  prepareBattleMaterials()
  void pair.then(() => {
    player.forEach((mon, i) => { if (i !== lead && !mon.fainted) void load(mon, 'back') })
    foe.slice(1).forEach(mon => { if (!mon.fainted) void load(mon, 'front') })
  })
}

function createInitialLogs(
  playerLead: PokemonInstance,
  foeLead: PokemonInstance,
  opponent: OpponentPreset,
): LogEntry[] {
  const wild = opponent.id.startsWith('wild-')
  const entries: LogEntry[] = [
    {
      id: 'init-1',
      turn: 1,
      side: 'system',
      kind: 'narrative',
      text: wild ? opponent.quote : `${opponent.name} savaşmak istiyor!`,
    },
    {
      id: 'init-2',
      turn: 1,
      side: 'system',
      kind: 'narrative',
      text: wild ? '' : opponent.quote,
    },
    {
      id: 'init-3',
      turn: 1,
      side: 'you',
      kind: 'sendout',
      actorName: playerLead.name,
      actorSpeciesId: playerLead.speciesId,
      actorShiny: playerLead.shiny,
      text: `İleri, ${playerLead.name}!`,
    },
    {
      id: 'init-4',
      turn: 1,
      side: 'foe',
      kind: 'sendout',
      actorName: foeLead.name,
      actorSpeciesId: foeLead.speciesId,
      actorShiny: foeLead.shiny,
      text: foeLead.shiny ? `✦ Shiny ${foeLead.name} · Lv.${foeLead.level} · IV %${ivQuality(foeLead.ivs).percent}` : wild ? '' : `${opponent.name}, ${foeLead.name} çıkardı!`,
    },
  ]

  if (playerLead.ability.id === 'airLock' || playerLead.ability.id === 'airlock') {
    entries.push({
      id: 'init-5',
      turn: 1,
      side: 'you',
      kind: 'ability',
      text: `${playerLead.name} sahadayken Air Lock hava bonuslarını engeller.`,
    })
  }
  return entries.filter(entry => entry.text)
}

interface AppSession {
  key: number
  initialScreen?: AppScreen
  cloudUser?: User | null
  userProfile?: UserProfile | null
  cloudSlots?: CloudSaveSlot[]
}

interface AppInnerProps {
  initialScreen?: AppScreen
  initialCloudUser?: User | null
  initialUserProfile?: UserProfile | null
  initialCloudSlots?: CloudSaveSlot[]
  onResetSession: (next: Omit<AppSession, 'key'>) => void
}

function AppInner({
  initialScreen,
  initialCloudUser = null,
  initialUserProfile = null,
  initialCloudSlots = [],
  onResetSession,
}: AppInnerProps) {
  const [{ saved, blocked }] = useState(loadSavedRpg)
  const replacingSave = useRef(false)
  // QA kancaları yalnız geliştirme derlemesinde ve ?qa=1 ile çalışır; üretimde tamamen etkisizdir.
  const qa = useMemo(() => (import.meta.env.DEV ? new URLSearchParams(window.location.search) : new URLSearchParams()), [])
  const qaActive = qa.has('qa')
  const qaNumber = useCallback((key: string) => (qaActive ? Number(qa.get(key) ?? 0) : 0), [qa, qaActive])
  const [saveBlocked, setSaveBlocked] = useState(blocked)
  const [saveError, setSaveError] = useState<boolean | 'fieldChanged'>(false)
  const [snapshots, setSnapshots] = useState<SaveSnapshot[]>(() => loadSnapshots())
  const [explored, setExplored] = useState<ExplorationMap | null>(() => saved ? saved.exploration ?? loadExploration() : {})
  const exploration = useRef(explored)
  const readExploration = useCallback(() => exploration.current, [])
  const [explorationError, setExplorationError] = useState(explored === null)
  const flushSave = useRef<((update?: SaveUpdate) => boolean) | null>(null)
  const lastParty = useRef(saved?.party)
  const [trail, setTrail] = useState<TrailRoute | null>(saved?.trail ?? null)
  const [traces, setTraces] = useState(() => saved?.traces ?? restoreTraces())
  const [worldMarks, setWorldMarks] = useState<WorldMark[]>(saved?.worldMarks ?? [])
  const [journal, renderJournal] = useState<Journal>(() => saved?.journal ?? emptyJournal())
  const book = useRef(journal)
  const setJournal = useCallback((next: Journal) => {
    book.current = next
    renderJournal(next)
  }, [])
  const [stories, setStories] = useState<StoryLog>(saved?.stories ?? {})
  const playerElements = useRef<PokemonType[]>([])
  const [naturalEvent, setNaturalEvent] = useState<NaturalEvent | null>(saved?.naturalEvent ?? null)
  const naturalEventRef = useRef<NaturalEvent | null>(saved?.naturalEvent ?? null)
  const eventSteps = useRef(saved?.eventSteps ?? 0)
  const [eventStepCount, setEventStepCount] = useState(saved?.eventSteps ?? 0)
  const qaEventSeeded = useRef(false)
  const setEventSteps = useCallback((value: number) => {
    eventSteps.current = value
    setEventStepCount(value)
  }, [])
  const lastEventClosedAt = useRef<number | null>(saved?.lastEventClosedAt ?? null)
  const [specialKind, setSpecialKind] = useState<'mirror' | 'giant' | null>(saved?.specialKind ?? null)
  const failedCatch = useRef(false)
  const fromTrail = useRef(false)
  const [wildMemory, setWildMemory] = useState<RememberedWild[]>(saved?.wildMemory ?? [])
  const [specialEncounter, setSpecialEncounter] = useState<{ id: string; uid: string; completed: boolean } | null>(
    saved?.specialEncounter ?? null,
  )
  const playtimeMs = useRef(saved?.playtimeMs ?? 0)
  const [mirrorState, setMirrorState] = useState<MirrorState>(initialMirrorState)
  const [giantState, setGiantState] = useState<GiantState | null>(null)
  const giantStateRef = useRef<GiantState | null>(null)
  giantStateRef.current = giantState
  const saveScheduleRef = useRef(createSaveScheduleState())
  const persistExploration = useCallback((map: ExplorationMap) => {
    if (saveBlocked) return false
    exploration.current = map
    saveScheduleRef.current.dirty = true
    setExplored(map)
    return true
  }, [saveBlocked])

  // Top-level screen state: starts on Title Screen unless QA mode or post-slot reload.
  // Başlatıcı saf kalmalı: StrictMode ilk render'ı iki kez çalıştırır; giriş işareti
  // burada silinirse ikinci çalıştırma onu bulamaz ve oyuncu kapak ekranına geri düşer.
  const [screen, setScreen] = useState<AppScreen>(() => {
    if (initialScreen) {
      if (initialScreen === 'map' && !saved) return 'title'
      return initialScreen
    }
    if (qaActive) return saved ? 'map' : 'starter'
    try {
      const enter = sessionStorage.getItem('pokebattle.enter')
      if (enter === 'map' && saved) return 'map'
      if (enter === 'starter') return 'starter'
    } catch {
      // sessionStorage kapalıysa kapak ekranından devam et.
    }
    return 'title'
  })
  useEffect(() => {
    // Tek seferlik giriş işaretini ekran seçildikten sonra temizle.
    try { sessionStorage.removeItem('pokebattle.enter') } catch { /* ignore */ }
  }, [])
  const playing = screen !== 'starter' && screen !== 'title'

  // Dil, hesap & bulut kayıt durumu
  const { lang: language, setLang: setI18nLang, t } = useI18n()
  const [aboutOpen, setAboutOpen] = useState(false)
  const [cloudUser, setCloudUser] = useState<User | null>(initialCloudUser)
  const { daylight, readCycleMs } = useDaylight(playing, !!cloudUser)
  const [userProfile, setUserProfile] = useState<UserProfile | null>(initialUserProfile)
  const [cloudSlots, setCloudSlots] = useState<CloudSaveSlot[]>(initialCloudSlots)
  const [slotsLoading, setSlotsLoading] = useState(false)
  const [slotsFailed, setSlotsFailed] = useState(false)
  const slotRequest = useRef(0)
  const [activeSlot, setActiveSlot] = useState<SaveSlotNumber>(() => readActiveSlot())
  const cloudRevisionRef = useRef<number | null>((() => {
    try {
      const raw = sessionStorage.getItem('pokebattle.slotRev')
      if (!raw) return null
      const parsed = Number(raw)
      return Number.isInteger(parsed) && parsed >= 1 ? parsed : null
    } catch {
      return null
    }
  })())
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>('idle')
  const [cloudConflict, setCloudConflict] = useState<{ remote: CloudSaveSlot; payload: PersistedRpg; rejected?: string } | null>(null)
  const [resolvingCloud, setResolvingCloud] = useState(false)
  const [resolutionError, setResolutionError] = useState<string | null>(null)
  const blockedChoice = cloudConflict?.rejected ?? (cloudConflict?.remote.saveData
    ? conflictReason(cloudConflict.payload, cloudConflict.remote.saveData) : null)
  const [cloudRejection, setCloudRejection] = useState<{ code: string; flagged: boolean } | null>(null)
  const [dismissedReview, setDismissedReview] = useState<string | null>(null)
  const currentSlot = cloudSlots.find(entry => entry.slot === activeSlot)
  const reviewCode = currentSlot?.isFlagged ? currentSlot.flagReason || 'admin_review' : null
  const noticeCode = cloudRejection?.code ?? (reviewCode !== dismissedReview ? reviewCode : null)
  const [cloudTick, setCloudTick] = useState(0)
  const lastSavedPayloadRef = useRef<PersistedRpg | null>(null)
  const cloudDebounceRef = useRef<number | null>(null)
  const cloudWrite = useRef<Promise<boolean> | null>(null)
  const cloudDirty = useRef(false)
  const economyBusyRef = useRef(false)
  const pushCloudRef = useRef<(() => Promise<boolean>) | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [bannedUserId, setBannedUserId] = useState<string | null>(null)
  const accountBanned = !!cloudUser && bannedUserId === cloudUser.id
  const handleAccountBan = useCallback(() => setBannedUserId(cloudUser?.id ?? null), [cloudUser?.id])
  const [adminRouteOpen, setAdminRouteOpen] = useState(() =>
    typeof window !== 'undefined' && window.location.hash.toLowerCase() === '#admin',
  )
  const { announcements, rates } = useLiveBulletin(!qaActive && !adminRouteOpen)
  const [reopenBulletinTick, setReopenBulletinTick] = useState(0)
  const [bulletinNowMs, setBulletinNowMs] = useState(0)
  useEffect(() => {
    let boundary = 0
    const tick = () => {
      const current = performance.now() + rates.offset
      setBulletinNowMs(current)
      const nextBoundary = announcements
        .flatMap((a) => [Date.parse(a.startsAt), Date.parse(a.endsAt ?? '')])
        .filter((ms) => Number.isFinite(ms) && ms > current)
      window.clearTimeout(boundary)
      if (nextBoundary.length > 0) {
        boundary = window.setTimeout(tick, Math.min(60_000, Math.min(...nextBoundary) - current + 50))
      }
    }
    tick()
    const id = window.setInterval(tick, 15_000)
    return () => {
      window.clearInterval(id)
      window.clearTimeout(boundary)
    }
  }, [announcements, rates.offset, rates.gold, rates.shiny])

  const [playerGifts, setPlayerGifts] = useState<PlayerGift[]>([])
  const activeInGameAnnouncements = useMemo(() => {
    const nowMs = bulletinNowMs || (performance.now() + rates.offset)
    return announcements.filter((a) => {
      if (!a.showInGame) return false
      const phase = getAnnouncementPhase(a, nowMs)
      if (phase === 'expired') return false
      if (phase === 'upcoming' && !a.previewBeforeStart) return false
      return true
    })
  }, [announcements, bulletinNowMs, rates.offset])

  const activeInGameAnnouncementsCount = activeInGameAnnouncements.length

  const activeEventItems = useMemo(() => {
    const nowMs = bulletinNowMs || (performance.now() + rates.offset)
    const byKind = new Map<string, { id: string; kind: Exclude<EventKind,'none'>; multiplier: number; label: string; remainingLabel: string }>()
    for (const ann of activeInGameAnnouncements) {
      if (!ann.eventKind || ann.eventKind === 'none') continue
      const key = ann.targets?.length ? ann.id : ann.eventKind
      if ((ann.multiplier ?? 1) <= 1) continue
      const timing = formatAnnouncementTimingLabel(ann, nowMs, language)
      if (timing.phase !== 'active') continue
      const mult = ann.multiplier ?? 1
      const prev = byKind.get(key)
      if (!prev || mult > prev.multiplier) {
        byKind.set(key, {
          id: ann.id,
          kind: ann.eventKind,
          multiplier: mult,
          label: eventLabel(ann.eventKind, mult, language, ann.targets),
          remainingLabel: timing.label,
        })
      }
    }
    return Array.from(byKind.values())
  }, [activeInGameAnnouncements, bulletinNowMs, rates.offset, language])

  // Telemetri oturumu & Live-Ops duyuru/hediye + gizli #admin yönlendirme
  useEffect(() => {
    telemetry.setDisabled(qaActive)
    if (!qaActive) telemetry.init()
  }, [qaActive])

  useEffect(() => {
    const onHash = () => {
      setAdminRouteOpen(window.location.hash.toLowerCase() === '#admin')
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault()
        setAdminRouteOpen((prev) => {
          const next = !prev
          try {
            if (next) window.history.replaceState(null, '', '#admin')
            else window.history.replaceState(null, '', window.location.pathname + window.location.search)
          } catch { /* ignore */ }
          return next
        })
      }
    }
    window.addEventListener('hashchange', onHash)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('hashchange', onHash)
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  useEffect(() => {
    if (!cloudUser) {
      setIsAdmin(false)
      setBannedUserId(null)
      setPlayerGifts([])
      return
    }
    let alive = true
    void checkAdminAccess().then((res) => {
      if (!alive) return
      setIsAdmin(res.isAdmin)
      if (res.banned !== undefined || res.isAdmin) setBannedUserId(res.banned ? cloudUser.id : null)
    })
    void fetchPlayerGifts(cloudUser.id).then((gifts) => {
      if (alive) setPlayerGifts(gifts)
    })
    return () => { alive = false }
  }, [cloudUser])

  const handleChangeLanguage = useCallback((next: AppLanguage) => {
    setI18nLang(next)
    telemetry.track({ type: 'settings_changed', payload: { setting: 'language', value: next } })
    if (cloudUser) void updateUserProfile(cloudUser.id, { language: next })
  }, [cloudUser, setI18nLang])

  const prevLangRef = useRef(language)
  useEffect(() => {
    if (prevLangRef.current !== language) {
      prevLangRef.current = language
      if (cloudUser) void updateUserProfile(cloudUser.id, { language })
    }
  }, [language, cloudUser])

  const refreshCloudSlots = useCallback(async (userId: string) => {
    const request = ++slotRequest.current
    setSlotsLoading(true)
    try {
      const res = await listCloudSlots(userId)
      if (slotRequest.current !== request) return
      setSlotsFailed(!!res.error)
      if (!res.error) setCloudSlots(res.slots)
    } catch {
      if (slotRequest.current === request) setSlotsFailed(true)
    } finally {
      if (slotRequest.current === request) setSlotsLoading(false)
    }
  }, [])

  useEffect(() => {
    const client = supabase
    if (!client || qaActive) return
    let active = true
    let generation = 0
    const applyUser = async (user: User | null) => {
      if (!active) return
      const request = ++generation
      if (initialCloudUser && initialScreen !== 'title' && user?.id !== initialCloudUser.id) {
        replacingSave.current = true
        onResetSession({ initialScreen: 'title', cloudUser: user })
        return
      }
      setCloudUser(user)
      if (!user) {
        slotRequest.current++
        setSlotsLoading(false)
        setUserProfile(null)
        setCloudSlots([])
        return
      }
      setSlotsLoading(true)
      const prof = await ensureUserProfile(user, undefined, { language })
      if (!active || request !== generation) return
      if (prof) {
        setUserProfile(prof)
        setI18nLang(prof.language)
      }
      await refreshCloudSlots(user.id)
    }
    void client.auth.getSession().then(({ data }) => { if (!generation) void applyUser(data.session?.user ?? null) })
    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      void applyUser(session?.user ?? null)
    })
    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qaActive, refreshCloudSlots])

  // RPG Campaign Persistent State
  const [trainerName, setTrainerName] = useState(saved?.trainerName || 'Eğitmen')
  const [saveId, setSaveId] = useState(saved?.saveId)
  const [avatarSpeciesId, setAvatarSpeciesId] = useState(saved?.avatarSpeciesId || 'charmander')
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false)
  const [currentRegionId, setCurrentRegionId] = useState(saved?.regionId || WORLD_REGIONS[0].id)
  const [playerPos, setPlayerPos] = useState(() => {
    const reg = WORLD_REGIONS.find((r) => r.id === saved?.regionId) || WORLD_REGIONS[0]
    return sanitizePlayerPos(reg, saved?.playerPos)
  })
  const [rpgParty, setRpgParty] = useState<PokemonInstance[]>(saved?.party || [])
  const [pcBox, setPcBox] = useState<PokemonInstance[]>(saved?.pcBox || [])
  const [gacha, setGacha] = useState<GachaState>(() => saved?.gacha ?? (saved ? loadGachaState() : { pulls: 0, pity: 0 }))
  const [gachaHistory, setGachaHistory] = useState<GachaHistoryEntry[]>(() => {
    const fromSave = restoreGachaHistory(saved?.gachaHistory)
    if (fromSave.length > 0) return fromSave
    return saved && !readSaveOwner() && !saved.gachaHistory ? loadLocalGachaHistory() : []
  })
  const [summonOpen, setSummonOpen] = useState(false)
  const dailySummon = useDailySummon(
    playing && !qaActive && !saveBlocked ? saveId : undefined,
    gacha,
    cloudUser?.id ?? null,
  )
  const closeSummon = () => { if (!dailySummon.pending) setSummonOpen(false) }
  const [gachaResult, setGachaResult] = useState<SummonResult | null>(null)
  const [badges, setBadges] = useState<string[]>(saved?.badges || [])
  const [endingSeen, setEndingSeen] = useState(saved?.endingSeen === true)
  const [endingOpen, setEndingOpen] = useState(false)
  const [mastery, setMastery] = useState<MasteryRecord>(() => restoreMastery(saved?.mastery))
  const [watch, setWatch] = useState<WatchState>(() => restoreWatch(saved?.watch))
  const [watchOpen, setWatchOpen] = useState(false)
  const [defeatedNpcIds, setDefeatedNpcIds] = useState<string[]>(saved?.defeatedNpcIds || [])
  const [collectedLoot, setCollectedLoot] = useState<string[]>(() => restoreCollectedLoot(saved?.collectedLoot))
  const [fieldDrops, setFieldDrops] = useState(() => restoreFieldDrops(saved?.fieldDrops))
  const savedFieldRevision = useRef(fieldDrops.revision)
  const fieldTick = useRef<(() => void) | undefined>(undefined)
  const lastGather = useRef<typeof fieldDrops | null>(null)
  const [berries, setBerries] = useState<BerryPouch>(() => restoreBerryPouch(saved?.berries))
  const [campBuff, setCampBuff] = useState<ActiveCampBuff | null>(() => restoreCampBuff(saved?.campBuff))
  const battleMealRef = useRef<CampBuffId | null>(null)
  const consumeBattleMeal = useCallback(() => {
    if (!battleMealRef.current) return
    battleMealRef.current = null
    setCampBuff(prev => consumeCampBuff(prev))
  }, [])
  const [fishingChain, setFishingChain] = useState<number>(0)
  const [fishingBestChain, setFishingBestChain] = useState<number>(() => saved?.fishingBestChain ?? 0)
  const [eggs, setEggs] = useState<MysteryEgg[]>(() => restoreEggs(saved?.eggs))
  const [eggsHatched, setEggsHatched] = useState<number>(() => saved?.eggsHatched ?? 0)
  const [outbreakProgress, setOutbreakProgress] = useState<OutbreakProgress | null>(() => restoreOutbreakProgress(saved?.outbreakProgress))
  const [outbreakTick, setOutbreakTick] = useState(0)
  const outbreakResolvedRef = useRef(false)
  const [roamingLegend, setRoamingLegend] = useState<RoamingLegendState | null>(() => restoreRoamingLegend(saved?.roamingLegend))
  const [tower, setTower] = useState<ApexTowerState>(() => restoreTowerState(saved?.tower))
  const [towerOpen, setTowerOpen] = useState(false)
  const [towerPendingRelic, setTowerPendingRelic] = useState(false)
  const [trainerCardOpen, setTrainerCardOpen] = useState(false)
  const [research, setResearch] = useState<ResearchRecord>(() => restoreResearch(saved?.research))
  const [claimedSecretShrines, setClaimedSecretShrines] = useState<string[]>(() => restoreClaimedSecretShrines(saved?.claimedSecretShrines))
  const [teamPresets, setTeamPresets] = useState<TeamPreset[]>(() => restoreTeamPresets(saved?.teamPresets, 4))
  const [winStreak, setWinStreak] = useState<number>(() => saved?.winStreak ?? 0)
  const [claimedMilestones, setClaimedMilestones] = useState<string[]>(() => restoreClaimedMilestones(saved?.claimedMilestones))
  const [trainerProfile, setTrainerProfile] = useState<TrainerProfilePrefs>(() => restoreTrainerProfile(saved?.trainerProfile))
  const [lastUsedBall, setLastUsedBall] = useState<'pokeball' | 'greatball' | 'ultraball'>('pokeball')
  const leaveBattleRef = useRef<() => void>(() => {})
  const [arenaTerrain, setArenaTerrain] = useState<ArenaTerrainState | null>(null)
  const arenaTerrainRef = useRef<ArenaTerrainState | null>(null)
  arenaTerrainRef.current = arenaTerrain
  const [hatchedResult, setHatchedResult] = useState<HatchedEggResult | null>(null)
  const [bondComboUsed, setBondComboUsed] = useState(false)
  const [bondComboArmed, setBondComboArmed] = useState(false)
  const [activeBondCameo, setActiveBondCameo] = useState<BondComboPlan | null>(null)
  const bondComboArmedRef = useRef(false)
  bondComboArmedRef.current = bondComboArmed
  const [inventory, setInventory] = useState<InventoryState>(saved?.inventory || INITIAL_INVENTORY)
  const [pokedexDiscovery, setPokedexDiscovery] = useState<Record<string, PokedexDiscoveryStatus>>(
    saved?.pokedex || {},
  )
  const [mapBanner, setMapBanner] = useState('')
  useEffect(() => {
    if (screen !== 'map' || !mapBanner) return
    const timer = window.setTimeout(() => setMapBanner(''), 3800)
    return () => window.clearTimeout(timer)
  }, [mapBanner, screen])
  useEffect(() => { if (mapBanner) announce(mapBanner) }, [mapBanner])
  const saveWarning = saveError === 'fieldChanged' ? t('error.fieldChanged') : t('error.saveFailed')
  useEffect(() => {
    if (saveError) announce(saveWarning)
  }, [saveError, saveWarning])
  const [rpgEncounter, setRpgEncounter] = useState<RpgEncounterContext | null>(null)
  const [shrineArrival, setShrineArrival] = useState<PokemonInstance | null>(null)
  const finishArrival = useCallback(() => setShrineArrival(null), [])
  const encounterLocked = useRef(false)
  const startingParty = useRef(rpgParty)
  const startingStock = useRef(inventory)
  const startingShieldTotal = useRef(0)
  const playerShieldLost = useRef(false)
  const lastLogId = useRef('')
  const spent = useRef<Spent>({})
  const settled = useRef(false)
  const awardingExp = useRef(false)
  const encounterShinyOddsRef = useRef<ShinyOddsBreakdown | null>(null)
  const defeatMessage = useRef('')
  const [rematchHints, setRematchHints] = useState<Record<string, string>>({})
  const [lastCamp, setLastCamp] = useState(saved?.lastCamp)
  const [tipsHidden, setTipsHidden] = useState(saved?.tipsHidden === true)
  const [wildProgress, setWildProgress] = useState<'start' | 'seen' | 'caught'>(() =>
    saved?.wildProgress ?? (saved && (saved.party.length > 1 || saved.pcBox.length || saved.defeatedNpcIds.length) ? 'caught'
      : saved && Object.keys(saved.pokedex).length > 1 ? 'seen' : 'start'))
  const [seasons, setSeasons] = useState<RegionSeasons>(saved?.seasons ?? {})
  const [seasonRegion, setSeasonRegion] = useState<string | null>(null)
  const [seasonReport, setSeasonReport] = useState<SeasonReport | null>(null)
  const participants = useRef(new Set<string>())
  const [bagModalMode, setBagModalMode] = useState<'bag' | 'shop' | 'battle-catch' | null>(null)
  const [inspectedRpgUid, setInspectedRpgUid] = useState<string | null>(null)
  const [guideOpen, setGuideOpen] = useState(false)
  const [evoCeremony, setEvoCeremony] = useState<{ from: PokemonInstance; to: PokemonInstance } | null>(
    null,
  )
  const [manualChoice, setEvoChoice] = useState<{ mon: PokemonInstance; options: PokemonTemplate[] } | null>(null)
  const [evoCost, setEvoCost] = useState<{ mon: PokemonInstance; options: PokemonTemplate[] } | null>(null)
  const [megaPreviewOpen, setMegaPreviewOpen] = useState(false)
  const [megaChoiceOpen, setMegaChoiceOpen] = useState(false)
  const [levelUpSummary, setLevelUpSummary] = useState<LevelUpEntry[] | null>(null)

  const [pendingEvolutions, setPendingEvolutions] = useState<string[]>([])
  const choiceTarget = rpgParty.find(m => m.uid === pendingEvolutions[0])
  const evoChoice = manualChoice ?? (!levelUpSummary && !evoCeremony && choiceTarget
    ? { mon: choiceTarget, options: (choiceTarget.evos ?? []).map(id => findPokedexTemplate(id)).filter((t): t is PokemonTemplate => !!t) }
    : null)
  const dismissChoice = () => {
    if (manualChoice) setEvoChoice(null)
    else if (choiceTarget) setPendingEvolutions(queue => queue.filter(uid => uid !== choiceTarget.uid))
  }

  const currentRegion = useMemo(() => {
    const region = WORLD_REGIONS.find(r => r.id === currentRegionId) ?? WORLD_REGIONS[0]
    if (region.order === WORLD_REGIONS.length && badges.includes(region.badgeId)) {
      return { ...region, levelRange: [region.levelRange[0], 100] as [number, number] }
    }
    return region
  }, [currentRegionId, badges])

  const pickups = useMemo(() => fieldItems(fieldDrops, currentRegion.id, language === 'en'), [fieldDrops, currentRegion.id, language])
  const pickupTiles = useMemo(() => [...pickups.bushes, ...pickups.loot], [pickups])

  const journeyDone = useMemo(() => journeyComplete(journal, badges), [journal, badges])
  const ending = useMemo(() => endingOpen ? endingSummary({
    journal, badges, pokedex: pokedexDiscovery, party: rpgParty, pcBox,
    playtimeMs: playtimeMs.current, explored, trainerName,
  }) : null, [endingOpen, journal, badges, pokedexDiscovery, rpgParty, pcBox, explored, trainerName])

  const changeRegion = useCallback((nextId: string) => {
    if (nextId === currentRegionId) return
    setEventSteps(0)
    setTrail(null)
  }, [currentRegionId, setEventSteps])

  const travelToRegion = useCallback((rid: string, via?: 'portal' | 'back_portal') => {
    if (via !== 'portal' && via !== 'back_portal') {
      setMapBanner('Bölgeler arası geçiş yalnız haritadaki Warp geçitlerinden yapılabilir.')
      return
    }
    const reg = WORLD_REGIONS.find((r) => r.id === rid)
    if (!reg || reg.id === currentRegion.id) return
    if (via === 'portal') {
      const gate = regionGate(currentRegion, badges)
      if (!gate.unlocked) {
        setMapBanner('Geçit kilitli · ' + gate.requirement)
        return
      }
      if (gate.next?.id !== reg.id) return
    } else if (reg.order !== currentRegion.order - 1) {
      return
    }
    const fromRegion = currentRegion.id
    changeRegion(reg.id)
    setCurrentRegionId(reg.id)
    setPlayerPos(reg.spawn)
    setMapBanner(`${reg.name} · Vahşi Lv.${reg.levelRange[0]}–${reg.levelRange[1]}`)
    soundEngine.playSendOut()
    telemetry.track({
      type: 'region_travel',
      regionId: reg.id,
      payload: { fromRegion, toRegion: reg.id, via },
    })
  }, [badges, changeRegion, currentRegion])

  const recordEvent = useCallback((event: 'shields' | 'copies' | 'parts' | 'trails' | 'close') => {
    if (badges.includes(currentRegion.badgeId) ||
      currentRegion.npcs.some(npc => npc.role === 'boss' && defeatedNpcIds.includes(npc.id))) return
    setSeasons(prev => recordSeasonEvent(prev, currentRegion.id, event))
  }, [badges, currentRegion, defeatedNpcIds])

  const previousPeriod = useRef(daylight.period)
  useEffect(() => {
    const ended = previousPeriod.current
    previousPeriod.current = daylight.period
    if (ended === daylight.period || screen !== 'map') return
    const now = Date.now()
    setWildMemory(list => list.map(entry => {
      const period = activity(entry.speciesId)
      return (period === 'both' || period === ended) && returnEligible(entry, now, currentRegion.id).eligible
        ? missPeriod(entry) : entry
    }))
  }, [daylight.period, screen, currentRegion.id])

  // Olay kapanınca bir oyun günü bekleme başlar; aynı anda tek olay yaşar.
  const handleEventClosed = useCallback((at: number) => {
    lastEventClosedAt.current = at
    naturalEventRef.current = null
    setNaturalEvent(null)
  }, [])

  // QA tohumlaması yalnız ?qa=1&plan4=1 ile ve yalnız geliştirmede çalışır.
  useEffect(() => {
    if (!qaActive || !qa.has('plan4')) return
    // Ölçüm için olay sayacı tohumlanır; yalnız bu oturumda geçerli.
    const seedSteps = Number(qa.get('qaEventSteps') ?? 0)
    if (seedSteps > 0) setEventSteps(seedSteps)
    const planned = planTrail(currentRegion, currentRegion.spawn, { now: Date.now(), length: 3 })
    if (planned) setTrail(planned)
    const now = Date.now()
    const spots = planned?.steps ?? [{ x: currentRegion.spawn.x + 1, y: currentRegion.spawn.y }]
    setWorldMarks([
      { id: 'qa-fire', regionId: currentRegion.id, x: spots[0].x, y: spots[0].y, kind: 'fire', createdAt: now, expiresAt: now + 120_000, sourceUid: 'qa' },
      { id: 'qa-ice', regionId: currentRegion.id, x: spots[1]?.x ?? spots[0].x, y: spots[1]?.y ?? spots[0].y, kind: 'ice', createdAt: now + 1, expiresAt: now + 120_000, sourceUid: 'qa' },
    ])
    const profile = eventProfile(currentRegion.id)
    if (profile && qa.has('qaEvent') && !qaEventSeeded.current) {
      qaEventSeeded.current = true
      const seeded = startEvent(currentRegion.id, profile.kind, profile.kind === 'giant' ? 'skarmory' : 'eevee', 'qa-event', now, 24, 0.05)
      naturalEventRef.current = seeded
      setNaturalEvent(seeded)
      setSpecialKind(profile.kind)
    }
  }, [currentRegion, qaActive, qa, setEventSteps])

  const lastCriticalRefs = useRef<readonly unknown[]>([])

  // Persist RPG Save automatically
  useEffect(() => {
    if (!playing || !rpgParty.length || saveBlocked || cloudConflict) return
    // QA oturumu gerçek kaydı hiç yazmaz; ölçüm parametreleri kalıcı duruma sızmaz.
    if (qaActive) return
    const payload: PersistedRpg = {
      schemaVersion: SAVE_SCHEMA_VERSION,
      saveId,
      trainerName,
      avatarSpeciesId,
      regionId: currentRegionId,
      playerPos,
      lastCamp,
      seasons,
      wildProgress,
      tipsHidden,
      party: rpgParty,
      pcBox,
      badges,
      defeatedNpcIds,
      collectedLoot,
      fieldDrops,
      inventory,
      pokedex: pokedexDiscovery,
      trail,
      traces,
      worldMarks,
      stories,
      journal,
      naturalEvent,
      eventSteps: eventSteps.current,
      lastEventClosedAt: lastEventClosedAt.current,
      specialKind,
      wildMemory,
      playtimeMs: playtimeMs.current,
      specialEncounter,
      gacha,
      gachaHistory,
      endingSeen,
      mastery,
      watch,
      berries,
      campBuff,
      fishingBestChain,
      eggs,
      eggsHatched,
      outbreakProgress,
      roamingLegend,
      tower,
      research,
      claimedSecretShrines,
      teamPresets,
      winStreak,
      claimedMilestones,
      trainerProfile,
    }
    const save = (update?: SaveUpdate) => {
      if (awardingExp.current || replacingSave.current || (encounterLocked.current && busyRef.current && !settled.current)) return false
      try {
        const previous = localStorage.getItem(SAVE_KEY)
        const daily = update && 'gacha' in update ? update.gacha : null
        // Eski sekme, diğer sekmenin günlük ödülünü veya toplama zamanını geri alamaz.
        const disk = previous ? JSON.parse(previous) as PersistedRpg : null
        const diskClaim = disk?.gacha?.lastDailyDate
        const owner = readSaveOwner()
        const previousWrite = lastSavedPayloadRef.current ?? saved
        if ((cloudUser?.id ?? null) !== owner || (cloudUser && (readActiveSlot() !== activeSlot ||
            (previousWrite?.saveId === saveId && previousWrite?.cloudWriteId !== disk?.cloudWriteId)))) {
          setSaveError('fieldChanged')
          return false
        }
        if ((disk?.fieldDrops?.revision ?? 0) > savedFieldRevision.current) {
          setSaveError('fieldChanged')
          return false
        }
        if ((disk?.saveId && disk.saveId !== saveId) ||
          (diskClaim && Date.parse(diskClaim) > Date.parse(gacha.lastDailyDate ?? '1970-01-01'))) {
          setSaveError(true)
          return false
        }
        const map = exploration.current ?? explored
        const fullPayload: PersistedRpg = { ...payload, ...update, exploration: map ?? undefined, playtimeMs: playtimeMs.current }
        if (cloudUser) fullPayload.cloudWriteId = crypto.getRandomValues(new Uint32Array(3)).join('-')
        localStorage.setItem(SAVE_KEY, JSON.stringify(fullPayload))
        savedFieldRevision.current = fullPayload.fieldDrops?.revision ?? 0
        lastSavedPayloadRef.current = fullPayload
        if (cloudUser) {
          cloudDirty.current = true
          markPendingSave(saveId, cloudRevisionRef.current)
          setCloudTick((t) => t + 1)
        }
        if (previous) setSnapshots(pushSnapshot(previous))
        // Eski okuyucular için kopyalar ancak ana kayıt başarılı olduğunda güncellenir.
        saveGachaState(daily ?? gacha)
        saveLocalGachaHistory((update && 'gachaHistory' in update && update.gachaHistory) ? update.gachaHistory : gachaHistory)
        if (map) saveExploration(map)
        setSaveError(false)
        return true
      } catch {
        setSaveError(true)
        return false
      }
    }
    // Kritik ilerleme (envanter, rozet, gacha, görev tamamlanması/ödülü, savaş, bölge vb.) değiştiyse 400ms'de yaz;
    // rutin yürüyüş adımları (playerPos, journal.steps, exploration) 900ms + idle (max 1800ms) ile kare bütçesini korur.
    const journalCriticalSig = `${journal.tracked ?? ''};${Object.keys(journal.declined).length};`
      + Object.keys(journal.charges).sort().map(k => `${k}:${journal.charges[k].wins}`).join('|') + ';'
      + Object.keys(journal.entries).sort().map(k => {
        const e = journal.entries[k]
        return `${k}:${e.path}:${e.finished ? 1 : 0}:${e.claimed ? 1 : 0}:${e.won ? 1 : 0}`
      }).join('|')
    const eggsCriticalSig = eggs.map(e => `${e.id}:${e.stepsDone >= e.stepsRequired ? 1 : 0}`).join('|')
    const criticalRefs = [
      rpgParty, pcBox, inventory, badges, gacha, gachaHistory, defeatedNpcIds,
      collectedLoot, fieldDrops, berries, eggsCriticalSig, eggsHatched, journal.partner, journalCriticalSig, stories,
      pokedexDiscovery, worldMarks, research, tower, currentRegionId, trainerName,
      endingSeen, claimedSecretShrines, claimedMilestones, mastery, watch,
      outbreakProgress, roamingLegend, teamPresets, winStreak, trainerProfile,
    ]
    const criticalChanged = criticalRefs.length !== lastCriticalRefs.current.length
      || criticalRefs.some((val, i) => val !== lastCriticalRefs.current[i])
    lastCriticalRefs.current = criticalRefs

    const env: SaveSchedulerEnv = {
      now: () => Date.now(),
      setTimeout: (fn, ms) => window.setTimeout(fn, ms),
      clearTimeout: (id) => window.clearTimeout(id as unknown as number),
      requestIdleCallback: typeof window.requestIdleCallback === 'function'
        ? (fn, opts) => window.requestIdleCallback(fn, opts)
        : undefined,
      cancelIdleCallback: typeof window.cancelIdleCallback === 'function'
        ? (id) => window.cancelIdleCallback(id)
        : undefined,
    }
    const sched = saveScheduleRef.current
    scheduleSave(sched, env, criticalChanged, () => save())
    flushSave.current = update => commitScheduledSave(sched, env, () => save(update))
    if (lastParty.current !== rpgParty) {
      lastParty.current = rpgParty
      flushSave.current()
    }
    const flushOnLeave = () => {
      flushSaveOnLeave(
        sched,
        env,
        () => save(),
        () => cloudDirty.current && !!cloudUser && !economyBusyRef.current,
        () => { void pushCloudRef.current?.() },
      )
    }
    const saveOnHide = () => {
      if (document.hidden) flushOnLeave()
    }
    document.addEventListener('visibilitychange', saveOnHide)
    window.addEventListener('pagehide', flushOnLeave)
    window.addEventListener('beforeunload', flushOnLeave)
    return () => {
      cancelPendingSave(sched, env)
      flushSave.current = null
      document.removeEventListener('visibilitychange', saveOnHide)
      window.removeEventListener('pagehide', flushOnLeave)
      window.removeEventListener('beforeunload', flushOnLeave)
    }
  }, [
    playing,
    explored,
    saveId,
    cloudUser,
    activeSlot,
    cloudConflict,
    saved,
    saveBlocked,
    badges,
    currentRegionId,
    defeatedNpcIds,
    collectedLoot,
    fieldDrops,
    berries,
    campBuff,
    fishingBestChain,
    eggs,
    eggsHatched,
    outbreakProgress,
    roamingLegend,
    tower,
    research,
    claimedSecretShrines,
    teamPresets,
    winStreak,
    claimedMilestones,
    trainerProfile,
    inventory,
    pcBox,
    playerPos,
    lastCamp,
    seasons,
    wildProgress,
    tipsHidden,
    pokedexDiscovery,
    rpgParty,
    trainerName,
    avatarSpeciesId,
    trail,
    traces,
    worldMarks,
    stories,
    journal,
    naturalEvent,
    specialKind,
    wildMemory,
    specialEncounter,
    qaActive,
    gacha,
    gachaHistory,
    endingSeen,
    mastery,
    watch,
  ])

  useEffect(() => {
    if (screen !== 'map' || saveBlocked) return
    const tick = () => {
      const now = Date.now()
      const avoid: GridPoint[] = activeMarks(worldMarks, now, currentRegion.id)
      for (const path of [trail, naturalEvent?.route]) {
        if (path?.regionId === currentRegion.id && path.expiresAt > now) avoid.push(...path.steps)
      }
      const next = refreshDrops(fieldDrops, currentRegion, playtimeMs.current, playerPos, collectedLoot, avoid)
      if (next !== fieldDrops) setFieldDrops(next)
    }
    tick()
    fieldTick.current = tick
    return () => { fieldTick.current = undefined }
  }, [screen, saveBlocked, currentRegion, playerPos, fieldDrops, collectedLoot, worldMarks, trail, naturalEvent])

  // Oynanan süre yalnız görünür sekmede birikir; kayda yazılır ve F5 sonrası korunur.
  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => {
      if (!document.hidden) {
        playtimeMs.current += 1000
        fieldTick.current?.()
      }
    }, 1000)
    return () => window.clearInterval(timer)
  }, [playing])

  const handleRestoreSnapshot = useCallback((id: string) => {
    if (cloudUser) {
      setMapBanner(t('settings.rankedImportLocked'))
      return
    }
    if (!window.confirm('Bu yedeğe dönülsün mü? Mevcut ilerleme yeni bir anlık görüntü olarak saklanır.')) return
    const raw = loadSnapshots().find(item => item.id === id)?.raw
    const replacement = raw && prepareReplacement(raw)
    if (!replacement || qaActive || (flushSave.current && !flushSave.current())) { setSaveError(true); return }
    try {
      const current = localStorage.getItem(SAVE_KEY)
      if (current) pushSnapshot(current, { minGapMs: 0 })
      localStorage.setItem(SAVE_KEY, replacement)
      replacingSave.current = true
      window.location.reload()
    } catch { setSaveError(true) }
  }, [cloudUser, qaActive, t])

  const handleExportSave = useCallback(() => {
    try {
      if (flushSave.current && !flushSave.current()) return null
      const raw = localStorage.getItem(SAVE_KEY)
      return raw ? exportSaveCode(raw) : null
    } catch {
      return null
    }
  }, [])

  const handleExportSaveJson = useCallback(() => {
    try {
      if (flushSave.current && !flushSave.current()) return null
      const raw = localStorage.getItem(SAVE_KEY)
      const exploration = readExploration() ?? undefined
      return raw ? exportSaveJson(raw, { exploration }) : null
    } catch {
      return null
    }
  }, [readExploration])

  const handleImportSaveJson = useCallback((text: string) => {
    if (cloudUser) return t('settings.rankedImportLocked')
    if (readSaveOwner() && hasPendingSave()) return t('cloud.localPending')
    const pkg = importSaveJson(text)
    if (qaActive) return 'Test oturumunda kayıt yüklenemez.'
    const replacement = pkg && prepareReplacement(pkg.save, pkg.exploration)
    if (!replacement) return 'Dosya okunamadı. Geçerli bir PokéBattle JSON yedeği seç.'
    if (!window.confirm('Bu dosya mevcut kaydın üzerine yazılsın mı?')) return null
    if (flushSave.current && !flushSave.current()) return 'Mevcut ilerleme kaydedilemedi.'
    try {
      const current = localStorage.getItem(SAVE_KEY)
      if (current) pushSnapshot(current, { minGapMs: 0 })
      localStorage.setItem(SAVE_KEY, replacement)
      replacingSave.current = true
      window.location.reload()
      return null
    } catch {
      return 'Kayıt yazılamadı.'
    }
  }, [cloudUser, qaActive, t])

  const handleImportSave = useCallback((code: string) => {
    if (cloudUser) return t('settings.rankedImportLocked')
    if (readSaveOwner() && hasPendingSave()) return t('cloud.localPending')
    const pkg = importSavePackage(code)
    if (qaActive) return 'Test oturumunda kayıt yüklenemez.'
    const replacement = pkg && prepareReplacement(pkg.save, pkg.exploration)
    if (!replacement) return 'Kod okunamadı. Yedek kodunu eksiksiz yapıştır.'
    if (!window.confirm('Bu kod mevcut kaydın üzerine yazılsın mı?')) return null
    if (flushSave.current && !flushSave.current()) return 'Mevcut ilerleme kaydedilemedi.'
    try {
      const current = localStorage.getItem(SAVE_KEY)
      if (current) pushSnapshot(current, { minGapMs: 0 })
      localStorage.setItem(SAVE_KEY, replacement)
      replacingSave.current = true
      window.location.reload()
      return null
    } catch {
      return 'Kayıt yazılamadı.'
    }
  }, [cloudUser, qaActive, t])

  // Battle Arena State
  const [difficulty, setDifficulty] = useState<BotDifficulty>('Easy')
  const [gameMode, setGameMode] = useState<GameMode>('tactical')
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    try { return localStorage.getItem('pokebattle.theme') === 'cyber' ? 'cyber' : 'pastel' }
    catch { return 'pastel' }
  })
  useEffect(() => {
    try { localStorage.setItem('pokebattle.theme', themeMode) }
    catch { /* Depolama kapalıysa tercih bu oturumda geçerli. */ }
  }, [themeMode])
  const themeSwitchTimer = useRef(0)
  const [screenFx, setScreenFx] = useState<{ kind: 'to-battle' | 'to-map'; key: number; blockInput: boolean } | null>(null)
  const [fleeFx, setFleeFx] = useState(false)
  const [opponent, setOpponent] = useState<OpponentPreset>(OPPONENT_PRESETS[0])
  const [playerTemplates, setPlayerTemplates] = useState<PokemonTemplate[]>(DEFAULT_PLAYER_TEAM)

  const [playerTeam, setPlayerTeam] = useState<PokemonInstance[]>(() =>
    instantiateTeam(DEFAULT_PLAYER_TEAM, false),
  )
  const [foeTeam, setFoeTeam] = useState<PokemonInstance[]>(() =>
    instantiateTeam(OPPONENT_PRESETS[0].team, true),
  )
  const [playerActiveIndex, setPlayerActiveIndex] = useState(0)
  const [foeActiveIndex, setFoeActiveIndex] = useState(0)

  const [turn, setTurn] = useState(1)
  const [rating, setRating] = useState(1078)
  const [phase, setPhase] = useState<BattlePhase>('IDLE')
  const [capturedBall, setCapturedBall] = useState<BallType | null>(null)
  const [catchSummary, setCatchSummary] = useState('')
  const [battleOutcome, setBattleOutcome] = useState<BattleOutcomeReport | null>(null)
  const [switchMode, setSwitchMode] = useState(false)
  const [logOpen, setLogOpen] = useState(false)
  const [promptText, setPromptText] = useState('Ne yapacaksın?')

  // Tactical 2.0 States
  const [stance, setStance] = useState<StanceType>('assault')
  const [weather, setWeather] = useState<WeatherBiome>('clear')
  const [resonance, setResonance] = useState<ResonanceState>({ lastType: null, comboCount: 0 })
  const [hoveredMoveIdx, setHoveredMoveIdx] = useState<number | null>(null)
  const [transfer, setTransfer] = useState<{ turn: number; uid: string } | null>(null)
  const [shieldBreakBanner, setShieldBreakBanner] = useState('')

  // Gauntlet Mode
  const [gauntletRound, setGauntletRound] = useState<number | null>(null)
  const [gauntletRelics, setGauntletRelics] = useState<RelicDefinition[]>([])
  const [gauntletDraftOpen, setGauntletDraftOpen] = useState(false)

  // Hazards & Overdrive
  // Both actions of a turn must see traps placed or cleared by the first action.
  const rocks = useRef({ player: false, foe: false })
  const { player: playerHasRocks, foe: foeHasRocks } = rocks.current
  const [overdriveCharge, setOverdriveCharge] = useState(0)
  const [overdriveActive, setOverdriveActive] = useState(false)

  // Timer & Audio
  const [soundEnabled, setSoundEnabled] = useState(() => soundEngine.enabled)
  const [volumes, setVolumes] = useState<AudioVolumes>(() => soundEngine.getVolumes())
  const [vfxQuality, setVfxQualityState] = useState<VfxQuality>(() => getVfxQuality())

  const handleCycleVfxQuality = (quality: VfxQuality) => {
    setVfxQuality(quality)
    setVfxQualityState(quality)
    soundEngine.playClick()
  }

  // VFX olay kataloğu
  const [vfxEvents, setVfxEvents] = useState<VfxEvent[]>([])
  const vfxSeq = useRef(0)
  const emitVfx = useCallback(
    (kind: VfxKind, side: VfxSide, extra: Parameters<typeof makeVfxEvent>[3] = {}) => {
      const event = makeVfxEvent(kind, side, ++vfxSeq.current, extra)
      setVfxEvents((prev) => [
        ...prev.filter((item) => event.startedAt - item.startedAt < item.duration + 400),
        event,
      ])
    },
    [],
  )

  // Modals
  const [inspectedMove, setInspectedMove] = useState<MoveInstance | null>(null)
  const [replayOpen, setReplayOpen] = useState(false)
  const [inspectedMon, setInspectedMon] = useState<{ mon: PokemonInstance; isFoe: boolean } | null>(
    null,
  )
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [arenaOpen, setArenaOpen] = useState(false)
  const [pokedexOpen, setPokedexOpen] = useState(false)
  const [compareCatch, setCompareCatch] = useState(false)
  const closePokedex = () => {
    setPokedexOpen(false)
    setCompareCatch(false)
  }

  const busyRef = useRef(false)
  const awakenHoldTimer = useRef<number | null>(null)
  const awakenHoldFired = useRef(false)
  const awakenKeyActive = useRef(false)
  const finishDefeatRef = useRef<(currentTurn: number, finalTeam: PokemonInstance[]) => void>(() => {})
  const [battleMode, setBattleMode] = useState<GameMode>(gameMode)
  const tacticalMode = (screen === 'rpg-battle' ? battleMode : gameMode) === 'tactical'
  const relicIds = useMemo(() => screen === 'free-arena' && gauntletRound !== null
    ? gauntletRelics.map(r => r.id) : [], [gauntletRelics, gauntletRound, screen])
  const modalOpen = !!(megaChoiceOpen || shrineArrival || logOpen || guideOpen || arenaOpen || settingsOpen || gauntletDraftOpen || pokedexOpen || summonOpen ||
    bagModalMode || inspectedMove || inspectedMon || inspectedRpgUid || evoCost || evoChoice || evoCeremony || levelUpSummary || seasonRegion ||
    endingOpen || watchOpen || towerOpen || trainerCardOpen || hatchedResult || avatarPickerOpen || aboutOpen || cloudConflict)
  useMenuLayer(aboutOpen, () => setAboutOpen(false))
  useMenuLayer(logOpen, () => setLogOpen(false), '.battle-side.show-log')
  useMenuLayer(megaChoiceOpen, () => setMegaChoiceOpen(false))
  useMenuLayer(!!inspectedRpgUid, () => setInspectedRpgUid(null))
  useMenuLayer(!!levelUpSummary, () => setLevelUpSummary(null))
  useMenuLayer(!!evoCost, () => setEvoCost(null))
  useMenuLayer(!!evoChoice, dismissChoice)
  useMenuLayer(!!evoCeremony && !levelUpSummary, () => setEvoCeremony(null))
  useMenuLayer(!!bagModalMode, () => setBagModalMode(null))
  useMenuLayer(summonOpen, closeSummon)
  useMenuLayer(!!inspectedMon, () => setInspectedMon(null))
  useMenuLayer(!!inspectedMove, () => setInspectedMove(null))
  useMenuLayer(gauntletDraftOpen, () => setGauntletDraftOpen(false))
  useMenuLayer(guideOpen, () => setGuideOpen(false))
  useMenuLayer(settingsOpen, () => setSettingsOpen(false))
  useMenuLayer(arenaOpen, () => setArenaOpen(false))
  useMenuLayer(pokedexOpen, closePokedex)
  useMenuLayer(towerOpen, () => setTowerOpen(false))
  useMenuLayer(trainerCardOpen, () => setTrainerCardOpen(false))
  useMenuLayer(!!hatchedResult, () => setHatchedResult(null))
  useMenuLayer(avatarPickerOpen, () => setAvatarPickerOpen(false))
  useEffect(() => {
    if (screen !== 'map' || !journeyDone || endingSeen || endingOpen || modalOpen) return
    setEndingSeen(true)
    setEndingOpen(true)
  }, [screen, journeyDone, endingSeen, endingOpen, modalOpen])
  const isRpgBattle = screen === 'rpg-battle'

  // Savaşa ait paneller savaştan çıkınca kapanır; haritada ekranı kilitlemesin.
  useEffect(() => {
    if (screen === 'rpg-battle' || screen === 'free-arena') return
    setInspectedMove(null)
    setInspectedMon(null)
    setReplayOpen(false)
  }, [screen])

  const playerActive = playerTeam[playerActiveIndex] || playerTeam[0]
  const wildActive = isRpgBattle && rpgEncounter?.kind === 'wild' && phase !== 'VICTORY' && phase !== 'DEFEAT'
  const giantSpecies = foeTeam[foeActiveIndex]?.preMega?.speciesId ?? foeTeam[foeActiveIndex]?.speciesId ?? ''
  const giantOn = wildActive && specialKind === 'giant' && giantEligible(giantSpecies)
  const mirrorOn = wildActive && (specialKind === 'mirror' || (giantOn && currentRegion.id === 'obsidian-mines'))

  useEffect(() => {
    if (!mirrorOn) {
      setMirrorState(initialMirrorState())
      return
    }
    setMirrorState((prev) => {
      if (turn === 1) return announceMirror(prev, turn)
      return openWindow(prev, turn)
    })
  }, [mirrorOn, turn])

  useEffect(() => {
    const foe = foeTeam[foeActiveIndex]
    if (!giantOn || !foe) {
      setGiantState(null)
      return
    }
    setGiantState((prev) => {
      const base = prev?.uid === foe.uid ? prev : initialGiantState(foe.uid, giantSpecies, foe.shield)
      if (base.target === 'wing' && (base.preparation !== 'announced' || preparationResolves(base, turn))) {
        return { ...base, target: 'body' }
      }
      if (base.preparation !== 'none') return base
      const move = prepareGiantMove(foe.moves)
      return move ? announcePreparation(base, move.id, turn) : base
    })
  }, [giantOn, giantSpecies, foeTeam, foeActiveIndex, turn])

  const battleMoves = useMemo(() => playerActive?.moves.some(m => !moveUnavailable(m, playerActive.hasActed)) ? playerActive.moves : [struggle], [playerActive])
  const mirrorEligibleIds = useMemo(
    () => new Set(battleMoves.filter((m) => mirrorEligible(m).ok).map((m) => m.id)),
    [battleMoves],
  )
  const megaPreview = useMemo(() => {
    if (!playerActive) return null
    const mega = awakenMonster(playerActive)
    if (!mega?.baseStats) return null
    const y = mega.speciesId.endsWith('megax') ? awakenMonster(playerActive, 'y') : null
    const after = statsAtLevel(mega.baseStats, playerActive.level, playerActive.ivs)
    const rows = [
      { key: 'hp', label: 'HP', before: playerActive.maxHp, after: after.maxHp },
      { key: 'atk', label: 'Atk', before: playerActive.stats.atk, after: after.stats.atk },
      { key: 'def', label: 'Def', before: playerActive.stats.def, after: after.stats.def },
      { key: 'spa', label: 'SpA', before: playerActive.stats.spa, after: after.stats.spa },
      { key: 'spd', label: 'SpD', before: playerActive.stats.spd, after: after.stats.spd },
      { key: 'spe', label: 'Spe', before: playerActive.stats.spe, after: after.stats.spe },
    ]
    return {
      name: playerActive.name,
      megaName: mega.name,
      choices: y ? { x: mega, y } : null,
      turns: MEGA_TURNS,
      rows,
      bstBefore: rows.reduce((sum, row) => sum + row.before, 0),
      bstAfter: rows.reduce((sum, row) => sum + row.after, 0),
    }
  }, [playerActive])
  const foeActive = foeTeam[foeActiveIndex] || foeTeam[0]
  const playerUid = playerActive?.uid
  const giantPlan = useMemo(() => giantMovePlan(giantOn ? giantState : null, foeActive?.moves ?? [], turn),
    [giantOn, giantState, foeActive, turn])
  const reflectedMove = useMemo(() => {
    const move = mirrorOn && mirrorState.phase === 'copied' && mirrorState.moveId ? getMoveById(mirrorState.moveId) : null
    return move ? { ...move, pp: 1, maxPp: 1 } as MoveInstance : null
  }, [mirrorOn, mirrorState])
  const announcedMove = reflectedMove ?? giantPlan.forced
  useEffect(() => () => {
    if (awakenHoldTimer.current !== null) window.clearTimeout(awakenHoldTimer.current)
  }, [])
  useEffect(() => {
    setMegaPreviewOpen(false)
    setMegaChoiceOpen(false)
    if (screen !== 'rpg-battle' && screen !== 'free-arena') releaseAllParticlePools()
  }, [playerUid, screen])
  const hasAttackBoost = (playerActive?.stages.atk ?? 0) > 0 || (playerActive?.stages.spa ?? 0) > 0
  const hasSpeedBoost = (playerActive?.stages.spe ?? 0) > 0
  const canKeepAura = Boolean(playerActive && !playerActive.fainted && (isRpgBattle || screen === 'free-arena') &&
    phase !== 'VICTORY' && phase !== 'DEFEAT')
  const {
    logs, setLogs, appendLog,
    playerAnim, setPlayerAnim,
    foeAnim, setFoeAnim,
    arenaShake,
    breakPeak,
    setArenaShake,
    activeVfx,
    overheat,
    focusBlast,
    dragonPulse,
    dragonDance,
    dragonDanceAura, setDragonDanceAura,
    floatingTexts, spawnFloatingText,
    secondsLeft, setSecondsLeft, timerPaused, setTimerPaused,
    resolvedIndex, comboPulse,
    takeFoeTurn, handleUseMove,
  } = useBattle({
    initialLogs: () => {
      const p = instantiateTeam(DEFAULT_PLAYER_TEAM, false)
      const f = instantiateTeam(OPPONENT_PRESETS[0].team, true)
      return createInitialLogs(p[0], f[0], OPPONENT_PRESETS[0])
    },
    active: !modalOpen && screen === 'free-arena',
    phase,
    playerTeam,
    foeTeam,
    playerActiveIndex,
    foeActiveIndex,
    turn,
    battleMoves,
    overdriveActive,
    resonance,
    difficulty,
    playerHasRocks,
    foeHasRocks,
    arenaTerrain: isTerrainActive(arenaTerrain) ? arenaTerrain.kind : null,
    stance,
    tacticalMode,
    relicIds,
    weather,
    rocks,
    busyRef,
    setPlayerTeam,
    setFoeTeam,
    setPhase,
    setPromptText,
    setWeather,
    setSwitchMode,
    setHoveredMoveIdx,
    setResonance,
    setOverdriveActive,
    setOverdriveCharge,
    setTurn,
    setShieldBreakBanner,
    onTurnComplete: isRpgBattle ? team => {
      if (!settled.current) {
        setRpgParty(team.map(m => persistentForm(m, rpgParty)))
        const total = team.reduce((sum, m) => sum + (m.shield ?? 0), 0)
        if (total < startingShieldTotal.current) playerShieldLost.current = true
      }
    } : undefined,
    onShieldBreak: (side) => {
      if (isRpgBattle && side === 'player') playerShieldLost.current = true
      if (isRpgBattle && side === 'foe') recordEvent('shields')
      emitVfx('shieldBreak', side)
    },
    onFaint: (side) => emitVfx('faint', side),
    onPlayerMoveUsed: (info) => {
      if (isRpgBattle) telemetry.recordBattleMove(info)
    },
    onPlayerHit: (move, damage, canDamageShield) => {
      playerElements.current.push(move.type)
      // Faz 6: Pokédex Araştırma hamle kaydı
      if (playerActive) {
        setResearch(prev => recordResearchEvent(prev, playerActive.speciesId, 'move'))
      }
      // Faz 8: Dinamik Arena Zemin Dönüşümü (Yankı / Dev erken dönüşünden önce çalışır)
      const terrainStep = advanceArenaTerrain(arenaTerrainRef.current, move.type)
      if (terrainStep.next !== arenaTerrainRef.current) {
        arenaTerrainRef.current = terrainStep.next
        setArenaTerrain(terrainStep.next)
        if (terrainStep.next) telemetry.recordBattleSpecial('terrain')
      }
      if (terrainStep.announcement) {
        appendLog({ turn, side: 'system', kind: 'status', text: terrainStep.announcement })
      }
      if (mirrorOn) {
        const next = tryCopy({ state: mirrorState, turn, move, hit: true, positiveDamage: true, immune: false, blocked: false })
        if (next !== mirrorState) {
          setMirrorState(next)
          recordEvent('copies')
          appendLog({ turn, side: 'foe', kind: 'status', text: `Ayna, ${move.name} hamlesini kopyaladı.` })
        }
      }
      if (giantOn) {
        const current = giantStateRef.current
        if (current) {
          const hit = applyGiantHit({ state: current, part: current.target, hit: true, damage, turn, canDamageShield })
          if ((!current.armorOpen && hit.state.armorOpen) || hit.interrupted) recordEvent('parts')
          giantStateRef.current = hit.state
          setGiantState(hit.state)
          return hit.shieldDelta
        }
      }
      let shieldBonus = 0
      let extraDamage = 0
      if (bondComboArmedRef.current) {
        const partner = findAlivePartner(playerTeam, journal.partner?.uid)
        if (partner) {
          const rank = partnerBond(journal)?.rank ?? 0
          const plan = buildBondComboPlan(move.type, partner, rank)
          extraDamage = Math.max(1, Math.round(damage * plan.bonusDamageRatio))
          shieldBonus += plan.extraShieldBreak
          setBondComboArmed(false)
          setBondComboUsed(true)
          telemetry.recordBattleSpecial('bond')
          setActiveBondCameo(plan)
          soundEngine.playResonance()
          window.setTimeout(() => setActiveBondCameo(null), 1650)
          appendLog({
            turn,
            side: 'you',
            kind: 'ability',
            actorName: plan.partnerName,
            actorSpeciesId: plan.partnerSpeciesId,
            actorShiny: plan.partnerShiny,
            text: `💫 ${plan.name}! ${plan.partnerName} saldırıya eşlik etti (+${extraDamage} ekstra hasar · +1 kalkan kırma)!`,
          })
        }
      }
      if (opponent.id.startsWith('tower-') && tower.relics.includes('crit-lens')) {
        shieldBonus += 1
      }
      return { shieldBonus, extraDamage }
    },
    mirrorReflection: reflectedMove,
    giantPlan,
    onGiantAttack: () => setGiantState(prev => prev ? { ...prev, preparation: 'resolved' } : null),
    onMirrorReflectionSpent: () => setMirrorState(prev => spendReflection(prev)),
    onFoeAwaken: (mon) => {
      soundEngine.playAwakening()
      emitVfx('awaken', 'foe', { uid: mon.uid, type: mon.types[0] })
      setArenaShake(true)
      window.setTimeout(() => setArenaShake(false), 700)
    },
    handleFoeReplacement,
    applyEndOfTurnEffects,
    finishVictory,
    finishDefeat,
  })

  useEffect(() => {
    const last = logs[logs.length - 1]
    if (!last || last.id === lastLogId.current) return
    const index = logs.findIndex(entry => entry.id === lastLogId.current)
    const fresh = index >= 0 ? logs.slice(index + 1) : [last]
    lastLogId.current = last.id
    const text = fresh.map(entry => entry.text).filter(Boolean).join(' · ')
    if (text) announce(text)
  }, [logs])

  const showDragonDanceAura = canKeepAura && dragonDanceAura !== null && dragonDanceAura.casterUid === playerUid &&
    ((dragonDanceAura.atk && hasAttackBoost) || (dragonDanceAura.spe && hasSpeedBoost))

  useEffect(() => {
    setDragonDanceAura((current) => {
      if (!current || !canKeepAura || current.casterUid !== playerUid) return null
      const atk = current.atk && hasAttackBoost
      const spe = current.spe && hasSpeedBoost
      if (!atk && !spe) return null
      return atk === current.atk && spe === current.spe ? current : { ...current, atk, spe }
    })
  }, [canKeepAura, playerUid, hasAttackBoost, hasSpeedBoost, setDragonDanceAura])

  const markPokedex = useCallback((speciesId: string, status: PokedexDiscoveryStatus) => {
    setPokedexDiscovery((prev) => {
      const current = prev[speciesId] || 'unseen'
      if (current === 'caught') return prev
      if (current === 'seen' && status === 'unseen') return prev
      return { ...prev, [speciesId]: status }
    })
  }, [])

  const inspectedRpgMon = useMemo(
    () =>
      inspectedRpgUid
        ? rpgParty.find((m) => m.uid === inspectedRpgUid) ||
          pcBox.find((m) => m.uid === inspectedRpgUid) ||
          null
        : null,
    [inspectedRpgUid, pcBox, rpgParty],
  )

  const capturedPcIndex = isRpgBattle && capturedBall && foeActive ? pcBox.findIndex(m => m.uid === foeActive.uid) : -1
  const catchPartner = useMemo(() => {
    if (!isRpgBattle || !capturedBall || !foeActive) return
    return [...rpgParty, ...pcBox]
      .filter(mon => mon.uid !== foeActive.uid && mon.speciesId === foeActive.speciesId)
      .sort((a, b) => ivQuality(b.ivs).total - ivQuality(a.ivs).total)[0]
  }, [isRpgBattle, capturedBall, foeActive, rpgParty, pcBox])

  const movePreviews = useMemo(() => {
    if (!playerActive || !foeActive) return []
    const shieldBonus = giantOn && giantState?.target === 'body' && giantState.armorOpen && giantState.shieldBonus === 0 ? 1 : 0
    return battleMoves.map((mv) =>
      previewMoveOutcome(playerActive, foeActive, mv, {
        tacticalMode,
        attackerStance: stance,
        weather,
        lastFieldType: resonance.lastType,
        overdriveActive,
        relicIds,
        shieldBonus, targetHasRocks: foeHasRocks,
        arenaTerrain: isTerrainActive(arenaTerrain) ? arenaTerrain.kind : null,
      }),
    )
  }, [arenaTerrain, battleMoves, foeActive, foeHasRocks, giantOn, giantState, overdriveActive, playerActive, relicIds, resonance.lastType, stance, tacticalMode, weather])

  const hoveredPreview =
    phase === 'IDLE' && hoveredMoveIdx !== null && tacticalMode ? movePreviews[hoveredMoveIdx] || null : null

  const orderMove = phase === 'IDLE' && hoveredMoveIdx !== null ? battleMoves[hoveredMoveIdx] ?? null : null
  const order = playerActive && foeActive
    ? compareOrder(playerActive, foeActive, orderMove, announcedMove, stance, tacticalMode, relicIds.includes('chronoGear'), weather)
    : 'tie'
  const orderLabel = order === 'tie' ? 'Hız eşit' : announcedMove && orderMove
    ? order === 'player' ? 'Önce sen' : 'Önce rakip'
    : order === 'player' ? 'Tahmin · Sen' : 'Tahmin · Rakip'

  const timelineSlots = useMemo(() => {
    if (!playerActive || !foeActive) return []
    const hoveredMove = phase === 'IDLE' && hoveredMoveIdx !== null ? battleMoves[hoveredMoveIdx] ?? null : null
    return computeTimelineSlots(
      playerActive,
      foeActive,
      stance,
      hoveredMove,
      tacticalMode,
      relicIds.includes('chronoGear'),
      announcedMove, weather,
    )
  }, [announcedMove, battleMoves, foeActive, hoveredMoveIdx, phase, playerActive, relicIds, stance, tacticalMode, weather])

  const otherSlotTrainerNames = useMemo(
    () => cloudSlots.filter((s) => s.slot !== activeSlot).map((s) => s.summary.trainerName),
    [cloudSlots, activeSlot],
  )

  const handleCheckTrainerName = useMemo(() => {
    if (!cloudUser || qaActive) return undefined
    return async (name: string) => {
      const res = await checkTrainerNameAvailable(name, activeSlot)
      return res.available
    }
  }, [cloudUser, qaActive, activeSlot])

  const pendingStarter = useRef<PersistedRpg | null>(null)
  const handleSelectStarter = async (speciesId: string, name: string, avatar: string) => {
    const cleanName = normalizeTrainerName(name)
    if (!isValidTrainerName(cleanName, otherSlotTrainerNames)) return
    const previous = pendingStarter.current
    const starter = previous?.party[0].speciesId === speciesId && previous.trainerName === cleanName && previous.avatarSpeciesId === avatar
      ? previous.party[0]
      : createPokemonAtLevel(speciesId, 5, {
          revealed: true,
          caughtBall: 'pokeball',
          caughtBiome: "Professor's Lab",
          isPlayerOwned: true,
        })
    // İlerlemiş bir kayıt başlangıç doğrulamasından geçemez. Önce sunucuda slotu kesinleştir.
    if (cloudUser && !qaActive) {
      const starterPayload: PersistedRpg = {
        schemaVersion: SAVE_SCHEMA_VERSION,
        saveId: starter.uid,
        trainerName: cleanName,
        avatarSpeciesId: avatar,
        regionId: WORLD_REGIONS[0].id,
        playerPos: WORLD_REGIONS[0].spawn,
        party: [starter],
        pcBox: [],
        badges: [],
        defeatedNpcIds: [],
        collectedLoot: [],
        inventory: INITIAL_INVENTORY,
        pokedex: { [starter.speciesId]: 'caught' },
        journal: restorePartner(emptyJournal(), [starter]),
        gacha: { pulls: 0, pity: 0 },
        gachaHistory: [],
        playtimeMs: 0,
      }
      pendingStarter.current = starterPayload
      const res = await saveCloudSlot(cloudUser.id, activeSlot, starterPayload, null)
      if (!res.ok) {
        if (!res.conflict && res.rejected) {
          return res.code === 'trainer_name_taken'
            ? t('cloud.trainerNameTaken')
            : t('cloud.integrityRejected', { code: res.code })
        }
        return t('cloud.createFailed')
      }
      pendingStarter.current = null
      cloudRevisionRef.current = res.revision
      try { sessionStorage.setItem('pokebattle.slotRev', String(res.revision)) } catch { /* ignore */ }
      lastSavedPayloadRef.current = starterPayload
      setCloudSyncStatus('saved')
    }
    replacingSave.current = false
    setSaveId(starter.uid)
    setTrainerName(cleanName)
    setAvatarSpeciesId(avatar)
    setCurrentRegionId(WORLD_REGIONS[0].id)
    setPlayerPos(WORLD_REGIONS[0].spawn)
    setRpgParty([starter])
    setPcBox([])
    setBadges([])
    setEndingSeen(false)
    setEndingOpen(false)
    setMastery({})
    setWatch(emptyWatch())
    setWatchOpen(false)
    setDefeatedNpcIds([])
    setCollectedLoot([])
    savedFieldRevision.current = 0
    setFieldDrops(restoreFieldDrops())
    setBerries({ ...EMPTY_BERRY_POUCH })
    setCampBuff(null)
    battleMealRef.current = null
    setFishingBestChain(0)
    setEggs([])
    setEggsHatched(0)
    setOutbreakProgress(null)
    setRoamingLegend(null)
    setTower({ ...EMPTY_TOWER_STATE })
    setTowerPendingRelic(false)
    setResearch({})
    setClaimedSecretShrines([])
    setTeamPresets([])
    setWinStreak(0)
    setClaimedMilestones([])
    setTrainerProfile({ ...EMPTY_TRAINER_PROFILE, badgePolish: {} })
    setInventory(INITIAL_INVENTORY)
    setTraces(restoreTraces())
    setPokedexDiscovery({ [starter.speciesId]: 'caught' })
    setTrail(null)
    setWorldMarks([])
    setStories({})
    setJournal(restorePartner(emptyJournal(), [starter]))
    naturalEventRef.current = null
    setNaturalEvent(null)
    setEventSteps(0)
    lastEventClosedAt.current = null
    setSpecialKind(null)
    setWildMemory([])
    setSpecialEncounter(null)
    setGacha({ pulls: 0, pity: 0 })
    setGachaHistory([])
    saveLocalGachaHistory([])
    setGachaResult(null)
    playtimeMs.current = 0
    playerElements.current = []
    setMirrorState(initialMirrorState())
    setGiantState(null)
    setTipsHidden(false)
    setWildProgress('start')
    setMapBanner('')
    setScreen('map')
    soundEngine.playSendOut()
    telemetry.track({ type: 'starter_picked', speciesId: starter.speciesId, regionId: WORLD_REGIONS[0].id })
  }

  const recordEconomyRevision = useCallback((revision: number) => {
    // Araya başka cihazın yazımı girdiyse sonraki eşitleme çakışmayı göstermeli.
    if (cloudRevisionRef.current === null || revision !== cloudRevisionRef.current + 1) return
    cloudRevisionRef.current = revision
    try { sessionStorage.setItem('pokebattle.slotRev', String(revision)) } catch { /* ignore */ }
  }, [])

  const ensureCloudSyncedBeforeAction = useCallback(async () => {
    if (!cloudUser || qaActive) return true
    if (cloudDebounceRef.current !== null) {
      window.clearTimeout(cloudDebounceRef.current)
      cloudDebounceRef.current = null
    }
    if (!flushSave.current?.() || !pushCloudRef.current) return false
    return pushCloudRef.current()
  }, [cloudUser, qaActive])

  const handleGachaPull: SummonPull = async (payment, trial, count, daily = false) => {
    if (dailySummon.pending || economyBusyRef.current) return
    const partyLevels = rpgParty.map(m => m.level)

    if (trial) {
      const pool = adjustedPool(buildGachaPool(), rates.boosts)
      let state = gacha
      const results = Array.from({ length: count }, () => {
        const roll = rollGacha(pool, state, Math.random, payment, true)
        state = roll.state
        const level = resolveSummonLevel(currentRegion, partyLevels, badges.length)
        const mon = createSummon(roll.pick.speciesId, level, currentRegion.name, payment, rates.shiny)
        return { mon, guaranteed: roll.guaranteed, placedInParty: false }
      })
      setGacha(state)
      return results
    }

    // Level 2 — Cloud users execute gacha RNG, pity & daily lock strictly on Supabase server
    if (cloudUser && !qaActive) {
      if (!canReceive(rpgParty.length, pcBox.length, count)) return
      if (daily && (payment !== 'gold' || count !== 1 || !dailySummon.available)) return
      const costCheck = daily ? null : gachaCost(inventory, payment, count)
      if (!daily && !costCheck) return
      economyBusyRef.current = true
      try {
        const synced = await ensureCloudSyncedBeforeAction()
        if (!synced) {
          setMapBanner(t('cloud.serverEconomyError', { error: 'sync_required' }))
          return
        }
        const srv = await serverGachaPull(activeSlot, payment, count, daily, gacha.pinnedType ?? null)
        if (!srv.ok) {
          if (daily) void dailySummon.refresh()
          setMapBanner(t('cloud.serverEconomyError', { error: srv.error }))
          return
        }
        recordEconomyRevision(srv.revision)
        const results = srv.pulls.map((grant, index) => {
          const level = resolveSummonLevel(currentRegion, partyLevels, badges.length)
          const mon = createSummonFromServer(grant, level, currentRegion.name)
          return { mon, guaranteed: grant.guaranteed, placedInParty: rpgParty.length + index < PARTY_LIMIT }
        })
        const additions = results.filter(r => r.placedInParty).map(r => r.mon)
        const boxed = results.filter(r => !r.placedInParty).map(r => r.mon)
        const party = additions.length ? [...rpgParty, ...additions] : rpgParty
        const box = boxed.length ? [...pcBox, ...boxed] : pcBox
        const pokedex = { ...pokedexDiscovery }
        for (const { mon } of results) pokedex[mon.speciesId] = 'caught'
        const nowIso = srv.updatedAt || new Date().toISOString()
        const addedHistory: GachaHistoryEntry[] = srv.pullLogs.length > 0
          ? srv.pullLogs
          : results.map(({ mon, guaranteed }, idx) => ({
            id: `cloud-${srv.gacha.pulls - results.length + idx + 1}-${mon.uid}`,
            pullSeq: Math.max(1, srv.gacha.pulls - results.length + idx + 1),
            createdAt: nowIso,
            banner: daily ? 'daily' : payment,
            payment,
            isDaily: daily,
            batchSize: count,
            speciesId: mon.speciesId,
            rarity: speciesTier(mon.speciesId),
            shiny: Boolean(mon.shiny),
            guaranteed,
            pityBefore: Math.max(0, srv.gacha.pity - (results.length - idx)),
            pityAfter: srv.gacha.pity,
            pinnedType: gacha.pinnedType ?? null,
            ivs: mon.ivs ?? { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
            ivPercent: ivQuality(mon.ivs).percent,
          }))
        const nextHistory = prependGachaHistory(gachaHistory, addedHistory)
        setGacha(srv.gacha)
        setGachaHistory(nextHistory)
        saveLocalGachaHistory(nextHistory)
        setInventory(srv.inventory)
        setRpgParty(party)
        setPcBox(box)
        setPokedexDiscovery(pokedex)
        setGachaResult(results[results.length - 1])
        telemetry.track({
          type: 'gacha_pull',
          regionId: currentRegion.id,
          payload: {
            count,
            daily,
            payment,
            banner: daily ? 'daily' : payment,
            pinnedType: gacha.pinnedType ?? null,
            goldSpent: daily || payment !== 'gold' ? 0 : (count === 10 ? 16500 : 1800),
            legendaryCount: results.filter(r => speciesTier(r.mon.speciesId) === 'Legendary').length,
            shinyCount: results.filter(r => r.mon.shiny).length,
            species: results.map(r => r.mon.speciesId),
          },
        })
        const written = flushSave.current?.({ inventory: srv.inventory, gacha: srv.gacha, gachaHistory: nextHistory, party, pcBox: box, pokedex })
        if (daily) void dailySummon.refresh()
        if (written) void pushCloudRef.current?.()
        return results
      } finally {
        economyBusyRef.current = false
      }
    }

    let initial = gacha
    if (daily) {
      if (payment !== 'gold' || count !== 1 || !dailySummon.available || !flushSave.current?.()) return
      const verified = await dailySummon.claim()
      if (!verified) return
      const claimed = claimDaily(gacha, payment, false, count, verified)
      if (!claimed) return
      initial = claimed
    }
    const cost = daily ? null : gachaCost(inventory, payment, count)
    if (!daily && !cost) return
    const pool = adjustedPool(buildGachaPool(), rates.boosts)
    let state = initial
    const rollNowMs = Date.now()
    const addedLocalHistory: GachaHistoryEntry[] = []
    const results = Array.from({ length: count }, (_, index) => {
      const pityBefore = state.pity
      const roll = rollGacha(pool, state, Math.random, payment, false)
      state = roll.state
      const level = resolveSummonLevel(currentRegion, partyLevels, badges.length)
      const mon = createSummon(roll.pick.speciesId, level, currentRegion.name, payment, rates.shiny)
      addedLocalHistory.push({
        id: `local-${state.pulls}-${mon.uid}`,
        pullSeq: state.pulls,
        createdAt: new Date(rollNowMs + index).toISOString(),
        banner: daily ? 'daily' : payment,
        payment,
        isDaily: daily,
        batchSize: count,
        speciesId: mon.speciesId,
        rarity: speciesTier(mon.speciesId),
        shiny: Boolean(mon.shiny),
        guaranteed: roll.guaranteed,
        pityBefore,
        pityAfter: state.pity,
        pinnedType: state.pinnedType ?? null,
        ivs: mon.ivs ?? { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
        ivPercent: ivQuality(mon.ivs).percent,
      })
      return { mon, guaranteed: roll.guaranteed, placedInParty: rpgParty.length + index < PARTY_LIMIT }
    })
    const additions = results.filter(r => r.placedInParty).map(r => r.mon)
    const boxed = results.filter(r => !r.placedInParty).map(r => r.mon)
    const party = additions.length ? [...rpgParty, ...additions] : rpgParty
    const box = boxed.length ? [...pcBox, ...boxed] : pcBox
    const pokedex = { ...pokedexDiscovery }
    for (const { mon } of results) pokedex[mon.speciesId] = 'caught'
    const nextHistory = prependGachaHistory(gachaHistory, addedLocalHistory)
    // Günlük hak ve ödülü, gösterim başlamadan aynı kayda yaz.
    if (daily && !flushSave.current?.({ gacha: state, gachaHistory: nextHistory, party, pcBox: box, pokedex })) return
    setGacha(state)
    setGachaHistory(nextHistory)
    saveLocalGachaHistory(nextHistory)
    if (cost) setInventory(prev => cost.kind === 'orb'
      ? { ...prev, summonOrb: prev.summonOrb - cost.amount }
      : cost.kind === 'crystal'
        ? { ...prev, evoCrystal: prev.evoCrystal - cost.amount }
        : { ...prev, gold: prev.gold - cost.amount })
    setRpgParty(party)
    setPcBox(box)
    setPokedexDiscovery(pokedex)
    setGachaResult(results[results.length - 1])
    telemetry.track({
      type: 'gacha_pull',
      regionId: currentRegion.id,
      payload: {
        count,
        daily,
        payment,
        banner: daily ? 'daily' : payment,
        pinnedType: state.pinnedType ?? null,
        goldSpent: cost?.kind === 'gold' ? cost.amount : 0,
        legendaryCount: results.filter(r => speciesTier(r.mon.speciesId) === 'Legendary').length,
        shinyCount: results.filter(r => r.mon.shiny).length,
        species: results.map(r => r.mon.speciesId),
      },
    })
    return results
  }

  const handleCraftSummonOrb = (amount = 1) => {
    const next = craftSummonOrbs(inventory, amount)
    if (!next) return
    if (cloudUser && !qaActive) {
      if (economyBusyRef.current) return
      economyBusyRef.current = true
      void (async () => {
        try {
          const synced = await ensureCloudSyncedBeforeAction()
          if (!synced) {
            setMapBanner(t('cloud.serverEconomyError', { error: 'sync_required' }))
            return
          }
          const srv = await serverCraftSummonOrb(activeSlot, amount)
          if (!srv.ok) {
            setMapBanner(t('cloud.serverEconomyError', { error: srv.error }))
            return
          }
          recordEconomyRevision(srv.revision)
          setInventory(srv.inventory)
          flushSave.current?.({ inventory: srv.inventory })
          telemetry.track({ type: 'orb_craft', regionId: currentRegion.id, payload: { amount, source: 'cloud' } })
          soundEngine.playLevelUp()
          announce(`${amount} Özel Çağırma Küresi birleştirildi!`)
        } finally {
          economyBusyRef.current = false
        }
      })()
      return
    }
    setInventory(next)
    telemetry.track({ type: 'orb_craft', regionId: currentRegion.id, payload: { amount, source: 'local' } })
    soundEngine.playLevelUp()
    announce(`${amount} Özel Çağırma Küresi birleştirildi!`)
  }

  const handleGachaPin = (type: PokemonType | null) => {
    const next = { ...gacha, pinnedType: type ?? undefined }
    setGacha(next)
  }

  // Launch an RPG Battle (Wild / NPC / Boss)
  const startRpgEncounter = useCallback(
    (
      context: RpgEncounterContext,
      foeInstances: PokemonInstance[],
      oppMeta: OpponentPreset,
      diff: BotDifficulty,
      shinyOdds: ShinyOddsBreakdown | null = null,
    ) => {
      // Yürüyüş zamanlayıcısı ve tıklama aynı çizimden önce karşılaşma isteyebilir.
      if (encounterLocked.current) return
      encounterLocked.current = true
      setBattleMode(gameMode)
      setShieldBreakBanner('')
      startingParty.current = rpgParty
      startingStock.current = inventory
      spent.current = {}
      settled.current = false
      encounterShinyOddsRef.current = shinyOdds
      failedCatch.current = false
      playerShieldLost.current = false
      setTransfer(null)
      const usableParty = rpgParty.map((m) => ({
        ...m,
        stages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
        awakened: false,
      }))
      const qaHp = qaNumber('qaHp')
      if (qaHp > 0) {
        for (const mon of usableParty) {
          mon.maxHp = qaHp
          mon.currentHp = qaHp
        }
      }
      const qaShield = qaNumber('qaShield')
      if (qaShield > 0 && foeInstances[0]) {
        foeInstances[0].shield = qaShield
        foeInstances[0].maxShield = Math.max(foeInstances[0].maxShield, qaShield)
      }
      const qaPlayerShield = qaNumber('qaPlayerShield')
      if (qaPlayerShield > 0 && usableParty[0]) {
        usableParty[0].shield = qaPlayerShield
        usableParty[0].maxShield = Math.max(usableParty[0].maxShield, qaPlayerShield)
      }
      if (context.watch?.modifier === 'double-shield' && foeInstances[0]) {
        const base = foeInstances[0].maxShield || 2
        foeInstances[0].maxShield = base + 1
        foeInstances[0].shield = (foeInstances[0].shield || base) + 1
      }
      startingShieldTotal.current = usableParty.reduce((sum, mon) => sum + (mon.shield ?? 0), 0)
      // QA oturumunda yakalama ölçümü için top verilir; gerçek kayda yazılmaz.
      if (qaActive) setInventory((inv) => ({ ...inv, masterball: Math.max(inv.masterball, 5) }))
      const qaRank = qaNumber('qaRank')
      if (qaRank > 0) {
        for (const mon of usableParty) {
          mon.skillRanks = Object.fromEntries(mon.moves.map(mv => [mv.id, Math.min(3, qaRank) as 1 | 2 | 3]))
        }
      }
      const leadIdx = Math.max(
        0,
        usableParty.findIndex((m) => !m.fainted && m.currentHp > 0),
      )
      const activeMeal = campBuff ? recipeById(campBuff.recipeId) : null
      battleMealRef.current = activeMeal?.id ?? null
      if (activeMeal && usableParty[leadIdx]) {
        const lead = usableParty[leadIdx]
        if (activeMeal.speedStage) lead.stages = { ...lead.stages, spe: Math.min(STAGE_LIMIT, lead.stages.spe + activeMeal.speedStage) }
        if (activeMeal.offenseStage) {
          lead.stages = {
            ...lead.stages,
            atk: Math.min(STAGE_LIMIT, lead.stages.atk + activeMeal.offenseStage),
            spa: Math.min(STAGE_LIMIT, lead.stages.spa + activeMeal.offenseStage),
          }
        }
        if (activeMeal.bonusShield) {
          lead.maxShield = (lead.maxShield || 2) + activeMeal.bonusShield
          lead.shield = (lead.shield || 0) + activeMeal.bonusShield
        }
      }
      foeInstances.forEach((f, idx) => {
        if (idx === 0) markPokedex(f.speciesId, 'seen')
      })

      busyRef.current = false
      prepareBattleArt(usableParty, foeInstances, leadIdx)
      setRpgEncounter(context)
      participants.current = new Set([usableParty[leadIdx].uid])
      setLevelUpSummary(null)
      setCapturedBall(null)
      setBattleOutcome(null)
      setOpponent(oppMeta)
      setDifficulty(diff)
      setPlayerTeam(usableParty)
      setFoeTeam(foeInstances)
      setPlayerActiveIndex(leadIdx)
      setFoeActiveIndex(0)
      setTurn(1)
      setPhase('IDLE')
      setSwitchMode(false)
      rocks.current = { player: false, foe: false }
      setOverdriveCharge(0)
      setOverdriveActive(false)
      setBondComboUsed(false)
      setBondComboArmed(false)
      setActiveBondCameo(null)
      setArenaTerrain(null)
      arenaTerrainRef.current = null
      setResonance({ lastType: null, comboCount: 0 })
      setWeather(context.watch
        ? (context.watch.modifier === 'weather' ? WATCH_WEATHER : watchRegion(context.watch.round).biomeWeather)
        : currentRegion.biomeWeather)
      setHoveredMoveIdx(null)
      setSecondsLeft(18)
      setPromptText(foeInstances[0].shiny ? `✦ Shiny ${foeInstances[0].name} belirdi!` : `${usableParty[leadIdx].name} ne yapacak?`)
      const initialLogs = createInitialLogs(usableParty[leadIdx], foeInstances[0], oppMeta)
      if (activeMeal) {
        initialLogs.push({
          id: 'init-camp-meal',
          turn: 1,
          side: 'you',
          kind: 'ability',
          text: `${activeMeal.name} (${activeMeal.subtitle}) aktif!`,
        })
      }
      setLogs(initialLogs)
      setScreen('rpg-battle')
      const battleTelemetryKind = context.watch
        ? 'watch'
        : context.fromShrine
          ? 'shrine'
          : oppMeta.id.startsWith('tower-floor-')
            ? 'tower'
            : oppMeta.id.startsWith('ghost-')
              ? 'ghost'
              : context.kind === 'npc'
                ? 'trainer'
                : context.kind
      telemetry.startBattle({
        kind: battleTelemetryKind,
        regionId: context.regionId,
        enemySpeciesId: foeInstances[0]?.speciesId ?? null,
        enemyShiny: Boolean(foeInstances[0]?.shiny),
        opponentId: context.npcId ?? (battleTelemetryKind === 'wild' ? null : oppMeta.id),
        leadSpecies: usableParty[leadIdx]?.speciesId ?? null,
      })
      setPlayerAnim('enter')
      setFoeAnim('enter')
      if (context.fromShrine) setShrineArrival(foeInstances[0])
      else soundEngine.playSendOut()
    },
    [campBuff, currentRegion.biomeWeather, gameMode, inventory, markPokedex, rpgParty, setFoeAnim, setLogs, setPlayerAnim, setSecondsLeft, qaNumber, qaActive],
  )

  useEffect(() => {
    if (!isRpgBattle) return
    const timer = window.setTimeout(() => {
      setPlayerAnim(anim => anim === 'enter' ? 'idle' : anim)
      setFoeAnim(anim => anim === 'enter' ? 'idle' : anim)
    }, 480)
    return () => window.clearTimeout(timer)
  }, [isRpgBattle, setFoeAnim, setPlayerAnim])

  const handleFishEncounter = useCallback((spot: FishingSpot, grade: ReelGrade = 'good', nextChain = fishingChain + 1) => {
    if (rpgParty.every((m) => m.fainted || m.currentHp <= 0)) {
      setMapBanner('Takımın bayıldı. Kalp simgeli şifa kampına git.')
      return
    }
    if (encounterLocked.current) return
    setFishingChain(nextChain)
    setFishingBestChain(best => Math.max(best, nextChain))
    telemetry.track({ type: 'minigame_event', regionId: currentRegion.id, payload: { kind: 'fishing', grade, chain: nextChain } })
    const tier = fishingTierForChain(nextChain)
    const speciesId = pickFishedSpecies(currentRegion.id, spot.speciesPool, nextChain, grade)
    const base = findPokedexTemplate(speciesId)?.baseStats
    const teamLevel = Math.max(...rpgParty.filter(m => !m.fainted).map(m => m.level))
    const individual = rollWildIndividual(currentRegion, teamLevel, base, false, qaActive && qa.has('shiny'), rates.shiny)
    const boostedIvs = applyFishingChainIvs(individual.ivs, nextChain, grade)
    const campShinyMult = campBuff ? (recipeById(campBuff.recipeId)?.shinyMultiplier ?? 1) : 1
    const isShiny = rollFishingShiny(!!individual.shiny, nextChain, grade, rates.shiny * campShinyMult * (tower.shinyCharm ? 2 : 1))
    const target: PokemonInstance = {
      ...createPokemonAtLevel(speciesId, individual.level, { caughtBiome: spot.label, ivs: boostedIvs }),
      shiny: isShiny,
    }
    setSpecialKind(null)
    setWildProgress(step => step === 'start' ? 'seen' : step)
    const gradeLabel = grade === 'perfect' ? 'Mükemmel Çekiş' : 'Başarılı Çekiş'
    const preset: OpponentPreset = {
      id: `fish-${target.speciesId}`,
      name: `Vahşi ${target.shiny ? 'Shiny ' : ''}${target.name}`,
      title: `${spot.label} · Zincir ×${nextChain}`,
      quote: `${spot.label} (${gradeLabel} · ${tier.label}) · Oltana ${target.shiny ? '✦ Shiny ' : ''}${target.name} (Lv.${target.level}) takıldı!`,
      avatarType: 'rick',
      defaultDifficulty: 'Easy',
      team: [],
    }
    const fishShinyOdds = calculateFishingShinyOddsBreakdown({
      nextChain,
      grade,
      eventMultiplier: rates.shiny,
      campShinyMultiplier: campShinyMult,
      hasShinyCharm: tower.shinyCharm,
      forceShiny: qaActive && qa.has('shiny'),
    })
    startRpgEncounter(
      {
        kind: 'wild',
        regionId: currentRegion.id,
        regionName: currentRegion.name,
        rewardGold: wildGold(target, teamLevel),
      },
      [target],
      preset,
      'Easy',
      fishShinyOdds,
    )
  }, [rates.shiny, campBuff, currentRegion, fishingChain, qa, qaActive, rpgParty, startRpgEncounter, tower.shinyCharm])

  const handleGather = (id: string, x: number, y: number) => {
    if (screen !== 'map' || encounterLocked.current || lastGather.current === fieldDrops) return
    const drop = pickupTiles.find(d => d.id === id && d.x === x && d.y === y)
    if (!drop) return
    const next = takeDrop(fieldDrops, drop, playtimeMs.current)
    if (!next) return

    const berry = 'berryId' in drop ? drop : null
    const amount = 'amount' in drop ? drop.amount : 1
    const stock = { ...inventory, [drop.item]: inventory[drop.item] + amount }
    const history = berry || collectedLoot.includes(id) ? collectedLoot : [...collectedLoot, id]
    const pouch = berry ? addBerry(berries, berry.berryId, 1) : berries
    const party = berry ? rpgParty.map(mon =>
      mon.fainted || mon.currentHp <= 0 || mon.currentHp >= mon.maxHp ? mon
        : { ...mon, currentHp: Math.min(mon.maxHp, mon.currentHp + Math.max(1, Math.ceil(mon.maxHp * berry.healRatio))) }
    ) : rpgParty

    // Commit the timer with its reward, before accepting another tap or leaving the map.
    if (!qaActive && !flushSave.current?.({ fieldDrops: next, party, inventory: stock, berries: pouch, collectedLoot: history })) return
    lastGather.current = fieldDrops
    setFieldDrops(next)
    setCollectedLoot(history)
    setInventory(stock)
    setBerries(pouch)
    setRpgParty(party)
    soundEngine.playCatch()
    let message: string
    if ('berryId' in drop) {
      const name = language === 'en' ? drop.name : berryDefById(drop.berryId).name
      const healed = party.reduce((sum, mon, i) => sum + mon.currentHp - rpgParty[i].currentHp, 0)
      message = `+1 ${name} · +1 ${drop.itemLabel}` + (healed ? ` · +${healed} HP` : '')
    } else {
      const nextCount = stock[drop.item] ?? amount
      message = `+${drop.label} (${nextCount})`
      telemetry.track({ type: 'minigame_event', regionId: currentRegion.id, payload: { kind: 'field_loot', lootId: id, item: drop.item, qty: amount } })
    }
    setMapBanner(message)
  }

  const completedQuestsCount = useMemo(
    () => Object.values(journal.entries).filter(e => e.finished).length,
    [journal.entries],
  )
  const completedRegionsCount = useMemo(
    () => WORLD_REGIONS.filter(r => explorationProgress(r, explored?.[r.id]?.tiles ?? []).complete).length,
    [explored],
  )
  const totalMasteryCount = useMemo(
    () => Object.values(mastery).reduce((sum, list) => sum + list.length, 0),
    [mastery],
  )
  const pokedexCaughtCount = useMemo(
    () => Object.values(pokedexDiscovery).filter(s => s === 'caught').length,
    [pokedexDiscovery],
  )
  const shinyOwnedCount = useMemo(
    () => [...rpgParty, ...pcBox].filter(m => m.shiny).length,
    [pcBox, rpgParty],
  )
  const trainerCareerInput = useMemo<TrainerCareerInput>(() => ({
    badges,
    defeatedNpcIds,
    completedQuests: completedQuestsCount,
    pokedexCaughtCount,
    masteredSpecies: masteredSpeciesCount(research),
    completedRegions: completedRegionsCount,
    masteryCount: totalMasteryCount,
    towerBestFloor: tower.bestFloor,
    eggsHatched,
    fishingBestChain,
    totalWins: trainerProfile.totalWins ?? 0,
    shinyCount: shinyOwnedCount,
  }), [
    badges,
    completedQuestsCount,
    completedRegionsCount,
    defeatedNpcIds,
    eggsHatched,
    fishingBestChain,
    pokedexCaughtCount,
    research,
    shinyOwnedCount,
    totalMasteryCount,
    tower.bestFloor,
    trainerProfile.totalWins,
  ])
  const trainerLevelInfo = useMemo(() => trainerLevelProgress(trainerCareerInput), [trainerCareerInput])
  const trainerPerks = useMemo(() => trainerPerksForLevel(trainerLevelInfo.level), [trainerLevelInfo.level])
  const presetLimit = TEAM_PRESET_LIMIT + trainerPerks.extraPresetSlot

  const handleCookCampRecipe = useCallback((recipeId: CampBuffId): boolean => {
    const cooked = cookRecipe(berries, recipeId)
    if (!cooked) return false
    const buff = trainerPerks.campExtraCharge > 0
      ? { ...cooked.buff, remainingBattles: cooked.buff.remainingBattles + trainerPerks.campExtraCharge }
      : cooked.buff
    setBerries(cooked.pouch)
    setCampBuff(buff)
    telemetry.track({ type: 'minigame_event', regionId: currentRegion.id, payload: { kind: 'camp_meal', recipeId } })
    const msg = `${cooked.recipe.name} pişirildi · ${cooked.recipe.subtitle} (${buff.remainingBattles} savaş)`
    setMapBanner(msg)
    announce(msg)
    return true
  }, [berries, currentRegion.id, trainerPerks.campExtraCharge])

  const handleAdoptEgg = useCallback((): boolean => {
    if (eggs.length >= MAX_EGG_SLOTS) return false
    const free = eggsHatched === 0 && eggs.length === 0
    const cost = free ? 0 : EGG_CARE_COST
    if (inventory.gold < cost) return false
    const baseEgg = createMysteryEgg(currentRegion.id, `${currentRegion.name} Kampı`)
    const egg = trainerPerks.eggStepDiscount > 0
      ? { ...baseEgg, stepsRequired: Math.max(20, Math.round(baseEgg.stepsRequired * (1 - trainerPerks.eggStepDiscount))) }
      : baseEgg
    if (cost > 0) setInventory(inv => ({ ...inv, gold: Math.max(0, inv.gold - cost) }))
    setEggs(list => [...list, egg])
    const msg = `${EGG_VARIANT_INFO[egg.variant].name} kuluçkaya alındı (${egg.stepsRequired} adım)!`
    setMapBanner(msg)
    announce(msg)
    return true
  }, [currentRegion.id, currentRegion.name, eggs.length, eggsHatched, inventory.gold, trainerPerks.eggStepDiscount])

  const handleHatchEgg = useCallback((eggId: string) => {
    const egg = eggs.find(e => e.id === eggId)
    if (!egg || egg.stepsDone < egg.stepsRequired) return
    if (cloudUser && !canReceive(rpgParty.length, pcBox.length)) {
      setMapBanner(t('cloud.noSpace'))
      return
    }
    const period = gameTimeAt(readCycleMs()).period
    const { pokemon, origin } = hatchMysteryEgg(egg, currentRegion.id, period, tower.shinyCharm, Math.random, rates.shiny)
    const addedTo = rpgParty.length < PARTY_LIMIT ? 'party' : 'pc'
    if (addedTo === 'party') setRpgParty(party => [...party, pokemon])
    else setPcBox(box => [pokemon, ...box])
    setPokedexDiscovery(prev => ({ ...prev, [pokemon.speciesId]: 'caught' }))
    setResearch(prev => recordResearchEvent(prev, pokemon.speciesId, 'caught'))
    setEggs(list => list.filter(e => e.id !== eggId))
    setEggsHatched(n => n + 1)
    setHatchedResult({ egg, pokemon, origin, addedTo })
    telemetry.track({ type: 'minigame_event', regionId: currentRegion.id, speciesId: pokemon.speciesId, payload: { kind: 'egg_hatch', shiny: Boolean(pokemon.shiny) } })
  }, [rates.shiny, cloudUser, currentRegion.id, eggs, pcBox.length, readCycleMs, rpgParty.length, t, tower.shinyCharm])

  // 4+ rozette Gezgin Efsanevi otomatik olarak dünyaya çıkar
  useEffect(() => {
    if (!playing || badges.length < ROAMING_MIN_BADGES || (roamingLegend && !roamingLegend.caught)) return
    const caughtIds = [...rpgParty, ...pcBox].map(m => m.speciesId)
    const spawned = spawnRoamingLegend(caughtIds)
    if (spawned) setRoamingLegend(spawned)
  }, [badges.length, pcBox, playing, roamingLegend, rpgParty])

  const unlockedRegionIds = useMemo(
    () => WORLD_REGIONS.filter((_reg, idx) => idx === 0 || regionGate(WORLD_REGIONS[idx - 1], badges).unlocked).map(r => r.id),
    [badges],
  )
  useEffect(() => {
    const id = window.setInterval(() => setOutbreakTick(t => t + 1), 30_000)
    return () => window.clearInterval(id)
  }, [])

  const activeOutbreak = useMemo(
    () => currentMassOutbreak(Date.now(), unlockedRegionIds),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [unlockedRegionIds, currentRegionId, outbreakTick],
  )
  useEffect(() => {
    const delay = Math.max(1000, activeOutbreak.endsAt - Date.now() + 250)
    const timer = window.setTimeout(() => setOutbreakTick(t => t + 1), delay)
    return () => window.clearTimeout(timer)
  }, [activeOutbreak.endsAt])
  const currentOutbreakProgress = useMemo(
    () => syncOutbreakProgress(outbreakProgress, activeOutbreak),
    [outbreakProgress, activeOutbreak],
  )

  const handleHuntOutbreak = useCallback(() => {
    if (rpgParty.every(m => m.fainted || m.currentHp <= 0)) {
      setMapBanner('Takımın bayıldı. Önce şifa kampına uğra.')
      return
    }
    if (encounterLocked.current) return
    const progress = syncOutbreakProgress(outbreakProgress, activeOutbreak)
    if (progress.remaining <= 0) {
      setMapBanner('🔥 Bu bölgedeki sürü dağıldı. Yeni sürü sonraki 30 dakikalık döngüde belirecek.')
      return
    }
    setOutbreakProgress(consumeOutbreakEncounter(progress, activeOutbreak))
    outbreakResolvedRef.current = false
    const teamLevel = Math.max(...rpgParty.filter(m => !m.fainted).map(m => m.level))
    const { pokemon, isAlpha } = rollOutbreakEncounter(activeOutbreak, teamLevel, tower.shinyCharm, Math.random, progress.chain, rates.shiny)
    const chainNote = progress.chain > 0 ? ` · Zincir ×${progress.chain}` : ''
    setSpecialKind(null)
    setWildProgress(step => step === 'start' ? 'seen' : step)
    const preset: OpponentPreset = {
      id: `outbreak-${pokemon.speciesId}`,
      name: `${isAlpha ? 'Alfa ' : 'Sürü '}${pokemon.shiny ? 'Shiny ' : ''}${pokemon.name}`,
      title: isAlpha ? 'Alfa Lideri' : 'Bölge Sürüsü',
      quote: isAlpha
        ? `🔥 Sürünün parlayan Alfa lideri ${pokemon.name} (Lv.${pokemon.level}) önüne çıktı!${chainNote}`
        : `🔥 ${activeOutbreak.regionName} sürüsünden ${pokemon.shiny ? '✦ Shiny ' : ''}${pokemon.name} (Lv.${pokemon.level}) belirdi!${chainNote}`,
      avatarType: 'rick',
      defaultDifficulty: isAlpha ? 'Pro' : 'Easy',
      team: [],
    }
    const outbreakBonus = outbreakChainBonuses(activeOutbreak, progress.chain)
    const outbreakShinyOdds = calculateShinyOddsBreakdown({
      baseDenominator: SHINY_ODDS,
      modifiers: [
        { id: 'outbreak', label: progress.chain > 0 ? `Sürü Zinciri (×${progress.chain})` : 'Sürü Akını', multiplier: outbreakBonus.shinyMultiplier },
        { id: 'event', label: 'Etkinlik', multiplier: rates.shiny },
        { id: 'charm', label: 'Shiny Tılsımı', multiplier: tower.shinyCharm ? 2 : 1 },
      ],
    })
    startRpgEncounter(
      {
        kind: 'wild',
        regionId: currentRegion.id,
        regionName: currentRegion.name,
        rewardGold: wildGold(pokemon, teamLevel) + (isAlpha ? 90 : 25),
      },
      [pokemon],
      preset,
      isAlpha ? 'Pro' : 'Easy',
      outbreakShinyOdds,
    )
    telemetry.track({
      type: 'outbreak_event',
      regionId: currentRegion.id,
      speciesId: pokemon.speciesId,
      payload: { kind: 'mass_outbreak', isAlpha, shiny: Boolean(pokemon.shiny), chain: progress.chain },
    })
  }, [rates.shiny, activeOutbreak, currentRegion.id, currentRegion.name, outbreakProgress, rpgParty, startRpgEncounter, tower.shinyCharm])

  const handleHuntRoaming = useCallback(() => {
    if (!roamingLegend || roamingLegend.caught || roamingLegend.regionId !== currentRegion.id) return
    if (rpgParty.every(m => m.fainted || m.currentHp <= 0)) {
      setMapBanner('Takımın bayıldı. Önce şifa kampına uğra.')
      return
    }
    if (encounterLocked.current) return
    const mon = instantiateRoamingLegend(roamingLegend)
    setSpecialKind(null)
    setWildProgress(step => step === 'start' ? 'seen' : step)
    const preset: OpponentPreset = {
      id: `roaming-${mon.speciesId}`,
      name: `Gezgin ${mon.name}`,
      title: 'Gezgin Efsanevi',
      quote: `✦ Gökyüzünden süzülen gizemli ${mon.name} (Lv.${mon.level}) belirdi! Hasarı bir sonraki karşılaşmaya taşınır.`,
      avatarType: 'cynthia',
      defaultDifficulty: 'Pro',
      team: [],
    }
    startRpgEncounter(
      {
        kind: 'wild',
        regionId: currentRegion.id,
        regionName: currentRegion.name,
        rewardGold: 450,
      },
      [mon],
      preset,
      'Pro',
    )
    telemetry.track({
      type: 'outbreak_event',
      regionId: currentRegion.id,
      speciesId: mon.speciesId,
      payload: { kind: 'roaming_legend', level: mon.level },
    })
  }, [currentRegion.id, currentRegion.name, roamingLegend, rpgParty, startRpgEncounter])

  // Faz 5: Apex Kulesi kat başlatma, yadigâr seçimi ve BP mağazası
  const handleStartTowerFloor = useCallback(() => {
    if (badges.length < TOWER_MIN_BADGES) {
      setMapBanner(`Apex Kulesi kilitli · Açmak için ${TOWER_MIN_BADGES} rozet gerekir (${badges.length}/${TOWER_MIN_BADGES}).`)
      setTowerOpen(false)
      return
    }
    if (rpgParty.every(m => m.fainted || m.currentHp <= 0)) {
      setMapBanner('Takımın bayıldı. Önce şifa kampına uğra.')
      return
    }
    if (encounterLocked.current) return
    const floor = tower.currentFloor + 1
    const baseLevel = Math.max(...rpgParty.filter(m => !m.fainted).map(m => m.level))
    const { team, title, isBoss } = buildTowerTeam(floor, baseLevel)
    const reward = towerRewardForFloor(floor)
    setTowerOpen(false)
    const preset: OpponentPreset = {
      id: `tower-floor-${floor}`,
      name: isBoss ? `Kule Şampiyonu (Kat ${floor})` : `Kule Meydan Okuyanı #${floor}`,
      title,
      quote: isBoss
        ? `👑 Apex Kulesi ${floor}. Kat Şampiyonu karşına çıktı! (${tower.relics.length} yadigâr aktif)`
        : `🏛️ Apex Kulesi ${floor}. Kat savaşı başlıyor!`,
      avatarType: isBoss ? 'cynthia' : 'red',
      defaultDifficulty: isBoss ? 'Master' : 'Pro',
      team: [],
    }
    startRpgEncounter(
      {
        kind: 'npc',
        regionId: currentRegion.id,
        regionName: 'Apex Kulesi',
        rewardGold: reward.gold,
      },
      team,
      preset,
      isBoss ? 'Master' : 'Pro',
    )
    if (tower.relics.length > 0) {
      setPlayerTeam(prev => applyTowerRelicsToParty(prev, tower.relics))
    }
    telemetry.track({
      type: 'tower_event',
      regionId: currentRegion.id,
      payload: { action: 'start_floor', floor, isBoss, relicsCount: tower.relics.length },
    })
  }, [badges.length, currentRegion.id, rpgParty, startRpgEncounter, tower.currentFloor, tower.relics])

  const handlePickTowerRelic = useCallback((relicId: TowerRelicId) => {
    setTower(prev => ({
      ...prev,
      relics: prev.relics.includes(relicId) ? prev.relics : [...prev.relics, relicId].slice(0, 4),
    }))
    setTowerPendingRelic(false)
    telemetry.track({ type: 'tower_event', regionId: currentRegion.id, payload: { action: 'pick_relic', relicId } })
  }, [currentRegion.id])

  const handleBuyTowerItem = useCallback((itemId: TowerShopItem['id']): boolean => {
    const item = TOWER_SHOP_ITEMS.find(i => i.id === itemId)
    if (!item || tower.points < item.cost) return false
    if (itemId === 'shinyCharm' && tower.shinyCharm) return false
    setTower(prev => ({
      ...prev,
      points: Math.max(0, prev.points - item.cost),
      shinyCharm: itemId === 'shinyCharm' ? true : prev.shinyCharm,
    }))
    if (itemId === 'masterball') setInventory(inv => ({ ...inv, masterball: inv.masterball + 1 }))
    if (itemId === 'evoCrystal') setInventory(inv => ({ ...inv, evoCrystal: inv.evoCrystal + 1 }))
    if (itemId === 'skillShard') setInventory(inv => ({ ...inv, skillShard: inv.skillShard + 1 }))
    telemetry.track({ type: 'tower_event', regionId: currentRegion.id, payload: { action: 'buy_bp', itemId, cost: item.cost } })
    return true
  }, [currentRegion.id, tower.points, tower.shinyCharm])

  // Faz 6: %100 Bölge Keşfi Gizli Sunak Hazinesi
  const handleClaimSecretShrine = useCallback((regionId: string) => {
    if (claimedSecretShrines.includes(regionId)) return
    const base = SECRET_SHRINE_REWARDS[regionId] ?? SECRET_SHRINE_REWARDS['verdant-meadow']
    const reward = { ...base, gold: base.gold * rates.gold }
    setClaimedSecretShrines(list => [...list, regionId])
    setInventory(inv => ({
      ...inv,
      gold: inv.gold + reward.gold,
      evoCrystal: inv.evoCrystal + reward.evoCrystal,
      skillShard: inv.skillShard + reward.skillShard,
      summonShard: inv.summonShard + (reward.summonShard ?? 0),
      masterball: inv.masterball + reward.masterball,
    }))
    telemetry.track({ type: 'secret_shrine_claimed', regionId, payload: { gold: reward.gold, masterball: reward.masterball } })
    soundEngine.playLevelUp()
    const parts = [
      `+${reward.gold} G`,
      reward.evoCrystal ? `+${reward.evoCrystal} Kristal` : '',
      reward.skillShard ? `+${reward.skillShard} Beceri` : '',
      reward.summonShard ? `+${reward.summonShard} Çağırma Parçası` : '',
      reward.masterball ? '+1 Master Ball!' : '',
    ].filter(Boolean)
    const msg = `✨ ${reward.label} açıldı! ${parts.join(' · ')}`
    setMapBanner(msg)
    announce(msg)
  }, [rates.gold, claimedSecretShrines])

  // Faz 7: Hayalet Takım Düellosu
  const handleStartGhostDuel = useCallback((ghostTrainerName: string, ghostTeam: PokemonInstance[]) => {
    if (rpgParty.every(m => m.fainted || m.currentHp <= 0)) {
      setMapBanner('Takımın bayıldı. Önce şifa kampına uğra.')
      return
    }
    if (encounterLocked.current) return
    setTrainerCardOpen(false)
    const preset: OpponentPreset = {
      id: `ghost-${Date.now()}`,
      name: `Hayalet ${ghostTrainerName}`,
      title: 'Hayalet Takım Düellosu',
      quote: `🃏 ${ghostTrainerName} adlı eğitmenin kayıtlı takımıyla düello başlıyor!`,
      avatarType: 'cynthia',
      defaultDifficulty: 'Pro',
      team: [],
    }
    startRpgEncounter(
      {
        kind: 'npc',
        regionId: currentRegion.id,
        regionName: 'Hayalet Arena',
        rewardGold: 220,
      },
      ghostTeam,
      preset,
      'Pro',
    )
  }, [currentRegion.id, rpgParty, startRpgEncounter])

  const traceSeed = hash32(`${saveId}:${traces.trips}`)
  const startTrace = (speciesId: string, giftIndex: number, supported: boolean) => {
    const now = Date.now()
    if (screen !== 'map' || encounterLocked.current) return 'Önce haritaya dön.'
    if (trailActive(trail, now)) return 'Haritada hâlâ bir iz var. Tamamla veya süresinin dolmasını bekle.'
    const event = naturalEventRef.current
    if (event?.regionId === currentRegion.id && event.endsAt > now) return 'Bölgedeki doğa olayı bitince tekrar dene.'
    const ready = rpgParty.filter(mon => !mon.fainted && mon.currentHp > 0)
    if (!ready.length) return 'Önce takımını iyileştir.'
    const period = gameTimeAt(readCycleMs()).period
    const gift = traces.gifts[giftIndex]
    const target = traceTargets(currentRegion, period, pokedexDiscovery, gift,
      traces.sales >= SUPPORT_SALES, traceSeed).find(row => row.mon.speciesId === speciesId && row.supported === supported)
    if (!target) return 'Bölgedeki hedefler değişti. Yeniden seç.'
    const trace = { gift: gift && { speciesId: gift.speciesId, stat: gift.stat, ivPercent: gift.ivPercent }, supported, chance: target.chance }
    const site = missionOf(journal, currentRegion.id)
    const avoid: GridPoint[] = [...mapInteractions(currentRegion, stories, pickups), ...activeMarks(worldMarks, now, currentRegion.id)]
    if (site && journal.entries[site.id]) avoid.push(site)
    const route = planTrail(currentRegion, playerPos, { sourceId: 'trace', speciesId, period, now, length: 4, avoid })
    if (!route) return 'Burada yol yok. Açık bir alana yürüyüp tekrar dene.'
    const wildShinyMult = rates.shiny * (campBuff ? (recipeById(campBuff.recipeId)?.shinyMultiplier ?? 1) : 1) * (tower.shinyCharm ? 2 : 1)
    const individual = rollWildIndividual(currentRegion, Math.max(...ready.map(m => m.level)), target.mon.baseStats, false, false, wildShinyMult)
    if (gift) individual.ivs = traceIvs(gift, individual.ivs, () => rollWildIvs(target.mon.baseStats, individual.shiny))
    setTrail({ ...route, trace, individual })
    setBagModalMode(null)
    setMapBanner(`${target.mon.name} · Numaralı izleri sırayla takip et`)
    soundEngine.playClick()
  }

  const triggerWildEncounter = useCallback(
    (isShrine = false, forced?: TrailRoute, search = false) => {
      if (rpgParty.every((m) => m.fainted || m.currentHp <= 0)) {
        setMapBanner("Takımın bayıldı. Kalp simgeli şifa kampına git.")
        return
      }
      const teamLevel = Math.max(...rpgParty.filter(m => !m.fainted).map(m => m.level))
      if (encounterLocked.current) return
      const { period } = gameTimeAt(readCycleMs())
      // Hatırlanan birey uygun olduğunda rastgele çekiliş yerine o birey döner.
      const pending = naturalEventRef.current
      const now = Date.now()
      const evt = pending && forced?.uid === pending.targetUid ? pending : null
      if (evt && (evt.regionId !== currentRegion.id || now < evt.omenUntil || now >= evt.endsAt)) return
      const remembered = forced || search || isShrine ? undefined : memoryFor(wildMemory, currentRegion.id)
        .filter(entry => entry.uid !== pending?.targetUid)
        .find(entry => {
          const when = activity(entry.speciesId)
          return (when === 'both' || when === period) && returnEligible(entry, Date.now(), currentRegion.id).eligible
        })
      fromTrail.current = !!forced && !evt
      const wildShinyMult = rates.shiny * (campBuff ? (recipeById(campBuff.recipeId)?.shinyMultiplier ?? 1) : 1) * (tower.shinyCharm ? 2 : 1)
      let target: PokemonInstance
      const source = forced ?? remembered
      if (source) {
        const savedIndividual = evt?.individual ?? forced?.individual ?? remembered
        const base = findPokedexTemplate(source.speciesId)?.baseStats
        const individual = savedIndividual ?? rollWildIndividual(currentRegion, teamLevel, base, false, qaActive && qa.has('shiny'), wildShinyMult)
        const shiny = !!individual.shiny
        const ivs = individual.ivs ?? rollWildIvs(base, shiny)
        if (evt && !evt.individual) {
          naturalEventRef.current = { ...evt, individual: { level: individual.level, shiny, ivs } }
          setNaturalEvent(naturalEventRef.current)
        }
        target = {
          ...createPokemonAtLevel(source.speciesId, individual.level, { caughtBiome: currentRegion.name, ivs }),
          encounterTier: forced?.trace ? speciesTier(source.speciesId)
            : encountersFor(currentRegion, forced?.period ?? period).find(e => e.mon.speciesId === source.speciesId)?.tier,
          encounterChance: forced?.trace?.chance,
          uid: source.uid, shiny, shieldBreaks: evt?.individual?.shieldBreaks ?? remembered?.shieldBreaks,
        }
      } else {
        target = rollWildPokemonForRegion(currentRegion, isShrine, teamLevel, period, qaActive && qa.has('shiny'), wildShinyMult, rates.wildBoosts)
      }
      if (forced?.trace) {
        const next = spendTrace(traces, forced.trace)
        if (!next || (!qaActive && !flushSave.current?.({ traces: next, trail: null }))) {
          setMapBanner('İz kullanılamadı. Kayıt durumunu kontrol et.')
          return
        }
        setTraces(next)
      }
      if (remembered) {
        setWildMemory(list => list.map(item => item.uid === remembered.uid ? completeReturn(item, Date.now()) : item))
        setMapBanner(target.name + ' seni hatırladı · ' + (remembered.returns + 1) + '. karşılaşma')
        if (remembered.mirrorMoveId) {
          setMirrorState({ ...initialMirrorState(), phase: 'copied', moveId: remembered.mirrorMoveId })
        }
      }
      setSpecialKind(evt?.kind ?? (remembered?.special === 'mirror' || remembered?.special === 'giant' ? remembered.special : null))
      setWildProgress(step => step === 'start' ? 'seen' : step)
      const wildPreset: OpponentPreset = {
        id: `wild-${target.speciesId}`,
        name: `Vahşi ${target.shiny ? 'Shiny ' : ''}${target.name}`,
        title: isShrine ? 'Nadir sunak' : currentRegion.name,
        quote: forced?.trace
          ? `${target.shiny ? '✦ Shiny ' : ''}${target.name} izlerin sonunda belirdi!${forced.trace.gift ? ' ' + HIGHLIGHT_LABEL[forced.trace.gift.stat] + ' IV 31/31.' : ''}`
          : target.shiny
          ? `✦ Shiny ${target.name} belirdi! ${ivQuality(target.ivs).perfect} statı 31/31.`
          : isShrine ? `Çağrına ${target.name} (Lv.${target.level}) yanıt verdi!`
          : `${currentRegion.name} bölgesinde vahşi bir ${target.name} (Lv.${target.level}) belirdi!`,
        avatarType: 'rick',
        defaultDifficulty: 'Easy',
        team: [],
      }
      const campShinyMult = campBuff ? (recipeById(campBuff.recipeId)?.shinyMultiplier ?? 1) : 1
      const hasSavedIndividual = Boolean(evt?.individual ?? forced?.individual ?? remembered)
      const wildShinyOdds = resolveWildEncounterShinyOdds({
        isShrine,
        hasSource: Boolean(source),
        hasSavedIndividual,
        forceShiny: qaActive && qa.has('shiny'),
        eventMultiplier: rates.shiny,
        campShinyMultiplier: campShinyMult,
        hasShinyCharm: tower.shinyCharm,
      })
      startRpgEncounter(
        {
          kind: 'wild',
          fromShrine: isShrine,
          regionId: currentRegion.id,
          regionName: currentRegion.name,
          rewardGold: wildGold(target, teamLevel),
        },
        [target],
        wildPreset,
        'Easy',
        wildShinyOdds,
      )
      return true
    },
    [rates.wildBoosts, rates.shiny, campBuff, currentRegion, readCycleMs, rpgParty, startRpgEncounter, tower.shinyCharm, wildMemory, traces, qaActive, qa],
  )

  // Ödül ve çağrı hakkı, sonuç gösterilmeden önce aynı kayıt içinde kesinleşir.
  const commitJournal = (next: Journal, stock = inventory) => {
    if (!qaActive && (saveBlocked || !flushSave.current?.({ journal: next, inventory: stock }))) return false
    setJournal(next)
    if (stock !== inventory) setInventory(stock)
    return true
  }
  const journalCommand = (command: JournalCommand) => {
    if (screen !== 'map' || encounterLocked.current) return false
    const current = book.current
    if (command.type === 'track') {
      if (command.id != null && !trackable(current, command.id)) return false
      return commitJournal({ ...current, tracked: command.id })
    }
    if (command.type === 'visit') {
      setJournal(advance(current, currentRegion.id, command.event))
      return true
    }
    if (command.type === 'solve' || command.type === 'shortcut') {
      const site = siteAccess(current, rpgParty, currentRegion.id, playerPos)
      if (!site) return false
      if (command.type === 'solve') {
        if (siteSolved(current, site) || site.right !== command.answer) return false
        return commitJournal(advance(current, currentRegion.id, { partnerSite: site.id }))
      }
      if (!siteSolved(current, site)) return false
      const y = currentRegion.tiles.findIndex(row => row.includes('heal'))
      if (y < 0) return false
      const x = currentRegion.tiles[y].indexOf('heal')
      setPlayerPos({ x, y })
      setJournal(advance(current, currentRegion.id, { camp: true }))
      handleHealParty(currentRegion.id, x, y)
      return true
    }
    const q = questById.get(command.id)
    if (!q) return false
    if (command.type === 'claim') {
      const payout = claim(current, q, inventory, rates.gold)
      if (!payout) return false
      const prize = payout.inventory.gold - inventory.gold
      const softCap = softLevelCapForBadges(badges.length)
      const qXp = reward(q).xp
      const xpResults = rpgParty.map(mon => applyBonusXp(mon, qXp, softCap))
      const updatedParty = xpResults.map(r => r.pokemon)
      const ok = commitJournal(payout.journal, payout.inventory)
      if (ok) {
        if (xpResults.some(r => r.gained > 0)) {
          setRpgParty(updatedParty)
          if (xpResults.some(r => r.pokemon.level > (rpgParty.find(m => m.uid === r.pokemon.uid)?.level ?? r.pokemon.level))) {
            soundEngine.playLevelUp()
          }
          for (const r of xpResults) {
            if (r.evolution) {
              markPokedex(r.pokemon.speciesId, 'caught')
              setEvoCeremony(cur => cur ?? r.evolution)
            }
          }
          setPendingEvolutions(xpResults.filter(r => r.needsChoice).map(r => r.pokemon.uid))
        }
        announce(`Ödül alındı: ${q.title} · +${prize} G · +${qXp} XP`)
        telemetry.track({ type: 'quest_event', regionId: q.region, payload: { action: 'complete', questId: q.id, archetype: 'archetype' in q ? q.archetype : 'story', goldEarned: prize } })
      }
      return ok
    }
    if (command.type === 'decline') {
      const next = decline(current, q)
      const ok = next !== current && commitJournal(next)
      if (ok) telemetry.track({ type: 'quest_event', regionId: q.region, payload: { action: 'decline', questId: q.id, archetype: 'archetype' in q ? q.archetype : 'story' } })
      return ok
    }
    if (currentRegion.id !== q.region) return false
    if (command.type === 'accept' && !('paths' in q) && !('route' in q)) {
      const balls = inventory.pokeball + inventory.greatball + inventory.ultraball + inventory.masterball
      if (offerFor(current, q.owner, daylight.period, rpgParty.length, balls) !== q) return false
    }
    const next = command.type === 'accept'
      ? accept(current, q, command.path, badges.includes(currentRegion.badgeId))
      : finish(current, q)
    const ok = next !== current && commitJournal(next)
    if (ok && command.type === 'accept') {
      telemetry.track({ type: 'quest_event', regionId: q.region, payload: { action: 'accept', questId: q.id, archetype: 'archetype' in q ? q.archetype : 'story' } })
    }
    return ok
  }
  const callShrine = (): ShrineResult => {
    if (screen !== 'map' || encounterLocked.current || currentRegion.tiles[playerPos.y]?.[playerPos.x] !== 'shrine'
      || !rpgParty.some(m => !m.fainted && m.currentHp > 0)) return 'blocked'
    const next = spendCharge(book.current, currentRegion.id)
    if (next === book.current) return 'blocked'
    if (!commitJournal(next)) return 'saveError'
    if (Math.random() >= SHRINE_CALL_CHANCE) return 'silent'
    return triggerWildEncounter(true) ? 'answered' : 'blocked'
  }

  const handleChallengeNpc = useCallback(
    (npc: MapNpc) => {
      if (npc.role === 'boss') {
        const bossGate = bossChallengeGate(currentRegion, defeatedNpcIds, badges)
        if (!bossGate.unlocked) {
          setMapBanner(bossGate.reason)
          return
        }
      }
      if (rpgParty.every((m) => m.fainted || m.currentHp <= 0)) {
        setMapBanner('Savaştan önce kalp simgeli kampta takımını iyileştir.')
        return
      }
      const rematch = defeatedNpcIds.includes(npc.id) || (npc.role === 'boss' &&
        (badges.includes(currentRegion.badgeId) || !!seasons[currentRegion.id]?.closed))
      const foeMons = npc.teamSpec.map((spec, idx) => {
        const mon = createPokemonAtLevel(spec.speciesId, spec.level, { revealed: idx === 0 })
        return npc.role === 'boss' && idx === 0
          ? { ...mon, shield: 2, maxShield: 2, masterPhase: 1 as const }
          : mon
      })
      const npcPreset: OpponentPreset = {
        id: npc.id,
        name: npc.name,
        title: npc.title,
        quote: npc.quote,
        avatarType: npc.role === 'boss' ? 'cynthia' : 'rick',
        defaultDifficulty: npc.role === 'boss' ? 'Master' : 'Pro',
        team: [],
      }
      const masteryRegionId = npc.role === 'boss' && rematch && badges.includes(currentRegion.badgeId)
        ? currentRegion.id : undefined
      startRpgEncounter(
        {
          kind: npc.role === 'boss' ? 'boss' : 'npc',
          regionId: currentRegion.id,
          regionName: currentRegion.name,
          npcId: npc.id,
          npcName: npc.name,
          rematch,
          masteryRegionId,
          ...trainerRewards(npc, rematch),
        },
        foeMons,
        npcPreset,
        npc.role === 'boss' ? 'Master' : 'Pro',
      )
    },
    [currentRegion, badges, seasons, defeatedNpcIds, rpgParty, startRpgEncounter],
  )

  const startWatchBattle = useCallback(() => {
    if (rpgParty.every(m => m.fainted || m.currentHp <= 0)) {
      setMapBanner('Savaştan önce kalp simgeli kampta takımını iyileştir.')
      return
    }
    const round = watch.round
    if (round >= WATCH_ROUNDS) return
    const region = watchRegion(round)
    const leader = region.npcs.find(npc => npc.role === 'boss')
    if (!leader) return
    const modifier = watchModifier(round)
    const foeMons = leader.teamSpec.map((spec, idx) => {
      const mon = createPokemonAtLevel(spec.speciesId, spec.level, { revealed: idx === 0 })
      return idx === 0 ? { ...mon, shield: 2, maxShield: 2, masterPhase: 1 as const } : mon
    })
    const preset: OpponentPreset = {
      id: leader.id,
      name: leader.name,
      title: leader.title,
      quote: leader.quote,
      avatarType: 'cynthia',
      defaultDifficulty: 'Master',
      team: [],
    }
    setWatchOpen(false)
    startRpgEncounter(
      {
        kind: 'boss',
        regionId: region.id,
        regionName: region.name,
        npcId: leader.id,
        npcName: leader.name,
        rematch: true,
        rewardGold: 0,
        watch: { round, modifier },
      },
      foeMons,
      preset,
      'Master',
    )
    telemetry.track({ type: 'watch_event', regionId: region.id, payload: { action: 'start_round', round, modifier } })
  }, [rpgParty, startRpgEncounter, watch.round])

  const handleHealParty = useCallback((regionId: string, x: number, y: number) => {
    soundEngine.playSendOut()
    setLastCamp({ regionId, x, y })
    setRpgParty(prev => prev.map(healAtCamp))
    setMapBanner('Takımın iyileşti. PP ve tek kullanımlık eşyalar yenilendi.')
    telemetry.track({ type: 'heal_camp', regionId, payload: { kind: 'rest', x, y } })
  }, [])

  const repairCost = effectiveRepairCost(shieldRepairCost(rpgParty), trainerLevelInfo.level)
  const repairedParty = useRef<PokemonInstance[] | null>(null)
  const handleRepair = (uid?: string) => {
    if (screen !== 'map' || currentRegion.tiles[playerPos.y]?.[playerPos.x] !== 'heal' ||
      encounterLocked.current || repairedParty.current === rpgParty) return
    const selected = rpgParty.find(m => m.uid === uid)
    if (uid && !selected) return
    const cost = selected ? effectiveRepairCost(individualRepairCost(selected), trainerLevelInfo.level) : repairCost
    if (!cost || inventory.gold < cost) return
    repairedParty.current = rpgParty
    setInventory(inv => ({ ...inv, gold: inv.gold - cost }))
    setRpgParty(prev => prev.map(m => !uid || m.uid === uid ? restoreShield(m) : m))
    setMapBanner((selected ? selected.name + ' · Kalkan yenilendi' : 'Kalkanlar yenilendi') + ' · −' + cost + ' altın')
    telemetry.track({ type: 'heal_camp', regionId: currentRegion.id, speciesId: selected?.speciesId, payload: { kind: 'repair', cost, all: !uid } })
  }

  const iceEntry = useRef<typeof playerPos | null>(null)
  useEffect(() => {
    if (screen !== 'map' || currentRegion.tiles[playerPos.y]?.[playerPos.x] !== 'water') return
    const remaining = iceCrossingEndsAt(worldMarks, currentRegion.id) - Date.now()
    const timer = window.setTimeout(() => {
      setPlayerPos(iceEntry.current ?? currentRegion.spawn)
      setMapBanner('Buz çözüldü · Kıyıya döndün')
    }, Math.max(0, remaining))
    return () => window.clearTimeout(timer)
  }, [screen, currentRegion, playerPos, worldMarks])

  const handleMoveStep = useCallback(
    (dx: number, dy: number) => {
      if (encounterLocked.current) return
      const nx = playerPos.x + dx
      const ny = playerPos.y + dy
      if (nx < 0 || ny < 0 || nx >= currentRegion.width || ny >= currentRegion.height) return
      const tile = currentRegion.tiles[ny][nx]
      const onIce = iceCrossing(currentRegion, worldMarks, Date.now()).has(`${nx},${ny}`)
      if (!stepAllowed(tile, onIce)) return
      if (onIce && currentRegion.tiles[playerPos.y][playerPos.x] !== 'water') {
        iceEntry.current = playerPos
      }

      setPlayerPos({ x: nx, y: ny })
      setJournal(walk(book.current, currentRegion.id, tile, nx, ny, gameTimeAt(readCycleMs()).period))
      setEggs(prev => {
        if (!prev.length) return prev
        const { next, ready } = stepEggs(prev, 1)
        if (ready && prev.find(e => e.id === ready.id)!.stepsDone < ready.stepsRequired) {
          setMapBanner(`${EGG_VARIANT_INFO[ready.variant].name} hazır! Bildirime veya kampa tıkla.`)
          soundEngine.playCatch()
        }
        return next
      })

      const now = Date.now()
      const active = naturalEventRef.current
      const local = active?.regionId === currentRegion.id ? active : null
      if (local && now >= local.endsAt) {
        handleEventClosed(local.endsAt)
        if (local.route?.steps.some(p => p.x === nx && p.y === ny)) return
      }
      const route = local && now >= local.omenUntil && now < local.endsAt ? local.route : null
      const following = trail?.regionId === currentRegion.id && trailActive(trail, now)
      if (trail && !following) setTrail(null)
      const path = route ?? (following ? trail : null)
      if (path) {
        const step = trailStep(path, { x: nx, y: ny })
        if (step === 'advance') {
          const advanced = advanceTrail(path)
          if (trailComplete(advanced)) {
            if (triggerWildEncounter(false, advanced) && !route) {
              setJournal(advance(book.current, currentRegion.id, { trail: true }))
              recordEvent('trails')
              setTrail(null)
            }
            return
          }
          if (route && local) {
            naturalEventRef.current = { ...local, route: advanced }
            setNaturalEvent(naturalEventRef.current)
          } else setTrail(advanced)
          setMapBanner('İz sürülüyor · ' + advanced.stepIndex + '/' + advanced.steps.length)
          return
        }
        if (step === 'wrong' && !route) {
          setTrail(scareTrail(path, now))
          setMapBanner(path.trace ? 'İz kayboldu · Hakkın duruyor, çantadan tekrar dene' : 'Yanlış yön · iz ürküttü, birey kaçtı')
          return
        }
      }

      if (!active && ['ground', 'path', 'grass', 'crystal', 'bridge', 'stairs'].includes(tile)) {
        const time = gameTimeAt(readCycleMs())
        const profile = eventProfile(currentRegion.id)
        const candidate = !following && eventSteps.current + 1 >= EVENT_STEP_THRESHOLD
          ? planTrail(currentRegion, { x: nx, y: ny }, { now, period: time.period, avoid: pickupTiles }) : null
        const { check, steps } = advanceEvent({
          region: currentRegion, period: time.period, steps: eventSteps.current, now,
          remainingPeriodMs: time.remainingSeconds * 1000, lastClosedAt: lastEventClosedAt.current,
          activeEvent: null, teamUsable: rpgParty.some(m => !m.fainted && m.currentHp > 0),
          routeFree: !!candidate,
          rand: qaActive && qa.has('qaEventRoll') ? () => Number(qa.get('qaEventRoll')) : Math.random,
        })
        setEventSteps(steps)
        if (profile && candidate && check.ok) {
          const species = profile.kind === 'giant'
            ? pickGiantSpecies(encountersFor(currentRegion, time.period).map(e => e.mon.speciesId), currentRegion.id)
            : rollWildPokemonForRegion(currentRegion, false, 10, time.period).speciesId
          if (species) {
            const seeded = startEvent(currentRegion.id, profile.kind, species, 'event-' + now, now, EVENT_STEP_THRESHOLD, check.roll)
            seeded.route = { ...candidate, uid: seeded.targetUid, speciesId: species, expiresAt: seeded.endsAt }
            naturalEventRef.current = seeded
            setNaturalEvent(seeded)
            setSpecialEncounter({ id: seeded.id, uid: seeded.targetUid, completed: false })
            setMapBanner(EVENT_PHASE_LABEL.omen + ' · ' + profile.omen)
            return
          }
        }
      }

      if (tile === 'heal') {
        handleHealParty(currentRegion.id, nx, ny)
      } else if (tile === 'shop') {
        setBagModalMode('shop')
      } else if (tile === 'portal') {
        const gate = regionGate(currentRegion, badges)
        if (!gate.unlocked) {
          setMapBanner('Geçit kilitli · ' + gate.requirement)
        } else if (gate.next) {
          const nextReg = gate.next
          const fromRegion = currentRegion.id
          changeRegion(nextReg.id)
          setCurrentRegionId(nextReg.id)
          setPlayerPos(nextReg.spawn)
          setMapBanner(`${nextReg.name} · Vahşi Lv.${nextReg.levelRange[0]}–${nextReg.levelRange[1]}`)
          soundEngine.playSendOut()
          telemetry.track({
            type: 'region_travel',
            regionId: nextReg.id,
            payload: { fromRegion, toRegion: nextReg.id, via: 'portal_step' },
          })
        } else setMapBanner(gate.goal)
      } else if (tile === 'shrine') {
        // Çağrıyı oyuncu sunak penceresinden başlatır.
        return
      } else if (tile === 'grass' || tile === 'crystal' || onIce || markAt(worldMarks, Date.now(), currentRegion.id, nx, ny)) {
        // İşaretli karede av oranı 1,5 katına çıkar; işaret düz zeminde de çekiliş başlatır.
        if (Math.random() < WILD_STEP_CHANCE * encounterMultiplier(worldMarks, Date.now(), currentRegion.id, nx, ny)) {
          triggerWildEncounter(false)
          return
        }
        if (!following && !local && Math.random() < 0.12) {
          const period = gameTimeAt(readCycleMs()).period
          const planned = planTrail(currentRegion, { x: nx, y: ny }, { now, period, avoid: pickupTiles })
          if (planned) {
            const teamLevel = Math.max(1, ...rpgParty.filter(m => !m.fainted).map(m => m.level))
            const wildShinyMult = rates.shiny * (campBuff ? (recipeById(campBuff.recipeId)?.shinyMultiplier ?? 1) : 1) * (tower.shinyCharm ? 2 : 1)
            const target = rollWildPokemonForRegion(currentRegion, false, teamLevel, period, false, wildShinyMult, rates.wildBoosts)
            setTrail({ ...planned, speciesId: target.speciesId, individual: {
              level: target.level, shiny: !!target.shiny, ivs: target.ivs!,
            } })
            setMapBanner('Taze iz bulundu · sarı noktaları sırayla izle')
          }
        }
      }
    },
    [
      rates.shiny, rates.wildBoosts,
      currentRegion,
      setJournal,
      badges,
      changeRegion,
      handleEventClosed,
      recordEvent,
      qa,
      qaActive,
      setEventSteps,
      handleHealParty,
      playerPos,
      pickupTiles,
      triggerWildEncounter,
      trail,
      readCycleMs,
      rpgParty,
      worldMarks,
      campBuff,
      tower.shinyCharm,
    ],
  )

  const handleClaimRoadmapMilestone = useCallback((milestoneId: string): boolean => {
    const snapshot: RoadmapSnapshot = {
      badges,
      defeatedNpcIds,
      journal: book.current,
      exploration: exploration.current,
      mastery,
      pokedexCaughtCount: Object.values(pokedexDiscovery).filter(s => s === 'caught').length,
      towerBestFloor: tower.bestFloor,
      claimedSecretShrines,
    }
    const result = claimRoadmapMilestone(milestoneId, claimedMilestones, snapshot, inventory, rates.gold)
    if (!result) return false
    setClaimedMilestones(result.claimed)
    setInventory(result.inventory)
    telemetry.track({ type: 'milestone_claimed', regionId: currentRegion.id, payload: { milestoneId } })
    soundEngine.playLevelUp()
    const msg = `Yol haritası ödülü alındı · ${result.reward.label}`
    setMapBanner(msg)
    announce(msg)
    return true
  }, [rates.gold, badges, claimedMilestones, claimedSecretShrines, currentRegion.id, defeatedNpcIds, inventory, mastery, pokedexDiscovery, tower.bestFloor])

  const awardBattle = useCallback(async (
    team: PokemonInstance[], foes: PokemonInstance[], encounter: RpgEncounterContext, caught = false, activeUid?: string,
  ) => {
    consumeBattleMeal()
    const beforeReady = new Set(quests.filter(q => questStatus(book.current, q) === 'ready').map(q => q.id))
    const cleanVictory = team.every(m => !m.fainted && m.currentHp > 0)
    const updated = victory(book.current, encounter.regionId, {
      wild: encounter.kind === 'wild', caught, boss: encounter.kind === 'boss', shrine: !!encounter.fromShrine,
      species: foes[0].speciesId, team: participants.current.size >= 2,
      clean: cleanVictory, noItems: !Object.values(spent.current).some(Boolean),
    })
    const encounterRegion = WORLD_REGIONS.find(r => r.id === encounter.regionId)
    const regionOrder = encounter.regionName === 'Apex Kulesi'
      ? MAX_DROP_REGION_ORDER
      : (encounterRegion?.order ?? 1)
    const attackerLevel = resolveDropAttackerLevel(team, participants.current, activeUid)
    const foeLevel = foes.length ? Math.max(...foes.map(f => f.level)) : 1
    const eligibleForStreak = !encounter.rematch && attackerLevel - foeLevel <= 3
    const nextStreak = eligibleForStreak ? winStreak + 1 : winStreak
    if (eligibleForStreak) setWinStreak(nextStreak)
    setTrainerProfile(prev => ({
      ...prev,
      totalWins: (prev.totalWins ?? 0) + 1,
      bestWinStreak: Math.max(prev.bestWinStreak ?? 0, nextStreak),
    }))
    const firstSpeciesCatch = caught && !!foes[0] && pokedexDiscovery[foes[0].speciesId] !== 'caught'
    const softCap = softLevelCapForBadges(badges.length)
    const benchShare = benchShareFor(badges.length)
    const bases = team.map(mon => persistentForm(mon, rpgParty))
    const shares = bases.map(mon => rawBattleXp(mon, foes, encounter, participants.current.has(mon.uid), caught, benchShare, {
        softCap,
        firstSpeciesCatch,
        cleanVictory,
        winStreak: eligibleForStreak ? nextStreak : 0,
      }))
    awardingExp.current = true
    const exp = await battleExp(shares, qaActive).finally(() => { awardingExp.current = false })
    const results = bases.map((mon, i) => finalizeXpGain(mon, exp.xp[i], softCap))
    const anySoftCapped = results.some(r => r.softCapApplied)
    const party = results.map(r => r.pokemon)
    setJournal(recordPartner(updated, party, encounter.regionId, participants.current))
    const readyNow = quests.filter(q => questStatus(updated, q) === 'ready' && !beforeReady.has(q.id))
    if (readyNow.length) announce('Görev teslime hazır: ' + readyNow.map(q => q.title).join(', '))
    setPendingEvolutions(results.filter(r => r.needsChoice).map(r => r.pokemon.uid))
    const changes: string[] = []
    let earnedMasteryLabels: string[] = []
    if (encounter.masteryRegionId) {
      const bagKeys = ['potion', 'superPotion', 'hyperPotion', 'revive'] as const
      const bagUsed = bagKeys.some(key => (spent.current[key] ?? 0) > 0)
      const earned = evaluateMastery({ party: startingParty.current, bagUsed, shieldLost: playerShieldLost.current })
      const { next, added } = recordMastery(mastery, encounter.masteryRegionId, earned)
      if (added.length) {
        setMastery(next)
        const regionName = WORLD_REGIONS.find(r => r.id === encounter.masteryRegionId)?.name ?? ''
        const labels = added.map(id => MASTERY_RULES.find(rule => rule.id === id)?.label ?? id)
        earnedMasteryLabels = labels
        changes.push(`Ustalık: ${labels.join(', ')}`)
        announce(`${regionName} ustalık sınavı: ${labels.join(', ')} tamamlandı.`)
      }
    }
    const levelUps: LevelUpEntry[] = []
    for (const [i, result] of results.entries()) {
      if (result.evolution) {
        markPokedex(result.pokemon.speciesId, 'caught')
        setEvoCeremony(current => current ?? result.evolution)
      }
      if (result.gained > 0) {
        levelUps.push(levelUpEntry(
          team[i],
          result.pokemon,
          result.gained,
          result.learned.map(id => getMoveById(id)?.name ?? id),
          result.evolution?.to.name,
        ))
      }
      if (result.pokemon.level > team[i].level) changes.push(`${result.pokemon.name} Lv.${result.pokemon.level}`)
      if (result.learned.length) changes.push(`${result.pokemon.name} yeni hamle öğrendi · ${result.learned.map(id => getMoveById(id)?.name).join(', ')}`)
    }
    if (levelUps.some(entry => entry.toLevel > entry.fromLevel || entry.learned.length > 0)) {
      soundEngine.playLevelUp()
      emitVfx('levelUp', 'player')
      setLevelUpSummary(levelUps)
    }

    const { npcId, rewardBadge, rewardShards = 0, rewardCrystals = 0, rewardMasterball = 0 } = encounter
    const streakInfo = eligibleForStreak ? winStreakBonus(nextStreak) : { xpMult: 1, goldMult: 1, tier: 0 as const }
    const baseGold = caught ? 0 : encounter.rewardGold
    const cleanGoldBonus = !caught && cleanVictory && eligibleForStreak ? Math.round(baseGold * 0.1) : 0
    const streakGoldBonus = !caught && streakInfo.goldMult > 1 ? Math.round(baseGold * (streakInfo.goldMult - 1)) : 0
    const discoveryGoldBonus = firstSpeciesCatch ? firstCatchGoldBonus(regionOrder) : 0
    const goldBreakdown = calculateGoldEventBreakdown({
      baseGold,
      otherBonuses: [
        { id: 'clean', label: 'Temiz Zafer', amount: cleanGoldBonus },
        { id: 'streak', label: 'Galibiyet Serisi', amount: streakGoldBonus },
        { id: 'discovery', label: 'Yeni Tür Keşfi', amount: discoveryGoldBonus },
      ],
      eventMultiplier: rates.gold,
    })
    const gold = goldBreakdown.total
    if (npcId && !encounter.rematch) setDefeatedNpcIds(ids => [...ids, npcId])
    if (rewardBadge) {
      setBadges(ids => [...ids, rewardBadge.id])
      telemetry.track({ type: 'badge_earned', regionId: encounter.regionId, payload: { badgeId: rewardBadge.id } })
      const nextRegionAfterBadge = encounterRegion ? regionGate(encounterRegion, [...badges, rewardBadge.id]).next : null
      if (nextRegionAfterBadge) {
        telemetry.track({
          type: 'region_unlocked',
          regionId: nextRegionAfterBadge.id,
          payload: { unlockedByBadge: rewardBadge.id, fromRegion: encounter.regionId },
        })
      }
    }
    const dropMultiplier = dropLevelGapMultiplier(attackerLevel, foeLevel)
    const drop = battleDrop(encounter.kind, true, Math.random, {
      fromShrine: encounter.fromShrine,
      regionOrder,
      attackerLevel,
      foeLevel,
      rematch: encounter.rematch,
      bonusMult: trainerPerks.dropBonusMult,
    })
    const bonusGold = isGoldDrop(drop) ? GOLD_DROP_AMOUNT[drop] * rates.gold : 0
    const itemDrop = drop && !isGoldDrop(drop) ? drop : null
    if (gold || bonusGold || rewardBadge || rewardMasterball || itemDrop) {
      setInventory(inv => ({ ...inv, ...(itemDrop && { [itemDrop]: inv[itemDrop] + 1 }), gold: inv.gold + gold + bonusGold,
        skillShard: inv.skillShard + rewardShards, evoCrystal: inv.evoCrystal + rewardCrystals,
        masterball: inv.masterball + rewardMasterball }))
    }
    setPlayerTeam(party)
    if (!caught) setRpgParty(party)
    const totalEarnedGold = gold + bonusGold
    const briefParts: string[] = []
    if (totalEarnedGold > 0) briefParts.push(`+${totalEarnedGold.toLocaleString('tr-TR')} G`)
    if (rewardBadge) briefParts.push(rewardBadge.name)
    if (rewardShards > 0) briefParts.push(`+${rewardShards} Beceri Parçası`)
    if (rewardCrystals > 0) briefParts.push(`+${rewardCrystals} Evrim Kristali`)
    if (rewardMasterball > 0) briefParts.push(`+${rewardMasterball} Master Ball`)
    const leveledNames = results
      .filter(({ pokemon }, i) => pokemon.level > team[i].level)
      .map(({ pokemon }) => `${pokemon.name} Lv.${pokemon.level}`)
    if (leveledNames.length > 0) briefParts.push(leveledNames.slice(0, 2).join(', '))
    const region = rewardBadge && encounterRegion
    const gateNote = region ? regionGate(region, [...badges, region.badgeId]).goal : ''
    if (gateNote) briefParts.push(gateNote)
    const compactCosts = compactBattleReceipt(startingStock.current, spent.current, startingParty.current, team, itemDrop, rates.gold)
    const summary = [...briefParts, compactCosts].filter(Boolean).join(' · ')
    setMapBanner(summary)
    const badgesAfter = rewardBadge && !badges.includes(rewardBadge.id) ? [...badges, rewardBadge.id] : badges
    const gate = encounterRegion ? regionGate(encounterRegion, badgesAfter) : undefined
    const report = encounter.kind === 'boss' && !encounter.rematch
      ? buildSeasonReport({
          encounter,
          region: encounterRegion,
          nextRegion: gate?.next,
          badgesAfter,
          totalRegions: WORLD_REGIONS.length,
          gold,
          partyResults: results.map((res, i) => ({
            before: team[i],
            after: res.pokemon,
            gained: res.gained,
            learnedNames: res.learned.map(id => getMoveById(id)?.name ?? id),
            evolvedTo: res.evolution?.to.name,
          })),
          teamBeforeBattle: startingParty.current,
          teamAfterBattle: team,
          initialStock: startingStock.current,
          spent: spent.current,
          masteryLabels: earnedMasteryLabels,
          drop, goldMultiplier: rates.gold,
        })
      : null
    const outcomeNotes: string[] = []
    if (exp.rate > 1) outcomeNotes.push((language === 'en' ? 'Battle EXP' : 'Savaş EXP’si') + ' ×' + exp.rate)
    if (exp.offline) outcomeNotes.push(language === 'en' ? 'EXP service unavailable. Base EXP awarded.' : 'EXP servisine ulaşılamadı. Temel EXP verildi.')
    if (earnedMasteryLabels.length) outcomeNotes.push(`Ustalık: ${earnedMasteryLabels.join(', ')}`)
    if (gateNote) outcomeNotes.push(gateNote)
    if (firstSpeciesCatch) {
      outcomeNotes.push('Yeni Tür Keşfi! Tam XP ve keşif altın bonusu.')
    }
    if (cleanVictory && eligibleForStreak && !caught) outcomeNotes.push('Temiz Zafer bonusu: +%15 XP · +%10 Altın')
    if (eligibleForStreak && streakInfo.tier > 0) {
      outcomeNotes.push(`Galibiyet Serisi (${nextStreak}): +%${Math.round((streakInfo.xpMult - 1) * 100)} XP${streakInfo.goldMult > 1 ? ' · +%10 Altın' : ''}`)
    }
    if (encounter.rematch) outcomeNotes.push(`Rövanş: ganimet şansı %${Math.round(REMATCH_DROP_MULTIPLIER * 100)} (Seviye Şekeri ve Özel Küre düşmez).`)
    if (anySoftCapped) outcomeNotes.push(`Rozet Seviye Eşiği (Lv.${softCap}) · XP %15 · Yeni rozetle sınır yükselir.`)
    if (dropMultiplier < 1) {
      const gap = attackerLevel - foeLevel
      outcomeNotes.push(`Seviye farkı (+${gap}) nedeniyle ganimet şansı %${Math.round(dropMultiplier * 100)} uygulandı.`)
    }
    const outcomeReport = buildBattleVictoryOutcome({
      encounter,
      caught,
      subtitle: !caught && encounter.kind === 'wild' && foes[0] ? `Vahşi ${foes[0].name} yenildi` : undefined,
      gold,
      goldBreakdown,
      drop, goldMultiplier: rates.gold,
      shinyOdds: encounter.kind === 'wild' ? encounterShinyOddsRef.current : null,
      initialStock: startingStock.current,
      spent: spent.current,
      partyResults: results.map((res, i) => ({
        before: team[i],
        after: res.pokemon,
        gained: res.gained,
        learnedNames: res.learned.map(id => getMoveById(id)?.name ?? id),
        evolvedTo: res.evolution?.to.name,
        participated: participants.current.has(team[i].uid),
      })),
      teamBeforeBattle: startingParty.current,
      teamAfterBattle: team,
      notes: outcomeNotes,
    })
    const dropsLog = itemDrop ? [{ item: itemDrop, qty: 1, penalty: dropMultiplier < 1 }] : []
    telemetry.finishBattle({
      outcome: caught ? 'caught' : 'win',
      turns: turn,
      goldEarned: gold + bonusGold,
      drops: dropsLog,
      enemySpeciesId: foes[0]?.speciesId ?? null,
    })
    return { party, summary, report, outcomeReport }
  }, [language, qaActive, rates.gold, badges, consumeBattleMeal, emitVfx, markPokedex, mastery, pokedexDiscovery, rpgParty, setJournal, trainerPerks.dropBonusMult, turn, winStreak])

  const closeWild = useCallback((uid: string) => {
    setWildMemory(list => list.filter(entry => entry.uid !== uid))
    setSpecialEncounter(prev => prev?.uid === uid ? { ...prev, completed: true } : prev)
    if (naturalEventRef.current?.targetUid === uid) handleEventClosed(Date.now())
  }, [handleEventClosed])

  function leaveWild(target: PokemonInstance) {
    if (rpgEncounter?.kind !== 'wild') return
    if (target.fainted) return closeWild(target.uid)
    const event = naturalEventRef.current
    if (event?.targetUid === target.uid && event.individual) {
      naturalEventRef.current = { ...event, individual: { ...event.individual, shieldBreaks: target.shieldBreaks } }
      setNaturalEvent(naturalEventRef.current)
    }
    if (!failedCatch.current || !(fromTrail.current || target.shiny || specialKind)) return
    const now = Date.now()
    setWildMemory(list => rememberWild(list, {
      uid: target.uid, speciesId: baseForm(target).speciesId, level: target.level, regionId: rpgEncounter.regionId,
      ivs: target.ivs, shiny: target.shiny, special: specialKind ?? 'none', shieldBreaks: target.shieldBreaks,
      mirrorMoveId: mirrorOn ? mirrorState.moveId ?? undefined : undefined, now,
    }))
  }

  // Throw Pokéball in Wild RPG Battle
  const handleThrowPokeball = useCallback(
    async (ball: BallType) => {
      if (busyRef.current || settled.current || phase !== 'IDLE' || !isRpgBattle || rpgEncounter?.kind !== 'wild') return
      if (inventory[ball] <= 0) return
      if (cloudUser && !canReceive(rpgParty.length, pcBox.length)) {
        setBagModalMode(null)
        setPromptText(t('cloud.noSpace'))
        return
      }
      const target = foeTeam[foeActiveIndex]
      if (!target || target.fainted || target.currentHp <= 0 ||
        [...rpgParty, ...pcBox].some(mon => mon.uid === target.uid)) return
      // Aynı özel birey ikinci kez yakalanamaz.
      if (specialEncounter?.completed && specialEncounter.uid === target.uid) return

      busyRef.current = true
      if (ball !== 'masterball') setLastUsedBall(ball)
      setBagModalMode(null)
      setPhase('ANIMATING')
      spent.current[ball] = (spent.current[ball] ?? 0) + 1
      setInventory((inv) => ({ ...inv, [ball]: Math.max(0, inv[ball] - 1) }))

      const activeMealBonus = campBuff ? (recipeById(campBuff.recipeId)?.catchBonus ?? 0) : 0
      const baseChance = calculateCatchChance(target, ball)
      const chance = ball === 'masterball' ? 100 : Math.min(99, Math.round(baseChance + activeMealBonus * 100 + trainerPerks.catchBonusPct))
      const ballLabel =
        ball === 'masterball'
          ? 'Master Ball'
          : ball === 'ultraball'
          ? 'Ultra Ball'
          : ball === 'greatball'
          ? 'Great Ball'
          : 'Poké Ball'

      setPromptText(`${target.name} üzerine ${ballLabel} fırlattın! (%${chance} şans)`)
      appendLog({
        turn,
        side: 'you',
        kind: 'move',
        actorName: playerActive.name,
        actorSpeciesId: playerActive.speciesId,
        actorShiny: playerActive.shiny,
        text: `Vahşi ${target.name} üzerine ${ballLabel} fırlattın!`,
      })
      const caught = Math.random() * 100 <= chance
      telemetry.recordBattleBall(ball, caught)
      const reduced = prefersReducedMotion()
      emitVfx('catch', 'foe', { uid: target.uid, capture: { ball, caught } })
      if (!reduced) {
        soundEngine.playBallThrow()
        await sleep(CAPTURE_MS.verdict)
      }
      if (caught) soundEngine.playCatch()
      else soundEngine.playSendOut()
      await sleep(reduced ? 320 : captureDuration(caught) - CAPTURE_MS.verdict)
      setVfxEvents(events => events.filter(event => event.kind !== 'catch'))
      if (caught) {
        settled.current = true
        setCapturedBall(ball)
        setResearch(prev => recordResearchEvent(prev, target.speciesId, 'caught'))
        setWildProgress('caught')
        if (opponent.id.startsWith('outbreak-') && !outbreakResolvedRef.current) {
          outbreakResolvedRef.current = true
          setOutbreakProgress(prev => resolveOutbreakOutcome(syncOutbreakProgress(prev, activeOutbreak), activeOutbreak, 'caught'))
        }
        closeWild(target.uid)

        const capturedMon: PokemonInstance = {
          ...baseForm(target),
          seeded: false, flinched: false, hasActed: false,
          itemConsumed: false,
          caughtBall: ball,
          caughtBiome: rpgEncounter.regionName,
          stages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
          shield: target.maxShield,
          brokenTurns: 0,
        }
        // Ayna bireyi yakalandığında kopyaladığı hamleyi gerçekten öğrenir.
        const learned = mirrorOn && mirrorState.moveId ? getMoveById(mirrorState.moveId) : null
        if (learned && !capturedMon.moves.some(mv => mv.id === learned.id)) {
          const nextMoves = capturedMon.moves.length >= 4
            ? [...capturedMon.moves.slice(0, 3), rankedMove(learned)]
            : [...capturedMon.moves, rankedMove(learned)]
          capturedMon.mirrorMoveId = learned.id
          capturedMon.moves = nextMoves
          capturedMon.skillRanks = { ...capturedMon.skillRanks, [learned.id]: 1 }
          capturedMon.learnsetPool = [...new Set([...(capturedMon.learnsetPool ?? []), learned.id])]
        }

        markPokedex(capturedMon.speciesId, 'caught')
        if (target.speciesId !== capturedMon.speciesId) {
          setFoeTeam(team => team.map(mon => mon.uid === target.uid ? capturedMon : mon))
        }
        const { party, summary, outcomeReport } = await awardBattle(
          playerTeam,
          [capturedMon],
          rpgEncounter,
          true,
          playerTeam[playerActiveIndex]?.uid,
        )
        if (party.length < PARTY_LIMIT) setRpgParty([...party, capturedMon])
        else {
          setRpgParty(party)
          setPcBox(box => [...box, capturedMon])
        }
        const quality = ivQuality(capturedMon.ivs)
        const locationLabel = party.length < PARTY_LIMIT ? 'Takıma eklendi' : `PC ${pcBox.length + 1} konumuna gönderildi`
        const message = [`${capturedMon.shiny ? '✦ Shiny ' : ''}${capturedMon.name} yakalandı! IV %${quality.percent} · ${quality.label}`,
          capturedMon.shiny && `${quality.perfect} stat 31/31`,
          locationLabel, summary].filter(Boolean).join(' · ')
        setMapBanner(message)
        setCatchSummary(summary)
        setBattleOutcome({
          ...outcomeReport,
          title: `${capturedMon.shiny ? '✦ Shiny ' : ''}${capturedMon.name} yakalandı!`,
          subtitle: locationLabel,
        })
        // Yakalama da savaş kadar iz bırakır: haritada element işareti oluşur.
        if (rpgEncounter.kind === 'wild') {
          const catchMark = markFromElements(playerElements.current)
          if (catchMark) {
            setWorldMarks((prev) => addMark(prev, {
              regionId: rpgEncounter.regionId,
              x: playerPos.x,
              y: playerPos.y,
              kind: catchMark,
              now: Date.now(),
              sourceUid: playerUid,
            }))
          }
        }
        playerElements.current = []
        setPhase('VICTORY')
        setPromptText(message)
        appendLog({
          turn,
          side: 'system',
          kind: 'win',
          text: message,
        })
        busyRef.current = false
        return
      }

      failedCatch.current = true
      // Failed catch: foe takes turn
      spawnFloatingText('foe', 'KURTULDU!', 'resisted')
      appendLog({
        turn,
        side: 'foe',
        kind: 'status',
        text: `Olamaz! Vahşi ${target.name} toptan kurtuldu!`,
      })
      await sleep(450)

      await takeFoeTurn(playerTeam, playerActiveIndex)
    },
    [
      appendLog,
      activeOutbreak,
      campBuff,
      opponent.id,
      trainerPerks.catchBonusPct,
      emitVfx,
      takeFoeTurn,
      closeWild,
      foeActiveIndex,
      foeTeam,
      inventory,
      isRpgBattle,
      markPokedex,
      playerPos.x,
      playerPos.y,
      playerUid,
      playerActive.name,
      playerActive.speciesId,
      playerActive.shiny,
      playerActiveIndex,
      playerTeam,
      rpgEncounter,
      rpgParty,
      awardBattle,
      pcBox, phase,
      cloudUser, t,
      spawnFloatingText,
      turn,
      mirrorState.moveId,
      specialEncounter,
      mirrorOn,
    ],
  )

  const handleUseHealingItem = async (
    itemKey: 'potion' | 'superPotion' | 'hyperPotion' | 'revive',
    partyIdx: number,
  ) => {
    if (inventory[itemKey] <= 0) return
    if (screen === 'rpg-battle' && rpgEncounter?.watch?.modifier === 'no-bag') {
      setBagModalMode(null)
      appendLog({ turn, side: 'system', kind: 'status', text: 'Fener Nöbeti · Çanta bu turda kapalı.' })
      return
    }
    if (screen === 'rpg-battle' && (busyRef.current || phase !== 'IDLE')) return
    const targetList = screen === 'rpg-battle' ? playerTeam : rpgParty
    const mon = targetList[partyIdx]
    if (!mon) return

    const nextHp = healedHp(mon, itemKey)
    if (nextHp <= mon.currentHp) return
    const fainted = false

    soundEngine.playSendOut()
    setInventory((inv) => ({ ...inv, [itemKey]: inv[itemKey] - 1 }))
    telemetry.track({ type: 'item_use', regionId: currentRegion.id, payload: { item: itemKey, qty: 1, context: screen === 'rpg-battle' ? 'battle' : 'bag' } })
    const updatedList = targetList.map((m, i) =>
      i === partyIdx ? { ...m, currentHp: nextHp, fainted } : m,
    )
    if (screen !== 'rpg-battle') {
      setRpgParty(updatedList)
      return
    }

    spent.current[itemKey] = (spent.current[itemKey] ?? 0) + 1
    // Savaşta eşya kullanmak bir tur harcar: rakip hemen karşılık verir.
    const itemLabel = { potion: 'İksir', superPotion: 'Süper İksir', hyperPotion: 'Hiper İksir', revive: 'Canlandırıcı' }[itemKey]
    busyRef.current = true
    setBagModalMode(null)
    setPhase('ANIMATING')
    setPlayerTeam(updatedList)
    const healed = nextHp - mon.currentHp
    if (partyIdx === playerActiveIndex) spawnFloatingText('player', `+${healed} HP`, 'heal', itemLabel)
    appendLog({
      turn,
      side: 'you',
      kind: 'status',
      hpChange: healed,
      text: `${mon.name}, ${itemLabel} ile ${healed} HP yeniledi.`,
    })
    setPromptText(`${mon.name} üzerine ${itemLabel} kullanıldı!`)

    await sleep(battlePace().short)
    await takeFoeTurn(updatedList, playerActiveIndex)
  }

  const handleUseXpCandy = (itemKey: XpCandyKey, partyIdx: number, count = 1) => {
    if (screen !== 'map' || inventory[itemKey] <= 0) return
    const mon = rpgParty[partyIdx]
    if (!mon) return
    const softCap = softLevelCapForBadges(badges.length)
    const allowed = Math.min(Math.max(1, Math.floor(count)), inventory[itemKey])
    const result = allowed > 1 ? applyXpCandyBatch(mon, itemKey, allowed, softCap) : (() => {
      const single = applyXpCandy(mon, itemKey, softCap)
      return single ? { ...single, used: 1 } : null
    })()
    if (!result) {
      setMapBanner(`${mon.name} rozet seviye eşiğine (Lv.${softCap}) ulaştı. Önce yeni bir rozet kazan.`)
      return
    }
    if (result.levelsGained > 0) soundEngine.playLevelUp()
    else soundEngine.playSendOut()
    setInventory((inv) => ({ ...inv, [itemKey]: Math.max(0, inv[itemKey] - result.used) }))
    telemetry.track({ type: 'item_use', regionId: currentRegion.id, speciesId: mon.speciesId, payload: { item: itemKey, qty: result.used, context: 'bag' } })
    setRpgParty((p) => p.map((m, i) => (i === partyIdx ? result.pokemon : m)))
    setJournal(recordPartner(book.current, [result.pokemon]))
    const learned = result.learned.map(id => getMoveById(id)?.name ?? id)
    setMapBanner([
      `${mon.name}${result.used > 1 ? ` (×${result.used})` : ''} +${result.gainedXp} XP`,
      result.levelsGained > 0 ? `Lv.${result.pokemon.level}` : '',
      result.cappedByBadge ? `Rozet eşiğine (Lv.${softCap}) ulaştı` : '',
      learned.length ? `Yeni hamle · ${learned.join(', ')}` : '',
    ].filter(Boolean).join(' · '))
  }

  const handleBuyItem = (itemKey: ShopKey, cost: number, count = 1) => {
    const qty = Number.isInteger(count) && count >= 1 && count <= 99 ? count : 1
    const entry = shopEntry(itemKey)
    const discounted = entry ? effectiveShopCost(entry.cost, trainerLevelInfo.level) : -1
    const charge = discounted * qty
    if (screen !== 'map' || !entry || (cost !== discounted && cost !== entry.cost) || !isShopItemUnlocked(itemKey, badges.length) || charge <= 0 || inventory.gold < charge) return
    if (cloudUser && !qaActive) {
      if (economyBusyRef.current) return
      economyBusyRef.current = true
      void (async () => {
        try {
          const synced = await ensureCloudSyncedBeforeAction()
          if (!synced) {
            setMapBanner(t('cloud.serverEconomyError', { error: 'sync_required' }))
            return
          }
          const srv = await serverShopBuy(activeSlot, itemKey, qty)
          if (!srv.ok) {
            setMapBanner(t('cloud.serverEconomyError', { error: srv.error }))
            return
          }
          recordEconomyRevision(srv.revision)
          soundEngine.playClick()
          const journal = advance(book.current, currentRegion.id, { buy: true })
          setJournal(journal)
          setInventory(srv.inventory)
          flushSave.current?.({ inventory: srv.inventory, journal })
          telemetry.track({ type: 'shop_action', regionId: currentRegion.id, payload: { action: 'buy', item: itemKey, qty, gold: srv.totalCost ?? charge } })
        } finally {
          economyBusyRef.current = false
        }
      })()
      return
    }
    soundEngine.playClick()
    setJournal(advance(book.current, currentRegion.id, { buy: true }))
    setInventory((inv) => inv.gold < charge ? inv : ({
      ...inv,
      gold: inv.gold - charge,
      [itemKey]: inv[itemKey] + qty,
    }))
    telemetry.track({ type: 'shop_action', regionId: currentRegion.id, payload: { action: 'buy', item: itemKey, qty, gold: charge } })
  }

  const handleSellItem = (itemKey: ShopKey, price: number, count = 1) => {
    const expected = sellPrice(itemKey)
    if (screen !== 'map' || expected === null || expected !== price || !Number.isInteger(count) || count < 1) return
    if (inventory[itemKey] < count) return
    if (cloudUser && !qaActive) {
      if (economyBusyRef.current) return
      economyBusyRef.current = true
      void (async () => {
        try {
          const synced = await ensureCloudSyncedBeforeAction()
          if (!synced) {
            setMapBanner(t('cloud.serverEconomyError', { error: 'sync_required' }))
            return
          }
          const srv = await serverShopSell(activeSlot, itemKey, count)
          if (!srv.ok) {
            setMapBanner(t('cloud.serverEconomyError', { error: srv.error }))
            return
          }
          recordEconomyRevision(srv.revision)
          soundEngine.playClick()
          const next = { ...traces, sales: srv.salesTotal ?? traces.sales + price * count }
          setInventory(srv.inventory)
          setTraces(next)
          flushSave.current?.({ inventory: srv.inventory, traces: next })
          telemetry.track({ type: 'shop_action', regionId: currentRegion.id, payload: { action: 'sell', item: itemKey, qty: count, gold: srv.earnedGold ?? price * count } })
        } finally {
          economyBusyRef.current = false
        }
      })()
      return
    }
    const amount = price * count
    const stock = { ...inventory, gold: inventory.gold + amount, [itemKey]: inventory[itemKey] - count }
    const next = { ...traces, sales: traces.sales + amount }
    if (!qaActive && !flushSave.current?.({ traces: next, inventory: stock })) return
    soundEngine.playClick()
    setInventory(stock)
    setTraces(next)
    telemetry.track({ type: 'shop_action', regionId: currentRegion.id, payload: { action: 'sell', item: itemKey, qty: count, gold: amount } })
  }

  // Skill Evolution & Pokémon Evolution from Inspector
  const handleUpgradeSkill = (monUid: string, moveId: string) => {
    const owner = rpgParty.find(m => m.uid === monUid) ?? pcBox.find(m => m.uid === monUid)
    const base = getMoveById(moveId)
    if (!base || !owner?.moves.some(move => move.id === moveId) ||
      (owner.skillRanks?.[moveId] ?? 1) >= 3 || inventory.skillShard <= 0) return
    soundEngine.playSendOut()
    setInventory((inv) => ({ ...inv, skillShard: inv.skillShard - 1 }))
    const updateMon = (m: PokemonInstance) => {
      if (m.uid !== monUid) return m
      const curRank = m.skillRanks?.[moveId] || 1
      if (curRank >= 3) return m
      const nextRank = (curRank + 1) as 1 | 2 | 3
      return {
        ...m,
        skillRanks: { ...(m.skillRanks || {}), [moveId]: nextRank },
        moves: m.moves.map((mv) =>
          mv.id === moveId ? rankedMove(base, nextRank, mv.maxPp - mv.pp) : mv,
        ),
      }
    }
    setRpgParty((p) => p.map(updateMon))
    setPcBox((b) => b.map(updateMon))
    telemetry.track({ type: 'pokemon_action', regionId: currentRegion.id, speciesId: owner.speciesId, payload: { action: 'skill_upgrade', moveId } })
  }

  const handleSwapMoveFromPool = (monUid: string, slotIdx: number, newMoveId: string) => {
    soundEngine.playClick()
    const owner = rpgParty.find(m => m.uid === monUid) ?? pcBox.find(m => m.uid === monUid)
    const updateMon = (m: PokemonInstance) => m.uid === monUid ? swapLearnedMove(m, slotIdx, newMoveId) : m
    setRpgParty((p) => p.map(updateMon))
    setPcBox((b) => b.map(updateMon))
    telemetry.track({ type: 'team_action', regionId: currentRegion.id, speciesId: owner?.speciesId, payload: { action: 'move_swap', slotIdx, newMoveId } })
  }

  const handleChangeAbility = (monUid: string, abilityName: string) => {
    const owner = rpgParty.find(m => m.uid === monUid) ?? pcBox.find(m => m.uid === monUid)
    if (!owner) return
    const price = abilityPrice(owner, abilityName, ABILITY_CHANGE_COST)
    if (price === null || inventory.skillShard < price) return
    const ab = getAbilityDefinition(abilityName)
    soundEngine.playClick()
    if (price) setInventory(inv => ({ ...inv, skillShard: inv.skillShard - price }))
    const updateMon = (m: PokemonInstance) => (m.uid === monUid ? { ...m, ability: ab } : m)
    setRpgParty((p) => p.map(updateMon))
    setPcBox((b) => b.map(updateMon))
    telemetry.track({ type: 'team_action', regionId: currentRegion.id, speciesId: owner.speciesId, payload: { action: 'change_ability', abilityName, price } })
  }

  const handleChangeItem = (monUid: string, itemId: string) => {
    const item = ITEMS[itemId]
    if (!item) return
    const owner = rpgParty.find(m => m.uid === monUid) ?? pcBox.find(m => m.uid === monUid)
    if (!owner || owner.item.id === itemId) return
    if (inventory.gold < HELD_ITEM_CHANGE_COST) return
    soundEngine.playClick()
    setInventory((inv) => ({ ...inv, gold: Math.max(0, inv.gold - HELD_ITEM_CHANGE_COST) }))
    const updateMon = (m: PokemonInstance) => (m.uid === monUid ? { ...m, item, itemConsumed: false } : m)
    setRpgParty((p) => p.map(updateMon))
    setPcBox((b) => b.map(updateMon))
    telemetry.track({ type: 'team_action', regionId: currentRegion.id, speciesId: owner.speciesId, payload: { action: 'change_item', itemId } })
  }

  const applyEvolution = useCallback((target: PokemonInstance, speciesId?: string) => {
    const byLevel = Boolean(target.evoLevel && target.level >= target.evoLevel)
    if (speciesId && !target.evos?.includes(speciesId)) return
    if (!byLevel && (!target.evoLevel || target.level + CRYSTAL_EARLY_LEVELS < target.evoLevel || inventory.evoCrystal < 1)) return
    const evolved = evolvePokemonInstance(target, speciesId)
    if (!evolved) return
    if (!byLevel) {
      setInventory((inv) => ({ ...inv, evoCrystal: Math.max(0, inv.evoCrystal - 1) }))
    }
    markPokedex(evolved.speciesId, 'caught')
    setJournal(recordPartner(book.current, [evolved]))
    setRpgParty((p) => p.map((m) => (m.uid === target.uid ? evolved : m)))
    setPcBox((b) => b.map((m) => (m.uid === target.uid ? evolved : m)))
    setInspectedRpgUid(null)
    setEvoCeremony({ from: target, to: evolved })
    telemetry.track({ type: 'pokemon_action', regionId: currentRegion.id, speciesId: evolved.speciesId, payload: { action: 'evolve', fromSpecies: target.speciesId } })
  }, [currentRegion.id, inventory.evoCrystal, markPokedex, setJournal])

  const handleTriggerManualEvolution = (monUid: string) => {
    const target = rpgParty.find((m) => m.uid === monUid) || pcBox.find((m) => m.uid === monUid)
    if (!target) return
    const byLevel = Boolean(target.evoLevel && target.level >= target.evoLevel)
    if (!byLevel && (inventory.evoCrystal <= 0 || !target.evoLevel || target.level + CRYSTAL_EARLY_LEVELS < target.evoLevel)) return

    const options = (target.evos ?? [])
      .map((id) => findPokedexTemplate(id))
      .filter((tpl): tpl is PokemonTemplate => Boolean(tpl))

    if (!byLevel) {
      soundEngine.playClick()
      setEvoCost({ mon: target, options })
      return
    }

    if (options.length > 1) {
      soundEngine.playClick()
      setEvoChoice({ mon: target, options })
      return
    }

    applyEvolution(target, options[0]?.speciesId)
  }

  const handleConfirmEvolutionCost = () => {
    const pending = evoCost
    setEvoCost(null)
    if (!pending) return
    if (pending.options.length > 1) {
      setEvoChoice(pending)
      return
    }
    applyEvolution(pending.mon, pending.options[0]?.speciesId)
  }

  const handleConfirmEvolution = (speciesId: string) => {
    const pending = evoChoice
    dismissChoice()
    if (!pending) return
    applyEvolution(pending.mon, speciesId)
  }

  const handleSwapPartyWithPc = (partyIdx: number, pcIdx: number) => {
    const pMon = rpgParty[partyIdx]
    const bMon = pcBox[pcIdx]
    if (!pMon || !bMon) return
    soundEngine.playClick()
    const nextParty = [...rpgParty]
    const nextBox = [...pcBox]
    nextParty[partyIdx] = bMon
    nextBox[pcIdx] = pMon
    setRpgParty(nextParty)
    setPcBox(nextBox)
    telemetry.track({ type: 'team_action', regionId: currentRegion.id, speciesId: bMon.speciesId, payload: { action: 'pc_swap', outSpecies: pMon.speciesId, inSpecies: bMon.speciesId } })
  }

  const handleMovePcToParty = (pcIdx: number) => {
    const bMon = pcBox[pcIdx]
    if (!bMon || rpgParty.length >= PARTY_LIMIT) return
    soundEngine.playClick()
    setRpgParty([...rpgParty, bMon])
    setPcBox(pcBox.filter((_, i) => i !== pcIdx))
    setMapBanner(`${bMon.name} takıma eklendi.`)
    telemetry.track({ type: 'team_action', regionId: currentRegion.id, speciesId: bMon.speciesId, payload: { action: 'pc_to_party' } })
  }

  const handleMovePartyToPc = (partyIdx: number) => {
    const pMon = rpgParty[partyIdx]
    if (!pMon || rpgParty.length <= 1) return
    if (cloudUser && pcBox.length >= PC_LIMIT) {
      setMapBanner(t('cloud.noSpace'))
      return
    }
    const remainingAlive = rpgParty.filter((m, i) => i !== partyIdx && m.currentHp > 0 && !m.fainted).length
    if (remainingAlive === 0) return
    soundEngine.playClick()
    setRpgParty(rpgParty.filter((_, i) => i !== partyIdx))
    setPcBox([...pcBox, pMon])
    setMapBanner(`${pMon.name} PC kutusuna bırakıldı.`)
    telemetry.track({ type: 'team_action', regionId: currentRegion.id, speciesId: pMon.speciesId, payload: { action: 'party_to_pc' } })
  }

  const handleSaveTeamPreset = (name: string) => {
    if (teamPresets.length >= presetLimit) return
    const created = createTeamPreset(name, rpgParty)
    if (!created) return
    soundEngine.playClick()
    setTeamPresets(prev => [...prev, created])
    setMapBanner(`Takım reçetesi kaydedildi: ${created.name}`)
  }

  const handleApplyTeamPreset = (presetId: string) => {
    const preset = teamPresets.find(p => p.id === presetId)
    if (!preset) return
    const res = applyTeamPreset(rpgParty, pcBox, preset)
    if (cloudUser && res.pcBox.length > PC_LIMIT) {
      setMapBanner(t('cloud.noSpace'))
      return
    }
    if (!res.party.length || res.party === rpgParty) {
      setMapBanner(`"${preset.name}" reçetesindeki Pokémon'lar artık kutuda bulunamadı.`)
      return
    }
    soundEngine.playSendOut()
    setRpgParty(res.party)
    setPcBox(res.pcBox)
    setMapBanner(res.missingCount > 0
      ? `"${preset.name}" uygulandı (${res.missingCount} eksik üye atlandı).`
      : `"${preset.name}" takımı yüklendi.`)
  }

  const handleDeleteTeamPreset = (presetId: string) => {
    soundEngine.playClick()
    setTeamPresets(prev => prev.filter(p => p.id !== presetId))
  }

  const handleReleasePokemon = (uid: string) => {
    const released = pcBox.find((mon) => mon.uid === uid)
    if (screen !== 'map' || !released) return
    const reward = releaseReward(released)
    const gift = farewellGift(released)
    const next = addGift(traces, gift)
    const box = pcBox.filter(mon => mon.uid !== uid)
    const stock = { ...inventory, [reward.key]: inventory[reward.key] + reward.amount }
    if (!qaActive && !flushSave.current?.({ traces: next, pcBox: box, inventory: stock })) return
    soundEngine.playClick()
    setPcBox(box)
    setInventory(stock)
    setTraces(next)
    setMapBanner(`+${releaseRewardLabel(reward)} · ${HIGHLIGHT_LABEL[gift.stat]} izi çantada`)
    telemetry.track({ type: 'pokemon_action', regionId: currentRegion.id, speciesId: released.speciesId, payload: { action: 'release' } })
  }

  const handleSetLeadPokemon = (partyIdx: number, destination = 0) => {
    if (screen !== 'map' || !rpgParty[partyIdx] || !rpgParty[destination] || partyIdx === destination) return
    soundEngine.playClick()
    const next = [...rpgParty]
    const [picked] = next.splice(partyIdx, 1)
    next.splice(destination, 0, picked)
    setRpgParty(next)
  }

  const startNewBattle = useCallback(
    (
      nextPlayerTemplates: PokemonTemplate[] = playerTemplates,
      nextOpponent: OpponentPreset = opponent,
      nextDifficulty: BotDifficulty = difficulty,
      nextRelics: RelicDefinition[] = gauntletRelics,
      keepGauntletRound: number | null = null,
    ) => {
      const hasAegis = nextRelics.some((r) => r.id === 'aegisMatrix')
      const freshPlayer = instantiateTeam(nextPlayerTemplates, false).map((m) => ({
        ...m,
        shield: hasAegis ? 4 : 3,
        maxShield: hasAegis ? 4 : 3,
      }))
      const freshFoe = instantiateTeam(nextOpponent.team, true)

      prepareBattleArt(freshPlayer, freshFoe)

      busyRef.current = false
      setRpgEncounter(null)
      setCapturedBall(null)
      setBattleOutcome(null)
      setPlayerTemplates(nextPlayerTemplates)
      setOpponent(nextOpponent)
      setDifficulty(nextDifficulty)
      setPlayerTeam(freshPlayer)
      setFoeTeam(freshFoe)
      setPlayerActiveIndex(0)
      setFoeActiveIndex(0)
      setTurn(1)
      setPhase('IDLE')
      setSwitchMode(false)
      rocks.current = { player: false, foe: false }
      setOverdriveCharge(0)
      setOverdriveActive(false)
      setBondComboUsed(false)
      setBondComboArmed(false)
      setActiveBondCameo(null)
      setArenaTerrain(null)
      arenaTerrainRef.current = null
      setResonance({ lastType: null, comboCount: 0 })
      setWeather('clear')
      setHoveredMoveIdx(null)
      setSecondsLeft(18)
      setGauntletRound(keepGauntletRound)
      setPromptText(`${freshPlayer[0].name} ne yapacak?`)
      setLogs(createInitialLogs(freshPlayer[0], freshFoe[0], nextOpponent))
      setScreen('free-arena')
      setPlayerAnim('enter')
      setFoeAnim('enter')
      soundEngine.playSendOut()
      setTimeout(() => {
        setPlayerAnim('idle')
        setFoeAnim('idle')
      }, 480)
    },
    [difficulty, gauntletRelics, opponent, playerTemplates, setFoeAnim, setLogs, setPlayerAnim, setSecondsLeft],
  )

  const handleStartGauntlet = () => {
    soundEngine.playSendOut()
    const round1Foe: OpponentPreset = {
      id: 'gauntlet-1',
      name: 'Gauntlet Rakibi #1',
      title: 'Arena Gauntlet Turu 1/5',
      quote: 'Rakip #1: "5 turun tamamını atlatabilirsen göster!"',
      avatarType: 'rick',
      defaultDifficulty: 'Pro',
      team: rollRandomTeam(4, false),
    }
    setGauntletRelics([])
    startNewBattle(playerTemplates, round1Foe, 'Pro', [], 1)
  }

  const handleSelectGauntletRelic = (relic: RelicDefinition) => {
    const nextRelics = [...gauntletRelics, relic]
    setGauntletRelics(nextRelics)
    setGauntletDraftOpen(false)
    const nextRound = (gauntletRound || 1) + 1
    const nextDiff: BotDifficulty = nextRound >= 4 ? 'Master' : 'Pro'
    const nextFoe: OpponentPreset = {
      id: `gauntlet-${nextRound}`,
      name: nextRound === 5 ? 'Büyük Usta Zirve' : `Gauntlet Rakibi #${nextRound}`,
      title: `Arena Gauntlet Turu ${nextRound}/5`,
      quote:
        nextRound === 5
          ? 'Büyük Usta Zirve: "Arena Gauntlet\'in zirvesiyle yüzleş!"'
          : `Rakip #${nextRound}: "Tur ${nextRound} şimdi başlıyor!"`,
      avatarType: 'cynthia',
      defaultDifficulty: nextDiff,
      team: rollRandomTeam(4, nextRound >= 4),
    }
    startNewBattle(playerTemplates, nextFoe, nextDiff, nextRelics, nextRound)
  }

  const handleTriggerAwaken = useCallback((choice?: MegaChoice) => {
    if (rpgEncounter?.watch?.modifier === 'no-awaken') {
      appendLog({ turn, side: 'system', kind: 'status', text: 'Fener Nöbeti · Uyanış bu turda kapalı.' })
      return
    }
    if (busyRef.current || phase !== 'IDLE' || overdriveCharge < 3 || overdriveActive) return
    const current = playerTeam[playerActiveIndex]
    if (!current || current.fainted) return
    if (megaPreview?.choices && !choice) {
      setMegaChoiceOpen(true)
      return
    }
    if (choice && !megaPreview?.choices) return
    setMegaChoiceOpen(false)
    setMegaPreviewOpen(false)
    soundEngine.playAwakening()
    if (isRpgBattle) telemetry.recordBattleSpecial('mega')
    emitVfx('awaken', 'player', { uid: current.uid, type: current.types[0] })
    setArenaShake(true)
    window.setTimeout(() => setArenaShake(false), 700)
    setOverdriveActive(current.awakened)
    setOverdriveCharge(0)
    if (!current.awakened) {
      const mega = awakenMonster(current, choice)
      let upgraded: PokemonInstance
      if (mega) {
        upgraded = mega
        appendLog({
          turn,
          side: 'you',
          kind: 'ability',
          text: `${current.name} Mega Evrim geçirdi: ${upgraded.name}!`,
        })
        spawnFloatingText('player', 'MEGA UYANIŞ!', 'super')
      } else {
        upgraded = {
          ...current,
          stages: changeStages(current, { atk: 1, def: 1, spa: 1, spd: 1, spe: 1 }).stages,
          shield: current.maxShield,
          brokenTurns: 0,
          awakened: true,
        }
        appendLog({
          turn,
          side: 'you',
          kind: 'ability',
          text: `${current.name} uyandı! Özellikleri birer kademe arttı ve kalkanı yenilendi.`,
        })
        spawnFloatingText('player', 'APEX UYANIŞ!', 'super')
      }
      setPlayerTeam((prev) => prev.map((m, i) => (i === playerActiveIndex ? upgraded : m)))
      setPlayerAnim('enter')
      setTimeout(() => setPlayerAnim('idle'), 480)
    }
  }, [
    appendLog,
    emitVfx,
    isRpgBattle,
    megaPreview,
    overdriveActive,
    overdriveCharge,
    phase,
    playerActiveIndex,
    playerTeam,
    rpgEncounter,
    setArenaShake,
    setPlayerAnim,
    spawnFloatingText,
    turn,
  ])

  async function handleFoeReplacement(
    fTeam: PokemonInstance[],
    currentTurn: number,
    forcedIndex?: number,
  ): Promise<{ fTeam: PokemonInstance[]; nextFoeIdx: number; allDefeated: boolean }> {
    const activePlayer = playerTeam[playerActiveIndex]
    const nextIdx = forcedIndex !== undefined && fTeam[forcedIndex] && !fTeam[forcedIndex].fainted
      ? forcedIndex
      : activePlayer
      ? pickBotReplacement(fTeam, activePlayer, difficulty, rocks.current.foe, {
          tacticalMode,
          weather,
          lastFieldType: resonance.lastType,
          defenderStance: stance,
          arenaTerrain: isTerrainActive(arenaTerrainRef.current) ? arenaTerrainRef.current.kind : null,
        })
      : fTeam.findIndex((m) => !m.fainted)
    if (nextIdx === -1) {
      return { fTeam, nextFoeIdx: foeActiveIndex, allDefeated: true }
    }
    const nextFoe = { ...fTeam[nextIdx], revealed: true }
    if (isRpgBattle) markPokedex(nextFoe.speciesId, 'seen')
    let updatedFoeTeam = fTeam.map((m, i) => (i === nextIdx ? nextFoe : m))
    setFoeTeam(updatedFoeTeam)
    setFoeActiveIndex(nextIdx)
    setFoeAnim('enter')
    soundEngine.playSendOut()
    setPromptText(`${opponent.name}, ${nextFoe.name} çıkardı!`)
    appendLog({
      turn: currentTurn,
      side: 'foe',
      kind: 'sendout',
      actorName: nextFoe.name,
      actorSpeciesId: nextFoe.speciesId,
      actorShiny: nextFoe.shiny,
      text: `${opponent.name}, ${nextFoe.name} çıkardı!`,
    })
    await sleep(prefersReducedMotion() ? 500 : TRAINER_ENTRY_MS)
    setFoeAnim('idle')
    if (rocks.current.foe && nextFoe.item.id !== 'boots') {
      const loss = Math.min(nextFoe.currentHp, Math.max(1, Math.floor(nextFoe.maxHp / 8)))
      const fainted = nextFoe.currentHp === loss
      updatedFoeTeam = updatedFoeTeam.map((m, i) => i === nextIdx ? { ...m, currentHp: m.currentHp - loss, fainted } : m)
      setFoeTeam(updatedFoeTeam)
      spawnFloatingText('foe', `-${loss} HP`, 'damage', 'Kaya Tuzağı')
      appendLog({ turn: currentTurn, side: 'foe', kind: 'damage', outcome: fainted ? 'faint' : undefined,
        text: `${nextFoe.name} kaya tuzağında ${loss} HP kaybetti.${fainted ? ' Bayıldı!' : ''}` })
      await sleep(fainted ? FAINT_MS : battlePace().short)
      if (fainted) return handleFoeReplacement(updatedFoeTeam, currentTurn)
    }
    return { fTeam: updatedFoeTeam, nextFoeIdx: nextIdx, allDefeated: false }
  }

  async function applyEndOfTurnEffects(
    pTeam: PokemonInstance[],
    fTeam: PokemonInstance[],
    pIdx: number,
    fIdx: number,
    currentTurn: number,
  ) {
    let pMon = pTeam[pIdx]
    let fMon = fTeam[fIdx]
    const pace = battlePace()

    // Faz 8: Dinamik Arena Zemini tur sonu etkileri (Kavrulmuş Zemin / Yeşil Örtü)
    const activeTerr = arenaTerrainRef.current
    if (isTerrainActive(activeTerr)) {
      if (activeTerr.kind === 'scorched') {
        for (const side of ['player', 'foe'] as const) {
          const mon = side === 'player' ? pMon : fMon
          if (mon.fainted || mon.types.includes('Fire')) continue
          const dmg = Math.max(1, Math.floor(mon.maxHp * 0.05))
          const updated = { ...mon, currentHp: Math.max(0, mon.currentHp - dmg), fainted: mon.currentHp <= dmg }
          if (side === 'player') { pMon = updated; pTeam = pTeam.map((m, i) => i === pIdx ? pMon : m) }
          else { fMon = updated; fTeam = fTeam.map((m, i) => i === fIdx ? fMon : m) }
          spawnFloatingText(side, `-${dmg} HP`, 'damage', 'Kavrulmuş Zemin')
        }
        setPlayerTeam(pTeam)
        setFoeTeam(fTeam)
      } else if (activeTerr.kind === 'bloom') {
        for (const side of ['player', 'foe'] as const) {
          const mon = side === 'player' ? pMon : fMon
          if (mon.fainted || mon.currentHp >= mon.maxHp) continue
          const heal = Math.max(1, Math.floor(mon.maxHp * 0.06))
          const updated = { ...mon, currentHp: Math.min(mon.maxHp, mon.currentHp + heal) }
          if (side === 'player') { pMon = updated; pTeam = pTeam.map((m, i) => i === pIdx ? pMon : m) }
          else { fMon = updated; fTeam = fTeam.map((m, i) => i === fIdx ? fMon : m) }
          spawnFloatingText(side, `+${heal} HP`, 'heal', 'Yeşil Örtü')
        }
        setPlayerTeam(pTeam)
        setFoeTeam(fTeam)
      }
      const ticked = tickArenaTerrain(activeTerr)
      arenaTerrainRef.current = ticked
      setArenaTerrain(ticked)
    }

    for (const side of ['player', 'foe'] as const) {
      const target = side === 'player' ? pMon : fMon
      const source = side === 'player' ? fMon : pMon
      if (!target.seeded || target.fainted || source.fainted) continue
      const loss = Math.min(target.currentHp, Math.max(1, Math.floor(target.maxHp / 8)))
      const gain = Math.min(source.maxHp - source.currentHp, loss)
      const drained = { ...target, currentHp: target.currentHp - loss, fainted: target.currentHp === loss }
      const healed = { ...source, currentHp: source.currentHp + gain }
      pMon = side === 'player' ? drained : healed
      fMon = side === 'player' ? healed : drained
      pTeam = pTeam.map((m, i) => i === pIdx ? pMon : m)
      fTeam = fTeam.map((m, i) => i === fIdx ? fMon : m)
      setPlayerTeam(pTeam)
      setFoeTeam(fTeam)
      spawnFloatingText(side, `-${loss} HP`, 'damage', 'Leech Seed', { uid: target.uid, kind: 'seed' })
      if (gain) spawnFloatingText(side === 'player' ? 'foe' : 'player', `+${gain} HP`, 'heal')
      appendLog({ turn: currentTurn, side: side === 'player' ? 'you' : 'foe', kind: 'status',
        outcome: drained.fainted ? 'faint' : undefined,
        text: `Leech Seed · ${target.name} ${loss} HP kaybetti.${drained.fainted ? ' Bayıldı!' : ''}${gain ? ' ' + source.name + ' ' + gain + ' HP yeniledi.' : ''}` })
      await sleep(drained.fainted ? FAINT_MS : pace.short)
    }
    if (pMon.flinched || fMon.flinched) {
      pMon = { ...pMon, flinched: false }
      fMon = { ...fMon, flinched: false }
      pTeam = pTeam.map((m, i) => i === pIdx ? pMon : m)
      fTeam = fTeam.map((m, i) => i === fIdx ? fMon : m)
      setPlayerTeam(pTeam)
      setFoeTeam(fTeam)
    }

    if (!pMon.fainted && pMon.item.id === 'leftovers' && pMon.currentHp < pMon.maxHp) {
      const heal = Math.min(pMon.maxHp - pMon.currentHp, Math.max(1, Math.floor(pMon.maxHp / 16)))
      pMon = { ...pMon, currentHp: pMon.currentHp + heal }
      pTeam = pTeam.map((m, i) => (i === pIdx ? pMon : m))
      setPlayerTeam(pTeam)
      spawnFloatingText('player', `+${heal} HP`, 'heal')
      appendLog({ turn: currentTurn, side: 'you', kind: 'status', hpChange: heal, text: `${pMon.name}, Leftovers ile ${heal} HP yeniledi.` })
      await sleep(pace.short)
    }
    if (!fMon.fainted && fMon.item.id === 'leftovers' && fMon.currentHp < fMon.maxHp) {
      const heal = Math.min(fMon.maxHp - fMon.currentHp, Math.max(1, Math.floor(fMon.maxHp / 16)))
      fMon = { ...fMon, currentHp: fMon.currentHp + heal }
      fTeam = fTeam.map((m, i) => (i === fIdx ? fMon : m))
      setFoeTeam(fTeam)
      spawnFloatingText('foe', `+${heal} HP`, 'heal')
      appendLog({ turn: currentTurn, side: 'foe', kind: 'status', hpChange: heal, text: `${fMon.name}, Leftovers ile ${heal} HP yeniledi.` })
      await sleep(pace.short)
    }

    if (tacticalMode) {
      if (!pMon.fainted) {
        if (pMon.brokenTurns > 0) {
          pMon = pMon.brokenTurns === 1 ? restoreShield(pMon) : { ...pMon, brokenTurns: pMon.brokenTurns - 1 }
          pTeam = pTeam.map((m, i) => i === pIdx ? pMon : m)
        } else if (stance === 'guard') {
          const recipient = guardRecipient(pTeam, pIdx)
          if (recipient >= 0) {
            pTeam = pTeam.map((m, i) => i === recipient ? guardTransfer(m) : m)
            pMon = pTeam[pIdx]
            const text = recipient === pIdx ? '+1 Kalkan' : pTeam[recipient].name + ' · +1 Kalkan' + (pTeam[recipient].shield === pTeam[recipient].maxShield ? ' · Tam' : '')
            spawnFloatingText('player', text, 'boost')
            if (recipient !== pIdx) {
              setTransfer({ turn: currentTurn, uid: pTeam[recipient].uid })
              appendLog({ turn: currentTurn, side: 'you', kind: 'status', text: 'Kalkan aktarıldı · ' + text })
            }
          }
        }
        setPlayerTeam(pTeam)
      }
      if (!fMon.fainted && fMon.brokenTurns > 0) {
        fMon = { ...fMon, brokenTurns: fMon.brokenTurns - 1, shield: fMon.brokenTurns === 1 ? fMon.maxShield : 0 }
        fTeam = fTeam.map((m, i) => (i === fIdx ? fMon : m))
        setFoeTeam(fTeam)
      }
    }

    for (const side of ['player', 'foe'] as const) {
      const target = side === 'player' ? pMon : fMon
      if (!target.fainted && (target.status === 'BRN' || target.status === 'PSN')) {
        const chip = Math.min(target.currentHp, Math.max(1, Math.floor(target.maxHp / (target.status === 'BRN' ? 16 : 8))))
        const hp = Math.max(0, target.currentHp - chip)
        const updated = { ...target, currentHp: hp, fainted: hp <= 0 }
        if (side === 'player') {
          pMon = updated
          pTeam = pTeam.map((m, i) => (i === pIdx ? pMon : m))
          setPlayerTeam(pTeam)
        } else {
          fMon = updated
          fTeam = fTeam.map((m, i) => (i === fIdx ? fMon : m))
          setFoeTeam(fTeam)
        }
        if (chip > 0) spawnFloatingText(side, `-${chip} HP`, 'damage', t(`condition.${target.status}`), { uid: target.uid, kind: target.status })
        appendLog({
          turn: currentTurn,
          side: side === 'player' ? 'you' : 'foe',
          kind: 'status',
          outcome: hp <= 0 ? 'faint' : undefined,
          text: `${target.name} ${target.status === 'BRN' ? 'yanık' : 'zehir'} nedeniyle ${chip} HP kaybetti.${hp <= 0 ? ' Bayıldı!' : ''}`,
        })
        await sleep(hp <= 0 ? FAINT_MS : pace.short)
      }
    }

    if (pMon.ability.id === 'speedboost' && !pMon.fainted && pMon.stages.spe < STAGE_LIMIT) {
      pMon = { ...pMon, stages: { ...pMon.stages, spe: Math.min(STAGE_LIMIT, pMon.stages.spe + 1) } }
      pTeam = pTeam.map((m, i) => (i === pIdx ? pMon : m))
      setPlayerTeam(pTeam)
      spawnFloatingText('player', '+1 Hız', 'boost')
      appendLog({ turn: currentTurn, side: 'you', kind: 'ability', text: `${pMon.name} · Speed Boost · +1 Hız` })
    }
    if (fMon.ability.id === 'speedboost' && !fMon.fainted && fMon.stages.spe < STAGE_LIMIT) {
      fMon = { ...fMon, stages: { ...fMon.stages, spe: Math.min(STAGE_LIMIT, fMon.stages.spe + 1) } }
      fTeam = fTeam.map((m, i) => (i === fIdx ? fMon : m))
      setFoeTeam(fTeam)
      spawnFloatingText('foe', '+1 Hız', 'boost')
      appendLog({ turn: currentTurn, side: 'foe', kind: 'ability', text: `${fMon.name} · Speed Boost · +1 Hız` })
    }

    return { pTeam, fTeam }
  }

  async function finishVictory(currentTurn: number, finalTeam: PokemonInstance[], finalFoeTeam: PokemonInstance[]) {
    if (isRpgBattle && settled.current) return
    if (isRpgBattle) settled.current = true
    if (!isRpgBattle) setPhase('VICTORY')
    setRating((r) => r + 24)
    soundEngine.playVictory()

    if (isRpgBattle && rpgEncounter) {
      // Faz 6: Yenilen rakipleri Pokédex araştırmasına işle
      for (const foe of finalFoeTeam) {
        setResearch(prev => recordResearchEvent(prev, foe.speciesId, 'evolved-or-defeated'))
      }
      // Faz 5: Apex Kulesi zaferi -> BP + kat ilerlemesi + yadigâr seçimi
      const isTowerFloor = opponent.id.startsWith('tower-floor-')
      if (isTowerFloor) {
        const clearedFloor = tower.currentFloor + 1
        const reward = towerRewardForFloor(clearedFloor)
        setTower(prev => ({
          ...prev,
          currentFloor: clearedFloor,
          bestFloor: Math.max(prev.bestFloor, clearedFloor),
          points: prev.points + reward.points,
        }))
        if (tower.relics.length < 4) setTowerPendingRelic(true)
      }
      const settledTeam = isTowerFloor && tower.relics.includes('vampiric-edge')
        ? finalTeam.map(m => m.fainted ? m : {
            ...m,
            currentHp: Math.min(m.maxHp, m.currentHp + Math.max(1, Math.floor(m.maxHp * 0.25))),
          })
        : finalTeam
      const { summary, report, outcomeReport } = await awardBattle(
        settledTeam,
        finalFoeTeam,
        rpgEncounter,
        false,
        settledTeam[playerActiveIndex]?.uid,
      )
      setPhase('VICTORY')
      let finalOutcome = outcomeReport
      if (rpgEncounter.watch) {
        const round = rpgEncounter.watch.round
        const outcome = watchVictory(watch, round)
        if (outcome.reward) {
          setWatch(outcome.next)
          const reward = { ...outcome.reward, gold: outcome.reward.gold * rates.gold }
          setInventory(inv => ({
            ...inv,
            gold: inv.gold + reward.gold,
            skillShard: inv.skillShard + reward.skillShard,
            evoCrystal: inv.evoCrystal + reward.evoCrystal,
          }))
          finalOutcome = appendWatchOutcome(outcomeReport, {
            round,
            totalRounds: WATCH_ROUNDS,
            finished: outcome.finished,
            gold: reward.gold,
            baseGold: outcome.reward.gold,
            goldMultiplier: rates.gold,
            skillShard: reward.skillShard,
            evoCrystal: reward.evoCrystal,
          })
          const rewardText = [
            `+${reward.gold} Altın`,
            reward.skillShard ? `+${reward.skillShard} Beceri Parçası` : '',
            reward.evoCrystal ? `+${reward.evoCrystal} Evrim Kristali` : '',
          ].filter(Boolean).join(' · ')
          const watchText = outcome.finished
            ? `Fener Nöbeti tamamlandı! En iyi seri ${outcome.next.best}/${WATCH_ROUNDS} · ${rewardText}`
            : `Fener Nöbeti ${round + 1}/${WATCH_ROUNDS} · ${rewardText}`
          setMapBanner([summary, watchText].filter(Boolean).join('\n'))
        }
      }
      setBattleOutcome(finalOutcome)
      if (rpgEncounter.kind === 'boss' && !rpgEncounter.rematch) {
        recordEvent('close')
        setSeasonReport(report)
        setSeasonRegion(rpgEncounter.regionId)
      }
      if (rpgEncounter.kind === 'wild') {
        if (opponent.id.startsWith('outbreak-') && !outbreakResolvedRef.current) {
          outbreakResolvedRef.current = true
          setOutbreakProgress(prev => resolveOutbreakOutcome(syncOutbreakProgress(prev, activeOutbreak), activeOutbreak, 'victory'))
        }
        closeWild(finalFoeTeam[0].uid)
        const markKind = markFromElements(playerElements.current)
        if (markKind) {
          setWorldMarks((prev) => addMark(prev, {
            regionId: rpgEncounter.regionId,
            x: playerPos.x,
            y: playerPos.y,
            kind: markKind,
            now: Date.now(),
            sourceUid: playerUid,
          }))
        }
      }
      playerElements.current = []
      setSpecialKind(null)
      setMirrorState(initialMirrorState())
      setGiantState(null)
      const text = `Zafer!\n${summary}`
      setPromptText(text)
      appendLog({ turn: currentTurn, side: 'system', kind: 'win', text })
      return
    }

    if (gauntletRound !== null && gauntletRound < 5) {
      setPromptText(`Gauntlet Tur ${gauntletRound}/5 Tamamlandı! Bir Tactical Relic seç!`)
    } else if (gauntletRound === 5) {
      setPromptText(`ŞAMPİYON! 5 Arena Gauntlet turunun tamamını kazandın!`)
      setGauntletRound(null)
    } else {
      setPromptText(`Zafer! ${opponent.name} yenildi!`)
    }
    appendLog({
      turn: currentTurn,
      side: 'system',
      kind: 'win',
      text: `${trainerName}, ${opponent.name} rakibini yendi! (+24 Puan)`,
    })
  }

  function finishDefeat(currentTurn: number, finalTeam: PokemonInstance[], finalFoeTeam = foeTeam) {
    if (isRpgBattle && settled.current) return
    if (isRpgBattle) settled.current = true
    setPhase('DEFEAT')
    setRating((r) => Math.max(800, r - 18))
    if (isRpgBattle) {
      consumeBattleMeal()
      leaveWild(finalFoeTeam[0])
      const camp = lastCamp && WORLD_REGIONS.find(r => r.id === lastCamp.regionId &&
        r.tiles[lastCamp.y]?.[lastCamp.x] === 'heal')
      const penalty = defeatPenalty(inventory.gold, currentRegion.order)
      const hadStreak = winStreak > 0
      setWinStreak(0)
      setRpgParty(finalTeam.map(m => recoverAfterDefeat(persistentForm(m, rpgParty))))
      setInventory(inv => ({ ...inv, gold: inv.gold - penalty }))
      changeRegion(camp?.id ?? currentRegion.id)
      setCurrentRegionId(camp?.id ?? currentRegion.id)
      setPlayerPos(camp && lastCamp ? { x: lastCamp.x, y: lastCamp.y } : currentRegion.spawn)
      const defeatSubtitle = (camp ? 'Kampa' : 'Bölge girişine') + ' döndün · Takım iyileşti'
      const defeatNotes: string[] = ['Kırık kalkanlar kampta tamir edilmedi; onarım için kalkan tamiri kullan.']
      if (hadStreak) defeatNotes.push('Galibiyet serisi sıfırlandı.')
      defeatMessage.current = (camp ? 'Kampa' : 'Bölge girişine') + ' döndün. HP/PP yenilendi' +
        (penalty ? ' · −' + penalty + ' altın' : '') + '\n' + battleReceipt(startingStock.current, spent.current, startingParty.current, finalTeam)
      if (opponent.id.startsWith('tower-floor-')) {
        setTower(prev => ({ ...prev, currentFloor: 0, relics: [] }))
        setTowerPendingRelic(false)
        const towerLost = 'Apex Kulesi koşusu sona erdi (en yüksek kat rekorun korundu).'
        defeatNotes.push(towerLost)
        defeatMessage.current += `\n${towerLost}`
      }
      if (rpgEncounter?.watch) {
        setWatch(prev => watchDefeat(prev))
        const watchLost = `Fener Nöbeti serisi sona erdi. En iyi seri: ${watch.best}/${WATCH_ROUNDS}`
        defeatNotes.push(watchLost)
        defeatMessage.current += `\n${watchLost}`
      }
      setBattleOutcome(buildBattleDefeatOutcome({
        subtitle: defeatSubtitle,
        penaltyGold: penalty,
        initialStock: startingStock.current,
        spent: spent.current,
        teamBeforeBattle: startingParty.current,
        teamAfterBattle: finalTeam,
        notes: defeatNotes,
      }))
      setPromptText(defeatMessage.current)
      telemetry.finishBattle({
        outcome: 'loss',
        turns: currentTurn,
        goldEarned: 0,
        enemySpeciesId: finalFoeTeam[0]?.speciesId ?? null,
      })
    } else if (gauntletRound !== null) {
      setPromptText(`Gauntlet ${gauntletRound}/5. turda sona erdi.`)
      setGauntletRound(null)
    } else {
      setPromptText(`${opponent.name} savaşı kazandı!`)
    }
    appendLog({
      turn: currentTurn,
      side: 'system',
      kind: 'loss',
      text: `${trainerName} savaşabilecek Pokémon'unu kaybetti!`,
    })
  }
  finishDefeatRef.current = finishDefeat

  const handleSwitchPokemon = useCallback(
    async (targetIndex: number) => {
      if (busyRef.current) return
      if (phase !== 'IDLE' && phase !== 'FORCE_SWITCH') return
      if (targetIndex === playerActiveIndex) return
      const target = playerTeam[targetIndex]
      if (!target || target.fainted) return

      const wasForced = phase === 'FORCE_SWITCH'
      busyRef.current = true
      setSwitchMode(false)
      setPhase('ANIMATING')

      const currentTurn = turn
      const outgoing = playerTeam[playerActiveIndex]
      if (!wasForced) {
        setPlayerAnim('recall')
        appendLog({
          turn: currentTurn,
          side: 'you',
          kind: 'sendout',
          actorName: outgoing.name,
          actorSpeciesId: outgoing.speciesId,
          actorShiny: outgoing.shiny,
          text: `Geri dön, ${outgoing.name}!`,
        })
        if (!prefersReducedMotion()) await sleep(RECALL_MS)
      }

      let pTeam = playerTeam.map((m, i) => {
        if (i !== playerActiveIndex) return m
        const regenHeal =
          m.ability.id === 'regenerator' && !m.fainted
            ? Math.min(m.maxHp, m.currentHp + Math.floor(m.maxHp / 3))
            : m.currentHp
        return {
          ...m,
          currentHp: regenHeal,
          seeded: false, flinched: false, hasActed: false,
          stages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
        }
      })

      const { assist: assistUsed, loss: rockDmg, speedGain } = switchPreview(target, playerHasRocks, tacticalMode, wasForced, overdriveCharge)
      setOverdriveActive(false)
      if (assistUsed) {
        setOverdriveCharge((c) => Math.max(0, c - 1))
        pTeam = pTeam.map((m, i) =>
          i === targetIndex
            ? {
                ...m,
                shield: m.maxShield, brokenTurns: 0,
                stages: { ...m.stages, spe: Math.min(STAGE_LIMIT, m.stages.spe + 1) },
              }
            : m,
        )
      }

      setPlayerTeam(pTeam)
      setPlayerActiveIndex(targetIndex)
      participants.current.add(target.uid)
      if (isRpgBattle) telemetry.recordBattleDeploy(target.speciesId)
      setPlayerAnim('enter')
      soundEngine.playSendOut()
      setPromptText(`İleri, ${target.name}!`)
      appendLog({
        turn: currentTurn,
        side: 'you',
        kind: 'sendout',
        actorName: target.name,
        actorSpeciesId: target.speciesId,
        actorShiny: target.shiny,
        text: assistUsed
          ? `Tag-Switch Asist! İleri, ${target.name}! (${speedGain ? '+1 Hız · ' : ''}Tam kalkan)`
          : `İleri, ${target.name}!`,
      })
      if (assistUsed) spawnFloatingText('player', speedGain ? '+1 Hız · Kalkan' : 'Tam kalkan', 'boost')

      await sleep(prefersReducedMotion() ? 500 : TRAINER_ENTRY_MS)
      setPlayerAnim('idle')

      if (playerHasRocks) {
        if (target.item.id === 'boots') {
          appendLog({
            turn: currentTurn,
            side: 'you',
            kind: 'ability',
            text: `${target.name}’in Heavy-Duty Boots eşyası Kaya Tuzağı hasarından korudu!`,
          })
        } else {
          const nextHp = Math.max(0, pTeam[targetIndex].currentHp - rockDmg)
          const updated = { ...pTeam[targetIndex], currentHp: nextHp, fainted: nextHp <= 0 }
          pTeam = pTeam.map((m, i) => (i === targetIndex ? updated : m))
          setPlayerTeam(pTeam)
          spawnFloatingText('player', `-${rockDmg} HP`, 'damage', 'Kaya Tuzağı')
          appendLog({
            turn: currentTurn,
            side: 'you',
            kind: 'damage',
            outcome: nextHp <= 0 ? 'faint' : undefined,
            text: `${target.name} kaya tuzağında ${rockDmg} HP kaybetti.${nextHp <= 0 ? ' Bayıldı!' : ''}`,
          })
          await sleep(nextHp <= 0 ? FAINT_MS : battlePace().short)
        }
      }

      if (target.ability.id === 'airLock' || target.ability.id === 'airlock') {
        appendLog({
          turn: currentTurn,
          side: 'you',
          kind: 'ability',
          text: `${target.name} sahadayken Air Lock hava bonuslarını engeller.`,
        })
      }

      if (!wasForced) {
        await takeFoeTurn(pTeam, targetIndex)
        return
      }

      if (pTeam[targetIndex].fainted) {
        const anyAlive = pTeam.some((m) => !m.fainted)
        if (!anyAlive) {
          finishDefeatRef.current(currentTurn, pTeam)
          busyRef.current = false
          return
        }
        setPhase('FORCE_SWITCH')
        setSwitchMode(true)
        setPromptText(`${pTeam[targetIndex].name} bayıldı! Göndermek için bir Pokémon seç!`)
        busyRef.current = false
        return
      }

      setSecondsLeft(18)
      setPhase('IDLE')
      setPromptText(`${pTeam[targetIndex].name} ne yapacak?`)
      busyRef.current = false
    },
    [
      appendLog,
      takeFoeTurn,
      finishDefeatRef,
      isRpgBattle,
      playerHasRocks,
      overdriveCharge,
      phase,
      playerActiveIndex,
      playerTeam,
      setPlayerAnim,
      setSecondsLeft,
      spawnFloatingText,
      tacticalMode,
      turn,
    ],
  )

  const handleCycleStance = useCallback(() => {
    soundEngine.playClick()
    const order: StanceType[] = ['assault', 'guard', 'overclock']
    setStance((s) => order[(order.indexOf(s) + 1) % order.length])
  }, [])

  useEffect(() => {
    const onGuideKey = (e: KeyboardEvent) => {
      if (menuIsOpen() && !guideOpen) return
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return
      if (e.key.toLowerCase() === 'h' || e.key === '?') {
        e.preventDefault()
        setGuideOpen((prev) => !prev)
      } else if (e.key === 'Escape' && guideOpen) {
        setGuideOpen(false)
      }
    }
    window.addEventListener('keydown', onGuideKey)
    return () => window.removeEventListener('keydown', onGuideKey)
  }, [guideOpen])

  useEffect(() => {
    if (screen !== 'rpg-battle' && screen !== 'free-arena') return
    const clearAwakenHold = () => {
      if (awakenHoldTimer.current !== null) {
        window.clearTimeout(awakenHoldTimer.current)
        awakenHoldTimer.current = null
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (menuIsOpen() || modalOpen || e.ctrlKey || e.altKey || e.metaKey || e.repeat) return
      const key = e.key.toLowerCase()
      if (e.key === 'Escape') {
        setLogOpen(false)
        setSwitchMode(false)
        return
      }
      if ((phase === 'VICTORY' || phase === 'DEFEAT') && (e.key === 'Enter' || e.key === ' ')) {
        const tag = (e.target as HTMLElement)?.tagName
        if (['BUTTON', 'A', 'INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return
        e.preventDefault()
        if (isRpgBattle) leaveBattleRef.current()
        else startNewBattle(playerTemplates, opponent, difficulty, [], null)
        return
      }
      if (key === 'f') {
        const nextPace = cycleBattlePace()
        announce(`Savaş hızı: ${nextPace.label}`)
        return
      }
      if (key === 'l') {
        setLogOpen((prev) => !prev)
        return
      }
      if (key === 'r' && phase === 'IDLE') {
        const ready = isBondComboReady({
          used: bondComboUsed,
          partner: findAlivePartner(playerTeam, journal.partner?.uid),
          active: playerActive,
          resonance,
          bondRank: partnerBond(journal)?.rank ?? 0,
          turn,
        })
        if (ready) {
          soundEngine.playClick()
          setBondComboArmed((v) => !v)
        }
        return
      }
      if (key === 'c' && isRpgBattle && rpgEncounter?.kind === 'wild' && phase === 'IDLE' && rpgEncounter?.watch?.modifier !== 'no-bag') {
        const order: ('pokeball' | 'greatball' | 'ultraball')[] = [lastUsedBall, 'pokeball', 'greatball', 'ultraball']
        const pick = order.find((b) => inventory[b] > 0)
        if (pick) handleThrowPokeball(pick)
        return
      }
      if (key === 'b' && isRpgBattle && phase === 'IDLE') {
        if (rpgEncounter?.watch?.modifier === 'no-bag') {
          appendLog({ turn, side: 'system', kind: 'status', text: 'Fener Nöbeti · Çanta bu turda kapalı.' })
          return
        }
        setBagModalMode('battle-catch')
        return
      }
      if (e.key.toLowerCase() === 's' && phase === 'IDLE') {
        if (!playerTeam.some((mon, idx) => idx !== playerActiveIndex && !mon.fainted && mon.currentHp > 0)) return
        soundEngine.playClick()
        setSwitchMode((prev) => !prev)
        return
      }
      if (e.key.toLowerCase() === 'q' && phase === 'IDLE' && tacticalMode) {
        handleCycleStance()
        return
      }
      if (e.key.toLowerCase() === 'e' && phase === 'IDLE') {
        if (e.repeat) return
        awakenKeyActive.current = true
        if (!megaPreview) {
          handleTriggerAwaken()
          return
        }
        clearAwakenHold()
        awakenHoldFired.current = false
        awakenHoldTimer.current = window.setTimeout(() => {
          awakenHoldTimer.current = null
          awakenHoldFired.current = true
          setMegaPreviewOpen(true)
        }, 320)
        return
      }
      if (['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1
        if (switchMode || phase === 'FORCE_SWITCH') handleSwitchPokemon(idx)
        else if (phase === 'IDLE') handleUseMove(idx)
      }
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'e' || !awakenKeyActive.current) return
      awakenKeyActive.current = false
      const held = awakenHoldFired.current
      clearAwakenHold()
      if (held) {
        awakenHoldFired.current = false
        setMegaPreviewOpen(false)
        return
      }
      if (!menuIsOpen() && phase === 'IDLE') handleTriggerAwaken()
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [
    modalOpen,
    bondComboUsed,
    difficulty,
    handleCycleStance,
    handleSwitchPokemon,
    handleThrowPokeball,
    handleTriggerAwaken,
    handleUseMove,
    inventory,
    isRpgBattle,
    journal,
    lastUsedBall,
    megaPreview,
    opponent,
    phase,
    playerActive,
    playerActiveIndex,
    playerTeam,
    playerTemplates,
    resonance,
    rpgEncounter,
    appendLog,
    screen,
    startNewBattle,
    switchMode,
    tacticalMode,
    turn,
  ])

  const handleToggleSound = () => {
    const next = !soundEnabled
    soundEngine.enabled = next
    setSoundEnabled(next)
    if (next) soundEngine.playClick()
  }

  const handleChangeVolume = (bus: AudioBus | 'master', value: number) => {
    soundEngine.setVolume(bus, value)
    setVolumes(soundEngine.getVolumes())
  }

  useEffect(() => {
    if (import.meta.env.DEV) {
      ;(window as unknown as Record<string, unknown>).__soundEngine = soundEngine
    }
  }, [])

  useEffect(() => {
    const inBattle = screen === 'rpg-battle' || screen === 'free-arena'
    if (screen === 'map') soundEngine.startMusic('map', currentRegionId)
    else if (inBattle) {
      const isBossBattle = isRpgBattle && (rpgEncounter?.kind === 'boss' || Boolean(rpgEncounter?.npcId?.startsWith('tower-')) || Boolean(rpgEncounter?.watch))
      soundEngine.startMusic(isBossBattle ? 'boss' : 'battle', currentRegionId)
    } else soundEngine.stopMusic()
    soundEngine.setAmbienceDuck(inBattle)
  }, [screen, currentRegionId, isRpgBattle, rpgEncounter?.kind, rpgEncounter?.npcId, rpgEncounter?.watch])

  useEffect(() => {
    if (screen !== 'map' && screen !== 'rpg-battle' && screen !== 'free-arena') return
    const kind = screen === 'map' ? 'to-map' : 'to-battle'
    setScreenFx({ kind, key: Date.now(), blockInput: encounterLocked.current })
    if (kind === 'to-battle') soundEngine.playEncounter()
    const timer = window.setTimeout(() => {
      if (screen === 'map') encounterLocked.current = false
      setScreenFx(null)
    }, SCREEN_FX_MS)
    return () => window.clearTimeout(timer)
  }, [screen])

  useEffect(() => {
    if (screen !== 'free-arena' || phase !== 'VICTORY' || !gauntletRound || gauntletRound >= 5) return
    const timer = window.setTimeout(() => setGauntletDraftOpen(true), 650)
    return () => window.clearTimeout(timer)
  }, [screen, phase, gauntletRound])

  const leaveBattle = (closingSeason = false) => {
    if (busyRef.current || phase === 'ANIMATING' || levelUpSummary || evoChoice || evoCeremony || (seasonRegion && closingSeason !== true)) return
    setSeasonRegion(null)
    setSeasonReport(null)
    soundEngine.playClick()
    setSwitchMode(false)
    setLogOpen(false)
    setGauntletRound(null)
    setGauntletRelics([])
    setGauntletDraftOpen(false)
    if (isRpgBattle && phase === 'DEFEAT') {
      if (opponent.id.startsWith('outbreak-') && !outbreakResolvedRef.current) {
        outbreakResolvedRef.current = true
        setOutbreakProgress(prev => resolveOutbreakOutcome(syncOutbreakProgress(prev, activeOutbreak), activeOutbreak, 'defeat'))
      }
      setMapBanner(defeatMessage.current)
      const boss = rpgEncounter?.kind === 'boss' && rpgEncounter.npcId
      const hint = logs.slice().reverse().find(log => log.rematchHint)?.rematchHint
      if (boss && hint) setRematchHints(prev => ({ ...prev, [boss]: hint }))
    }
    if (isRpgBattle && opponent.id.startsWith('roaming-') && roamingLegend && !roamingLegend.caught) {
      if (capturedBall) {
        setRoamingLegend(prev => prev ? { ...prev, caught: true } : null)
      } else if (foeActive) {
        const moved = relocateRoamingLegend(roamingLegend, Math.max(1, foeActive.currentHp), foeActive.status)
        setRoamingLegend(moved)
        setMapBanner(`✦ Gezgin ${foeActive.name} başka bir bölgeye süzüldü! Kalan canı korundu.`)
      }
    }
    if (isRpgBattle && !settled.current) {
      settled.current = true
      consumeBattleMeal()
      setWinStreak(0)
      leaveWild(foeActive)
      setFleeFx(true)
      telemetry.finishBattle({ outcome: 'flee', turns: turn, goldEarned: 0, enemySpeciesId: foeActive?.speciesId ?? null })
      setRpgParty(playerTeam.map(m => persistentForm(m, rpgParty)))
      const isOutbreakFlee = opponent.id.startsWith('outbreak-') && !outbreakResolvedRef.current
      const compactCosts = compactBattleReceipt(startingStock.current, spent.current, startingParty.current, playerTeam)
      if (isOutbreakFlee) {
        outbreakResolvedRef.current = true
        const hadChain = syncOutbreakProgress(outbreakProgress, activeOutbreak).chain > 0
        setOutbreakProgress(prev => resolveOutbreakOutcome(syncOutbreakProgress(prev, activeOutbreak), activeOutbreak, 'fled'))
        const fleeMsg = hadChain
          ? 'Sürüden kaçtın · 1 hak eksildi, zincir sıfırlandı'
          : 'Sürüden kaçtın · 1 hak eksildi'
        setMapBanner([fleeMsg, compactCosts].filter(Boolean).join(' · '))
      } else {
        setMapBanner(['Kaçtın · Takım iyileşmedi', compactCosts].filter(Boolean).join(' · '))
      }
    }
    setRpgEncounter(null)
    setBattleOutcome(null)
    setScreen(rpgParty.length ? 'map' : 'starter')
  }
  leaveBattleRef.current = leaveBattle

  const resetWorld = () => {
    if (qaActive) return
    if (cloudUser) {
      void handleOpenTitleScreen()
      return
    }
    if (readSaveOwner()) return setSaveError('fieldChanged')
    if (!window.confirm('Takım, PC kutusu, çanta, rozetler, Pokédex, bölge keşfi, doğa olayları, izler ve alınan ödüller silinecek. Ses ve tema ayarların korunacak. Yeni oyuna başlamak istiyor musun?')) return
    try {
      localStorage.removeItem(EXPLORED_STORAGE_KEY)
      localStorage.removeItem(SAVE_KEY)
      localStorage.removeItem(LEGACY_BACKUP_KEY)
      localStorage.removeItem(GACHA_STORAGE_KEY)
      localStorage.removeItem(GACHA_HISTORY_STORAGE_KEY)
      clearSnapshots()
    } catch {
      setSaveError(true)
      return
    }
    replacingSave.current = false
    setSaveBlocked(false)
    setLastCamp(undefined)
    setRematchHints({})
    setSeasons({})
    setSeasonRegion(null)
    setSeasonReport(null)
    setSaveError(false)
    exploration.current = {}
    setExplored(exploration.current)
    setExplorationError(false)
    setSnapshots([])
    setSaveId(undefined)
    setTrainerName('Eğitmen')
    setAvatarSpeciesId('charmander')
    setCurrentRegionId(WORLD_REGIONS[0].id)
    setPlayerPos(WORLD_REGIONS[0].spawn)
    setRpgParty([])
    setPcBox([])
    setBadges([])
    setEndingSeen(false)
    setEndingOpen(false)
    setMastery({})
    setWatch(emptyWatch())
    setWatchOpen(false)
    setDefeatedNpcIds([])
    setCollectedLoot([])
    savedFieldRevision.current = 0
    setFieldDrops(restoreFieldDrops())
    setBerries({ ...EMPTY_BERRY_POUCH })
    setCampBuff(null)
    battleMealRef.current = null
    setFishingBestChain(0)
    setEggs([])
    setEggsHatched(0)
    setOutbreakProgress(null)
    setRoamingLegend(null)
    setTower({ ...EMPTY_TOWER_STATE })
    setTowerPendingRelic(false)
    setResearch({})
    setClaimedSecretShrines([])
    setTeamPresets([])
    setWinStreak(0)
    setClaimedMilestones([])
    setTrainerProfile({ ...EMPTY_TRAINER_PROFILE, badgePolish: {} })
    setInventory(INITIAL_INVENTORY)
    setTraces(restoreTraces())
    setPokedexDiscovery({})
    setTrail(null)
    setWorldMarks([])
    setStories({})
    setJournal(emptyJournal())
    naturalEventRef.current = null
    setNaturalEvent(null)
    setEventSteps(0)
    lastEventClosedAt.current = null
    setSpecialKind(null)
    setWildMemory([])
    setSpecialEncounter(null)
    setGacha({ pulls: 0, pity: 0 })
    setGachaHistory([])
    setGachaResult(null)
    setSummonOpen(false)
    playtimeMs.current = 0
    playerElements.current = []
    setMirrorState(initialMirrorState())
    setGiantState(null)
    setRpgEncounter(null)
    setMapBanner('')
    setBagModalMode(null)
    setInspectedRpgUid(null)
    setInspectedMon(null)
    setInspectedMove(null)
    setPokedexOpen(false)
    setCompareCatch(false)
    setArenaOpen(false)
    setGauntletRound(null)
    setGauntletRelics([])
    setGauntletDraftOpen(false)
    setLevelUpSummary(null)
    setEvoCeremony(null)
    setEvoChoice(null)
    setPendingEvolutions([])
    setEvoCost(null)
    setScreen('starter')
  }

  const toggleTheme = () => {
    soundEngine.playClick()
    const root = document.documentElement
    root.classList.add('theme-switching')
    window.clearTimeout(themeSwitchTimer.current)
    themeSwitchTimer.current = window.setTimeout(() => root.classList.remove('theme-switching'), THEME_SWITCH_MS)
    const nextTheme = themeMode === 'pastel' ? 'cyber' : 'pastel'
    setThemeMode(nextTheme)
    telemetry.track({ type: 'settings_changed', payload: { setting: 'theme', value: nextTheme } })
  }

  const writeCloud = useCallback(async (payload: PersistedRpg, revision: number): Promise<boolean> => {
    if (!cloudUser) return false
    const ownsWrite = () => !replacingSave.current && readSaveOwner() === cloudUser.id && readActiveSlot() === activeSlot &&
      JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null')?.cloudWriteId === lastSavedPayloadRef.current?.cloudWriteId
    if (!ownsWrite()) return false
    setCloudSyncStatus('syncing')
    const res = await saveCloudSlot(cloudUser.id, activeSlot, payload, revision)
    if (!ownsWrite()) {
      setCloudSyncStatus('error')
      return false
    }
    if (res.ok) {
      setCloudRejection(null)
      if (res.isFlagged && !reviewCode) {
        void refreshCloudSlots(cloudUser.id)
      } else if (res.isFlagged === false && reviewCode) {
        setDismissedReview(null)
        setCloudSlots(slots => slots.some(s => s.slot === activeSlot && s.isFlagged)
          ? slots.map(s => s.slot === activeSlot ? { ...s, isFlagged: false, flagReason: null } : s)
          : slots)
      }
      cloudRevisionRef.current = res.revision
      try { sessionStorage.setItem('pokebattle.slotRev', String(res.revision)) } catch { /* ignore */ }
      cloudDirty.current = lastSavedPayloadRef.current !== payload
      markPendingSave(payload.saveId, cloudDirty.current ? res.revision : null)
      const next = res.gacha
      if (next && !cloudDirty.current) {
        setGacha(prev => prev.pulls === next.pulls && prev.pity === next.pity &&
          prev.pinnedType === next.pinnedType && prev.lastDailyDate === next.lastDailyDate
          ? prev : { ...next, trialPity: prev.trialPity })
      }
      setCloudSyncStatus(cloudDirty.current ? 'idle' : 'saved')
      return true
    }
    if (res.conflict) {
      setCloudSyncStatus('conflict')
      setCloudConflict({ remote: res.remote, payload: lastSavedPayloadRef.current ?? payload })
    } else if (res.rejected) {
      setCloudSyncStatus('error')
      setCloudRejection({ code: res.code, flagged: res.flagged })
      if (res.flagged ? reviewCode !== res.code : !!reviewCode) void refreshCloudSlots(cloudUser.id)
    } else {
      if (res.error === 'account_banned') setBannedUserId(cloudUser.id)
      setCloudSyncStatus(res.offline ? 'offline' : 'error')
    }
    return false
  }, [cloudUser, activeSlot, refreshCloudSlots, reviewCode])

  const pushCloudNow = useCallback(async (): Promise<boolean> => {
    if (!cloudUser || qaActive || saveBlocked || cloudConflict || replacingSave.current) return false
    if (cloudDebounceRef.current !== null) {
      window.clearTimeout(cloudDebounceRef.current)
      cloudDebounceRef.current = null
    }
    // Otomatik, elle ve sekme gizlenirken yapılan yazımlar aynı sürümü kullanmamalı.
    while (cloudWrite.current) {
      if (!await cloudWrite.current) return false
      if (!cloudDirty.current) return true
    }
    const payload = lastSavedPayloadRef.current
    const revision = cloudRevisionRef.current
    if (!payload || !revision || readSaveOwner() !== cloudUser.id || readActiveSlot() !== activeSlot) return false
    const request = writeCloud(payload, revision).catch(() => {
      setCloudSyncStatus('error')
      return false
    })
    cloudWrite.current = request
    try {
      return await request
    } finally {
      cloudWrite.current = null
    }
  }, [cloudUser, activeSlot, qaActive, saveBlocked, cloudConflict, writeCloud])

  pushCloudRef.current = pushCloudNow

  useEffect(() => {
    if (!cloudUser || !playing || qaActive || saveBlocked || cloudConflict || !cloudDirty.current) return
    if (cloudDebounceRef.current !== null) return
    cloudDebounceRef.current = window.setTimeout(() => {
      cloudDebounceRef.current = null
      if (cloudDirty.current && !economyBusyRef.current) void pushCloudRef.current?.()
    }, 4000)
  }, [cloudUser, playing, qaActive, saveBlocked, cloudConflict, cloudTick])

  useEffect(() => {
    if (!cloudUser || !playing || qaActive || saveBlocked || cloudConflict) return
    const retry = () => {
      if (!document.hidden && cloudDirty.current && !economyBusyRef.current && !cloudWrite.current) {
        void pushCloudRef.current?.()
      }
    }
    window.addEventListener('online', retry)
    document.addEventListener('visibilitychange', retry)
    const timer = cloudSyncStatus === 'offline' ? window.setInterval(retry, 30_000) : undefined
    return () => {
      window.removeEventListener('online', retry)
      document.removeEventListener('visibilitychange', retry)
      window.clearInterval(timer)
    }
  }, [cloudUser, playing, qaActive, saveBlocked, cloudConflict, cloudSyncStatus])

  useEffect(() => () => {
    if (cloudDebounceRef.current !== null) window.clearTimeout(cloudDebounceRef.current)
    cloudDebounceRef.current = null
  }, [playing, cloudUser, activeSlot])

  const syncBeforeLeaving = useCallback(async () => {
    if (!cloudUser || !playing) return true
    if (economyBusyRef.current || !flushSave.current?.() || !await pushCloudNow()) {
      setMapBanner(t('cloud.localPending'))
      return false
    }
    return true
  }, [cloudUser, playing, pushCloudNow, t])

  const handleOpenTitleScreen = useCallback(async () => {
    if (!await syncBeforeLeaving()) return
    if (cloudUser) await refreshCloudSlots(cloudUser.id)
    setScreen('title')
  }, [cloudUser, syncBeforeLeaving, refreshCloudSlots])

  const handleSignOut = useCallback(async () => {
    if (!await syncBeforeLeaving()) return
    telemetry.track({ type: 'auth_event', payload: { action: 'sign_out' } })
    void telemetry.flush()
    const previousOwner = cloudUser?.id ?? null
    await signOutUser()
    if (previousOwner && readSaveOwner() === previousOwner && !hasPendingSave()) {
      try {
        localStorage.removeItem(SAVE_KEY)
        localStorage.removeItem(EXPLORED_STORAGE_KEY)
        localStorage.removeItem(GACHA_STORAGE_KEY)
        localStorage.removeItem(GACHA_HISTORY_STORAGE_KEY)
        clearSnapshots()
      } catch { /* ignore */ }
      writeSaveOwner(null)
    }
    try { sessionStorage.removeItem('pokebattle.slotRev') } catch { /* ignore */ }
    cloudRevisionRef.current = null
    setCloudUser(null)
    setUserProfile(null)
    setCloudSlots([])
    setCloudSyncStatus('idle')
    setCloudRejection(null)
    setDismissedReview(null)
    setCloudConflict(null)
    onResetSession({ initialScreen: 'title' })
  }, [cloudUser, syncBeforeLeaving, onResetSession])

  const handleSelectCloudSlot = useCallback(async (slot: SaveSlotNumber, isEmpty: boolean): Promise<string | null> => {
    if (!cloudUser || slotsFailed) return t('title.slotLoadError')
    if (serverNow() === null && !await syncServerTime(true)) return t('title.slotLoadError')
    if (!switchPendingSave(cloudUser.id, slot)) return t('cloud.localPending')
    const cachedOwner = readSaveOwner()
    const cachedSlot = readActiveSlot()
    const cachedRaw = localStorage.getItem(SAVE_KEY)
    const cached = cachedOwner === cloudUser.id ? loadSavedRpg(cachedRaw ?? undefined) : null
    const stillCurrent = () => cachedOwner === readSaveOwner() && cachedSlot === readActiveSlot() &&
      localStorage.getItem(SAVE_KEY) === cachedRaw
    const local = cachedSlot === slot ? cached?.saved : null
    if (cached?.blocked || (!local && cached?.saved &&
        (pendingRevision(cached.saved.saveId) || !cloudSlots.some(entry => entry.slot === cachedSlot)))) {
      return t('cloud.localPending')
    }
    if (isEmpty && local) {
      // v0.64'te ağ ilk yazımda kesildiyse aynı maceranın gerçek başlangıç yedeğini doğrulat.
      const original = [...loadSnapshots().reverse().map(snapshot => loadSavedRpg(snapshot.raw).saved), local]
        .find(save => save?.saveId === local.saveId && save?.party.length === 1 &&
          save.party[0].uid === local.saveId && save.party[0].level === 5 && (save.playtimeMs ?? 0) <= 60_000)
      if (!original || pendingRevision(local.saveId)) return t('cloud.localPending')
      const created = await saveCloudSlot(cloudUser.id, slot, original, null)
      if (!created.ok || !stillCurrent()) return t('cloud.localPending')
      markPendingSave(local.saveId, created.revision)
    } else if (isEmpty) {
      writeSaveOwner(cloudUser.id)
      writeActiveSlot(slot)
      setActiveSlot(slot)
      replacingSave.current = true
      try {
        localStorage.removeItem(EXPLORED_STORAGE_KEY)
        localStorage.removeItem(SAVE_KEY)
        localStorage.removeItem(LEGACY_BACKUP_KEY)
        localStorage.removeItem(GACHA_STORAGE_KEY)
        localStorage.removeItem(GACHA_HISTORY_STORAGE_KEY)
        clearSnapshots()
        sessionStorage.removeItem('pokebattle.slotRev')
        sessionStorage.removeItem('pokebattle.enter')
      } catch { /* ignore */ }
      cloudRevisionRef.current = null
      lastSavedPayloadRef.current = null
      telemetry.track({ type: 'auth_event', payload: { action: 'slot_create_start', slot } })
      onResetSession({
        initialScreen: 'starter',
        cloudUser,
        userProfile,
        cloudSlots,
      })
      return null
    }
    const loaded = await loadCloudSlot(cloudUser.id, slot)
    if (!loaded?.saveData) {
      return t('title.slotLoadError')
    }
    if (!stillCurrent()) return t('conflict.changed')
    const base = pendingRevision(local?.saveId, loaded)
    // Tablet sayfayı kapatırken sunucu yazmış, yanıt tarayıcıya ulaşmamış olabilir.
    const acknowledged = local?.cloudWriteId && local.cloudWriteId === loaded.saveData.cloudWriteId &&
      local.saveId === loaded.saveData.saveId
    if (local && !acknowledged && (base || (local.saveId === loaded.saveData.saveId &&
        (local.playtimeMs ?? 0) > (loaded.saveData.playtimeMs ?? 0)))) {
      if (loaded.revision !== base || local.saveId !== loaded.saveData.saveId || conflictReason(local, loaded.saveData)) {
        setActiveSlot(slot)
        setCloudConflict({ remote: loaded, payload: local })
        return null
      }
      if (local.pcBox.length > PC_LIMIT) {
        // Kapasite aşılmışsa yer açılana kadar doğrulanmış son bulut kaydına dokunma.
        loaded.saveData = local
      } else {
        const synced = await saveCloudSlot(cloudUser.id, slot, local, base)
        if (!stillCurrent()) return t('conflict.changed')
        if (!synced.ok) {
          if (synced.conflict || synced.rejected) {
            setActiveSlot(slot)
            setCloudConflict(synced.conflict ? { remote: synced.remote, payload: local }
              : { remote: loaded, payload: local, rejected: synced.code })
            if (!synced.conflict && synced.flagged) void refreshCloudSlots(cloudUser.id)
            return null
          }
          return t('cloud.localPending')
        }
        loaded.revision = synced.revision
        loaded.saveData = { ...local, gacha: synced.gacha ?? local.gacha, inventory: synced.inventory ?? local.inventory }
      }
    }
    const replacement = prepareReplacement(JSON.stringify(loaded.saveData))
    if (!replacement) {
      setSaveError(true)
      return t('title.slotLoadError')
    }
    replacingSave.current = true
    try {
      localStorage.removeItem(EXPLORED_STORAGE_KEY)
      localStorage.setItem(SAVE_KEY, replacement)
      if (cachedOwner !== cloudUser.id || cachedSlot !== slot || local?.saveId !== loaded.saveData.saveId) {
        clearSnapshots()
        localStorage.removeItem(GACHA_HISTORY_STORAGE_KEY)
      }
      sessionStorage.setItem('pokebattle.slotRev', String(loaded.revision))
      sessionStorage.removeItem('pokebattle.enter')
      writeSaveOwner(cloudUser.id)
      writeActiveSlot(slot)
      markPendingSave(loaded.saveData.saveId, loaded.saveData.pcBox?.length > PC_LIMIT ? loaded.revision : null)
    } catch {
      replacingSave.current = false
      setSaveError(true)
      return t('title.slotLoadError')
    }
    cloudRevisionRef.current = loaded.revision
    lastSavedPayloadRef.current = null
    telemetry.track({ type: 'auth_event', payload: { action: 'slot_loaded', slot, revision: loaded.revision } })
    onResetSession({
      initialScreen: 'map',
      cloudUser,
      userProfile,
      cloudSlots,
    })
    return null
  }, [cloudUser, userProfile, cloudSlots, onResetSession, slotsFailed, refreshCloudSlots, t])

  const resolveCloudConflict = async (keepLocal: boolean) => {
    if (!cloudUser || !cloudConflict || resolvingCloud || (keepLocal && blockedChoice)) return
    setResolvingCloud(true)
    setResolutionError(null)
    const { payload, remote } = cloudConflict
    const ownsChoice = () => {
      const disk = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null') as PersistedRpg | null
      return readSaveOwner() === cloudUser.id && readActiveSlot() === activeSlot &&
        disk?.saveId === payload.saveId && disk?.cloudWriteId === payload.cloudWriteId
    }
    try {
      if (!ownsChoice()) return setResolutionError(t('conflict.changed'))
      let revision = remote.revision
      let next: PersistedRpg
      if (keepLocal) {
        const res = await forceSaveCloudSlot(cloudUser.id, activeSlot, payload, revision)
        if (!res.ok) {
          if (res.conflict) {
            setCloudConflict({ remote: res.remote, payload })
            setResolutionError(t('conflict.changed'))
          } else if (res.rejected) {
            setCloudConflict({ remote, payload, rejected: res.code })
            if (res.flagged) void refreshCloudSlots(cloudUser.id)
          } else setResolutionError(t('cloud.localPending'))
          return
        }
        revision = res.revision
        next = { ...payload, inventory: res.inventory ?? payload.inventory, gacha: res.gacha ?? payload.gacha }
      } else {
        const latest = await loadCloudSlot(cloudUser.id, activeSlot)
        if (!latest?.saveData) return setResolutionError(t('title.slotLoadError'))
        if (latest.revision !== revision || latest.saveData.saveId !== remote.saveData?.saveId) {
          setCloudConflict({ ...cloudConflict, remote: latest })
          return setResolutionError(t('conflict.changed'))
        }
        next = latest.saveData
      }
      if (!ownsChoice()) return setResolutionError(t('conflict.changed'))
      const replacement = prepareReplacement(JSON.stringify(next))
      if (!replacement) return setResolutionError(t('title.slotLoadError'))
      if (!keepLocal) pushSnapshot(JSON.stringify(payload), { minGapMs: 0 })
      localStorage.setItem(SAVE_KEY, replacement)
      localStorage.removeItem(EXPLORED_STORAGE_KEY)
      sessionStorage.setItem('pokebattle.slotRev', String(revision))
      sessionStorage.removeItem('pokebattle.enter')
      markPendingSave(undefined, null)
      cloudRevisionRef.current = revision
      cloudDirty.current = false
      setCloudRejection(null)
      setCloudSyncStatus('saved')
      setCloudConflict(null)
      if (!keepLocal || screen === 'title') {
        replacingSave.current = true
        onResetSession({ initialScreen: 'map', cloudUser, userProfile, cloudSlots })
      }
    } catch {
      setResolutionError(t('title.slotLoadError'))
    } finally {
      setResolvingCloud(false)
    }
  }

  const handleDeleteCloudSlot = useCallback(async (slot: SaveSlotNumber) => {
    if (!cloudUser) return
    const res = await deleteCloudSlot(cloudUser.id, slot)
    if (res.ok) telemetry.track({ type: 'auth_event', payload: { action: 'slot_deleted', slot } })
    if (res.ok && slot === readActiveSlot()) {
      cloudRevisionRef.current = null
      lastSavedPayloadRef.current = null
      try { sessionStorage.removeItem('pokebattle.slotRev') } catch { /* ignore */ }
      if (readSaveOwner() === cloudUser.id) {
        writeSaveOwner(null)
        markPendingSave(undefined, null)
        try {
          localStorage.removeItem(SAVE_KEY)
          localStorage.removeItem(EXPLORED_STORAGE_KEY)
          localStorage.removeItem(GACHA_STORAGE_KEY)
          localStorage.removeItem(GACHA_HISTORY_STORAGE_KEY)
          clearSnapshots()
        } catch { /* ignore */ }
      }
    }
    await refreshCloudSlots(cloudUser.id)
  }, [cloudUser, refreshCloudSlots])

  const handlePlayGuest = useCallback(() => {
    telemetry.track({ type: 'auth_event', payload: { action: 'play_guest' } })
    const owner = readSaveOwner()
    if (owner) {
      if (!switchPendingSave(null, readActiveSlot())) return t('cloud.localPending')
      // Başka bir hesaba ait önbelleği misafir moduna sızdırma.
      replacingSave.current = true
      try {
        localStorage.removeItem(SAVE_KEY)
        localStorage.removeItem(EXPLORED_STORAGE_KEY)
        localStorage.removeItem(GACHA_STORAGE_KEY)
        localStorage.removeItem(GACHA_HISTORY_STORAGE_KEY)
        clearSnapshots()
        sessionStorage.removeItem('pokebattle.slotRev')
        sessionStorage.removeItem('pokebattle.enter')
      } catch { /* ignore */ }
      writeSaveOwner(null)
      onResetSession({ initialScreen: 'starter' })
      return
    }
    setScreen(rpgParty.length > 0 ? 'map' : 'starter')
  }, [rpgParty.length, onResetSession, t])

  const guestSummary = useMemo(() => {
    if (readSaveOwner() || !saved) return null
    return extractSaveSummary(saved)
  }, [saved])

  useEffect(() => {
    telemetry.setContext({
      slot: cloudUser ? activeSlot : null,
      language,
      theme: themeMode,
      screen: adminRouteOpen ? 'admin' : screen,
    })
  }, [cloudUser, activeSlot, language, themeMode, screen, adminRouteOpen])

  const handleOpenAdmin = useCallback(() => {
    setAdminRouteOpen(true)
    try { window.history.replaceState(null, '', '#admin') } catch { /* ignore */ }
  }, [])

  const handleCloseAdmin = useCallback(() => {
    setAdminRouteOpen(false)
    try { window.history.replaceState(null, '', window.location.pathname + window.location.search) } catch { /* ignore */ }
    if (cloudUser) void fetchPlayerGifts(cloudUser.id).then(setPlayerGifts)
  }, [cloudUser])

  const handleAccessRestored = useCallback(() => {
    setBannedUserId(null)
    handleCloseAdmin()
    if (cloudUser) void refreshCloudSlots(cloudUser.id)
  }, [cloudUser, handleCloseAdmin, refreshCloudSlots])

  const handleClaimGift = useCallback(async (giftId: string): Promise<string | null> => {
    if (!cloudUser || !playing) return 'slot_required'
    if (economyBusyRef.current) return 'sync_required'
    economyBusyRef.current = true
    try {
      const synced = await ensureCloudSyncedBeforeAction()
      if (!synced) return 'sync_required'
      const res = await claimPlayerGift(giftId, activeSlot)
      if (!res.ok) return res.error
      recordEconomyRevision(res.revision)
      setInventory(res.inventory)
      flushSave.current?.({ inventory: res.inventory })
      telemetry.track({ type: 'gift_claimed', regionId: currentRegion.id, payload: { giftId, slot: activeSlot } })
      soundEngine.playLevelUp()
      void fetchPlayerGifts(cloudUser.id).then(setPlayerGifts)
      return null
    } finally {
      economyBusyRef.current = false
    }
  }, [cloudUser, playing, ensureCloudSyncedBeforeAction, recordEconomyRevision, activeSlot, currentRegion.id])

  // Vite geliştirme sunucusunda yayın manifesti yok. Bulut girişi yine canSignIn ile doğrulanır.
  const updateGuard = import.meta.env.PROD && <LiveUpdateGuard
    inBattle={screen === 'rpg-battle' || screen === 'free-arena'}
    onBeforeReload={() => !economyBusyRef.current && !awardingExp.current && (flushSave.current?.() ?? true)}
  />
  if (adminRouteOpen || accountBanned) {
    return (
      <Suspense fallback={<div className="boot-splash">Yükleniyor…</div>}>
        {updateGuard}
        <AdminPanel
          banned={accountBanned}
          onBanned={handleAccountBan}
          onRestored={handleAccessRestored}
          themeMode={themeMode}
          userEmail={cloudUser?.email ?? null}
          onToggleTheme={toggleTheme}
          onSignIn={async (email, password, remember) => {
            const res = await signInWithEmail({ email, password, remember })
            if (res.error) return res.error
            if (res.user) {
              setCloudUser(res.user)
              setUserProfile(res.profile)
              await refreshCloudSlots(res.user.id)
            }
            return null
          }}
          onExit={accountBanned ? () => { handleCloseAdmin(); void signOutUser() } : handleCloseAdmin}
        />
      </Suspense>
    )
  }

  const isCyber = themeMode === 'cyber'

  const choosingTeam = switchMode || phase === 'FORCE_SWITCH'
  const dismissSide = () => {
    setLogOpen(false)
    if (phase !== 'FORCE_SWITCH') setSwitchMode(false)
  }

  return (
    <EventContext.Provider value={rates}>
    <LiveAnnouncer />
    <div
      data-theme={themeMode}
      className={`pb-game min-h-screen w-full transition-colors duration-[180ms] motion-reduce:transition-none ${
        isCyber
          ? 'bg-gradient-to-br from-[#0B1120] via-[#111827] to-[#1A1333] text-slate-100'
          : ''
      }`}
    >
      {updateGuard}
      {cloudUser && playing && !cloudConflict && noticeCode && (
        <div role="alert" data-cloud-notice={noticeCode}
          className="fixed left-1/2 top-16 z-[250] flex w-[min(430px,94vw)] -translate-x-1/2 items-start gap-2 rounded-xl border-2 border-amber-400 bg-slate-950 px-4 py-3 text-sm text-white shadow-xl">
          <div className="min-w-0">
            <strong className="block text-amber-300">
              {cloudRejection && !cloudRejection.flagged ? t('cloud.saveFailed') : t('cloud.reviewTitle', { slot: activeSlot })}
            </strong>
            <p className="my-1 font-semibold">{t(reviewReasonKey(noticeCode))}</p>
            <p className="text-xs text-slate-200">{t(cloudRejection ? 'cloud.reviewRejected' : 'cloud.reviewNote')}</p>
          </div>
          <button type="button" className="ml-auto min-h-9 rounded-lg bg-white/15 px-2 text-xs font-bold"
            onClick={() => { setDismissedReview(noticeCode); setCloudRejection(null) }}>{t('common.close')}</button>
        </div>
      )}
      {isRpgBattle && shrineArrival && <SummonReveal mon={shrineArrival} source="shrine" onDone={finishArrival} />}
      {(saveBlocked || saveError || explorationError) && (
        <div role="alert" className="fixed bottom-1 left-1/2 z-[200] flex w-max max-w-[95vw] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-lg bg-red-950 px-3 py-2 text-center text-xs font-bold text-white shadow-lg">
          <span>
            {saveBlocked ? t('error.saveBlocked')
              : saveError ? saveWarning
              : t('error.explorationFailed')}
          </span>
          {(saveError || saveBlocked) && (
            <button
              type="button"
              onClick={() => {
                const json = handleExportSaveJson() ?? localStorage.getItem(SAVE_KEY)
                if (!json) return
                const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
                const url = URL.createObjectURL(blob)
                const link = document.createElement('a')
                link.href = url
                link.download = `pokebattle-yedek-${new Date().toISOString().slice(0, 10)}.json`
                link.click()
                window.setTimeout(() => URL.revokeObjectURL(url), 1000)
              }}
              className="rounded bg-amber-400 px-2 py-0.5 text-[11px] font-black text-slate-950 hover:bg-amber-300"
            >
              {t('error.downloadBackup')}
            </button>
          )}
        </div>
      )}
      {seasonRegion && !levelUpSummary && !evoCeremony && !evoChoice && seasons[seasonRegion]?.closed && (
        <Suspense fallback={null}>
        <SeasonSummary
          reward={promptText}
          region={currentRegion.name}
          regionId={currentRegion.id}
          report={seasonReport}
          stats={seasons[seasonRegion]}
          onClose={() => leaveBattle(true)}
        />
        </Suspense>
      )}
      {endingOpen && ending && <Suspense fallback={null}><EndingCeremony summary={ending} onClose={() => setEndingOpen(false)} /></Suspense>}
      {watchOpen && <Suspense fallback={null}><WatchModal watch={watch} onStart={startWatchBattle} onClose={() => setWatchOpen(false)} /></Suspense>}
      {/* 0. EKRAN GEÇİŞİ (320 ms iris/zoom) */}
      {fleeFx && <Moment name="flee" duration={560} paint={paintFlee} onFinish={setFleeFx} />}
      {screenFx && (
        <div
          key={screenFx.key}
          className={`screen-iris screen-iris-${screenFx.kind}`}
          style={screenFx.blockInput ? { pointerEvents: 'auto' } : undefined}
          data-screen-fx={screenFx.kind}
          aria-hidden="true"
        />
      )}

      {/* 0.5. KAPAK EKRANI (TITLE SCREEN) & HESAP / BULUT SLOTLARI */}
      {screen === 'title' && (
        <TitleScreen
          themeMode={themeMode}
          soundEnabled={soundEnabled}
          language={language}
          userEmail={cloudUser?.email ?? null}
          profile={userProfile}
          cloudSlots={cloudSlots}
          slotsLoading={slotsLoading}
          recoverySlot={cloudUser && saved && readSaveOwner() === cloudUser.id ? readActiveSlot() : undefined}
          onRetrySlots={slotsFailed && cloudUser ? () => { void refreshCloudSlots(cloudUser.id) } : undefined}
          activeSlot={activeSlot}
          guestSummary={guestSummary}
          announcements={announcements}
          onToggleTheme={toggleTheme}
          onToggleSound={handleToggleSound}
          onChangeLanguage={handleChangeLanguage}
          onOpenAbout={() => setAboutOpen(true)}
          onSignIn={async (email, password, remember) => {
            const res = await signInWithEmail({ email, password, remember })
            if (res.error) return res.error
            if (res.user) {
              setCloudUser(res.user)
              setUserProfile(res.profile)
              await refreshCloudSlots(res.user.id)
              telemetry.track({ type: 'auth_event', payload: { action: 'sign_in' } })
            }
            return null
          }}
          onSignUp={async (email, password, username, remember) => {
            const res = await signUpWithEmail({ email, password, username, remember, language, theme: themeMode })
            if (res.error) return { error: res.error }
            if (res.needsEmailConfirmation) {
              telemetry.track({ type: 'auth_event', payload: { action: 'sign_up_pending' } })
              return { needsEmailConfirmation: true }
            }
            if (res.user) {
              setCloudUser(res.user)
              setUserProfile(res.profile)
              await refreshCloudSlots(res.user.id)
              telemetry.track({ type: 'auth_event', payload: { action: 'sign_up' } })
            }
            return {}
          }}
          onResetPassword={sendPasswordReset}
          onSignOut={handleSignOut}
          onPlayGuest={handlePlayGuest}
          onSelectCloudSlot={handleSelectCloudSlot}
          onDeleteCloudSlot={handleDeleteCloudSlot}
          onImportBackupJson={handleImportSaveJson}
          isAdmin={isAdmin}
          onOpenAdmin={handleOpenAdmin}
        />
      )}

      {/* 1. STARTER LAB INTRO */}
      {screen === 'starter' && (
        <StarterLabModal
          inventory={INITIAL_INVENTORY}
          open
          caughtCount={Object.values(pokedexDiscovery).filter((status) => status === 'caught').length}
          defaultTrainerName={qaActive ? 'Egitmen' : ''}
          takenTrainerNames={otherSlotTrainerNames}
          onCheckTrainerName={handleCheckTrainerName}
          onSelectStarter={handleSelectStarter}
          onOpenGuide={() => setGuideOpen(true)}
        />
      )}

      {/* 2. INTERACTIVE OVERWORLD BIOME MAP */}
      {screen === 'map' && (
        <Suspense fallback={<div className="boot-splash">{t('splash.loading')}</div>}>
        <MapScreen
          worldMarks={worldMarks}
          naturalEvent={naturalEvent}
          onEventClosed={handleEventClosed}
          overworld={{
            bulletin: !qaActive && (
              <LiveOpsBar
                announcements={announcements}
                gifts={playerGifts}
                language={language}
                canClaimSlot={Boolean(cloudUser && playing)}
                activeSlot={activeSlot}
                themeMode={themeMode}
                hideAnnouncements={modalOpen}
                reopenSignal={reopenBulletinTick}
                onClaimGift={handleClaimGift}
              />
            ),
            activeAnnouncementsCount: qaActive ? 0 : activeInGameAnnouncementsCount,
            activeEventItems: qaActive ? [] : activeEventItems,
            onReopenAnnouncements: () => setReopenBulletinTick((n) => n + 1),
            daylight,
            trainerName,
            avatarSpeciesId,
            region: currentRegion,
            playerPos,
            eventSteps: eventStepCount,
            memoryCount: memoryFor(wildMemory, currentRegion.id).length,
            party: rpgParty,
            pcBox,
            badges,
            defeatedNpcIds,
            fieldItems: pickups,
            onGather: handleGather,
            onFishEncounter: handleFishEncounter,
            onFishChainBroken: () => setFishingChain(0),
            fishingChain,
            fishingBestChain,
            berries,
            campBuff,
            onCookCampRecipe: handleCookCampRecipe,
            eggs,
            eggsHatched,
            onAdoptEgg: handleAdoptEgg,
            onHatchEgg: handleHatchEgg,
            outbreak: activeOutbreak,
            outbreakProgress: currentOutbreakProgress,
            roamingLegend,
            onHuntOutbreak: handleHuntOutbreak,
            onHuntRoaming: handleHuntRoaming,
            onOpenTower: () => setTowerOpen(true),
            towerUnlocked: badges.length >= TOWER_MIN_BADGES,
            towerBestFloor: tower.bestFloor,
            towerPoints: tower.points,
            shinyCharm: tower.shinyCharm,
            onOpenTrainerCard: () => setTrainerCardOpen(true),
            trainerLevel: trainerLevelInfo.level,
            cloudUserEmail: cloudUser?.email ?? null,
            cloudSyncStatus,
            onOpenTitleScreen: () => { void handleOpenTitleScreen() },
            repairDiscount: trainerPerks.repairDiscount,
            presetLimit,
            claimedSecretShrines,
            onClaimSecretShrine: handleClaimSecretShrine,
            claimedMilestones,
            onClaimRoadmapMilestone: handleClaimRoadmapMilestone,
            inventory,
            pokedex: pokedexDiscovery,
            mapBanner,
            wildProgress,
            tipsHidden,
            onToggleTips: () => setTipsHidden(hidden => !hidden),
            repairCost,
            rematchHints,
            onRepair: handleRepair,
            inputLocked: modalOpen || !!screenFx?.blockInput,
            onOpenSettings: () => setSettingsOpen(true),
            onOpenAvatarPicker: () => setAvatarPickerOpen(true),
            onMoveStep: handleMoveStep,
            onTeleportRegion: travelToRegion,
            stories,
            onStory: (id, stage) => setStories(log => ({ ...log, [id]: stage })),
            onRest: () => {
              if (currentRegion.tiles[playerPos.y]?.[playerPos.x] === 'heal') {
                setJournal(advance(book.current, currentRegion.id, { camp: true }))
                handleHealParty(currentRegion.id, playerPos.x, playerPos.y)
              }
            },
            journal,
            onJournal: journalCommand,
            onCallShrine: callShrine,
            onTriggerSearchWild: () => triggerWildEncounter(false, undefined, true),
            onChallengeNpc: handleChallengeNpc,
            onOpenBag: (mode) => setBagModalMode(mode),
            onOpenPokedex: () => setPokedexOpen(true),
            onOpenGuide: () => setGuideOpen(true),
            freeSummonReady: dailySummon.available,
            onOpenSummon: () => setSummonOpen(true),
            mastery,
            watchBest: watch.best,
            watchRound: watch.round,
            onOpenWatch: endingSeen ? () => setWatchOpen(true) : undefined,
            onInspectPokemon: (mon) => setInspectedRpgUid(mon.uid),
            onSwapPartyWithPc: handleSwapPartyWithPc,
            onMovePcToParty: handleMovePcToParty,
            onMovePartyToPc: handleMovePartyToPc,
            teamPresets,
            onSaveTeamPreset: handleSaveTeamPreset,
            onApplyTeamPreset: handleApplyTeamPreset,
            onDeleteTeamPreset: handleDeleteTeamPreset,
            onReleasePokemon: handleReleasePokemon,
            onSetLeadPokemon: handleSetLeadPokemon,
            readExploration,
            onSaveExploration: persistExploration,
            trail,
            onRegionExplored: (rid) => {
              setInventory((inv) => ({ ...inv, evoCrystal: inv.evoCrystal + 1 }))
              const reg = WORLD_REGIONS.find((r) => r.id === rid)
              setMapBanner(`${reg?.name ?? 'Bölge'} keşfi tamamlandı! +1 Evrim Kristali`)
            },
            freeArenaEnabled: FREE_ARENA_ENABLED,
            onSwitchToFreeArena: () => {
              if (!FREE_ARENA_ENABLED) return
              startNewBattle(playerTemplates, OPPONENT_PRESETS[0], difficulty, [], null)
            },
            onResetAdventure: resetWorld,
          }}
        />
        </Suspense>
      )}

      {/* 3. BATTLE ARENA (RPG BATTLE OR FREE ARENA SANDBOX) */}
      {(screen === 'rpg-battle' || screen === 'free-arena') && (
        <Suspense fallback={<div className="boot-splash">{t('splash.loading')}</div>}>
        <BattleScreen
          themeMode={themeMode}
          trainerName={trainerName}
          avatarSpeciesId={avatarSpeciesId}
          playerTeam={playerTeam}
          foeTeam={foeTeam}
          opponent={opponent}
          difficulty={difficulty}
          rating={rating}
          gameMode={isRpgBattle ? battleMode : gameMode}
          nextMode={gameMode}
          gauntletRound={gauntletRound}
          gauntletRelics={gauntletRelics}
          isRpgBattle={isRpgBattle}
          currentRegion={currentRegion}
          rpgParty={rpgParty}
          rpgEncounter={rpgEncounter}
          pokedexDiscovery={pokedexDiscovery}
          arenaEnabled={FREE_ARENA_ENABLED}
          soundEnabled={soundEnabled}
          daylight={daylight}
          phase={phase}
          turn={turn}
          playerActive={playerActive}
          foeActive={foeActive}
          playerActiveIndex={playerActiveIndex}
          foeActiveIndex={foeActiveIndex}
          secondsLeft={secondsLeft}
          timerPaused={timerPaused}
          tacticalMode={tacticalMode}
          breakPeak={breakPeak}
          transferUid={tacticalMode && transfer?.turn === turn - 1 && phase === 'IDLE' ? transfer.uid : undefined}
          playerAnim={playerAnim}
          foeAnim={foeAnim}
          arenaShake={arenaShake}
          activeVfx={activeVfx}
          overheat={overheat}
          focusBlast={focusBlast}
          dragonPulse={dragonPulse}
          dragonDance={dragonDance}
          showDragonDanceAura={showDragonDanceAura}
          floatingTexts={floatingTexts}
          playerHasRocks={playerHasRocks}
          foeHasRocks={foeHasRocks}
          overdriveActive={overdriveActive}
          overdriveCharge={overdriveCharge}
          shieldBreakBanner={shieldBreakBanner}
          vfxEvents={vfxEvents}
          orderLabel={orderLabel}
          comboPulse={comboPulse}
          resolvedIndex={resolvedIndex}
          resonance={resonance}
          hoveredPreview={hoveredPreview}
          hoveredMoveIdx={hoveredMoveIdx}
          stance={stance}
          weather={weather}
          fieldState={{ type: resonance.lastType, appliedAtTurn: resonance.appliedAtTurn ?? 0, sourceUid: resonance.sourceUid }}
          mirrorState={mirrorState}
          giantState={giantState}
          capturedBall={capturedBall}
          capturedPcIndex={capturedPcIndex}
          capturedMon={capturedBall ? pcBox[capturedPcIndex] ?? rpgParty.find(m => m.uid === foeActive.uid) : undefined}
          catchSummary={catchSummary}
          battleOutcome={battleOutcome}
          battleMoves={battleMoves}
          mirrorEligibleIds={mirrorEligibleIds}
          mirrorOn={mirrorOn}
          movePreviews={movePreviews}
          promptText={promptText}
          switchMode={switchMode}
          timelineSlots={timelineSlots}
          megaPreview={megaPreview}
          megaPreviewOpen={megaPreviewOpen && !megaPreview?.choices}
          bondComboReady={isBondComboReady({
            used: bondComboUsed,
            partner: findAlivePartner(playerTeam, journal.partner?.uid),
            active: playerActive,
            resonance,
            bondRank: partnerBond(journal)?.rank ?? 0,
            turn,
          })}
          bondComboArmed={bondComboArmed}
          bondPartnerName={findAlivePartner(playerTeam, journal.partner?.uid)?.name}
          campMeal={campBuff ? recipeById(campBuff.recipeId) : undefined}
          quickBall={(() => {
            if (!isRpgBattle || rpgEncounter?.kind !== 'wild' || rpgEncounter?.watch?.modifier === 'no-bag' || !foeActive) return null
            const order: ('pokeball' | 'greatball' | 'ultraball')[] = [lastUsedBall, 'pokeball', 'greatball', 'ultraball']
            const ball = order.find((b) => inventory[b] > 0)
            if (!ball) return null
            const activeMealBonus = campBuff ? (recipeById(campBuff.recipeId)?.catchBonus ?? 0) : 0
            const chance = Math.min(99, Math.round(calculateCatchChance(foeActive, ball) + activeMealBonus * 100 + trainerPerks.catchBonusPct))
            return { ball, count: inventory[ball], chance }
          })()}
          onQuickThrowBall={() => {
            const order: ('pokeball' | 'greatball' | 'ultraball')[] = [lastUsedBall, 'pokeball', 'greatball', 'ultraball']
            const ball = order.find((b) => inventory[b] > 0)
            if (ball) handleThrowPokeball(ball)
          }}
          onToggleBondCombo={() => {
            soundEngine.playClick()
            setBondComboArmed(v => !v)
          }}
          arenaTerrain={arenaTerrain}
          choosingTeam={choosingTeam}
          logOpen={logOpen}
          logs={logs}
          onOpenAvatarPicker={() => setAvatarPickerOpen(true)}
          onOpenLog={() => setLogOpen(true)}
          onOpenArena={() => setArenaOpen(true)}
          onReturnToMap={leaveBattle}
          onToggleSound={handleToggleSound}
          onToggleGameMode={() => setGameMode((m) => (m === 'tactical' ? 'classic' : 'tactical'))}
          onOpenPokedex={() => setPokedexOpen(true)}
          onOpenGuide={() => setGuideOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onToggleTimer={() => setTimerPaused((p) => !p)}
          onInspectPlayer={() => setInspectedMon({ mon: playerActive, isFoe: false })}
          onInspectFoe={() => setInspectedMon({ mon: foeActive, isFoe: true })}
          onChangeStance={next => { if (!busyRef.current) setStance(next) }}
          onSelectGiantPart={(part) => {
            if (!busyRef.current && phase === 'IDLE') setGiantState(prev => prev?.parts.includes(part) ? { ...prev, target: part } : prev)
          }}
          onPreviewStart={() => setMegaPreviewOpen(true)}
          onPreviewEnd={() => setMegaPreviewOpen(false)}
          onHoverMove={setHoveredMoveIdx}
          onUseMove={handleUseMove}
          onInspectMove={setInspectedMove}
          onToggleSwitch={() => setSwitchMode((prev) => !prev)}
          onOpenBattleBag={() => {
            if (rpgEncounter?.watch?.modifier === 'no-bag') {
              appendLog({ turn, side: 'system', kind: 'status', text: 'Fener Nöbeti · Çanta bu turda kapalı.' })
              return
            }
            setBagModalMode('battle-catch')
          }}
          onInspectCatch={() => {
            leaveBattle()
            setInspectedRpgUid(foeActive.uid)
          }}
          onCompareCatch={() => {
            setCompareCatch(true)
            setPokedexOpen(true)
          }}
          onReplay={() => setReplayOpen(true)}
          onEndAction={isRpgBattle ? leaveBattle : () => startNewBattle(playerTemplates, opponent, difficulty, [], null)}
          onTriggerOverdrive={handleTriggerAwaken}
          onDismissSide={dismissSide}
          onSwitchPokemon={handleSwitchPokemon}
        />
        </Suspense>
      )}

      {megaPreview?.choices && (megaChoiceOpen || megaPreviewOpen) && (
        <MegaFormChoice
          name={megaPreview.name}
          forms={megaPreview.choices}
          onChoose={megaChoiceOpen ? handleTriggerAwaken : undefined}
          onClose={() => setMegaChoiceOpen(false)}
        />
      )}
      {/* Global Shared Modals */}
      <GlobalModals
        screen={screen}
        themeMode={themeMode}
        difficulty={difficulty}
        gameMode={gameMode}
        opponent={opponent}
        inventory={inventory}
        playerTeam={playerTeam}
        rpgParty={rpgParty}
        pcBox={pcBox}
        playerTemplates={playerTemplates}
        pokedexDiscovery={pokedexDiscovery}
        research={research}
        badges={badges}
        avatarSpeciesId={avatarSpeciesId}
        isRpgBattle={isRpgBattle}
        rpgEncounter={rpgEncounter}
        foeActive={foeActive}
        playerActive={playerActive}
        battleMoves={battleMoves}
        movePreviews={movePreviews}
        logs={logs}
        replayOpen={replayOpen}
        inspectedMove={inspectedMove}
        inspectedMon={inspectedMon}
        inspectedSpeed={inspectedMon && playerActive && foeActive ? getEffectiveStat(inspectedMon.mon, 'spe',
          tacticalMode && !inspectedMon.isFoe ? stance : undefined, !inspectedMon.isFoe && relicIds.includes('chronoGear'),
          tacticalMode, fieldWeather(playerActive, foeActive, weather)) : undefined}
        settingsOpen={settingsOpen}
        soundEnabled={soundEnabled}
        volumes={volumes}
        vfxQuality={vfxQuality}
        snapshots={snapshots}
        arenaOpen={arenaOpen}
        summonOpen={summonOpen}
        dailySummon={dailySummon}
        gacha={gacha}
        gachaHistory={gachaHistory}
        gachaResult={gachaResult}
        poolSize={buildGachaPool().length}
        trainerLevel={trainerLevelInfo.level}
        shopDiscount={trainerPerks.shopDiscount}
        arenaEnabled={FREE_ARENA_ENABLED}
        abilityChangeCost={ABILITY_CHANGE_COST}
        itemChangeCost={HELD_ITEM_CHANGE_COST}
        avatarPickerOpen={avatarPickerOpen}
        pokedexOpen={pokedexOpen}
        compareCatch={compareCatch}
        inspectedRpgUid={inspectedRpgUid}
        inspectedRpgMon={inspectedRpgMon}
        catchPartner={catchPartner}
        gauntletDraftOpen={gauntletDraftOpen}
        gauntletRound={gauntletRound}
        gauntletRelics={gauntletRelics}
        bagModalMode={bagModalMode}
        traceHunt={{ stock: traces, seed: traceSeed, period: daylight.period, region: currentRegion, pokedex: pokedexDiscovery, onStart: startTrace }}
        evoCeremony={levelUpSummary ? null : evoCeremony}
        evoCost={evoCost}
        evoChoice={evoChoice}
        levelUpSummary={levelUpSummary}
        guideOpen={guideOpen}
        onCloseReplay={() => setReplayOpen(false)}
        onCloseInspectedMove={() => setInspectedMove(null)}
        onCloseInspectedMon={() => setInspectedMon(null)}
        onCloseSettings={() => setSettingsOpen(false)}
        onToggleThemeMode={toggleTheme}
        onChangeVolume={handleChangeVolume}
        onToggleSound={handleToggleSound}
        onCycleVfxQuality={handleCycleVfxQuality}
        onRestoreSnapshot={handleRestoreSnapshot}
        onExportSave={handleExportSave}
        onImportSave={handleImportSave}
        onExportSaveJson={handleExportSaveJson}
        onImportSaveJson={handleImportSaveJson}
        accountEmail={cloudUser?.email ?? null}
        accountUsername={userProfile?.username ?? null}
        activeSlot={activeSlot}
        cloudSyncStatus={cloudSyncStatus}
        onForceCloudSync={() => { if (!economyBusyRef.current && flushSave.current?.()) void pushCloudNow() }}
        onOpenTitleScreen={() => { void handleOpenTitleScreen() }}
        onSignOut={() => { void handleSignOut() }}
        onOpenAbout={() => setAboutOpen(true)}
        onArenaClose={() => setArenaOpen(false)}
        onArenaResetMatch={() => {
          setArenaOpen(false)
          startNewBattle()
        }}
        onChangeGameMode={setGameMode}
        onStartGauntlet={handleStartGauntlet}
        onSpendGacha={(cost) =>
          setInventory((inv) =>
            cost.kind === 'orb'
              ? { ...inv, summonOrb: Math.max(0, inv.summonOrb - cost.amount) }
              : cost.kind === 'crystal'
                ? { ...inv, evoCrystal: Math.max(0, inv.evoCrystal - cost.amount) }
                : { ...inv, gold: Math.max(0, inv.gold - cost.amount) },
          )
        }
        onStartCustomBattle={(team, opp, diff) => startNewBattle(team, opp, diff, [], null)}
        onGachaPull={handleGachaPull}
        onCraftSummonOrb={handleCraftSummonOrb}
        onGachaPin={handleGachaPin}
        onCloseSummon={closeSummon}
        onSelectAvatar={setAvatarSpeciesId}
        onCloseAvatarPicker={() => setAvatarPickerOpen(false)}
        onClosePokedex={closePokedex}
        onApplyTeams={(nextPlayer, nextFoe) => {
          if (!FREE_ARENA_ENABLED) return
          setInspectedRpgUid(null)
          const customOpponent: OpponentPreset = {
            id: 'custom',
            name: 'Özel Rakip',
            title: 'Tam Pokédex Arenası',
            quote: 'Rakip: "Özel Pokédex takımlarımızla savaşalım!"',
            avatarType: 'cynthia',
            defaultDifficulty: difficulty,
            team: nextFoe,
          }
          startNewBattle(nextPlayer, customOpponent, difficulty, [], null)
        }}
        onSelectGauntletRelic={handleSelectGauntletRelic}
        onCloseGauntletDraft={() => setGauntletDraftOpen(false)}
        onCloseBag={() => setBagModalMode(null)}
        onUseHealingItem={handleUseHealingItem}
        onUseXpCandy={handleUseXpCandy}
        onThrowBall={handleThrowPokeball}
        onBuyItem={handleBuyItem}
        onSellItem={handleSellItem}
        onOpenInspector={setInspectedRpgUid}
        onCloseInspector={() => setInspectedRpgUid(null)}
        onCompare={() => setPokedexOpen(true)}
        onUpgradeSkill={handleUpgradeSkill}
        onSwapMoveFromPool={handleSwapMoveFromPool}
        onChangeAbility={handleChangeAbility}
        onChangeItem={handleChangeItem}
        onTriggerEvolution={handleTriggerManualEvolution}
        onCloseEvoCeremony={() => setEvoCeremony(null)}
        onConfirmEvolutionCost={handleConfirmEvolutionCost}
        onCloseEvoCost={() => setEvoCost(null)}
        onConfirmEvolution={handleConfirmEvolution}
        onCloseEvoChoice={dismissChoice}
        onCloseLevelUpSummary={() => setLevelUpSummary(null)}
        onCloseGuide={() => setGuideOpen(false)}
      />
      {hatchedResult && (
        <Suspense fallback={null}>
          <EggHatchModal result={hatchedResult} onClose={() => setHatchedResult(null)} />
        </Suspense>
      )}
      {activeBondCameo && <BondCameoOverlay plan={activeBondCameo} />}
      {towerOpen && (
        <Suspense fallback={null}>
        <ApexTowerModal
          tower={tower}
          pendingRelicPick={towerPendingRelic}
          canFight={rpgParty.some(m => !m.fainted && m.currentHp > 0)}
          onStartFloor={handleStartTowerFloor}
          onPickRelic={handlePickTowerRelic}
          onBuyShopItem={handleBuyTowerItem}
          onResetRun={() => {
            setTower(prev => ({ ...prev, currentFloor: 0, relics: [] }))
            setTowerPendingRelic(false)
          }}
          onClose={() => setTowerOpen(false)}
        />
        </Suspense>
      )}
      {trainerCardOpen && (
        <Suspense fallback={null}>
        <TrainerCardModal
          trainerName={trainerName}
          avatarSpeciesId={avatarSpeciesId}
          regionId={currentRegion.id}
          party={rpgParty}
          pcBox={pcBox}
          badges={badges}
          playtimeMs={playtimeMs.current}
          towerBestFloor={tower.bestFloor}
          fishingBestChain={fishingBestChain}
          masteredSpecies={masteredSpeciesCount(research)}
          eggsHatched={eggsHatched}
          career={trainerCareerInput}
          profile={trainerProfile}
          partner={partnerBond(journal)}
          takenTrainerNames={otherSlotTrainerNames}
          onCheckTrainerName={handleCheckTrainerName}
          onUpdateTrainerName={(nextName) => {
            const cleaned = normalizeTrainerName(nextName)
            const sameOwn = trainerNameKey(cleaned) === trainerNameKey(trainerName)
            if (isValidTrainerName(cleaned) && (sameOwn || !isTrainerNameTaken(cleaned, otherSlotTrainerNames))) {
              setTrainerName(cleaned)
              if (!sameOwn) telemetry.track({ type: 'team_action', regionId: currentRegion.id, payload: { action: 'rename_trainer', trainerName: cleaned } })
            }
          }}
          onUpdateProfile={(patch) => setTrainerProfile(prev => ({ ...prev, ...patch }))}
          onOpenAvatarPicker={() => {
            setTrainerCardOpen(false)
            setAvatarPickerOpen(true)
          }}
          onStartGhostDuel={handleStartGhostDuel}
          onClose={() => setTrainerCardOpen(false)}
        />
        </Suspense>
      )}
      <AboutDisclaimerModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
      {cloudConflict && (
        <CloudConflictModal
          open
          localSummary={extractSaveSummary(cloudConflict.payload)}
          remoteSlot={cloudConflict.remote}
          busy={resolvingCloud}
          localBlock={blockedChoice ? t(reviewReasonKey(blockedChoice)) : undefined}
          error={resolutionError}
          onKeepLocal={() => { void resolveCloudConflict(true) }}
          onUseCloud={() => { void resolveCloudConflict(false) }}
          onClose={() => onResetSession({ initialScreen: 'title', cloudUser, userProfile, cloudSlots })}
        />
      )}
    </div>
    </EventContext.Provider>
  )
}

export function App() {
  const [session, setSession] = useState<AppSession>({ key: 0 })
  const resetSession = useCallback((next: Omit<AppSession, 'key'>) => {
    setSession((prev) => ({ key: prev.key + 1, ...next }))
  }, [])

  return (
    <AppInner
      key={session.key}
      initialScreen={session.initialScreen}
      initialCloudUser={session.cloudUser}
      initialUserProfile={session.userProfile}
      initialCloudSlots={session.cloudSlots}
      onResetSession={resetSession}
    />
  )
}

export default App
