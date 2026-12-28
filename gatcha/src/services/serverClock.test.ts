import { afterEach, describe, expect, it, vi } from 'vitest'
import { gameTimeAt } from '../utils/dayNight'

const rpc = vi.hoisted(() => vi.fn())
vi.mock('./supabaseClient', () => ({ supabase: { rpc } }))

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.resetModules()
})

describe('Ortak sunucu saati', () => {
  it('cihaz tarihinden bağımsız ilerler ve sekmeye dönünce sunucuyla eşitlenir', async () => {
    const { serverNow, syncServerTime } = await import('./serverClock')
    const utc = Date.UTC(2026, 11, 28, 4, 14, 59)
    const tick = vi.spyOn(performance, 'now').mockReturnValue(400)
    rpc.mockReturnValueOnce({ abortSignal: async () => ({ data: { now: utc } }) })
    await syncServerTime(true)
    expect(gameTimeAt(serverNow()!).period).toBe('day')
    vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2099, 7, 7))
    tick.mockReturnValue(1400)
    expect(serverNow()).toBe(utc + 1000)
    expect(gameTimeAt(serverNow()!).period).toBe('night')
    rpc.mockReturnValueOnce({ abortSignal: async () => ({ data: { now: utc + 960_000 } }) })
    await syncServerTime(true)
    expect(gameTimeAt(serverNow()!).period).toBe('day')
  })

  it('ilk bağlantı yoksa saat uydurmaz, koparsa son eşitlemeyi kullanır', async () => {
    const { serverNow, syncServerTime } = await import('./serverClock')
    const tick = vi.spyOn(performance, 'now').mockReturnValue(100)
    const fetch = vi.fn().mockRejectedValue(new Error('offline'))
    vi.stubGlobal('fetch', fetch)
    await syncServerTime(false)
    expect(serverNow()).toBeNull()
    const utc = Date.UTC(2026, 11, 28, 4, 20)
    fetch.mockResolvedValueOnce(new Response(null, { headers: { date: new Date(utc).toUTCString() } }))
    await syncServerTime(false)
    tick.mockReturnValue(5100)
    await syncServerTime(false)
    expect(serverNow()).toBe(utc + 5500)
  })
})
