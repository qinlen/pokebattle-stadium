import type { BaseStats } from '../types/battle'

export type IvHighlight = 'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'spe' | 'none'
export type PatternKind = 'none' | 'speckle' | 'band' | 'tip'

export interface IndividualLook {
  scale: number
  pattern: PatternKind
  rhythm: number
  highlight: IvHighlight
  highlightValue: number
}

const STAT_ORDER: (keyof BaseStats)[] = ['hp', 'atk', 'def', 'spa', 'spd', 'spe']

// Desen maskesi tanımlı türler. Anatomik noktası bilinmeyen türde desen çizilmez.
const PATTERN_MASK = new Set([
  'pidgey', 'caterpie', 'oddish', 'rattata', 'weedle', 'bellsprout', 'hoppip', 'wurmple', 'bidoof', 'starly',
  'bulbasaur', 'scyther', 'eevee', 'pikachu', 'magikarp', 'tentacool', 'wingull', 'marill', 'psyduck',
  'geodude', 'sandshrew', 'ponyta', 'numel', 'growlithe', 'vulpix', 'zubat', 'gastly', 'duskull',
])

function hash32(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function unit(seed: number, salt: number): number {
  let x = (seed ^ Math.imul(salt + 1, 0x9e3779b9)) >>> 0
  x ^= x >>> 15
  x = Math.imul(x, 0x85ebca6b) >>> 0
  x ^= x >>> 13
  return (x >>> 0) / 4294967296
}

export { hash32, unit as seededUnit }

/**
 * Bireyin görünümü yalnız `uid` üzerinden türetilir: aynı girdi her zaman aynı sonucu verir.
 * Boy hitbox, hız veya stat değiştirmez; yalnız çizim ölçeğidir.
 */
export function individualLook(uid: string, ivs?: BaseStats, speciesId = ''): IndividualLook {
  const seed = hash32(uid || 'anon')
  const scale = Number((0.94 + unit(seed, 0) * 0.12).toFixed(4))
  const rhythm = Number((0.9 + unit(seed, 1) * 0.2).toFixed(4))
  const masked = PATTERN_MASK.has(speciesId)
  const patternRoll = unit(seed, 2)
  const pattern: PatternKind = !masked
    ? 'none'
    : patternRoll < 0.45
      ? 'none'
      : patternRoll < 0.7
        ? 'speckle'
        : patternRoll < 0.88
          ? 'band'
          : 'tip'

  let highlight: IvHighlight = 'none'
  let highlightValue = 0
  if (ivs) {
    let best = -1
    for (const stat of STAT_ORDER) {
      const value = ivs[stat] ?? 0
      // Eşitlikte sabit görünüm değeri belirleyici olur.
      if (value > best || (value === best && unit(seed, 3 + STAT_ORDER.indexOf(stat)) > 0.5)) {
        best = value
        highlight = stat
      }
    }
    highlightValue = Math.max(0, best)
  }

  return { scale, pattern, rhythm, highlight, highlightValue }
}

export const HIGHLIGHT_LABEL: Record<IvHighlight, string> = {
  hp: 'Can',
  atk: 'Saldırı',
  def: 'Fiziksel savunma',
  spa: 'Özel saldırı',
  spd: 'Özel savunma',
  spe: 'Hız',
  none: 'Nötr duruş',
}

export function lookStyle(look: IndividualLook): Record<string, string> {
  return {
    '--mon-scale': String(look.scale),
    '--mon-rhythm': String(look.rhythm),
  }
}
