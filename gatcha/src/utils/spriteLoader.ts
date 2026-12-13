import { useEffect, useState } from 'react'
import { getSpriteUrls } from '../data/pokemonData'

export type SpriteStatus = 'pending' | 'ready' | 'failed'

interface CacheEntry {
  status: 'ok' | 'fail'
  url: string
  at: number
}

const STORAGE_KEY = 'pokebattle.sprite.v1'
const STORAGE_LIMIT = 400
const STAGE_TIMEOUT = 3000
const STAGE_STAGGER = 600
const FAIL_TTL = 15000
const PENDING_CAP = 9000

const cache = new Map<string, CacheEntry>()
const inflight = new Map<string, Promise<string | null>>()
const listeners = new Map<string, Set<(src: string | null) => void>>()

const isDead = (entry?: CacheEntry) =>
  Boolean(entry && entry.status === 'fail' && Date.now() - entry.at < FAIL_TTL)

export const needsCors = (url: string) => url.startsWith('https://raw.githubusercontent.com/')

function readStore(): Record<string, string> {
  if (typeof localStorage === 'undefined') return {}
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<string, string>
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function writeStore(next: Record<string, string>) {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    /* depolama kapalıysa yalnızca bu oturumda geçerli */
  }
}

function remember(key: string, url: string) {
  const store = readStore()
  store[key] = url
  const keys = Object.keys(store)
  if (keys.length > STORAGE_LIMIT) {
    for (const stale of keys.slice(0, keys.length - STORAGE_LIMIT)) delete store[stale]
  }
  writeStore(store)
}

function notify(key: string, src: string | null) {
  const set = listeners.get(key)
  if (!set) return
  for (const fn of set) fn(src)
}

function loadOne(url: string, timeout: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve(false)
      return
    }
    const img = new Image()
    if (needsCors(url)) img.crossOrigin = 'anonymous'
    let settled = false
    const finish = (ok: boolean) => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      img.onload = null
      img.onerror = null
      resolve(ok)
    }
    const timer = window.setTimeout(() => finish(false), timeout)
    img.onload = () => finish(img.naturalWidth > 0)
    img.onerror = () => finish(false)
    img.src = url
  })
}

export function resolveChain(key: string, urls: string[]): Promise<string | null> {
  const existing = inflight.get(key)
  if (existing) return existing
  const task = (async () => {
    const stored = readStore()[key]
    const chain = stored ? [stored, ...urls.filter((u) => u !== stored)] : urls
    const candidates = chain.filter((url) => !isDead(cache.get(url)))
    for (const url of candidates) {
      if (cache.get(url)?.status === 'ok') {
        cache.set(key, { status: 'ok', url, at: Date.now() })
        return url
      }
    }
    if (candidates.length === 0) {
      cache.set(key, { status: 'fail', url: '', at: Date.now() })
      return null
    }
    const winner = await new Promise<string | null>((resolve) => {
      let settled = false
      let pending = candidates.length
      let next = 0
      const timers: number[] = []
      const finish = (url: string | null) => {
        if (settled) return
        settled = true
        for (const timer of timers) window.clearTimeout(timer)
        resolve(url)
      }
      const launch = () => {
        if (settled || next >= candidates.length) return
        const url = candidates[next]
        next += 1
        void loadOne(url, STAGE_TIMEOUT).then((ok) => {
          cache.set(url, { status: ok ? 'ok' : 'fail', url, at: Date.now() })
          if (ok) {
            finish(url)
            return
          }
          pending -= 1
          if (pending === 0) {
            finish(null)
            return
          }
          launch()
        })
      }
      launch()
      for (let index = 1; index < candidates.length; index += 1) {
        timers.push(window.setTimeout(() => launch(), index * STAGE_STAGGER))
      }
    })
    if (winner) {
      cache.set(key, { status: 'ok', url: winner, at: Date.now() })
      remember(key, winner)
      return winner
    }
    cache.set(key, { status: 'fail', url: '', at: Date.now() })
    return null
  })()
  inflight.set(key, task)
  task.then((src) => {
    inflight.delete(key)
    notify(key, src)
  })
  return task
}

export function spriteKey(speciesId: string, side: string, shiny: boolean, dexNumber?: number) {
  return `${speciesId.toLowerCase()}|${side}|${shiny ? 1 : 0}|${dexNumber ?? 0}`
}

export function spriteChain(speciesId: string, side: 'front' | 'back' | 'icon', dexNumber?: number, shiny = false) {
  const urls = getSpriteUrls(speciesId, side, dexNumber, shiny)
  return [urls.primary, urls.fallback, urls.tertiary].filter(Boolean)
}

export function prefetchSprite(key: string, urls: string[]) {
  const known = cache.get(key)
  if (known?.status === 'ok') return
  void resolveChain(key, urls)
}

export function markSpriteBroken(key: string, src: string | null) {
  if (src) cache.set(src, { status: 'fail', url: src, at: Date.now() })
  cache.set(key, { status: 'fail', url: '', at: Date.now() })
  notify(key, null)
}

export function useSpriteSource(key: string, urls: string[]): { src: string | null; status: SpriteStatus } {
  const [state, setState] = useState<{ src: string | null; status: SpriteStatus }>(() => {
    const known = cache.get(key)
    if (known?.status === 'ok') return { src: known.url, status: 'ready' }
    if (isDead(known)) return { src: null, status: 'failed' }
    return { src: null, status: 'pending' }
  })

  useEffect(() => {
    const known = cache.get(key)
    if (known?.status === 'ok') {
      setState({ src: known.url, status: 'ready' })
      return
    }
    if (isDead(known)) {
      setState({ src: null, status: 'failed' })
      return
    }
    let active = true
    setState({ src: null, status: 'pending' })
    const cap = window.setTimeout(() => {
      if (active) setState((prev) => (prev.status === 'pending' ? { src: null, status: 'failed' } : prev))
    }, PENDING_CAP)
    const listener = (src: string | null) => {
      if (!active) return
      window.clearTimeout(cap)
      setState({ src, status: src ? 'ready' : 'failed' })
    }
    const set = listeners.get(key) ?? new Set()
    set.add(listener)
    listeners.set(key, set)
    void resolveChain(key, urls).then((src) => {
      if (!active) return
      window.clearTimeout(cap)
      setState({ src, status: src ? 'ready' : 'failed' })
    })
    return () => {
      active = false
      window.clearTimeout(cap)
      set.delete(listener)
      if (set.size === 0) listeners.delete(key)
    }
  }, [key, urls])

  return state
}

export function spriteCacheSize() {
  return cache.size
}
