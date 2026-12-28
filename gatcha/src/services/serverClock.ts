import { supabase } from './supabaseClient'

let origin: number | null = null
let pending: Promise<boolean> | undefined

export function serverNow() {
  return origin === null ? null : origin + performance.now()
}

// UTC'yi yalnız sunucudan al. Cihazın tarihi, saat dilimi ve kayıt dosyası hesaba katılmaz.
async function sampleTime(authenticated: boolean) {
  if (authenticated && supabase) {
    const start = performance.now()
    const { data } = await supabase.rpc('get_daily_summon_status').abortSignal(AbortSignal.timeout?.(6000) ?? new AbortController().signal)
    if (Number.isSafeInteger(data?.now) && data.now > 0) {
      return data.now - (start + performance.now()) / 2
    }
  }
  // Statik yayında da çalışan, önbelleğe girmeyen ve gövde indirmeyen saat sorgusu.
  const nonce = crypto.getRandomValues(new Uint32Array(1))[0]
  const start = performance.now()
  const response = await fetch(`./index.html?clock=${nonce}`, {
    method: 'HEAD', cache: 'no-store', mode: 'same-origin', signal: AbortSignal.timeout?.(6000),
  })
  const utc = Date.parse(response.headers.get('date') ?? '')
  if (!response.ok || !Number.isFinite(utc)) throw new Error('Sunucu saati alınamadı')
  return utc + 500 - (start + performance.now()) / 2
}

export function syncServerTime(authenticated: boolean) {
  pending ??= sampleTime(authenticated)
    .then(offset => { origin = offset; return true })
    .catch(() => origin !== null)
    .finally(() => { pending = undefined })
  return pending
}
