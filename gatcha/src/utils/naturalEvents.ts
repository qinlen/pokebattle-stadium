import type { TrailRoute } from './trail'
import type { BaseStats } from '../types/battle'
import type { WorldRegion } from '../types/rpg'

export type EventKind = 'mirror' | 'giant'
export type EventPhase = 'idle' | 'omen' | 'follow' | 'closing' | 'closed'

export interface NaturalEvent {
  id: string
  regionId: string
  kind: EventKind
  phase: EventPhase
  startedAt: number
  omenUntil: number
  endsAt: number
  targetUid: string
  route?: TrailRoute
  individual?: { level: number; ivs: BaseStats; shiny: boolean; shieldBreaks?: number }
  speciesId: string
  steps: number
  roll: number
}

export const EVENT_STEP_THRESHOLD = 24
export const EVENT_CHANCE = 0.15
export const EVENT_OMEN_MS = 8_000
export const EVENT_FOLLOW_MS = 90_000
export const EVENT_CLOSING_MS = 10_000
export const EVENT_COOLDOWN_MS = 30 * 60_000
export const EVENT_MIN_PERIOD_MS = 120_000

export interface EventRegionProfile {
  regionId: string
  period: 'day' | 'night' | 'both'
  kind: EventKind
  omen: string
  follow: string
  finale: string
}

export const EVENT_PROFILES: EventRegionProfile[] = [
  {
    regionId: 'verdant-meadow', period: 'night', kind: 'mirror',
    omen: 'Çim sesi azalır, ateşböcekleri tek yöne akar',
    follow: 'Yürüyerek geçilen kümeler sırayla yanar',
    finale: 'Son kümede ışıklar ikinci bir siluet çizer',
  },
  {
    regionId: 'azure-coast', period: 'day', kind: 'mirror',
    omen: 'Su izi kıyıdan geri çekilir, dalga sesi kısılır',
    follow: 'Sığlıkta mercan halkaları açılır',
    finale: 'Su üstündeki yansıma birey durduktan sonra bir kez daha hareket eder',
  },
  {
    regionId: 'obsidian-mines', period: 'both', kind: 'giant',
    omen: 'Kristaller farklı uzaklıklardan yanıt verir',
    follow: 'Önce tabanı, sonra ucu aydınlanan kristaller yolu gösterir',
    finale: 'Son kayada ağır taşlar yerinden oynar',
  },
  {
    regionId: 'crimson-caldera', period: 'day', kind: 'giant',
    omen: 'Kül bir noktada yükselir, küçük canlılar uzaklaşır',
    follow: 'Kül tabakasında dev ayak izleri belirir',
    finale: 'Geniş gölge ve yere oturan toz halkası gövdeyi açığa çıkarır',
  },
  {
    regionId: 'aether-ruins', period: 'night', kind: 'mirror',
    omen: 'Yıldızlar zemindeki taşlara yansır',
    follow: 'Adımlarla birleşen çizgiler geçici bir yıldız kapısı çizer',
    finale: 'Siluet yıldız deseninin içinden ters yönde çıkar',
  },
  {
    regionId: 'apex-sanctum', period: 'day', kind: 'giant',
    omen: 'Kısa tutulma, bulutlarda geniş kanat gölgesi',
    follow: 'Gölge köprüler boyunca kayar',
    finale: 'Son karenin çevresinde bulutlar aşağı çöker',
  },
]

export function eventProfile(regionId: string): EventRegionProfile | null {
  return EVENT_PROFILES.find((p) => p.regionId === regionId) ?? null
}

export interface EventCheckInput {
  region: WorldRegion
  period: 'day' | 'night'
  steps: number
  now: number
  remainingPeriodMs: number
  lastClosedAt: number | null
  activeEvent: NaturalEvent | null
  teamUsable: boolean
  routeFree: boolean
  rand: () => number
}

export type EventCheck =
  | { ok: true; roll: number }
  | { ok: false; reason: 'period' | 'steps' | 'cooldown' | 'active' | 'team' | 'route' | 'period-time' | 'roll' }

/**
 * Bölgeye ilk girişte karşılaşma oyuncunun üzerine düşmez: 24 geçerli adım,
 * uygun vakit, en az 120 saniye kalan dönem, boş rota ve savaşabilir takım aranır.
 * Önceki olayın kapanışından itibaren bir oyun günü beklenir.
 */
export function checkEvent(input: EventCheckInput): EventCheck {
  const profile = eventProfile(input.region.id)
  if (!profile) return { ok: false, reason: 'period' }
  if (profile.period !== 'both' && profile.period !== input.period) return { ok: false, reason: 'period' }
  if (!input.teamUsable) return { ok: false, reason: 'team' }
  if (input.activeEvent) return { ok: false, reason: 'active' }
  if (input.steps < EVENT_STEP_THRESHOLD) return { ok: false, reason: 'steps' }
  if (input.lastClosedAt !== null && input.now - input.lastClosedAt < EVENT_COOLDOWN_MS) {
    return { ok: false, reason: 'cooldown' }
  }
  if (!input.routeFree) return { ok: false, reason: 'route' }
  if (input.remainingPeriodMs < EVENT_MIN_PERIOD_MS) return { ok: false, reason: 'period-time' }
  const roll = input.rand()
  if (roll >= EVENT_CHANCE) return { ok: false, reason: 'roll' }
  return { ok: true, roll }
}

export function advanceEvent(input: EventCheckInput) {
  const steps = Math.min(EVENT_STEP_THRESHOLD, input.steps + 1)
  const check = checkEvent({ ...input, steps })
  return { check, steps: check.ok || check.reason === 'roll' ? 0 : steps }
}

export function startEvent(
  regionId: string,
  kind: EventKind,
  speciesId: string,
  targetUid: string,
  now: number,
  steps: number,
  roll: number,
): NaturalEvent {
  return {
    id: `event:${regionId}:${Math.round(now)}`,
    regionId,
    kind,
    phase: 'omen',
    startedAt: now,
    omenUntil: now + EVENT_OMEN_MS,
    endsAt: now + EVENT_OMEN_MS + EVENT_FOLLOW_MS,
    targetUid,
    speciesId,
    steps,
    roll,
  }
}

export function eventPhaseAt(event: NaturalEvent, now: number): EventPhase {
  if (now >= event.endsAt) return 'closed'
  if (now >= event.endsAt - EVENT_CLOSING_MS) return 'closing'
  if (now < event.omenUntil) return 'omen'
  return 'follow'
}

export function eventRemainingMs(event: NaturalEvent, now: number): number {
  return Math.max(0, event.endsAt - now)
}

/** Son 10 saniyede işaretler ters yönde söner. */
export function eventReversed(event: NaturalEvent, now: number): boolean {
  return eventPhaseAt(event, now) === 'closing'
}

export const EVENT_PHASE_LABEL: Record<EventPhase, string> = {
  idle: 'Sakin',
  omen: 'Öncü işaret',
  follow: 'Takip',
  closing: 'Kapanış',
  closed: 'Bitti',
}
