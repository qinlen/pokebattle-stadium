import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from './supabaseClient'
import { eventRates, fetchActiveAnnouncements, type GameAnnouncement } from './liveOps'

const empty: GameAnnouncement[] = []
export const EventContext = createContext({ ...eventRates([], 0), offset: 0 })
export const useEventRates = () => useContext(EventContext)

export function useLiveBulletin(enabled: boolean) {
  const [feed, setFeed] = useState<Awaited<ReturnType<typeof fetchActiveAnnouncements>>>(null)
  const [now, setNow] = useState(0)
  useEffect(() => {
    if (!enabled) return
    let alive = true
    let loading = false
    let queued = false
    let poll = 0
    let boundary = 0
    const refresh = async () => {
      if (!alive || document.hidden) return
      if (loading) { queued = true; return }
      loading = true
      const next = await fetchActiveAnnouncements()
      loading = false
      if (!alive) return
      let delay = 30_000
      if (next) {
        setFeed(next)
        const time = () => performance.now() + next.offset
        // İlk yüklemede ve zaman sınırlarında, cihazın duvar saatinden bağımsız güncelle.
        const tick = () => {
          const current = time()
          setNow(current)
          const remaining = next.items.flatMap(a => [Date.parse(a.startsAt), Date.parse(a.endsAt ?? '')])
            .filter(ms => ms > current)
          window.clearTimeout(boundary)
          if (remaining.length) boundary = window.setTimeout(tick, Math.min(2_000_000_000, Math.min(...remaining) - current + 5))
        }
        tick()
        if (Number.isFinite(next.nextStart)) delay = Math.min(delay, Math.max(250, next.nextStart - time() + 50))
      }
      window.clearTimeout(poll)
      poll = window.setTimeout(refresh, queued ? 0 : delay)
      queued = false
    }
    const onVisible = () => { if (!document.hidden) void refresh() }
    const channel = supabase?.channel('bulletin-updates').on('postgres_changes',
      { event:'UPDATE', schema:'public', table:'bulletin_revision' }, onVisible).subscribe()
    void refresh()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', onVisible)
    return () => {
      alive = false
      if (channel) void supabase?.removeChannel(channel)
      window.clearTimeout(poll)
      window.clearTimeout(boundary)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', onVisible)
    }
  }, [enabled])
  const announcements = feed?.items ?? empty
  const offset = feed?.offset ?? 0
  const rates = useMemo(() => ({ ...eventRates(announcements, now), offset }), [announcements, now, offset])
  return { announcements, rates }
}
