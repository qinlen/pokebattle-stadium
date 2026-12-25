// Yalnızca hazırlık ve okuma süreleri değişir. Temas ve bayılma süreleri
// ilgili animasyonun kendi saatinden gelir.
export const battlePaces = {
  normal: { label: 'Normal', prepare: 240, read: 1040, effect: 340, short: 640 },
  fast: { label: 'Hızlı', prepare: 110, read: 760, effect: 220, short: 410 },
  rapid: { label: 'Çok hızlı', prepare: 0, read: 550, effect: 140, short: 260 },
} as const
export type BattlePace = keyof typeof battlePaces

const key = 'pokebattle_battle_pace'
let current: BattlePace = 'normal'
try {
  const saved = localStorage.getItem(key)
  if (saved === 'fast' || saved === 'rapid') current = saved
} catch { /* Depolama kapalıysa tercih bu oturumda geçerli. */ }

const listeners = new Set<() => void>()

export const battlePace = () => battlePaces[current]
export const getBattlePace = (): BattlePace => current
export function setBattlePace(next: BattlePace) {
  if (next === current) return
  current = next
  try { localStorage.setItem(key, current) } catch { /* Oturum içi tercih korunur. */ }
  for (const listener of listeners) listener()
}
export function subscribeBattlePace(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
export function cycleBattlePace() {
  setBattlePace(current === 'normal' ? 'fast' : current === 'fast' ? 'rapid' : 'normal')
  return battlePace()
}
