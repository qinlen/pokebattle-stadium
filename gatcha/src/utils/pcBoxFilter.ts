import type { EncounterTier, PokemonInstance, PokemonType } from '../types/battle'
import { speciesTier } from './gachaPool'
import { ivQuality } from './pokemonStats'

export type PcSortKey = 'order' | 'level' | 'rarity' | 'iv' | 'bst' | 'hp' | 'atk' | 'spa' | 'spe' | 'name'
export type PcSortDir = 'desc' | 'asc'

export interface PcFilterOptions {
  query: string
  rarity: EncounterTier | 'all'
  type: PokemonType | 'all'
  shinyOnly: boolean
  sortBy: PcSortKey
  sortDir: PcSortDir
}

export const DEFAULT_PC_FILTER: PcFilterOptions = {
  query: '',
  rarity: 'all',
  type: 'all',
  shinyOnly: false,
  sortBy: 'order',
  sortDir: 'desc',
}

export const PC_SORT_OPTIONS: ReadonlyArray<{ key: PcSortKey; label: string }> = [
  { key: 'order', label: 'Kutu Sırası' },
  { key: 'level', label: 'Seviye (Lv.)' },
  { key: 'rarity', label: 'Nadirlik' },
  { key: 'iv', label: 'IV Kalitesi (%)' },
  { key: 'bst', label: 'Toplam Stat' },
  { key: 'hp', label: 'Can (HP)' },
  { key: 'atk', label: 'Saldırı (ATK)' },
  { key: 'spa', label: 'Özel Saldırı (SPA)' },
  { key: 'spe', label: 'Hız (SPE)' },
  { key: 'name', label: 'İsim (A–Z)' },
] as const

export const RARITY_ORDER: readonly EncounterTier[] = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'] as const

const RARITY_RANK: Record<EncounterTier, number> = {
  Common: 1,
  Uncommon: 2,
  Rare: 3,
  Epic: 4,
  Legendary: 5,
}

export function totalStatsOf(mon: PokemonInstance): number {
  const s = mon.stats
  return mon.maxHp + s.atk + s.def + s.spa + s.spd + s.spe
}

export function sortMetricLabel(mon: PokemonInstance, sortBy: PcSortKey): string | null {
  switch (sortBy) {
    case 'bst': return `Stat ${totalStatsOf(mon)}`
    case 'hp': return `HP ${mon.maxHp}`
    case 'atk': return `ATK ${mon.stats.atk}`
    case 'spa': return `SPA ${mon.stats.spa}`
    case 'spe': return `SPE ${mon.stats.spe}`
    default: return null
  }
}

export interface PcBoxEntry {
  mon: PokemonInstance
  originalIndex: number
  tier: EncounterTier
}

export function filterAndSortPcBox(
  pcBox: readonly PokemonInstance[],
  options: PcFilterOptions,
): PcBoxEntry[] {
  const q = options.query.trim().toLocaleLowerCase('tr-TR')
  const entries: PcBoxEntry[] = []

  for (let i = 0; i < pcBox.length; i++) {
    const mon = pcBox[i]
    const tier = speciesTier(mon.speciesId)
    if (options.rarity !== 'all' && tier !== options.rarity) continue
    if (options.type !== 'all' && !mon.types.includes(options.type)) continue
    if (options.shinyOnly && !mon.shiny) continue
    if (q && !mon.name.toLocaleLowerCase('tr-TR').includes(q)) continue
    entries.push({ mon, originalIndex: i, tier })
  }

  if (options.sortBy === 'order') {
    return options.sortDir === 'asc' ? [...entries].reverse() : entries
  }

  const dir = options.sortDir === 'asc' ? 1 : -1
  return entries.sort((a, b) => {
    let diff = 0
    switch (options.sortBy) {
      case 'level':
        diff = a.mon.level - b.mon.level
        break
      case 'rarity':
        diff = RARITY_RANK[a.tier] - RARITY_RANK[b.tier]
        break
      case 'iv':
        diff = ivQuality(a.mon.ivs).percent - ivQuality(b.mon.ivs).percent
        break
      case 'bst':
        diff = totalStatsOf(a.mon) - totalStatsOf(b.mon)
        break
      case 'hp':
        diff = a.mon.maxHp - b.mon.maxHp
        break
      case 'atk':
        diff = a.mon.stats.atk - b.mon.stats.atk
        break
      case 'spa':
        diff = a.mon.stats.spa - b.mon.stats.spa
        break
      case 'spe':
        diff = a.mon.stats.spe - b.mon.stats.spe
        break
      case 'name':
        diff = a.mon.name.localeCompare(b.mon.name, 'tr-TR')
        break
    }
    if (diff !== 0) return diff * dir
    return a.originalIndex - b.originalIndex
  })
}
