import { createHash } from 'node:crypto'
import { mkdtempSync, readdirSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'
import { dailyMiddleware, remoteUtc } from './dailySummon'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('önbellekteki, hatalı ve eksik saatler yerine yalnızca geçerli uzak UTC kullanır', async () => {
  const date = 'Mon, 21 Dec 2026 12:00:00 GMT'
  const request = vi.fn()
    .mockResolvedValueOnce(new Response(null, { headers: { date, age: '60' } }))
    .mockResolvedValueOnce(new Response(null, { headers: { date } }))
    .mockResolvedValueOnce(new Response(null, { headers: { date: 'invalid' } }))
    .mockRejectedValueOnce(new Error('offline'))
  vi.stubGlobal('fetch', request)
  expect(await remoteUtc()).toBe(Date.parse(date))
  await expect(remoteUtc()).rejects.toThrow('UTC')
})

it('cihaz saatini ve sahte dönemi yok sayar, iki eşzamanlı isteğe tek hak verir ve sunucu yeniden başlasa da korur', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'gatcha-daily-'))
  const noon = Date.parse('2026-12-21T12:00:00Z')
  const halfDay = 43_200_000
  let utc = noon - 1
  const verify = vi.fn(async () => utc)
  let api = dailyMiddleware(dir, verify)
  const server = createServer((req, res) => api(req, res, () => {}))
  try {
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
    const address = server.address()
    if (!address || typeof address === 'string') throw new Error('Port')
    const request = (start?: number, browser = 'a', save = 'game-1', last = '') => fetch('http://127.0.0.1:' + address.port, {
      method: start === undefined ? 'GET' : 'POST',
      headers: {
        'x-summon-id': browser.repeat(32), 'x-summon-window': String(start), 'x-summon-last': last,
        ...(save ? { 'x-summon-save': save } : {}),
      },
    })
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2099-12-31T23:59:59Z'))
    expect((await request(noon)).status).toBe(409)
    expect((await request(noon - halfDay, 'a', '')).status).toBe(400)
    const concurrent = await Promise.all([request(noon - halfDay), request(noon - halfDay, 'b')])
    expect(concurrent.map(r => r.status).sort()).toEqual([200, 409])
    api = dailyMiddleware(dir, verify)
    vi.mocked(Date.now).mockReturnValue(0)
    expect(await (await request(undefined, 'c')).json()).toEqual({ now: utc, claimed: true })
    expect((await request(noon - halfDay, 'c')).status).toBe(409)
    expect((await request(noon - halfDay, 'c', 'game-2')).status).toBe(200)
    expect((await request(noon - halfDay, 'c', 'game-3')).status).toBe(409)
    utc = noon
    verify.mockRejectedValueOnce(new Error('offline'))
    expect((await request(noon)).status).toBe(503)
    expect((await request(noon)).status).toBe(200)
    const legacyKey = createHash('sha256').update('d'.repeat(32)).digest('hex')
    writeFileSync(join(dir, noon + '-' + legacyKey), '')
    await request(undefined, 'd', 'old-save', new Date(noon).toISOString())
    expect((await request(noon, 'e', 'old-save')).status).toBe(409)
    utc += halfDay
    expect((await request(utc)).status).toBe(200)
  } finally {
    server.close()
    for (const name of readdirSync(dir)) unlinkSync(join(dir, name))
    rmdirSync(dir)
  }
})
