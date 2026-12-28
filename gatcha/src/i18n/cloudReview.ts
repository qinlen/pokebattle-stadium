import type { TranslationKey } from './tr'

export function reviewReasonKey(code?: string | null): TranslationKey {
  switch (code) {
    case 'slot_replaced': return 'conflict.replaced'
    case 'outdated_pulls': return 'conflict.pulls'
    case 'orb_spike': return 'cloud.reviewOrbs'
    case 'invalid_party':
    case 'starter_party_invalid':
    case 'starter_pcbox_invalid': return 'cloud.reviewParty'
    case 'pc_capacity': return 'cloud.noSpace'
    case 'payload_too_large': return 'cloud.reviewSize'
    case 'playtime_regression': return 'cloud.reviewPlaytime'
    case 'invalid_badge':
    case 'level_spike':
    case 'tower_spike':
    case 'badge_spike': return 'cloud.reviewProgress'
    case 'invalid_inventory':
    case 'inventory_ceiling':
    case 'gold_spike':
    case 'gold_velocity':
    case 'shard_spike':
    case 'masterball_spike':
    case 'crystal_spike': return 'cloud.reviewInventory'
    case 'invalid_pokemon':
    case 'invalid_species':
    case 'invalid_level':
    case 'invalid_stats':
    case 'invalid_ivs':
    case 'invalid_evs':
    case 'invalid_skill_rank':
    case 'legendary_injection': return 'cloud.reviewPokemon'
    case 'trainer_name_taken': return 'cloud.trainerNameTaken'
    default: return 'cloud.reviewOther'
  }
}
