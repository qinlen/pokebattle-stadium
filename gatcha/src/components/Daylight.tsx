import { memo, useEffect, useState } from 'react'
import { MoonStar, Sun } from 'lucide-react'
import { CYCLE_MS, dayPhase, gameTimeAt, PHASE_LABEL } from '../utils/dayNight'
import { serverNow, syncServerTime } from '../services/serverClock'
import { useI18n } from '../i18n'

function currentLight() {
  const utc = serverNow()
  return { ...gameTimeAt(utc ?? 0), utc }
}

export type Daylight = ReturnType<typeof currentLight>

function readCycleMs() {
  return (serverNow() ?? 0) % CYCLE_MS
}

// App-level state only needs to re-render when sync status, period, day phase, or
// twilight tint changes noticeably; the live 1s readout ticks inside DaylightClock.
function sameVisualLight(prev: Daylight, next: Daylight) {
  if ((prev.utc === null) !== (next.utc === null)) return false
  if (prev.period !== next.period) return false
  const prevPhase = dayPhase(prev.hour)
  const nextPhase = dayPhase(next.hour)
  if (prevPhase !== nextPhase) return false
  if (nextPhase === 'day' || nextPhase === 'night') return true
  return Math.abs(prev.hour - next.hour) < 0.04
}

export function useDaylight(active: boolean, authenticated: boolean) {
  const [daylight, setDaylight] = useState(currentLight)

  useEffect(() => {
    let disposed = false
    let timer: number
    let resync: number
    const tick = () => {
      const light = currentLight()
      setDaylight(prev => (sameVisualLight(prev, light) ? prev : light))
      if (active && light.utc !== null) timer = window.setTimeout(tick, Math.ceil(1000 - light.utc % 1000))
    }
    const refresh = () => {
      window.clearTimeout(timer)
      window.clearTimeout(resync)
      if (document.hidden) return
      tick()
      void syncServerTime(authenticated).then(ok => {
        if (disposed || document.hidden) return
        window.clearTimeout(timer)
        window.clearTimeout(resync)
        tick()
        resync = window.setTimeout(refresh, ok ? 300_000 : 15_000)
      })
    }
    refresh()
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('online', refresh)
    window.addEventListener('pageshow', refresh)
    return () => {
      disposed = true
      window.clearTimeout(timer)
      window.clearTimeout(resync)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('online', refresh)
      window.removeEventListener('pageshow', refresh)
    }
  }, [active, authenticated])

  return { daylight, readCycleMs }
}

const istanbul = new Intl.DateTimeFormat('tr-TR', {
  timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
})

function clock(value: number) {
  return [Math.floor(value / 60), value % 60].map(n => String(n).padStart(2, '0')).join(':')
}

export const DaylightClock = memo(function DaylightClock({ light }: { light: Daylight }) {
  const { lang } = useI18n()
  const [live, setLive] = useState<Daylight>(light)

  useEffect(() => {
    setLive(light)
    if (light.utc === null || serverNow() === null) return
    let timer = 0
    const tick = () => {
      const next = currentLight()
      if (next.utc === null) return
      setLive(next)
      if (!document.hidden) timer = window.setTimeout(tick, Math.ceil(1000 - next.utc % 1000))
    }
    const onVisible = () => {
      window.clearTimeout(timer)
      if (!document.hidden) tick()
    }
    tick()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [light])

  const active = live.utc !== null ? live : light
  const { period, hour, remainingSeconds, utc } = active
  const Icon = period === 'day' ? Sun : MoonStar
  const next = period === 'day' ? 'Geceye' : 'Gündüze'
  const time = utc === null ? '--:--' : clock(Math.floor(hour * 60 + 1e-8))
  const server = utc === null ? '--:--:--' : istanbul.format(utc)
  const remaining = clock(remainingSeconds)
  const description = lang === 'en'
    ? `Game time ${time} · ${period} · ${remaining} until ${period === 'day' ? 'night' : 'day'}. Server time ${server} · Istanbul (UTC+3)`
    : `Oyun saati ${time} · ${PHASE_LABEL[period]} · ${next} ${remaining} kaldı. Sunucu saati ${server} · İstanbul (UTC+3)`
  return (
    <span className="daylight-clock" data-light={period} role="timer" aria-label={description} title={description}>
      <span className="daylight-phase">
        <Icon size={18} aria-hidden="true" />
        <span>{PHASE_LABEL[period]}</span>
      </span>
      <span className="game-hour">
        <strong>{time}</strong>
        <span className="server-hour"><span>{lang === 'en' ? 'Server' : 'Sunucu'} </span>{server} · UTC+3</span>
      </span>
    </span>
  )
})
