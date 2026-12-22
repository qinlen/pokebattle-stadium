import { menuIsOpen, useMenuLayer } from './hooks/useMenuLayer'
import { useDailySummon } from './hooks/useDailySummon'
import { SummonReveal } from './components/SummonReveal'
import { SeasonSummary } from './components/SeasonSummary'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { GlobalModals } from './components/GlobalModals'
import { levelUpEntry, type LevelUpEntry } from './components/LevelUpSummary'
import { FAINT_MS, RECALL_MS } from './components/BattlePresence'
import { releaseAllParticlePools } from './components/move-effects-core'
import { useBattle } from './hooks/useBattle'
import { battlePace } from './utils/battlePace'
import { useDaylight } from './components/Daylight'
import { gameTimeAt } from './utils/dayNight'
import { battleReceipt, wildDrop, dropTrial, type Spent } from './utils/battleReceipt'
import { releaseReward, releaseRewardLabel } from './utils/releaseReward'
import { hash32, HIGHLIGHT_LABEL } from './utils/individuality'
import { addGift, farewellGift, restoreTraces, spendTrace, SUPPORT_SALES, traceIvs } from './utils/traceHunt'
import { traceTargets } from './utils/traceTargets'
import { healedHp, sellPrice, shopEntry } from './data/shop'
import { MapScreen } from './components/MapScreen'
import { mapInteractions } from './components/overworld/interactions'
import { BattleScreen } from './components/BattleScreen'
import { MegaFormChoice } from './components/MegaFormChoice'
import { StarterLabModal } from './components/StarterLabModal'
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
import { SHRINE_CALL_CHANCE, activity, encountersFor, rollWildIndividual, rollWildPokemonForRegion } from './data/encounters'
import { ivQuality, rollWildIvs } from './utils/pokemonStats'
import { CRYSTAL_EARLY_LEVELS, benchShareFor, defeatPenalty, healAtCamp, individualRepairCost, levelAfterBattle, restoreShield, shieldRepairCost, trainerRewards, wildGold } from './utils/progression'
import { moveUnavailable, changeStages, rankedMove, STAGE_LIMIT, statusNames } from './utils/moveRules'
import {
  DEFAULT_PLAYER_TEAM,
  ITEMS,
  OPPONENT_PRESETS,
  instantiateTeam,
} from './data/pokemonData'
import { regionGate, sanitizePlayerPos, WORLD_REGIONS } from './data/worldMaps'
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
  switchPreview, fieldWeather, getEffectiveStat, guardRecipient, guardTransfer,
  previewMoveOutcome,
  awakenMonster, type MegaChoice,
} from './utils/battleEngine'
import { soundEngine } from './utils/soundEngine'
import type { AudioBus, AudioVolumes } from './utils/soundEngine'
import { CAPTURE_MS, makeVfxEvent, type VfxEvent, type VfxKind, type VfxSide } from './types/vfx'
import { prefetchSprite, spriteChain, spriteKey } from './utils/spriteLoader'
import { setVfxQuality, getVfxQuality, type VfxQuality } from './utils/vfxQuality'
import { EXPLORED_STORAGE_KEY, loadExploration, saveExploration, type ExplorationMap } from './utils/exploration'
import { missionOf, recordPartner, restorePartner, siteAccess, siteSolved } from './utils/partner'
import { accept, advance, claim, decline, emptyJournal, finish, offerFor, questById, spendCharge, trackable, victory, walk,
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
  importSavePackage,
  loadSnapshots,
  pushSnapshot,

  type SaveSnapshot,
} from './utils/saveHistory'
import { GACHA_STORAGE_KEY, claimDaily, gachaCost, loadGachaState, rollGacha, saveGachaState, type GachaState } from './utils/gacha'
import { buildGachaPool, createSummon, speciesTier, type SummonPull, type SummonResult } from './utils/gachaPool'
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

const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms))
const THEME_SWITCH_MS = 180
const SCREEN_FX_MS = 320

type AppScreen = 'starter' | 'map' | 'rpg-battle' | 'free-arena'
type SaveUpdate = Pick<PersistedRpg, 'journal' | 'inventory'> | Required<Pick<PersistedRpg, 'gacha' | 'party' | 'pcBox' | 'pokedex'>>
  | Required<Pick<PersistedRpg, 'traces' | 'trail'>>
  | (Required<Pick<PersistedRpg, 'traces' | 'inventory'>> & { pcBox?: PokemonInstance[] })

// Serbest arena kapatıldı: savaşlar yalnız macera haritasından başlar.
const FREE_ARENA_ENABLED = false
const ABILITY_CHANGE_COST = 1
const HELD_ITEM_CHANGE_COST = 250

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

export function App() {
  const [{ saved, blocked }] = useState(loadSavedRpg)
  const replacingSave = useRef(false)
  // QA kancaları yalnız geliştirme derlemesinde ve ?qa=1 ile çalışır; üretimde tamamen etkisizdir.
  const qa = useMemo(() => (import.meta.env.DEV ? new URLSearchParams(window.location.search) : new URLSearchParams()), [])
  const qaActive = qa.has('qa')
  const qaNumber = useCallback((key: string) => (qaActive ? Number(qa.get(key) ?? 0) : 0), [qa, qaActive])
  const [saveBlocked, setSaveBlocked] = useState(blocked)
  const [saveError, setSaveError] = useState(false)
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
  const persistExploration = useCallback((map: ExplorationMap) => {
    if (saveBlocked) return false
    exploration.current = map
    setExplored(map)
    return true
  }, [saveBlocked])

  // Top-level screen state: starts in Starter Lab unless saved RPG exists
  const [screen, setScreen] = useState<AppScreen>(() => (saved ? 'map' : 'starter'))
  const playing = screen !== 'starter'
  const { daylight, readCycleMs } = useDaylight(playing, saved?.cycleMs)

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
  const [summonOpen, setSummonOpen] = useState(false)
  const dailySummon = useDailySummon(playing && !qaActive && !saveBlocked ? saveId : undefined, gacha)
  const closeSummon = () => { if (!dailySummon.pending) setSummonOpen(false) }
  const [gachaResult, setGachaResult] = useState<SummonResult | null>(null)
  const [badges, setBadges] = useState<string[]>(saved?.badges || [])
  const [defeatedNpcIds, setDefeatedNpcIds] = useState<string[]>(saved?.defeatedNpcIds || [])
  const [inventory, setInventory] = useState<InventoryState>(saved?.inventory || INITIAL_INVENTORY)
  const [pokedexDiscovery, setPokedexDiscovery] = useState<Record<string, PokedexDiscoveryStatus>>(
    saved?.pokedex || {},
  )
  const [mapBanner, setMapBanner] = useState('')
  useEffect(() => {
    if (screen !== 'map' || !mapBanner) return
    const timer = window.setTimeout(() => setMapBanner(''), 4600)
    return () => window.clearTimeout(timer)
  }, [mapBanner, screen])
  const [rpgEncounter, setRpgEncounter] = useState<RpgEncounterContext | null>(null)
  const [shrineArrival, setShrineArrival] = useState<PokemonInstance | null>(null)
  const finishArrival = useCallback(() => setShrineArrival(null), [])
  const encounterLocked = useRef(false)
  const startingParty = useRef(rpgParty)
  const startingStock = useRef(inventory)
  const spent = useRef<Spent>({})
  const settled = useRef(false)
  const defeatMessage = useRef('')
  const [rematchHints, setRematchHints] = useState<Record<string, string>>({})
  const [lastCamp, setLastCamp] = useState(saved?.lastCamp)
  const [tipsHidden, setTipsHidden] = useState(saved?.tipsHidden === true)
  const [wildProgress, setWildProgress] = useState<'start' | 'seen' | 'caught'>(() =>
    saved?.wildProgress ?? (saved && (saved.party.length > 1 || saved.pcBox.length || saved.defeatedNpcIds.length) ? 'caught'
      : saved && Object.keys(saved.pokedex).length > 1 ? 'seen' : 'start'))
  const [seasons, setSeasons] = useState<RegionSeasons>(saved?.seasons ?? {})
  const [seasonRegion, setSeasonRegion] = useState<string | null>(null)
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

  const changeRegion = useCallback((nextId: string) => {
    if (nextId === currentRegionId) return
    setEventSteps(0)
    setTrail(null)
  }, [currentRegionId, setEventSteps])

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

  // Persist RPG Save automatically
  useEffect(() => {
    if (!playing || !rpgParty.length || saveBlocked) return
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
    }
    const save = (update?: SaveUpdate) => {
      if (replacingSave.current || (encounterLocked.current && busyRef.current && !settled.current)) return false
      try {
        const previous = localStorage.getItem(SAVE_KEY)
        const daily = update && 'gacha' in update ? update.gacha : null
        // Eski sekme, diğer sekmenin aldığı günlük ödülü otomatik kayıtla silmesin.
        const disk = previous ? JSON.parse(previous) as PersistedRpg : null
        const diskClaim = disk?.gacha?.lastDailyDate
        if ((disk?.saveId && disk.saveId !== saveId) ||
          (diskClaim && Date.parse(diskClaim) > Date.parse(gacha.lastDailyDate ?? '1970-01-01'))) {
          setSaveError(true)
          return false
        }
        const map = explored
        localStorage.setItem(SAVE_KEY, JSON.stringify({ ...payload, ...update, exploration: map ?? undefined, playtimeMs: playtimeMs.current, cycleMs: readCycleMs() }))
        if (previous) setSnapshots(pushSnapshot(previous))
        // Eski okuyucular için kopyalar ancak ana kayıt başarılı olduğunda güncellenir.
        saveGachaState(daily ?? gacha)
        if (map) saveExploration(map)
        setSaveError(false)
        return true
      } catch {
        setSaveError(true)
        return false
      }
    }
    // Her adımda yazmak yerine kısa bir gecikmeyle birleştirilir.
    const timer = window.setTimeout(save, 400)
    flushSave.current = update => {
      window.clearTimeout(timer)
      return save(update)
    }
    if (lastParty.current !== rpgParty) {
      lastParty.current = rpgParty
      flushSave.current()
    }
    const saveOnHide = () => {
      if (document.hidden) {
        window.clearTimeout(timer)
        save()
      }
    }
    document.addEventListener('visibilitychange', saveOnHide)
    return () => {
      window.clearTimeout(timer)
      flushSave.current = null
      document.removeEventListener('visibilitychange', saveOnHide)
    }
  }, [
    playing,
    explored,
    saveId,
    saveBlocked,
    readCycleMs,
    badges,
    currentRegionId,
    defeatedNpcIds,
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
  ])

  // Oynanan süre yalnız görünür sekmede birikir; kayda yazılır ve F5 sonrası korunur.
  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => {
      if (!document.hidden) playtimeMs.current += 1000
    }, 1000)
    return () => window.clearInterval(timer)
  }, [playing])

  const handleRestoreSnapshot = useCallback((id: string) => {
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
  }, [qaActive])

  const handleExportSave = useCallback(() => {
    try {
      if (flushSave.current && !flushSave.current()) return null
      const raw = localStorage.getItem(SAVE_KEY)
      return raw ? exportSaveCode(raw) : null
    } catch {
      return null
    }
  }, [])

  const handleImportSave = useCallback((code: string) => {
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
  }, [qaActive])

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
    bagModalMode || inspectedMove || inspectedMon || inspectedRpgUid || evoCost || evoChoice || evoCeremony || levelUpSummary || seasonRegion)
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
      if (!settled.current) setRpgParty(team.map(m => persistentForm(m, rpgParty)))
    } : undefined,
    onShieldBreak: (side) => {
      if (isRpgBattle && side === 'foe') recordEvent('shields')
      emitVfx('shieldBreak', side)
    },
    onFaint: (side) => emitVfx('faint', side),
    onPlayerHit: (move, damage, canDamageShield) => {
      playerElements.current.push(move.type)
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
      return 0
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
      }),
    )
  }, [battleMoves, foeActive, foeHasRocks, giantOn, giantState, overdriveActive, playerActive, relicIds, resonance.lastType, stance, tacticalMode, weather])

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

  // RPG: Start New Adventure from Starter Lab
  const handleSelectStarter = (speciesId: string, name: string, avatar: string) => {
    const starter = createPokemonAtLevel(speciesId, 5, {
      revealed: true,
      caughtBall: 'pokeball',
      caughtBiome: "Professor's Lab",
      isPlayerOwned: true,
    })
    replacingSave.current = false
    setSaveId(starter.uid)
    setTrainerName(name)
    setAvatarSpeciesId(avatar)
    setCurrentRegionId(WORLD_REGIONS[0].id)
    setPlayerPos(WORLD_REGIONS[0].spawn)
    setRpgParty([starter])
    setPcBox([])
    setBadges([])
    setDefeatedNpcIds([])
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
  }

  const handleGachaPull: SummonPull = async (payment, trial, count, daily = false) => {
    if (dailySummon.pending) return
    let initial = gacha
    if (daily) {
      if (trial || payment !== 'gold' || count !== 1 || !dailySummon.available || !flushSave.current?.()) return
      const verified = await dailySummon.claim()
      if (!verified) return
      const claimed = claimDaily(gacha, payment, trial, count, verified)
      if (!claimed) return
      initial = claimed
    }
    const cost = daily || trial ? null : gachaCost(inventory, payment, count)
    if (!daily && !trial && !cost) return
    const pool = buildGachaPool()
    const [min, max] = currentRegion.levelRange
    let state = initial
    const results = Array.from({ length: count }, (_, index) => {
      const roll = rollGacha(pool, state, Math.random, payment, trial)
      state = roll.state
      const level = min + Math.floor(Math.random() * (max - min + 1))
      const mon = createSummon(roll.pick.speciesId, level, currentRegion.name, payment)
      return { mon, guaranteed: roll.guaranteed, placedInParty: !trial && rpgParty.length + index < 4 }
    })
    if (trial) {
      setGacha(state)
      return results
    }
    const additions = results.filter(r => r.placedInParty).map(r => r.mon)
    const boxed = results.filter(r => !r.placedInParty).map(r => r.mon)
    const party = additions.length ? [...rpgParty, ...additions] : rpgParty
    const box = boxed.length ? [...pcBox, ...boxed] : pcBox
    const pokedex = { ...pokedexDiscovery }
    for (const { mon } of results) pokedex[mon.speciesId] = 'caught'
    // Günlük hak ve ödülü, gösterim başlamadan aynı kayda yaz.
    if (daily && !flushSave.current?.({ gacha: state, party, pcBox: box, pokedex })) return
    setGacha(state)
    if (cost) setInventory(prev => cost.kind === 'crystal'
      ? { ...prev, evoCrystal: prev.evoCrystal - cost.amount }
      : { ...prev, gold: prev.gold - cost.amount })
    setRpgParty(party)
    setPcBox(box)
    setPokedexDiscovery(pokedex)
    setGachaResult(results[results.length - 1])
    return results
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
      failedCatch.current = false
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
      foeInstances.forEach((f, idx) => {
        if (idx === 0) markPokedex(f.speciesId, 'seen')
      })

      busyRef.current = false
      setRpgEncounter(context)
      participants.current = new Set([usableParty[leadIdx].uid])
      setLevelUpSummary(null)
      setCapturedBall(null)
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
      setResonance({ lastType: null, comboCount: 0 })
      setWeather(currentRegion.biomeWeather)
      setHoveredMoveIdx(null)
      setSecondsLeft(18)
      setPromptText(foeInstances[0].shiny ? `✦ Shiny ${foeInstances[0].name} belirdi!` : `${usableParty[leadIdx].name} ne yapacak?`)
      setLogs(createInitialLogs(usableParty[leadIdx], foeInstances[0], oppMeta))
      setScreen('rpg-battle')
      setPlayerAnim('enter')
      setFoeAnim('enter')
      if (context.fromShrine) setShrineArrival(foeInstances[0])
      else soundEngine.playSendOut()
    },
    [currentRegion.biomeWeather, gameMode, inventory, markPokedex, rpgParty, setFoeAnim, setLogs, setPlayerAnim, setSecondsLeft, qaNumber, qaActive],
  )

  useEffect(() => {
    if (!isRpgBattle) return
    const timer = window.setTimeout(() => {
      setPlayerAnim(anim => anim === 'enter' ? 'idle' : anim)
      setFoeAnim(anim => anim === 'enter' ? 'idle' : anim)
    }, 480)
    return () => window.clearTimeout(timer)
  }, [isRpgBattle, setFoeAnim, setPlayerAnim])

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
    const avoid: GridPoint[] = [...mapInteractions(currentRegion, stories), ...activeMarks(worldMarks, now, currentRegion.id)]
    if (site && journal.entries[site.id]) avoid.push(site)
    const route = planTrail(currentRegion, playerPos, { sourceId: 'trace', speciesId, period, now, length: 4, avoid })
    if (!route) return 'Burada yol yok. Açık bir alana yürüyüp tekrar dene.'
    const individual = rollWildIndividual(currentRegion, Math.max(...ready.map(m => m.level)), target.mon.baseStats)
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
      let target: PokemonInstance
      const source = forced ?? remembered
      if (source) {
        const savedIndividual = evt?.individual ?? forced?.individual ?? remembered
        const base = findPokedexTemplate(source.speciesId)?.baseStats
        const individual = savedIndividual ?? rollWildIndividual(currentRegion, teamLevel, base, false, qaActive && qa.has('shiny'))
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
        target = rollWildPokemonForRegion(currentRegion, isShrine, teamLevel, period, qaActive && qa.has('shiny'))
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
      )
      return true
    },
    [currentRegion, readCycleMs, rpgParty, startRpgEncounter, wildMemory, traces, qaActive, qa],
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
      const payout = claim(current, q, inventory)
      return !!payout && commitJournal(payout.journal, payout.inventory)
    }
    if (command.type === 'decline') {
      const next = decline(current, q)
      return next !== current && commitJournal(next)
    }
    if (currentRegion.id !== q.region) return false
    if (command.type === 'accept' && !('paths' in q) && !('route' in q)) {
      const balls = inventory.pokeball + inventory.greatball + inventory.ultraball + inventory.masterball
      if (offerFor(current, q.owner, daylight.period, rpgParty.length, balls) !== q) return false
    }
    const next = command.type === 'accept'
      ? accept(current, q, command.path, badges.includes(currentRegion.badgeId))
      : finish(current, q)
    return next !== current && commitJournal(next)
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
      startRpgEncounter(
        {
          kind: npc.role === 'boss' ? 'boss' : 'npc',
          regionId: currentRegion.id,
          regionName: currentRegion.name,
          npcId: npc.id,
          npcName: npc.name,
          rematch,
          ...trainerRewards(npc, rematch),
        },
        foeMons,
        npcPreset,
        npc.role === 'boss' ? 'Master' : 'Pro',
      )
    },
    [currentRegion.id, currentRegion.name, currentRegion.badgeId, badges, seasons, defeatedNpcIds, rpgParty, startRpgEncounter],
  )

  const handleHealParty = useCallback((regionId: string, x: number, y: number) => {
    soundEngine.playSendOut()
    setLastCamp({ regionId, x, y })
    setRpgParty(prev => prev.map(healAtCamp))
    setMapBanner('Takımın iyileşti. PP ve tek kullanımlık eşyalar yenilendi.')
  }, [])

  const repairCost = shieldRepairCost(rpgParty)
  const repairedParty = useRef<PokemonInstance[] | null>(null)
  const handleRepair = (uid?: string) => {
    if (screen !== 'map' || currentRegion.tiles[playerPos.y]?.[playerPos.x] !== 'heal' ||
      encounterLocked.current || repairedParty.current === rpgParty) return
    const selected = rpgParty.find(m => m.uid === uid)
    if (uid && !selected) return
    const cost = selected ? individualRepairCost(selected) : repairCost
    if (!cost || inventory.gold < cost) return
    repairedParty.current = rpgParty
    setInventory(inv => ({ ...inv, gold: inv.gold - cost }))
    setRpgParty(prev => prev.map(m => !uid || m.uid === uid ? restoreShield(m) : m))
    setMapBanner((selected ? selected.name + ' · Kalkan yenilendi' : 'Kalkanlar yenilendi') + ' · −' + cost + ' altın')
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
          ? planTrail(currentRegion, { x: nx, y: ny }, { now, period: time.period }) : null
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
          changeRegion(nextReg.id)
          setCurrentRegionId(nextReg.id)
          setPlayerPos(nextReg.spawn)
          setMapBanner(`${nextReg.name} · Vahşi Lv.${nextReg.levelRange[0]}–${nextReg.levelRange[1]}`)
          soundEngine.playSendOut()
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
          const planned = planTrail(currentRegion, { x: nx, y: ny }, { now, period })
          if (planned) {
            const teamLevel = Math.max(1, ...rpgParty.filter(m => !m.fainted).map(m => m.level))
            const target = rollWildPokemonForRegion(currentRegion, false, teamLevel, period)
            setTrail({ ...planned, speciesId: target.speciesId, individual: {
              level: target.level, shiny: !!target.shiny, ivs: target.ivs!,
            } })
            setMapBanner('Taze iz bulundu · sarı noktaları sırayla izle')
          }
        }
      }
    },
    [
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
      triggerWildEncounter,
      trail,
      readCycleMs,
      rpgParty,
      worldMarks,
    ],
  )

  const awardBattle = useCallback((
    team: PokemonInstance[], foes: PokemonInstance[], encounter: RpgEncounterContext, caught = false,
  ) => {
    const updated = victory(book.current, encounter.regionId, {
      wild: encounter.kind === 'wild', caught, boss: encounter.kind === 'boss', shrine: !!encounter.fromShrine,
      species: foes[0].speciesId, team: participants.current.size >= 2,
      clean: team.every(m => !m.fainted && m.currentHp > 0), noItems: !Object.values(spent.current).some(Boolean),
    })
    const benchShare = benchShareFor(badges.length)
    const results = team.map(mon => {
      const base = persistentForm(mon, rpgParty)
      return levelAfterBattle(base, foes, encounter, participants.current.has(mon.uid), caught, benchShare)
    })
    const party = results.map(r => r.pokemon)
    setJournal(recordPartner(updated, party, encounter.regionId, participants.current))
    setPendingEvolutions(results.filter(r => r.needsChoice).map(r => r.pokemon.uid))
    const changes: string[] = []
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
    const gold = caught ? 0 : encounter.rewardGold
    if (npcId && !encounter.rematch) setDefeatedNpcIds(ids => [...ids, npcId])
    if (rewardBadge) setBadges(ids => [...ids, rewardBadge.id])
    const drop = wildDrop(encounter.kind, dropTrial)
    if (gold || rewardBadge || rewardMasterball || drop) {
      setInventory(inv => ({ ...inv, ...(drop && { [drop]: inv[drop] + 1 }), gold: inv.gold + gold,
        skillShard: inv.skillShard + rewardShards, evoCrystal: inv.evoCrystal + rewardCrystals,
        masterball: inv.masterball + rewardMasterball }))
    }
    setPlayerTeam(party)
    if (!caught) setRpgParty(party)
    const rewards = results.flatMap(({ pokemon, gained }) => gained ? [`${pokemon.name} +${gained} XP`] : [])
    if (gold) rewards.unshift(`+${gold} Altın`)
    if (rewardBadge) changes.push(rewardBadge.name, '+' + rewardShards + ' Beceri Parçası', '+' + rewardCrystals + ' Evrim Kristali')
    if (rewardMasterball) changes.push('+' + rewardMasterball + ' Master Ball')
    const region = rewardBadge && WORLD_REGIONS.find(r => r.id === encounter.regionId)
    if (region) changes.push(regionGate(region, [...badges, region.badgeId]).goal)
    const costs = battleReceipt(startingStock.current, spent.current, startingParty.current, team, drop)
    const summary = [[...rewards, ...changes].join(' · '), costs].filter(Boolean).join('\n')
    setMapBanner(summary)
    return { party, summary }
  }, [badges, emitVfx, markPokedex, rpgParty, setJournal])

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
      const target = foeTeam[foeActiveIndex]
      if (!target || target.fainted || target.currentHp <= 0 ||
        [...rpgParty, ...pcBox].some(mon => mon.uid === target.uid)) return
      // Aynı özel birey ikinci kez yakalanamaz.
      if (specialEncounter?.completed && specialEncounter.uid === target.uid) return

      busyRef.current = true
      setBagModalMode(null)
      setPhase('ANIMATING')
      spent.current[ball] = (spent.current[ball] ?? 0) + 1
      setInventory((inv) => ({ ...inv, [ball]: Math.max(0, inv[ball] - 1) }))

      const chance = calculateCatchChance(target, ball)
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
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
      if (!reduced) {
        emitVfx('catch', 'foe', { uid: target.uid, capture: { ball, caught } })
        soundEngine.playBallThrow()
        await sleep(CAPTURE_MS.verdict)
      }
      if (caught) soundEngine.playCatch()
      else soundEngine.playSendOut()
      await sleep(reduced ? 320 : CAPTURE_MS.end - CAPTURE_MS.verdict)
      if (!reduced) setVfxEvents(events => events.filter(event => event.kind !== 'catch'))
      if (caught) {
        settled.current = true
        setCapturedBall(ball)
        setWildProgress('caught')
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
        const { party, summary } = awardBattle(playerTeam, [capturedMon], rpgEncounter, true)
        if (party.length < 4) setRpgParty([...party, capturedMon])
        else {
          setRpgParty(party)
          setPcBox(box => [...box, capturedMon])
        }
        const quality = ivQuality(capturedMon.ivs)
        const message = [`${capturedMon.shiny ? '✦ Shiny ' : ''}${capturedMon.name} yakalandı! IV %${quality.percent} · ${quality.label}`,
          capturedMon.shiny && `${quality.perfect} stat 31/31`,
          party.length < 4 ? 'Takıma eklendi' : `PC ${pcBox.length + 1} konumuna gönderildi`, summary].filter(Boolean).join(' · ')
        setMapBanner(message)
        setCatchSummary(summary)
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
    if (screen === 'rpg-battle' && (busyRef.current || phase !== 'IDLE')) return
    const targetList = screen === 'rpg-battle' ? playerTeam : rpgParty
    const mon = targetList[partyIdx]
    if (!mon) return

    const nextHp = healedHp(mon, itemKey)
    if (nextHp <= mon.currentHp) return
    const fainted = false

    soundEngine.playSendOut()
    setInventory((inv) => ({ ...inv, [itemKey]: inv[itemKey] - 1 }))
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

  const handleBuyItem = (itemKey: keyof Omit<InventoryState, 'gold'>, cost: number) => {
    if (screen !== 'map' || shopEntry(itemKey)?.cost !== cost || inventory.gold < cost) return
    soundEngine.playClick()
    setJournal(advance(book.current, currentRegion.id, { buy: true }))
    setInventory((inv) => inv.gold < cost ? inv : ({
      ...inv,
      gold: inv.gold - cost,
      [itemKey]: inv[itemKey] + 1,
    }))
  }

  const handleSellItem = (itemKey: keyof Omit<InventoryState, 'gold'>, price: number, count = 1) => {
    const expected = sellPrice(itemKey)
    if (screen !== 'map' || expected === null || expected !== price || !Number.isInteger(count) || count < 1) return
    if (inventory[itemKey] < count) return
    const amount = price * count
    const stock = { ...inventory, gold: inventory.gold + amount, [itemKey]: inventory[itemKey] - count }
    const next = { ...traces, sales: traces.sales + amount }
    if (!qaActive && !flushSave.current?.({ traces: next, inventory: stock })) return
    soundEngine.playClick()
    setInventory(stock)
    setTraces(next)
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
  }

  const handleSwapMoveFromPool = (monUid: string, slotIdx: number, newMoveId: string) => {
    soundEngine.playClick()
    const updateMon = (m: PokemonInstance) => m.uid === monUid ? swapLearnedMove(m, slotIdx, newMoveId) : m
    setRpgParty((p) => p.map(updateMon))
    setPcBox((b) => b.map(updateMon))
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
  }, [inventory.evoCrystal, markPokedex, setJournal])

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

      for (const mon of [...freshPlayer, ...freshFoe]) {
        for (const side of ['front', 'back'] as const) {
          prefetchSprite(
            spriteKey(mon.speciesId, side, Boolean(mon.shiny), mon.dexNumber),
            spriteChain(mon.speciesId, side, mon.dexNumber, Boolean(mon.shiny)),
          )
        }
      }

      busyRef.current = false
      setRpgEncounter(null)
      setCapturedBall(null)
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
    megaPreview,
    overdriveActive,
    overdriveCharge,
    phase,
    playerActiveIndex,
    playerTeam,
    setArenaShake,
    setPlayerAnim,
    spawnFloatingText,
    turn,
  ])

  async function handleFoeReplacement(
    fTeam: PokemonInstance[],
    currentTurn: number,
  ): Promise<{ fTeam: PokemonInstance[]; nextFoeIdx: number; allDefeated: boolean }> {
    const nextIdx = fTeam.findIndex((m) => !m.fainted)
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
    await sleep(500)
    setFoeAnim('idle')
    if (rocks.current.foe && nextFoe.item.id !== 'boots') {
      const loss = Math.min(nextFoe.currentHp, Math.max(1, Math.floor(nextFoe.maxHp / 8)))
      const fainted = nextFoe.currentHp === loss
      updatedFoeTeam = updatedFoeTeam.map((m, i) => i === nextIdx ? { ...m, currentHp: m.currentHp - loss, fainted } : m)
      setFoeTeam(updatedFoeTeam)
      spawnFloatingText('foe', `-${loss} HP`, 'damage', 'Stealth Rock')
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
      spawnFloatingText(side, `-${loss} HP`, 'damage', 'Leech Seed')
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
          spawnFloatingText('player', `-${chip} HP`, 'damage', statusNames[target.status])
        } else {
          fMon = updated
          fTeam = fTeam.map((m, i) => (i === fIdx ? fMon : m))
          setFoeTeam(fTeam)
          spawnFloatingText('foe', `-${chip} HP`, 'damage', statusNames[target.status])
        }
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

  function finishVictory(currentTurn: number, finalTeam: PokemonInstance[], finalFoeTeam: PokemonInstance[]) {
    if (isRpgBattle && settled.current) return
    if (isRpgBattle) settled.current = true
    setPhase('VICTORY')
    setRating((r) => r + 24)
    soundEngine.playVictory()

    if (isRpgBattle && rpgEncounter) {
      const { summary } = awardBattle(finalTeam, finalFoeTeam, rpgEncounter)
      if (rpgEncounter.kind === 'boss' && !rpgEncounter.rematch) {
        recordEvent('close')
        setSeasonRegion(rpgEncounter.regionId)
      }
      if (rpgEncounter.kind === 'wild') {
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
      leaveWild(finalFoeTeam[0])
      const camp = lastCamp && WORLD_REGIONS.find(r => r.id === lastCamp.regionId &&
        r.tiles[lastCamp.y]?.[lastCamp.x] === 'heal')
      const penalty = defeatPenalty(inventory.gold)
      setRpgParty(finalTeam.map(m => restoreShield(healAtCamp(persistentForm(m, rpgParty)))))
      setInventory(inv => ({ ...inv, gold: inv.gold - penalty }))
      changeRegion(camp?.id ?? currentRegion.id)
      setCurrentRegionId(camp?.id ?? currentRegion.id)
      setPlayerPos(camp && lastCamp ? { x: lastCamp.x, y: lastCamp.y } : currentRegion.spawn)
      defeatMessage.current = (camp ? 'Kampa' : 'Bölge girişine') + ' döndün. Takım iyileşti' +
        (penalty ? ' · −' + penalty + ' altın' : '') + '\n' + battleReceipt(startingStock.current, spent.current, startingParty.current, finalTeam)
      setPromptText(defeatMessage.current)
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
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) await sleep(RECALL_MS)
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

      await sleep(500)
      setPlayerAnim('idle')

      if (playerHasRocks) {
        if (target.item.id === 'boots') {
          appendLog({
            turn: currentTurn,
            side: 'you',
            kind: 'ability',
            text: `${target.name}’in Heavy-Duty Boots eşyası Stealth Rock hasarından korudu!`,
          })
        } else {
          const nextHp = Math.max(0, pTeam[targetIndex].currentHp - rockDmg)
          const updated = { ...pTeam[targetIndex], currentHp: nextHp, fainted: nextHp <= 0 }
          pTeam = pTeam.map((m, i) => (i === targetIndex ? updated : m))
          setPlayerTeam(pTeam)
          spawnFloatingText('player', `-${rockDmg} HP`, 'damage', 'Stealth Rock')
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
      if (e.key === 'Escape') {
        setLogOpen(false)
        setSwitchMode(false)
        return
      }
      if (e.key.toLowerCase() === 'b' && isRpgBattle && phase === 'IDLE') {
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
    handleCycleStance,
    handleSwitchPokemon,
    handleTriggerAwaken,
    handleUseMove,
    isRpgBattle,
    megaPreview,
    phase,
    playerActiveIndex,
    playerTeam,
    screen,
    switchMode,
    tacticalMode,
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
    if (screen === 'map') soundEngine.startMusic('map')
    else if (inBattle) soundEngine.startMusic('battle')
    else soundEngine.stopMusic()
    soundEngine.setAmbienceDuck(inBattle)
  }, [screen])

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
    soundEngine.playClick()
    setSwitchMode(false)
    setLogOpen(false)
    setGauntletRound(null)
    setGauntletRelics([])
    setGauntletDraftOpen(false)
    if (isRpgBattle && phase === 'DEFEAT') {
      setMapBanner(defeatMessage.current)
      const boss = rpgEncounter?.kind === 'boss' && rpgEncounter.npcId
      const hint = logs.slice().reverse().find(log => log.rematchHint)?.rematchHint
      if (boss && hint) setRematchHints(prev => ({ ...prev, [boss]: hint }))
    }
    if (isRpgBattle && !settled.current) {
      settled.current = true
      leaveWild(foeActive)
      setRpgParty(playerTeam.map(m => persistentForm(m, rpgParty)))
      setMapBanner(['Haritaya döndün · Takım iyileşmedi', battleReceipt(startingStock.current, spent.current, startingParty.current, playerTeam)].filter(Boolean).join(' · '))
    }
    setRpgEncounter(null)
    setScreen(rpgParty.length ? 'map' : 'starter')
  }

  const resetWorld = () => {
    if (qaActive) return
    if (!window.confirm('Takım, PC kutusu, çanta, rozetler, Pokédex, bölge keşfi, doğa olayları, izler ve alınan ödüller silinecek. Ses ve tema ayarların korunacak. Yeni oyuna başlamak istiyor musun?')) return
    try {
      localStorage.removeItem(EXPLORED_STORAGE_KEY)
      localStorage.removeItem(SAVE_KEY)
      localStorage.removeItem(LEGACY_BACKUP_KEY)
      localStorage.removeItem(GACHA_STORAGE_KEY)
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
    setDefeatedNpcIds([])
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
    setThemeMode(t => t === 'pastel' ? 'cyber' : 'pastel')
  }

  const isCyber = themeMode === 'cyber'

  const choosingTeam = switchMode || phase === 'FORCE_SWITCH'
  const dismissSide = () => {
    setLogOpen(false)
    if (phase !== 'FORCE_SWITCH') setSwitchMode(false)
  }

  return (
    <div
      data-theme={themeMode}
      className={`min-h-screen w-full transition-colors duration-[180ms] motion-reduce:transition-none ${
        isCyber
          ? 'bg-gradient-to-br from-[#0B1120] via-[#111827] to-[#1A1333] text-slate-100'
          : ''
      }`}
    >
      {isRpgBattle && shrineArrival && <SummonReveal mon={shrineArrival} source="shrine" onDone={finishArrival} />}
      {(saveBlocked || saveError || explorationError) && (
        <div role="alert" className="pointer-events-none fixed bottom-1 left-1/2 z-[200] w-max max-w-[95vw] -translate-x-1/2 rounded-lg bg-red-950 px-3 py-2 text-center text-xs font-bold text-white shadow-lg">
          {saveBlocked ? 'Kayıt okunamadı. Mevcut veri korundu, otomatik kayıt kapalı.'
            : saveError ? 'Oyun kaydedilemedi. Son ilerlemen kaybolabilir.'
            : 'Keşif kaydı okunamadı veya yazılamadı. Keşif ilerlemen kaybolabilir.'}
        </div>
      )}
      {seasonRegion && !levelUpSummary && !evoCeremony && !evoChoice && seasons[seasonRegion]?.closed && (
        <SeasonSummary reward={promptText} region={currentRegion.name} stats={seasons[seasonRegion]} onClose={() => leaveBattle(true)} />
      )}
      {/* 0. EKRAN GEÇİŞİ (320 ms iris/zoom) */}
      {screenFx && (
        <div
          key={screenFx.key}
          className={`screen-iris screen-iris-${screenFx.kind}`}
          style={screenFx.blockInput ? { pointerEvents: 'auto' } : undefined}
          data-screen-fx={screenFx.kind}
          aria-hidden="true"
        />
      )}

      {/* 1. STARTER LAB INTRO */}
      {screen === 'starter' && (
        <StarterLabModal
          inventory={INITIAL_INVENTORY}
          open
          caughtCount={Object.values(pokedexDiscovery).filter((status) => status === 'caught').length}
          onSelectStarter={handleSelectStarter}
          onOpenGuide={() => setGuideOpen(true)}
        />
      )}

      {/* 2. INTERACTIVE OVERWORLD BIOME MAP */}
      {screen === 'map' && (
        <MapScreen
          worldMarks={worldMarks}
          naturalEvent={naturalEvent}
          onEventClosed={handleEventClosed}
          overworld={{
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
            onTeleportRegion: (rid) => {
              const reg = WORLD_REGIONS.find((r) => r.id === rid)
              if (reg) {
                changeRegion(reg.id)
                setCurrentRegionId(reg.id)
                setPlayerPos(reg.spawn)
                setMapBanner(`${reg.name} bölgesine seyahat edildi!`)
              }
            },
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
            onInspectPokemon: (mon) => setInspectedRpgUid(mon.uid),
            onSwapPartyWithPc: handleSwapPartyWithPc,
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
      )}

      {/* 3. BATTLE ARENA (RPG BATTLE OR FREE ARENA SANDBOX) */}
      {(screen === 'rpg-battle' || screen === 'free-arena') && (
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
          battleMoves={battleMoves}
          mirrorEligibleIds={mirrorEligibleIds}
          mirrorOn={mirrorOn}
          movePreviews={movePreviews}
          promptText={promptText}
          switchMode={switchMode}
          timelineSlots={timelineSlots}
          megaPreview={megaPreview}
          megaPreviewOpen={megaPreviewOpen && !megaPreview?.choices}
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
          onOpenBattleBag={() => setBagModalMode('battle-catch')}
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
        gachaResult={gachaResult}
        poolSize={buildGachaPool().length}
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
        onArenaClose={() => setArenaOpen(false)}
        onArenaResetMatch={() => {
          setArenaOpen(false)
          startNewBattle()
        }}
        onChangeGameMode={setGameMode}
        onStartGauntlet={handleStartGauntlet}
        onSpendGacha={(cost) =>
          setInventory((inv) =>
            cost.kind === 'crystal'
              ? { ...inv, evoCrystal: Math.max(0, inv.evoCrystal - cost.amount) }
              : { ...inv, gold: Math.max(0, inv.gold - cost.amount) },
          )
        }
        onStartCustomBattle={(team, opp, diff) => startNewBattle(team, opp, diff, [], null)}
        onGachaPull={handleGachaPull}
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
    </div>
  )
}

export default App
