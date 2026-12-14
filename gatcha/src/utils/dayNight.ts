export type EncounterPeriod = 'day' | 'night'
export type DayPhase = 'dawn' | 'dusk' | EncounterPeriod

export const PERIOD_MS = 15 * 60_000
export const CYCLE_MS = PERIOD_MS * 2

// A new adventure starts at 06:00. A full game day takes 30 minutes of play.
export function gameTimeAt(elapsedMs: number) {
  const ms = Number.isFinite(elapsedMs) && elapsedMs > 0 ? elapsedMs % CYCLE_MS : 0
  const period: EncounterPeriod = ms < PERIOD_MS ? 'day' : 'night'
  const hour = (6 + ms * 12 / PERIOD_MS) % 24
  const remainingSeconds = Math.ceil((PERIOD_MS - ms % PERIOD_MS) / 1000)
  return { period, hour, remainingSeconds }
}

export interface MapTint {
  phase: DayPhase
  label: string
  color: string
  opacity: number
  nightAmount: number
  twilight: number
}

export const PHASE_LABEL: Record<DayPhase, string> = {
  dawn: 'Şafak',
  day: 'Gündüz',
  dusk: 'Akşam',
  night: 'Gece',
}

const PHASE_OPACITY: Record<DayPhase, number> = {
  dawn: 0.08,
  day: 0,
  dusk: 0.12,
  night: 0.22,
}

export const MAP_TINT_MAX_OPACITY = 0.22

const REGION_TINT: Record<string, { dawn: string; dusk: string; night: string }> = {
  'verdant-meadow': { dawn: '#f9a8d4', dusk: '#f59e0b', night: '#3b5bab' },
  'azure-coast': { dawn: '#a5f3fc', dusk: '#f97316', night: '#2b6f96' },
  'crimson-caldera': { dawn: '#fecaca', dusk: '#dc2626', night: '#7a3b3b' },
  'obsidian-mines': { dawn: '#ddd6fe', dusk: '#7c3aed', night: '#4b4a86' },
  'aether-ruins': { dawn: '#fde68a', dusk: '#d97706', night: '#55529b' },
  'apex-sanctum': { dawn: '#fbcfe8', dusk: '#a21caf', night: '#4b4a86' },
}

const FALLBACK_TINT = { dawn: '#fbcfe8', dusk: '#f59e0b', night: '#4a5568' }

function wrapHour(hour: number) {
  return ((hour % 24) + 24) % 24
}

export function dayPhase(hour: number): DayPhase {
  const h = wrapHour(hour)
  if (h >= 5 && h < 7) return 'dawn'
  if (h >= 7 && h < 17) return 'day'
  if (h >= 17 && h < 19) return 'dusk'
  return 'night'
}

export function mapTint(regionId: string, hour: number): MapTint {
  const phase = dayPhase(hour)
  const palette = REGION_TINT[regionId] ?? FALLBACK_TINT
  const color = phase === 'day' ? '#ffffff' : palette[phase]
  const h = wrapHour(hour)
  const t = phase === 'dawn' ? (7 - h) / 2 : phase === 'dusk' ? (h - 17) / 2 : phase === 'night' ? 1 : 0
  const nightAmount = t * t * (3 - 2 * t)
  const twilight = 4 * nightAmount * (1 - nightAmount)
  return { phase, label: PHASE_LABEL[phase], color, opacity: PHASE_OPACITY[phase], nightAmount, twilight }
}
