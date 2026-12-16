import { menuIsOpen, useMenuLayer } from './hooks/useMenuLayer'
import { GameSettings } from './components/GameSettings'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Award, X } from 'lucide-react'
import { BagAndShopModal } from './components/BagAndShopModal'
import { BattleLogPanel } from './components/BattleLogPanel'
import { BattleReplay } from './components/BattleReplay'
import { FAINT_MS } from './components/BattlePresence'
import { ChronoTimelineBar } from './components/ChronoTimelineBar'
import { LevelUpSummary, levelUpEntry, type LevelUpEntry } from './components/LevelUpSummary'
import { EvolutionModal, EvolutionChoiceModal, EvolutionCostModal } from './components/EvolutionModal'
import { GameGuideModal } from './components/GameGuideModal'
import { GauntletDraftModal } from './components/GauntletDraftModal'
import { MoveInfoModal, PokemonInfoModal, SettingsGachaModal } from './components/InfoModal'
import { MoveDeck, type MegaStatPreview } from './components/MoveDeck'
import { releaseAllParticlePools } from './components/move-effects-core'
import { useBattle } from './hooks/useBattle'
import { useDaylight } from './components/Daylight'
import { gameTimeAt } from './utils/dayNight'
import { OverworldMapView } from './components/OverworldMapView'
import { PokedexModal } from './components/PokedexModal'
import { PokemonInspectorModal } from './components/PokemonInspectorModal'
import { StadiumViewport } from './components/StadiumViewport'
import { StanceAndSynergyBar } from './components/StanceAndSynergyBar'
import { StarterLabModal } from './components/StarterLabModal'
import { TeamRosterPanel } from './components/TeamRosterPanel'
import { ActiveHudRow, MatchupHeaderBar, TopUtilityBar } from './components/TopBattleHeader'
import {
  FULL_POKEDEX,
  createPokemonAtLevel,
  evolvePokemonInstance,
  getAbilityDefinition,
  findPokedexTemplate,
  getMoveById,
  rollRandomTeam,
  statsAtLevel,
  struggle,
  swapLearnedMove,
} from './data/fullPokedexDb'
import { encountersFor, rollWildPokemonForRegion } from './data/encounters'
import { ivQuality, rollWildIvs } from './utils/pokemonStats'
import { CRYSTAL_EARLY_LEVELS, benchShareFor, levelAfterBattle, restoreProgression, trainerRewards, wildGold } from './utils/progression'
import { changeStages, rankedMove, STAGE_LIMIT, statusNames } from './utils/moveRules'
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
  playerActsFirst as playerActsFirstIn,
  pickBotMove,
  previewMoveOutcome,
  resolveAwakeningForm,
} from './utils/battleEngine'
import { soundEngine } from './utils/soundEngine'
import type { AudioBus, AudioVolumes } from './utils/soundEngine'
import { makeVfxEvent, type VfxEvent, type VfxKind, type VfxSide } from './types/vfx'
import { prefetchSprite, spriteChain, spriteKey } from './utils/spriteLoader'
import { setVfxQuality, getVfxQuality, type VfxQuality } from './utils/vfxQuality'
import { EXPLORED_STORAGE_KEY, loadExploration, saveExploration, type ExplorationMap } from './utils/exploration'
import { activeMarks, addMark, encounterMultiplier, iceCrossing, markAt, markFromElements, stepAllowed, type WorldMark } from './utils/worldMarks'
import { rememberWild, returnEligible, completeReturn, memoryFor, missPeriod, type RememberedWild } from './utils/wildMemory'
import { applyField, EMPTY_FIELD, type FieldState } from './utils/battleField'
import {
  checkEvent,
  eventPhaseAt,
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
  preparationResolves,
  GIANT_PARTS,
  type GiantState,
} from './utils/giantTargets'
import type { TrailRoute } from './utils/trail'
import { advanceTrail, planTrail, scareTrail, trailComplete, trailStep } from './utils/trail'
import {
  exportSaveCode,
  importSaveCode,
  loadSnapshots,
  pushSnapshot,

  type SaveSnapshot,
} from './utils/saveHistory'

const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms))
const SAVE_KEY = 'pokebattle_rpg_save_v3'
const THEME_SWITCH_MS = 180
const SCREEN_FX_MS = 320

const INITIAL_INVENTORY: InventoryState = {
  gold: 400,
  pokeball: 8,
  greatball: 2,
  ultraball: 0,
  masterball: 0,
  potion: 5,
  superPotion: 2,
  hyperPotion: 0,
  revive: 1,
  skillShard: 1,
  evoCrystal: 0,
}

type AppScreen = 'starter' | 'map' | 'rpg-battle' | 'free-arena'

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

interface PersistedRpg {
  cycleMs?: number
  trainerName: string
  regionId: string
  playerPos: { x: number; y: number }
  party: PokemonInstance[]
  pcBox: PokemonInstance[]
  badges: string[]
  defeatedNpcIds: string[]
  inventory: InventoryState
  pokedex: Record<string, PokedexDiscoveryStatus>
  trail?: TrailRoute | null
  worldMarks?: WorldMark[]
  naturalEvent?: NaturalEvent | null
  eventSteps?: number
  lastEventClosedAt?: number | null
  specialKind?: 'mirror' | 'giant' | null
  wildMemory?: RememberedWild[]
  playtimeMs?: number
  specialEncounter?: { id: string; uid: string; completed: boolean } | null
}

function baseForm(mon: PokemonInstance): PokemonInstance {
  if (!mon.awakened || !mon.preMega) return mon
  return { ...mon, ...mon.preMega, currentHp: Math.min(mon.currentHp, mon.preMega.maxHp),
    awakened: false, preMega: undefined, megaTurnsLeft: undefined }
}

function loadSavedRpg(rawInput?: string): { saved: PersistedRpg | null; blocked: boolean } {
  const unreadable = { saved: null, blocked: true }
  try {
    const raw = rawInput ?? localStorage.getItem(SAVE_KEY)
    if (raw === null) return { saved: null, blocked: false }
    const parsed = JSON.parse(raw) as PersistedRpg
    if (!Array.isArray(parsed.party) || !parsed.party.length ||
      [parsed.pcBox, parsed.badges, parsed.defeatedNpcIds].some(list => list != null && !Array.isArray(list)) ||
      [parsed.inventory, parsed.pokedex].some(obj => obj != null && (typeof obj !== 'object' || Array.isArray(obj)))) return unreadable
    // Tek bir bozuk Pokémon kaydı tüm macerayı silmesin: yüklenemeyenler atlanır.
    const owned = new Set<string>()
    const restore = (list: PokemonInstance[] | undefined) => (Array.isArray(list) ? list : []).flatMap(mon => {
      try {
        let uid = mon.uid
        for (let i = 1; owned.has(uid); i++) uid = mon.uid + '-restored-' + i
        owned.add(uid)
        return [restoreProgression({ ...baseForm(mon), uid })]
      } catch { return [] }
    })
    const party = restore(parsed.party)
    const pcBox = restore(parsed.pcBox)
    if (!party.length) return unreadable
    return {
      saved: { ...parsed, party, pcBox },
      blocked: party.length !== parsed.party.length || pcBox.length !== (parsed.pcBox?.length ?? 0),
    }
  } catch {
    return unreadable
  }
}

function persistentForm(mon: PokemonInstance, party: PokemonInstance[]) {
  const original = mon.awakened ? party.find(p => p.uid === mon.uid) : undefined
  return {
    ...(original ?? mon), currentHp: mon.currentHp, fainted: mon.fainted, status: mon.status,
    moves: mon.moves, itemConsumed: mon.itemConsumed, awakened: false, brokenTurns: 0, seeded: false, flinched: false, hasActed: false,
    shield: mon.maxShield, stages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
  }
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
  const [explorationError, setExplorationError] = useState(() => loadExploration() === null)
  const [trail, setTrail] = useState<TrailRoute | null>(saved?.trail ?? null)
  const [worldMarks, setWorldMarks] = useState<WorldMark[]>(saved?.worldMarks ?? [])
  const [worldNow, setWorldNow] = useState(() => Date.now())
  const [fieldState, setFieldState] = useState<FieldState>(EMPTY_FIELD)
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
  const [wildMemory, setWildMemory] = useState<RememberedWild[]>(saved?.wildMemory ?? [])
  const [specialEncounter, setSpecialEncounter] = useState<{ id: string; uid: string; completed: boolean } | null>(
    saved?.specialEncounter ?? null,
  )
  const playtimeMs = useRef(saved?.playtimeMs ?? 0)
  const [mirrorState, setMirrorState] = useState<MirrorState>(initialMirrorState)
  const [giantState, setGiantState] = useState<GiantState | null>(null)
  const giantStateRef = useRef<GiantState | null>(null)
  giantStateRef.current = giantState
  // Ayna yansıtması rakip hamlesi seçilirken senkron okunmalı; state güncelleyicisi ertelenebilir.
  const mirrorStateRef = useRef(mirrorState)
  mirrorStateRef.current = mirrorState
  // Bölge değişince aktif doğa olayı o bölgede kalır: olay başka bölgeye taşınmaz.
  const clearEventOnRegionChange = useCallback(() => {
    if (!naturalEventRef.current) return
    naturalEventRef.current = null
    setNaturalEvent(null)
    setSpecialEncounter(null)
    setEventSteps(0)
    setMapBanner('Bölge değişti · doğa olayı geride kaldı')
  }, [setEventSteps])
  const giantShieldBonusRef = useRef(0)

  useEffect(() => {
    const timer = window.setInterval(() => setWorldNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  const persistExploration = useCallback((map: ExplorationMap) => {
    if (saveBlocked) return false
    const success = saveExploration(map)
    setExplorationError(!success)
    return success
  }, [saveBlocked])

  // Top-level screen state: starts in Starter Lab unless saved RPG exists
  const [screen, setScreen] = useState<AppScreen>(() => (saved ? 'map' : 'starter'))
  const playing = screen !== 'starter'
  const { daylight, readCycleMs } = useDaylight(playing, saved?.cycleMs)

  // RPG Campaign Persistent State
  const [trainerName, setTrainerName] = useState(saved?.trainerName || 'Eğitmen')
  const [currentRegionId, setCurrentRegionId] = useState(saved?.regionId || WORLD_REGIONS[0].id)
  const [playerPos, setPlayerPos] = useState(() => {
    const reg = WORLD_REGIONS.find((r) => r.id === saved?.regionId) || WORLD_REGIONS[0]
    return sanitizePlayerPos(reg, saved?.playerPos)
  })
  const [rpgParty, setRpgParty] = useState<PokemonInstance[]>(saved?.party || [])
  const [pcBox, setPcBox] = useState<PokemonInstance[]>(saved?.pcBox || [])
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
  const encounterLocked = useRef(false)
  const participants = useRef(new Set<string>())
  const [bagModalMode, setBagModalMode] = useState<'bag' | 'shop' | 'battle-catch' | null>(null)
  const [inspectedRpgUid, setInspectedRpgUid] = useState<string | null>(null)
  const [guideOpen, setGuideOpen] = useState(false)
  const [evoCeremony, setEvoCeremony] = useState<{ from: PokemonInstance; to: PokemonInstance } | null>(
    null,
  )
  const [evoChoice, setEvoChoice] = useState<{ mon: PokemonInstance; options: PokemonTemplate[] } | null>(null)
  const [evoCost, setEvoCost] = useState<{ mon: PokemonInstance; options: PokemonTemplate[] } | null>(null)
  const [megaPreviewOpen, setMegaPreviewOpen] = useState(false)
  const [levelUpSummary, setLevelUpSummary] = useState<LevelUpEntry[] | null>(null)

  const currentRegion = useMemo(() => {
    const region = WORLD_REGIONS.find(r => r.id === currentRegionId) ?? WORLD_REGIONS[0]
    if (region.order === WORLD_REGIONS.length && badges.includes(region.badgeId)) {
      return { ...region, levelRange: [region.levelRange[0], 100] as [number, number] }
    }
    return region
  }, [currentRegionId, badges])

  const activeWorldMarks = useMemo(
    () => activeMarks(worldMarks, worldNow, currentRegion.id),
    [worldMarks, worldNow, currentRegion.id],
  )
  const iceTiles = useMemo(
    () => iceCrossing(currentRegion, worldMarks, worldNow),
    [currentRegion, worldMarks, worldNow],
  )

  // Olay kapanınca bir oyun günü bekleme başlar; aynı anda tek olay yaşar.
  useEffect(() => {
    const active = naturalEvent
    if (!active) return
    if (eventPhaseAt(active, worldNow) !== 'closed') return
    lastEventClosedAt.current = worldNow
    naturalEventRef.current = null
    setNaturalEvent(null)
  }, [naturalEvent, worldNow])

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
      trainerName,
      regionId: currentRegionId,
      playerPos,
      party: rpgParty,
      pcBox,
      badges,
      defeatedNpcIds,
      inventory,
      pokedex: pokedexDiscovery,
      trail,
      worldMarks,
      naturalEvent,
      eventSteps: eventSteps.current,
      lastEventClosedAt: lastEventClosedAt.current,
      specialKind,
      wildMemory,
      playtimeMs: playtimeMs.current,
      specialEncounter,
    }
    const save = () => {
      if (replacingSave.current) return
      try {
        const previous = localStorage.getItem(SAVE_KEY)
        if (previous) {
          const backupKey = SAVE_KEY + '.before-plan4-fixes'
          if (localStorage.getItem(backupKey) === null) localStorage.setItem(backupKey, previous)
          setSnapshots(pushSnapshot(previous))
        }
        localStorage.setItem(SAVE_KEY, JSON.stringify({ ...payload, cycleMs: readCycleMs() }))
        setSaveError(false)
      } catch {
        setSaveError(true)
      }
    }
    // Her adımda yazmak yerine kısa bir gecikmeyle birleştirilir.
    const timer = window.setTimeout(save, 400)
    const saveOnHide = () => {
      if (document.hidden) {
        window.clearTimeout(timer)
        save()
      }
    }
    document.addEventListener('visibilitychange', saveOnHide)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', saveOnHide)
    }
  }, [
    playing,
    saveBlocked,
    readCycleMs,
    badges,
    currentRegionId,
    defeatedNpcIds,
    inventory,
    pcBox,
    playerPos,
    pokedexDiscovery,
    rpgParty,
    trainerName,
    trail,
    worldMarks,
    naturalEvent,
    specialKind,
    wildMemory,
    specialEncounter,
    qaActive,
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
    if (!raw || loadSavedRpg(raw).blocked) { setSaveError(true); return }
    try {
      const current = localStorage.getItem(SAVE_KEY)
      if (current) pushSnapshot(current, { minGapMs: 0 })
      localStorage.setItem(SAVE_KEY, raw)
      replacingSave.current = true
      window.location.reload()
    } catch { setSaveError(true) }
  }, [])

  const handleExportSave = useCallback(() => {
    try {
      const raw = localStorage.getItem(SAVE_KEY)
      return raw ? exportSaveCode(raw) : null
    } catch {
      return null
    }
  }, [])

  const handleImportSave = useCallback((code: string) => {
    const raw = importSaveCode(code)
    if (!raw || loadSavedRpg(raw).blocked) return 'Kod okunamadı. Yedek kodunu eksiksiz yapıştır.'
    if (!window.confirm('Bu kod mevcut kaydın üzerine yazılsın mı?')) return null
    try {
      const current = localStorage.getItem(SAVE_KEY)
      if (current) pushSnapshot(current, { minGapMs: 0 })
      localStorage.setItem(SAVE_KEY, raw)
      replacingSave.current = true
      window.location.reload()
      return null
    } catch {
      return 'Kayıt yazılamadı.'
    }
  }, [])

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
  const [promptText, setPromptText] = useState('Rayquaza ne yapacak?')

  // Tactical 2.0 States
  const [stance, setStance] = useState<StanceType>('assault')
  const [weather, setWeather] = useState<WeatherBiome>('clear')
  const [resonance, setResonance] = useState<ResonanceState>({ lastType: null, comboCount: 0 })
  const [hoveredMoveIdx, setHoveredMoveIdx] = useState<number | null>(null)
  const [shieldBreakBanner, setShieldBreakBanner] = useState(false)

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
    (kind: VfxKind, side: VfxSide, extra: { uid?: string; type?: PokemonType; intensity?: number } = {}) => {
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
  const tacticalMode = gameMode === 'tactical'
  const relicIds = useMemo(() => screen === 'free-arena' && gauntletRound !== null
    ? gauntletRelics.map(r => r.id) : [], [gauntletRelics, gauntletRound, screen])
  const modalOpen = !!(logOpen || guideOpen || arenaOpen || settingsOpen || gauntletDraftOpen || pokedexOpen ||
    bagModalMode || inspectedMove || inspectedMon || inspectedRpgUid || evoCost || evoChoice || evoCeremony || levelUpSummary)
  useMenuLayer(logOpen, () => setLogOpen(false), '.battle-side.show-log')
  useMenuLayer(!!inspectedRpgUid, () => setInspectedRpgUid(null))
  useMenuLayer(!!levelUpSummary, () => setLevelUpSummary(null))
  useMenuLayer(!!evoCost, () => setEvoCost(null))
  useMenuLayer(!!evoChoice, () => setEvoChoice(null))
  useMenuLayer(!!evoCeremony, () => setEvoCeremony(null))
  useMenuLayer(!!bagModalMode, () => setBagModalMode(null))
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
  const mirrorOn = isRpgBattle && rpgEncounter?.kind === 'wild' && specialKind === 'mirror'
  const giantOn = isRpgBattle && rpgEncounter?.kind === 'wild' && specialKind === 'giant' && giantEligible(foeTeam[foeActiveIndex]?.speciesId ?? '')

  useEffect(() => {
    if (!mirrorOn) {
      setMirrorState(initialMirrorState())
      return
    }
    setMirrorState((prev) => {
      if (turn === 1) return announceMirror(prev, turn)
      if (turn === 2 || turn === 4) return openWindow(prev, turn)
      return prev
    })
  }, [mirrorOn, turn])

  useEffect(() => {
    const foe = foeTeam[foeActiveIndex]
    if (!giantOn || !foe) {
      setGiantState(null)
      return
    }
    setGiantState((prev) => (prev && prev.uid === foe.uid ? prev : initialGiantState(foe.uid, foe.speciesId, foe.shield ?? 0)))
  }, [giantOn, foeTeam, foeActiveIndex])

  useEffect(() => {
    const foe = foeTeam[foeActiveIndex]
    if (!giantOn || !foe) return
    setGiantState((prev) => {
      const base = prev ?? initialGiantState(foe.uid, foe.speciesId, foe.shield ?? 0)
      if (preparationResolves(base, turn)) return { ...base, preparation: 'resolved' }
      if (base.preparation !== 'none') return base
      const move = foe.moves[0]
      return move ? announcePreparation(base, move.id, turn) : base
    })
  }, [giantOn, foeTeam, foeActiveIndex, turn])

  const battleMoves = useMemo(() => playerActive?.moves.some(m => m.pp > 0) ? playerActive.moves : [struggle], [playerActive])
  const mirrorEligibleIds = useMemo(
    () => new Set(battleMoves.filter((m) => mirrorEligible(m).ok).map((m) => m.id)),
    [battleMoves],
  )
  const megaPreview = useMemo<MegaStatPreview | null>(() => {
    if (!playerActive) return null
    const res = resolveAwakeningForm(playerActive)
    if (!res.transformed || !res.megaTemplate?.baseStats) return null
    const after = statsAtLevel(res.megaTemplate.baseStats, playerActive.level, playerActive.ivs)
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
      megaName: res.megaTemplate.name,
      turns: MEGA_TURNS,
      rows,
      bstBefore: rows.reduce((sum, row) => sum + row.before, 0),
      bstAfter: rows.reduce((sum, row) => sum + row.after, 0),
    }
  }, [playerActive])
  const foeActive = foeTeam[foeActiveIndex] || foeTeam[0]
  const playerUid = playerActive?.uid
  useEffect(() => () => {
    if (awakenHoldTimer.current !== null) window.clearTimeout(awakenHoldTimer.current)
  }, [])
  useEffect(() => {
    setMegaPreviewOpen(false)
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
    executeSingleAttack, handleUseMove,
  } = useBattle({
    initialLogs: () => {
      const p = instantiateTeam(DEFAULT_PLAYER_TEAM, false)
      const f = instantiateTeam(OPPONENT_PRESETS[0].team, true)
      return createInitialLogs(p[0], f[0], OPPONENT_PRESETS[0])
    },
    active: !modalOpen && (screen === 'rpg-battle' || screen === 'free-arena'),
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
    onShieldBreak: (side) => emitVfx('shieldBreak', side),
    onFaint: (side) => emitVfx('faint', side),
    onPlayerHit: (move, damage) => {
      if (damage <= 0) return
      playerElements.current.push(move.type)
      setFieldState((prev) => applyField({ field: prev, incoming: move.type, hit: true, turn, sourceUid: playerUid }).field)
      if (mirrorOn) {
        setMirrorState((prev) => tryCopy({
          state: prev, turn, move, hit: true, positiveDamage: damage > 0, immune: false, blocked: false,
        }))
      }
      if (giantOn) {
        // Bonus, kalkan hesabından önce senkron yazılmalı: state güncelleyicisi ertelenebilir.
        const current = giantStateRef.current
        if (current) {
          const hit = applyGiantHit({ state: current, part: current.target, hit: true, damage, turn })
          giantShieldBonusRef.current = hit.shieldDelta
          giantStateRef.current = hit.state
          setGiantState(hit.state)
        }
      }
    },
    shieldBonusProvider: () => {
      const bonus = giantShieldBonusRef.current
      giantShieldBonusRef.current = 0
      return bonus
    },
    mirrorReflection: mirrorState.phase === 'copied' && mirrorState.moveId
      ? (() => {
          const def = getMoveById(mirrorState.moveId)
          return def ? { ...def, pp: 1, maxPp: 1 } as MoveInstance : null
        })()
      : null,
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

  const catchPartner = useMemo(() => {
    if (!isRpgBattle || !capturedBall || !foeActive) return
    return [...rpgParty, ...pcBox]
      .filter(mon => mon.uid !== foeActive.uid && mon.speciesId === foeActive.speciesId)
      .sort((a, b) => ivQuality(b.ivs).total - ivQuality(a.ivs).total)[0]
  }, [isRpgBattle, capturedBall, foeActive, rpgParty, pcBox])

  const movePreviews = useMemo(() => {
    if (!playerActive || !foeActive) return []
    return battleMoves.map((mv) =>
      previewMoveOutcome(playerActive, foeActive, mv, {
        tacticalMode,
        attackerStance: stance,
        weather,
        lastFieldType: resonance.lastType,
        overdriveActive,
        relicIds,
      }),
    )
  }, [battleMoves, foeActive, overdriveActive, playerActive, relicIds, resonance.lastType, stance, tacticalMode, weather])

  const hoveredPreview =
    phase === 'IDLE' && hoveredMoveIdx !== null && tacticalMode ? movePreviews[hoveredMoveIdx] || null : null

  const playerActsFirst = useMemo(() => {
    if (!playerActive || !foeActive) return true
    const hoveredMove = hoveredMoveIdx !== null ? battleMoves[hoveredMoveIdx] ?? null : null
    return playerActsFirstIn(playerActive, foeActive, stance, hoveredMove, tacticalMode, relicIds.includes('chronoGear'))
  }, [battleMoves, foeActive, hoveredMoveIdx, playerActive, relicIds, stance, tacticalMode])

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
    )
  }, [battleMoves, foeActive, hoveredMoveIdx, phase, playerActive, relicIds, stance, tacticalMode])

  // RPG: Start New Adventure from Starter Lab
  const handleSelectStarter = (speciesId: string, name: string) => {
    const starter = createPokemonAtLevel(speciesId, 5, {
      revealed: true,
      caughtBall: 'pokeball',
      caughtBiome: "Professor's Lab",
      isPlayerOwned: true,
    })
    setTrainerName(name)
    setCurrentRegionId(WORLD_REGIONS[0].id)
    setPlayerPos(WORLD_REGIONS[0].spawn)
    setRpgParty([starter])
    setPcBox([])
    setBadges([])
    setDefeatedNpcIds([])
    setInventory(INITIAL_INVENTORY)
    setPokedexDiscovery({ [starter.speciesId]: 'caught' })
    setMapBanner(`Lv.5 ${starter.name} ile macera başladı! Vahşi Pokémon yakalamak için çimenlere yürü.`)
    setScreen('map')
    soundEngine.playSendOut()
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
      const usableParty = rpgParty.map((m) => ({
        ...m,
        stages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
        shield: 3,
        maxShield: 3,
        brokenTurns: 0,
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
      soundEngine.playSendOut()
    },
    [currentRegion.biomeWeather, markPokedex, rpgParty, setFoeAnim, setLogs, setPlayerAnim, setSecondsLeft, qaNumber, qaActive],
  )

  useEffect(() => {
    if (!isRpgBattle) return
    const timer = window.setTimeout(() => {
      setPlayerAnim(anim => anim === 'enter' ? 'idle' : anim)
      setFoeAnim(anim => anim === 'enter' ? 'idle' : anim)
    }, 480)
    return () => window.clearTimeout(timer)
  }, [isRpgBattle, setFoeAnim, setPlayerAnim])

  const triggerWildEncounter = useCallback(
    (isShrine = false, forced?: { speciesId: string; uid: string; level?: number }) => {
      if (rpgParty.every((m) => m.fainted || m.currentHp <= 0)) {
        setMapBanner("Tüm Pokémon'ların bayıldı! Önce Kampta şifa al...")
        return
      }
      const teamLevel = Math.max(...rpgParty.filter(m => !m.fainted).map(m => m.level))
      if (encounterLocked.current) return
      const { period } = gameTimeAt(readCycleMs())
      // Hatırlanan birey uygun olduğunda rastgele çekiliş yerine o birey döner.
      const remembered = forced ? undefined : memoryFor(wildMemory, currentRegion.id)
        .find(entry => returnEligible(entry, Date.now(), currentRegion.id).eligible)
      const wild = forced
        ? {
            ...createPokemonAtLevel(forced.speciesId, forced.level ?? teamLevel, {
              caughtBiome: currentRegion.name,
              ivs: rollWildIvs(),
            }),
            uid: forced.uid,
          }
        : remembered
          ? {
              ...createPokemonAtLevel(remembered.speciesId, remembered.level, {
                caughtBiome: currentRegion.name,
                ivs: remembered.ivs,
              }),
              uid: remembered.uid,
              shiny: remembered.shiny ?? false,
            }
          : rollWildPokemonForRegion(currentRegion, isShrine, teamLevel, period, qaActive && qa.has('shiny'))
      if (remembered) {
        setWildMemory(list => list.map(item => item.uid === remembered.uid ? completeReturn(item, Date.now()) : item))
        setMapBanner(`${wild.name} seni hatırladı · ${remembered.returns + 1}. karşılaşma`)
      } else if (!forced) {
        setWildMemory(list => rememberWild(list, {
          uid: wild.uid,
          speciesId: wild.speciesId,
          level: wild.level,
          ivs: wild.ivs,
          shiny: wild.shiny,
          special: naturalEventRef.current?.kind ?? 'none',
          regionId: currentRegion.id,
          now: Date.now(),
        }))
      }
      // Uygun olup bu karşılaşmada seçilmeyen hatıralar bir dönem kaçırmış sayılır.
      if (!forced) {
        setWildMemory(list => list.map(item =>
          item.uid !== remembered?.uid && returnEligible(item, Date.now(), currentRegion.id).eligible
            ? missPeriod(item)
            : item))
      }
      const evt = naturalEventRef.current
      const target = evt && evt.regionId === currentRegion.id
        ? {
            ...createPokemonAtLevel(evt.speciesId, wild.level, {
              caughtBiome: currentRegion.name,
              ivs: rollWildIvs(),
            }),
            // Olayın bireyi tekildir: aynı olaydan ikinci bir kopya üretilmez.
            uid: evt.targetUid,
            shiny: wild.shiny,
            encounterTier: wild.encounterTier,
            encounterChance: wild.encounterChance,
          }
        : wild
      setSpecialKind(naturalEventRef.current?.kind ?? null)
      const wildPreset: OpponentPreset = {
        id: `wild-${target.speciesId}`,
        name: `Vahşi ${target.shiny ? 'Shiny ' : ''}${target.name}`,
        title: currentRegion.name,
        quote: target.shiny
          ? `✦ Shiny ${target.name} belirdi! ${ivQuality(target.ivs).perfect} statı 31/31.`
          : `${currentRegion.name} bölgesinde vahşi bir ${target.name} (Lv.${target.level}) belirdi!`,
        avatarType: 'rick',
        defaultDifficulty: 'Easy',
        team: [],
      }
      startRpgEncounter(
        {
          kind: 'wild',
          regionId: currentRegion.id,
          regionName: currentRegion.name,
          rewardGold: wildGold(target, teamLevel),
        },
        [target],
        wildPreset,
        'Easy',
      )
    },
    [currentRegion, readCycleMs, rpgParty, startRpgEncounter, wildMemory, qaActive, qa],
  )

  const handleChallengeNpc = useCallback(
    (npc: MapNpc) => {
      if (rpgParty.every((m) => m.fainted || m.currentHp <= 0)) {
        setMapBanner('Eğitmenlere meydan okumadan önce Kampta takımını iyileştir!')
        return
      }
      const rematch = defeatedNpcIds.includes(npc.id)
      const foeMons = npc.teamSpec.map((spec, idx) =>
        createPokemonAtLevel(spec.speciesId, spec.level, { revealed: idx === 0 }),
      )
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
    [currentRegion.id, currentRegion.name, defeatedNpcIds, rpgParty, startRpgEncounter],
  )

  const handleHealParty = useCallback(() => {
    soundEngine.playSendOut()
    setRpgParty((prev) =>
      prev.map((m) => ({
        ...m,
        currentHp: m.maxHp,
        fainted: false,
        status: 'none',
        spentPp: {},
        moves: m.moves.map((mv) => ({ ...mv, pp: mv.maxPp })),
      })),
    )
    setMapBanner('Kamp Hemşiresi tüm takımının HP ve PP değerlerini tamamen yeniledi!')
  }, [])

  const handleMoveStep = useCallback(
    (dx: number, dy: number) => {
      if (encounterLocked.current) return
      const nx = playerPos.x + dx
      const ny = playerPos.y + dy
      if (nx < 0 || ny < 0 || nx >= currentRegion.width || ny >= currentRegion.height) return
      const tile = currentRegion.tiles[ny][nx]
      const onIce = iceTiles.has(`${nx},${ny}`)
      if (!stepAllowed(tile, onIce)) return

      const npc = currentRegion.npcs.find((n) => n.x === nx && n.y === ny)
      if (npc) {
        handleChallengeNpc(npc)
        return
      }

      setPlayerPos({ x: nx, y: ny })

      // Süresi dolan iz yeni olayları engellemez; temizlenir.
      if (trail && trail.expiresAt <= Date.now()) setTrail(null)

      // İz sürme her yürünebilir karoda ilerler; rota düz zemin veya yol seçebilir.
      if (trail) {
        const step = trailStep(trail, { x: nx, y: ny })
        if (step === 'advance') {
          const advanced = advanceTrail(trail)
          if (trailComplete(advanced)) {
            setTrail(null)
            setMapBanner('İz sürüldü · birey karşında!')
            triggerWildEncounter(false, { speciesId: advanced.speciesId, uid: advanced.uid })
            return
          }
          setTrail(advanced)
          setMapBanner(`İz sürülüyor · ${advanced.stepIndex}/${advanced.steps.length}`)
          return
        }
        if (step === 'wrong') {
          setTrail(scareTrail(trail, Date.now()))
          setMapBanner('Yanlış yön · iz ürküttü, birey kaçtı')
          return
        }
      }

      // Doğa olayı yalnız geçerli arazi adımında ilerler; menü, ışınlanma ve bekleme sayılmaz.
      if (!naturalEventRef.current && (tile === 'ground' || tile === 'path' || tile === 'grass' || tile === 'crystal' || tile === 'bridge' || tile === 'stairs')) {
        setEventSteps(eventSteps.current + 1)
        const time = gameTimeAt(readCycleMs())
        const profile = eventProfile(currentRegion.id)
        if (profile) {
          const check = checkEvent({
            region: currentRegion,
            period: time.period,
            steps: eventSteps.current,
            now: Date.now(),
            remainingPeriodMs: time.remainingSeconds * 1000,
            lastClosedAt: lastEventClosedAt.current,
            activeEvent: null,
            teamUsable: rpgParty.some((m) => !m.fainted && m.currentHp > 0),
            routeFree: trail === null || trail.expiresAt <= Date.now(),
            rand: qaActive && qa.has('qaEventRoll') ? () => Number(qa.get('qaEventRoll')) : Math.random,
          })
          if (check.ok) {
            const pool = rollWildPokemonForRegion(currentRegion, false, 10, time.period)
            // Dev olayı parça hedefi olmayan türle açılmaz; uygun tür yoksa olay kurulmaz.
            const giantPick = profile.kind === 'giant'
              ? pickGiantSpecies(encountersFor(currentRegion, time.period).map(entry => entry.mon.speciesId))
              : null
            if (profile.kind === 'giant' && !giantPick) {
              setEventSteps(0)
            } else {
              const seeded = startEvent(currentRegion.id, profile.kind, giantPick ?? pool.speciesId, `event-${Date.now()}`, Date.now(), eventSteps.current, check.roll)
              naturalEventRef.current = seeded
              setNaturalEvent(seeded)
              setSpecialEncounter({ id: seeded.id, uid: seeded.targetUid, completed: false })
              setEventSteps(0)
              setMapBanner(`${EVENT_PHASE_LABEL.omen} · ${profile.omen}`)
            }
          } else {
            // Başarısız çekiliş sayacı sıfırlar: olay ancak yeni 24 uygun adımda yeniden denenir.
            setEventSteps(0)
          }
        }
      }

      if (tile === 'heal') {
        handleHealParty()
      } else if (tile === 'shop') {
        setBagModalMode('shop')
      } else if (tile === 'portal') {
        const gate = regionGate(currentRegion, badges)
        if (!gate.unlocked) {
          setMapBanner('Geçit kilitli · ' + gate.requirement)
        } else if (gate.next) {
          const nextReg = gate.next
          clearEventOnRegionChange()
          setCurrentRegionId(nextReg.id)
          setPlayerPos(nextReg.spawn)
          setMapBanner(`${nextReg.name} · Vahşi Lv.${nextReg.levelRange[0]}–${nextReg.levelRange[1]}`)
          soundEngine.playSendOut()
        } else setMapBanner(gate.goal)
      } else if (tile === 'shrine') {
        if (Math.random() < 0.65) triggerWildEncounter(true)
        else setMapBanner('Nadir Sunak efsanevi bir enerjiyle parlıyor...')
      } else if (tile === 'grass' || tile === 'crystal' || onIce || markAt(worldMarks, Date.now(), currentRegion.id, nx, ny)) {
        // İşaretli karede av oranı 1,5 katına çıkar; işaret düz zeminde de çekiliş başlatır.
        if (Math.random() < 0.28 * encounterMultiplier(worldMarks, Date.now(), currentRegion.id, nx, ny)) {
          triggerWildEncounter(false)
          return
        }
        if (!trail && Math.random() < 0.12) {
          const planned = planTrail(currentRegion, { x: nx, y: ny }, {
            now: Date.now(),
            period: gameTimeAt(readCycleMs()).period,
            speciesId: rollWildPokemonForRegion(currentRegion, false, 10, gameTimeAt(readCycleMs()).period).speciesId,
          })
          if (planned) {
            setTrail(planned)
            setMapBanner('Taze iz bulundu · sarı noktaları sırayla izle')
          }
        }
      }
    },
    [
      currentRegion,
      badges,
      clearEventOnRegionChange,
      qa,
      qaActive,
      setEventSteps,
      handleChallengeNpc,
      handleHealParty,
      playerPos.x,
      playerPos.y,
      triggerWildEncounter,
      trail,
      readCycleMs,
      rpgParty,
      worldMarks,
      iceTiles,
    ],
  )

  const awardBattle = useCallback((
    team: PokemonInstance[], foes: PokemonInstance[], encounter: RpgEncounterContext, caught = false,
  ) => {
    const benchShare = benchShareFor(badges.length)
    const results = team.map(mon => {
      const base = persistentForm(mon, rpgParty)
      return levelAfterBattle(base, foes, encounter, participants.current.has(mon.uid), caught, benchShare)
    })
    const party = results.map(r => r.pokemon)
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

    const { npcId, rewardBadge, rewardShards = 0, rewardCrystals = 0 } = encounter
    const gold = caught ? 0 : encounter.rewardGold
    if (npcId && !encounter.rematch) setDefeatedNpcIds(ids => [...ids, npcId])
    if (rewardBadge) setBadges(ids => [...ids, rewardBadge.id])
    if (gold || rewardBadge) {
      setInventory(inv => ({ ...inv, gold: inv.gold + gold,
        skillShard: inv.skillShard + rewardShards, evoCrystal: inv.evoCrystal + rewardCrystals }))
    }
    setPlayerTeam(party)
    setRpgParty(party)
    const rewards = results.flatMap(({ pokemon, gained }) => gained ? [`${pokemon.name} +${gained} XP`] : [])
    if (gold) rewards.unshift(`+${gold} Altın`)
    if (rewardBadge) changes.push(rewardBadge.name, '+' + rewardShards + ' Beceri Parçası', '+' + rewardCrystals + ' Evrim Kristali')
    const summary = [...changes, ...rewards].join(' · ')
    setMapBanner(summary)
    return { party, summary }
  }, [badges.length, emitVfx, markPokedex, rpgParty])

  // Throw Pokéball in Wild RPG Battle
  const handleThrowPokeball = useCallback(
    async (ball: BallType) => {
      if (busyRef.current || !isRpgBattle || rpgEncounter?.kind !== 'wild') return
      if (phase !== 'IDLE' || inventory[ball] <= 0) return
      const target = foeTeam[foeActiveIndex]
      if (!target || target.fainted || target.currentHp <= 0 ||
        [...rpgParty, ...pcBox].some(mon => mon.uid === target.uid)) return
      // Aynı özel birey ikinci kez yakalanamaz.
      if (specialEncounter?.completed && specialEncounter.uid === target.uid) return

      busyRef.current = true
      setBagModalMode(null)
      setPhase('ANIMATING')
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
      soundEngine.playSendOut()
      setFoeAnim('hit')
      await sleep(750)
      setFoeAnim('idle')

      const caught = Math.random() * 100 <= chance
      if (caught) {
        soundEngine.playCatch()
        emitVfx('catch', 'foe', { uid: target.uid, type: target.types[0] })
        setCapturedBall(ball)
        markPokedex(target.speciesId, 'caught')
        setSpecialEncounter(prev => prev && prev.uid === target.uid ? { ...prev, completed: true } : prev)
        // Olay yakalanınca kapanır: aynı olaydan ikinci birey doğmaz, bekleme süresi başlar.
        if (naturalEventRef.current && naturalEventRef.current.targetUid === target.uid) {
          lastEventClosedAt.current = Date.now()
          naturalEventRef.current = null
          setNaturalEvent(null)
        }

        const capturedMon: PokemonInstance = {
          ...baseForm(target),
          seeded: false, flinched: false, hasActed: false,
          caughtBall: ball,
          caughtBiome: rpgEncounter.regionName,
          stages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
          shield: target.maxShield,
          brokenTurns: 0,
        }
        // Ayna bireyi yakalandığında kopyaladığı hamleyi gerçekten öğrenir.
        const learned = specialKind === 'mirror' && mirrorState.moveId ? getMoveById(mirrorState.moveId) : null
        if (learned && !capturedMon.moves.some(mv => mv.id === learned.id)) {
          const nextMoves = capturedMon.moves.length >= 4
            ? [...capturedMon.moves.slice(0, 3), { ...learned } as MoveInstance]
            : [...capturedMon.moves, { ...learned } as MoveInstance]
          capturedMon.moves = nextMoves
        }

        const { party, summary } = awardBattle(playerTeam, [target], rpgEncounter, true)
        if (party.length < 4) setRpgParty([...party, capturedMon])
        else setPcBox(box => [...box, capturedMon])
        const quality = ivQuality(capturedMon.ivs)
        const message = [`${target.shiny ? '✦ Shiny ' : ''}${target.name} yakalandı! IV %${quality.percent} · ${quality.label}`,
          target.shiny && `${quality.perfect} stat 31/31`,
          party.length < 4 ? 'Takıma eklendi' : 'PC kutusuna gönderildi', summary].filter(Boolean).join(' · ')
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

      // Failed catch: foe takes turn
      spawnFloatingText('foe', 'KURTULDU!', 'resisted')
      appendLog({
        turn,
        side: 'foe',
        kind: 'status',
        text: `Olamaz! Vahşi ${target.name} toptan kurtuldu!`,
      })
      await sleep(450)

      const mirrorNow = mirrorStateRef.current
      const mirrorDef = mirrorOn && mirrorNow.phase === 'copied' && mirrorNow.moveId ? getMoveById(mirrorNow.moveId) : null
      const reflectedMove = mirrorDef ? ({ ...mirrorDef, pp: 1, maxPp: 1 } as MoveInstance) : null
      if (reflectedMove) {
        appendLog({
          turn,
          side: 'foe',
          kind: 'status',
          text: `${target.name} kopyaladığı ${reflectedMove.name} hamlesini yansıttı.`,
        })
        setMirrorState(prev => spendReflection(prev))
      }
      const foeMove = reflectedMove ?? pickBotMove(target, playerTeam[playerActiveIndex], 'Easy', playerHasRocks)
      const res = await executeSingleAttack(
        'foe',
        foeMove,
        playerTeam,
        foeTeam,
        playerActiveIndex,
        foeActiveIndex,
        turn,
        false,
        resonance.lastType,
      )

      if (res.pTeam[playerActiveIndex].fainted) {
        soundEngine.playFaint()
        const anyAlive = res.pTeam.some((m) => !m.fainted)
        if (!anyAlive) {
          setRpgParty(res.pTeam.map(m => persistentForm(m, rpgParty)))
          setPhase('DEFEAT')
          setPromptText('Takımın bayıldı! İyileşmek için Kampa dön.')
          busyRef.current = false
          return
        }
        setPhase('FORCE_SWITCH')
        setSwitchMode(true)
        setPromptText(`${res.pTeam[playerActiveIndex].name} bayıldı! Sıradaki Pokémon’u seç.`)
        busyRef.current = false
        return
      }

      setTurn((t) => t + 1)
      setPhase('IDLE')
      setPromptText(`${res.pTeam[playerActiveIndex].name} ne yapacak?`)
      busyRef.current = false
    },
    [
      appendLog,
      emitVfx,
      executeSingleAttack,
      foeActiveIndex,
      foeTeam,
      inventory,
      isRpgBattle,
      markPokedex,
      playerPos.x,
      playerPos.y,
      playerUid,
      mirrorOn,
      playerActive.name,
      playerActive.speciesId,
      playerActive.shiny,
      playerActiveIndex,
      playerHasRocks,
      playerTeam,
      resonance.lastType,
      rpgEncounter,
      rpgParty,
      setFoeAnim,
      awardBattle,
      pcBox, phase,
      spawnFloatingText,
      turn,
      mirrorState.moveId,
      specialEncounter,
      specialKind,
    ],
  )

  const handleUseHealingItem = (
    itemKey: 'potion' | 'superPotion' | 'hyperPotion' | 'revive',
    partyIdx: number,
  ) => {
    if (inventory[itemKey] <= 0) return
    const targetList = screen === 'rpg-battle' ? playerTeam : rpgParty
    const mon = targetList[partyIdx]
    if (!mon) return

    let nextHp = mon.currentHp
    let fainted = mon.fainted
    if (itemKey === 'revive') {
      if (!mon.fainted) return
      nextHp = Math.max(1, Math.floor(mon.maxHp * 0.5))
      fainted = false
    } else {
      if (mon.fainted || mon.currentHp >= mon.maxHp) return
      const amt = itemKey === 'potion' ? 35 : itemKey === 'superPotion' ? 90 : 220
      nextHp = Math.min(mon.maxHp, mon.currentHp + amt)
    }

    soundEngine.playSendOut()
    setInventory((inv) => ({ ...inv, [itemKey]: inv[itemKey] - 1 }))
    const updatedList = targetList.map((m, i) =>
      i === partyIdx ? { ...m, currentHp: nextHp, fainted } : m,
    )
    if (screen === 'rpg-battle') {
      setPlayerTeam(updatedList)
      setRpgParty(updatedList.map(m => persistentForm(m, rpgParty)))
    } else {
      setRpgParty(updatedList)
    }
  }

  const handleBuyItem = (itemKey: keyof Omit<InventoryState, 'gold'>, cost: number) => {
    if (inventory.gold < cost) return
    soundEngine.playClick()
    setInventory((inv) => ({
      ...inv,
      gold: inv.gold - cost,
      [itemKey]: inv[itemKey] + 1,
    }))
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
    const ab = getAbilityDefinition(abilityName)
    const updateMon = (m: PokemonInstance) => (m.uid === monUid ? { ...m, ability: ab } : m)
    setRpgParty((p) => p.map(updateMon))
    setPcBox((b) => b.map(updateMon))
  }

  const handleChangeItem = (monUid: string, itemId: string) => {
    const item = ITEMS[itemId]
    if (!item) return
    const updateMon = (m: PokemonInstance) => (m.uid === monUid ? { ...m, item } : m)
    setRpgParty((p) => p.map(updateMon))
    setPcBox((b) => b.map(updateMon))
  }

  const applyEvolution = useCallback((target: PokemonInstance, speciesId?: string) => {
    const byLevel = Boolean(target.evoLevel && target.level >= target.evoLevel)
    const evolved = evolvePokemonInstance(target, speciesId)
    if (!evolved) return
    if (!byLevel) {
      setInventory((inv) => ({ ...inv, evoCrystal: Math.max(0, inv.evoCrystal - 1) }))
    }
    soundEngine.playVictory()
    markPokedex(evolved.speciesId, 'caught')
    setRpgParty((p) => p.map((m) => (m.uid === target.uid ? evolved : m)))
    setPcBox((b) => b.map((m) => (m.uid === target.uid ? evolved : m)))
    setInspectedRpgUid(null)
    setEvoCeremony({ from: target, to: evolved })
  }, [markPokedex])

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
    setEvoChoice(null)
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

  const handleSetLeadPokemon = (partyIdx: number) => {
    if (partyIdx <= 0 || partyIdx >= rpgParty.length) return
    soundEngine.playClick()
    const next = [...rpgParty]
    const [picked] = next.splice(partyIdx, 1)
    next.unshift(picked)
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
      name: 'Gauntlet Challenger #1',
      title: 'Arena Gauntlet Round 1/5',
      quote: 'Challenger #1: "Survive all 5 rounds if you can!"',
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
      name: nextRound === 5 ? 'Grandmaster Apex' : `Gauntlet Challenger #${nextRound}`,
      title: `Arena Gauntlet Round ${nextRound}/5`,
      quote:
        nextRound === 5
          ? 'Grandmaster Apex: "Face the pinnacle of the Arena Gauntlet!"'
          : `Challenger #${nextRound}: "Round ${nextRound} begins now!"`,
      avatarType: 'cynthia',
      defaultDifficulty: nextDiff,
      team: rollRandomTeam(4, nextRound >= 4),
    }
    startNewBattle(playerTemplates, nextFoe, nextDiff, nextRelics, nextRound)
  }

  const handleTriggerAwaken = useCallback(() => {
    if (busyRef.current || phase !== 'IDLE' || overdriveCharge < 3 || overdriveActive) return
    const current = playerTeam[playerActiveIndex]
    soundEngine.playAwakening()
    emitVfx('awaken', 'player', { uid: current.uid, type: current.types[0] })
    setArenaShake(true)
    window.setTimeout(() => setArenaShake(false), 700)
    setOverdriveActive(current.awakened)
    setOverdriveCharge(0)
    if (!current.awakened) {
      const res = resolveAwakeningForm(current)
      let upgraded: PokemonInstance
      if (res.transformed && res.megaTemplate?.baseStats) {
        upgraded = {
          ...current,
          speciesId: res.megaTemplate.speciesId,
          name: res.megaTemplate.name,
          types: res.megaTemplate.types,
          baseStats: res.megaTemplate.baseStats,
          bst: res.megaTemplate.bst,
          stats: statsAtLevel(res.megaTemplate.baseStats, current.level, current.ivs).stats,
          ability: res.megaTemplate.ability,
          shield: current.maxShield,
          brokenTurns: 0,
          awakened: true,
          megaTurnsLeft: MEGA_TURNS,
          preMega: {
            speciesId: current.speciesId,
            name: current.name,
            dexNumber: current.dexNumber,
            types: current.types,
            baseStats: current.baseStats,
            bst: current.bst,
            stats: current.stats,
            ability: current.ability,
            maxHp: current.maxHp,
          },
        }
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
    if (rocks.current.foe && nextFoe.item.id !== 'boots') {
      const loss = Math.min(nextFoe.currentHp, Math.max(1, Math.floor(nextFoe.maxHp / 8)))
      nextFoe.currentHp -= loss
      nextFoe.fainted = nextFoe.currentHp === 0
      appendLog({ turn: currentTurn, side: 'foe', kind: 'damage', text: `${nextFoe.name} kaya tuzağında ${loss} HP kaybetti.` })
    }
    if (isRpgBattle) markPokedex(nextFoe.speciesId, 'seen')
    const updatedFoeTeam = fTeam.map((m, i) => (i === nextIdx ? nextFoe : m))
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
    if (nextFoe.fainted) return handleFoeReplacement(updatedFoeTeam, currentTurn)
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
      spawnFloatingText(side, `-${loss} HP`, 'damage', 'Leech Seed')
      if (gain) spawnFloatingText(side === 'player' ? 'foe' : 'player', `+${gain} HP`, 'heal')
      appendLog({ turn: currentTurn, side: side === 'player' ? 'you' : 'foe', kind: 'status',
        text: `Leech Seed · ${target.name} ${loss} HP kaybetti, ${source.name} ${gain} HP yeniledi.` })
    }
    if (pMon.seeded || fMon.seeded || pMon.flinched || fMon.flinched) {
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
      appendLog({ turn: currentTurn, side: 'you', kind: 'status', text: `${pMon.name}, Leftovers ile ${heal} HP yeniledi.` })
    }
    if (!fMon.fainted && fMon.item.id === 'leftovers' && fMon.currentHp < fMon.maxHp) {
      const heal = Math.min(fMon.maxHp - fMon.currentHp, Math.max(1, Math.floor(fMon.maxHp / 16)))
      fMon = { ...fMon, currentHp: fMon.currentHp + heal }
      fTeam = fTeam.map((m, i) => (i === fIdx ? fMon : m))
      setFoeTeam(fTeam)
      spawnFloatingText('foe', `+${heal} HP`, 'heal')
      appendLog({ turn: currentTurn, side: 'foe', kind: 'status', text: `${fMon.name}, Leftovers ile ${heal} HP yeniledi.` })
    }

    if (tacticalMode) {
      if (!pMon.fainted) {
        let nextShield = pMon.shield
        let nextBroken = pMon.brokenTurns
        if (pMon.brokenTurns > 0) {
          nextBroken--
          if (!nextBroken) nextShield = pMon.maxShield
        } else if (stance === 'guard' && pMon.shield < pMon.maxShield) {
          nextShield = pMon.shield + 1
          spawnFloatingText('player', '+1 Kalkan', 'boost')
        }
        pMon = { ...pMon, shield: nextShield, brokenTurns: nextBroken }
        pTeam = pTeam.map((m, i) => (i === pIdx ? pMon : m))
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
          text: `${target.name} ${target.status === 'BRN' ? 'yanık' : 'zehir'} nedeniyle ${chip} HP kaybetti.`,
        })
        await sleep(hp <= 0 ? FAINT_MS : 280)
      }
    }

    if (pMon.ability.id === 'speedboost' && !pMon.fainted && pMon.stages.spe < STAGE_LIMIT) {
      pMon = { ...pMon, stages: { ...pMon.stages, spe: Math.min(STAGE_LIMIT, pMon.stages.spe + 1) } }
      pTeam = pTeam.map((m, i) => (i === pIdx ? pMon : m))
      setPlayerTeam(pTeam)
      spawnFloatingText('player', '+1 Hız', 'boost')
    }
    if (fMon.ability.id === 'speedboost' && !fMon.fainted && fMon.stages.spe < STAGE_LIMIT) {
      fMon = { ...fMon, stages: { ...fMon.stages, spe: Math.min(STAGE_LIMIT, fMon.stages.spe + 1) } }
      fTeam = fTeam.map((m, i) => (i === fIdx ? fMon : m))
      setFoeTeam(fTeam)
      spawnFloatingText('foe', '+1 Hız', 'boost')
    }

    return { pTeam, fTeam }
  }

  function finishVictory(currentTurn: number, finalTeam: PokemonInstance[], finalFoeTeam: PokemonInstance[]) {
    setPhase('VICTORY')
    setRating((r) => r + 24)
    soundEngine.playVictory()

    if (isRpgBattle && rpgEncounter) {
      const { summary } = awardBattle(finalTeam, finalFoeTeam, rpgEncounter)
      if (rpgEncounter.kind === 'wild') {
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
      const text = `Zafer! ${summary}`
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

  function finishDefeat(currentTurn: number, finalTeam: PokemonInstance[]) {
    setPhase('DEFEAT')
    setRating((r) => Math.max(800, r - 18))
    if (isRpgBattle) {
      setRpgParty(finalTeam.map(m => persistentForm(m, rpgParty)))
      setPromptText('Takımın bayıldı! Haritaya dönüp Kampta iyileş.')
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
        appendLog({
          turn: currentTurn,
          side: 'you',
          kind: 'sendout',
          actorName: outgoing.name,
          actorSpeciesId: outgoing.speciesId,
          actorShiny: outgoing.shiny,
          text: `Geri dön, ${outgoing.name}!`,
        })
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

      let assistUsed = false
      if (tacticalMode && !wasForced && overdriveCharge >= 1) {
        assistUsed = true
        setOverdriveCharge((c) => Math.max(0, c - 1))
        pTeam = pTeam.map((m, i) =>
          i === targetIndex
            ? {
                ...m,
                shield: m.maxShield,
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
          ? `Tag-Switch Asist! İleri, ${target.name}! (+1 Speed ve Tam Kalkan)`
          : `İleri, ${target.name}!`,
      })
      if (assistUsed) spawnFloatingText('player', '+1 Spe · Kalkan', 'boost')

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
          const rockDmg = Math.min(pTeam[targetIndex].currentHp, Math.max(1, Math.floor(target.maxHp / 8)))
          const nextHp = Math.max(0, pTeam[targetIndex].currentHp - rockDmg)
          const updated = { ...pTeam[targetIndex], currentHp: nextHp, fainted: nextHp <= 0 }
          pTeam = pTeam.map((m, i) => (i === targetIndex ? updated : m))
          setPlayerTeam(pTeam)
          spawnFloatingText('player', `-${rockDmg} HP`, 'damage', 'Stealth Rock')
          appendLog({
            turn: currentTurn,
            side: 'you',
            kind: 'damage',
            text: `Keskin kayalar ${target.name}’e battı (-${rockDmg} HP)!`,
          })
          await sleep(nextHp <= 0 ? FAINT_MS : 380)
        }
      }

      if (target.ability.id === 'airLock' || target.ability.id === 'airlock') {
        setWeather('clear')
        appendLog({
          turn: currentTurn,
          side: 'you',
          kind: 'ability',
          text: `${target.name}’in Air Lock yeteneği! Hava durumunun etkileri kayboldu.`,
        })
      }

      let fTeam = [...foeTeam]
      const fIdx = foeActiveIndex
      if (!wasForced && !pTeam[targetIndex].fainted) {
        // Ayna yansıtması: kopyalanan hamle bir sonraki rakip turunda bir kez kullanılır.
        const mirrorNow = mirrorStateRef.current
        const mirrorDef = mirrorOn && mirrorNow.phase === 'copied' && mirrorNow.moveId ? getMoveById(mirrorNow.moveId) : null
        const reflectedMove = mirrorDef ? ({ ...mirrorDef, pp: 1, maxPp: 1 } as MoveInstance) : null
        const foeMove = reflectedMove ?? pickBotMove(fTeam[fIdx], pTeam[targetIndex], difficulty, playerHasRocks)
        if (reflectedMove) {
          appendLog({
            turn: currentTurn,
            side: 'foe',
            kind: 'status',
            text: `${fTeam[fIdx].name} kopyaladığı ${reflectedMove.name} hamlesini yansıttı.`,
          })
          setMirrorState(prev => spendReflection(prev))
        }
        const res = await executeSingleAttack(
          'foe',
          foeMove,
          pTeam,
          fTeam,
          targetIndex,
          fIdx,
          currentTurn,
          false,
          resonance.lastType,
        )
        pTeam = res.pTeam
        fTeam = res.fTeam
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

      if (!wasForced) setTurn(currentTurn + 1)
      setSecondsLeft(18)
      setPhase('IDLE')
      setPromptText(`${pTeam[targetIndex].name} ne yapacak?`)
      busyRef.current = false
    },
    [
      appendLog,
      difficulty,
      executeSingleAttack,
      finishDefeatRef,
      foeActiveIndex,
      foeTeam,
      mirrorOn,
      overdriveCharge,
      phase,
      playerActiveIndex,
      playerHasRocks,
      playerTeam,
      resonance.lastType,
      setPlayerAnim,
      setSecondsLeft,
      spawnFloatingText,
      tacticalMode,
      turn,
    ],
  )

  const handleCycleWeather = useCallback(() => {
    soundEngine.playClick()
    const order: WeatherBiome[] = ['clear', 'sun', 'rain', 'sand', 'aether']
    setWeather((w) => {
      const next = order[(order.indexOf(w) + 1) % order.length]
      emitVfx('weatherShift', 'arena')
      return next
    })
  }, [emitVfx])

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
      if (menuIsOpen() || modalOpen) return
      if (e.key === 'Escape') {
        setLogOpen(false)
        setSwitchMode(false)
        return
      }
      if (e.key.toLowerCase() === 'b' && isRpgBattle && rpgEncounter?.kind === 'wild' && phase === 'IDLE') {
        setBagModalMode('battle-catch')
        return
      }
      if (e.key.toLowerCase() === 's' && phase === 'IDLE') {
        soundEngine.playClick()
        setSwitchMode((prev) => !prev)
        return
      }
      if (e.key.toLowerCase() === 'q' && phase === 'IDLE' && tacticalMode) {
        handleCycleStance()
        return
      }
      if (e.key.toLowerCase() === 'w' && phase === 'IDLE' && tacticalMode) {
        handleCycleWeather()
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
    handleCycleWeather,
    handleSwitchPokemon,
    handleTriggerAwaken,
    handleUseMove,
    isRpgBattle,
    megaPreview,
    phase,
    rpgEncounter?.kind,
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

  const leaveBattle = () => {
    if (busyRef.current || phase === 'ANIMATING') return
    soundEngine.playClick()
    setSwitchMode(false)
    setLogOpen(false)
    setGauntletRound(null)
    setGauntletRelics([])
    setGauntletDraftOpen(false)
    if (isRpgBattle && phase !== 'DEFEAT' && phase !== 'VICTORY') {
      setRpgParty(playerTeam.map(m => persistentForm(m, rpgParty)))
      setMapBanner('Haritaya güvenle geri çekildin.')
    }
    setRpgEncounter(null)
    setScreen(rpgParty.length ? 'map' : 'starter')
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
      {(saveBlocked || saveError || explorationError) && (
        <div role="alert" className="pointer-events-none fixed bottom-1 left-1/2 z-[200] w-max max-w-[95vw] -translate-x-1/2 rounded-lg bg-red-950 px-3 py-2 text-center text-xs font-bold text-white shadow-lg">
          {saveBlocked ? 'Kayıt okunamadı. Mevcut veri korundu, otomatik kayıt kapalı.'
            : saveError ? 'Oyun kaydedilemedi. Son ilerlemen kaybolabilir.'
            : 'Keşif kaydı okunamadı veya yazılamadı. Keşif ilerlemen kaybolabilir.'}
        </div>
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
          onSelectStarter={handleSelectStarter}
          onEnterFreeArena={() => startNewBattle(DEFAULT_PLAYER_TEAM, OPPONENT_PRESETS[0], 'Easy', [], null)}
          onOpenGuide={() => setGuideOpen(true)}
        />
      )}

      {/* 2. INTERACTIVE OVERWORLD BIOME MAP */}
      {screen === 'map' && (
        <OverworldMapView
          daylight={daylight}
          trainerName={trainerName}
          region={currentRegion}
          playerPos={playerPos}
          eventSteps={eventStepCount}
          memoryCount={wildMemory.length}
          party={rpgParty}
          pcBox={pcBox}
          badges={badges}
          defeatedNpcIds={defeatedNpcIds}
          inventory={inventory}
          pokedex={pokedexDiscovery}
          mapBanner={mapBanner}
          inputLocked={modalOpen || !!screenFx?.blockInput}
          onOpenSettings={() => setSettingsOpen(true)}
          onMoveStep={handleMoveStep}
          onTeleportRegion={(rid) => {
            const reg = WORLD_REGIONS.find((r) => r.id === rid)
            if (reg) {
              clearEventOnRegionChange()
              setCurrentRegionId(reg.id)
              setPlayerPos(reg.spawn)
              setMapBanner(`${reg.name} bölgesine seyahat edildi!`)
            }
          }}
          onTriggerSearchWild={() => triggerWildEncounter(false)}
          onChallengeNpc={handleChallengeNpc}
          onHealParty={handleHealParty}
          onOpenBag={(mode) => setBagModalMode(mode)}
          onOpenPokedex={() => setPokedexOpen(true)}
          onOpenGuide={() => setGuideOpen(true)}
          onInspectPokemon={(mon) => setInspectedRpgUid(mon.uid)}
          onSwapPartyWithPc={handleSwapPartyWithPc}
          onSetLeadPokemon={handleSetLeadPokemon}
          onSaveExploration={persistExploration}
          trail={trail}
          marks={activeWorldMarks}
          iceTiles={iceTiles}
          now={worldNow}
          event={naturalEvent}
          eventNow={worldNow}
          onRegionExplored={(rid) => {
            setInventory((inv) => ({ ...inv, evoCrystal: inv.evoCrystal + 1 }))
            const reg = WORLD_REGIONS.find((r) => r.id === rid)
            setMapBanner(`${reg?.name ?? 'Bölge'} keşfi tamamlandı! +1 Evrim Kristali`)
          }}
          onSwitchToFreeArena={() =>
            startNewBattle(playerTemplates, OPPONENT_PRESETS[0], difficulty, [], null)
          }
          onResetAdventure={() => {
            if (!window.confirm('Takım, PC kutusu, çanta, rozetler, Pokédex, bölge keşfi ve alınan ödüller silinecek. Ses ve tema ayarların korunacak. Yeni oyuna başlamak istiyor musun?')) return
            try {
              localStorage.removeItem(EXPLORED_STORAGE_KEY)
              localStorage.removeItem(SAVE_KEY)
            } catch {
              setSaveError(true)
              return
            }
            setSaveBlocked(false)
            setSaveError(false)
            setExplorationError(false)
            setRpgParty([])
            setScreen('starter')
          }}
        />
      )}

      {/* 3. BATTLE ARENA (RPG BATTLE OR FREE ARENA SANDBOX) */}
      {(screen === 'rpg-battle' || screen === 'free-arena') && (
        <div className="game-layout battle-layout" data-theme={themeMode}>
          <header className="game-bar">
            <MatchupHeaderBar
              trainerName={trainerName}
              playerTeam={playerTeam}
              foeTeam={foeTeam}
              opponent={opponent}
              difficulty={difficulty}
              rating={rating}
            />
            <TopUtilityBar
              onOpenLog={() => setLogOpen(true)}
              soundEnabled={soundEnabled}
              onOpenArena={() => setArenaOpen(true)}
              pokedexCount={
                isRpgBattle
                  ? Object.values(pokedexDiscovery).filter((s) => s === 'caught').length
                  : FULL_POKEDEX.length
              }
              gameMode={gameMode}
              gauntletRound={gauntletRound}
              isRpgBattle={isRpgBattle}
              regionName={currentRegion.name}
              onReturnToMap={leaveBattle}
              returnLabel={isRpgBattle ? 'Harita' : rpgParty.length ? 'Maceraya dön' : 'Partner seçimine dön'}
              exitLocked={phase === 'ANIMATING'}
              onToggleSound={handleToggleSound}
              onToggleGameMode={() => {
                soundEngine.playClick()
                setGameMode((m) => (m === 'tactical' ? 'classic' : 'tactical'))
              }}
              onOpenPokedex={() => {
                soundEngine.playClick()
                setPokedexOpen(true)
              }}
              onOpenGuide={() => {
                soundEngine.playClick()
                setGuideOpen(true)
              }}
              onOpenSettings={() => {
                soundEngine.playClick()
                setSettingsOpen(true)
              }}
            />
          </header>
          {gauntletRelics.length > 0 && !isRpgBattle && (
            <div className="battle-relics flex items-center gap-1.5 overflow-x-auto whitespace-nowrap">
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-600 uppercase">
                <Award className="w-3.5 h-3.5" /> Relics:
              </span>
              {gauntletRelics.map((r) => (
                <span
                  key={r.id}
                  title={r.description}
                  className="px-2.5 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-bold"
                >
                  {r.name} ({r.badge})
                </span>
              ))}
            </div>
          )}

          <div className="game-workspace">
            <main className="battle-main" data-foe-uid={foeActive?.uid ?? ''} data-player-uid={playerActive?.uid ?? ''}>
              <div className="battle-field game-panel">
                <ActiveHudRow
                  turn={turn}
                  playerMon={playerActive}
                  foeMon={foeActive}
                  secondsLeft={secondsLeft}
                  timerPaused={timerPaused}
                  tacticalMode={tacticalMode}
                  breakPeak={breakPeak}
                  themeMode={themeMode}
                  resonanceCount={resonance.comboCount}
                  hoveredPreview={hoveredPreview}
                  onToggleTimer={() => {
                    soundEngine.playClick()
                    setTimerPaused((p) => !p)
                  }}
                  onInspectPlayer={() => {
                    soundEngine.playClick()
                    setInspectedMon({ mon: playerActive, isFoe: false })
                  }}
                  onInspectFoe={() => {
                    soundEngine.playClick()
                    setInspectedMon({ mon: foeActive, isFoe: true })
                  }}
                />

                <div className="stance-slot">
                  <StanceAndSynergyBar
                    period={daylight.period}
                    tacticalMode={tacticalMode}
                    themeMode={themeMode}
                    stance={stance}
                    weather={weather}
                    resonance={resonance}
                    onChangeStance={(next) => {
                      soundEngine.playClick()
                      setStance(next)
                    }}
                    onCycleWeather={handleCycleWeather}
                  />
                </div>

                <StadiumViewport
                  daylight={daylight}
                  fieldType={fieldState.type}
                  fieldTurn={fieldState.appliedAtTurn}
                  mirrorPhase={mirrorState.phase}
                  mirrorMoveName={mirrorState.moveId}
                  giantPart={giantState?.target ?? null}
                  giantParts={giantState?.parts ?? []}
                  giantShieldBonus={giantState?.shieldBonus ?? 0}
                  giantArmorHits={giantState?.armorHits ?? 0}
                  giantArmorOpen={giantState?.armorOpen ?? false}
                  giantPreparation={giantState?.preparation ?? 'none'}
                  giantPreparationTurn={giantState?.preparationTurn ?? 0}
                  result={phase === 'VICTORY' ? capturedBall ?? 'victory' : phase === 'DEFEAT' ? 'defeat' : null}
                  playerMon={playerActive}
                  foeMon={foeActive}
                  playerAnim={playerAnim}
                  foeAnim={foeAnim}
                  arenaShake={arenaShake}
                  activeVfx={activeVfx}
                  overheat={overheat}
                  focusBlast={focusBlast}
                  dragonPulse={dragonPulse}
                  dragonDance={dragonDance}
                  dragonDanceAura={showDragonDanceAura}
                  floatingTexts={floatingTexts}
                  playerHasRocks={playerHasRocks}
                  foeHasRocks={foeHasRocks}
                  overdriveActive={overdriveActive}
                  weather={weather}
                  shieldBreakBanner={shieldBreakBanner}
                  vfxEvents={vfxEvents}
                  tacticalMode={tacticalMode}
                  actsFirst={playerActsFirst}
                  regionId={currentRegion.id}
                  isRpgBattle={isRpgBattle}
                  comboPulse={comboPulse}
                />
                {giantState && giantState.parts.length > 1 && (
                  <div
                    className="giant-part-bar"
                    role="group"
                    aria-label="Dev hedefi seç"
                    data-giant-target={giantState.target}
                  >
                    {giantState.parts.map((part) => (
                      <button
                        key={part}
                        type="button"
                        className="giant-part-btn"
                        data-giant-part-btn={part}
                        aria-pressed={giantState.target === part}
                        disabled={phase !== 'IDLE'}
                        title={GIANT_PARTS[part].result}
                        onClick={() => {
                          soundEngine.playClick()
                          setGiantState((prev) => (prev ? { ...prev, target: part } : prev))
                        }}
                      >
                        <span className="giant-part-label">{GIANT_PARTS[part].label}</span>
                        <span className="giant-part-hint">{GIANT_PARTS[part].hint}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <MoveDeck
                moves={battleMoves}
                skillRanks={playerActive.skillRanks}
                mirrorEligibleIds={mirrorEligibleIds}
                mirrorActive={mirrorOn && mirrorState.phase !== 'idle'}
                movePreviews={movePreviews}
                foeTypes={foeActive.types}
                disabled={phase !== 'IDLE'}
                phase={phase}
                firstTurn={turn === 1}
                promptText={promptText}
                switchMode={switchMode}
                tacticalMode={tacticalMode}
                themeMode={themeMode}
                timeline={tacticalMode && phase !== 'VICTORY' && phase !== 'DEFEAT' && (
                  <ChronoTimelineBar
                    slots={timelineSlots}
                    tacticalMode={tacticalMode}
                    themeMode={themeMode}
                    resolvedIndex={phase === 'ANIMATING' ? resolvedIndex : 0}
                  />
                )}
                overdriveCharge={overdriveCharge}
                overdriveActive={overdriveActive}
                alreadyAwakened={playerActive.awakened}
                megaPreview={megaPreview}
                megaPreviewOpen={megaPreviewOpen}
                onPreviewStart={() => setMegaPreviewOpen(true)}
                onPreviewEnd={() => setMegaPreviewOpen(false)}
                canCatchWild={isRpgBattle && rpgEncounter?.kind === 'wild'}
                isRpgBattle={isRpgBattle}
                onHoverMove={(index) => {
                  if (index !== null && index >= 0 && index !== hoveredMoveIdx) soundEngine.playHover()
                  setHoveredMoveIdx(index)
                }}
                onUseMove={handleUseMove}
                onInspectMove={(move) => {
                  soundEngine.playClick()
                  setInspectedMove(move)
                }}
                onToggleSwitch={() => {
                  soundEngine.playClick()
                  setSwitchMode((prev) => !prev)
                }}
                onOpenBattleBag={() => setBagModalMode('battle-catch')}
                catchResult={capturedBall && isRpgBattle && phase === 'VICTORY' ? {
                  mon: foeActive, inParty: rpgParty.some(m => m.uid === foeActive.uid), summary: catchSummary,
                } : undefined}
                onCompareCatch={catchPartner ? () => {
                  setCompareCatch(true)
                  setPokedexOpen(true)
                } : undefined}
                onRun={leaveBattle}
                onReplay={() => setReplayOpen(true)}
                onEndAction={isRpgBattle ? leaveBattle : () => startNewBattle(playerTemplates, opponent, difficulty, [], null)}
                onTriggerOverdrive={handleTriggerAwaken}
              />
            </main>

            <div className={`battle-side${choosingTeam ? ' show-team' : logOpen ? ' show-log' : ''}`}>
              <button className="side-backdrop" aria-label="Kapat" onClick={dismissSide} />
              <div className="battle-panels">
                {phase !== 'FORCE_SWITCH' && (
                  <button className="side-close" onClick={dismissSide} aria-label="Paneli kapat"><X size={18} /></button>
                )}
                <TeamRosterPanel
                  team={playerTeam}
                  activeIndex={playerActiveIndex}
                  switchMode={choosingTeam}
                  disabled={phase === 'ANIMATING' || phase === 'VICTORY' || phase === 'DEFEAT'}
                  themeMode={themeMode}
                  onSelectSwitch={handleSwitchPokemon}
                />

                <BattleLogPanel
                  foeTeam={foeTeam}
                  foeActiveIndex={foeActiveIndex}
                  logOpen={logOpen && !choosingTeam}
                  logs={logs}
                  themeMode={themeMode}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Global Shared Modals */}
      {replayOpen && <BattleReplay logs={logs} onClose={() => setReplayOpen(false)} />}
      <MoveInfoModal
        move={inspectedMove}
        moves={battleMoves}
        rank={inspectedMove ? playerActive?.skillRanks?.[inspectedMove.id] : undefined}
        preview={movePreviews[battleMoves.findIndex(m => m.id === inspectedMove?.id)]}
        onClose={() => setInspectedMove(null)}
      />
      <PokemonInfoModal
        mon={inspectedMon?.mon || null}
        isFoe={Boolean(inspectedMon?.isFoe)}
        onClose={() => setInspectedMon(null)}
      />
      <GameSettings
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        themeMode={themeMode}
        onToggleThemeMode={toggleTheme}
        volumes={volumes}
        onChangeVolume={handleChangeVolume}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        vfxQuality={vfxQuality}
        onCycleVfxQuality={handleCycleVfxQuality}
        snapshots={snapshots}
        onRestoreSnapshot={handleRestoreSnapshot}
        onExportSave={handleExportSave}
        onImportSave={handleImportSave}
      />
      <SettingsGachaModal
        open={arenaOpen}
        gameMode={gameMode}
        onChangeGameMode={setGameMode}
        onStartGauntlet={handleStartGauntlet}
        onResetMatch={() => {
          setArenaOpen(false)
          startNewBattle()
        }}
        difficulty={difficulty}
        selectedOpponentId={opponent.id}
        crystals={inventory.evoCrystal}
        gold={inventory.gold}
        onSpendGacha={(cost) =>
          setInventory((inv) =>
            cost.kind === 'crystal'
              ? { ...inv, evoCrystal: Math.max(0, inv.evoCrystal - cost.amount) }
              : { ...inv, gold: Math.max(0, inv.gold - cost.amount) },
          )
        }
        onClose={() => setArenaOpen(false)}
        onStartCustomBattle={(team, opp, diff) => startNewBattle(team, opp, diff, [], null)}
      />
      <PokedexModal
        open={pokedexOpen}
        party={rpgParty}
        pcBox={pcBox}
        compareUid={compareCatch ? foeActive.uid : inspectedRpgUid}
        comparePartnerUid={compareCatch ? catchPartner?.uid : undefined}
        currentPlayerTeam={playerTemplates}
        currentOpponentTeam={opponent.team}
        discoveryMap={pokedexDiscovery}
        isRpgMode={screen === 'map' || screen === 'rpg-battle'}
        onClose={closePokedex}
        onApplyTeams={(nextPlayer, nextFoe) => {
          setInspectedRpgUid(null)
          const customOpponent: OpponentPreset = {
            id: 'custom',
            name: 'Custom Challenger',
            title: 'Full Pokédex Arena',
            quote: 'Challenger: "Let us battle with our custom Pokédex squads!"',
            avatarType: 'cynthia',
            defaultDifficulty: difficulty,
            team: nextFoe,
          }
          startNewBattle(nextPlayer, customOpponent, difficulty, [], null)
        }}
      />
      <GauntletDraftModal
        open={gauntletDraftOpen}
        round={gauntletRound || 1}
        activeRelics={gauntletRelics}
        onSelectRelic={handleSelectGauntletRelic}
        onClose={() => setGauntletDraftOpen(false)}
      />
      <BagAndShopModal
        open={bagModalMode !== null}
        mode={bagModalMode || 'bag'}
        inventory={inventory}
        party={screen === 'rpg-battle' ? playerTeam : rpgParty}
        wildTarget={isRpgBattle && rpgEncounter?.kind === 'wild' ? foeActive : null}
        onClose={() => setBagModalMode(null)}
        onUseHealingItem={handleUseHealingItem}
        onThrowBall={handleThrowPokeball}
        onBuyItem={handleBuyItem}
      />
      <PokemonInspectorModal
        key={inspectedRpgUid}
        mon={inspectedRpgMon}
        onCompare={() => setPokedexOpen(true)}
        skillShards={inventory.skillShard}
        evoCrystals={inventory.evoCrystal}
        onClose={() => setInspectedRpgUid(null)}
        onUpgradeSkill={handleUpgradeSkill}
        onSwapMoveFromPool={handleSwapMoveFromPool}
        onChangeAbility={handleChangeAbility}
        onChangeItem={handleChangeItem}
        onTriggerEvolution={handleTriggerManualEvolution}
      />
      <EvolutionModal
        fromMon={evoCeremony?.from || null}
        toMon={evoCeremony?.to || null}
        onClose={() => setEvoCeremony(null)}
      />
      <EvolutionCostModal
        mon={evoCost?.mon ?? null}
        crystals={inventory.evoCrystal}
        targets={evoCost?.options ?? []}
        onConfirm={handleConfirmEvolutionCost}
        onClose={() => setEvoCost(null)}
      />
      <EvolutionChoiceModal
        mon={evoChoice?.mon ?? null}
        options={evoChoice?.options ?? []}
        onConfirm={handleConfirmEvolution}
        onClose={() => setEvoChoice(null)}
      />
      <LevelUpSummary entries={levelUpSummary ?? []} onClose={() => setLevelUpSummary(null)} />
      <GameGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  )
}

export default App
