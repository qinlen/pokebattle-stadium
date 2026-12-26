import { APP_VERSION, RUNNING_CODE_HASH } from './appVersion'

export const ASSET_CACHE_NAME = 'pokebattle-assets-v1'
export const SHELL_CACHE_PREFIX = 'pokebattle-shell-'
export const INSTALLED_BUILD_KEY = 'pokebattle.installedBuild'
export const AUTO_RELOAD_ATTEMPT_KEY = 'pokebattle.autoReloadAttempt'
const AUTO_RELOAD_COOLDOWN_MS = 90_000
const DEFAULT_CONCURRENCY = 4
const DEFAULT_TIMEOUT_MS = 4000

export type PreloadAssetKind = 'video' | 'image' | 'code'

export interface PreloadAssetEntry {
  url: string
  size: number
  kind: PreloadAssetKind
}

export interface AssetManifest {
  version: string
  buildId: string
  codeHash?: string
  mandatory?: boolean
  generatedAt: string
  totalBytes: number
  assets: PreloadAssetEntry[]
}

export type AssetsUpdateStatus = 'unavailable' | 'up-to-date' | 'initial-download' | 'update-available'

export interface AssetsUpdateCheckResult {
  status: AssetsUpdateStatus
  manifest?: AssetManifest
  missingAssets: PreloadAssetEntry[]
  missingBytes: number
  needsReload: boolean
  /** Canlı kod/oyun matematiği çalışan sürümden farklıysa true (zorunlu güncelleme). */
  mandatory: boolean
}

export interface AssetDownloadProgress {
  loadedBytes: number
  totalBytes: number
  completedFiles: number
  totalFiles: number
  currentKind: PreloadAssetKind | null
  percent: number
}

export function formatBytes(bytes: number): string {
  const safe = Number.isFinite(bytes) && bytes > 0 ? bytes : 0
  if (safe < 1024) return `${Math.round(safe)} B`
  if (safe < 1024 * 1024) return `${(safe / 1024).toFixed(safe >= 100 * 1024 ? 0 : 1)} KB`
  return `${(safe / (1024 * 1024)).toFixed(1)} MB`
}

function isValidManifest(raw: unknown): raw is AssetManifest {
  if (!raw || typeof raw !== 'object') return false
  const obj = raw as Partial<AssetManifest>
  return (
    typeof obj.version === 'string' &&
    obj.version.length > 0 &&
    typeof obj.buildId === 'string' &&
    obj.buildId.length > 0 &&
    Array.isArray(obj.assets) &&
    obj.assets.every(
      (a) =>
        Boolean(a) &&
        typeof a.url === 'string' &&
        a.url.length > 0 &&
        typeof a.size === 'number' &&
        Number.isFinite(a.size) &&
        a.size >= 0 &&
        (a.kind === 'video' || a.kind === 'image' || a.kind === 'code'),
    )
  )
}

function resolveRequestUrl(url: string): string {
  try {
    if (typeof window !== 'undefined' && window.location?.href) {
      return new URL(url, window.location.href).href
    }
  } catch {
    // Fallback to raw url
  }
  return url
}

export function isCodeUpdateRequired(
  manifest: Pick<AssetManifest, 'version' | 'codeHash' | 'mandatory'>,
  runningVersion = APP_VERSION,
  runningCodeHash = RUNNING_CODE_HASH,
): boolean {
  if (manifest.mandatory === false) return false
  const hasRunningHash = Boolean(runningCodeHash && runningCodeHash !== 'dev')
  if (hasRunningHash && manifest.codeHash) {
    return manifest.codeHash !== runningCodeHash || manifest.version !== runningVersion
  }
  if (hasRunningHash) {
    return manifest.version !== runningVersion
  }
  return false
}

export function canAutoReloadForBuild(buildId: string, now = Date.now()): boolean {
  if (typeof sessionStorage === 'undefined') return true
  try {
    const raw = sessionStorage.getItem(AUTO_RELOAD_ATTEMPT_KEY)
    if (!raw) return true
    const parsed = JSON.parse(raw) as { buildId?: string; at?: number }
    if (parsed.buildId === buildId && typeof parsed.at === 'number' && now - parsed.at < AUTO_RELOAD_COOLDOWN_MS) {
      return false
    }
  } catch {
    return true
  }
  return true
}

export function markAutoReloadAttempt(buildId: string, now = Date.now()): void {
  if (typeof sessionStorage === 'undefined') return
  try {
    sessionStorage.setItem(AUTO_RELOAD_ATTEMPT_KEY, JSON.stringify({ buildId, at: now }))
  } catch {
    // Depolama kapalıysa yoksay.
  }
}

export async function checkForAssetsUpdate(options?: {
  manifestUrl?: string
  timeoutMs?: number
  runningVersion?: string
  runningCodeHash?: string
}): Promise<AssetsUpdateCheckResult> {
  const manifestUrl = options?.manifestUrl
  if (import.meta.env.DEV && !manifestUrl) {
    return { status: 'unavailable', missingAssets: [], missingBytes: 0, needsReload: false, mandatory: false }
  }

  const target = manifestUrl ?? `./asset-manifest.json?t=${Date.now()}`
  const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const controller = new AbortController()
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs)

  let manifest: AssetManifest
  try {
    const res = await fetch(target, { cache: 'no-store', signal: controller.signal })
    if (!res.ok) {
      return { status: 'unavailable', missingAssets: [], missingBytes: 0, needsReload: false, mandatory: false }
    }
    const parsed: unknown = await res.json()
    if (!isValidManifest(parsed)) {
      return { status: 'unavailable', missingAssets: [], missingBytes: 0, needsReload: false, mandatory: false }
    }
    manifest = parsed
  } catch {
    return { status: 'unavailable', missingAssets: [], missingBytes: 0, needsReload: false, mandatory: false }
  } finally {
    globalThis.clearTimeout(timer)
  }

  let installedBuild: string | null = null
  try {
    installedBuild = typeof localStorage !== 'undefined' ? localStorage.getItem(INSTALLED_BUILD_KEY) : null
  } catch {
    installedBuild = null
  }

  const missingAssets: PreloadAssetEntry[] = []
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(ASSET_CACHE_NAME)
      for (const asset of manifest.assets) {
        const hit = await cache.match(asset.url)
        if (!hit) missingAssets.push(asset)
      }
    } catch {
      missingAssets.push(...manifest.assets)
    }
  } else {
    missingAssets.push(...manifest.assets)
  }

  const missingBytes = missingAssets.reduce((sum, item) => sum + item.size, 0)
  const mandatory = isCodeUpdateRequired(
    manifest,
    options?.runningVersion ?? APP_VERSION,
    options?.runningCodeHash ?? RUNNING_CODE_HASH,
  )
  const installedMismatch = Boolean(installedBuild && installedBuild !== manifest.buildId)
  const needsReload = mandatory || installedMismatch

  if (needsReload) {
    return { status: 'update-available', manifest, missingAssets, missingBytes, needsReload: true, mandatory }
  }
  if (missingAssets.length > 0) {
    return { status: 'initial-download', manifest, missingAssets, missingBytes, needsReload: false, mandatory: false }
  }
  return { status: 'up-to-date', manifest, missingAssets: [], missingBytes: 0, needsReload: false, mandatory: false }
}

export async function downloadMissingAssets(
  manifest: AssetManifest,
  missingAssets: PreloadAssetEntry[],
  onProgress?: (progress: AssetDownloadProgress) => void,
  signal?: AbortSignal,
): Promise<{ ok: boolean; failedCount: number }> {
  const totalFiles = missingAssets.length
  const totalBytes = missingAssets.reduce((sum, item) => sum + item.size, 0)
  let loadedBytes = 0
  let completedFiles = 0
  let failedCount = 0

  const emit = (currentKind: PreloadAssetKind | null) => {
    const percent = totalBytes > 0
      ? Math.min(100, Math.round((loadedBytes / totalBytes) * 100))
      : totalFiles > 0
        ? Math.min(100, Math.round((completedFiles / totalFiles) * 100))
        : 100
    onProgress?.({ loadedBytes, totalBytes, completedFiles, totalFiles, currentKind, percent })
  }

  let cache: Cache | null = null
  if (typeof caches !== 'undefined') {
    try {
      cache = await caches.open(ASSET_CACHE_NAME)
      const validUrls = new Set(manifest.assets.map((a) => resolveRequestUrl(a.url)))
      const cachedRequests = await cache.keys()
      await Promise.all(
        cachedRequests
          .filter((req) => !validUrls.has(resolveRequestUrl(req.url)))
          .map((req) => cache!.delete(req)),
      )
    } catch {
      cache = null
    }
  }

  emit(missingAssets[0]?.kind ?? null)

  let cursor = 0
  const worker = async () => {
    while (cursor < totalFiles) {
      if (signal?.aborted) {
        failedCount += 1
        return
      }
      const idx = cursor
      cursor += 1
      const asset = missingAssets[idx]
      try {
        const res = await fetch(asset.url, { cache: 'reload', signal })
        if (!res.ok) {
          failedCount += 1
          continue
        }
        if (cache) {
          await cache.put(asset.url, res.clone())
        }
        loadedBytes += asset.size
        completedFiles += 1
        emit(asset.kind)
      } catch {
        failedCount += 1
      }
    }
  }

  const workers = Array.from({ length: Math.min(DEFAULT_CONCURRENCY, Math.max(1, totalFiles)) }, () => worker())
  await Promise.all(workers)

  if (failedCount === 0 && !signal?.aborted) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(INSTALLED_BUILD_KEY, manifest.buildId)
      }
    } catch {
      // Depolama kapalıysa yoksay.
    }
    return { ok: true, failedCount: 0 }
  }

  return { ok: false, failedCount }
}

export async function purgeShellCaches(): Promise<void> {
  if (typeof caches === 'undefined') return
  try {
    const keys = await caches.keys()
    await Promise.all(
      keys
        .filter((k) => k.startsWith(SHELL_CACHE_PREFIX))
        .map((k) => caches.delete(k)),
    )
  } catch {
    // Önbellek erişilemiyorsa yoksay.
  }
}

export async function applyPendingUpdate(options?: { buildId?: string }): Promise<void> {
  await purgeShellCaches()
  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration()
      await reg?.update()
      if (reg?.waiting) {
        reg.waiting.postMessage({ type: 'SKIP_WAITING' })
      }
    }
  } catch {
    // Güncelleme kontrolü başarısız olsa da sayfayı yenile.
  }
  if (typeof window !== 'undefined') {
    if (options?.buildId) {
      try {
        const url = new URL(window.location.href)
        url.searchParams.set('v', options.buildId)
        window.location.replace(url.toString())
        return
      } catch {
        // Fallback to standard reload
      }
    }
    window.location.reload()
  }
}
