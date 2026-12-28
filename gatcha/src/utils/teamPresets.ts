import type { PokemonInstance } from '../types/battle'
import { PARTY_LIMIT } from './roster'

export const TEAM_PRESET_LIMIT = 3

export interface TeamPreset {
  id: string
  name: string
  uids: string[]
}

export function restoreTeamPresets(raw: unknown, maxSlots = TEAM_PRESET_LIMIT): TeamPreset[] {
  if (!Array.isArray(raw)) return []
  const limit = Math.max(1, Math.min(6, Math.floor(maxSlots)))
  const result: TeamPreset[] = []
  const seenIds = new Set<string>()
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const entry = item as Partial<TeamPreset>
    if (typeof entry.id !== 'string' || !entry.id.trim() || seenIds.has(entry.id)) continue
    if (typeof entry.name !== 'string' || !entry.name.trim()) continue
    if (!Array.isArray(entry.uids)) continue
    const uids = [...new Set(entry.uids.filter((u): u is string => typeof u === 'string' && u.length > 0))].slice(0, PARTY_LIMIT)
    if (!uids.length) continue
    seenIds.add(entry.id)
    result.push({ id: entry.id.trim().slice(0, 64), name: entry.name.trim().slice(0, 28), uids })
    if (result.length >= limit) break
  }
  return result
}

export function createTeamPreset(name: string, party: PokemonInstance[], id?: string): TeamPreset | null {
  const trimmed = name.trim().slice(0, 28)
  const uids = [...new Set(party.map((m) => m.uid).filter(Boolean))].slice(0, PARTY_LIMIT)
  if (!trimmed || !uids.length) return null
  return {
    id: id ?? `preset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: trimmed,
    uids,
  }
}

export function applyTeamPreset(
  party: PokemonInstance[],
  pcBox: PokemonInstance[],
  preset: TeamPreset,
): { party: PokemonInstance[]; pcBox: PokemonInstance[]; missingCount: number } {
  const pool = [...party, ...pcBox]
  const byUid = new Map<string, PokemonInstance>()
  for (const mon of pool) {
    if (!byUid.has(mon.uid)) byUid.set(mon.uid, mon)
  }

  const nextParty: PokemonInstance[] = []
  const chosen = new Set<string>()
  let missingCount = 0

  for (const uid of preset.uids) {
    if (nextParty.length >= PARTY_LIMIT) break
    const mon = byUid.get(uid)
    if (mon && !chosen.has(mon.uid)) {
      nextParty.push(mon)
      chosen.add(mon.uid)
    } else {
      missingCount++
    }
  }

  // Tüm bireyler serbest bırakıldıysa mevcut takımı koru.
  if (!nextParty.length) {
    return { party, pcBox, missingCount }
  }

  const nextPcBox = pool.filter((mon) => !chosen.has(mon.uid))
  return { party: nextParty, pcBox: nextPcBox, missingCount }
}
