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
  dawn: 0.12,
  day: 0,
  dusk: 0.2,
  night: 0.44,
}

const REGION_TINT: Record<string, { dawn: string; dusk: string; night: string }> = {
  'verdant-meadow': { dawn: '#f9a8d4', dusk: '#f59e0b', night: '#1e3a8a' },
  'azure-coast': { dawn: '#a5f3fc', dusk: '#f97316', night: '#0c4a6e' },
  'crimson-caldera': { dawn: '#fecaca', dusk: '#dc2626', night: '#450a0a' },
  'obsidian-mines': { dawn: '#ddd6fe', dusk: '#7c3aed', night: '#1e1b4b' },
  'aether-ruins': { dawn: '#fde68a', dusk: '#d97706', night: '#312e81' },
  'apex-sanctum': { dawn: '#fbcfe8', dusk: '#a21caf', night: '#1e1b4b' },
}

const FALLBACK_TINT = { dawn: '#fbcfe8', dusk: '#f59e0b', night: '#1e293b' }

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
