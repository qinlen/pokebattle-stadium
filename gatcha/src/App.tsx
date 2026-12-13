import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Award, X } from 'lucide-react'
import { BagAndShopModal } from './components/BagAndShopModal'
import { BattleLogPanel } from './components/BattleLogPanel'
import { FAINT_MS } from './components/BattlePresence'
import { ChronoTimelineBar } from './components/ChronoTimelineBar'
import { LevelUpSummary, levelUpEntry, type LevelUpEntry } from './components/LevelUpSummary'
import { DRAGON_DANCE_BOOST_MS, type DragonDanceCast } from './components/DragonDance'
import { DRAGON_PULSE_CONTACT_MS, type DragonPulseCast } from './components/DragonPulse'
import { EvolutionModal } from './components/EvolutionModal'
import { FOCUS_BLAST_CONTACT_MS, type FocusBlastCast } from './components/FocusBlast'
import { GameGuideModal } from './components/GameGuideModal'
import { GauntletDraftModal } from './components/GauntletDraftModal'
import { MoveInfoModal, PokemonInfoModal, SettingsGachaModal } from './components/InfoModal'
import { MoveDeck } from './components/MoveDeck'
import { MOVE_CONTACT_MS, type MoveCast } from './components/MoveEffect'
import { OVERHEAT_AFTERGLOW_MS, OVERHEAT_CONTACT_MS, type OverheatCast } from './components/Overheat'
import { OverworldMapView } from './components/OverworldMapView'
import { PokedexModal } from './components/PokedexModal'
import { PokemonInspectorModal } from './components/PokemonInspectorModal'
import { StadiumViewport } from './components/StadiumViewport'
import { StarterLabModal } from './components/StarterLabModal'
import { TeamRosterPanel } from './components/TeamRosterPanel'
import { ActiveHudRow, MatchupHeaderBar, TopUtilityBar } from './components/TopBattleHeader'
import {
  FULL_POKEDEX,
  createPokemonAtLevel,
  evolvePokemonInstance,
  getAbilityDefinition,
  getMoveById,
  rollRandomTeam,
  statsAtLevel,
  struggle,
  swapLearnedMove,
} from './data/fullPokedexDb'
import { rollWildPokemonForRegion } from './data/encounters'
import { ivQuality } from './utils/pokemonStats'
import { CRYSTAL_EARLY_LEVELS, benchShareFor, levelAfterBattle, restoreProgression, trainerGold, wildGold } from './utils/progression'
import { changeStages, rankedMove, STAGE_LIMIT, statusNames } from './utils/moveRules'
import {
  DEFAULT_PLAYER_TEAM,
  ITEMS,
  OPPONENT_PRESETS,
  instantiateTeam,
} from './data/pokemonData'
import { isWalkableTile, sanitizePlayerPos, WORLD_REGIONS } from './data/worldMaps'
import {
  BallType,
  BattlePhase,
  BotDifficulty,
  FloatingText,
  GameMode,
  LogEntry,
  MoveInstance,
  OpponentPreset,
  PokemonInstance,
  PokemonTemplate,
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
  calculateDamage,
  computeTimelineSlots,
  resolveMoveEffects,
  getEffectiveStat,
  getVfxForMove,
  pickBotMove,
  previewMoveOutcome,
  resolveAwakeningForm,
} from './utils/battleEngine'
import { soundEngine } from './utils/soundEngine'

const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms))
const BETWEEN_ATTACKS_MS = 450
const CHARMANDER_FORMS = new Set(['charmander', 'charmeleon', 'charizard', 'charizardmegax', 'charizardmegay'])
const SAVE_KEY = 'pokebattle_rpg_save_v3'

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
  const entries: LogEntry[] = [
    {
      id: 'init-1',
      turn: 1,
      side: 'system',
      kind: 'narrative',
      text: `${opponent.name} savaşmak istiyor!`,
    },
    {
      id: 'init-2',
      turn: 1,
      side: 'system',
      kind: 'narrative',
      text: opponent.quote,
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
      text: foeLead.shiny ? `✦ Shiny ${foeLead.name} · Lv.${foeLead.level} · IV %${ivQuality(foeLead.ivs).percent}` : `${opponent.name}, ${foeLead.name} çıkardı!`,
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
  return entries
}

interface PersistedRpg {
  trainerName: string
  regionId: string
  playerPos: { x: number; y: number }
  party: PokemonInstance[]
  pcBox: PokemonInstance[]
  badges: string[]
  defeatedNpcIds: string[]
  inventory: InventoryState
  pokedex: Record<string, PokedexDiscoveryStatus>
}

function loadSavedRpg(): PersistedRpg | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as PersistedRpg
    if (!parsed.party || parsed.party.length === 0) return null
    return { ...parsed, party: parsed.party.map(restoreProgression), pcBox: (parsed.pcBox ?? []).map(restoreProgression) }
  } catch {
    return null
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
  const saved = useMemo(() => loadSavedRpg(), [])

  // Top-level screen state: starts in Starter Lab unless saved RPG exists
  const [screen, setScreen] = useState<AppScreen>(() => (saved ? 'map' : 'starter'))

  // RPG Campaign Persistent State
  const [trainerName, setTrainerName] = useState(saved?.trainerName || 'TheCzechGod')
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
  const [mapBanner, setMapBanner] = useState(
    'Vahşi Pokémon bulmak için çimenlerde gez veya NPC ve Bölge Boss’larına meydan oku!',
  )
  const [rpgEncounter, setRpgEncounter] = useState<RpgEncounterContext | null>(null)
  const participants = useRef(new Set<string>())
  const [bagModalMode, setBagModalMode] = useState<'bag' | 'shop' | 'battle-catch' | null>(null)
  const [inspectedRpgUid, setInspectedRpgUid] = useState<string | null>(null)
  const [guideOpen, setGuideOpen] = useState(false)
  const [evoCeremony, setEvoCeremony] = useState<{ from: PokemonInstance; to: PokemonInstance } | null>(
    null,
  )
  const [levelUpSummary, setLevelUpSummary] = useState<LevelUpEntry[] | null>(null)

  const currentRegion = useMemo(() => {
    const region = WORLD_REGIONS.find(r => r.id === currentRegionId) ?? WORLD_REGIONS[0]
    if (region.order === WORLD_REGIONS.length && badges.includes(region.badgeId)) {
      return { ...region, levelRange: [region.levelRange[0], 100] as [number, number] }
    }
    return region
  }, [currentRegionId, badges])

  // Persist RPG Save automatically
  useEffect(() => {
    if (rpgParty.length === 0) return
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
    }
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload))
    } catch {
      // ignore storage quota
    }
  }, [
    badges,
    currentRegionId,
    defeatedNpcIds,
    inventory,
    pcBox,
    playerPos,
    pokedexDiscovery,
    rpgParty,
    trainerName,
  ])

  // Battle Arena State
  const [difficulty, setDifficulty] = useState<BotDifficulty>('Easy')
  const [gameMode, setGameMode] = useState<GameMode>('tactical')
  const [themeMode, setThemeMode] = useState<ThemeMode>('pastel')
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
  const [switchMode, setSwitchMode] = useState(false)
  const [logOpen, setLogOpen] = useState(false)
  const [promptText, setPromptText] = useState('Rayquaza ne yapacak?')
  const [logs, setLogs] = useState<LogEntry[]>(() => {
    const p = instantiateTeam(DEFAULT_PLAYER_TEAM, false)
    const f = instantiateTeam(OPPONENT_PRESETS[0].team, true)
    return createInitialLogs(p[0], f[0], OPPONENT_PRESETS[0])
  })

  // Tactical 2.0 States
  const [stance, setStance] = useState<StanceType>('assault')
  const [weather, setWeather] = useState<WeatherBiome>('clear')
  const battleWeather = useRef(weather)
  useEffect(() => { battleWeather.current = weather }, [weather])
  const [resonance, setResonance] = useState<ResonanceState>({ lastType: null, comboCount: 0 })
  const [hoveredMoveIdx, setHoveredMoveIdx] = useState<number | null>(null)
  const [shieldBreakBanner, setShieldBreakBanner] = useState(false)

  // Gauntlet Mode
  const [gauntletRound, setGauntletRound] = useState<number | null>(null)
  const [gauntletRelics, setGauntletRelics] = useState<RelicDefinition[]>([])
  const [gauntletDraftOpen, setGauntletDraftOpen] = useState(false)

  // Stadium VFX states
  const [playerAnim, setPlayerAnim] = useState<'idle' | 'lunge' | 'hit' | 'enter'>('idle')
  const [foeAnim, setFoeAnim] = useState<'idle' | 'lunge' | 'hit' | 'enter'>('idle')
  const [arenaShake, setArenaShake] = useState(false)
  const [activeVfx, setActiveVfx] = useState<MoveCast | null>(null)
  const [overheat, setOverheat] = useState<OverheatCast | null>(null)
  const [focusBlast, setFocusBlast] = useState<FocusBlastCast | null>(null)
  const [dragonPulse, setDragonPulse] = useState<DragonPulseCast | null>(null)
  const [dragonDance, setDragonDance] = useState<DragonDanceCast | null>(null)
  const [dragonDanceAura, setDragonDanceAura] = useState<{ casterUid: string; atk: boolean; spe: boolean } | null>(null)
  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([])

  // Hazards & Overdrive
  // Both actions of a turn must see traps placed or cleared by the first action.
  const rocks = useRef({ player: false, foe: false })
  const { player: playerHasRocks, foe: foeHasRocks } = rocks.current
  const [overdriveCharge, setOverdriveCharge] = useState(0)
  const [overdriveActive, setOverdriveActive] = useState(false)

  // Timer & Audio
  const [secondsLeft, setSecondsLeft] = useState(18)
  const [timerPaused, setTimerPaused] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(true)

  // Modals
  const [inspectedMove, setInspectedMove] = useState<MoveInstance | null>(null)
  const [inspectedMon, setInspectedMon] = useState<{ mon: PokemonInstance; isFoe: boolean } | null>(
    null,
  )
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [pokedexOpen, setPokedexOpen] = useState(false)

  const busyRef = useRef(false)
  const tacticalMode = gameMode === 'tactical'
  const relicIds = useMemo(() => screen === 'free-arena' && gauntletRound !== null
    ? gauntletRelics.map(r => r.id) : [], [gauntletRelics, gauntletRound, screen])
  const isRpgBattle = screen === 'rpg-battle'

  const playerActive = playerTeam[playerActiveIndex] || playerTeam[0]
  const battleMoves = useMemo(() => playerActive?.moves.some(m => m.pp > 0) ? playerActive.moves : [struggle], [playerActive])
  const foeActive = foeTeam[foeActiveIndex] || foeTeam[0]
  const playerUid = playerActive?.uid
  const hasAttackBoost = (playerActive?.stages.atk ?? 0) > 0 || (playerActive?.stages.spa ?? 0) > 0
  const hasSpeedBoost = (playerActive?.stages.spe ?? 0) > 0
  const canKeepAura = Boolean(playerActive && !playerActive.fainted && (isRpgBattle || screen === 'free-arena') &&
    phase !== 'VICTORY' && phase !== 'DEFEAT')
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
  }, [canKeepAura, playerUid, hasAttackBoost, hasSpeedBoost])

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
    const pSpe = getEffectiveStat(
      playerActive,
      'spe',
      tacticalMode ? stance : undefined,
      relicIds.includes('chronoGear'),
    )
    const fSpe = getEffectiveStat(foeActive, 'spe')
    const hoverPri = hoveredMoveIdx !== null ? battleMoves[hoveredMoveIdx]?.priority || 0 : 0
    if (hoverPri !== 0) return hoverPri > 0
    return pSpe >= fSpe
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

  const appendLog = useCallback((entry: Omit<LogEntry, 'id'>) => {
    setLogs((prev) => [
      ...prev,
      { ...entry, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}` },
    ])
  }, [])

  const spawnFloatingText = useCallback(
    (side: 'player' | 'foe', text: string, tone: FloatingText['tone'], subtext?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
      setFloatingTexts((prev) => [...prev, { id, side, text, tone, subtext }])
      setTimeout(() => {
        setFloatingTexts((prev) => prev.filter((item) => item.id !== id))
      }, 1300)
    },
    [],
  )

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
      const usableParty = rpgParty.map((m) => ({
        ...m,
        stages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
        shield: 3,
        maxShield: 3,
        brokenTurns: 0,
        awakened: false,
      }))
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
      setTimeout(() => {
        setPlayerAnim('idle')
        setFoeAnim('idle')
      }, 480)
    },
    [currentRegion.biomeWeather, markPokedex, rpgParty],
  )

  const triggerWildEncounter = useCallback(
    (isShrine = false) => {
      if (rpgParty.every((m) => m.fainted || m.currentHp <= 0)) {
        setMapBanner('Tüm Pokémon’ların bayıldı! Önce Kampta şifa al...')
        return
      }
      const teamLevel = Math.max(...rpgParty.filter(m => !m.fainted).map(m => m.level))
      const wild = rollWildPokemonForRegion(currentRegion, isShrine, teamLevel)
      const wildPreset: OpponentPreset = {
        id: `wild-${wild.speciesId}`,
        name: `Vahşi ${wild.shiny ? 'Shiny ' : ''}${wild.name}`,
        title: currentRegion.name,
        quote: wild.shiny
          ? `✦ Shiny ${wild.name} belirdi! ${ivQuality(wild.ivs).perfect} statı 31/31.`
          : `${currentRegion.name} bölgesinde vahşi bir ${wild.name} (Lv.${wild.level}) belirdi!`,
        avatarType: 'rick',
        defaultDifficulty: 'Easy',
        team: [],
      }
      startRpgEncounter(
        {
          kind: 'wild',
          regionId: currentRegion.id,
          regionName: currentRegion.name,
          rewardGold: wildGold(wild, teamLevel),
        },
        [wild],
        wildPreset,
        'Easy',
      )
    },
    [currentRegion, rpgParty, startRpgEncounter],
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
          rewardGold: trainerGold(npc.rewardGold, rematch),
          rewardBadge: rematch ? undefined : npc.rewardBadge,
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
      const nx = playerPos.x + dx
      const ny = playerPos.y + dy
      if (nx < 0 || ny < 0 || nx >= currentRegion.width || ny >= currentRegion.height) return
      const tile = currentRegion.tiles[ny][nx]
      if (!isWalkableTile(tile)) return

      const npc = currentRegion.npcs.find((n) => n.x === nx && n.y === ny)
      if (npc) {
        handleChallengeNpc(npc)
        return
      }

      setPlayerPos({ x: nx, y: ny })

      if (tile === 'heal') {
        handleHealParty()
      } else if (tile === 'shop') {
        setBagModalMode('shop')
      } else if (tile === 'portal') {
        const boss = currentRegion.npcs.find((n) => n.role === 'boss')
        if (boss && !defeatedNpcIds.includes(boss.id)) {
          setMapBanner(`Geçit mühürlü! ${currentRegion.badgeName} kazanmak için önce ${boss.name}’i yenmelisin.`)
        } else {
          const nextReg = WORLD_REGIONS.find((r) => r.order === currentRegion.order + 1)
          if (nextReg) {
            setCurrentRegionId(nextReg.id)
            setPlayerPos(nextReg.spawn)
            setMapBanner(`${nextReg.name} bölgesine girildi! Vahşi Lv.${nextReg.levelRange[0]}–${nextReg.levelRange[1]}`)
            soundEngine.playSendOut()
          }
        }
      } else if (tile === 'shrine') {
        if (Math.random() < 0.65) triggerWildEncounter(true)
        else setMapBanner('Nadir Sunak efsanevi bir enerjiyle parlıyor...')
      } else if (tile === 'grass' || tile === 'crystal') {
        if (Math.random() < 0.28) {
          triggerWildEncounter(false)
        }
      }
    },
    [
      currentRegion,
      defeatedNpcIds,
      handleChallengeNpc,
      handleHealParty,
      playerPos.x,
      playerPos.y,
      triggerWildEncounter,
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
      setLevelUpSummary(levelUps)
    }

    const { npcId, rewardBadge } = encounter
    const gold = caught ? 0 : encounter.rewardGold
    if (npcId && !encounter.rematch) setDefeatedNpcIds(ids => [...ids, npcId])
    if (rewardBadge) setBadges(ids => [...ids, rewardBadge.id])
    if (gold || rewardBadge) {
      setInventory(inv => ({ ...inv, gold: inv.gold + gold,
        skillShard: inv.skillShard + (rewardBadge ? 2 : 0), evoCrystal: inv.evoCrystal + (rewardBadge ? 1 : 0) }))
    }
    setPlayerTeam(party)
    setRpgParty(party)
    const rewards = results.flatMap(({ pokemon, gained }) => gained ? [`${pokemon.name} +${gained} XP`] : [])
    if (gold) rewards.unshift(`+${gold} Altın`)
    if (rewardBadge) changes.push(rewardBadge.name, '+2 Skill Shard', '+1 Evo Crystal')
    const summary = [...changes, ...rewards].join(' · ')
    setMapBanner(summary)
    return { party, summary }
  }, [badges.length, markPokedex, rpgParty])

  // Throw Pokéball in Wild RPG Battle
  const handleThrowPokeball = useCallback(
    async (ball: BallType) => {
      if (busyRef.current || !isRpgBattle || rpgEncounter?.kind !== 'wild') return
      if (inventory[ball] <= 0) return

      busyRef.current = true
      setBagModalMode(null)
      setPhase('ANIMATING')
      setInventory((inv) => ({ ...inv, [ball]: Math.max(0, inv[ball] - 1) }))

      const target = foeTeam[foeActiveIndex]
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
        soundEngine.playVictory()
        setCapturedBall(ball)
        markPokedex(target.speciesId, 'caught')

        const capturedMon: PokemonInstance = {
          ...target,
          seeded: false, flinched: false, hasActed: false,
          caughtBall: ball,
          caughtBiome: rpgEncounter.regionName,
          stages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
          shield: 3,
          brokenTurns: 0,
        }

        const { party, summary } = awardBattle(playerTeam, [target], rpgEncounter, true)
        if (party.length < 4) setRpgParty([...party, capturedMon])
        else setPcBox(box => [...box, capturedMon])
        const quality = ivQuality(capturedMon.ivs)
        const message = [`${target.shiny ? '✦ Shiny ' : ''}${target.name} yakalandı! IV %${quality.percent} · ${quality.label}`,
          target.shiny && `${quality.perfect} stat 31/31`,
          party.length < 4 ? 'Takıma eklendi' : 'PC kutusuna gönderildi', summary].filter(Boolean).join(' · ')
        setMapBanner(message)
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

      const foeMove = pickBotMove(target, playerTeam[playerActiveIndex], 'Easy', playerHasRocks)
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
      foeActiveIndex,
      foeTeam,
      inventory,
      isRpgBattle,
      markPokedex,
      playerActive.name,
      playerActive.speciesId,
      playerActiveIndex,
      playerHasRocks,
      playerTeam,
      resonance.lastType,
      rpgEncounter,
      stance,
      tacticalMode,
      weather,
      awardBattle,
      spawnFloatingText,
      turn,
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

  const handleTriggerManualEvolution = (monUid: string) => {
    const target = rpgParty.find((m) => m.uid === monUid) || pcBox.find((m) => m.uid === monUid)
    if (!target) return
    const byLevel = Boolean(target.evoLevel && target.level >= target.evoLevel)
    if (!byLevel && (inventory.evoCrystal <= 0 || !target.evoLevel || target.level + CRYSTAL_EARLY_LEVELS < target.evoLevel)) return

    const evolved = evolvePokemonInstance(target)
    if (!evolved) return

    if (!byLevel) {
      setInventory((inv) => ({ ...inv, evoCrystal: Math.max(0, inv.evoCrystal - 1) }))
    }
    soundEngine.playVictory()
    markPokedex(evolved.speciesId, 'caught')
    setRpgParty((p) => p.map((m) => (m.uid === monUid ? evolved : m)))
    setPcBox((b) => b.map((m) => (m.uid === monUid ? evolved : m)))
    setInspectedRpgUid(null)
    setEvoCeremony({ from: target, to: evolved })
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
    [difficulty, gauntletRelics, opponent, playerTemplates],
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
    soundEngine.playSendOut()
    const current = playerTeam[playerActiveIndex]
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
    overdriveActive,
    overdriveCharge,
    phase,
    playerActiveIndex,
    playerTeam,
    spawnFloatingText,
    turn,
  ])

  const executeSingleAttack = async (
    attackerSide: 'player' | 'foe',
    move: MoveInstance,
    pTeam: PokemonInstance[],
    fTeam: PokemonInstance[],
    pIdx: number,
    fIdx: number,
    currentTurn: number,
    useOverdrive: boolean,
    fieldType: ResonanceState['lastType'],
    actsFirst = false,
  ): Promise<{
    pTeam: PokemonInstance[]
    fTeam: PokemonInstance[]
    defenderFainted: boolean
    attackerFainted: boolean
    nextFieldType: ResonanceState['lastType']
    triggeredReaction: boolean
    overheatEndsAt?: number
  }> => {
    const attacker = attackerSide === 'player' ? pTeam[pIdx] : fTeam[fIdx]
    const defender = attackerSide === 'player' ? fTeam[fIdx] : pTeam[pIdx]
    const defSide = attackerSide === 'player' ? 'foe' : 'player'

    if (attacker.fainted || defender.fainted) {
      return {
        pTeam,
        fTeam,
        defenderFainted: defender.fainted,
        attackerFainted: attacker.fainted,
        nextFieldType: fieldType,
        triggeredReaction: false,
      }
    }

    const incapacitated = attacker.status === 'FRZ' || (attacker.status === 'SLP' && !['sleeptalk', 'snore'].includes(move.id))
    if (attacker.flinched || incapacitated) {
      const reason = attacker.flinched ? 'İrkildi' : attacker.status === 'SLP' ? 'Uyuyor' : 'Dondu'
      const ready: PokemonInstance = { ...attacker, hasActed: true, flinched: false, status: incapacitated ? 'none' : attacker.status }
      if (attackerSide === 'player') {
        pTeam = pTeam.map((m, i) => i === pIdx ? ready : m)
        setPlayerTeam(pTeam)
      } else {
        fTeam = fTeam.map((m, i) => i === fIdx ? ready : m)
        setFoeTeam(fTeam)
      }
      spawnFloatingText(attackerSide, reason, 'resisted')
      appendLog({ turn: currentTurn, side: attackerSide === 'player' ? 'you' : 'foe', kind: 'status',
        text: `${attacker.name} · ${reason}, bu tur hamle yapamadı.` })
      await sleep(380)
      return { pTeam, fTeam, defenderFainted: false, attackerFainted: false, nextFieldType: fieldType, triggeredReaction: false }
    }

    const nextAttackerMoves = attacker.moves.map((m) =>
      m.id === move.id ? { ...m, pp: Math.max(0, m.pp - 1) } : m,
    )
    const updatedAttacker: PokemonInstance = { ...attacker, moves: nextAttackerMoves, hasActed: true,
      status: attacker.status === 'SLP' ? 'none' : attacker.status }
    if (attackerSide === 'player') {
      pTeam = pTeam.map((m, i) => (i === pIdx ? updatedAttacker : m))
      setPlayerTeam(pTeam)
    } else {
      fTeam = fTeam.map((m, i) => (i === fIdx ? updatedAttacker : m))
      setFoeTeam(fTeam)
    }

    setPromptText(`${attacker.name}, ${move.name} kullandı!`)
    appendLog({
      turn: currentTurn,
      side: attackerSide === 'player' ? 'you' : 'foe',
      kind: 'move',
      actorName: attacker.name,
      actorSpeciesId: attacker.speciesId,
      actorShiny: attacker.shiny,
      text: `${attacker.name}, ${move.name} kullandı!`,
    })

    soundEngine.playMove(move.type, move.category === 'Status')
    const result = calculateDamage(attacker, defender, move, {
      tacticalMode,
      attackerStance: attackerSide === 'player' ? stance : undefined,
      defenderStance: defSide === 'player' ? stance : undefined,
      weather: battleWeather.current,
      lastFieldType: fieldType,
      overdriveActive: attackerSide === 'player' && useOverdrive,
      relicIds: attackerSide === 'player' ? relicIds : [],
      defenderHasMatrix: defSide === 'player' && relicIds.includes('aegisMatrix'),
    })
    const moveId = move.id.toLowerCase()
    const isOverheat = attackerSide === 'player' && moveId === 'overheat' && CHARMANDER_FORMS.has(attacker.speciesId)
    const isFocusBlast = attackerSide === 'player' && moveId === 'focusblast'
    const isDragonPulse = attackerSide === 'player' && moveId === 'dragonpulse'
    const projectileResult = move.category === 'Status' ? null : result
    const projectile = projectileResult ? {
      startedAt: performance.now(),
      seed: (currentTurn * 73 + defender.dexNumber * 17) % 1024,
      willHit: !projectileResult.missed && projectileResult.effectiveness > 0 && projectileResult.damage > 0,
      targetUid: defender.uid,
    } : null
    const overheatCast = isOverheat ? projectile : null
    const focusCast = isFocusBlast && projectile ? { ...projectile, missed: projectileResult?.missed ?? false } : null
    const dragonCast = isDragonPulse && projectile ? { ...projectile, missed: projectileResult?.missed ?? false } : null
    const danceCast: DragonDanceCast | null = attackerSide === 'player' && moveId === 'dragondance' ? {
      startedAt: performance.now(),
      casterUid: attacker.uid,
      seed: (currentTurn * 73 + attacker.dexNumber * 17) % 1024,
    } : null

    let contactMs = MOVE_CONTACT_MS
    let cast: MoveCast | null = null
    if (overheatCast) {
      setOverheat(overheatCast)
      contactMs = OVERHEAT_CONTACT_MS
    } else if (focusCast) {
      setFocusBlast(focusCast)
      contactMs = FOCUS_BLAST_CONTACT_MS
    } else if (dragonCast) {
      setDragonPulse(dragonCast)
      contactMs = DRAGON_PULSE_CONTACT_MS
    } else if (danceCast) {
      setDragonDance(danceCast)
      contactMs = DRAGON_DANCE_BOOST_MS
    } else {
      cast = {
        move, attackerSide, casterUid: attacker.uid, targetUid: defender.uid,
        startedAt: performance.now(), seed: currentTurn * 73 + attacker.dexNumber * 17,
        willHit: projectile?.willHit ?? (!result.missed && result.effectiveness > 0), missed: result.missed,
      }
      if (move.category !== 'Status') {
        if (attackerSide === 'player') setPlayerAnim('lunge')
        else setFoeAnim('lunge')
        const vfx = getVfxForMove(move)
        if (cast.willHit && (vfx === 'earthquake' || vfx === 'explosion')) setArenaShake(true)
      }
    }
    setActiveVfx(cast)

    await sleep(contactMs)
    setPlayerAnim('idle')
    setFoeAnim('idle')
    setArenaShake(false)
    if (cast?.willHit) setActiveVfx({ ...cast, contactAt: performance.now() })

    if (result.missed) {
      spawnFloatingText(defSide, 'ISKALA!', 'resisted')
      appendLog({
        turn: currentTurn,
        side: attackerSide === 'player' ? 'you' : 'foe',
        kind: 'status',
        text: `${attacker.name}’in saldırısı ıskaladı!`,
      })
      await sleep(380)
      return {
        pTeam,
        fTeam,
        defenderFainted: false,
        attackerFainted: false,
        nextFieldType: fieldType,
        triggeredReaction: false,
      }
    }

    if (result.effectiveness === 0) {
      spawnFloatingText(defSide, 'ETKİSİZ', 'resisted')
      appendLog({
        turn: currentTurn,
        side: attackerSide === 'player' ? 'you' : 'foe',
        kind: 'status',
        text: `${defender.name} üzerinde hiç etkisi olmadı...`,
      })
      await sleep(380)
      return {
        pTeam,
        fTeam,
        defenderFainted: false,
        attackerFainted: false,
        nextFieldType: fieldType,
        triggeredReaction: false,
      }
    }

    const applyEffects = (target: PokemonInstance) => {
      const playerAttacks = attackerSide === 'player'
      const { self, foe, selfLabels, foeLabels, setsRocks, clearsRocks, healed, weather: nextWeather } = resolveMoveEffects(
        updatedAttacker, target, move, result, rocks.current[attackerSide], rocks.current[defSide],
        playerAttacks && relicIds.includes('vampiricFang'), actsFirst,
      )
      if (nextWeather) {
        battleWeather.current = nextWeather
        setWeather(nextWeather)
      }
      const logEffect = (text: string) => appendLog({
        turn: currentTurn, side: playerAttacks ? 'you' : 'foe', kind: 'status', text,
      })
      if (setsRocks) {
        rocks.current[defSide] = true
        logEffect(`${foe.name} tarafına kaya tuzağı kuruldu.`)
      }
      if (clearsRocks) {
        rocks.current[attackerSide] = false
        logEffect(`${self.name} kendi tarafındaki kaya tuzağını temizledi.`)
      }
      if (selfLabels.length) {
        spawnFloatingText(attackerSide, selfLabels.join(' · '), self.currentHp < updatedAttacker.currentHp ? 'damage' : 'boost')
        logEffect(`${self.name} · ${selfLabels.join(' · ')}`)
      }
      if (foeLabels.length) {
        if (move.category === 'Status') spawnFloatingText(defSide, foeLabels.join(' · '), 'resisted')
        logEffect(`${foe.name} · ${foeLabels.join(' · ')}`)
      }
      if (healed) {
        spawnFloatingText(attackerSide, `+${healed} HP`, 'heal')
        logEffect(`${self.name} ${healed} HP yeniledi.`)
      }
      if (danceCast && selfLabels.length) {
        setDragonDance({ ...danceCast, boostAt: performance.now() })
        const atk = self.stages.atk > 0 || self.stages.spa > 0
        const spe = self.stages.spe > 0
        setDragonDanceAura(atk || spe ? { casterUid: danceCast.casterUid, atk, spe } : null)
      }
      if (move.category === 'Status' && !setsRocks && !clearsRocks && !healed && !selfLabels.length && !foeLabels.length) {
        const reason = move.statusEffect ? foe.status !== 'none' ? 'Zaten durum etkisi var' : 'Bağışık'
          : move.setsHazard ? 'Tuzak zaten kurulu' : move.healPercent && !move.selfStatChange ? 'Can dolu'
          : move.foeStatChange ? 'Rakibin özellikleri düşürülemedi' : 'Kademe sınırı'
        spawnFloatingText(move.statusEffect || move.foeStatChange ? defSide : attackerSide, reason, 'resisted')
        logEffect(`${move.name} etkisiz kaldı. ${reason}.`)
      }
      pTeam = pTeam.map((m, i) => i === pIdx ? (playerAttacks ? self : foe) : m)
      fTeam = fTeam.map((m, i) => i === fIdx ? (playerAttacks ? foe : self) : m)
      setPlayerTeam(pTeam)
      setFoeTeam(fTeam)
      return self
    }

    if (move.category === 'Status') {
      applyEffects(defender)
      await sleep(340)
      return { pTeam, fTeam, defenderFainted: false, attackerFainted: false,
        nextFieldType: fieldType, triggeredReaction: false }
    }

    const overheatContactAt = overheatCast?.willHit ? performance.now() : undefined
    const overheatEndsAt = overheatContactAt === undefined ? undefined : overheatContactAt + OVERHEAT_AFTERGLOW_MS
    if (overheatCast && overheatContactAt !== undefined) setOverheat({ ...overheatCast, contactAt: overheatContactAt })
    if (focusCast?.willHit) setFocusBlast({ ...focusCast, contactAt: performance.now() })
    if (dragonCast?.willHit) setDragonPulse({ ...dragonCast, contactAt: performance.now() })
    soundEngine.playHit(result.effectiveness)
    if (overheatCast?.willHit) setFoeAnim('hit')

    const newDefHp = Math.max(0, defender.currentHp - result.damage)
    const defFainted = newDefHp <= 0

    let nextShield = defender.shield
    let nextBrokenTurns = defender.brokenTurns
    let triggeredBreak = false
    if (tacticalMode && !defFainted && defender.shield > 0 && result.shieldDamage > 0) {
      nextShield = Math.max(0, defender.shield - result.shieldDamage)
      if (nextShield === 0) {
        nextBrokenTurns = 2
        triggeredBreak = true
      }
    }

    const nextDefender: PokemonInstance = {
      ...defender,
      currentHp: newDefHp,
      fainted: defFainted,
      shield: nextShield,
      brokenTurns: nextBrokenTurns,
      itemConsumed: defender.itemConsumed || result.triggeredSash,
    }

    const dmgLabel = `-${result.damage} HP`
    const subLabel =
      result.reaction
        ? `REZONANS: ${result.reaction.name.toUpperCase()}!`
        : result.effectiveness >= 2
        ? 'SÜPER ETKİLİ!'
        : result.effectiveness < 1
        ? 'Pek etkili değil...'
        : result.isCrit
        ? 'KRİTİK VURUŞ!'
        : undefined
    const tone: FloatingText['tone'] =
      result.reaction || result.effectiveness >= 2
        ? 'super'
        : result.isCrit
        ? 'crit'
        : result.effectiveness < 1
        ? 'resisted'
        : 'damage'

    spawnFloatingText(defSide, dmgLabel, tone, subLabel)

    if (result.reaction) {
      appendLog({
        turn: currentTurn,
        side: attackerSide === 'player' ? 'you' : 'foe',
        kind: 'ability',
        text: `Rezonans · ${result.reaction.name}! ${result.reaction.description}`,
      })
    }

    const effMsg =
      result.effectiveness >= 2
        ? ' Süper etkili!'
        : result.effectiveness < 1
        ? ' Pek etkili değil...'
        : ''
    const critMsg = result.isCrit ? ' Kritik vuruş!' : ''
    appendLog({
      turn: currentTurn,
      side: attackerSide === 'player' ? 'you' : 'foe',
      kind: 'damage',
      actorName: attacker.name,
      actorSpeciesId: attacker.speciesId,
      actorShiny: attacker.shiny,
      text: `${defender.name} ${result.damage} HP kaybetti.${critMsg}${effMsg}`,
    })

    if (triggeredBreak) {
      setShieldBreakBanner(true)
      setArenaShake(true)
      appendLog({
        turn: currentTurn,
        side: attackerSide === 'player' ? 'you' : 'foe',
        kind: 'ability',
        text: `KALKAN KIRILDI! ${defender.name} gelecek turun sonuna kadar %35 fazla hasar alacak.`,
      })
      setTimeout(() => {
        setShieldBreakBanner(false)
        setArenaShake(false)
      }, 900)
    }

    if (result.triggeredSturdy) {
      appendLog({
        turn: currentTurn,
        side: defSide === 'player' ? 'you' : 'foe',
        kind: 'ability',
        text: `${defender.name}, Sturdy sayesinde darbeye dayandı!`,
      })
    } else if (result.triggeredSash) {
      appendLog({
        turn: currentTurn,
        side: defSide === 'player' ? 'you' : 'foe',
        kind: 'ability',
        text: `${defender.name}, Focus Sash sayesinde ayakta kaldı!`,
      })
    }

    let latestAttacker = applyEffects(nextDefender)
    let attackerFainted = latestAttacker.fainted
    if (move.isSelfKO) {
      latestAttacker = { ...latestAttacker, currentHp: 0, fainted: true }
      attackerFainted = true
      if (attackerSide === 'player') {
        pTeam = pTeam.map((m, i) => (i === pIdx ? latestAttacker : m))
        setPlayerTeam(pTeam)
      } else {
        fTeam = fTeam.map((m, i) => (i === fIdx ? latestAttacker : m))
        setFoeTeam(fTeam)
      }
      appendLog({
        turn: currentTurn,
        side: attackerSide === 'player' ? 'you' : 'foe',
        kind: 'status',
        text: `${attacker.name}, ${move.name} kullandıktan sonra bayıldı!`,
      })
    }

    if (defFainted) {
      appendLog({
        turn: currentTurn,
        side: defSide === 'player' ? 'you' : 'foe',
        kind: 'status',
        text: `${defender.name} bayıldı!`,
      })
    }
    if (attackerFainted) await sleep(FAINT_MS)
    else if (defFainted) await sleep(overheatEndsAt === undefined ? 400 : Math.max(400, overheatEndsAt - performance.now()))

    return {
      pTeam,
      fTeam,
      defenderFainted: defFainted,
      attackerFainted,
      nextFieldType: result.reaction ? null : move.type,
      triggeredReaction: Boolean(result.reaction),
      overheatEndsAt,
    }
  }

  const handleFoeReplacement = async (
    fTeam: PokemonInstance[],
    currentTurn: number,
  ): Promise<{ fTeam: PokemonInstance[]; nextFoeIdx: number; allDefeated: boolean }> => {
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

  const applyEndOfTurnEffects = async (
    pTeam: PokemonInstance[],
    fTeam: PokemonInstance[],
    pIdx: number,
    fIdx: number,
    currentTurn: number,
  ) => {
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

  const finishVictory = (currentTurn: number, finalTeam: PokemonInstance[], finalFoeTeam: PokemonInstance[]) => {
    setPhase('VICTORY')
    setRating((r) => r + 24)
    soundEngine.playVictory()

    if (isRpgBattle && rpgEncounter) {
      const { summary } = awardBattle(finalTeam, finalFoeTeam, rpgEncounter)
      const text = `Zafer! ${summary}`
      setPromptText(text)
      appendLog({ turn: currentTurn, side: 'system', kind: 'win', text })
      return
    }

    if (gauntletRound !== null && gauntletRound < 5) {
      setPromptText(`Gauntlet Tur ${gauntletRound}/5 Tamamlandı! Bir Tactical Relic seç!`)
      setTimeout(() => setGauntletDraftOpen(true), 650)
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

  const finishDefeat = (currentTurn: number, finalTeam: PokemonInstance[]) => {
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
      text: `${trainerName} savaşabilecek Pokémon’unu kaybetti!`,
    })
  }

  const handleUseMove = useCallback(
    async (moveIndex: number) => {
      if (busyRef.current || phase !== 'IDLE') return
      const move = battleMoves[moveIndex]
      if (!move || move.pp <= 0) return

      busyRef.current = true
      setSwitchMode(false)
      setHoveredMoveIdx(null)
      setPhase('ANIMATING')

      let pTeam = [...playerTeam]
      let fTeam = [...foeTeam]
      const pIdx = playerActiveIndex
      let fIdx = foeActiveIndex
      const currentTurn = turn
      const useOverdrive = overdriveActive
      let fieldType = resonance.lastType
      let comboCount = resonance.comboCount

      const foeMove = pickBotMove(fTeam[fIdx], pTeam[pIdx], difficulty, playerHasRocks)

      const playerPri = move.priority || 0
      const foePri = foeMove.priority || 0
      const playerSpe = getEffectiveStat(
        pTeam[pIdx],
        'spe',
        tacticalMode ? stance : undefined,
        relicIds.includes('chronoGear'),
      )
      const foeSpe = getEffectiveStat(fTeam[fIdx], 'spe')

      const playerFirst =
        playerPri !== foePri
          ? playerPri > foePri
          : playerSpe !== foeSpe
          ? playerSpe > foeSpe
          : Math.random() >= 0.5

      if (playerFirst) {
        const res1 = await executeSingleAttack(
          'player',
          move,
          pTeam,
          fTeam,
          pIdx,
          fIdx,
          currentTurn,
          useOverdrive,
          fieldType,
          true,
        )
        pTeam = res1.pTeam
        fTeam = res1.fTeam
        fieldType = res1.nextFieldType
        if (res1.triggeredReaction) comboCount += 1

        if (res1.defenderFainted) {
          const rep = await handleFoeReplacement(fTeam, currentTurn)
          fTeam = rep.fTeam
          fIdx = rep.nextFoeIdx
          if (rep.allDefeated) {
            finishVictory(currentTurn, pTeam, fTeam)
            busyRef.current = false
            return
          }
        } else if (!res1.attackerFainted && fTeam[fIdx].brokenTurns < 2) {
          await sleep(res1.overheatEndsAt === undefined
            ? BETWEEN_ATTACKS_MS
            : Math.max(0, res1.overheatEndsAt - performance.now()))
          const res2 = await executeSingleAttack(
            'foe',
            foeMove,
            pTeam,
            fTeam,
            pIdx,
            fIdx,
            currentTurn,
            false,
            fieldType,
          )
          pTeam = res2.pTeam
          fTeam = res2.fTeam
          fieldType = res2.nextFieldType

          if (res2.attackerFainted) {
            const rep = await handleFoeReplacement(fTeam, currentTurn)
            fTeam = rep.fTeam
            fIdx = rep.nextFoeIdx
            if (rep.allDefeated && !res2.defenderFainted) {
              finishVictory(currentTurn, pTeam, fTeam)
              busyRef.current = false
              return
            }
          }
        } else if (fTeam[fIdx].brokenTurns === 2) {
          appendLog({
            turn: currentTurn,
            side: 'foe',
            kind: 'status',
            text: `${fTeam[fIdx].name} KIRILDI ve bu tur hamle yapamıyor!`,
          })
        }
      } else {
        const res1 = await executeSingleAttack(
          'foe',
          foeMove,
          pTeam,
          fTeam,
          pIdx,
          fIdx,
          currentTurn,
          false,
          fieldType,
          true,
        )
        pTeam = res1.pTeam
        fTeam = res1.fTeam
        fieldType = res1.nextFieldType

        if (res1.attackerFainted) {
          const rep = await handleFoeReplacement(fTeam, currentTurn)
          fTeam = rep.fTeam
          fIdx = rep.nextFoeIdx
          if (rep.allDefeated && !res1.defenderFainted) {
            finishVictory(currentTurn, pTeam, fTeam)
            busyRef.current = false
            return
          }
        }

        if (!res1.defenderFainted && !pTeam[pIdx].fainted) {
          if (pTeam[pIdx].brokenTurns === 2) {
            appendLog({
              turn: currentTurn,
              side: 'you',
              kind: 'status',
              text: `${pTeam[pIdx].name} KIRILDI ve bu tur sersemledi!`,
            })
          } else {
            await sleep(BETWEEN_ATTACKS_MS)
            const res2 = await executeSingleAttack(
              'player',
              move,
              pTeam,
              fTeam,
              pIdx,
              fIdx,
              currentTurn,
              useOverdrive,
              fieldType,
            )
            pTeam = res2.pTeam
            fTeam = res2.fTeam
            fieldType = res2.nextFieldType
            if (res2.triggeredReaction) comboCount += 1

            if (res2.defenderFainted) {
              const rep = await handleFoeReplacement(fTeam, currentTurn)
              fTeam = rep.fTeam
              fIdx = rep.nextFoeIdx
              if (rep.allDefeated) {
                finishVictory(currentTurn, pTeam, fTeam)
                busyRef.current = false
                return
              }
            }
          }
        }
      }

      setResonance({ lastType: fieldType, comboCount })
      const eot = await applyEndOfTurnEffects(pTeam, fTeam, pIdx, fIdx, currentTurn)
      pTeam = eot.pTeam
      fTeam = eot.fTeam

      if (fTeam[fIdx].fainted && pTeam.some(mon => !mon.fainted)) {
        const rep = await handleFoeReplacement(fTeam, currentTurn)
        if (rep.allDefeated) {
          finishVictory(currentTurn, pTeam, fTeam)
          busyRef.current = false
          return
        }
      }

      if (useOverdrive) {
        setOverdriveActive(false)
        setOverdriveCharge(0)
      } else {
        setOverdriveCharge((c) => Math.min(3, c + 1))
      }

      if (pTeam[pIdx].fainted) {
        const anyAlive = pTeam.some((m) => !m.fainted)
        if (!anyAlive) {
          finishDefeat(currentTurn, pTeam)
          busyRef.current = false
          return
        }
        setPhase('FORCE_SWITCH')
        setSwitchMode(true)
        setPromptText(`${pTeam[pIdx].name} bayıldı! Göndermek için bir Pokémon seç!`)
        busyRef.current = false
        return
      }

      const nextTurn = currentTurn + 1
      setTurn(nextTurn)
      setSecondsLeft(18)
      setPhase('IDLE')
      setPromptText(`${pTeam[pIdx].name} ne yapacak?`)
      busyRef.current = false
    },
    [
      appendLog,
      awardBattle,
      battleMoves,
      rpgEncounter,
      difficulty,
      foeActiveIndex,
      foeTeam,
      overdriveActive,
      phase,
      playerActive,
      playerActiveIndex,
      playerHasRocks,
      playerTeam,
      relicIds,
      resonance.comboCount,
      resonance.lastType,
      stance,
      tacticalMode,
      weather,
      turn,
    ],
  )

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
        const foeMove = pickBotMove(fTeam[fIdx], pTeam[targetIndex], difficulty, playerHasRocks)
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
          finishDefeat(currentTurn, pTeam)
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
      foeActiveIndex,
      foeTeam,
      overdriveCharge,
      phase,
      playerActiveIndex,
      playerHasRocks,
      playerTeam,
      relicIds,
      resonance.lastType,
      spawnFloatingText,
      stance,
      tacticalMode,
      weather,
      turn,
    ],
  )

  useEffect(() => {
    if ((screen !== 'rpg-battle' && screen !== 'free-arena') || phase !== 'IDLE' || timerPaused) return
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 18 : prev - 1))
    }, 1000)
    return () => clearInterval(interval)
  }, [phase, screen, timerPaused])

  const handleCycleWeather = useCallback(() => {
    soundEngine.playClick()
    const order: WeatherBiome[] = ['clear', 'sun', 'rain', 'sand', 'aether']
    setWeather((w) => order[(order.indexOf(w) + 1) % order.length])
  }, [])

  const handleCycleStance = useCallback(() => {
    soundEngine.playClick()
    const order: StanceType[] = ['assault', 'guard', 'overclock']
    setStance((s) => order[(order.indexOf(s) + 1) % order.length])
  }, [])

  useEffect(() => {
    const onGuideKey = (e: KeyboardEvent) => {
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
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        settingsOpen ||
        pokedexOpen ||
        gauntletDraftOpen ||
        bagModalMode ||
        guideOpen ||
        inspectedMove ||
        inspectedMon
      ) {
        if (e.key === 'Escape') {
          setSettingsOpen(false)
          setPokedexOpen(false)
          setGauntletDraftOpen(false)
          setBagModalMode(null)
          setGuideOpen(false)
          setInspectedMove(null)
          setInspectedMon(null)
        }
        return
      }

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
        handleTriggerAwaken()
        return
      }
      if (['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1
        if (switchMode || phase === 'FORCE_SWITCH') handleSwitchPokemon(idx)
        else if (phase === 'IDLE') handleUseMove(idx)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    bagModalMode,
    gauntletDraftOpen,
    guideOpen,
    handleCycleStance,
    handleCycleWeather,
    handleSwitchPokemon,
    handleTriggerAwaken,
    handleUseMove,
    inspectedMon,
    inspectedMove,
    isRpgBattle,
    phase,
    pokedexOpen,
    rpgEncounter?.kind,
    screen,
    settingsOpen,
    switchMode,
    tacticalMode,
  ])

  const handleToggleSound = () => {
    const next = !soundEnabled
    soundEngine.enabled = next
    setSoundEnabled(next)
    if (next) soundEngine.playClick()
  }

  const handleCycleDifficulty = () => {
    soundEngine.playClick()
    const order: BotDifficulty[] = ['Easy', 'Pro', 'Master']
    setDifficulty((d) => order[(order.indexOf(d) + 1) % order.length])
  }

  const isCyber = themeMode === 'cyber'

  const choosingTeam = switchMode || phase === 'FORCE_SWITCH'
  const dismissSide = () => {
    setLogOpen(false)
    if (phase !== 'FORCE_SWITCH') setSwitchMode(false)
  }

  return (
    <div
      className={`min-h-screen w-full transition-colors duration-300 ${
        isCyber
          ? 'bg-gradient-to-br from-[#0B1120] via-[#111827] to-[#1A1333] text-slate-100'
          : ''
      }`}
    >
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
          trainerName={trainerName}
          region={currentRegion}
          playerPos={playerPos}
          party={rpgParty}
          pcBox={pcBox}
          badges={badges}
          defeatedNpcIds={defeatedNpcIds}
          inventory={inventory}
          pokedex={pokedexDiscovery}
          mapBanner={mapBanner}
          inputLocked={bagModalMode !== null || pokedexOpen || inspectedRpgUid !== null || guideOpen}
          onMoveStep={handleMoveStep}
          onTeleportRegion={(rid) => {
            const reg = WORLD_REGIONS.find((r) => r.id === rid)
            if (reg) {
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
          onSwitchToFreeArena={() =>
            startNewBattle(playerTemplates, OPPONENT_PRESETS[0], difficulty, [], null)
          }
          onResetAdventure={() => {
            if (!window.confirm('Mevcut macera kaydın silinecek. Yeni oyuna başlamak istiyor musun?')) return
            localStorage.removeItem(SAVE_KEY)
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
              difficulty={difficulty}
              soundEnabled={soundEnabled}
              pokedexCount={
                isRpgBattle
                  ? Object.values(pokedexDiscovery).filter((s) => s === 'caught').length
                  : FULL_POKEDEX.length
              }
              gameMode={gameMode}
              themeMode={themeMode}
              gauntletRound={gauntletRound}
              isRpgBattle={isRpgBattle}
              regionName={currentRegion.name}
              onReturnToMap={() => setScreen('map')}
              onToggleSound={handleToggleSound}
              onCycleDifficulty={handleCycleDifficulty}
              onToggleGameMode={() => {
                soundEngine.playClick()
                setGameMode((m) => (m === 'tactical' ? 'classic' : 'tactical'))
              }}
              onToggleThemeMode={() => {
                soundEngine.playClick()
                setThemeMode((t) => (t === 'pastel' ? 'cyber' : 'pastel'))
              }}
              onStartGauntlet={handleStartGauntlet}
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
            <main className="battle-main">
              <div className="battle-field game-panel">
                <ActiveHudRow
                  turn={turn}
                  playerMon={playerActive}
                  foeMon={foeActive}
                  secondsLeft={secondsLeft}
                  timerPaused={timerPaused}
                  tacticalMode={tacticalMode}
                  themeMode={themeMode}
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

                <div className="chrono-slot">
                  <ChronoTimelineBar slots={timelineSlots} tacticalMode={tacticalMode} themeMode={themeMode} />
                </div>

                <StadiumViewport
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
                  tacticalMode={tacticalMode}
                  actsFirst={playerActsFirst}
                  resonance={resonance}
                  regionId={currentRegion.id}
                  isRpgBattle={isRpgBattle}
                  onCycleWeather={handleCycleWeather}
                />
              </div>
              <MoveDeck
                moves={battleMoves}
                skillRanks={playerActive.skillRanks}
                movePreviews={movePreviews}
                foeTypes={foeActive.types}
                disabled={phase !== 'IDLE'}
                phase={phase}
                promptText={promptText}
                switchMode={switchMode}
                tacticalMode={tacticalMode}
                themeMode={themeMode}
                stance={stance}
                overdriveCharge={overdriveCharge}
                overdriveActive={overdriveActive}
                alreadyAwakened={playerActive.awakened}
                canCatchWild={isRpgBattle && rpgEncounter?.kind === 'wild'}
                isRpgBattle={isRpgBattle}
                onChangeStance={(s) => {
                  soundEngine.playClick()
                  setStance(s)
                }}
                onHoverMove={setHoveredMoveIdx}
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
                onRun={() => {
                  soundEngine.playClick()
                  if (isRpgBattle) {
                    setRpgParty(playerTeam.map(m => persistentForm(m, rpgParty)))
                    setMapBanner('Haritaya güvenle geri çekildin.')
                    setScreen('map')
                  } else {
                    startNewBattle()
                  }
                }}
                onEndAction={() => {
                  if (isRpgBattle) {
                    setScreen('map')
                  } else {
                    startNewBattle(playerTemplates, opponent, difficulty, [], null)
                  }
                }}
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
      <SettingsGachaModal
        open={settingsOpen}
        difficulty={difficulty}
        selectedOpponentId={opponent.id}
        onClose={() => setSettingsOpen(false)}
        onStartCustomBattle={(team, opp, diff) => startNewBattle(team, opp, diff, [], null)}
      />
      <PokedexModal
        open={pokedexOpen}
        party={rpgParty}
        pcBox={pcBox}
        compareUid={inspectedRpgUid}
        currentPlayerTeam={playerTemplates}
        currentOpponentTeam={opponent.team}
        discoveryMap={pokedexDiscovery}
        isRpgMode={screen === 'map' || screen === 'rpg-battle'}
        onClose={() => setPokedexOpen(false)}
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
        mon={pokedexOpen ? null : inspectedRpgMon}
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
      <LevelUpSummary entries={levelUpSummary ?? []} onClose={() => setLevelUpSummary(null)} />
      <GameGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  )
}

export default App
