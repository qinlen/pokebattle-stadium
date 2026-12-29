export type VfxQuality = 'low' | 'medium' | 'high'

export const VFX_QUALITY_ORDER: VfxQuality[] = ['low', 'medium', 'high']

export const VFX_SCALE: Record<VfxQuality, number> = { low: 0.4, medium: 1, high: 1.6 }

export const VFX_QUALITY_LABEL: Record<VfxQuality, string> = {
  low: 'Düşük',
  medium: 'Orta',
  high: 'Yüksek',
}

const STORAGE_KEY = 'pokebattle.vfx.v1'
const listeners = new Set<(quality: VfxQuality) => void>()

let current: VfxQuality = 'medium'

function isQuality(value: unknown): value is VfxQuality {
  return value === 'low' || value === 'medium' || value === 'high'
}

export function isConstrainedDevice(): boolean {
  if (typeof window === 'undefined') return false
  const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches
  const touchTablet = (navigator.maxTouchPoints ?? 0) > 0 && Math.max(window.innerWidth, window.innerHeight) <= 1600
  const lowCores = typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4
  return coarse || touchTablet || lowCores
}

export function isBalancedPerf(): boolean {
  return current === 'low' || (current === 'medium' && isConstrainedDevice())
}

export function syncVfxDocumentAttributes() {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.dataset.vfxQuality = current
  root.dataset.perfMode = isBalancedPerf() ? 'balanced' : 'full'
}

if (typeof localStorage !== 'undefined') {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (isQuality(stored)) current = stored
  } catch {
    /* depolama kapalıysa varsayılan kalır */
  }
}

syncVfxDocumentAttributes()

export function getVfxQuality(): VfxQuality {
  return current
}

export function vfxScale(): number {
  return VFX_SCALE[current]
}

export function setVfxQuality(next: VfxQuality) {
  if (!isQuality(next) || next === current) return
  current = next
  syncVfxDocumentAttributes()
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      /* depolama kapalıysa yalnızca bu oturumda geçerli */
    }
  }
  for (const fn of listeners) fn(next)
}

export function cycleVfxQuality(): VfxQuality {
  const index = VFX_QUALITY_ORDER.indexOf(current)
  const next = VFX_QUALITY_ORDER[(index + 1) % VFX_QUALITY_ORDER.length]
  setVfxQuality(next)
  return next
}

export function subscribeVfxQuality(fn: (quality: VfxQuality) => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export function scaledCount(base: number, scale = vfxScale()): number {
  return Math.max(1, Math.round(base * scale))
}
