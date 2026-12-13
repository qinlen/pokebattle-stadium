import { PokemonType } from '../types/battle'

const TYPE_CHART: Record<PokemonType, Partial<Record<PokemonType, number>>> = {
  Normal: { Rock: 0.5, Ghost: 0, Steel: 0.5 },
  Fire: { Fire: 0.5, Water: 0.5, Grass: 2, Ice: 2, Bug: 2, Rock: 0.5, Dragon: 0.5, Steel: 2 },
  Water: { Fire: 2, Water: 0.5, Grass: 0.5, Ground: 2, Rock: 2, Dragon: 0.5 },
  Electric: { Water: 2, Electric: 0.5, Grass: 0.5, Ground: 0, Flying: 2, Dragon: 0.5 },
  Grass: {
    Fire: 0.5,
    Water: 2,
    Grass: 0.5,
    Poison: 0.5,
    Ground: 2,
    Flying: 0.5,
    Bug: 0.5,
    Rock: 2,
    Dragon: 0.5,
    Steel: 0.5,
  },
  Ice: { Fire: 0.5, Water: 0.5, Grass: 2, Ice: 0.5, Ground: 2, Flying: 2, Dragon: 2, Steel: 0.5 },
  Fighting: {
    Normal: 2,
    Ice: 2,
    Poison: 0.5,
    Flying: 0.5,
    Psychic: 0.5,
    Bug: 0.5,
    Rock: 2,
    Ghost: 0,
    Dark: 2,
    Steel: 2,
    Fairy: 0.5,
  },
  Poison: { Grass: 2, Poison: 0.5, Ground: 0.5, Rock: 0.5, Ghost: 0.5, Steel: 0, Fairy: 2 },
  Ground: { Fire: 2, Electric: 2, Grass: 0.5, Poison: 2, Flying: 0, Bug: 0.5, Rock: 2, Steel: 2 },
  Flying: { Electric: 0.5, Grass: 2, Fighting: 2, Bug: 2, Rock: 0.5, Steel: 0.5 },
  Psychic: { Fighting: 2, Poison: 2, Psychic: 0.5, Dark: 0, Steel: 0.5 },
  Bug: {
    Fire: 0.5,
    Grass: 2,
    Fighting: 0.5,
    Poison: 0.5,
    Flying: 0.5,
    Psychic: 2,
    Ghost: 0.5,
    Dark: 2,
    Steel: 0.5,
    Fairy: 0.5,
  },
  Rock: { Fire: 2, Ice: 2, Fighting: 0.5, Ground: 0.5, Flying: 2, Bug: 2, Steel: 0.5 },
  Ghost: { Normal: 0, Psychic: 2, Ghost: 2, Dark: 0.5 },
  Dragon: { Dragon: 2, Steel: 0.5, Fairy: 0 },
  Dark: { Fighting: 0.5, Psychic: 2, Ghost: 2, Dark: 0.5, Fairy: 0.5 },
  Steel: { Fire: 0.5, Water: 0.5, Electric: 0.5, Ice: 2, Rock: 2, Steel: 0.5, Fairy: 2 },
  Fairy: { Fire: 0.5, Fighting: 2, Poison: 0.5, Dragon: 2, Dark: 2, Steel: 0.5 },
}

export function getTypeEffectiveness(
  moveType: PokemonType,
  defenderTypes: PokemonType[],
): number {
  let multiplier = 1
  for (const defType of defenderTypes) {
    const mod = TYPE_CHART[moveType]?.[defType]
    if (mod !== undefined) {
      multiplier *= mod
    }
  }
  return multiplier
}

export interface EffectivenessBadge {
  label: string
  kind: 'super' | 'not-very' | 'immune' | 'neutral'
}

export function getEffectivenessBadge(
  moveType: PokemonType,
  category: string,
  defenderTypes: PokemonType[],
): EffectivenessBadge {
  if (category === 'Status') {
    return { label: '', kind: 'neutral' }
  }
  const mult = getTypeEffectiveness(moveType, defenderTypes)
  if (mult === 0) return { label: 'Etkisiz ×0', kind: 'immune' }
  if (mult >= 4) return { label: 'Süper ×4', kind: 'super' }
  if (mult >= 2) return { label: 'Süper ×2', kind: 'super' }
  if (mult < 1) return { label: 'Az etkili', kind: 'not-very' }
  return { label: '', kind: 'neutral' }
}

export const typeNames: Record<PokemonType, string> = {
  Normal: 'Normal', Fire: 'Ateş', Water: 'Su', Electric: 'Elektrik', Grass: 'Çimen', Ice: 'Buz',
  Fighting: 'Dövüş', Poison: 'Zehir', Ground: 'Yer', Flying: 'Uçan', Psychic: 'Psişik', Bug: 'Böcek',
  Rock: 'Kaya', Ghost: 'Hayalet', Dragon: 'Ejderha', Dark: 'Karanlık', Steel: 'Çelik', Fairy: 'Peri',
}

export { TYPE_STYLES, type TypeStyle } from './typePalette'
