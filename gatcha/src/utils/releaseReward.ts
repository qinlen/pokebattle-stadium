import type { EncounterTier, PokemonInstance, PokemonType } from '../types/battle'
import type { InventoryState } from '../types/rpg'
import { speciesTier } from './gachaPool'
import { itemDisplayName } from './summonShards'

export type ReleaseRewardKey = keyof InventoryState

export interface ReleaseReward {
  key: ReleaseRewardKey
  amount: number
  shiny: boolean
}

export const SHINY_RELEASE_MULTIPLIER = 2

const HEAL_TYPES: PokemonType[] = ['Grass', 'Water', 'Fairy', 'Normal', 'Bug']
const CATCH_TYPES: PokemonType[] = ['Ghost', 'Psychic', 'Dark', 'Poison', 'Ice', 'Flying']

const RARITY_MULTIPLIER: Record<EncounterTier, number> = {
  Common: 1,
  Uncommon: 1.25,
  Rare: 1.5,
  Epic: 2,
  Legendary: 3,
}

function rewardCategory(type: PokemonType) {
  if (HEAL_TYPES.includes(type)) return 'heal'
  if (CATCH_TYPES.includes(type)) return 'catch'
  return 'growth'
}

export function releaseReward(mon: Pick<PokemonInstance, 'speciesId' | 'types' | 'level'> & { shiny?: boolean }): ReleaseReward {
  const level = Math.max(1, Math.min(100, Math.floor(mon.level)))
  const shiny = Boolean(mon.shiny)
  const tier = speciesTier(mon.speciesId)
  const mult = RARITY_MULTIPLIER[tier] * (shiny ? SHINY_RELEASE_MULTIPLIER : 1)
  const category = rewardCategory(mon.types[0])
  const amount = Math.max(1, Math.round((1 + Math.floor(level / 25)) * mult))
  if (category === 'heal') {
    return { key: level >= 40 ? 'hyperPotion' : level >= 20 ? 'superPotion' : 'potion', amount, shiny }
  }
  if (category === 'catch') {
    return { key: level >= 40 ? 'ultraball' : level >= 20 ? 'greatball' : 'pokeball', amount, shiny }
  }
  if (level < 20) return { key: 'gold', amount: Math.round((30 + level * 4) * mult), shiny }
  if (level < 50) return { key: 'skillShard', amount: Math.min(shiny ? 3 : 2, amount), shiny }
  if (tier === 'Legendary' || tier === 'Epic') {
    return { key: 'evoCrystal', amount: Math.min(shiny ? 2 : 1, Math.max(1, Math.floor(amount / 2))), shiny }
  }
  return { key: 'summonShard', amount: Math.min(shiny ? 6 : 4, Math.max(2, amount)), shiny }
}

export function releaseRewardLabel(reward: ReleaseReward) {
  const base = reward.key === 'gold'
    ? `${reward.amount} Altın`
    : `${reward.amount}× ${itemDisplayName(reward.key)}`
  return reward.shiny ? `${base} · ★ Shiny ×${SHINY_RELEASE_MULTIPLIER}` : base
}
