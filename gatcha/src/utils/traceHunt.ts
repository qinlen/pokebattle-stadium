import type { BaseStats, PokemonInstance } from '../types/battle'
import { findPokedexTemplate } from '../data/fullPokedexDb'
import { individualLook } from './individuality'
import { ivQuality, PERFECT_IVS, statRows } from './pokemonStats'

export const SUPPORT_SALES = 500
export type TraceGift = { speciesId: string; stat: keyof BaseStats; ivPercent?: number }
export type TraceCost = { gift?: TraceGift; supported: boolean; chance?: number }
export type TraceStock = { sales: number; trips: number; gifts: (TraceGift & { count: number })[] }

function validPercent(value = 0) {
  return Number.isInteger(value) && value >= 0 && value <= 100 ? value : 0
}

export function extraIvChance(gift: TraceGift) {
  return validPercent(gift.ivPercent) ** 2 / 10000
}

export function traceIvs(gift: TraceGift, ivs: BaseStats, rollAgain: () => BaseStats, random = Math.random): BaseStats {
  const first = { ...ivs, [gift.stat]: 31 }
  const chance = extraIvChance(gift)
  if (!chance || random() >= chance) return first
  // Garanti iki sete de uygulanır. Özellikleri tek tek seçmek toplam IV'yi fazla yükseltir.
  const second = { ...rollAgain(), [gift.stat]: 31 }
  return ivQuality(second).total > ivQuality(first).total ? second : first
}

export function restoreTraces(raw?: TraceStock): TraceStock {
  const valid = (value: number) => Number.isSafeInteger(value) && value >= 0
  return {
    sales: raw && valid(raw.sales) ? raw.sales : 0,
    trips: raw && valid(raw.trips) ? raw.trips : 0,
    gifts: Array.isArray(raw?.gifts) ? raw.gifts.filter(gift => gift && valid(gift.count) && gift.count > 0 &&
      statRows.some(row => row.key === gift.stat) && findPokedexTemplate(gift.speciesId))
      .map(gift => gift.ivPercent === undefined ? gift : { ...gift, ivPercent: validPercent(gift.ivPercent) }) : [],
  }
}

export function farewellGift(mon: Pick<PokemonInstance, 'uid' | 'speciesId' | 'ivs'>): TraceGift {
  const { highlight } = individualLook(mon.uid, mon.ivs ?? PERFECT_IVS, mon.speciesId)
  const ivPercent = mon.ivs ? validPercent(ivQuality(mon.ivs).percent) : 0
  return { speciesId: mon.speciesId, stat: highlight === 'none' ? 'hp' : highlight, ivPercent }
}

function sameGift(a: TraceGift, b: TraceGift) {
  return a.speciesId === b.speciesId && a.stat === b.stat && validPercent(a.ivPercent) === validPercent(b.ivPercent)
}

export function addGift(stock: TraceStock, gift: TraceGift): TraceStock {
  const previous = stock.gifts.find(g => sameGift(g, gift))
  const newest = { ...gift, count: (previous?.count ?? 0) + 1 }
  return { ...stock, gifts: [newest, ...stock.gifts.filter(g => g !== previous)] }
}

// Yalnız hedefe ulaşınca harcanır. Süre dolarsa veya iz kaybolursa haklar korunur.
export function spendTrace(stock: TraceStock, { gift, supported }: TraceCost): TraceStock | null {
  const sales = stock.sales - (supported ? SUPPORT_SALES : 0)
  const used = gift && stock.gifts.find(g => sameGift(g, gift))
  if (sales < 0 || (gift ? !used : !supported)) return null
  const gifts = stock.gifts.map(g => g === used ? { ...g, count: g.count - 1 } : g).filter(g => g.count > 0)
  return { sales, trips: stock.trips + 1, gifts }
}
