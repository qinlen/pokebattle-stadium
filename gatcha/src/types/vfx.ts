import type { BallType, PokemonType } from './battle'

export type VfxKind =
  | 'cast'
  | 'impact'
  | 'faint'
  | 'awaken'
  | 'evolve'
  | 'catch'
  | 'shieldBreak'
  | 'levelUp'
  | 'weatherShift'

export type VfxSide = 'player' | 'foe' | 'arena'

const landing = 2020
export const CAPTURE_MS = {
  contact: 540, rebound: 820, beam: 860, pull: 1030, close: 1630, land: landing,
  shakes: [landing, 2550, 3080], verdict: 3580, end: 5000,
} as const

export const captureDuration = (caught: boolean) => CAPTURE_MS.end + (caught ? 950 : 0)

export interface VfxEvent {
  id: string
  kind: VfxKind
  side: VfxSide
  startedAt: number
  duration: number
  seed: number
  uid?: string
  type?: PokemonType
  intensity?: number
  capture?: { ball: BallType; caught: boolean }
}

export const VFX_DURATION: Record<VfxKind, number> = {
  cast: 420,
  impact: 650,
  faint: 900,
  awaken: 1400,
  evolve: 1200,
  catch: CAPTURE_MS.end,
  shieldBreak: 700,
  levelUp: 900,
  weatherShift: 800,
}

export const VFX_KINDS = Object.keys(VFX_DURATION) as VfxKind[]

export const VFX_LABELS: Record<VfxKind, string> = {
  cast: 'Hamle hazırlığı',
  impact: 'Çarpma',
  faint: 'Bayılma',
  awaken: 'Mega uyanış',
  evolve: 'Evrim',
  catch: 'Yakalama',
  shieldBreak: 'Kalkan kırılması',
  levelUp: 'Seviye atlama',
  weatherShift: 'Hava değişimi',
}

export function makeVfxEvent(
  kind: VfxKind,
  side: VfxSide,
  seq: number,
  extra: Pick<VfxEvent, 'uid' | 'type' | 'intensity' | 'capture'> = {},
): VfxEvent {
  return {
    id: `${kind}-${seq}`,
    kind,
    side,
    startedAt: typeof performance !== 'undefined' ? performance.now() : Date.now(),
    duration: kind === 'catch' && extra.capture ? captureDuration(extra.capture.caught) : VFX_DURATION[kind],
    seed: (Math.imul(seq + 1, 0x9e3779b1) >>> 0) / 4294967296,
    ...extra,
  }
}
