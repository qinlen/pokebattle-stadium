import type { BaseStats, PokemonInstance } from '../types/battle'
import type { EncounterPeriod } from './dayNight'
import { createPokemonAtLevel, findPokedexTemplate, getMoveById } from '../data/fullPokedexDb'
import { SHINY_ODDS } from '../data/encounters'
import { rollWildIvs } from './pokemonStats'

export type EggVariant = 'meadow' | 'tidal' | 'ember' | 'astral'

export interface MysteryEgg {
  id: string
  variant: EggVariant
  speciesId: string
  stepsDone: number
  stepsRequired: number
  sourceLabel: string
  createdAt: number
}

export interface OriginHatchBonus {
  markLabel: string
  moveId: string
  moveName: string
  flavor: string
}

export interface HatchedEggResult {
  egg: MysteryEgg
  pokemon: PokemonInstance
  origin: OriginHatchBonus
  addedTo: 'party' | 'pc'
}

export const MAX_EGG_SLOTS = 3
export const EGG_CARE_COST = 150

export const EGG_VARIANT_INFO: Record<
  EggVariant,
  { name: string; stepsRequired: number; pool: readonly string[]; accent: string }
> = {
  meadow: {
    name: 'Orman Yumurtası',
    stepsRequired: 80,
    pool: ['bulbasaur', 'eevee', 'pikachu', 'scyther', 'togepi', 'riolu'],
    accent: '#22c55e',
  },
  tidal: {
    name: 'Mercan Yumurtası',
    stepsRequired: 100,
    pool: ['squirtle', 'dratini', 'lapras', 'feebas', 'horsea', 'staryu'],
    accent: '#06b6d4',
  },
  ember: {
    name: 'Volkan Yumurtası',
    stepsRequired: 120,
    pool: ['charmander', 'growlithe', 'larvitar', 'gible', 'vulpix', 'magby'],
    accent: '#f97316',
  },
  astral: {
    name: 'Astral Yumurta',
    stepsRequired: 140,
    pool: ['ralts', 'beldum', 'gastly', 'bagon', 'eevee', 'dratini'],
    accent: '#a855f7',
  },
}

export function eggVariantForRegion(regionId: string): EggVariant {
  switch (regionId) {
    case 'azure-coast': return 'tidal'
    case 'obsidian-mines':
    case 'crimson-caldera': return 'ember'
    case 'aether-ruins':
    case 'apex-sanctum': return 'astral'
    default: return 'meadow'
  }
}

export function hatchOriginBonus(regionId: string, period: EncounterPeriod): OriginHatchBonus {
  const table: Record<string, { day: OriginHatchBonus; night: OriginHatchBonus }> = {
    'verdant-meadow': {
      day: { markLabel: 'Çayır Güneşi Damgası', moveId: 'gigadrain', moveName: 'Giga Drain', flavor: 'Güneşli çayırda doğan canlı doğadan enerji çeker.' },
      night: { markLabel: 'Ateşböceği Gecesi Damgası', moveId: 'moonblast', moveName: 'Moonblast', flavor: 'Ay ışığında çatlayan kabuk peri ışıltısı taşır.' },
    },
    'azure-coast': {
      day: { markLabel: 'Mercan Dalga Damgası', moveId: 'aquajet', moveName: 'Aqua Jet', flavor: 'Kıyı rüzgârıyla doğan birey öncelikli su hamlesi bilir.' },
      night: { markLabel: 'Derin Gelgit Damgası', moveId: 'icebeam', moveName: 'Ice Beam', flavor: 'Gece gelgitinin serinliği buz ışını kazandırır.' },
    },
    'obsidian-mines': {
      day: { markLabel: 'Kristal Damar Damgası', moveId: 'earthpower', moveName: 'Earth Power', flavor: 'Maden derinliğinde çatlayan yumurta yer enerjisi taşır.' },
      night: { markLabel: 'Yankı Mağarası Damgası', moveId: 'shadowball', moveName: 'Shadow Ball', flavor: 'Karanlık kristaller gölge küresi öğretir.' },
    },
    'crimson-caldera': {
      day: { markLabel: 'Magma Ocağı Damgası', moveId: 'flareblitz', moveName: 'Flare Blitz', flavor: 'Volkan sıcaklığıyla doğan birey kor alevi taşır.' },
      night: { markLabel: 'Köz Yıldızı Damgası', moveId: 'dragonpulse', moveName: 'Dragon Pulse', flavor: 'Gece lav parıltısı ejderha nefesi uyandırır.' },
    },
    'aether-ruins': {
      day: { markLabel: 'Antik Rün Damgası', moveId: 'psychic', moveName: 'Psychic', flavor: 'Harabe rünleri psişik sezgi kazandırır.' },
      night: { markLabel: 'Yıldız Kapısı Damgası', moveId: 'dazzlinggleam', moveName: 'Dazzling Gleam', flavor: 'Gece takımyıldızı altında doğan birey yıldız ışığı saçar.' },
    },
    'apex-sanctum': {
      day: { markLabel: 'Gök Zirvesi Damgası', moveId: 'airslash', moveName: 'Air Slash', flavor: 'Bulut zirvesinin rüzgârı keskin hava darbesi verir.' },
      night: { markLabel: 'Şafak Aurası Damgası', moveId: 'aurasphere', moveName: 'Aura Sphere', flavor: 'Zirve gecesinde çatlayan yumurta sarsılmaz aura taşır.' },
    },
  }
  const entry = table[regionId] ?? table['verdant-meadow']
  return period === 'night' ? entry.night : entry.day
}

export function createMysteryEgg(
  regionId: string,
  sourceLabel: string,
  now = Date.now(),
  rand = Math.random,
): MysteryEgg {
  const variant = eggVariantForRegion(regionId)
  const info = EGG_VARIANT_INFO[variant]
  const validPool = info.pool.filter(id => !!findPokedexTemplate(id))
  const speciesId = validPool[Math.floor(rand() * validPool.length)] ?? 'eevee'
  return {
    id: `egg-${now}-${Math.floor(rand() * 10000)}`,
    variant,
    speciesId,
    stepsDone: 0,
    stepsRequired: info.stepsRequired,
    sourceLabel,
    createdAt: now,
  }
}

export function restoreEggs(raw: unknown): MysteryEgg[] {
  if (!Array.isArray(raw)) return []
  const out: MysteryEgg[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const e = item as Partial<MysteryEgg>
    if (
      typeof e.id === 'string' &&
      e.variant &&
      e.variant in EGG_VARIANT_INFO &&
      typeof e.speciesId === 'string' &&
      findPokedexTemplate(e.speciesId) &&
      Number.isSafeInteger(e.stepsDone) &&
      Number.isSafeInteger(e.stepsRequired) &&
      e.stepsRequired! > 0
    ) {
      out.push({
        id: e.id,
        variant: e.variant,
        speciesId: e.speciesId,
        stepsDone: Math.max(0, Math.min(e.stepsRequired!, e.stepsDone!)),
        stepsRequired: e.stepsRequired!,
        sourceLabel: typeof e.sourceLabel === 'string' ? e.sourceLabel : 'Gizemli Yumurta',
        createdAt: typeof e.createdAt === 'number' ? e.createdAt : Date.now(),
      })
    }
    if (out.length >= MAX_EGG_SLOTS) break
  }
  return out
}

export function stepEggs(eggs: MysteryEgg[], delta = 1): { next: MysteryEgg[]; ready: MysteryEgg | null } {
  if (!eggs.length || delta <= 0) return { next: eggs, ready: null }
  let ready: MysteryEgg | null = null
  const next = eggs.map(egg => {
    const done = Math.min(egg.stepsRequired, egg.stepsDone + delta)
    const updated = done === egg.stepsDone ? egg : { ...egg, stepsDone: done }
    if (!ready && updated.stepsDone >= updated.stepsRequired) ready = updated
    return updated
  })
  return { next, ready }
}

const STAT_KEYS: (keyof BaseStats)[] = ['hp', 'atk', 'def', 'spa', 'spd', 'spe']

export function hatchMysteryEgg(
  egg: MysteryEgg,
  regionId: string,
  period: EncounterPeriod,
  shinyCharm = false,
  rand = Math.random,
  shinyMultiplier = 1,
): { pokemon: PokemonInstance; origin: OriginHatchBonus } {
  const origin = hatchOriginBonus(regionId, period)
  const tpl = findPokedexTemplate(egg.speciesId)
  // Yumurtadan çıkan Pokémon 2× Shiny şansına (+ Shiny Charm ile ekstra ×2) ve en az 3 yüksek IV'ye sahip olur
  const shinyOdds = shinyMultiplier * (shinyCharm ? 4 : 2) / SHINY_ODDS
  const shiny = rand() < shinyOdds
  const ivs = rollWildIvs(tpl?.baseStats, shiny)
  const keys = [...STAT_KEYS]
  for (let i = 0; i < 3; i++) {
    const idx = Math.floor(rand() * keys.length)
    const key = keys.splice(idx, 1)[0]
    if (ivs[key] < 26) ivs[key] = 26 + Math.floor(rand() * 6)
  }

  const mon = createPokemonAtLevel(egg.speciesId, 5, {
    revealed: true,
    isPlayerOwned: true,
    caughtBall: 'pokeball',
    caughtBiome: origin.markLabel,
    ivs,
  })
  mon.shiny = shiny

  // Özel Bölge/Saat Yumurta Hamlesini (Egg Move) ekle
  const eggMove = getMoveById(origin.moveId)
  if (eggMove && !mon.moves.some(m => m.id === eggMove.id)) {
    const inst = { ...eggMove, pp: eggMove.maxPp }
    if (mon.moves.length < 4) mon.moves = [...mon.moves, inst]
    else mon.moves = [...mon.moves.slice(0, 3), inst]
  }

  return { pokemon: mon, origin }
}
