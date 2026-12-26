import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isChunkLoadError, recoverFromChunkError, registerBeforeChunkReload } from './lazyWithRetry'
import * as assetPreloader from './assetPreloader'

function createMemoryStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v) },
    removeItem: (k: string) => { map.delete(k) },
    clear: () => { map.clear() },
  }
}

describe('lazyWithRetry chunk recovery', () => {
  const session = createMemoryStorage()

  beforeEach(() => {
    session.clear()
    vi.stubGlobal('sessionStorage', session)
    registerBeforeChunkReload(null)
  })

  afterEach(() => {
    registerBeforeChunkReload(null)
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('detects dynamic import / stale chunk errors across browsers', () => {
    expect(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: https://qinlen.github.io/assets/SeasonSummary-CioTVqcD.js'))).toBe(true)
    expect(isChunkLoadError(new Error('Importing a module script failed.'))).toBe(true)
    expect(isChunkLoadError(new Error('error loading dynamically imported module'))).toBe(true)
    expect(isChunkLoadError(new Error('ChunkLoadError: Loading chunk 12 failed'))).toBe(true)
    expect(isChunkLoadError(new Error('Cannot read properties of undefined'))).toBe(false)
  })

  it('flushes save hook, triggers update reload once, and blocks reload loops', () => {
    const applySpy = vi.spyOn(assetPreloader, 'applyPendingUpdate').mockResolvedValue()
    const saveSpy = vi.fn()
    registerBeforeChunkReload(saveSpy)

    expect(recoverFromChunkError('test-chunk')).toBe(true)
    expect(saveSpy).toHaveBeenCalledTimes(1)
    expect(applySpy).toHaveBeenCalledTimes(1)

    // Second immediate attempt within cooldown is blocked by loop guard
    expect(recoverFromChunkError('test-chunk')).toBe(false)
    expect(applySpy).toHaveBeenCalledTimes(1)
  })
})
