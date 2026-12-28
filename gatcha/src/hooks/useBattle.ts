import { useI18n } from '../i18n'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Dispatch, MutableRefObject, SetStateAction } from 'react'
import type {
  BattlePhase,
  BotDifficulty,
  FloatingText,
  LogEntry,
  MoveInstance,
  PokemonInstance,
  ResonanceState,
  StanceType,
  WeatherBiome,
} from '../types/battle'
import { MEGA_TURNS } from '../types/battle'
import { FAINT_MS } from '../components/BattlePresence'
import { DRAGON_DANCE_BOOST_MS, type DragonDanceCast } from '../components/DragonDance'
import { DRAGON_PULSE_CONTACT_MS, type DragonPulseCast } from '../components/DragonPulse'
import { FOCUS_BLAST_CONTACT_MS, type FocusBlastCast } from '../components/FocusBlast'
import { MOVE_CONTACT_MS, type MoveCast } from '../components/MoveEffect'
import { OVERHEAT_AFTERGLOW_MS, OVERHEAT_CONTACT_MS, type OverheatCast } from '../components/Overheat'
import {
  resolveShieldHit,
  awakenFoe,
  calculateDamage,
  getVfxForMove,
  moveImmunityReason,
  pickBotMove,
  resolveMoveEffects,
  shouldBotSwitch,
  shouldFoeAwaken,
  tickMegaTurns,
  turnOrder, custapReady,
} from '../utils/battleEngine'
import type { ArenaTerrainKind } from '../utils/arenaTerrain'
import { moveUnavailable, resolveActionStatus, statusBlocked, targetsOpponent } from '../utils/moveRules'
import { battlePace } from '../utils/battlePace'
import type { giantMovePlan } from '../utils/giantTargets'
import { soundEngine } from '../utils/soundEngine'

export const TURN_SECONDS = 18
// Bir tur çözümü bu süreden uzun sürerse kilit açılır; askıda kalan await savaşı kilitlemesin.
export const TURN_WATCHDOG_MS = 15000
const FLOATING_TEXT_MS = 1300
const CHARMANDER_FORMS = new Set([
  'charmander',
  'charmeleon',
  'charizard',
  'charizardmegax',
  'charizardmegay',
])

const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms))

export type AnimState = 'idle' | 'prepare' | 'lunge' | 'hit' | 'enter' | 'recall'

export interface AttackOutcome {
  pTeam: PokemonInstance[]
  fTeam: PokemonInstance[]
  defenderFainted: boolean
  attackerFainted: boolean
  nextFieldType: ResonanceState['lastType']
  triggeredReaction: boolean
}

export interface FoeReplacement {
  fTeam: PokemonInstance[]
  nextFoeIdx: number
  allDefeated: boolean
}

export interface EndOfTurnResult {
  pTeam: PokemonInstance[]
  fTeam: PokemonInstance[]
}

interface UseBattleOptions {
  initialLogs: () => LogEntry[]
  active: boolean
  phase: BattlePhase

  // Savaş akışının paylaştığı sahne durumu.
  playerTeam: PokemonInstance[]
  foeTeam: PokemonInstance[]
  playerActiveIndex: number
  foeActiveIndex: number
  turn: number
  battleMoves: MoveInstance[]
  overdriveActive: boolean
  resonance: ResonanceState
  difficulty: BotDifficulty
  playerHasRocks: boolean
  foeHasRocks?: boolean
  arenaTerrain?: ArenaTerrainKind | null
  stance: StanceType
  tacticalMode: boolean
  relicIds: string[]
  weather: WeatherBiome
  rocks: MutableRefObject<{ player: boolean; foe: boolean }>
  busyRef: MutableRefObject<boolean>

  setPlayerTeam: Dispatch<SetStateAction<PokemonInstance[]>>
  setFoeTeam: Dispatch<SetStateAction<PokemonInstance[]>>
  setPhase: Dispatch<SetStateAction<BattlePhase>>
  setPromptText: Dispatch<SetStateAction<string>>
  setWeather: Dispatch<SetStateAction<WeatherBiome>>
  setSwitchMode: Dispatch<SetStateAction<boolean>>
  setHoveredMoveIdx: Dispatch<SetStateAction<number | null>>
  setResonance: Dispatch<SetStateAction<ResonanceState>>
  setOverdriveActive: Dispatch<SetStateAction<boolean>>
  setOverdriveCharge: Dispatch<SetStateAction<number>>
  setTurn: Dispatch<SetStateAction<number>>
  setShieldBreakBanner: Dispatch<SetStateAction<string>>
  onShieldBreak?: (side: 'player' | 'foe') => void
  onTurnComplete?: (team: PokemonInstance[]) => void
  onFaint?: (side: 'player' | 'foe') => void
  onPlayerHit?: (move: MoveInstance, damage: number, canDamageShield: boolean) => number | { shieldBonus?: number; extraDamage?: number }
  onPlayerMoveUsed?: (info: { speciesId: string; moveId: string; effectiveness: number; isCrit: boolean }) => void
  onFoeAwaken?: (mon: PokemonInstance) => void
  /** Ayna yansıması: kopyalanan hamle bir sonraki rakip eyleminde zorunlu kullanılır. */
  mirrorReflection?: MoveInstance | null
  giantPlan: ReturnType<typeof giantMovePlan>
  onGiantAttack: () => void
  onMirrorReflectionSpent?: () => void

  handleFoeReplacement: (
    fTeam: PokemonInstance[],
    currentTurn: number,
    forcedIndex?: number,
  ) => Promise<FoeReplacement>
  applyEndOfTurnEffects: (
    pTeam: PokemonInstance[],
    fTeam: PokemonInstance[],
    pIdx: number,
    fIdx: number,
    currentTurn: number,
  ) => Promise<EndOfTurnResult>
  finishVictory: (
    currentTurn: number,
    finalTeam: PokemonInstance[],
    finalFoeTeam: PokemonInstance[],
  ) => void | Promise<void>
  finishDefeat: (currentTurn: number, finalTeam: PokemonInstance[], finalFoeTeam: PokemonInstance[]) => void
}

export interface BattleState {
  logs: LogEntry[]
  setLogs: Dispatch<SetStateAction<LogEntry[]>>
  appendLog: (entry: Omit<LogEntry, 'id'>) => void

  playerAnim: AnimState
  setPlayerAnim: Dispatch<SetStateAction<AnimState>>
  foeAnim: AnimState
  setFoeAnim: Dispatch<SetStateAction<AnimState>>
  arenaShake: boolean
  setArenaShake: Dispatch<SetStateAction<boolean>>
  /** Kırılma anında atanan tepe kırık tur sayısı; tur sonu azaltmasından önceki değeri ölçüm için saklar. */
  breakPeak: number
  activeVfx: MoveCast | null
  setActiveVfx: Dispatch<SetStateAction<MoveCast | null>>
  overheat: OverheatCast | null
  setOverheat: Dispatch<SetStateAction<OverheatCast | null>>
  focusBlast: FocusBlastCast | null
  setFocusBlast: Dispatch<SetStateAction<FocusBlastCast | null>>
  dragonPulse: DragonPulseCast | null
  setDragonPulse: Dispatch<SetStateAction<DragonPulseCast | null>>
  dragonDance: DragonDanceCast | null
  setDragonDance: Dispatch<SetStateAction<DragonDanceCast | null>>
  dragonDanceAura: { casterUid: string; atk: boolean; spe: boolean } | null
  setDragonDanceAura: Dispatch<SetStateAction<{ casterUid: string; atk: boolean; spe: boolean } | null>>
  floatingTexts: FloatingText[]
  spawnFloatingText: (side: 'player' | 'foe', text: string, tone: FloatingText['tone'], subtext?: string, condition?: FloatingText['condition']) => void

  secondsLeft: number
  setSecondsLeft: Dispatch<SetStateAction<number>>
  timerPaused: boolean
  setTimerPaused: Dispatch<SetStateAction<boolean>>
  resetTimer: () => void

  resolvedIndex: number
  comboPulse: boolean

  takeFoeTurn: (team: PokemonInstance[], index: number) => Promise<void>
  handleUseMove: (moveIndex: number) => Promise<void>
}

// Savaşa ait sunum ve akış durumu: günlük, arena VFX'i, tur saati, hamle çözümü.
// App.tsx bu değerleri aynı adlarla tükettiği için çağrı yerleri değişmez.
export function useBattle(options: UseBattleOptions): BattleState {
  const { t } = useI18n()
  const {
    initialLogs,
    active,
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
    foeHasRocks = false,
    arenaTerrain = null,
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
    onShieldBreak,
    onFaint,
    onTurnComplete,
    onFoeAwaken,
    onPlayerHit,
    onPlayerMoveUsed,
    mirrorReflection, giantPlan, onGiantAttack,
    onMirrorReflectionSpent,
    handleFoeReplacement,
    applyEndOfTurnEffects,
    finishVictory,
    finishDefeat,
  } = options

  const [logs, setLogs] = useState<LogEntry[]>(initialLogs)

  const [playerAnim, setPlayerAnim] = useState<AnimState>('idle')
  const [foeAnim, setFoeAnim] = useState<AnimState>('idle')
  const [arenaShake, setArenaShake] = useState(false)
  const [breakPeak, setBreakPeak] = useState(0)
  const breakPeakTurnRef = useRef(-1)
  const shieldTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(shieldTimer.current), [])
  const [activeVfx, setActiveVfx] = useState<MoveCast | null>(null)
  const [overheat, setOverheat] = useState<OverheatCast | null>(null)
  const [focusBlast, setFocusBlast] = useState<FocusBlastCast | null>(null)
  const [dragonPulse, setDragonPulse] = useState<DragonPulseCast | null>(null)
  const [dragonDance, setDragonDance] = useState<DragonDanceCast | null>(null)
  const [dragonDanceAura, setDragonDanceAura] = useState<{ casterUid: string; atk: boolean; spe: boolean } | null>(null)
  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([])

  const [secondsLeft, setSecondsLeft] = useState(TURN_SECONDS)
  const [timerPaused, setTimerPaused] = useState(false)
  const turnTokenRef = useRef(0)
  const knownAbilities = useRef(new Map<string, string>())
  const lastBotSwitchTurnRef = useRef(-10)
  const firstFoeUid = foeTeam[0]?.uid
  useEffect(() => {
    knownAbilities.current.clear()
    lastBotSwitchTurnRef.current = -10
  }, [firstFoeUid])
  const [resolvedIndex, setResolvedIndex] = useState(0)
  const [comboPulse, setComboPulse] = useState(false)

    const weatherRef = useRef(weather)
  useEffect(() => { weatherRef.current = weather }, [weather])
  const arenaTerrainRef = useRef<ArenaTerrainKind | null>(arenaTerrain)
  useEffect(() => { arenaTerrainRef.current = arenaTerrain }, [arenaTerrain])

  const eventSequence = useRef(0)
  const appendLog = useCallback((entry: Omit<LogEntry, 'id'>) => {
    const id = `log-${++eventSequence.current}`
    setLogs(prev => [...prev, { ...entry, id }])
  }, [])

  const spawnFloatingText = useCallback(
    (side: 'player' | 'foe', text: string, tone: FloatingText['tone'], subtext?: string, condition?: FloatingText['condition']) => {
      const id = `text-${++eventSequence.current}`
      setFloatingTexts((prev) => [...prev.filter(item => item.side !== side), { id, side, text, tone, subtext, condition }])
      setTimeout(() => {
        setFloatingTexts((prev) => prev.filter((item) => item.id !== id))
      }, FLOATING_TEXT_MS)
    },
    [],
  )

  useEffect(() => {
    if (turn === 1 && phase === 'IDLE') {
      breakPeakTurnRef.current = -1
      setBreakPeak(0)
    }
  }, [turn, phase])

  const resetTimer = useCallback(() => setSecondsLeft(TURN_SECONDS), [])

  useEffect(() => {
    if (!active || phase !== 'IDLE' || timerPaused) return
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? TURN_SECONDS : prev - 1))
    }, 1000)
    return () => clearInterval(interval)
  }, [active, phase, timerPaused])

  const executeSingleAttack = useCallback(async (
    attackerSide: 'player' | 'foe',
    move: MoveInstance | null,
    pTeam: PokemonInstance[],
    fTeam: PokemonInstance[],
    pIdx: number,
    fIdx: number,
    currentTurn: number,
    useOverdrive: boolean,
    fieldType: ResonanceState['lastType'],
    actsFirst = false,
  ): Promise<AttackOutcome> => {
    const turnId = turnTokenRef.current
    const pace = battlePace()
    const pause = async (ms: number) => {
      await sleep(ms)
      if (turnId !== turnTokenRef.current) throw new Error('Tur geçerliliğini yitirdi')
    }
    const attacker = attackerSide === 'player' ? pTeam[pIdx] : fTeam[fIdx]
    const defender = attackerSide === 'player' ? fTeam[fIdx] : pTeam[pIdx]
    const defSide = attackerSide === 'player' ? 'foe' : 'player'

    if (!move) {
      appendLog({ turn: currentTurn, side: 'foe', kind: 'status', outcome: 'blocked', text: 'Dev bu tur başka hamle kullanamadı.' })
      await pause(pace.short)
    }
    if (!move || attacker.fainted || defender.fainted) {
      return {
        pTeam,
        fTeam,
        defenderFainted: defender.fainted,
        attackerFainted: attacker.fainted,
        nextFieldType: fieldType,
        triggeredReaction: false,
      }
    }

    // Uyku birkaç tur sürer (her denemede 1/3 uyanma), donma ise her denemede %20 çözülür.
    // Uyanan/çözülen Pokémon aynı turda hamlesini yapar.
    const { incapacitated, recovers } = resolveActionStatus(attacker.status, move.id, Math.random())
    if (attacker.flinched || incapacitated) {
      const reason = t(attacker.flinched ? 'condition.flinch' : attacker.status === 'SLP' ? 'condition.blocked.SLP' : 'condition.blocked.FRZ')
      const ready: PokemonInstance = { ...attacker, hasActed: true, flinched: false, status: attacker.status }
      if (attackerSide === 'player') {
        pTeam = pTeam.map((m, i) => i === pIdx ? ready : m)
        setPlayerTeam(pTeam)
      } else {
        fTeam = fTeam.map((m, i) => i === fIdx ? ready : m)
        setFoeTeam(fTeam)
      }
      const blocked = !attacker.flinched && (attacker.status === 'SLP' || attacker.status === 'FRZ')
        ? { uid: attacker.uid, kind: attacker.status } : undefined
      spawnFloatingText(attackerSide, reason, 'resisted', undefined, blocked)
      appendLog({ turn: currentTurn, side: attackerSide === 'player' ? 'you' : 'foe', kind: 'status', outcome: 'blocked',
        text: `${attacker.name} · ${reason}, bu tur hamle yapamadı.` })
      await pause(pace.read)
      return { pTeam, fTeam, defenderFainted: false, attackerFainted: false, nextFieldType: fieldType, triggeredReaction: false }
    }

    const reflecting = attackerSide === 'foe' && move === mirrorReflection
    if (attackerSide === 'foe' && move === giantPlan.forced) onGiantAttack()
    if (reflecting) {
      onMirrorReflectionSpent?.()
    }
    const nextAttackerMoves = reflecting ? attacker.moves : attacker.moves.map((m) =>
      m.id === move.id ? { ...m, pp: Math.max(0, m.pp - 1) } : m,
    )
    const updatedAttacker: PokemonInstance = { ...attacker, moves: nextAttackerMoves, hasActed: true,
      status: recovers ? 'none' : attacker.status }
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
      moveName: move.name,
      moveType: move.type,
      targetName: targetsOpponent(move) ? defender.name : undefined,
      actorName: attacker.name,
      actorSpeciesId: attacker.speciesId,
      actorShiny: attacker.shiny,
      text: reflecting ? `${attacker.name}, ${move.name} hamlesini yansıttı!` : `${attacker.name}, ${move.name} kullandı!`,
    })

    if (pace.prepare) {
      const animate = attackerSide === 'player' ? setPlayerAnim : setFoeAnim
      animate('prepare')
      await pause(pace.prepare)
      animate('idle')
    }
    soundEngine.playMove(move.type, move.category === 'Status')
    const result = calculateDamage(attacker, defender, move, {
      tacticalMode,
      attackerStance: attackerSide === 'player' ? stance : undefined,
      defenderStance: defSide === 'player' ? stance : undefined,
      weather: weatherRef.current, targetHasRocks: rocks.current[defSide],
      lastFieldType: fieldType,
      overdriveActive: attackerSide === 'player' && useOverdrive,
      relicIds: attackerSide === 'player' ? relicIds : [],
      defenderHasMatrix: defSide === 'player' && relicIds.includes('aegisMatrix'),
      arenaTerrain: arenaTerrainRef.current,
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
        rank: attacker.skillRanks?.[move.id] ?? 1,
      }
      if (move.category !== 'Status') {
        if (attackerSide === 'player') setPlayerAnim('lunge')
        else setFoeAnim('lunge')
      }
    }
    setActiveVfx(cast)

    await pause(contactMs)
    setPlayerAnim('idle')
    setFoeAnim('idle')
    setArenaShake(false)
    if (cast?.willHit) {
      setActiveVfx({ ...cast, contactAt: performance.now() })
      const vfx = getVfxForMove(move)
      if (vfx === 'earthquake' || vfx === 'explosion') setArenaShake(true)
    }

    if (attackerSide === 'player') {
      onPlayerMoveUsed?.({
        speciesId: attacker.speciesId,
        moveId: move.id,
        effectiveness: result.missed ? 0 : result.effectiveness,
        isCrit: Boolean(!result.missed && result.isCrit),
      })
    }

    if (result.missed) {
      spawnFloatingText(defSide, 'ISKALA!', 'resisted')
      appendLog({
        turn: currentTurn,
        side: attackerSide === 'player' ? 'you' : 'foe',
        kind: 'status',
        outcome: 'miss',
        text: `${attacker.name}'in saldırısı ıskaladı!`,
      })
      await pause(pace.read)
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
      const reason = statusBlocked(attacker, defender, move, rocks.current[defSide])
      const immuneBy = reason ? null : moveImmunityReason(attacker, defender, move)
      if (immuneBy && attackerSide === 'foe') knownAbilities.current.set(defender.uid, defender.ability.id)
      spawnFloatingText(defSide, reason ?? (immuneBy ? `${immuneBy} · ETKİSİZ` : 'ETKİSİZ'), 'resisted')
      appendLog({
        turn: currentTurn,
        side: attackerSide === 'player' ? 'you' : 'foe',
        kind: 'status',
        outcome: 'blocked',
        rematchHint: attackerSide === 'player' ? defender.name + ' · ' + move.name + ' etkisiz' +
          (immuneBy ? ' (' + immuneBy + ')' : '') : undefined,
        text: reason ? `${move.name} · ${reason}` : immuneBy
          ? `${defender.name} · ${immuneBy} yeteneği ${move.name} hamlesini emdi.`
          : `${defender.name} üzerinde hiç etkisi olmadı...`,
      })
      await pause(pace.read)
      return {
        pTeam,
        fTeam,
        defenderFainted: false,
        attackerFainted: false,
        nextFieldType: fieldType,
        triggeredReaction: false,
      }
    }

    const applyEffects = async (target: PokemonInstance) => {
      const playerAttacks = attackerSide === 'player'
      const { self, foe, selfLabels, foeLabels, setsRocks, clearsRocks, healed, weather: nextWeather } = resolveMoveEffects(
        updatedAttacker, target, move, result, rocks.current[attackerSide], rocks.current[defSide],
        playerAttacks && relicIds.includes('vampiricFang'), actsFirst,
      )
      // İlk karede HP ve darbe görünür. İkincil etkiler aynı vuruşa ait
      // hesaplanmış sonuçtan, ayrı bir ritimde uygulanır.
      if (move.category !== 'Status' && (selfLabels.length || foeLabels.length || healed || setsRocks || clearsRocks)) {
        if (playerAttacks) setFoeTeam(fTeam.map((m, i) => i === fIdx ? target : m))
        else setPlayerTeam(pTeam.map((m, i) => i === pIdx ? target : m))
        await pause(pace.effect)
      }
      if (nextWeather) {
        weatherRef.current = nextWeather
        setWeather(nextWeather)
      }
      const logEffect = (text: string, extra?: Pick<LogEntry, 'outcome' | 'hpChange' | 'targetName'>) => appendLog({
        turn: currentTurn, side: playerAttacks ? 'you' : 'foe', kind: 'status', actorName: attacker.name, text, ...extra,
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
        if (!healed) spawnFloatingText(attackerSide, selfLabels.join(' · '), self.currentHp < updatedAttacker.currentHp ? 'damage' : 'boost')
        logEffect(`${self.name} · ${selfLabels.join(' · ')}`)
      }
      if (foeLabels.length) {
        if (move.category === 'Status') spawnFloatingText(defSide, foeLabels.join(' · '), 'resisted')
        logEffect(`${foe.name} · ${foeLabels.join(' · ')}`, { targetName: foe.name })
      }
      if (healed) {
        spawnFloatingText(attackerSide, `+${healed} HP`, 'heal', selfLabels.join(' · '))
        logEffect(`${self.name} ${healed} HP yeniledi.`, { hpChange: healed })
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
        logEffect(`${move.name} etkisiz kaldı. ${reason}.`, { outcome: 'blocked' })
      }
      pTeam = pTeam.map((m, i) => i === pIdx ? (playerAttacks ? self : foe) : m)
      fTeam = fTeam.map((m, i) => i === fIdx ? (playerAttacks ? foe : self) : m)
      setPlayerTeam(pTeam)
      setFoeTeam(fTeam)
      return self
    }

    if (move.category === 'Status') {
      await applyEffects(defender)
      await pause(Math.max(pace.read, danceCast ? 690 : 650))
      return { pTeam, fTeam, defenderFainted: false, attackerFainted: false,
        nextFieldType: fieldType, triggeredReaction: false }
    }

    const impactAt = performance.now()
    if (overheatCast?.willHit) setOverheat({ ...overheatCast, contactAt: impactAt })
    if (focusCast?.willHit) setFocusBlast({ ...focusCast, contactAt: performance.now() })
    if (dragonCast?.willHit) setDragonPulse({ ...dragonCast, contactAt: performance.now() })
    soundEngine.playHit(result.effectiveness)
    if (overheatCast?.willHit) setFoeAnim('hit')

    const nextFieldType = result.damage > 0 ? (result.reaction ? null : move.type) : fieldType
    if (result.damage > 0) {
      setResonance(prev => ({ lastType: nextFieldType, appliedAtTurn: currentTurn, sourceUid: attacker.uid,
        comboCount: prev.comboCount + Number(!!result.reaction) }))
    }
    const baseDefHp = Math.max(0, defender.currentHp - result.damage)
    const baseDefFainted = baseDefHp <= 0
    const baseCanDamageShield = tacticalMode && !baseDefFainted && defender.shield > 0 && !defender.brokenTurns
    const hitPayload = attackerSide === 'player' && result.damage > 0 && !result.missed
      ? onPlayerHit?.(move, result.damage, baseCanDamageShield) : undefined
    const bonus = typeof hitPayload === 'number' ? hitPayload : (hitPayload?.shieldBonus ?? 0)
    const extraDamage = typeof hitPayload === 'object' && hitPayload ? (hitPayload.extraDamage ?? 0) : 0
    const newDefHp = Math.max(0, baseDefHp - extraDamage)
    const defFainted = newDefHp <= 0
    const canDamageShield = tacticalMode && !defFainted && defender.shield > 0 && !defender.brokenTurns

    let nextShield = defender.shield
    let nextBrokenTurns = defender.brokenTurns
    let triggeredBreak = false
    let opensSecondShield = false
    if (canDamageShield) {
      const breakResult = resolveShieldHit(defender, result.shieldDamage, bonus)
      opensSecondShield = breakResult.opensSecondShield
      if (breakResult.shield !== defender.shield) {
        nextShield = breakResult.shield
        if (breakResult.broke) {
          nextBrokenTurns = 2
          triggeredBreak = true
        }
      }
    }

    const nextDefender: PokemonInstance = {
      ...defender,
      currentHp: newDefHp,
      fainted: defFainted,
      shield: nextShield,
      brokenTurns: nextBrokenTurns,
      ...(opensSecondShield ? { masterPhase: 2 as const } : {}),
      ...(triggeredBreak || opensSecondShield ? { shieldBreaks: (defender.shieldBreaks ?? 0) + 1 } : {}),
      itemConsumed: defender.itemConsumed || result.triggeredSash,
    }

    if (attackerSide === 'foe' && result.damage > 0 && defender.currentHp === defender.maxHp &&
      (defender.ability.id === 'multiscale' || defender.ability.id === 'shadowshield')) {
      knownAbilities.current.set(defender.uid, defender.ability.id)
    }

    const lostHp = defender.currentHp - baseDefHp
    const dmgLabel = `-${lostHp} HP`
    const subLabel = [
      result.isCrit && 'Kritik vuruş',
      result.reaction ? 'Rezonans' : result.effectiveness >= 2 ? 'Süper etkili'
        : result.effectiveness < 1 ? 'Az etkili' : '',
    ].filter(Boolean).join(' · ')
    const tone: FloatingText['tone'] =
      result.reaction || result.effectiveness >= 2
        ? 'super'
        : result.isCrit
        ? 'crit'
        : result.effectiveness < 1
        ? 'resisted'
        : 'damage'

    spawnFloatingText(defSide, dmgLabel, tone, subLabel)
    if (extraDamage > 0) {
      spawnFloatingText(defSide, `-${extraDamage} HP`, 'super', 'Can Dostu Yankısı')
    }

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
      moveName: move.name,
      targetName: defender.name,
      hpChange: -lostHp,
      critical: result.isCrit,
      actorName: attacker.name,
      actorSpeciesId: attacker.speciesId,
      actorShiny: attacker.shiny,
      moveType: move.type,
      rematchHint: attackerSide === 'foe' && defFainted
        ? attacker.name + ' · ' + move.name + ' (' + defender.name + ' bayıldı)' : undefined,
      effectiveness: result.effectiveness,
      text: `${defender.name} ${lostHp} HP kaybetti.${critMsg}${effMsg}`,
    })

    if (triggeredBreak || opensSecondShield) {
      if (triggeredBreak) {
        setBreakPeak(nextBrokenTurns)
        breakPeakTurnRef.current = currentTurn
      }
      window.clearTimeout(shieldTimer.current)
      setShieldBreakBanner(opensSecondShield ? 'İKİNCİ KALKAN AÇILDI' : 'KALKAN KIRILDI!')
      setArenaShake(true)
      onShieldBreak?.(defSide)
      appendLog({
        turn: currentTurn,
        side: attackerSide === 'player' ? 'you' : 'foe',
        kind: 'ability',
        text: opensSecondShield
          ? `${defender.name} ilk kalkanını kaybetti. İkinci kalkan açıldı.`
          : `${defender.name} kalkanını kaybetti. Gelecek turun sonuna kadar %35 fazla hasar alır.`,
      })
      shieldTimer.current = window.setTimeout(() => {
        setShieldBreakBanner('')
        setArenaShake(false)
      }, 900)
    }

    if (result.triggeredSturdy) {
      if (attackerSide === 'foe') knownAbilities.current.set(defender.uid, defender.ability.id)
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

    let latestAttacker = await applyEffects(nextDefender)
    let attackerFainted = latestAttacker.fainted

    if (defSide === 'foe' && !defFainted && shouldFoeAwaken(fTeam[fIdx], fTeam[fIdx].currentHp / fTeam[fIdx].maxHp)) {
      const mega = awakenFoe(fTeam[fIdx])
      if (mega) {
        fTeam = fTeam.map((m, i) => (i === fIdx ? mega : m))
        setFoeTeam(fTeam)
        onFoeAwaken?.(mega)
        appendLog({
          turn: currentTurn,
          side: 'foe',
          kind: 'ability',
          text: `${mega.name} mega uyanışa geçti! ${MEGA_TURNS} tur sürecek.`,
        })
        await pause(700)
      }
    }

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
        outcome: 'faint',
        text: `${attacker.name}, ${move.name} kullandıktan sonra bayıldı!`,
      })
    } else if (attackerFainted) {
      appendLog({ turn: currentTurn, side: attackerSide === 'player' ? 'you' : 'foe',
        kind: 'status', outcome: 'faint', text: `${attacker.name} geri tepme nedeniyle bayıldı!` })
    }

    if (defFainted) {
      appendLog({
        turn: currentTurn,
        side: defSide === 'player' ? 'you' : 'foe',
        kind: 'status',
        outcome: 'faint',
        text: `${defender.name} bayıldı!`,
      })
    }
    const windowMs = Math.max(pace.read, overheatCast?.willHit ? OVERHEAT_AFTERGLOW_MS : 650)
    await pause(Math.max(attackerFainted || defFainted ? FAINT_MS : 0, windowMs - (performance.now() - impactAt)))
    if (overheatCast?.willHit) setFoeAnim('idle')
    if (!triggeredBreak && !opensSecondShield) setArenaShake(false)

    return {
      pTeam,
      fTeam,
      defenderFainted: defFainted,
      attackerFainted,
      nextFieldType,
      triggeredReaction: Boolean(result.reaction),
    }
  }, [
    appendLog,
    onShieldBreak,
    onFoeAwaken,
    giantPlan, onGiantAttack, setResonance,
    mirrorReflection,
    onMirrorReflectionSpent,
    onPlayerHit,
    onPlayerMoveUsed,
    relicIds,
    rocks,
    setActiveVfx,
    setArenaShake,
    setDragonDance,
    setDragonDanceAura,
    setDragonPulse,
    setFoeAnim,
    setFoeTeam,
    setFocusBlast,
    setOverheat,
    setPlayerAnim,
    setPlayerTeam,
    setPromptText,
    setShieldBreakBanner,
    setWeather,
    spawnFloatingText,
    stance,
    t,
    tacticalMode,
  ])

  // Zorunlu değişim dışında her eylem aynı tur sonunu çalıştırır.
  const completeTurn = useCallback(async (
    pTeam: PokemonInstance[], fTeam: PokemonInstance[], pIdx: number, fIdx: number,
    currentTurn: number, token: number, useOverdrive?: boolean,
  ) => {
    if (token !== turnTokenRef.current) return
    if (pTeam.some(m => !m.fainted) && fTeam.some(m => !m.fainted)) {
      const eot = await applyEndOfTurnEffects(pTeam, fTeam, pIdx, fIdx, currentTurn)
      if (token !== turnTokenRef.current) return
      pTeam = eot.pTeam
      fTeam = eot.fTeam

      const megaTick = tickMegaTurns(pTeam, fTeam)
      pTeam = megaTick.pTeam
      fTeam = megaTick.fTeam
      for (const gone of megaTick.expired) {
        appendLog({
          turn: currentTurn,
          side: gone.side === 'player' ? 'you' : 'foe',
          kind: 'ability',
          text: `${gone.name} mega formundan geri döndü.`,
        })
      }
      setPlayerTeam(pTeam)
      setFoeTeam(fTeam)
    }

    if (breakPeakTurnRef.current !== currentTurn) setBreakPeak(0)
    if (pTeam[pIdx].fainted) onFaint?.('player')
    if (!pTeam.some(m => !m.fainted)) {
      finishDefeat(currentTurn, pTeam, fTeam)
      busyRef.current = false
      return
    }
    if (fTeam[fIdx].fainted) {
      onFaint?.('foe')
      const rep = await handleFoeReplacement(fTeam, currentTurn)
      if (token !== turnTokenRef.current) return
      if (rep.allDefeated) {
        await finishVictory(currentTurn, pTeam, rep.fTeam)
        busyRef.current = false
        return
      }
    }
    if (useOverdrive) {
      setOverdriveActive(false)
      setOverdriveCharge(0)
    } else if (useOverdrive === false) {
      setOverdriveCharge(c => Math.min(3, c + 1))
    }
    onTurnComplete?.(pTeam)
    setTurn(currentTurn + 1)
    setSecondsLeft(TURN_SECONDS)
    if (pTeam[pIdx].fainted) {
      setPhase('FORCE_SWITCH')
      setSwitchMode(true)
      setPromptText(pTeam[pIdx].name + ' bayıldı! Göndermek için bir Pokémon seç!')
    } else {
      setPhase('IDLE')
      setPromptText(pTeam[pIdx].name + ' ne yapacak?')
    }
    busyRef.current = false
  }, [appendLog, applyEndOfTurnEffects, busyRef, finishDefeat, finishVictory, handleFoeReplacement,
    onFaint, onTurnComplete, setFoeTeam, setOverdriveActive, setOverdriveCharge, setPhase, setPlayerTeam, setPromptText, setSwitchMode, setTurn])

  const chooseFoeMove = useCallback((foe: PokemonInstance, player: PokemonInstance) => {
    if (mirrorReflection) return mirrorReflection
    if (giantPlan.forced) return giantPlan.forced
    if (giantPlan.moves !== foe.moves && !giantPlan.moves.some(m => m.pp > 0)) return null
    return pickBotMove({ ...foe, moves: giantPlan.moves }, player, difficulty, playerHasRocks,
      {
        tacticalMode,
        weather: weatherRef.current,
        lastFieldType: resonance.lastType,
        defenderStance: stance,
        arenaTerrain: arenaTerrainRef.current,
      },
      knownAbilities.current.get(player.uid) === player.ability.id,
      foeHasRocks)
  }, [mirrorReflection, giantPlan, difficulty, playerHasRocks, foeHasRocks, tacticalMode, resonance.lastType, stance])

  const resolveFoeTurn = useCallback(async (team: PokemonInstance[], index: number, token: number) => {
    setResolvedIndex(0)
    let enemies = foeTeam
    if (!team[index].fainted) {
      const move = chooseFoeMove(enemies[foeActiveIndex], team[index])
      const result = await executeSingleAttack('foe', move, team, enemies, index, foeActiveIndex, turn, false, resonance.lastType)
      team = result.pTeam
      enemies = result.fTeam
      setResolvedIndex(1)
    }
    await completeTurn(team, enemies, index, foeActiveIndex, turn, token)
  }, [completeTurn, chooseFoeMove, executeSingleAttack, foeActiveIndex, foeTeam, resonance.lastType, turn])

  const resolveTurn = useCallback(
    async (moveIndex: number, token: number) => {
      if (busyRef.current || phase !== 'IDLE') return
      const move = battleMoves[moveIndex]
      if (!move || moveUnavailable(move, playerTeam[playerActiveIndex].hasActed)) return

      busyRef.current = true
      setSwitchMode(false)
      setHoveredMoveIdx(null)
      setPhase('ANIMATING')
      setResolvedIndex(0)

      let pTeam = [...playerTeam]
      let fTeam = [...foeTeam]
      const pIdx = playerActiveIndex
      let fIdx = foeActiveIndex
      const currentTurn = turn
      const useOverdrive = overdriveActive
      let fieldType = resonance.lastType
      let comboCount = resonance.comboCount

      // Pro/Master botlar ağır dezavantajlı eşleşmede taktik değişim yapabilir (döngü korumalı).
      if (!mirrorReflection && !giantPlan.forced && fTeam.length > 1) {
        const switchTo = shouldBotSwitch(
          fTeam,
          fIdx,
          pTeam[pIdx],
          difficulty,
          rocks.current.foe,
          {
            tacticalMode,
            weather: weatherRef.current,
            lastFieldType: fieldType,
            defenderStance: stance,
            arenaTerrain: arenaTerrainRef.current,
          },
          lastBotSwitchTurnRef.current,
          currentTurn,
        )
        if (switchTo !== null && switchTo !== fIdx) {
          lastBotSwitchTurnRef.current = currentTurn
          const rep = await handleFoeReplacement(fTeam, currentTurn, switchTo)
          if (token !== turnTokenRef.current) return
          fTeam = rep.fTeam
          fIdx = rep.nextFoeIdx
          if (rep.allDefeated) {
            await completeTurn(pTeam, fTeam, pIdx, fIdx, currentTurn, token, useOverdrive)
            return
          }
          if (!fTeam[fIdx].fainted) {
            const res = await executeSingleAttack(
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
            pTeam = res.pTeam
            fTeam = res.fTeam
            fieldType = res.nextFieldType
            if (res.triggeredReaction) comboCount += 1
            setResolvedIndex(2)
          }
          if (comboCount > resonance.comboCount) {
            setComboPulse(true)
            soundEngine.playResonance()
            window.setTimeout(() => setComboPulse(false), 700)
          }
          await completeTurn(pTeam, fTeam, pIdx, fIdx, currentTurn, token, useOverdrive)
          return
        }
      }

      const foeMove = chooseFoeMove(fTeam[fIdx], pTeam[pIdx])

      const playerFirst =
        turnOrder(
          pTeam[pIdx],
          fTeam[fIdx],
          move,
          foeMove,
          stance,
          tacticalMode,
          relicIds.includes('chronoGear'),
          true, weatherRef.current,
        ) === 'player'

      if (foeMove && (move.priority ?? 0) === (foeMove.priority ?? 0)) {
        const consumeBerry = (mon: PokemonInstance, side: 'you' | 'foe') => {
          if (!custapReady(mon)) return mon
          appendLog({ turn: currentTurn, side, kind: 'ability', text: mon.name + ' Custap Berry kullandı.' })
          return { ...mon, itemConsumed: true }
        }
        pTeam[pIdx] = consumeBerry(pTeam[pIdx], 'you')
        fTeam[fIdx] = consumeBerry(fTeam[fIdx], 'foe')
      }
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
        setResolvedIndex(1)

        if (!res1.defenderFainted && !res1.attackerFainted && (!tacticalMode || fTeam[fIdx].brokenTurns < 2)) {
          if (token !== turnTokenRef.current) return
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
          setResolvedIndex(2)
        } else if (tacticalMode && fTeam[fIdx].brokenTurns === 2) {
          appendLog({
            turn: currentTurn,
            side: 'foe',
            kind: 'status',
            text: `${fTeam[fIdx].name} kalkanı kırıldığı için bu tur hamle yapamadı.`,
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
        setResolvedIndex(1)

        if (!res1.attackerFainted && !res1.defenderFainted && !pTeam[pIdx].fainted) {
          if (tacticalMode && pTeam[pIdx].brokenTurns === 2) {
            appendLog({
              turn: currentTurn,
              side: 'you',
              kind: 'status',
              text: `${pTeam[pIdx].name} kalkanı kırıldığı için bu tur hamle yapamadı.`,
            })
          } else {
            if (token !== turnTokenRef.current) return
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
            setResolvedIndex(2)
          }
        }
      }

      if (comboCount > resonance.comboCount) {
        setComboPulse(true)
        soundEngine.playResonance()
        window.setTimeout(() => setComboPulse(false), 700)
      }
      await completeTurn(pTeam, fTeam, pIdx, fIdx, currentTurn, token, useOverdrive)
    },
    [
      appendLog,
      completeTurn,
      battleMoves,
      busyRef,
      chooseFoeMove,
      difficulty,
      executeSingleAttack,
      foeActiveIndex,
      foeTeam,
      giantPlan.forced,
      handleFoeReplacement,
      mirrorReflection,
      overdriveActive,
      phase,
      playerActiveIndex,
      playerTeam,
      relicIds,
      resonance.comboCount,
      resonance.lastType,
      rocks,
      setHoveredMoveIdx,
      setPhase,
      setSwitchMode,
      stance,
      tacticalMode,
      turn,
    ],
  )

  // Tur çözümü sırasında beklenmedik bir hata olursa kilit açılır; aksi halde
  // busyRef ve 'ANIMATING' evresi takılı kalır ve oyuncu hamle yapamaz.
  const runTurn = useCallback(async (resolve: (token: number) => Promise<void>) => {
    const token = turnTokenRef.current + 1
    turnTokenRef.current = token
    const watchdog = window.setTimeout(() => {
      if (turnTokenRef.current !== token || !busyRef.current) return
      turnTokenRef.current = token + 1
      busyRef.current = false
      setPhase('IDLE')
      setPromptText('Savaş durakladı. Hamleni tekrar seç.')
      appendLog({ turn, side: 'system', kind: 'status', text: 'Savaş durakladı. Hamleni tekrar seç.' })
    }, TURN_WATCHDOG_MS)
    try {
      await resolve(token)
    } catch (error) {
      if (token !== turnTokenRef.current) return
      console.error('Tur çözümü başarısız oldu', error)
      busyRef.current = false
      setPhase('IDLE')
      setPromptText('Bir hata oluştu, hamleni tekrar seç.')
    } finally {
      window.clearTimeout(watchdog)
    }
  }, [appendLog, busyRef, setPhase, setPromptText, turn])

  const handleUseMove = useCallback(async (moveIndex: number) => {
    if (busyRef.current || phase !== 'IDLE' || moveUnavailable(battleMoves[moveIndex], playerTeam[playerActiveIndex].hasActed)) return
    await runTurn(token => resolveTurn(moveIndex, token))
  }, [battleMoves, busyRef, phase, playerTeam, playerActiveIndex, resolveTurn, runTurn])

  const takeFoeTurn = useCallback((team: PokemonInstance[], index: number) =>
    runTurn(token => resolveFoeTurn(team, index, token)), [resolveFoeTurn, runTurn])

  return {
    logs, setLogs, appendLog,
    playerAnim, setPlayerAnim,
    foeAnim, setFoeAnim,
    arenaShake, setArenaShake,
    breakPeak,
    activeVfx, setActiveVfx,
    overheat, setOverheat,
    focusBlast, setFocusBlast,
    dragonPulse, setDragonPulse,
    dragonDance, setDragonDance,
    dragonDanceAura, setDragonDanceAura,
    floatingTexts, spawnFloatingText,
    secondsLeft, setSecondsLeft, timerPaused, setTimerPaused, resetTimer,
    resolvedIndex, comboPulse,
    takeFoeTurn, handleUseMove,
  }
}
