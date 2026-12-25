import type { PokemonInstance } from '../types/battle'
import { createPokemonAtLevel, findPokedexTemplate } from '../data/fullPokedexDb'

export interface GhostTeamPayload {
  v: 1
  trainerName: string
  team: Array<{ speciesId: string; level: number; shiny?: boolean }>
}

const GHOST_PREFIX = 'POKE-TEAM-'

export function encodeGhostTeam(trainerName: string, party: readonly PokemonInstance[]): string {
  const payload: GhostTeamPayload = {
    v: 1,
    trainerName: trainerName.trim().slice(0, 24) || 'Eğitmen',
    team: party.slice(0, 6).map(mon => ({
      speciesId: mon.speciesId,
      level: Math.max(1, Math.min(100, Math.round(mon.level))),
      shiny: mon.shiny ? true : undefined,
    })),
  }
  const json = JSON.stringify(payload)
  const bytes = new TextEncoder().encode(json)
  let binary = ''
  bytes.forEach(b => { binary += String.fromCharCode(b) })
  return GHOST_PREFIX + btoa(binary)
}

export function decodeGhostTeam(raw: string): { trainerName: string; team: PokemonInstance[] } | null {
  const trimmed = raw.trim()
  if (!trimmed.startsWith(GHOST_PREFIX)) return null
  try {
    const b64 = trimmed.slice(GHOST_PREFIX.length)
    const binary = atob(b64)
    const bytes = Uint8Array.from(binary, c => c.charCodeAt(0))
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Partial<GhostTeamPayload>
    if (parsed.v !== 1 || !Array.isArray(parsed.team) || !parsed.team.length) return null
    const team: PokemonInstance[] = []
    for (const slot of parsed.team.slice(0, 6)) {
      if (!slot || typeof slot.speciesId !== 'string' || !findPokedexTemplate(slot.speciesId)) continue
      const level = Number.isInteger(slot.level) ? Math.max(1, Math.min(100, slot.level)) : 20
      const mon = createPokemonAtLevel(slot.speciesId, level)
      if (slot.shiny) mon.shiny = true
      team.push(mon)
    }
    if (!team.length) return null
    return {
      trainerName: typeof parsed.trainerName === 'string' && parsed.trainerName.trim()
        ? parsed.trainerName.trim().slice(0, 24)
        : 'Hayalet Eğitmen',
      team,
    }
  } catch {
    return null
  }
}

export function formatPlaytime(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(totalSec / 3600)
  const mins = Math.floor((totalSec % 3600) / 60)
  return hours > 0 ? `${hours}s ${mins}dk` : `${mins}dk`
}
