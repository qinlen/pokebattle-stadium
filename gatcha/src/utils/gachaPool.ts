import { rewardShinyIvs, rollSummonIvs } from './pokemonStats'
import { CRYSTAL_SHINY_ODDS, ORB_SHINY_ODDS, SHINY_ODDS } from '../data/encounters'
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

export function createSummon(speciesId: string, level: number, caughtBiome: string, payment: 'gold' | 'crystal' | 'orb' = 'gold', shinyMultiplier = 1) {
  const shinyOdds = payment === 'orb' ? ORB_SHINY_ODDS : payment === 'crystal' ? CRYSTAL_SHINY_ODDS : SHINY_ODDS
  const shiny = Math.random() < shinyMultiplier / shinyOdds
  const base = findPokedexTemplate(speciesId)?.baseStats
  const ivs = rollSummonIvs(base, payment)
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

export function buildGachaPool(_badgeCount?: number): GachaPoolEntry[] {
  void _badgeCount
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
        // Kristal ve Özel Kürede güçlü türler kendi kademesi içinde daha da öne çıkar.
        crystalWeight: summonWeight ** 1.5,
      })
    }
    cachedPool = pool
  }
  return cachedPool
}
