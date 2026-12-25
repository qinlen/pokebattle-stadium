import { useCallback, useEffect, useRef, useState } from 'react'
import { dailyAvailable, dailyWindowStart, GACHA_STORAGE_KEY, nextDailyReset, type GachaState } from '../utils/gacha'
import { supabase } from '../services/supabaseClient'

const idKey = 'pokebattle.summon.id'
const localClaimKey = 'pokebattle.summon.localClaim'
class WindowChanged extends Error {}

interface DailyCheckResult {
  time: Date
  claimed: boolean
  saveId: string
  source: 'cloud' | 'api' | 'local'
}

// Anonim kurulum kimliği, yedek geri yüklendiğinde veya saat değiştiğinde aynı kalır.
function installationId() {
  const existing = localStorage.getItem(idKey)
  if (existing) return existing
  const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('')
  localStorage.setItem(idKey, id)
  return id
}

function readLocalClaim(): number {
  try {
    const raw = Number(localStorage.getItem(localClaimKey) ?? '0')
    return Number.isFinite(raw) ? raw : 0
  } catch {
    return 0
  }
}

function writeLocalClaim(windowStart: number) {
  try {
    localStorage.setItem(localClaimKey, String(windowStart))
  } catch {
    // Depolama kapalıysa gacha.lastDailyDate yine korunur.
  }
}

function localDailyStatus(saveId: string, gacha: GachaState): DailyCheckResult {
  const now = new Date()
  const windowStart = dailyWindowStart(now)
  const claimed = readLocalClaim() === windowStart || !dailyAvailable(gacha, now)
  return { time: now, claimed, saveId, source: 'local' }
}

async function requestCloudDaily(saveId: string, start?: number): Promise<DailyCheckResult> {
  if (!supabase) throw new Error('Cloud not configured')
  const { data, error } = start === undefined
    ? await supabase.rpc('get_daily_summon_status')
    : await supabase.rpc('claim_daily_summon', { p_save_id: saveId, p_expected_window: start })
  if (error || !data || typeof data !== 'object') {
    throw new Error(error?.message ?? 'Bulut günlük hakkı doğrulanamadı')
  }
  const payload = data as { ok?: boolean; reason?: string; now?: number; claimed?: boolean; window_start?: number }
  if (start !== undefined && payload.ok === false) {
    throw new WindowChanged()
  }
  const now = Number(payload.now)
  const claimed = Boolean(payload.claimed)
  const time = new Date(now)
  if (!Number.isSafeInteger(now) || !Number.isFinite(time.getTime())) {
    throw new Error('Geçersiz sunucu zamanı')
  }
  return { time, claimed, saveId, source: 'cloud' }
}

async function requestApiDaily(saveId: string, lastDailyDate?: string, start?: number): Promise<DailyCheckResult> {
  const headers = new Headers({ 'X-Summon-Id': installationId(), 'X-Summon-Save': encodeURIComponent(saveId) })
  if (lastDailyDate) headers.set('X-Summon-Last', lastDailyDate)
  if (start !== undefined) headers.set('X-Summon-Window', String(start))
  const response = await fetch('/api/summon/daily', {
    method: start === undefined ? 'GET' : 'POST', headers, cache: 'no-store',
    mode: 'same-origin', redirect: 'error', signal: AbortSignal.timeout(8500),
  })
  if (response.status === 409) throw new WindowChanged()
  if (!response.ok) throw new Error('Hak doğrulanamadı')
  const { now, claimed } = await response.json()
  const time = new Date(now)
  if (!Number.isSafeInteger(now) || !Number.isFinite(time.getTime()) || typeof claimed !== 'boolean' ||
    (start !== undefined && (!claimed || dailyWindowStart(time) !== start))) throw new Error('Geçersiz sunucu yanıtı')
  return { time, claimed, saveId, source: 'api' }
}

/**
 * 3 katmanlı günlük ücretsiz çağırma:
 * 1) Giriş yapmış Supabase kullanıcısı -> PostgreSQL UTC RPC (`get_daily_summon_status` / `claim_daily_summon`)
 * 2) Yerel geliştirme ortamı -> `/api/summon/daily` Vite middleware
 * 3) Statik yayın / misafir modu -> yerel UTC pencere fallback'i (statik sitede asla 404'e takılmaz)
 */
export function useDailySummon(
  saveId: string | undefined,
  gacha: GachaState,
  cloudUserId?: string | null,
) {
  const [response, setStatus] = useState<DailyCheckResult | null>()
  const status = response && response.saveId !== saveId ? undefined : response
  const [pending, setPending] = useState(false)
  const busy = useRef(false)
  const latest = useRef<Promise<DailyCheckResult> | null>(null)

  const checkStatus = useCallback(async (id: string, lastDailyDate?: string): Promise<DailyCheckResult> => {
    if (cloudUserId && supabase) {
      return requestCloudDaily(id)
    }
    if (import.meta.env.DEV) {
      try {
        return await requestApiDaily(id, lastDailyDate)
      } catch {
        return localDailyStatus(id, gacha)
      }
    }
    return localDailyStatus(id, gacha)
  }, [cloudUserId, gacha])

  const refresh = useCallback(async () => {
    if (!saveId || busy.current) return
    const check = checkStatus(saveId, gacha.lastDailyDate)
    latest.current = check
    const result = await check.catch(() => (cloudUserId ? null : localDailyStatus(saveId, gacha)))
    if (check === latest.current) setStatus(result)
  }, [saveId, gacha, cloudUserId, checkStatus])

  useEffect(() => {
    if (!saveId) return
    void refresh()
    const onStorage = (event: StorageEvent) => {
      if (event.key === GACHA_STORAGE_KEY && event.newValue?.includes('lastDailyDate')) void refresh()
    }
    window.addEventListener('storage', onStorage)
    window.addEventListener('focus', refresh)
    window.addEventListener('online', refresh)
    return () => {
      latest.current = null
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('online', refresh)
    }
  }, [saveId, refresh])

  useEffect(() => {
    if (!saveId || !status) return
    const delay = nextDailyReset(status.time).getTime() - status.time.getTime()
    const timer = window.setTimeout(refresh, Math.max(1000, delay + 100))
    return () => window.clearTimeout(timer)
  }, [saveId, status, refresh])

  const available = !!(saveId && status && !status.claimed && dailyAvailable(gacha, status.time))

  async function claim() {
    if (!saveId || !available || !status || busy.current) return
    busy.current = true
    latest.current = null
    setPending(true)
    const start = dailyWindowStart(status.time)
    try {
      let result: DailyCheckResult
      if (status.source === 'cloud' && cloudUserId && supabase) {
        result = await requestCloudDaily(saveId, start)
      } else if (status.source === 'api') {
        result = await requestApiDaily(saveId, gacha.lastDailyDate, start)
      } else {
        writeLocalClaim(start)
        result = { time: status.time, claimed: true, saveId, source: 'local' }
      }
      setStatus(result)
      return result.time
    } catch (error) {
      if (error instanceof WindowChanged) {
        setStatus(await checkStatus(saveId, gacha.lastDailyDate).catch(() => null))
      } else if (!cloudUserId) {
        writeLocalClaim(start)
        const fallback: DailyCheckResult = { time: new Date(), claimed: true, saveId, source: 'local' }
        setStatus(fallback)
        return fallback.time
      } else {
        setStatus(null)
      }
      return undefined
    } finally {
      busy.current = false
      setPending(false)
    }
  }

  return {
    available,
    pending,
    claim,
    refresh,
    failed: status === null || !saveId,
    next: status && nextDailyReset(status.time),
    source: status?.source ?? (cloudUserId ? 'cloud' : 'local'),
  }
}

export type DailySummonStatus = Omit<ReturnType<typeof useDailySummon>, 'claim'>
