import type { PokemonType } from '../types/battle'

export interface TypePalette {
  light: string
  base: string
  dark: string
}

export const TYPE_PALETTE: Record<PokemonType, TypePalette> = {
  Normal: { light: '#fffde6', base: '#ffc565', dark: '#b35841' },
  Fire: { light: '#fff494', base: '#ff6c14', dark: '#c41e16' },
  Water: { light: '#d6ffff', base: '#2ccaff', dark: '#0755cc' },
  Ice: { light: '#f2ffff', base: '#70f6ff', dark: '#3584d5' },
  Grass: { light: '#f3ff96', base: '#89ea36', dark: '#0b8e56' },
  Electric: { light: '#fffdd0', base: '#ffdd23', dark: '#ef790a' },
  Fighting: { light: '#ffebaf', base: '#ff7841', dark: '#b32132' },
  Rock: { light: '#ffe3ad', base: '#d99154', dark: '#663b31' },
  Ground: { light: '#fff194', base: '#f49b32', dark: '#74332a' },
  Psychic: { light: '#ffe3ff', base: '#ff68d5', dark: '#7d20dc' },
  Ghost: { light: '#f3bfff', base: '#ad53ff', dark: '#31106f' },
  Fairy: { light: '#fff1eb', base: '#ff98e5', dark: '#c149b5' },
  Dark: { light: '#ffabc9', base: '#c22c7c', dark: '#230f47' },
  Bug: { light: '#fbffb0', base: '#b4f22f', dark: '#488609' },
  Flying: { light: '#ffffff', base: '#99fbff', dark: '#4775d9' },
  Dragon: { light: '#ffe1ff', base: '#da64ff', dark: '#6024dc' },
  Poison: { light: '#ffbbff', base: '#dd46fb', dark: '#681098' },
  Steel: { light: '#ffffff', base: '#99e3ff', dark: '#485987' },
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
