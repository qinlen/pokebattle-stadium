import type { PokemonType, StanceType } from '../types/battle'
import type { Task } from '../data/campaign'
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

export const STORY_TITLES_EN: Record<string, string> = {
  'meadow-scout-1': 'The Forty-Third Track', 'meadow-scout-2': 'Salt Garden', 'meadow-boss': 'An Oath on Wood',
  'coast-sailor-1': 'A Ship Tied to Land', 'coast-ace-2': 'Two Short, One Long', 'coast-boss': 'When the Tide Recedes',
  'mines-miner-1': 'One More Morning', 'mines-ace-2': 'The Path Between Steps', 'mines-boss': 'The Empty Hook',
  'caldera-ace-1': 'Words the Fire Can Read', 'caldera-ace-2': 'Sky Mail', 'caldera-boss': 'Cradle of Ash',
  'aether-oracle-1': 'Breakfast from Yesterday', 'aether-ace-2': 'Changing of the Guard', 'aether-boss': 'A Forgotten Day',
  'apex-elite-1': 'When the Wind Fell Silent', 'apex-boss': 'The Seventh Lantern',
}

export const TRACKER_ACTIONS_EN: Record<Task, string> = {
  partnerSite: 'Solve the puzzle', land: 'Explore different tiles', bridge: 'Cross different bridge tiles',
  habitat: 'Explore different grass patches', interview: 'Ask witnesses', talk: 'Talk to trainers',
  camp: 'Rest at camp', sign: 'Read the sign', shrine: 'Inspect the shrine', wild: 'Defeat or catch wild Pokémon',
  catch: 'Catch wild Pokémon', species: 'Defeat or catch different species', duel: 'Beat a trainer or leader',
  leader: 'Earn the region badge', team: 'Win with two team members', clean: 'Win without fainting',
  day: 'Explore different tiles by day', night: 'Explore different tiles at night', buy: 'Shop at the PokéMart',
  mark: 'Inspect a battle trace', call: 'Summon at the shrine', survive: 'Win without using items',
  witness: 'Win a battle', trail: 'Follow the yellow trail', trio: 'Catch different species',
  north: 'Explore the top 7 rows', south: 'Explore the bottom 7 rows',
}

export const TRAINER_DETAILS_EN: Record<string, [string, string]> = {
  'acemi-yolcu': ['Rookie Traveler', 'Unlocked from the start'],
  'cayir-ustasi': ['Gym Conqueror', '1+ badge'],
  'gorev-izcisi': ['Quest Scout', '5+ quests'],
  koleksiyoncu: ['Collector', '25+ species caught'],
  'shiny-avcisi': ['Shiny Hunter', '1+ Shiny Pokémon'],
  'balikci-krali': ['Master Angler', '5+ fishing chain'],
  'kulucka-ustasi': ['Egg Expert', '3+ eggs hatched'],
  'kule-fatihi': ['Tower Conqueror', 'Apex Tower floor 5+'],
  'ustalik-bilgesi': ['Mastery Sage', '3+ mastery trials'],
  'apex-sampiyonu': ['Apex Champion', '6 badges or Lv.50'],
  parchment: ['Classic Parchment', 'Unlocked from the start'],
  emerald: ['Emerald Meadow', '1+ badge'],
  obsidian: ['Obsidian Mine', '3+ badges'],
  astral: ['Astral Star', '5+ badges or Lv.25'],
  champion: ['Golden Champion', '6 badges or Lv.50'],
  'shop-discount': ['PokéMart Discount', 'Save 5% on shop prices.'],
  'egg-speed': ['Quick Hatch', 'New eggs need 15% fewer steps.'],
  'catch-bonus': ['Steady Hand', '+3% wild catch chance.'],
  'camp-charge': ['Camp Chef', 'Meals last one more battle.'],
  'extra-preset': ['Strategist', 'One extra PC team preset (3 → 4).'],
  'repair-discount': ['Armorer', 'Save 20% on shield repairs.'],
  'drop-bonus': ['Lucky Explorer', '+5% chance of loot after battle.'],
  'champion-seal': ['Golden Champion Seal', 'Special Golden Champion frame and title.'],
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
  error: 'cloud.saveFailed',
}
