import { ballPower } from '../data/shop'
import { FULL_POKEDEX, statsAtLevel, struggle, weightKg } from '../data/fullPokedexDb'
import { getTypeEffectiveness } from '../data/typeChart'
import { reactionFor } from './battleField'
import type { ArenaTerrainKind } from './arenaTerrain'
import { STAGE_LIMIT, STAGE_LIMIT_REASON, statusBlocked, moveUnavailable, applyStageMove, boostForMoveset, canApplyStatus, changeStages, getStageMultiplier, moveAccuracy, moveWeather, statusNames, supportHealing } from './moveRules'
export { getStageMultiplier } from './moveRules'
import {
  BotDifficulty,
  MoveInstance,
  MovePreview,
  PokemonInstance,
  PokemonTemplate,
  PokemonType,
  RelicDefinition,
  StanceType,
  StageKey,
  StatKey,
  TimelineSlot,
  VfxType,
  WeatherBiome,
} from '../types/battle'
import { MEGA_TURNS } from '../types/battle'

export const TACTICAL_RELICS: RelicDefinition[] = [
  {
    id: 'draconicCore',
    name: 'Draconic Core',
    badge: '+1 Kalkan Kırma',
    description: 'Tüm Süper Etkili veya Dragon hamleleri +1 ekstra Aegis Shield kırar.',
  },
  {
    id: 'vampiricFang',
    name: 'Vampiric Fang',
    badge: '%15 Can Çalma',
    description: 'Süper Etkili vuruşlar verilen hasarın %15’i kadar can yeniler.',
  },
  {
    id: 'chronoGear',
    name: 'Chrono Gear',
    badge: '+%15 Hız & Kritik',
    description: 'Takım hızını %15 artırır ve kritik vuruş şansını yükseltir.',
  },
  {
    id: 'aegisMatrix',
    name: 'Aegis Matrix',
    badge: '+1 Maks. Kalkan',
    description: 'Aktif Pokémon 4 Aegis Shield ile başlar ve %12 daha az hasar alır.',
  },
  {
    id: 'stormConduit',
    name: 'Storm Conduit',
    badge: '+%25 Rezonans',
    description: 'Elemental Resonance tepkimeleri +%25 ekstra hasar verir.',
  },
  {
    id: 'titanCrest',
    name: 'Titan Crest',
    badge: '+%15 Tüm Hasar',
    description: 'Tüm fiziksel ve özel saldırı hasarını %15 artırır.',
  },
]

export interface ElementalReactionResult {
  name: string
  bonusMultiplier: number
  extraShieldBreak: number
  statusToApply?: 'BRN' | 'PAR'
  drainPercent?: number
  description: string
}

export function getElementalReaction(
  prevType: PokemonType | null,
  nextType: PokemonType,
): ElementalReactionResult | null {
  // Tek kaynak: zemin sistemiyle aynı tablo kullanılır, iki taraf çelişmez.
  const def = reactionFor(prevType, nextType)
  if (!def) return null
  return {
    name: def.name,
    bonusMultiplier: def.bonusMultiplier,
    extraShieldBreak: def.extraShieldBreak,
    statusToApply: def.statusToApply === 'BRN' || def.statusToApply === 'PAR' ? def.statusToApply : undefined,
    drainPercent: def.drainPercent,
    description: def.note,
  }
}

export function fieldWeather(a: PokemonInstance, b: PokemonInstance, weather: WeatherBiome): WeatherBiome {
  return [a, b].some(m => m.ability.id.toLowerCase() === 'airlock') ? 'clear' : weather
}

export function getEffectiveStat(
  mon: PokemonInstance,
  key: StatKey,
  stance?: StanceType,
  hasChronoGear = false,
  tacticalMode = true,
  weather: WeatherBiome = 'clear',
): number {
  let base = mon.stats[key]
  const ab = mon.ability.id
  if (key === 'def' || key === 'spd') {
    if (mon.item.id === 'eviolite' && mon.isNfe) {
      base = Math.floor(base * 1.5)
    }
    if (stance === 'guard') {
      base = Math.floor(base * 1.3)
    }
  }
  if (key === 'atk' && (ab === 'hugepower' || ab === 'purepower')) {
    base = Math.floor(base * 2)
  }
  if (key === 'atk' && mon.item.id === 'band') {
    base = Math.floor(base * 1.5)
  }
  if ((key === 'atk' || key === 'spa') && stance === 'assault') {
    base = Math.floor(base * 1.2)
  }
  if (key === 'atk' && mon.status === 'BRN' && ab !== 'guts') {
    base = Math.floor(base * 0.5)
  }
  if (key === 'atk' && mon.status !== 'none' && ab === 'guts') {
    base = Math.floor(base * 1.5)
  }
  if (key === 'spe') {
    if ((ab === 'chlorophyll' && weather === 'sun') || (ab === 'swiftswim' && weather === 'rain')) base = Math.floor(base * 1.5)
    if (mon.status === 'PAR') base = Math.floor(base * 0.5)
    if (stance === 'overclock') base = Math.floor(base * 1.25)
    if (tacticalMode && mon.brokenTurns > 0) base = Math.floor(base * 0.65)
    if (hasChronoGear) base = Math.floor(base * 1.15)
  }
  return Math.max(1, Math.floor(base * getStageMultiplier(mon.stages[key])))
}

export interface TacticalModifiers {
  targetHasRocks?: boolean
  tacticalMode: boolean
  attackerStance?: StanceType
  defenderStance?: StanceType
  weather: WeatherBiome
  lastFieldType: PokemonType | null
  overdriveActive?: boolean
  relicIds?: string[]
  defenderHasMatrix?: boolean
  shieldBonus?: number
  arenaTerrain?: ArenaTerrainKind | null
}

export interface DamageResult {
  damage: number
  effectiveness: number
  isCrit: boolean
  missed: boolean
  triggeredSturdy: boolean
  triggeredSash: boolean
  shieldDamage: number
  reaction: ElementalReactionResult | null
}

function basePower(move: MoveInstance, user: PokemonInstance, target: PokemonInstance, tacticalMode: boolean, weather: WeatherBiome) {
  switch (move.id) {
    case 'electroball': {
      const ratio = getEffectiveStat(user, 'spe', undefined, false, tacticalMode, weather) / getEffectiveStat(target, 'spe', undefined, false, tacticalMode, weather)
      return ratio >= 4 ? 150 : ratio >= 3 ? 120 : ratio >= 2 ? 80 : ratio >= 1 ? 60 : 40
    }
    case 'gyroball': return Math.min(150, 1 + Math.floor(25 * getEffectiveStat(target, 'spe', undefined, false, tacticalMode, weather) / getEffectiveStat(user, 'spe', undefined, false, tacticalMode, weather)))
    case 'lowkick': case 'grassknot': {
      const kg = weightKg(target)
      return kg >= 200 ? 120 : kg >= 100 ? 100 : kg >= 50 ? 80 : kg >= 25 ? 60 : kg >= 10 ? 40 : 20
    }
    case 'heatcrash': case 'heavyslam': {
      const ratio = weightKg(user) / weightKg(target)
      return ratio >= 5 ? 120 : ratio >= 4 ? 100 : ratio >= 3 ? 80 : ratio >= 2 ? 60 : 40
    }
    case 'flail': case 'reversal': {
      const hp = 48 * user.currentHp / user.maxHp
      return hp < 2 ? 200 : hp < 5 ? 150 : hp < 10 ? 100 : hp < 17 ? 80 : hp < 33 ? 40 : 20
    }
    case 'crushgrip': case 'wringout': return Math.max(1, Math.round(120 * target.currentHp / target.maxHp))
    case 'waterspout': case 'eruption': case 'dragonenergy': return Math.max(1, Math.floor(move.power * user.currentHp / user.maxHp))
    case 'storedpower': case 'powertrip': return 20 + Object.values(user.stages).reduce((s, n) => s + 20 * Math.max(0, n), 0)
    default: return move.power
  }
}

function fixedDamage(id: string, user: PokemonInstance, target: PokemonInstance) {
  switch (id) {
    case 'nightshade': case 'seismictoss': return user.level
    case 'superfang': case 'ruination': case 'naturesmadness': return Math.max(1, Math.floor(target.currentHp / 2))
    case 'finalgambit': return user.currentHp
    case 'endeavor': return Math.max(0, target.currentHp - user.currentHp)
    case 'guillotine': case 'horndrill': case 'sheercold': case 'fissure':
      if (user.level < target.level || (id === 'sheercold' && target.types.includes('Ice')) ||
        (target.ability.id === 'sturdy' && user.ability.id !== 'moldbreaker')) return 0
      return target.currentHp
  }
}

function computeRawDamageBounds(
  attacker: PokemonInstance,
  defender: PokemonInstance,
  move: MoveInstance,
  mods: TacticalModifiers,
): {
  min: number
  max: number
  effectiveness: number
  shieldDamage: number
  reaction: ElementalReactionResult | null
} {
  const atkAb = attacker.ability.id
  const defAb = defender.ability.id
  const ignoresDefAbility = atkAb === 'moldbreaker'

  if ((attacker.hasActed && (move.id === 'fakeout' || move.id === 'firstimpression')) ||
    (defender.currentHp === 1 && (move.id === 'falseswipe' || move.id === 'holdback'))) {
    return { min: 0, max: 0, effectiveness: 0, shieldDamage: 0, reaction: null }
  }

  if (!ignoresDefAbility) {
    if (move.type === 'Ground' && (defAb === 'levitate' || defAb === 'eartheater')) {
      return { min: 0, max: 0, effectiveness: 0, shieldDamage: 0, reaction: null }
    }
    if (move.type === 'Fire' && defAb === 'flashfire') {
      return { min: 0, max: 0, effectiveness: 0, shieldDamage: 0, reaction: null }
    }
    if (move.type === 'Water' && (defAb === 'waterabsorb' || defAb === 'stormdrain' || defAb === 'dryskin')) {
      return { min: 0, max: 0, effectiveness: 0, shieldDamage: 0, reaction: null }
    }
    if (move.type === 'Electric' && (defAb === 'voltabsorb' || defAb === 'lightningrod' || defAb === 'motordrive')) {
      return { min: 0, max: 0, effectiveness: 0, shieldDamage: 0, reaction: null }
    }
    if (move.type === 'Grass' && defAb === 'sapsipper') {
      return { min: 0, max: 0, effectiveness: 0, shieldDamage: 0, reaction: null }
    }
  }

  const effectiveness = move.id === 'struggle' ? 1 : getTypeEffectiveness(move.type, defender.types)
  if (effectiveness === 0) {
    return { min: 0, max: 0, effectiveness: 0, shieldDamage: 0, reaction: null }
  }
  if (!ignoresDefAbility && defAb === 'wonderguard' && effectiveness < 2 && move.id !== 'struggle') {
    return { min: 0, max: 0, effectiveness: 0, shieldDamage: 0, reaction: null }
  }

  const relics = mods.relicIds || []
  const skillRank = attacker.skillRanks?.[move.id] || 1
  const fixed = fixedDamage(move.id, attacker, defender)
  if (fixed !== undefined) {
    const damage = move.id === 'endeavor' ? fixed : Math.round(fixed * (1 + 0.1 * (skillRank - 1)))
    return { min: damage, max: damage, effectiveness: damage ? 1 : 0, shieldDamage: 0, reaction: null }
  }
  const weather = fieldWeather(attacker, defender, mods.weather)
  const rawPower = basePower(move, attacker, defender, mods.tacticalMode, weather)
  let power = Math.round(rawPower * (1 + (skillRank - 1) * 0.1))
  if (atkAb === 'technician' && rawPower <= 60) power *= 1.5
  if (atkAb === 'toughclaws' && move.category === 'Physical') power *= 1.3
  if (move.id === 'facade' && ['BRN', 'PSN', 'PAR'].includes(attacker.status)) power *= 2
  if (
    ((atkAb === 'blaze' && move.type === 'Fire') ||
      (atkAb === 'torrent' && move.type === 'Water') ||
      (atkAb === 'overgrow' && move.type === 'Grass') ||
      (atkAb === 'swarm' && move.type === 'Bug')) &&
    attacker.currentHp <= attacker.maxHp / 3
  ) {
    power *= 1.5
  }
  if (mods.overdriveActive) power *= 1.35

  const isPhysical = move.category === 'Physical'
  const atkStat = getEffectiveStat(
    attacker,
    isPhysical ? 'atk' : 'spa',
    mods.tacticalMode ? mods.attackerStance : undefined,
    relics.includes('chronoGear'),
  )
  const defStat = getEffectiveStat(
    defender,
    isPhysical ? 'def' : 'spd',
    mods.tacticalMode ? mods.defenderStance : undefined,
    false,
  )

  // Keep the fixed part small for low-level HP pools. Round after all modifiers.
  const levelFactor = 0.4 * attacker.level + 1.2
  let baseDmg = (levelFactor * power * (atkStat / defStat)) / 62 + 1.5

  // STAB
  if (move.id !== 'struggle' && attacker.types.includes(move.type)) {
    baseDmg *= atkAb === 'adaptability' ? 2 : 1.5
  }

  // Weather Biome modifiers (if Air Lock not active)

  if (weather === 'sun') {
    if (move.type === 'Fire') baseDmg *= 1.25
    if (move.type === 'Water') baseDmg *= 0.75
  } else if (weather === 'rain') {
    if (move.type === 'Water') baseDmg *= 1.25
    if (move.type === 'Fire') baseDmg *= 0.75
  } else if (weather === 'aether') {
    if (move.type === 'Psychic' || move.type === 'Dragon' || move.type === 'Fairy') {
      baseDmg *= 1.2
    }
  } else if (weather === 'sand') {
    if (move.type === 'Rock' || move.type === 'Ground') baseDmg *= 1.15
  }

  // Dinamik Arena Zemini hasar bonusları
  if (mods.arenaTerrain === 'steam' && (move.type === 'Water' || move.type === 'Fire')) {
    baseDmg *= 1.1
  } else if (mods.arenaTerrain === 'charged' && (move.type === 'Electric' || move.type === 'Steel')) {
    baseDmg *= 1.12
  }

  baseDmg *= effectiveness

  if (!ignoresDefAbility) {
    if (defAb === 'thickfat' && (move.type === 'Fire' || move.type === 'Ice')) {
      baseDmg *= 0.5
    }
    if ((defAb === 'multiscale' || defAb === 'shadowshield') && defender.currentHp === defender.maxHp) {
      baseDmg *= 0.5
    }
  }

  if (attacker.item.id === 'orb') {
    baseDmg *= 1.3
  }

  let reaction: ElementalReactionResult | null = null
  let shieldDamage = 0

  if (mods.tacticalMode) {
    if (defender.brokenTurns > 0) {
      baseDmg *= 1.35
    }

    // Elemental Resonance
    reaction = getElementalReaction(mods.lastFieldType, move.type)
    if (reaction) {
      const bonus = relics.includes('stormConduit')
        ? reaction.bonusMultiplier + 0.25
        : reaction.bonusMultiplier
      baseDmg *= bonus
    }

    if (relics.includes('titanCrest')) baseDmg *= 1.15
    if (mods.defenderHasMatrix) baseDmg *= 0.88

    // Shield break calculation
    shieldDamage = effectiveness >= 2 ? 2 : effectiveness >= 1 && rawPower >= 80 ? 1 : 0
    if (skillRank === 3 && shieldDamage > 0) shieldDamage += 1
    if (reaction) shieldDamage += reaction.extraShieldBreak
    if (relics.includes('draconicCore') && (effectiveness >= 2 || move.type === 'Dragon')) {
      shieldDamage += 1
    }
    if (mods.arenaTerrain === 'frozen' && move.type === 'Electric' && effectiveness > 0) {
      shieldDamage += 1
    }
  }

  const max = Math.max(1, Math.floor(baseDmg))
  const min = Math.max(1, Math.floor(max * 0.88))
  return { min, max, effectiveness, shieldDamage, reaction }
}

// Bağışıklık türden mi yetenekten mi geliyor: kartta yetenek adı gösterilir.
export function moveImmunityReason(
  attacker: PokemonInstance,
  defender: PokemonInstance,
  move: MoveInstance,
): string | null {
  if (move.id === 'struggle' || attacker.ability.id === 'moldbreaker') return null
  const defAb = defender.ability.id
  if (move.type === 'Ground' && (defAb === 'levitate' || defAb === 'eartheater')) return defender.ability.name
  if (move.type === 'Fire' && defAb === 'flashfire') return defender.ability.name
  if (move.type === 'Water' && (defAb === 'waterabsorb' || defAb === 'stormdrain' || defAb === 'dryskin')) return defender.ability.name
  if (move.type === 'Electric' && (defAb === 'voltabsorb' || defAb === 'lightningrod' || defAb === 'motordrive')) return defender.ability.name
  if (move.type === 'Grass' && defAb === 'sapsipper') return defender.ability.name
  if (defAb === 'wonderguard' && getTypeEffectiveness(move.type, defender.types) < 2) return defender.ability.name
  return null
}

export function previewMoveOutcome(
  attacker: PokemonInstance,
  defender: PokemonInstance,
  move: MoveInstance,
  mods: TacticalModifiers,
): MovePreview {
  const accuracy = moveAccuracy(attacker, defender, move)
  if (move.category === 'Status') {
    const blocked = statusBlocked(attacker, defender, move, mods.targetHasRocks)
    return {
      accuracy,
      minDamage: 0,
      maxDamage: 0,
      minPercent: 0,
      maxPercent: 0,
      effectiveness: blocked ? 0 : 1,
      shieldDamage: 0,
      shieldBreak: 0,
      breaksShield: false,
      isLethal: false,
      triggeredReaction: null,
      immuneReason: blocked,
    }
  }

  const bounds = computeRawDamageBounds(attacker, defender, move, mods)
  const survives = defender.currentHp === defender.maxHp &&
    ((defender.ability.id === 'sturdy' && attacker.ability.id !== 'moldbreaker') ||
      (defender.item.id === 'sash' && !defender.itemConsumed))
  const limit = defender.currentHp - (survives || move.id === 'falseswipe' || move.id === 'holdback' ? 1 : 0)
  const minDamage = Math.min(limit, bounds.min)
  const maxDamage = Math.min(limit, bounds.max)
  const shieldActive = mods.tacticalMode && !defender.brokenTurns && defender.shield > 0 && bounds.effectiveness > 0 && minDamage < defender.currentHp
  const shieldResult = shieldActive
    ? resolveShieldHit(defender, bounds.shieldDamage, mods.shieldBonus ?? 0)
    : { shield: defender.shield, broke: false, opensSecondShield: false }
  const shieldBreak = shieldActive ? defender.shield - shieldResult.shield : 0
  const breaksShield = shieldResult.broke
  const isLethal = minDamage === defender.currentHp && defender.currentHp > 0 && accuracy >= 100
  const hpPercent = (damage: number) => damage === 0 ? 0 : Math.max(1, Math.round(100 * damage / defender.maxHp))

  return {
    accuracy,
    minDamage,
    maxDamage,
    minPercent: hpPercent(minDamage),
    maxPercent: hpPercent(maxDamage),
    effectiveness: bounds.effectiveness,
    shieldDamage: bounds.shieldDamage,
    shieldBreak,
    breaksShield,
    opensSecondShield: shieldResult.opensSecondShield,
    isLethal,
    triggeredReaction: bounds.reaction ? bounds.reaction.name : null,
    immuneReason: bounds.effectiveness === 0 ? moveImmunityReason(attacker, defender, move) : null,
  }
}

export function calculateDamage(
  attacker: PokemonInstance,
  defender: PokemonInstance,
  move: MoveInstance,
  modsOrOverdrive: TacticalModifiers | boolean = false,
): DamageResult {
  const mods: TacticalModifiers =
    typeof modsOrOverdrive === 'boolean'
      ? { tacticalMode: false, weather: 'clear', lastFieldType: null, overdriveActive: modsOrOverdrive }
      : modsOrOverdrive

  const accuracy = moveAccuracy(attacker, defender, move)
  if (accuracy < 100 && Math.random() * 100 >= accuracy) {
    return {
      damage: 0,
      effectiveness: 1,
      isCrit: false,
      missed: true,
      triggeredSturdy: false,
      triggeredSash: false,
      shieldDamage: 0,
      reaction: null,
    }
  }

  if (move.category === 'Status') {
    const blocked = statusBlocked(attacker, defender, move, mods.targetHasRocks)
    return { damage: 0, effectiveness: blocked ? 0 : 1, missed: false, isCrit: false, triggeredSturdy: false,
      triggeredSash: false, shieldDamage: 0, reaction: null }
  }
  const bounds = computeRawDamageBounds(attacker, defender, move, mods)
  if (bounds.effectiveness === 0) {
    return {
      damage: 0,
      effectiveness: 0,
      isCrit: false,
      missed: false,
      triggeredSturdy: false,
      triggeredSash: false,
      shieldDamage: 0,
      reaction: null,
    }
  }

  const atkAb = attacker.ability.id
  const defAb = defender.ability.id
  const ignoresDefAbility = atkAb === 'moldbreaker'
  const relics = mods.relicIds || []

  let critChance = move.critBonus ? 0.25 : 0.0625
  if (mods.tacticalMode && mods.attackerStance === 'overclock') critChance += 0.12
  if (relics.includes('chronoGear')) critChance += 0.1
  const isCrit = fixedDamage(move.id, attacker, defender) === undefined && Math.random() < critChance

  const roll = bounds.min + Math.floor(Math.random() * (bounds.max - bounds.min + 1))
  let damage = isCrit ? Math.floor(roll * (atkAb === 'sniper' ? 2.25 : 1.5)) : roll

  let shieldDamage = bounds.shieldDamage
  if (isCrit && mods.tacticalMode) shieldDamage += 1

  let triggeredSturdy = false
  let triggeredSash = false
  if (move.id === 'falseswipe' || move.id === 'holdback') damage = Math.min(damage, defender.currentHp - 1)
  if (defender.currentHp === defender.maxHp && damage >= defender.currentHp) {
    if (!ignoresDefAbility && defAb === 'sturdy') {
      damage = defender.currentHp - 1
      triggeredSturdy = true
    } else if (defender.item.id === 'sash' && !defender.itemConsumed) {
      damage = defender.currentHp - 1
      triggeredSash = true
    }
  }

  damage = Math.min(damage, defender.currentHp)

  return {
    damage,
    effectiveness: bounds.effectiveness,
    isCrit,
    missed: false,
    triggeredSturdy,
    triggeredSash,
    shieldDamage,
    reaction: bounds.reaction,
  }
}

export function resolveMoveEffects(
  user: PokemonInstance, target: PokemonInstance, move: MoveInstance, hit: DamageResult,
  ownRocks: boolean, enemyRocks: boolean, vampiricFang: boolean, actsFirst = false,
) {
  const self = { ...user }
  const foe = { ...target }
  const selfLabels: string[] = []
  const foeLabels: string[] = []
  const support = move.category === 'Status'
  const landed = !hit.missed && hit.effectiveness > 0 && (support || hit.damage > 0)
  const setsRocks = landed && Boolean(move.setsHazard) && !enemyRocks
  const clearsRocks = landed && Boolean(move.clearsHazards) && ownRocks
  const weather = landed ? moveWeather[move.id] : undefined
  if (weather) selfLabels.push({ rain: 'Yağmur', sun: 'Güneş', sand: 'Kum fırtınası', clear: 'Açık', aether: 'Eter' }[weather])
  if (landed && move.id === 'leechseed' && !foe.seeded && !foe.types.includes('Grass')) {
    foe.seeded = true
    foeLabels.push('Leech Seed')
  }
  if (landed && applyStageMove(move.id, self, foe)) foeLabels.push(move.name)
  if (landed && move.id === 'painsplit') {
    const average = Math.floor((self.currentHp + foe.currentHp) / 2)
    self.currentHp = Math.min(self.maxHp, average)
    foe.currentHp = Math.min(foe.maxHp, average)
    foeLabels.push(`Can dengelendi · ${foe.currentHp} HP`)
  }
  if (landed && actsFirst && move.flinchChance && !target.fainted && target.ability.id !== 'innerfocus' && Math.random() < move.flinchChance) {
    foe.flinched = true
    foeLabels.push('İrkildi')
  }
  if (landed && (move.statChance === undefined || move.statChance >= 1 || Math.random() < move.statChance)) {
    const boost = boostForMoveset(move, user.moves)
    if (boost && !move.isSelfKO) {
      const changes = changeStages(user, boost)
      self.stages = changes.stages
      selfLabels.push(...changes.labels)
    }
    const protectedStats = ['clearbody', 'whitesmoke', 'fullmetalbody'].includes(target.ability.id.toLowerCase())
    if (move.foeStatChange && !target.fainted && (!protectedStats || user.ability.id === 'moldbreaker')) {
      const changes = changeStages(target, move.foeStatChange)
      foe.stages = changes.stages
      foeLabels.push(...changes.labels)
    }
  }
  if (landed && move.curesStatus && user.status !== 'none') {
    self.status = 'none'
    selfLabels.push('Durum etkisi kalktı')
  }
  const condition = hit.reaction?.statusToApply ?? move.statusEffect?.condition
  const chance = hit.reaction?.statusToApply ? 0.5 : move.statusEffect?.chance ?? 0
  if (landed && condition && canApplyStatus(foe, condition) && Math.random() < chance) {
    foe.status = condition
    foeLabels.push(statusNames[condition])
  }
  const success = landed && (setsRocks || clearsRocks || selfLabels.length > 0 || foeLabels.length > 0 ||
    (move.healPercent && user.currentHp < user.maxHp))
  const healing = support && success ? supportHealing(move, user.skillRanks?.[move.id]) : 0
  const drain = (move.drainPercent ?? 0) + (hit.reaction?.drainPercent ?? 0) +
    (vampiricFang && hit.effectiveness >= 2 ? 15 : 0)
  const amount = healing ? user.maxHp * healing / 100 : hit.damage * drain / 100
  if (landed && amount > 0 && !move.isSelfKO) {
    self.currentHp = Math.min(user.maxHp, user.currentHp + Math.max(1, Math.floor(amount)))
  }
  if (landed && (move.id === 'struggle' || (move.recoilPercent && user.ability.id !== 'rockhead'))) {
    const recoil = Math.max(1, Math.round(move.id === 'struggle' ? self.maxHp / 4 : hit.damage * (move.recoilPercent ?? 0) / 100))
    selfLabels.push(`Geri tepme −${Math.min(recoil, self.currentHp)} HP`)
    self.currentHp = Math.max(0, self.currentHp - recoil)
    self.fainted = self.currentHp === 0
  }
  return { self, foe, selfLabels, foeLabels, setsRocks, clearsRocks, weather, healed: Math.max(0, self.currentHp - user.currentHp) }
}

export function custapReady(mon: PokemonInstance) {
  return mon.item.id === 'berry' && !mon.itemConsumed && mon.currentHp > 0 && mon.currentHp * 4 < mon.maxHp
}

export function compareOrder(
  player: PokemonInstance,
  foe: PokemonInstance,
  playerMove: MoveInstance | null,
  foeMove: MoveInstance | null,
  playerStance: StanceType,
  tacticalMode: boolean,
  hasChronoGear: boolean,
  weather: WeatherBiome = 'clear',
): 'player' | 'foe' | 'tie' {
  const playerPri = playerMove?.priority || 0
  const foePri = foeMove?.priority || 0
  if (playerPri !== foePri) return playerPri > foePri ? 'player' : 'foe'
  if (custapReady(player) !== custapReady(foe)) return custapReady(player) ? 'player' : 'foe'
  weather = fieldWeather(player, foe, weather)
  const pSpe = getEffectiveStat(player, 'spe', tacticalMode ? playerStance : undefined, hasChronoGear, tacticalMode, weather)
  const fSpe = getEffectiveStat(foe, 'spe', undefined, false, tacticalMode, weather)
  if (pSpe !== fSpe) return pSpe > fSpe ? 'player' : 'foe'
  return 'tie'
}

export function turnOrder(
  player: PokemonInstance, foe: PokemonInstance, playerMove: MoveInstance | null, foeMove: MoveInstance | null,
  playerStance: StanceType, tacticalMode: boolean, hasChronoGear: boolean, randomTiebreak = false, weather: WeatherBiome = 'clear',
): 'player' | 'foe' {
  const order = compareOrder(player, foe, playerMove, foeMove, playerStance, tacticalMode, hasChronoGear, weather)
  if (order !== 'tie') return order
  return randomTiebreak && Math.random() < 0.5 ? 'foe' : 'player'
}

export function playerActsFirst(
  player: PokemonInstance,
  foe: PokemonInstance,
  playerStance: StanceType,
  hoveredMove: MoveInstance | null,
  tacticalMode: boolean,
  hasChronoGear: boolean,
  weather: WeatherBiome = 'clear',
): boolean {
  return turnOrder(player, foe, hoveredMove, null, playerStance, tacticalMode, hasChronoGear, false, weather) === 'player'
}

export function computeTimelineSlots(
  player: PokemonInstance,
  foe: PokemonInstance,
  playerStance: StanceType,
  hoveredMove: MoveInstance | null,
  tacticalMode: boolean,
  hasChronoGear: boolean,
  foeMove: MoveInstance | null = null,
  weather: WeatherBiome = 'clear',
): TimelineSlot[] {
  const playerGoesFirst = turnOrder(player, foe, hoveredMove, foeMove, playerStance, tacticalMode, hasChronoGear, false, weather) === 'player'

  const pSlot = (idx: number, label = ''): TimelineSlot => ({
    id: `p-${idx}`,
    side: 'player',
    name: player.name,
    speciesId: player.speciesId,
    shiny: player.shiny,
    label: label || (idx === 0 && hoveredMove ? hoveredMove.name : 'Hazır'),
    isHighlighted: idx === 0 && Boolean(hoveredMove),
  })
  const fSlot = (idx: number, label = ''): TimelineSlot => ({
    id: `f-${idx}`,
    side: 'foe',
    name: foe.name,
    speciesId: foe.speciesId,
    shiny: foe.shiny,
    label: label || (foe.brokenTurns > 0 ? 'KIRIK' : 'Hamle'),
  })

  if (foe.brokenTurns > 0) {
    return [pSlot(0, 'Patlama!'), pSlot(1, 'Takip'), fSlot(0, 'Toparlan'), pSlot(2), fSlot(1)]
  }
  if (playerGoesFirst) {
    return [pSlot(0), fSlot(0), pSlot(1), fSlot(1), pSlot(2)]
  }
  return [fSlot(0), pSlot(0), fSlot(1), pSlot(1), fSlot(2)]
}

export function megaFormLabel(name: string) {
  const at = name.search(/-Mega\b/i)
  return at < 0 ? 'Uyanış' : name.slice(at + 1).replace(/-/g, ' ')
}

export function tickMegaTurns(pTeam: PokemonInstance[], fTeam: PokemonInstance[]) {
  const expired: { side: 'player' | 'foe'; name: string }[] = []
  const tick = (team: PokemonInstance[], side: 'player' | 'foe') =>
    team.map((mon) => {
      if (!mon.awakened || mon.megaTurnsLeft === undefined || !mon.preMega) return mon
      const left = mon.megaTurnsLeft - 1
      if (left > 0) return { ...mon, megaTurnsLeft: left }
      const snap = mon.preMega
      expired.push({ side, name: snap.name })
      return {
        ...mon,
        speciesId: snap.speciesId,
        name: snap.name,
        dexNumber: snap.dexNumber,
        types: snap.types,
        baseStats: snap.baseStats,
        bst: snap.bst,
        stats: snap.stats,
        ability: snap.ability,
        maxHp: snap.maxHp,
        currentHp: Math.min(mon.currentHp, snap.maxHp),
        awakened: false,
        megaTurnsLeft: 0,
        preMega: undefined,
      }
    })
  return { pTeam: tick(pTeam, 'player'), fTeam: tick(fTeam, 'foe'), expired }
}

export type MegaChoice = 'x' | 'y'

export function resolveAwakeningForm(mon: PokemonInstance, choice?: MegaChoice): {
  transformed: boolean
  megaName?: string
  megaTemplate?: PokemonTemplate
} {
  const candidateIds = choice ? [`${mon.speciesId}mega${choice}`] : [
    `${mon.speciesId}mega`,
    `${mon.speciesId}megax`,
    `${mon.speciesId}megay`,
    `${mon.speciesId}origin`,
  ]
  for (const cid of candidateIds) {
    const found = FULL_POKEDEX.find((p) => p.speciesId === cid)
    if (found) {
      return { transformed: true, megaName: found.name, megaTemplate: found }
    }
  }
  return { transformed: false }
}

export function awakenMonster(mon: PokemonInstance, choice?: MegaChoice): PokemonInstance | null {
  if (mon.awakened || mon.fainted) return null
  const res = resolveAwakeningForm(mon, choice)
  if (!res.transformed || !res.megaTemplate) return null
  const tpl = res.megaTemplate
  const megaBase = tpl.baseStats
  if (!megaBase) return null
  return {
    ...mon,
    speciesId: tpl.speciesId,
    name: tpl.name,
    dexNumber: tpl.dexNumber ?? mon.dexNumber,
    types: tpl.types,
    baseStats: megaBase,
    bst: tpl.bst,
    stats: statsAtLevel(megaBase, mon.level, mon.ivs).stats,
    ability: tpl.ability,
    shield: mon.masterPhase ? mon.shield : mon.maxShield,
    brokenTurns: mon.masterPhase ? mon.brokenTurns : 0,
    awakened: true,
    megaTurnsLeft: MEGA_TURNS,
    preMega: {
      speciesId: mon.speciesId,
      name: mon.name,
      dexNumber: mon.dexNumber,
      types: mon.types,
      baseStats: mon.baseStats,
      bst: mon.bst,
      stats: mon.stats,
      ability: mon.ability,
      maxHp: mon.maxHp,
    },
  }
}

export function shouldFoeAwaken(mon: PokemonInstance, hpRatio: number) {
  if (mon.awakened || mon.fainted) return false
  if (hpRatio > 0.5) return false
  return resolveAwakeningForm(mon).transformed
}

export function awakenFoe(mon: PokemonInstance, random?: () => number) {
  const hasChoice = resolveAwakeningForm(mon, 'x').transformed && resolveAwakeningForm(mon, 'y').transformed
  if (!hasChoice) return awakenMonster(mon)
  // Testlerden veya dışarıdan açık RNG verildiğinde belirlenen seçime saygı duy.
  if (random) return awakenMonster(mon, random() < 0.5 ? 'x' : 'y')
  let physicalWeight = 0
  let specialWeight = 0
  for (const m of mon.moves) {
    if (m.category === 'Physical') physicalWeight += m.power || 40
    else if (m.category === 'Special') specialWeight += m.power || 40
  }
  if (physicalWeight > specialWeight) return awakenMonster(mon, 'x')
  if (specialWeight > physicalWeight) return awakenMonster(mon, 'y')
  return awakenMonster(mon, Math.random() < 0.5 ? 'x' : 'y')
}

export function getVfxForMove(move: MoveInstance): VfxType {
  if (move.category === 'Status') return 'boost'
  if (move.isSelfKO) return 'explosion'
  switch (move.type) {
    case 'Ground':
      return 'earthquake'
    case 'Dragon':
      return 'dragon'
    case 'Flying':
      return 'flying'
    case 'Electric':
      return 'electric'
    case 'Water':
    case 'Ice':
      return 'water'
    case 'Psychic':
    case 'Ghost':
    case 'Fairy':
    case 'Dark':
      return 'psychic'
    case 'Rock':
      return 'rock'
    case 'Bug':
    case 'Grass':
      return 'bug'
    default:
      return 'normal'
  }
}

export type StatusVfxKind = 'heal' | 'buff' | 'debuff' | 'bind'

export function statusVfxKind(move: {
  healPercent?: number
  statusEffect?: { condition: string; chance: number }
  setsHazard?: string
  foeStatChange?: Partial<Record<StageKey, number>>
  selfStatChange?: Partial<Record<StageKey, number>>
}): StatusVfxKind {
  if (move.healPercent) return 'heal'
  if (move.statusEffect || move.setsHazard) return 'bind'
  const foeDrops = move.foeStatChange && Object.values(move.foeStatChange).some((v) => (v ?? 0) < 0)
  if (foeDrops) return 'debuff'
  const selfRises = move.selfStatChange && Object.values(move.selfStatChange).some((v) => (v ?? 0) > 0)
  if (selfRises) return 'buff'
  if (move.foeStatChange) return 'debuff'
  return 'buff'
}

export function scoreBotMatchup(
  candidate: PokemonInstance,
  playerMon: PokemonInstance,
  foeHasRocks: boolean,
  mods: TacticalModifiers,
): number {
  let score = 0
  // Kaya tuzağından girişte bayılacaksa ağır ceza
  const rocksLoss = foeHasRocks && candidate.item.id !== 'boots'
    ? Math.max(1, Math.floor(candidate.maxHp / 8))
    : 0
  if (rocksLoss >= candidate.currentHp) return -200
  if (rocksLoss > 0) score -= Math.round((rocksLoss / Math.max(1, candidate.maxHp)) * 40)

  // Savunma direnci: rakibin kendi türlerine karşı en yüksek etkinlik
  let worstIncoming = 0
  for (const t of playerMon.types) {
    const eff = getTypeEffectiveness(t, candidate.types)
    if (eff > worstIncoming) worstIncoming = eff
  }
  if (worstIncoming === 0) score += 45
  else if (worstIncoming <= 0.5) score += 25
  else if (worstIncoming >= 4) score -= 60
  else if (worstIncoming >= 2) score -= 30

  // Hücum potansiyeli
  let bestRatio = 0
  let canKo = false
  let canBreak = false
  for (const mv of candidate.moves) {
    if (moveUnavailable(mv, false) || mv.category === 'Status') continue
    const preview = previewMoveOutcome(candidate, playerMon, mv, mods)
    const ratio = preview.maxDamage / Math.max(1, playerMon.currentHp)
    if (ratio > bestRatio) bestRatio = ratio
    if (preview.isLethal) canKo = true
    if (preview.breaksShield) canBreak = true
  }
  score += Math.min(80, bestRatio * 65)
  if (canKo) score += 40
  if (canBreak) score += 20

  // Hız avantajı
  if (getEffectiveStat(candidate, 'spe', undefined, false, mods.tacticalMode, mods.weather) >
    getEffectiveStat(playerMon, 'spe', mods.defenderStance, false, mods.tacticalMode, mods.weather)) {
    score += 15
  }
  return score
}

export function pickBotReplacement(
  fTeam: PokemonInstance[],
  playerMon: PokemonInstance,
  difficulty: BotDifficulty,
  foeHasRocks: boolean,
  mods: TacticalModifiers = { tacticalMode: true, weather: 'clear', lastFieldType: null },
): number {
  const aliveIndices = fTeam.map((m, i) => (!m.fainted && m.currentHp > 0 ? i : -1)).filter((i) => i >= 0)
  if (!aliveIndices.length) return -1
  if (difficulty === 'Easy' || aliveIndices.length === 1) return aliveIndices[0]

  let bestIdx = aliveIndices[0]
  let bestScore = -Infinity
  for (const idx of aliveIndices) {
    const sc = scoreBotMatchup(fTeam[idx], playerMon, foeHasRocks, mods)
    if (sc > bestScore) {
      bestScore = sc
      bestIdx = idx
    }
  }
  return bestIdx
}

export function shouldBotSwitch(
  fTeam: PokemonInstance[],
  foeActiveIndex: number,
  playerMon: PokemonInstance,
  difficulty: BotDifficulty,
  foeHasRocks: boolean,
  mods: TacticalModifiers,
  lastSwitchedTurn: number,
  currentTurn: number,
): number | null {
  if (difficulty === 'Easy') return null
  if (currentTurn - lastSwitchedTurn < 2) return null
  const active = fTeam[foeActiveIndex]
  if (!active || active.fainted) return null
  const aliveOthers = fTeam.map((m, i) => (i !== foeActiveIndex && !m.fainted && m.currentHp > 0 ? i : -1)).filter((i) => i >= 0)
  if (!aliveOthers.length) return null

  // Mevcut aktifin en iyi saldırı etkisi
  let bestDmgRatio = 0
  for (const mv of active.moves) {
    if (moveUnavailable(mv, active.hasActed) || mv.category === 'Status') continue
    const preview = previewMoveOutcome(active, playerMon, mv, mods)
    const ratio = preview.maxDamage / Math.max(1, playerMon.currentHp)
    if (ratio > bestDmgRatio) bestDmgRatio = ratio
  }
  const worstIncoming = playerMon.types.reduce((max, t) => Math.max(max, getTypeEffectiveness(t, active.types)), 0)
  const playerFaster =
    getEffectiveStat(playerMon, 'spe', mods.defenderStance, false, mods.tacticalMode, mods.weather) >
    getEffectiveStat(active, 'spe', undefined, false, mods.tacticalMode, mods.weather)

  const trappedBadMatchup = bestDmgRatio === 0 || (worstIncoming >= 2 && bestDmgRatio <= 0.25 && playerFaster)
  if (!trappedBadMatchup) return null

  const activeScore = scoreBotMatchup(active, playerMon, false, mods)
  let bestIdx = -1
  let bestScore = -Infinity
  for (const idx of aliveOthers) {
    const candidate = fTeam[idx]
    const rocksLoss = foeHasRocks && candidate.item.id !== 'boots'
      ? Math.max(1, Math.floor(candidate.maxHp / 8))
      : 0
    if (rocksLoss >= candidate.currentHp) continue
    const sc = scoreBotMatchup(candidate, playerMon, foeHasRocks, mods)
    if (sc > bestScore) {
      bestScore = sc
      bestIdx = idx
    }
  }
  const threshold = difficulty === 'Master' ? 45 : 65
  if (bestIdx >= 0 && bestScore - activeScore >= threshold) return bestIdx
  return null
}

function weatherHelpsBot(targetWeather: WeatherBiome, botMon: PokemonInstance): boolean {
  if (targetWeather === 'sun') return botMon.moves.some(m => m.category !== 'Status' && m.type === 'Fire')
  if (targetWeather === 'rain') return botMon.moves.some(m => m.category !== 'Status' && m.type === 'Water')
  if (targetWeather === 'sand') return botMon.moves.some(m => m.category !== 'Status' && (m.type === 'Rock' || m.type === 'Ground'))
  return false
}

export function pickBotMove(
  botMon: PokemonInstance,
  playerMon: PokemonInstance,
  difficulty: 'Easy' | 'Pro' | 'Master',
  playerHasRocks: boolean,
  mods: TacticalModifiers = { tacticalMode: true, weather: 'clear', lastFieldType: null },
  abilityKnown = false,
  botHasRocks = false,
): MoveInstance {
  const visible = abilityKnown ? playerMon : { ...playerMon, ability: { ...playerMon.ability, id: '' } }
  const useful: MoveInstance[] = []
  const fallback: MoveInstance[] = []
  for (const move of botMon.moves) {
    if (moveUnavailable(move, botMon.hasActed)) continue
    const reason = statusBlocked(botMon, visible, move, playerHasRocks)
    if (!reason) useful.push(move)
    else if (reason !== STAGE_LIMIT_REASON) fallback.push(move)
  }
  const usable = useful.length ? useful : fallback
  if (!usable.length) return struggle

  if (difficulty === 'Easy') {
    const nonSuicide = usable.filter((m) => !m.isSelfKO || botMon.currentHp < botMon.maxHp * 0.35)
    const pool = nonSuicide.length > 0 ? nonSuicide : usable
    return pool[Math.floor(Math.random() * pool.length)]
  }

  const botSpe = getEffectiveStat(botMon, 'spe', undefined, false, mods.tacticalMode, mods.weather)
  const playerSpe = getEffectiveStat(playerMon, 'spe', mods.defenderStance, false, mods.tacticalMode, mods.weather)

  const hasLethalAttack = usable.some(
    (m) => m.category !== 'Status' && previewMoveOutcome(botMon, visible, m, mods).isLethal,
  )

  const candidates = usable.map((move) => {
    let score = 0
    if (move.category === 'Status') {
      const boost = boostForMoveset(move, botMon.moves)
      const desiredWeather = moveWeather[move.id]
      if (move.clearsHazards && botHasRocks) score = 95
      else if (move.curesStatus && botMon.status !== 'none') score = 95
      else if (move.healPercent && botMon.currentHp < botMon.maxHp * 0.55) {
        score = botMon.currentHp < botMon.maxHp * 0.35 ? 135 : 120
      } else if (desiredWeather && desiredWeather !== mods.weather && weatherHelpsBot(desiredWeather, botMon)) {
        score = 80
      } else if (move.setsHazard && !playerHasRocks && playerMon.currentHp > playerMon.maxHp * 0.3) {
        score = 85
      } else if (move.statusEffect && canApplyStatus(visible, move.statusEffect.condition)) score = 90
      else if (boost && botMon.currentHp > botMon.maxHp * 0.6 &&
        (Object.keys(boost) as StageKey[]).some(k => boost[k]! > 0 && (botMon.stages[k] ?? 0) < 1)) score = 85
      else if (move.foeStatChange && (Object.keys(move.foeStatChange) as StageKey[]).some(k => (playerMon.stages[k] ?? 0) >= 0)) score = 80
      else if (move.id === 'leechseed' && !playerMon.seeded && !playerMon.types.includes('Grass')) score = 75
      if (hasLethalAttack) score *= 0.2
      score *= moveAccuracy(botMon, playerMon, move) / 100
    } else {
      const preview = previewMoveOutcome(botMon, visible, move, mods)
      const expected = (preview.minDamage + preview.maxDamage) / 2
      const recoil = botMon.ability.id === 'rockhead' ? 0 : expected * (move.recoilPercent ?? 0) / 100
      if (expected > 0) {
        score = 180 * expected / Math.max(1, visible.currentHp)
        score += preview.breaksShield ? 55 : preview.shieldBreak * 8
        if (preview.triggeredReaction) score += 35
        if (preview.isLethal) {
          score += 110
          if (botSpe < playerSpe && botMon.currentHp <= botMon.maxHp * 0.45 && (move.priority ?? 0) > 0) {
            score += 75
          }
        }
        if (move.drainPercent && botMon.currentHp < botMon.maxHp * 0.65) score += 25
        if (move.flinchChance && botSpe > playerSpe) score += 25 * move.flinchChance
        if (move.isSelfKO && !preview.isLethal) score *= 0.15
        else if (recoil >= botMon.currentHp || move.isSelfKO) score *= 0.25
        else score *= 1 - 0.5 * recoil / Math.max(1, botMon.currentHp)
        score *= moveAccuracy(botMon, visible, move) / 100
      }
    }
    return { move, score }
  })
  const scored = candidates.filter(entry => entry.score > 0)
  if (!scored.length) return usable.find(m => m.category === 'Status') ?? usable[0]
  scored.sort((a, b) => b.score - a.score)

  if (difficulty === 'Pro') {
    let best = scored[0]
    let bestScore = -1
    for (const entry of scored) {
      const noisy = entry.score * (0.85 + Math.random() * 0.3)
      if (noisy > bestScore) {
        bestScore = noisy
        best = entry
      }
    }
    return best.move
  }

  // Master: en iyi hamleyi ±%8 gürültüyle seçer, %20 olasılıkla ikinci en iyiye sapar.
  // Tamamen deterministik olmadığı için oyuncu tek çözümle tekrar tekrar yenemez.
  if (scored.length > 1 && Math.random() < 0.2) {
    return scored[1].move
  }
  let best = scored[0]
  let bestScore = -1
  for (const entry of scored) {
    const noisy = entry.score * (0.92 + Math.random() * 0.16)
    if (noisy > bestScore) {
      bestScore = noisy
      best = entry
    }
  }
  return best.move
}

export function formatStatLabel(stat: StatKey): string {
  const map: Record<StatKey, string> = {
    atk: 'Saldırı',
    def: 'Savunma',
    spa: 'Özel Saldırı',
    spd: 'Özel Savunma',
    spe: 'Hız',
  }
  return map[stat]
}

export function switchPreview(mon: PokemonInstance, rocks: boolean, tactical: boolean, forced: boolean, charge: number) {
  const loss = rocks && mon.item.id !== 'boots' ? Math.min(mon.currentHp, Math.max(1, Math.floor(mon.maxHp / 8))) : 0
  const assist = tactical && !forced && charge > 0
  return { loss, assist, hp: mon.currentHp - loss, speedGain: assist && mon.stages.spe < STAGE_LIMIT }
}

export function guardTransfer(mon: PokemonInstance) {
  const shield = Math.min(mon.maxShield, mon.shield + 1)
  return { ...mon, shield, brokenTurns: shield === mon.maxShield ? 0 : mon.brokenTurns }
}

export function guardRecipient(team: PokemonInstance[], active: number) {
  const lead = team[active]
  if (lead.fainted || lead.brokenTurns > 0) return -1
  if (lead.shield < lead.maxShield) return active
  return team.findIndex((m, i) => i !== active && !m.fainted && m.shield < m.maxShield)
}

export interface ShieldBreakResult {
  shield: number
  broke: boolean
  /** Kalkanın üstünde kalan fazla kırma puanı; sıfıra kırpıldığı için negatif kalkan oluşmaz. */
  overflow: number
}

/**
 * Kalkan kırma puanını (vuruş + zırh bonusu) mevcut kalkana uygular.
 * Toplam puan kalandan büyükse kalkan sıfırda kalır ve kırılma bir kez tetiklenir.
 */
export function applyShieldDamage(shield: number, shieldDamage: number, bonus = 0): ShieldBreakResult {
  const total = Math.max(0, shieldDamage) + Math.max(0, bonus)
  if (shield <= 0 || total <= 0) return { shield: Math.max(0, shield), broke: false, overflow: 0 }
  const next = Math.max(0, shield - total)
  return { shield: next, broke: next === 0, overflow: Math.max(0, total - shield) }
}

// İlk katmanın fazla kırma puanı ikinci katmana geçmez.
export function resolveShieldHit(defender: PokemonInstance, damage: number, bonus = 0) {
  const result = applyShieldDamage(defender.shield, damage, bonus)
  if (defender.masterPhase === 1 && result.shield < defender.shield) {
    return { shield: 1, broke: false, opensSecondShield: true }
  }
  return { shield: result.shield, broke: result.broke, opensSecondShield: false }
}

export function calculateCatchChance(
  wildMon: Pick<PokemonInstance, 'encounterTier' | 'rarity' | 'currentHp' | 'maxHp' | 'status' | 'brokenTurns'>,
  ball: 'pokeball' | 'greatball' | 'ultraball' | 'masterball',
): number {
  if (ball === 'masterball') return 100
  const ballMult = ballPower[ball]
  const rarityBase = wildMon.encounterTier
    ? { Common: 0.6, Uncommon: 0.5, Rare: 0.37, Epic: 0.25, Legendary: 0.12 }[wildMon.encounterTier]
    : wildMon.rarity === 'Legendary' ? 0.14 : wildMon.rarity === 'Rare' ? 0.34 : 0.56
  const hpFactor = 1 - (wildMon.currentHp / Math.max(1, wildMon.maxHp)) * 0.65
  const statusBonus = wildMon.status !== 'none' ? 0.15 : 0
  const brokenBonus = wildMon.brokenTurns > 0 ? 0.25 : 0
  const raw = (rarityBase * (0.55 + hpFactor) * ballMult + statusBonus + brokenBonus) * 100
  return Math.max(5, Math.min(98, Math.round(raw)))
}
