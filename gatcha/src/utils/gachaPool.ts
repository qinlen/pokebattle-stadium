import { rewardShinyIvs, rollSummonIvs } from './pokemonStats'
import { CRYSTAL_SHINY_ODDS, SHINY_ODDS } from '../data/encounters'
import { FULL_POKEDEX, createPokemonAtLevel, findPokedexTemplate } from '../data/fullPokedexDb'
import { isAlternateFormId } from '../data/pokemonData'
import { WORLD_REGIONS } from '../data/worldMaps'
import { legendary } from '../data/rpgData.json'
import type { EncounterTier, PokemonInstance, PokemonType } from '../types/battle'
import type { WorldRegion } from '../types/rpg'
import { softLevelCapForBadges } from './progression'

export type SummonResult = { mon: PokemonInstance; guaranteed: boolean; placedInParty: boolean }
export type SummonPull = (payment: 'gold' | 'crystal' | 'orb', trial: boolean, count: 1 | 10, daily?: boolean) => Promise<SummonResult[] | undefined>

export interface ServerSummonGrant {
  speciesId: string
  rarity: EncounterTier
  shiny: boolean
  guaranteed: boolean
  ivs: PokemonInstance['ivs']
}

/** Sunucu (rpc_gacha_pull) tarafından belirlenen türü, shiny ve IV değerlerini yeniden zar atmadan oluşturur. */
export function createSummonFromServer(grant: ServerSummonGrant, level: number, caughtBiome: string): PokemonInstance {
  const clampIv = (v: unknown) => Math.max(0, Math.min(31, Math.floor(Number(v) || 0)))
  const ivs: PokemonInstance['ivs'] = {
    hp: clampIv(grant.ivs?.hp),
    atk: clampIv(grant.ivs?.atk),
    def: clampIv(grant.ivs?.def),
    spa: clampIv(grant.ivs?.spa),
    spd: clampIv(grant.ivs?.spd),
    spe: clampIv(grant.ivs?.spe),
  }
  const mon = createPokemonAtLevel(grant.speciesId, level, {
    revealed: true,
    isPlayerOwned: true,
    caughtBall: 'pokeball',
    caughtBiome,
    ivs,
  })
  mon.shiny = Boolean(grant.shiny)
  return mon
}

export interface GachaPoolEntry {
  speciesId: string
  name: string
  rarity: EncounterTier
  types: PokemonType[]
  bst: number
  summonWeight: number
  crystalWeight: number
}

export interface GachaTierInfo {
  tier: 1 | 2 | 3 | 4
  label: string
  desc: string
  maxBst: number
  allowEpic: boolean
  allowLegendary: boolean
  nextBadge?: number
}

export function gachaTierForBadges(badgeCount: number): GachaTierInfo {
  if (badgeCount >= 4) {
    return {
      tier: 4,
      label: 'Tam Zirve Havuzu',
      desc: 'Tüm türler ve üst Efsaneviler açık',
      maxBst: Infinity,
      allowEpic: true,
      allowLegendary: true,
    }
  }
  if (badgeCount >= 2) {
    return {
      tier: 3,
      label: 'Usta Havuzu',
      desc: 'Destansı ve bölgesel Efsaneviler açık (BST ≤ 600)',
      maxBst: 600,
      allowEpic: true,
      allowLegendary: true,
      nextBadge: 4,
    }
  }
  if (badgeCount >= 1) {
    return {
      tier: 2,
      label: 'Kaşif Havuzu',
      desc: 'Destansı türler açık (BST ≤ 550)',
      maxBst: 550,
      allowEpic: true,
      allowLegendary: false,
      nextBadge: 2,
    }
  }
  return {
    tier: 1,
    label: 'Çırak Havuzu',
    desc: 'Yaygın ve Seyrek türler (BST ≤ 480)',
    maxBst: 480,
    allowEpic: false,
    allowLegendary: false,
    nextBadge: 1,
  }
}

export function resolveSummonLevel(
  region: Pick<WorldRegion, 'levelRange'>,
  partyLevels: readonly number[],
  badgeCount: number,
): number {
  const [min, max] = region.levelRange
  const cap = softLevelCapForBadges(badgeCount)
  const avg = partyLevels.length
    ? partyLevels.reduce((sum, lv) => sum + lv, 0) / partyLevels.length
    : min
  const target = Math.round(avg * 0.85)
  const ceiling = Math.min(max, Math.max(1, cap - 2))
  const floor = Math.min(min, ceiling)
  return Math.max(floor, Math.min(ceiling, target))
}

export function createSummon(speciesId: string, level: number, caughtBiome: string, payment: 'gold' | 'crystal' | 'orb' = 'gold') {
  const tierPayment = payment === 'gold' ? 'gold' : 'crystal'
  const shiny = Math.random() < 1 / (tierPayment === 'crystal' ? CRYSTAL_SHINY_ODDS : SHINY_ODDS)
  const base = findPokedexTemplate(speciesId)?.baseStats
  const ivs = rollSummonIvs(base, tierPayment)
  const mon = createPokemonAtLevel(speciesId, level, {
    revealed: true, isPlayerOwned: true, caughtBall: 'pokeball', caughtBiome,
    ivs: shiny ? rewardShinyIvs(ivs, base) : ivs,
  })
  mon.shiny = shiny
  return mon
}

// Karşılaşma sıklığı bölgeyle değişir. Koleksiyon ve sunak aynı tür sınıfını kullanır.
const legends = new Set(legendary)
const featured = new Set(WORLD_REGIONS.flatMap(region => region.featuredRare))
const common = new Set(WORLD_REGIONS.flatMap(region => region.commonSpecies))
const tiers = new Map<string, EncounterTier>()
for (const mon of FULL_POKEDEX) {
  const power = mon.bst ?? 0
  const tier = legends.has(mon.dexNumber) ? 'Legendary'
    : featured.has(mon.speciesId) || power >= 550 ? 'Epic'
    : common.has(mon.speciesId) ? 'Common'
    : power >= 490 ? 'Rare' : power >= 370 ? 'Uncommon' : 'Common'
  tiers.set(mon.speciesId, tier)
}

export function speciesTier(id: string): EncounterTier {
  return tiers.get(id) ?? 'Common'
}

let cachedPool: GachaPoolEntry[] | null = null
const tieredPoolCache = new Map<number, GachaPoolEntry[]>()

export function buildGachaPool(badgeCount?: number): GachaPoolEntry[] {
  if (!cachedPool) {
    const seen = new Set<string>()
    const pool: GachaPoolEntry[] = []
    for (const mon of FULL_POKEDEX) {
      if (isAlternateFormId(mon.speciesId)) continue
      if (seen.has(mon.speciesId)) continue
      seen.add(mon.speciesId)
      const bst = mon.bst ?? 500
      // Düşük taban gücünde ağırlık 1'e yaklaşır, zayıf türler havuzu baskılamaz.
      const summonWeight = 1 / (1 + 2 ** ((bst - 500) / 60))
      pool.push({
        speciesId: mon.speciesId,
        name: mon.name,
        rarity: speciesTier(mon.speciesId),
        types: mon.types ?? [],
        bst,
        summonWeight,
        // Kristalde güçlü türler kendi kademesi içinde daha da öne çıkar.
        crystalWeight: summonWeight ** 1.5,
      })
    }
    cachedPool = pool
  }
  if (badgeCount === undefined) return cachedPool
  const info = gachaTierForBadges(badgeCount)
  if (info.tier === 4) return cachedPool
  const existing = tieredPoolCache.get(info.tier)
  if (existing) return existing
  const filtered = cachedPool.filter((entry) => {
    if (entry.rarity === 'Legendary' && !info.allowLegendary) return false
    if (entry.rarity === 'Epic' && !info.allowEpic) return false
    return entry.bst <= info.maxBst
  })
  const result = filtered.length >= 20 ? filtered : cachedPool
  tieredPoolCache.set(info.tier, result)
  return result
}
