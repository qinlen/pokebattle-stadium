import { FULL_POKEDEX } from '../data/fullPokedexDb'
import { isAlternateFormId } from '../data/pokemonData'

/**
 * Avatar açılımı yakalama ilerlemesine bağlıdır: her kademe, Pokédex'te
 * yakalanan tür sayısı o eşiğe ulaşınca açılır. Başlangıç Pokémon'ları hariçtir.
 */
export const AVATAR_UNLOCK_TIERS = [5, 12, 25, 40, 60, 90] as const

export const STARTER_BY_GEN: { gen: string; ids: string[] }[] = [
  { gen: 'Gen 1 (Kanto)', ids: ['bulbasaur', 'charmander', 'squirtle', 'pikachu', 'eevee'] },
  { gen: 'Gen 2 (Johto)', ids: ['chikorita', 'cyndaquil', 'totodile'] },
  { gen: 'Gen 3 (Hoenn)', ids: ['treecko', 'torchic', 'mudkip'] },
  { gen: 'Gen 4 (Sinnoh)', ids: ['turtwig', 'chimchar', 'piplup'] },
  { gen: 'Gen 5 (Unova)', ids: ['snivy', 'tepig', 'oshawott'] },
  { gen: 'Gen 6 (Kalos)', ids: ['chespin', 'fennekin', 'froakie'] },
  { gen: 'Gen 7 (Alola)', ids: ['rowlet', 'litten', 'popplio'] },
  { gen: 'Gen 8 (Galar)', ids: ['grookey', 'scorbunny', 'sobble'] },
  { gen: 'Gen 9 (Paldea)', ids: ['sprigatito', 'fuecoco', 'quaxly'] },
]

export const STARTER_AVATAR_IDS: string[] = STARTER_BY_GEN.flatMap((group) => group.ids)

const STARTER_SET = new Set(STARTER_AVATAR_IDS)

/** Avatar olabilen türler: efsanevi, shiny ve alternatif formlar havuzda yok. */
export function avatarCandidates() {
  return FULL_POKEDEX.filter((mon) => mon.rarity !== 'Legendary' && !isAlternateFormId(mon.speciesId))
}

const pool = avatarCandidates().filter((mon) => !STARTER_SET.has(mon.speciesId))

/**
 * Başlangıç dışı avatarlar Pokédex sırasına göre kademelere eşit dağıtılır;
 * erken numaralı türler daha erken açılır.
 */
const tierBySpecies = new Map<string, number>()
pool.forEach((mon, index) => {
  const tier = Math.min(AVATAR_UNLOCK_TIERS.length - 1, Math.floor((index * AVATAR_UNLOCK_TIERS.length) / pool.length))
  tierBySpecies.set(mon.speciesId, tier)
})

/** Avatarın açılması için gereken yakalanan tür sayısı; başlangıçlar için 0. */
export function avatarUnlockThreshold(speciesId: string): number {
  if (STARTER_SET.has(speciesId)) return 0
  const tier = tierBySpecies.get(speciesId)
  return tier === undefined ? AVATAR_UNLOCK_TIERS[AVATAR_UNLOCK_TIERS.length - 1] : AVATAR_UNLOCK_TIERS[tier]
}

export function isAvatarUnlocked(speciesId: string, caughtCount: number) {
  return caughtCount >= avatarUnlockThreshold(speciesId)
}

/** Sıradaki eşik; tüm kademeler açıldıysa null. */
export function nextAvatarThreshold(caughtCount: number): number | null {
  return AVATAR_UNLOCK_TIERS.find((threshold) => caughtCount < threshold) ?? null
}

export function unlockedAvatarCount(caughtCount: number) {
  return avatarCandidates().filter((mon) => isAvatarUnlocked(mon.speciesId, caughtCount)).length
}
