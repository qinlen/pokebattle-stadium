import type { PokemonType } from '../types/battle'

export type ArenaTerrainKind = 'scorched' | 'frozen' | 'charged' | 'bloom' | 'steam'

export interface ArenaTerrainState {
  kind: ArenaTerrainKind
  turnsLeft: number
  lastMoveType?: PokemonType
  streak?: number
}

export interface ArenaTerrainMeta {
  kind: ArenaTerrainKind
  name: string
  description: string
  accent: string
}

export const ARENA_TERRAIN_META: Record<ArenaTerrainKind, ArenaTerrainMeta> = {
  scorched: {
    kind: 'scorched',
    name: 'Kavrulmuş Zemin',
    description: 'Tur sonunda her iki taraf %5 yanık hasarı alır. Su hamlesi Buhar Perdesi açar!',
    accent: '#ef4444',
  },
  steam: {
    kind: 'steam',
    name: 'Buhar Perdesi',
    description: 'Yoğun buhar arenayı sarar; Su ve Ateş saldırıları +%10 güçlenir.',
    accent: '#94a3b8',
  },
  frozen: {
    kind: 'frozen',
    name: 'Donmuş Zemin',
    description: 'Kaygan buz zemini! Elektrik saldırıları fazladan +1 kalkan kırar.',
    accent: '#38bdf8',
  },
  charged: {
    kind: 'charged',
    name: 'Yüklü Zemin',
    description: 'Elektrik akımı arenayı sarar; Elektrik ve Çelik hamleleri +%12 güç kazanır.',
    accent: '#eab308',
  },
  bloom: {
    kind: 'bloom',
    name: 'Yeşil Örtü',
    description: 'Canlı çim tabakası her tur sonunda aktif Pokémon’lara +%6 HP yeniler.',
    accent: '#22c55e',
  },
}

const ELEMENT_TO_TERRAIN: Partial<Record<PokemonType, ArenaTerrainKind>> = {
  Fire: 'scorched',
  Ice: 'frozen',
  Electric: 'charged',
  Grass: 'bloom',
}

export function advanceArenaTerrain(
  current: ArenaTerrainState | null,
  moveType: PokemonType,
): { next: ArenaTerrainState | null; announcement: string | null } {
  // Kavrulmuş zemine Su vurulursa anında Buhar Perdesi oluşur!
  if (current?.kind === 'scorched' && moveType === 'Water') {
    return {
      next: { kind: 'steam', turnsLeft: 2, lastMoveType: 'Water', streak: 1 },
      announcement: '💨 Su ve kavrulmuş zemin çarpıştı — Buhar Perdesi arenayı sardı!',
    }
  }

  const candidate = ELEMENT_TO_TERRAIN[moveType]
  if (!candidate) return { next: current, announcement: null }

  const streak = current?.lastMoveType === moveType ? (current.streak ?? 1) + 1 : 1
  if (streak >= 2 && (!isTerrainActive(current) || current.kind !== candidate)) {
    const meta = ARENA_TERRAIN_META[candidate]
    return {
      next: { kind: candidate, turnsLeft: 3, lastMoveType: moveType, streak: 2 },
      announcement: `🌍 Arena zemini dönüştü: ${meta.name}! (${meta.description})`,
    }
  }

  if (current) {
    return { next: { ...current, lastMoveType: moveType, streak }, announcement: null }
  }
  return { next: { kind: candidate, turnsLeft: 0, lastMoveType: moveType, streak }, announcement: null }
}

export function tickArenaTerrain(current: ArenaTerrainState | null): ArenaTerrainState | null {
  if (!current || current.turnsLeft <= 0) return current
  const left = current.turnsLeft - 1
  return left <= 0 ? null : { ...current, turnsLeft: left }
}

export function isTerrainActive(state: ArenaTerrainState | null): state is ArenaTerrainState {
  return !!state && state.turnsLeft > 0
}
