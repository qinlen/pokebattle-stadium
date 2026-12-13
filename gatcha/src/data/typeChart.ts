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

export interface TypeStyle {
  cardBg: string
  cardBorder: string
  text: string
  subtext: string
  iconColor: string
  pillBg: string
  pillText: string
}

export const TYPE_STYLES: Record<PokemonType, TypeStyle> = {
  Ground: {
    cardBg: 'linear-gradient(165deg, #E8CE82 0%, #DFC16D 100%)',
    cardBorder: '#D5B55A',
    text: '#2E2715',
    subtext: '#5D4F28',
    iconColor: '#C59A36',
    pillBg: 'bg-[#F8F3DE]',
    pillText: 'text-[#8C6A16]',
  },
  Dragon: {
    cardBg: 'linear-gradient(165deg, #652FD6 0%, #5022BC 100%)',
    cardBorder: '#471CA9',
    text: '#FFFFFF',
    subtext: 'rgba(255,255,255,0.82)',
    iconColor: '#5B28CC',
    pillBg: 'bg-white/90',
    pillText: 'text-[#4F21B9]',
  },
  Flying: {
    cardBg: 'linear-gradient(165deg, #B29EF0 0%, #9E88E5 100%)',
    cardBorder: '#8D75DA',
    text: '#1F1B33',
    subtext: '#463D6E',
    iconColor: '#8B74DB',
    pillBg: 'bg-[#ECE7FC]',
    pillText: 'text-[#5E4A9D]',
  },
  Normal: {
    cardBg: 'linear-gradient(165deg, #C9C9B8 0%, #B3B3A1 100%)',
    cardBorder: '#9D9D8A',
    text: '#26261E',
    subtext: '#4D4D3F',
    iconColor: '#8C8C78',
    pillBg: 'bg-white/90',
    pillText: 'text-slate-700',
  },
  Psychic: {
    cardBg: 'linear-gradient(165deg, #FA7CA6 0%, #EE5B8C 100%)',
    cardBorder: '#DF487B',
    text: '#FFFFFF',
    subtext: 'rgba(255,255,255,0.86)',
    iconColor: '#EC598A',
    pillBg: 'bg-white/90',
    pillText: 'text-rose-700',
  },
  Electric: {
    cardBg: 'linear-gradient(165deg, #FCE068 0%, #F4C93B 100%)',
    cardBorder: '#E2B422',
    text: '#2B2308',
    subtext: '#5A4A14',
    iconColor: '#D9A716',
    pillBg: 'bg-amber-50',
    pillText: 'text-amber-800',
  },
  Water: {
    cardBg: 'linear-gradient(165deg, #6BA4FA 0%, #4B8AF2 100%)',
    cardBorder: '#3776DF',
    text: '#FFFFFF',
    subtext: 'rgba(255,255,255,0.88)',
    iconColor: '#4A89F1',
    pillBg: 'bg-white/90',
    pillText: 'text-blue-700',
  },
  Poison: {
    cardBg: 'linear-gradient(165deg, #B562C2 0%, #9A44A8 100%)',
    cardBorder: '#843492',
    text: '#FFFFFF',
    subtext: 'rgba(255,255,255,0.85)',
    iconColor: '#9843A6',
    pillBg: 'bg-white/90',
    pillText: 'text-purple-800',
  },
  Ice: {
    cardBg: 'linear-gradient(165deg, #8EE2E2 0%, #68CECE 100%)',
    cardBorder: '#4FB8B8',
    text: '#133131',
    subtext: '#2A5555',
    iconColor: '#3AA7A7',
    pillBg: 'bg-white/90',
    pillText: 'text-teal-800',
  },
  Fire: {
    cardBg: 'linear-gradient(165deg, #FB8E52 0%, #EA6E32 100%)',
    cardBorder: '#D35B21',
    text: '#FFFFFF',
    subtext: 'rgba(255,255,255,0.88)',
    iconColor: '#E86E32',
    pillBg: 'bg-white/90',
    pillText: 'text-orange-700',
  },
  Grass: {
    cardBg: 'linear-gradient(165deg, #7CD46E 0%, #5EBE50 100%)',
    cardBorder: '#4CA73F',
    text: '#133010',
    subtext: '#295724',
    iconColor: '#4BA43E',
    pillBg: 'bg-white/90',
    pillText: 'text-emerald-800',
  },
  Fighting: {
    cardBg: 'linear-gradient(165deg, #D9574B 0%, #BE3A2F 100%)',
    cardBorder: '#A32D23',
    text: '#FFFFFF',
    subtext: 'rgba(255,255,255,0.85)',
    iconColor: '#C03B30',
    pillBg: 'bg-white/90',
    pillText: 'text-red-800',
  },
  Rock: {
    cardBg: 'linear-gradient(165deg, #CCB872 0%, #B39D55 100%)',
    cardBorder: '#9A8541',
    text: '#292310',
    subtext: '#514624',
    iconColor: '#9C863E',
    pillBg: 'bg-white/90',
    pillText: 'text-stone-800',
  },
  Bug: {
    cardBg: 'linear-gradient(165deg, #B6CA4B 0%, #98AD2F 100%)',
    cardBorder: '#829621',
    text: '#222807',
    subtext: '#465114',
    iconColor: '#8CA126',
    pillBg: 'bg-white/90',
    pillText: 'text-lime-900',
  },
  Ghost: {
    cardBg: 'linear-gradient(165deg, #846CB0 0%, #6A5297 100%)',
    cardBorder: '#574082',
    text: '#FFFFFF',
    subtext: 'rgba(255,255,255,0.85)',
    iconColor: '#695196',
    pillBg: 'bg-white/90',
    pillText: 'text-indigo-900',
  },
  Dark: {
    cardBg: 'linear-gradient(165deg, #6E5D55 0%, #52433D 100%)',
    cardBorder: '#3F322D',
    text: '#FFFFFF',
    subtext: 'rgba(255,255,255,0.84)',
    iconColor: '#54453E',
    pillBg: 'bg-white/90',
    pillText: 'text-stone-800',
  },
  Steel: {
    cardBg: 'linear-gradient(165deg, #B8C0D0 0%, #9BA5B8 100%)',
    cardBorder: '#828DA3',
    text: '#1D2330',
    subtext: '#444E63',
    iconColor: '#7C879C',
    pillBg: 'bg-white/90',
    pillText: 'text-slate-700',
  },
  Fairy: {
    cardBg: 'linear-gradient(165deg, #F6A2CC 0%, #E782B5 100%)',
    cardBorder: '#D4689E',
    text: '#371226',
    subtext: '#67284A',
    iconColor: '#DC72A7',
    pillBg: 'bg-white/90',
    pillText: 'text-pink-800',
  },
}
