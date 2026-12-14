import type { BaseStats } from '../types/battle'
import type { IndividualLook } from './individuality'

export type WildSpecial = 'none' | 'mirror' | 'giant'

export interface RememberedWild {
  uid: string
  speciesId: string
  level: number
  ivs?: BaseStats
  shiny?: boolean
  look?: IndividualLook
  special: WildSpecial
  mirrorMoveId?: string
  firstSeenRegion: string
  firstSeenAt: number
  lastHitType?: string
  returns: number
  nextEligibleAt: number
  missedPeriods: number
}

export const MEMORY_LIMIT = 2
export const MAX_RETURNS = 2
export const MISSED_PERIOD_LIMIT = 3
export const GAME_DAY_MS = 30 * 60_000

export interface RememberInput {
  uid: string
  speciesId: string
  level: number
  ivs?: BaseStats
  shiny?: boolean
  look?: IndividualLook
  special?: WildSpecial
  mirrorMoveId?: string
  regionId: string
  now: number
  lastHitType?: string
}

/**
 * Bölge başına en fazla iki birey hatırlanır.
 * Dolu listede önce süresi biteni, sonra en eski sıradan kaydı çıkar.
 * İki özel birey varken yeni sıradan aday onları silemez.
 */
export function rememberWild(
  list: RememberedWild[],
  input: RememberInput,
  reservedUids: string[] = [],
): RememberedWild[] {
  const special = input.special ?? 'none'
  const entry: RememberedWild = {
    uid: input.uid,
    speciesId: input.speciesId,
    level: input.level,
    ivs: input.ivs,
    shiny: input.shiny,
    look: input.look,
    special,
    mirrorMoveId: input.mirrorMoveId,
    firstSeenRegion: input.regionId,
    firstSeenAt: input.now,
    lastHitType: input.lastHitType,
    returns: 0,
    nextEligibleAt: input.now + GAME_DAY_MS,
    missedPeriods: 0,
  }

  // Aynı kimlikteki kaydı yerinde güncelle.
  const existing = list.findIndex((item) => item.uid === input.uid)
  if (existing >= 0) {
    const next = [...list]
    next[existing] = { ...list[existing], ...entry, returns: list[existing].returns, firstSeenAt: list[existing].firstSeenAt }
    return next
  }

  const next = [...list, entry]
  if (next.length <= MEMORY_LIMIT) return next

  const displaceable = (item: RememberedWild) => !reservedUids.includes(item.uid)
  const expired = next.findIndex((item) => displaceable(item) && item.nextEligibleAt <= input.now && item.returns >= MAX_RETURNS)
  if (expired >= 0) {
    next.splice(expired, 1)
    return next
  }

  if (special === 'none') {
    const ordinary = next
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => displaceable(item) && item.special === 'none')
      .sort((a, b) => a.item.firstSeenAt - b.item.firstSeenAt)
    if (!ordinary.length) return list
    next.splice(ordinary[0].index, 1)
    return next
  }

  const specials = next
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => displaceable(item) && item.special !== 'none')
    .sort((a, b) => a.item.firstSeenAt - b.item.firstSeenAt)
  if (specials.length) {
    next.splice(specials[0].index, 1)
    return next
  }

  const ordinary = next
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => displaceable(item) && item.special === 'none')
    .sort((a, b) => a.item.firstSeenAt - b.item.firstSeenAt)
  if (!ordinary.length) return list
  next.splice(ordinary[0].index, 1)
  return next
}

export interface ReturnCheck {
  eligible: boolean
  reason: 'ok' | 'too-early' | 'max-returns' | 'closed' | 'wrong-region'
}

export function returnEligible(
  entry: RememberedWild,
  now: number,
  regionId: string,
): ReturnCheck {
  if (entry.firstSeenRegion !== regionId) return { eligible: false, reason: 'wrong-region' }
  if (entry.missedPeriods >= MISSED_PERIOD_LIMIT) return { eligible: false, reason: 'closed' }
  if (entry.returns >= MAX_RETURNS) return { eligible: false, reason: 'max-returns' }
  if (now < entry.nextEligibleAt) return { eligible: false, reason: 'too-early' }
  return { eligible: true, reason: 'ok' }
}

/** Uygunluk başladıktan sonra üç uygun dönem iz takip edilmezse kayıt kapanır. */
export function missPeriod(entry: RememberedWild): RememberedWild {
  return { ...entry, missedPeriods: entry.missedPeriods + 1 }
}

export function completeReturn(entry: RememberedWild, now: number): RememberedWild {
  return {
    ...entry,
    returns: entry.returns + 1,
    missedPeriods: 0,
    nextEligibleAt: now + GAME_DAY_MS,
  }
}

export function memoryFor(list: RememberedWild[], regionId: string): RememberedWild[] {
  return list.filter((item) => item.firstSeenRegion === regionId)
}

export const SPECIAL_LABEL: Record<WildSpecial, string> = {
  none: 'Sıradan',
  mirror: 'Ayna',
  giant: 'Dev',
}
