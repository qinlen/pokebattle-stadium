import { useCallback, useEffect, useRef, useState } from 'react'
import { MoonStar, Sun } from 'lucide-react'
import { CYCLE_MS, gameTimeAt, PHASE_LABEL } from '../utils/dayNight'

export type Daylight = ReturnType<typeof gameTimeAt>

export function useDaylight(active: boolean, savedMs = 0) {
  const offset = useRef(Number.isFinite(savedMs) && savedMs > 0 ? savedMs % CYCLE_MS : 0)
  const started = useRef<number | null>(null)
  const [daylight, setDaylight] = useState(() => gameTimeAt(savedMs))
  const readCycleMs = useCallback(() => {
    const elapsed = started.current === null ? 0 : performance.now() - started.current
    return (offset.current + elapsed) % CYCLE_MS
  }, [])

  useEffect(() => {
    if (!active) {
      offset.current = 0
      setDaylight(gameTimeAt(0))
      return
    }
    let timer: number
    const tick = () => {
      const ms = readCycleMs()
      setDaylight(gameTimeAt(ms))
      timer = window.setTimeout(tick, Math.ceil(1000 - ms % 1000))
    }
    const pause = () => {
      window.clearTimeout(timer)
      offset.current = readCycleMs()
      started.current = null
    }
    const sync = () => {
      if (document.hidden) pause()
      else if (started.current === null) {
        started.current = performance.now()
        tick()
      }
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => {
      pause()
      document.removeEventListener('visibilitychange', sync)
    }
  }, [active, readCycleMs])

  return { daylight, readCycleMs }
}

function clock(value: number) {
  return [Math.floor(value / 60), value % 60].map(n => String(n).padStart(2, '0')).join(':')
}

export function DaylightClock({ light }: { light: Daylight }) {
  const { period, hour, remainingSeconds } = light
  const Icon = period === 'day' ? Sun : MoonStar
  const next = period === 'day' ? 'Geceye' : 'Gündüze'
  const time = clock(Math.floor(hour * 60 + 1e-8))
  const remaining = clock(remainingSeconds)
  const description = `Oyun saati ${time} · ${PHASE_LABEL[period]} · ${next} ${remaining} kaldı. Gündüz ve gece 15’er dakika sürer.`
  return (
    <span className="daylight-clock" data-light={period} role="timer" aria-label={description} title={description}>
      <span className="daylight-phase">
        <Icon size={18} aria-hidden="true" />
        <span>{PHASE_LABEL[period]}</span>
      </span>
      <span className="game-hour">
        <small>Oyun saati</small>
        <strong>{time}</strong>
      </span>
      <span className="daylight-remaining">
        <small>{next}<span> kalan</span></small>
        <strong>{remaining}</strong>
      </span>
    </span>
  )
}
