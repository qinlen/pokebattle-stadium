import { createHash, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { Connect, Plugin, PreviewServer, ViteDevServer } from 'vite'
import { dailyWindowStart, nextDailyReset } from '../src/utils/gacha'

// Vite oyuncuyla aynı makinede çalışabilir. Sistem saati yerine HTTPS yanıtının UTC tarihini kullan.
export async function remoteUtc() {
  for (const url of ['https://www.google.com/generate_204', 'https://www.microsoft.com/']) {
    try {
      const res = await fetch(url + '?nonce=' + randomUUID(), {
        method: 'HEAD', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(3000),
      })
      const utc = Date.parse(res.headers.get('date') ?? '')
      if (res.ok && Number(res.headers.get('age')) === 0 && Number.isFinite(utc)) return utc
    } catch {
      // Diğer saat kaynağını dene.
    }
  }
  throw new Error('UTC doğrulanamadı')
}

export function dailyMiddleware(directory: string, verify = remoteUtc): Connect.NextHandleFunction {
  let sample: { utc: number; tick: number } | undefined
  async function serverTime(claim: boolean) {
    if (!claim && sample) {
      const elapsed = performance.now() - sample.tick
      const estimate = sample.utc + Math.floor(elapsed)
      if (elapsed < 60_000 && estimate < nextDailyReset(new Date(sample.utc)).getTime()) return estimate
    }
    const utc = await verify()
    sample = { utc, tick: performance.now() }
    return utc
  }

  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Content-Type', 'application/json')
    const reply = (status: number, data = {}) => {
      res.statusCode = status
      res.end(JSON.stringify(data))
    }
    const claim = req.method === 'POST'
    if (!claim && req.method !== 'GET') return reply(405)
    const id = req.headers['x-summon-id']
    const saveId = req.headers['x-summon-save']
    if (typeof id !== 'string' || !/^[a-f0-9]{32}$/.test(id)) return reply(400)
    if (typeof saveId !== 'string' || !/^[a-zA-Z0-9_.!~*'()%-]{1,512}$/.test(saveId)) return reply(400)
    try {
      const now = await serverTime(claim)
      const start = dailyWindowStart(new Date(now))
      const receipt = (key: string) => join(directory, start + '-' + createHash('sha256').update(key).digest('hex'))
      const installation = receipt(id)
      const adventure = receipt('save:' + saveId)
      const usedHere = existsSync(installation)
      const usedBySave = existsSync(adventure)
      if (!claim) {
        // Eski sürüm sadece kurulum makbuzu tutuyordu. Eşleşen güncel kaydı da bu hakka bağla.
        if (usedHere && !usedBySave && req.headers['x-summon-last'] === new Date(start).toISOString() &&
          statSync(installation).size === 0) {
          writeFileSync(adventure, '', { flag: 'wx' })
        }
        return reply(200, { now, claimed: usedHere || usedBySave })
      }
      if (req.headers['x-summon-window'] !== String(start)) return reply(409)
      if (usedHere || usedBySave) return reply(409)
      mkdirSync(directory, { recursive: true })
      // İki tarayıcı aynı anda istese de kayıt makbuzunu yalnızca biri oluşturabilir.
      try {
        writeFileSync(adventure, '', { flag: 'wx' })
        try {
          writeFileSync(installation, 'v2', { flag: 'wx' })
        } catch (error) {
          unlinkSync(adventure)
          throw error
        }
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'EEXIST') return reply(409)
        throw error
      }
      return reply(200, { now, claimed: true })
    } catch {
      return reply(503)
    }
  }
}

export function dailySummonApi(): Plugin {
  function install(server: ViteDevServer | PreviewServer) {
    const directory = resolve(server.config.root, '..', '.gatcha-daily')
    server.middlewares.use('/api/summon/daily', dailyMiddleware(directory))
  }
  return { name: 'daily-summon', configureServer: install, configurePreviewServer: install }
}
