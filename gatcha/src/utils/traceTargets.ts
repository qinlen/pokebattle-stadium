import { activity, encountersFor } from '../data/encounters'
import { findPokedexTemplate } from '../data/fullPokedexDb'
import type { EncounterTier, PokemonTemplate } from '../types/battle'
import type { PokedexDiscoveryStatus, WorldRegion } from '../types/rpg'
import type { EncounterPeriod } from './dayNight'
import { pickSpecies, speciesShare } from './gacha'
import { buildGachaPool, speciesTier } from './gachaPool'
import { seededUnit } from './individuality'
import type { TraceGift } from './traceHunt'

export const TRACE_TIERS = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'] as const
const normal = [45, 35, 16, 3.8, 0.2]
const market = [0, 25, 55, 18, 2]
const rarityBoost: Record<EncounterTier, number> = { Common: 0, Uncommon: 2, Rare: 4, Epic: 7, Legendary: 10 }

export function traceBoost(gift?: TraceGift) {
  return gift ? rarityBoost[speciesTier(gift.speciesId)] + (gift.ivPercent ?? 0) / 10 : 0
}

// Her kademeden yalnız bir üst kademeye pay aktarılır. Efsanevi düşmez.
export function traceRates(supported: boolean, gift?: TraceGift) {
  const base = supported ? market : normal
  const boost = traceBoost(gift) / 100
  return base.map((value, i) => {
    const promoted = i === base.length - 1 ? 0 : value * boost
    return Math.round((value - promoted + (base[i - 1] ?? 0) * boost) * 10000) / 10000
  })
}

export function traceTierIndex(rates: number[], roll: number) {
  let cutoff = 0
  for (let i = 0; i < rates.length - 1; i++) {
    cutoff += Math.round(rates[i] * 10000)
    if (roll * 1000000 < cutoff) return i
  }
  return rates.length - 1
}

type TraceTarget = {
  mon: PokemonTemplate
  tier: EncounterTier
  supported: boolean
  share: number
  chance: number
}

export function traceTargets(
  region: WorldRegion,
  period: EncounterPeriod,
  pokedex: Record<string, PokedexDiscoveryStatus>,
  gift: TraceGift | undefined,
  supported: boolean,
  seed: number,
) {
  const targets: TraceTarget[] = []
  const local = new Set(encountersFor(region, period).map(row => row.mon.speciesId))
  const donor = gift && findPokedexTemplate(gift.speciesId)
  const pick = (slot: number, support: boolean) => {
    const rates = traceRates(support, gift)
    const index = traceTierIndex(rates, seededUnit(seed, slot * 2))
    const tier = TRACE_TIERS[index]
    const candidates = buildGachaPool().filter(entry => entry.rarity === tier && entry.speciesId !== donor?.speciesId &&
      !targets.some(row => row.mon.speciesId === entry.speciesId))
    let pool = candidates.filter(entry => local.has(entry.speciesId))
    // Boş veya tek tür kalan kademeleri bölgenin tipleri ve etkinlik saatleriyle tamamla.
    if (pool.length < 2) pool = candidates.filter(entry => {
      if (local.has(entry.speciesId)) return true
      const when = activity(entry.speciesId)
      return (when === 'both' || when === period) && entry.types.some(type => region.preferredTypes.includes(type))
    })
    if (!pool.length) return
    const preferred = slot === 0 && donor ? pool.filter(entry => entry.types.some(type => donor.types.includes(type)))
      : slot === 1 ? pool.filter(entry => pokedex[entry.speciesId] !== 'caught') : []
    if (preferred.length >= 2 || (slot === 1 && preferred.length === 1)) pool = preferred
    const chosen = pickSpecies(pool, () => seededUnit(seed, slot * 2 + 1), 'gold')
    const share = speciesShare(pool, chosen)
    targets.push({ mon: findPokedexTemplate(chosen.speciesId)!, tier, supported: support, share, chance: rates[index] * share })
  }
  if (donor) {
    pick(0, false)
    pick(1, false)
  }
  if (supported) pick(2, true)
  return targets
}
