import type { BaseStats, EncounterTier, PokemonInstance, PokemonTemplate } from '../types/battle'
import type { WorldRegion } from '../types/rpg'
import type { EncounterPeriod } from '../utils/dayNight'
import { FULL_POKEDEX, createPokemonAtLevel } from './fullPokedexDb'
import { weightBoost } from '../utils/gacha'
import { rollWildIvs } from '../utils/pokemonStats'
import { frequency, legendary, evolveAt } from './rpgData.json'

export const SHINY_ODDS = 4096
export const CRYSTAL_SHINY_ODDS = 1024
export const ORB_SHINY_ODDS = 512
export const SHRINE_SHINY_ODDS = 1024
export const tierLabel: Record<EncounterTier, string> = {
  Common: 'Yaygın', Uncommon: 'Seyrek', Rare: 'Nadir', Epic: 'Destansı', Legendary: 'Efsanevi',
}

const regular = { Common: 58, Uncommon: 27, Rare: 12, Epic: 2.8, Legendary: 0.2 }
export const SHRINE_CALL_CHANCE = 0.65
export const shrine = { Common: 0, Uncommon: 32, Rare: 48, Epic: 18, Legendary: 2 }
const byId = new Map(FULL_POKEDEX.map(mon => [mon.speciesId, mon]))
const native = FULL_POKEDEX.filter((mon, index) =>
  FULL_POKEDEX[index - 1]?.dexNumber !== mon.dexNumber && !legendary.includes(mon.dexNumber))
const tables = new Map<string, ReturnType<typeof buildTable>>()

// Birden fazla biyomda görülen türler aynı etkinlik saatlerini korur.
const dayOnly = new Set([
  'pidgey', 'starly', 'hoppip', 'bulbasaur', 'shaymin', 'wingull', 'buizel', 'marill', 'lapras', 'suicune',
  'geodude', 'sandshrew', 'lucario', 'terrakion', 'ponyta', 'numel', 'torkoal', 'blaziken', 'reshiram',
  'natu', 'kirlia', 'sigilyph', 'gardevoir', 'zacian', 'swablu', 'braviary', 'staraptor', 'volcarona', 'rayquaza',
  'spearow', 'doduo', 'ledyba', 'combee', 'sunkern', 'budew', 'cottonee', 'petilil', 'pidove', 'cutiefly',
  'fletchling', 'taillow', 'helioptile', 'yanma', 'cherubi', 'chikorita', 'smoliv',
  'goldeen', 'seel', 'corsola', 'ducklett', 'mantyke', 'pachirisu', 'emolga', 'wattrel', 'finizen',
  'rhyhorn', 'solrock', 'mudbray', 'phanpy', 'diggersby', 'sudowoodo', 'archen', 'donphan', 'stonjourner', 'tyrunt',
  'roselia', 'rapidash', 'fletchinder', 'camerupt', 'hawlucha', 'pyroar', 'combusken', 'talonflame', 'cinderace', 'armarouge',
  'medicham', 'girafarig', 'xatu', 'ribombee', 'exeggutor', 'dedenne', 'comfey',
  'espeon', 'gallade', 'florges', 'whimsicott', 'sylveon', 'togekiss',
  'fearow', 'pelipper', 'pidgeot', 'dodrio', 'chatot', 'swanna', 'unfezant', 'tropius', 'swellow',
  'vivillon', 'jumpluff', 'vespiquen', 'kilowattrel', 'scizor', 'kleavor', 'klawf', 'drednaw',
  'bewear', 'primeape', 'heracross', 'espathra', 'bastiodon', 'tinkaton', 'ironleaves', 'farigiraf',
])
const nightOnly = new Set([
  'oddish', 'rattata', 'bidoof', 'scyther', 'virizion', 'chinchou', 'poliwag', 'krabby', 'starmie', 'kyogre',
  'zubat', 'woobat', 'beldum', 'registeel', 'slugma', 'vulpix', 'houndour', 'garchomp', 'heatran',
  'clefairy', 'gastly', 'haunter', 'duskull', 'gengar', 'dragapult', 'lunala',
  'noivern', 'dragonair', 'salamence', 'hydreigon', 'giratina',
  'hoothoot', 'venonat', 'meowth', 'spinarak', 'noibat', 'phantump', 'morelull', 'pumpkaboo',
  'glameow', 'cacnea', 'shedinja', 'rowlet', 'frillish', 'wooper', 'staryu', 'tynamo', 'lombre', 'sneasel', 'qwilfish', 'rotom',
  'purrloin', 'lunatone', 'sableye', 'murkrow', 'gligar', 'mightyena', 'absol', 'minior',
  'zorua', 'houndoom', 'spiritomb', 'gliscor', 'honchkrow', 'weavile',
  'golbat', 'venomoth', 'ariados', 'drapion', 'skuntank', 'ninetales', 'dustox', 'crobat', 'chandelure', 'ceruledge',
  'jellicent', 'banette', 'misdreavus', 'drifblim', 'dusclops', 'clefable', 'drakloak',
  'mimikyu', 'trevenant', 'shiinotic', 'gothitelle', 'mismagius', 'dusknoir', 'froslass', 'gourgeist', 'polteageist', 'houndstone',
  'noctowl', 'liepard', 'cacturne', 'zweilous', 'zoroark', 'umbreon', 'mothim', 'roaringmoon',
])

export function activity(id: string): EncounterPeriod | 'both' {
  if (dayOnly.has(id)) return 'day'
  if (nightOnly.has(id)) return 'night'
  return 'both'
}

export function ambientSpeciesFor(region: WorldRegion, period: EncounterPeriod) {
  const others = region.commonSpecies.filter(id => !region.ambientSpecies.includes(id))
  const replacements = [...others.filter(id => activity(id) === period), ...others.filter(id => activity(id) === 'both')]
  return region.ambientSpecies.flatMap(id =>
    activity(id) === 'both' || activity(id) === period ? [id] : replacements.splice(0, 1))
}

// PokéAPI data/v2/csv @ 5787c890. frequency sums slot rarity per distinct version/area/slot
// for ordinary encounters (methods 1–17, 27–29, 38–40). Compress the skew from older generations.
const weight = (mon: PokemonTemplate) => 1 + Math.log2(1 + frequency[mon.dexNumber] / 100)

function buildTable(region: WorldRegion, period: EncounterPeriod) {
  const listed = (ids: string[]) => ids.map(id => byId.get(id)!)
  const groups: Record<EncounterTier, PokemonTemplate[]> = {
    Common: listed(region.commonSpecies), Uncommon: [], Rare: [],
    Epic: listed(region.featuredRare), Legendary: listed(region.featuredLegendary),
  }
  const fixed = new Set(Object.values(groups).flat())
  const maxPower = [0, 390, 465, 510, 550, 600, 680][region.order]
  for (const mon of native) {
    if (fixed.has(mon) || (mon.bst ?? 0) > maxPower || evolveAt[mon.dexNumber] > region.levelRange[1]) continue
    if (!mon.types.some(type => region.preferredTypes.includes(type))) continue
    if (region.order <= 2 && mon.types.includes('Flying') && !region.preferredTypes.includes(mon.types[0])) continue
    if (region.order >= 4 && (mon.bst ?? 0) < 310 + region.order * 15) continue
    const unusual = frequency[mon.dexNumber] < 125 || (mon.bst ?? 0) > maxPower - 48
    groups[unusual ? 'Rare' : 'Uncommon'].push(mon)
  }
  return (Object.keys(groups) as EncounterTier[]).flatMap(tier => {
    const totals = { day: 0, night: 0, both: 0 }
    const pool = groups[tier].map(mon => {
      const availability = activity(mon.speciesId)
      const base = weight(mon)
      totals[availability] += base
      return { mon, availability, base }
    })
    // Döneme özel türler iki vakitte de aynı toplam payı bölüşür. Ortak türlerin oranı değişmez.
    const exclusive = totals[period] ? (totals.day + totals.night) / 2 : 0
    const total = totals.both + exclusive
    const active = pool.filter(({ availability }) => availability === 'both' || availability === period)
    return active.map(({ mon, availability, base }) => {
      const share = base / total * (availability === 'both' ? 1 : exclusive / totals[period])
      return { mon, tier, availability, normal: share * regular[tier], shrine: share * shrine[tier] }
    }).sort((a, b) => b.normal - a.normal)
  })
}

export function encountersFor(region: WorldRegion, period: EncounterPeriod, boosts?: Record<string, number>) {
  const key = `${region.id}:${region.levelRange[1]}:${period}`
  if (!tables.has(key)) tables.set(key, buildTable(region, period))
  const base = tables.get(key)!
  if (!boosts || !Object.keys(boosts).length) return base
  const factors = base.map(row => weightBoost(boosts, row.mon.speciesId, row.tier))
  if (factors.every(x => x === 1)) return base
  const total = base.reduce((sum, row, i) => sum + row.normal * factors[i], 0)
  return base.map((row, i) => ({ ...row, normal: row.normal * factors[i] * 100 / total }))
}

export function chanceLabel(percent: number) {
  return percent === 0 ? '—' : '%' + percent.toLocaleString('tr-TR', { maximumSignificantDigits: 3 })
}

export function rollWildPokemonForRegion(region: WorldRegion, isShrine: boolean, teamLevel: number, period: EncounterPeriod, forceShiny = false, shinyMultiplier = 1, boosts?: Record<string, number>): PokemonInstance {
  const table = encountersFor(region, period, isShrine ? undefined : boosts)
  const field = isShrine ? 'shrine' : 'normal'
  let roll = Math.random() * 100
  const pick = table.find(entry => (roll -= entry[field]) < 0) ?? table[table.length - 1]
  const individual = rollWildIndividual(region, teamLevel, pick.mon.baseStats, isShrine, forceShiny, shinyMultiplier)
  return {
    ...createPokemonAtLevel(pick.mon.speciesId, individual.level, { caughtBiome: region.name, ivs: individual.ivs }),
    shiny: individual.shiny, encounterTier: pick.tier, encounterChance: pick[field],
  }
}

export function rollWildIndividual(region: WorldRegion, teamLevel: number, base?: BaseStats, isShrine = false, forceShiny = false, shinyMultiplier = 1) {
  const [min, max] = region.levelRange
  const ceiling = Math.max(min, Math.min(max, teamLevel + (isShrine ? 3 : 2)))
  const floor = Math.max(min, Math.min(ceiling, teamLevel - (isShrine ? 1 : 3)))
  const level = floor + Math.floor(Math.random() * (ceiling - floor + 1))
  const odds = Math.max(1, (isShrine ? SHRINE_SHINY_ODDS : SHINY_ODDS) / Math.max(1, shinyMultiplier))
  const shiny = forceShiny || Math.random() < 1 / odds
  return { level, shiny, ivs: rollWildIvs(base, shiny, isShrine) }
}
