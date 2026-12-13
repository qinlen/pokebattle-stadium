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

if (typeof localStorage !== 'undefined') {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (isQuality(stored)) current = stored
  } catch {
    /* depolama kapalıysa varsayılan kalır */
  }
}

export function getVfxQuality(): VfxQuality {
  return current
}

export function vfxScale(): number {
  return VFX_SCALE[current]
}

export function setVfxQuality(next: VfxQuality) {
  if (!isQuality(next) || next === current) return
  current = next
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
