import type { PokemonType, StanceType } from '../types/battle'
import type { ShopKey } from '../data/shop'
import type { CloudSyncStatus } from '../services/cloudSave'
import type { TranslationKey } from './tr'

export const TYPE_NAMES_EN: Record<PokemonType, string> = {
  Normal: 'Normal',
  Fire: 'Fire',
  Water: 'Water',
  Electric: 'Electric',
  Grass: 'Grass',
  Ice: 'Ice',
  Fighting: 'Fighting',
  Poison: 'Poison',
  Ground: 'Ground',
  Flying: 'Flying',
  Psychic: 'Psychic',
  Bug: 'Bug',
  Rock: 'Rock',
  Ghost: 'Ghost',
  Dragon: 'Dragon',
  Dark: 'Dark',
  Steel: 'Steel',
  Fairy: 'Fairy',
}

export const STANCE_LABELS_EN: Record<StanceType, { label: string; hint: string }> = {
  assault: { label: 'Assault', hint: 'Physical & Special Attack +20%' },
  guard: { label: 'Guard', hint: 'Defense +30%. End of turn: +1 shield (transfers if full).' },
  overclock: { label: 'Speed', hint: 'Speed +25%, critical hit chance +12 pts.' },
}

export const SHOP_NAMES_EN: Record<ShopKey, { name: string; desc: string }> = {
  pokeball: { name: 'Poké Ball', desc: 'Catch multiplier 1×' },
  greatball: { name: 'Great Ball', desc: 'Catch multiplier 1.6×' },
  ultraball: { name: 'Ultra Ball', desc: 'Catch multiplier 2.3×' },
  masterball: { name: 'Master Ball', desc: 'Guaranteed catch (reward only)' },
  potion: { name: 'Potion', desc: 'Restores 35 HP to 1 Pokémon' },
  superPotion: { name: 'Super Potion', desc: 'Restores 90 HP to 1 Pokémon' },
  hyperPotion: { name: 'Hyper Potion', desc: 'Restores 220 HP to 1 Pokémon' },
  revive: { name: 'Revive', desc: 'Revives a fainted Pokémon at 50% HP' },
  skillShard: { name: 'Skill Shard', desc: 'Upgrades a move to Rank II or III' },
  evoCrystal: { name: 'Evo Crystal', desc: 'Allows evolving up to 5 levels early' },
  xpCandyS: { name: 'Small XP Candy', desc: 'Grants 200 XP to 1 Pokémon' },
  xpCandyM: { name: 'Medium XP Candy', desc: 'Grants 900 XP to 1 Pokémon' },
  xpCandyL: { name: 'Level Candy', desc: 'Raises 1 Pokémon by 1 level (capped by badge limit)' },
}

export const REGION_SUBTITLES_EN: Record<string, string> = {
  'verdant-meadow': 'Grass, Bug & Flying habitats',
  'azure-coast': 'Water, Electric & Ice habitats',
  'obsidian-mines': 'Rock, Ground, Steel & Dark habitats',
  'crimson-caldera': 'Fire, Rock, Ground & Dragon habitats',
  'aether-ruins': 'Psychic, Ghost, Fairy & Dragon habitats',
  'apex-sanctum': 'Elite champions & apex legends',
}

export const CLOUD_STATUS_KEY: Record<CloudSyncStatus, TranslationKey> = {
  idle: 'common.ready',
  syncing: 'common.saving',
  saved: 'common.saved',
  offline: 'common.offline',
  conflict: 'common.conflict',
  error: 'common.offline',
}
