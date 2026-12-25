import { WORLD_REGIONS } from '../data/worldMaps'
import type { WeatherBiome } from '../types/battle'

export const WATCH_MODIFIERS = [
  { id: 'no-bag', label: 'Çanta kapalı', description: 'Savaşta iksir ve canlandırıcı kullanılamaz.' },
  { id: 'double-shield', label: 'Çift kalkan', description: 'Liderin ilk Pokémon’u fazladan bir kalkanla başlar.' },
  { id: 'no-awaken', label: 'Uyanış kapalı', description: 'Apex Uyanışı bu turda kullanılamaz.' },
  { id: 'weather', label: 'Sert hava', description: 'Hava durumu yağmura sabitlenir.' },
] as const

export type WatchModifierId = typeof WATCH_MODIFIERS[number]['id']
export const WATCH_WEATHER: WeatherBiome = 'rain'
export const WATCH_ROUNDS = WORLD_REGIONS.length

export interface WatchState {
  best: number
  round: number
}

export const emptyWatch = (): WatchState => ({ best: 0, round: 0 })

export function restoreWatch(input: unknown): WatchState {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return emptyWatch()
  const raw = input as Partial<WatchState>
  const best = Number.isInteger(raw.best) && raw.best! >= 0 && raw.best! <= WATCH_ROUNDS ? raw.best! : 0
  const round = Number.isInteger(raw.round) && raw.round! >= 0 && raw.round! <= WATCH_ROUNDS ? raw.round! : 0
  return { best: Math.max(best, round), round: round >= WATCH_ROUNDS ? 0 : round }
}

export function watchRegion(round: number) {
  return WORLD_REGIONS[Math.min(WATCH_ROUNDS - 1, Math.max(0, round))]
}

export function watchModifier(round: number): WatchModifierId {
  return WATCH_MODIFIERS[round % WATCH_MODIFIERS.length].id
}

export function watchModifierInfo(id: WatchModifierId) {
  return WATCH_MODIFIERS.find(rule => rule.id === id) ?? WATCH_MODIFIERS[0]
}

export function watchReward(round: number) {
  return { gold: 60 + round * 20, skillShard: round === 2 || round === 5 ? 1 : 0, evoCrystal: round === 5 ? 1 : 0 }
}

export function watchVictory(state: WatchState, round: number) {
  if (round !== state.round || round >= WATCH_ROUNDS) return { next: state, reward: null, finished: false }
  const nextRound = round + 1
  const finished = nextRound >= WATCH_ROUNDS
  return {
    next: { best: Math.max(state.best, nextRound), round: finished ? 0 : nextRound },
    reward: watchReward(round),
    finished,
  }
}

export function watchDefeat(state: WatchState) {
  return { ...state, round: 0 }
}
