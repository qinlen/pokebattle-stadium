import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ASSET_CACHE_NAME,
  checkForAssetsUpdate,
  downloadMissingAssets,
  formatBytes,
  INSTALLED_BUILD_KEY,
  type AssetManifest,
} from './assetPreloader'

const SAMPLE_MANIFEST: AssetManifest = {
  version: 'v0.51',
  buildId: 'v0.51-abcd1234',
  generatedAt: '2026-12-26T15:00:00.000Z',
  totalBytes: 300_000,
  assets: [
    { url: '/assets/meadow.webp', size: 200_000, kind: 'image' },
    { url: '/assets/MapScreen.js', size: 100_000, kind: 'code' },
  ],
}

function createMemoryStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v) },
    removeItem: (k: string) => { map.delete(k) },
    clear: () => { map.clear() },
  }
}

function createMemoryCaches() {
  const stores = new Map<string, Map<string, Response>>()
  const ensure = (name: string) => {
    let s = stores.get(name)
    if (!s) {
      s = new Map()
      stores.set(name, s)
    }
    return s
  }
  return {
    stores,
    open: vi.fn(async (name: string) => {
      const store = ensure(name)
      return {
        match: vi.fn(async (req: string | Request) => {
          const key = typeof req === 'string' ? req : req.url
          return store.get(key)
        }),
        put: vi.fn(async (req: string | Request, res: Response) => {
          const key = typeof req === 'string' ? req : req.url
          store.set(key, res)
        }),
        keys: vi.fn(async () => [...store.keys()].map((url) => ({ url } as Request))),
        delete: vi.fn(async (req: string | Request) => {
          const key = typeof req === 'string' ? req : req.url
          return store.delete(key)
        }),
      }
    }),
  }
}

describe('assetPreloader', () => {
  const storage = createMemoryStorage()
  let memCaches: ReturnType<typeof createMemoryCaches>

  beforeEach(() => {
    storage.clear()
    memCaches = createMemoryCaches()
    vi.stubGlobal('localStorage', storage)
    vi.stubGlobal('caches', memCaches)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('formats byte sizes cleanly', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(1536)).toBe('1.5 KB')
    expect(formatBytes(250 * 1024)).toBe('250 KB')
    expect(formatBytes(5.24 * 1024 * 1024)).toBe('5.2 MB')
  })

  it('returns unavailable when manifest fetch fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 404 })))
    const res = await checkForAssetsUpdate({ manifestUrl: 'https://example.test/asset-manifest.json' })
    expect(res.status).toBe('unavailable')
    expect(res.missingAssets).toHaveLength(0)
  })

  it('detects initial-download, up-to-date, and update-available states', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(SAMPLE_MANIFEST), { status: 200 })),
    )

    const initial = await checkForAssetsUpdate({ manifestUrl: 'https://example.test/asset-manifest.json' })
    expect(initial.status).toBe('initial-download')
    expect(initial.missingAssets).toHaveLength(2)
    expect(initial.missingBytes).toBe(300_000)
    expect(initial.needsReload).toBe(false)

    // Pre-populate cache & installedBuild -> up-to-date
    const cache = await memCaches.open(ASSET_CACHE_NAME)
    await cache.put('/assets/meadow.webp', new Response('img'))
    await cache.put('/assets/MapScreen.js', new Response('js'))
    storage.setItem(INSTALLED_BUILD_KEY, SAMPLE_MANIFEST.buildId)

    const upToDate = await checkForAssetsUpdate({ manifestUrl: 'https://example.test/asset-manifest.json' })
    expect(upToDate.status).toBe('up-to-date')
    expect(upToDate.missingAssets).toHaveLength(0)

    // Older installedBuild -> update-available
    storage.setItem(INSTALLED_BUILD_KEY, 'v0.50-old')
    const update = await checkForAssetsUpdate({ manifestUrl: 'https://example.test/asset-manifest.json' })
    expect(update.status).toBe('update-available')
    expect(update.needsReload).toBe(true)
  })

  it('downloads missing assets, purges stale cache entries, emits progress, and saves buildId', async () => {
    const cache = await memCaches.open(ASSET_CACHE_NAME)
    await cache.put('/assets/stale-old.webp', new Response('stale'))

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => new Response(`data:${url}`, { status: 200 })),
    )

    const progressEvents: number[] = []
    const result = await downloadMissingAssets(
      SAMPLE_MANIFEST,
      SAMPLE_MANIFEST.assets,
      (p) => progressEvents.push(p.percent),
    )

    expect(result).toEqual({ ok: true, failedCount: 0 })
    expect(progressEvents[0]).toBe(0)
    expect(progressEvents[progressEvents.length - 1]).toBe(100)
    expect(storage.getItem(INSTALLED_BUILD_KEY)).toBe(SAMPLE_MANIFEST.buildId)
    expect(await cache.match('/assets/stale-old.webp')).toBeUndefined()
    expect(await cache.match('/assets/meadow.webp')).toBeDefined()
    expect(await cache.match('/assets/MapScreen.js')).toBeDefined()
  })
})
