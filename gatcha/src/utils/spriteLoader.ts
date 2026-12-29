import { useEffect, useState } from 'react'
import { battleSpritePath, getSpriteUrls } from '../data/pokemonData'

export type SpriteStatus = 'pending' | 'ready' | 'failed'

interface CacheEntry {
  status: 'ok' | 'fail'
  url: string
  at: number
}

const STAGE_TIMEOUT = 3000
const STAGE_STAGGER = 600
const FAIL_TTL = 2000

const cache = new Map<string, CacheEntry>()
const inflight = new Map<string, Promise<string | null>>()
const listeners = new Map<string, Set<(src: string | null) => void>>()

const isDead = (entry?: CacheEntry) =>
  Boolean(entry && entry.status === 'fail' && Date.now() - entry.at < FAIL_TTL)

function notify(key: string, src: string | null) {
  const set = listeners.get(key)
  if (!set) return
  for (const fn of set) fn(src)
}

function loadOne(url: string, timeout: number, battle: boolean): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve(false)
      return
    }
    const img = new Image()
    if (battle) img.crossOrigin = 'anonymous'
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
    const candidates = urls.filter((url) => !isDead(cache.get(url)))
    const primary = candidates[0]
    if (primary && cache.get(primary)?.status === 'ok') {
      cache.set(key, { status: 'ok', url: primary, at: Date.now() })
      return primary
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
        void loadOne(url, STAGE_TIMEOUT, key.startsWith('battle:')).then((ok) => {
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

export function spriteRequest(speciesId: string, side: 'front' | 'back' | 'icon', dexNumber?: number, shiny = false, battle = false, still = false) {
  const path = battle && side !== 'icon' ? battleSpritePath(speciesId, side, dexNumber, shiny) : ''
  if (!path) return {
    key: spriteKey(speciesId, side, shiny, dexNumber),
    chain: spriteChain(speciesId, side, dexNumber, shiny),
    battlePath: '',
  }
  const chain = still ? [path + '.png'] : [path + '.gif', path + '.png']
  const fallback = getSpriteUrls(speciesId, side, dexNumber, shiny).primary
  if (fallback) chain.push(fallback)
  return { key: 'battle:' + chain[0], chain, battlePath: path }
}

export function prefetchSprite(key: string, urls: string[]) {
  const known = cache.get(key)
  if (known?.status === 'ok') return Promise.resolve(known.url)
  return resolveChain(key, urls)
}

export function markSpriteBroken(key: string, src: string | null) {
  if (src) cache.set(src, { status: 'fail', url: src, at: Date.now() })
  cache.set(key, { status: 'fail', url: '', at: Date.now() })
  notify(key, null)
}

function spriteState(key: string): { key: string; src: string | null; status: SpriteStatus } {
  const known = cache.get(key)
  if (known?.status === 'ok') return { key, src: known.url, status: 'ready' }
  return { key, src: null, status: isDead(known) ? 'failed' : 'pending' }
}

export function useSpriteSource(key: string, urls: string[]): { src: string | null; status: SpriteStatus } {
  const [state, setState] = useState(() => spriteState(key))

  useEffect(() => {
    if (!urls.length) {
      setState({ key, src: null, status: 'failed' })
      return
    }
    let retries = 0
    let timer: number | undefined
    const retry = () => {
      window.clearTimeout(timer)
      for (const url of urls) {
        if (cache.get(url)?.status === 'fail') cache.delete(url)
      }
      void resolveChain(key, urls)
    }
    const listener = (src: string | null) => {
      window.clearTimeout(timer)
      window.removeEventListener('online', retry)
      setState({ key, src, status: src ? 'ready' : 'failed' })
      if (!src) {
        window.addEventListener('online', retry)
        if (retries < 3) timer = window.setTimeout(retry, FAIL_TTL * 2 ** retries++)
      }
    }
    const set = listeners.get(key) ?? new Set()
    set.add(listener)
    listeners.set(key, set)
    const known = cache.get(key)
    if (known?.status === 'ok') listener(known.url)
    else {
      setState({ key, src: null, status: 'pending' })
      void resolveChain(key, urls)
    }
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('online', retry)
      set.delete(listener)
      if (set.size === 0) listeners.delete(key)
    }
  }, [key, urls])

  return state.key === key ? state : spriteState(key)
}

export function spriteCacheSize() {
  return cache.size
}
