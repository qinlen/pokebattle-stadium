import type { MoveDefinition } from '../types/battle'

export const MIRROR_POWER_CAP = 80

const BLOCKED_IDS = new Set([
  'metronome', 'mirror-move', 'copycat', 'assist', 'sleeptalk', 'naturepower',
  'counter', 'mirrorcoat', 'destinybond', 'explosion', 'selfdestruct', 'finalgambit',
  'bide', 'flail', 'reversal', 'endeavor', 'superfang', 'nightshade', 'seismictoss',
  'dragonrage', 'sonicboom', 'psywave', 'magnitude', 'present', 'spitup', 'waterspout',
  'eruption', 'gyroball', 'electroball', 'grassknot', 'lowkick', 'heavyslam', 'heatcrash',
  'storedpower', 'powertrip', 'punishment', 'beatup', 'furycutter', 'rollout', 'iceball',
  'uproar', 'outrage', 'petaldance', 'thrash', 'struggle',
])

export type MirrorReason =
  | 'ok'
  | 'status'
  | 'power'
  | 'blocked'
  | 'multi-hit'
  | 'variable'
  | 'recoil'
  | 'self-sacrifice'
  | 'form'

export interface MirrorCheck {
  ok: boolean
  reason: MirrorReason
}

const REASON_LABEL: Record<MirrorReason, string> = {
  ok: 'Kopyalanabilir',
  status: 'Durum hamlesi kopyalanmaz',
  power: `Temel güç ${MIRROR_POWER_CAP} üstü`,
  blocked: 'Zincirleme veya özel hamle',
  'multi-hit': 'Çoklu vuruş kopyalanmaz',
  variable: 'Değişken güç kopyalanmaz',
  recoil: 'Geri tepme kopyalanmaz',
  'self-sacrifice': 'Kendini feda eden hamle',
  form: 'Özel forma bağlı hamle',
}

export function mirrorReasonLabel(reason: MirrorReason): string {
  return REASON_LABEL[reason]
}

/**
 * Dar izin listesi: veri tabanında çözülebilen, sabit güçlü, tek hedefli, tek vuruşlu,
 * doğrudan fiziksel veya özel saldırılar adaydır. Başlangıç üst sınırı 80 temel güçtür.
 */
export function mirrorEligible(move: MoveDefinition): MirrorCheck {
  if (move.category === 'Status') return { ok: false, reason: 'status' }
  if (BLOCKED_IDS.has(move.id)) return { ok: false, reason: 'blocked' }
  if (move.isSelfKO) return { ok: false, reason: 'self-sacrifice' }
  if (move.isSwitchMove) return { ok: false, reason: 'blocked' }
  if ((move.recoilPercent ?? 0) > 0) return { ok: false, reason: 'recoil' }
  if ((move.power ?? 0) <= 0) return { ok: false, reason: 'variable' }
  if ((move.power ?? 0) > MIRROR_POWER_CAP) return { ok: false, reason: 'power' }
  if (move.selfStatChange && Object.values(move.selfStatChange).some((v) => (v ?? 0) < 0)) {
    return { ok: false, reason: 'variable' }
  }
  return { ok: true, reason: 'ok' }
}

export type MirrorPhase = 'idle' | 'announced' | 'window' | 'copied' | 'spent'

export interface MirrorState {
  phase: MirrorPhase
  moveId: string | null
  turn: number
  windowTurn: number
  lastChanceTurn: number
}

export const MIRROR_WINDOW_TURN = 2
export const MIRROR_LAST_CHANCE_TURN = 4

export function initialMirrorState(): MirrorState {
  return { phase: 'idle', moveId: null, turn: 0, windowTurn: MIRROR_WINDOW_TURN, lastChanceTurn: MIRROR_LAST_CHANCE_TURN }
}

/** İlk tur birey kendini belli eder, ikinci turdaki fırsat ilan edilir. */
export function announceMirror(state: MirrorState, turn: number): MirrorState {
  if (state.phase !== 'idle') return state
  return { ...state, phase: 'announced', turn }
}

export function openWindow(state: MirrorState, turn: number): MirrorState {
  if (state.phase === 'copied' || state.phase === 'spent') return state
  if (turn !== MIRROR_WINDOW_TURN && turn !== MIRROR_LAST_CHANCE_TURN) {
    if (state.phase !== 'window') return state
    return { ...state, phase: turn > MIRROR_LAST_CHANCE_TURN ? 'idle' : 'announced', turn }
  }
  return { ...state, phase: 'window', turn }
}

export interface CopyInput {
  state: MirrorState
  turn: number
  move: MoveDefinition
  hit: boolean
  positiveDamage: boolean
  immune: boolean
  blocked: boolean
}

/**
 * Yalnız uygun, isabetli, bağışıklığa takılmayan ve pozitif hasar veren oyuncu saldırısı kabul edilir.
 * Pencere ekrandaki animasyon sayısına göre açılmaz; onaylanmış eylemden önce sabitlenir.
 */
export function tryCopy({ state, turn, move, hit, positiveDamage, immune, blocked }: CopyInput): MirrorState {
  if (state.phase !== 'window' && state.phase !== 'announced') return state
  if (turn !== MIRROR_WINDOW_TURN && turn !== MIRROR_LAST_CHANCE_TURN) return state
  if (!hit || !positiveDamage || immune || blocked) return state
  if (!mirrorEligible(move).ok) return state
  return { ...state, phase: 'copied', moveId: move.id, turn }
}

/** Kopyadan sonraki tur rakibin normal eyleminin yerine bir defa yansıma seçilir. */
export function spendReflection(state: MirrorState): MirrorState {
  if (state.phase !== 'copied') return state
  return { ...state, phase: 'spent' }
}

export function mirrorActive(state: MirrorState): boolean {
  return state.phase === 'announced' || state.phase === 'window' || state.phase === 'copied'
}

export const MIRROR_PHASE_LABEL: Record<MirrorPhase, string> = {
  idle: 'Sakin',
  announced: 'Sonraki tur hamle kopyalayabilir',
  window: 'Fırsat açık · uygun hamleyi isabet ettir',
  copied: 'Hamleyi kopyaladı',
  spent: 'Yansıma kullanıldı',
}
