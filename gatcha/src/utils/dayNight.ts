export type DayPhase = 'dawn' | 'day' | 'dusk' | 'night'

export interface MapTint {
  phase: DayPhase
  label: string
  color: string
  opacity: number
}

const PHASE_LABEL: Record<DayPhase, string> = {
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

export function dayPhase(hour: number): DayPhase {
  const h = ((Math.floor(hour) % 24) + 24) % 24
  if (h >= 5 && h < 8) return 'dawn'
  if (h >= 8 && h < 18) return 'day'
  if (h >= 18 && h < 21) return 'dusk'
  return 'night'
}

export function mapTint(regionId: string, hour: number): MapTint {
  const phase = dayPhase(hour)
  const palette = REGION_TINT[regionId] ?? FALLBACK_TINT
  const color = phase === 'day' ? '#ffffff' : palette[phase]
  return { phase, label: PHASE_LABEL[phase], color, opacity: PHASE_OPACITY[phase] }
}

export const MAP_TINT_INTERVAL_MS = 60_000
