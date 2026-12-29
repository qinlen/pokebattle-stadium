const STORAGE_KEY = 'pokebattle.fps.v1'
const listeners = new Set<(enabled: boolean) => void>()

let enabled = false

if (typeof localStorage !== 'undefined') {
  try {
    enabled = localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    /* depolama kapalıysa varsayılan kapalı */
  }
}

export function getFpsCounterEnabled(): boolean {
  return enabled
}

export function setFpsCounterEnabled(next: boolean): void {
  if (next === enabled) return
  enabled = next
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, next ? '1' : '0')
    } catch {
      /* yalnızca bu oturumda geçerli */
    }
  }
  for (const fn of listeners) fn(next)
}

export function subscribeFpsCounter(fn: (enabled: boolean) => void): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
