import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import { applyPendingUpdate, canAutoReloadForBuild, markAutoReloadAttempt } from './assetPreloader'

const CHUNK_RELOAD_TAG = 'chunk-load-recovery'

const CHUNK_ERROR_PATTERNS = [
  'failed to fetch dynamically imported module',
  'importing a module script failed',
  'error loading dynamically imported module',
  'chunkloaderror',
  'loading chunk',
  'loading css chunk',
]

let beforeReloadHook: (() => void) | null = null

export function registerBeforeChunkReload(hook: (() => void) | null): void {
  beforeReloadHook = hook
}

export function isChunkLoadError(error: unknown): boolean {
  const text = (
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === 'string'
        ? error
        : String(error ?? '')
  ).toLowerCase()
  return CHUNK_ERROR_PATTERNS.some((pattern) => text.includes(pattern))
}

export function recoverFromChunkError(tag = CHUNK_RELOAD_TAG): boolean {
  if (!canAutoReloadForBuild(tag)) return false
  markAutoReloadAttempt(tag)
  try {
    beforeReloadHook?.()
  } catch {
    // Kayıt hatası kurtarma yenilemesini engellemesin.
  }
  void applyPendingUpdate({ buildId: `sync-${Date.now()}` })
  return true
}

/**
 * Yeni sürüm yayınlandığında silinen eski lazy JS/CSS parçalarına denk gelinirse
 * önce 1 kez yeniden dener; hâlâ 404/chunk hatasıysa ilerlemeyi kaydedip otomatik yeniler.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
): LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      return await factory()
    } catch (firstErr) {
      if (!isChunkLoadError(firstErr)) throw firstErr
      await new Promise((resolve) => globalThis.setTimeout(resolve, 250))
      try {
        return await factory()
      } catch (secondErr) {
        if (isChunkLoadError(secondErr) && recoverFromChunkError()) {
          // Sayfa yenilenirken hata ekranı parlamasın diye çözülmemiş promise döndür.
          return await new Promise<{ default: T }>(() => {})
        }
        throw secondErr
      }
    }
  })
}
