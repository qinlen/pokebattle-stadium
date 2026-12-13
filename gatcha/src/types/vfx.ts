import type { PokemonType } from './battle'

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
}

export const VFX_DURATION: Record<VfxKind, number> = {
  cast: 420,
  impact: 650,
  faint: 900,
  awaken: 1400,
  evolve: 1200,
  catch: 1500,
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
  extra: { uid?: string; type?: PokemonType; intensity?: number } = {},
): VfxEvent {
  return {
    id: `${kind}-${seq}`,
    kind,
    side,
    startedAt: typeof performance !== 'undefined' ? performance.now() : Date.now(),
    duration: VFX_DURATION[kind],
    seed: (Math.imul(seq + 1, 0x9e3779b1) >>> 0) / 4294967296,
    ...extra,
  }
}
