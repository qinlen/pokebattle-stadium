import type { PokemonType } from '../types/battle'

export const GACHA_PITY_LIMIT = 10
export const GACHA_CRYSTAL_COST = 1
export const GACHA_GOLD_COST = 150
export const GACHA_STORAGE_KEY = 'pokebattle.gacha.v1'

export interface GachaState {
  pulls: number
  pity: number
  // Kader İpliği: yalnızca garanti anında türü öne alır, normal çekiliş oranını değiştirmez.
  pinnedType?: PokemonType | null
}

export interface GachaCost {
  kind: 'crystal' | 'gold'
  amount: number
}

const EMPTY_STATE: GachaState = { pulls: 0, pity: 0 }

export function loadGachaState(): GachaState {
  if (typeof localStorage === 'undefined') return { ...EMPTY_STATE }
  try {
    const raw = localStorage.getItem(GACHA_STORAGE_KEY)
    if (!raw) return { ...EMPTY_STATE }
    const parsed = JSON.parse(raw) as Partial<GachaState>
    const state: GachaState = {
      pulls: Math.max(0, Math.floor(Number(parsed.pulls) || 0)),
      pity: Math.max(0, Math.min(GACHA_PITY_LIMIT - 1, Math.floor(Number(parsed.pity) || 0))),
    }
    if (typeof parsed.pinnedType === 'string') state.pinnedType = parsed.pinnedType as PokemonType
    return state
  } catch {
    return { ...EMPTY_STATE }
  }
}

export function saveGachaState(state: GachaState) {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(GACHA_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Depolama kapalıysa sayaç yalnızca oturum boyunca yaşar.
  }
}

export function gachaCost(inventory: { evoCrystal: number; gold: number }): GachaCost | null {
  if (inventory.evoCrystal >= GACHA_CRYSTAL_COST) return { kind: 'crystal', amount: GACHA_CRYSTAL_COST }
  if (inventory.gold >= GACHA_GOLD_COST) return { kind: 'gold', amount: GACHA_GOLD_COST }
  return null
}

// İplik doluluğu: 0–1 arası, garanti anına yaklaştıkça kalınlaşır.
export function threadFill(pity: number): number {
  return Math.max(0, Math.min(1, pity / GACHA_PITY_LIMIT))
}

export function threadLabel(pity: number, pinnedType?: PokemonType | null): string {
  const remaining = Math.max(0, GACHA_PITY_LIMIT - pity)
  const base = remaining === 1 ? 'İplik gergin: sıradaki çekiliş garantili' : `Garantiye ${remaining} çekiliş`
  return pinnedType ? `${base} · ${pinnedType} öne alınır` : base
}

export function rollGacha<T extends { rarity?: string; types?: PokemonType[] }>(
  pool: T[],
  state: GachaState,
  rng: () => number = Math.random,
): { pick: T; guaranteed: boolean; state: GachaState } {
  const guaranteed = state.pity + 1 >= GACHA_PITY_LIMIT
  const legendary = pool.filter((entry) => entry.rarity === 'Legendary')
  const pinned = state.pinnedType
    ? legendary.filter((entry) => entry.types?.includes(state.pinnedType as PokemonType))
    : []
  const source = guaranteed
    ? pinned.length > 0 ? pinned : legendary.length > 0 ? legendary : pool
    : pool
  const index = Math.min(source.length - 1, Math.max(0, Math.floor(rng() * source.length)))
  const pick = source[index]
  const pity = guaranteed || pick.rarity === 'Legendary' ? 0 : state.pity + 1
  const next: GachaState = { pulls: state.pulls + 1, pity }
  if (state.pinnedType) next.pinnedType = state.pinnedType
  return { pick, guaranteed, state: next }
}

export function rarityStyle(rarity?: string): { label: string; color: string; bg: string; border: string } {
  switch (rarity) {
    case 'Legendary':
      return { label: 'Efsanevi', color: '#7c2d12', bg: '#fde68a', border: '#f59e0b' }
    case 'Rare':
      return { label: 'Nadir', color: '#1e3a8a', bg: '#dbeafe', border: '#3b82f6' }
    default:
      return { label: 'Standart', color: '#334155', bg: '#e2e8f0', border: '#94a3b8' }
  }
}
