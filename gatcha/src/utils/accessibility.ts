export type MotionPreference = 'system' | 'reduce'
export type TextSizePreference = 'normal' | 'large'

export interface AccessibilitySettings {
  motion: MotionPreference
  textSize: TextSizePreference
}

const STORAGE_KEY = 'pokebattle.accessibility.v1'
const DEFAULTS: AccessibilitySettings = { motion: 'system', textSize: 'normal' }

function load(): AccessibilitySettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULTS }
    const parsed = JSON.parse(raw) as Partial<AccessibilitySettings>
    return {
      motion: parsed.motion === 'reduce' ? 'reduce' : 'system',
      textSize: parsed.textSize === 'large' ? 'large' : 'normal',
    }
  } catch {
    return { ...DEFAULTS }
  }
}

let settings = load()
const listeners = new Set<() => void>()

function persist() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)) } catch { /* Tercih bu oturumda geçerli. */ }
}

function emit() {
  for (const listener of listeners) listener()
}

export function getAccessibilitySettings(): AccessibilitySettings {
  return { ...settings }
}

export function setMotionPreference(motion: MotionPreference) {
  if (settings.motion === motion) return
  settings = { ...settings, motion }
  persist()
  applyAccessibility()
  emit()
}

export function setTextSizePreference(textSize: TextSizePreference) {
  if (settings.textSize === textSize) return
  settings = { ...settings, textSize }
  persist()
  applyAccessibility()
  emit()
}

export function prefersReducedMotion(): boolean {
  if (settings.motion === 'reduce') return true
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function applyAccessibility() {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.classList.toggle('a11y-reduce-motion', settings.motion === 'reduce')
  root.dataset.textSize = settings.textSize
  root.style.fontSize = settings.textSize === 'large' ? '19px' : ''
}

export function subscribeAccessibility(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function watchReducedMotion(callback: (reduced: boolean) => void) {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => {}
  const query = window.matchMedia('(prefers-reduced-motion: reduce)')
  const notify = () => callback(prefersReducedMotion())
  query.addEventListener?.('change', notify)
  const unsubscribe = subscribeAccessibility(notify)
  return () => {
    query.removeEventListener?.('change', notify)
    unsubscribe()
  }
}

applyAccessibility()
