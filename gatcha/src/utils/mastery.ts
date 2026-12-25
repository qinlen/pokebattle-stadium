import type { PokemonInstance } from '../types/battle'
import { WORLD_REGIONS } from '../data/worldMaps'

export const MASTERY_RULES = [
  { id: 'no-bag', label: 'Çantasız', description: 'Savaşta çanta kullanmadan lideri yen.' },
  { id: 'single-type', label: 'Tek tür', description: 'Takımdaki tüm bireyler ortak bir tür taşısın.' },
  { id: 'no-shield-break', label: 'Kalkan kırmadan', description: 'Hiç kalkan puanı kaybetmeden kazan.' },
] as const

export type MasteryId = typeof MASTERY_RULES[number]['id']
export type MasteryRecord = Record<string, MasteryId[]>

export const emptyMastery = (): MasteryRecord => ({})

export function sharedType(party: PokemonInstance[]): string | null {
  if (!party.length) return null
  const [first, ...rest] = party
  return first.types.find(type => rest.every(mon => mon.types.includes(type))) ?? null
}

export function evaluateMastery(input: { party: PokemonInstance[]; bagUsed: boolean; shieldLost: boolean }): MasteryId[] {
  const earned: MasteryId[] = []
  if (!input.bagUsed) earned.push('no-bag')
  if (sharedType(input.party)) earned.push('single-type')
  if (!input.shieldLost) earned.push('no-shield-break')
  return earned
}

export function restoreMastery(input: unknown): MasteryRecord {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {}
  const out: MasteryRecord = {}
  for (const [regionId, list] of Object.entries(input as Record<string, unknown>)) {
    if (!WORLD_REGIONS.some(region => region.id === regionId) || !Array.isArray(list)) continue
    const valid = [...new Set(list.filter((id): id is MasteryId => MASTERY_RULES.some(rule => rule.id === id)))]
    if (valid.length) out[regionId] = valid
  }
  return out
}

export function recordMastery(current: MasteryRecord, regionId: string, earned: MasteryId[]) {
  const existing = current[regionId] ?? []
  const added = earned.filter(id => !existing.includes(id))
  if (!added.length) return { next: current, added: [] as MasteryId[] }
  return { next: { ...current, [regionId]: [...existing, ...added] }, added }
}

export function masteryTitle(regionName: string, count: number) {
  return count >= MASTERY_RULES.length ? regionName + ' Ustası' : count > 0 ? regionName + ' Çırağı' : ''
}
