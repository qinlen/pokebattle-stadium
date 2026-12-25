import type { PokemonInstance, PokemonType, ResonanceState } from '../types/battle'

export interface BondComboPlan {
  name: string
  partnerUid: string
  partnerSpeciesId: string
  partnerName: string
  partnerShiny?: boolean
  partnerType: PokemonType
  bonusDamageRatio: number
  extraShieldBreak: number
  bondRank: number
}

const COMBO_NAMES: Record<string, string> = {
  'Water|Electric': 'Fırtına Çarpışması',
  'Electric|Water': 'Fırtına Çarpışması',
  'Fire|Grass': 'Köz Kasırgası',
  'Grass|Fire': 'Köz Kasırgası',
  'Fire|Water': 'Buhar Patlaması',
  'Water|Fire': 'Buhar Patlaması',
  'Ice|Water': 'Buzul Dalgası',
  'Water|Ice': 'Buzul Dalgası',
  'Fire|Dragon': 'Ejderha Alevi',
  'Dragon|Fire': 'Ejderha Alevi',
  'Electric|Steel': 'Manyetik Şok',
  'Steel|Electric': 'Manyetik Şok',
  'Psychic|Fairy': 'Yıldız Yankısı',
  'Fairy|Psychic': 'Yıldız Yankısı',
  'Ghost|Dark': 'Gölge Tutulması',
  'Dark|Ghost': 'Gölge Tutulması',
}

export function comboNameFor(moveType: PokemonType, partnerType: PokemonType): string {
  return COMBO_NAMES[`${moveType}|${partnerType}`] ?? 'Can Dostu Yankısı'
}

export function findAlivePartner(
  team: readonly PokemonInstance[],
  partnerUid?: string,
): PokemonInstance | null {
  if (!partnerUid) return null
  const mon = team.find(m => m.uid === partnerUid)
  if (!mon || mon.fainted || mon.currentHp <= 0) return null
  return mon
}

export function isBondComboReady(input: {
  used: boolean
  partner: PokemonInstance | null
  active: PokemonInstance | null
  resonance: ResonanceState
  bondRank: number
  turn: number
}): boolean {
  if (input.used || !input.partner || !input.active) return false
  if (input.active.fainted || input.active.currentHp <= 0) return false
  const lowHp = input.active.currentHp / Math.max(1, input.active.maxHp) <= 0.35
  const highResonance = input.resonance.comboCount >= 2
  const seasonedTurn = input.bondRank >= 1 && input.turn >= 3
  return lowHp || highResonance || seasonedTurn
}

export function buildBondComboPlan(
  moveType: PokemonType,
  partner: PokemonInstance,
  bondRank: number,
): BondComboPlan {
  const clampedRank = Math.max(0, Math.min(3, Math.floor(bondRank)))
  const ratios = [0.22, 0.3, 0.38, 0.46]
  return {
    name: comboNameFor(moveType, partner.types[0]),
    partnerUid: partner.uid,
    partnerSpeciesId: partner.speciesId,
    partnerName: partner.name,
    partnerShiny: partner.shiny,
    partnerType: partner.types[0],
    bonusDamageRatio: ratios[clampedRank],
    extraShieldBreak: 1,
    bondRank: clampedRank,
  }
}
