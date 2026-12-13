import { useCallback, useEffect, useState } from 'react'
import type {
  BattlePhase,
  FloatingText,
  LogEntry,
} from '../types/battle'
import type { DragonDanceCast } from '../components/DragonDance'
import type { DragonPulseCast } from '../components/DragonPulse'
import type { FocusBlastCast } from '../components/FocusBlast'
import type { MoveCast } from '../components/MoveEffect'
import type { OverheatCast } from '../components/Overheat'

export const TURN_SECONDS = 18
const FLOATING_TEXT_MS = 1300

export type AnimState = 'idle' | 'lunge' | 'hit' | 'enter'

interface UseBattleOptions {
  initialLogs: () => LogEntry[]
  active: boolean
  phase: BattlePhase
}

export interface BattleState {
  logs: LogEntry[]
  setLogs: React.Dispatch<React.SetStateAction<LogEntry[]>>
  appendLog: (entry: Omit<LogEntry, 'id'>) => void

  playerAnim: AnimState
  setPlayerAnim: React.Dispatch<React.SetStateAction<AnimState>>
  foeAnim: AnimState
  setFoeAnim: React.Dispatch<React.SetStateAction<AnimState>>
  arenaShake: boolean
  setArenaShake: React.Dispatch<React.SetStateAction<boolean>>
  activeVfx: MoveCast | null
  setActiveVfx: React.Dispatch<React.SetStateAction<MoveCast | null>>
  overheat: OverheatCast | null
  setOverheat: React.Dispatch<React.SetStateAction<OverheatCast | null>>
  focusBlast: FocusBlastCast | null
  setFocusBlast: React.Dispatch<React.SetStateAction<FocusBlastCast | null>>
  dragonPulse: DragonPulseCast | null
  setDragonPulse: React.Dispatch<React.SetStateAction<DragonPulseCast | null>>
  dragonDance: DragonDanceCast | null
  setDragonDance: React.Dispatch<React.SetStateAction<DragonDanceCast | null>>
  dragonDanceAura: { casterUid: string; atk: boolean; spe: boolean } | null
  setDragonDanceAura: React.Dispatch<React.SetStateAction<{ casterUid: string; atk: boolean; spe: boolean } | null>>
  floatingTexts: FloatingText[]
  spawnFloatingText: (side: 'player' | 'foe', text: string, tone: FloatingText['tone'], subtext?: string) => void

  secondsLeft: number
  setSecondsLeft: React.Dispatch<React.SetStateAction<number>>
  timerPaused: boolean
  setTimerPaused: React.Dispatch<React.SetStateAction<boolean>>
  resetTimer: () => void
}

// Savaşa ait sunum durumu: günlük, arena VFX'i ve tur saati.
// App.tsx bu değerleri aynı adlarla tükettiği için çağrı yerleri değişmez.
export function useBattle({ initialLogs, active, phase }: UseBattleOptions): BattleState {
  const [logs, setLogs] = useState<LogEntry[]>(initialLogs)

  const [playerAnim, setPlayerAnim] = useState<AnimState>('idle')
  const [foeAnim, setFoeAnim] = useState<AnimState>('idle')
  const [arenaShake, setArenaShake] = useState(false)
  const [activeVfx, setActiveVfx] = useState<MoveCast | null>(null)
  const [overheat, setOverheat] = useState<OverheatCast | null>(null)
  const [focusBlast, setFocusBlast] = useState<FocusBlastCast | null>(null)
  const [dragonPulse, setDragonPulse] = useState<DragonPulseCast | null>(null)
  const [dragonDance, setDragonDance] = useState<DragonDanceCast | null>(null)
  const [dragonDanceAura, setDragonDanceAura] = useState<{ casterUid: string; atk: boolean; spe: boolean } | null>(null)
  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([])

  const [secondsLeft, setSecondsLeft] = useState(TURN_SECONDS)
  const [timerPaused, setTimerPaused] = useState(false)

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
      }, FLOATING_TEXT_MS)
    },
    [],
  )

  const resetTimer = useCallback(() => setSecondsLeft(TURN_SECONDS), [])

  useEffect(() => {
    if (!active || phase !== 'IDLE' || timerPaused) return
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? TURN_SECONDS : prev - 1))
    }, 1000)
    return () => clearInterval(interval)
  }, [active, phase, timerPaused])

  return {
    logs, setLogs, appendLog,
    playerAnim, setPlayerAnim,
    foeAnim, setFoeAnim,
    arenaShake, setArenaShake,
    activeVfx, setActiveVfx,
    overheat, setOverheat,
    focusBlast, setFocusBlast,
    dragonPulse, setDragonPulse,
    dragonDance, setDragonDance,
    dragonDanceAura, setDragonDanceAura,
    floatingTexts, spawnFloatingText,
    secondsLeft, setSecondsLeft, timerPaused, setTimerPaused, resetTimer,
  }
}
