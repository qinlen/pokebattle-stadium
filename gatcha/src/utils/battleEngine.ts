import { FULL_POKEDEX, statsAtLevel, struggle, weightKg } from '../data/fullPokedexDb'
import { getTypeEffectiveness } from '../data/typeChart'
import { applyStageMove, boostForMoveset, canApplyStatus, changeStages, getStageMultiplier, moveAccuracy, moveWeather, rankedPower, statusNames, supportHealing } from './moveRules'
export { getStageMultiplier } from './moveRules'
import {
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
  if (!prevType) return null

  if ((prevType === 'Water' && nextType === 'Electric') || (prevType === 'Electric' && nextType === 'Water')) {
    return {
      name: 'Conductive Shock',
      bonusMultiplier: 1.28,
      extraShieldBreak: 1,
      statusToApply: 'PAR',
      description: 'Water + Electric birleşti! +%28 hasar ve +1 Kalkan Kırma.',
    }
  }
  if ((prevType === 'Fire' && (nextType === 'Flying' || nextType === 'Dragon')) || ((prevType === 'Flying' || prevType === 'Dragon') && nextType === 'Fire')) {
    return {
      name: 'Skyfire Vortex',
      bonusMultiplier: 1.25,
      extraShieldBreak: 1,
      statusToApply: 'BRN',
      description: 'Rüzgar/Ejder alevleri harladı! +%25 hasar ve Yanma şansı.',
    }
  }
  if ((prevType === 'Ice' && (nextType === 'Rock' || nextType === 'Fighting')) || ((prevType === 'Rock' || prevType === 'Fighting') && nextType === 'Ice')) {
    return {
      name: 'Brittle Shatter',
      bonusMultiplier: 1.22,
      extraShieldBreak: 2,
      description: 'Donmuş zırh parçalandı! +%22 hasar ve +2 Kalkan Kırma.',
    }
  }
  if ((prevType === 'Ground' && (nextType === 'Rock' || nextType === 'Steel')) || ((prevType === 'Rock' || prevType === 'Steel') && nextType === 'Ground')) {
    return {
      name: 'Tectonic Crush',
      bonusMultiplier: 1.24,
      extraShieldBreak: 1,
      description: 'Sismik şok dalgası savunmayı ezdi! +%24 hasar.',
    }
  }
  if ((prevType === 'Psychic' || prevType === 'Fairy') && (nextType === 'Ghost' || nextType === 'Dark')) {
    return {
      name: 'Aether Eclipse',
      bonusMultiplier: 1.2,
      extraShieldBreak: 1,
      drainPercent: 18,
      description: 'Eter enerjisi patladı! +%20 hasar ve %18 HP emilimi.',
    }
  }
  if (prevType === 'Dragon' && nextType === 'Dragon') {
    return {
      name: 'Draconic Overcharge',
      bonusMultiplier: 1.25,
      extraShieldBreak: 1,
      description: 'Çift ejderha rezonansı patladı! +%25 hasar.',
    }
  }
  if ((prevType === 'Grass' && nextType === 'Fire') || (prevType === 'Fire' && nextType === 'Grass')) {
    return {
      name: 'Wildfire Bloom',
      bonusMultiplier: 1.25,
      extraShieldBreak: 1,
      statusToApply: 'BRN',
      description: 'Doğal tutuşma gerçekleşti! +%25 hasar.',
    }
  }
  return null
}

export function getEffectiveStat(
  mon: PokemonInstance,
  key: StatKey,
  stance?: StanceType,
  hasChronoGear = false,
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
    if (mon.status === 'PAR') base = Math.floor(base * 0.5)
    if (stance === 'overclock') base = Math.floor(base * 1.25)
    if (mon.brokenTurns > 0) base = Math.floor(base * 0.65)
    if (hasChronoGear) base = Math.floor(base * 1.15)
  }
  return Math.max(1, Math.floor(base * getStageMultiplier(mon.stages[key])))
}

export interface TacticalModifiers {
  tacticalMode: boolean
  attackerStance?: StanceType
  defenderStance?: StanceType
  weather: WeatherBiome
  lastFieldType: PokemonType | null
  overdriveActive?: boolean
  relicIds?: string[]
  defenderHasMatrix?: boolean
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

function basePower(move: MoveInstance, user: PokemonInstance, target: PokemonInstance) {
  switch (move.id) {
    case 'electroball': {
      const ratio = getEffectiveStat(user, 'spe') / getEffectiveStat(target, 'spe')
      return ratio >= 4 ? 150 : ratio >= 3 ? 120 : ratio >= 2 ? 80 : ratio >= 1 ? 60 : 40
    }
    case 'gyroball': return Math.min(150, 1 + Math.floor(25 * getEffectiveStat(target, 'spe') / getEffectiveStat(user, 'spe')))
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
    const damage = Math.round(fixed * (1 + 0.1 * (skillRank - 1)))
    return { min: damage, max: damage, effectiveness: damage ? 1 : 0, shieldDamage: 0, reaction: null }
  }
  const rawPower = basePower(move, attacker, defender)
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
  const weather = [atkAb, defAb].some(id => id.toLowerCase() === 'airlock') ? 'clear' : mods.weather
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
  if (move.category === 'Status') {
    return {
      minDamage: 0,
      maxDamage: 0,
      minPercent: 0,
      maxPercent: 0,
      effectiveness: 1,
      shieldDamage: 0,
      breaksShield: false,
      isLethal: false,
      triggeredReaction: null,
      immuneReason: null,
    }
  }

  const bounds = computeRawDamageBounds(attacker, defender, move, mods)
  const breaksShield =
    mods.tacticalMode && defender.shield > 0 && defender.shield - bounds.shieldDamage <= 0
  const survives = defender.currentHp === defender.maxHp &&
    ((defender.ability.id === 'sturdy' && attacker.ability.id !== 'moldbreaker') ||
      (defender.item.id === 'sash' && !defender.itemConsumed))
  const limit = defender.currentHp - (survives || move.id === 'falseswipe' || move.id === 'holdback' ? 1 : 0)
  const minDamage = Math.min(limit, bounds.min)
  const maxDamage = Math.min(limit, bounds.max)
  const isLethal = minDamage === defender.currentHp && defender.currentHp > 0 && moveAccuracy(attacker, defender, move) >= 100
  const hpPercent = (damage: number) => damage === 0 ? 0 : Math.max(1, Math.round(100 * damage / defender.maxHp))

  return {
    minDamage,
    maxDamage,
    minPercent: hpPercent(minDamage),
    maxPercent: hpPercent(maxDamage),
    effectiveness: bounds.effectiveness,
    shieldDamage: bounds.shieldDamage,
    breaksShield,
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
    const blocked = (move.id === 'thunderwave' && defender.types.includes('Ground')) ||
      (['spore', 'sleeppowder', 'stunspore', 'poisonpowder', 'leechseed'].includes(move.id) && defender.types.includes('Grass')) ||
      (move.id === 'leechseed' && defender.seeded) ||
      (move.statusEffect && !move.foeStatChange && !canApplyStatus(defender, move.statusEffect.condition))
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

export function turnOrder(
  player: PokemonInstance,
  foe: PokemonInstance,
  playerMove: MoveInstance | null,
  foeMove: MoveInstance | null,
  playerStance: StanceType,
  tacticalMode: boolean,
  hasChronoGear: boolean,
  randomTiebreak = false,
): 'player' | 'foe' {
  const playerPri = playerMove?.priority || 0
  const foePri = foeMove?.priority || 0
  if (playerPri !== foePri) return playerPri > foePri ? 'player' : 'foe'
  const pSpe = getEffectiveStat(player, 'spe', tacticalMode ? playerStance : undefined, hasChronoGear)
  const fSpe = getEffectiveStat(foe, 'spe', undefined, false)
  if (pSpe !== fSpe) return pSpe > fSpe ? 'player' : 'foe'
  return randomTiebreak && Math.random() < 0.5 ? 'foe' : 'player'
}

export function playerActsFirst(
  player: PokemonInstance,
  foe: PokemonInstance,
  playerStance: StanceType,
  hoveredMove: MoveInstance | null,
  tacticalMode: boolean,
  hasChronoGear: boolean,
): boolean {
  return turnOrder(player, foe, hoveredMove, null, playerStance, tacticalMode, hasChronoGear) === 'player'
}

export function computeTimelineSlots(
  player: PokemonInstance,
  foe: PokemonInstance,
  playerStance: StanceType,
  hoveredMove: MoveInstance | null,
  tacticalMode: boolean,
  hasChronoGear: boolean,
): TimelineSlot[] {
  const playerGoesFirst = playerActsFirst(player, foe, playerStance, hoveredMove, tacticalMode, hasChronoGear)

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

export function resolveAwakeningForm(mon: PokemonInstance): {
  transformed: boolean
  megaName?: string
  megaTemplate?: PokemonTemplate
} {
  const candidateIds = [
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

export function awakenMonster(mon: PokemonInstance): PokemonInstance | null {
  if (mon.awakened || mon.fainted) return null
  const res = resolveAwakeningForm(mon)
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
    shield: mon.maxShield,
    brokenTurns: 0,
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

export function pickBotMove(
  botMon: PokemonInstance,
  playerMon: PokemonInstance,
  difficulty: 'Easy' | 'Pro' | 'Master',
  playerHasRocks: boolean,
): MoveInstance {
  const usable = botMon.moves.filter(m => m.pp > 0 && !(botMon.hasActed && (m.id === 'fakeout' || m.id === 'firstimpression')))
  if (usable.length === 0) return struggle

  if (difficulty === 'Easy') {
    const nonSuicide = usable.filter((m) => !m.isSelfKO || botMon.currentHp < botMon.maxHp * 0.35)
    const pool = nonSuicide.length > 0 ? nonSuicide : usable
    return pool[Math.floor(Math.random() * pool.length)]
  }

  const scored = usable.map((move) => {
    let score = 0
    if (move.category === 'Status') {
      const boost = boostForMoveset(move, botMon.moves)
      if (move.setsHazard && !playerHasRocks) score = 85
      else if (move.healPercent && botMon.currentHp < botMon.maxHp * 0.55) score = 120
      else if (move.statusEffect && canApplyStatus(playerMon, move.statusEffect.condition)) score = 90
      else if (boost && botMon.currentHp > botMon.maxHp * 0.6 &&
        (Object.keys(boost) as StageKey[]).some(k => boost[k]! > 0 && (botMon.stages[k] ?? 0) < 1)) score = 85
      else if (move.foeStatChange && (Object.keys(move.foeStatChange) as StageKey[]).some(k => (playerMon.stages[k] ?? 0) >= 0)) score = 80
      else if (move.id === 'leechseed' && !playerMon.seeded && !playerMon.types.includes('Grass')) score = 75
      score *= moveAccuracy(botMon, playerMon, move) / 100
    } else {
      const eff = getTypeEffectiveness(move.type, playerMon.types)
      const stab = botMon.types.includes(move.type) ? 1.5 : 1
      score = rankedPower(move, botMon.skillRanks?.[move.id]) * eff * stab * (moveAccuracy(botMon, playerMon, move) / 100)
      if (move.isSelfKO && botMon.currentHp > botMon.maxHp * 0.3) score *= 0.25
    }
    return { move, score }
  })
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
    atk: 'Attack',
    def: 'Defense',
    spa: 'Sp. Atk',
    spd: 'Sp. Def',
    spe: 'Speed',
  }
  return map[stat]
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

export function calculateCatchChance(
  wildMon: PokemonInstance,
  ball: 'pokeball' | 'greatball' | 'ultraball' | 'masterball',
): number {
  if (ball === 'masterball') return 100
  const ballMult = ball === 'ultraball' ? 2.3 : ball === 'greatball' ? 1.6 : 1.0
  const rarityBase = wildMon.encounterTier
    ? { Common: 0.6, Uncommon: 0.5, Rare: 0.37, Epic: 0.25, Legendary: 0.12 }[wildMon.encounterTier]
    : wildMon.rarity === 'Legendary' ? 0.14 : wildMon.rarity === 'Rare' ? 0.34 : 0.56
  const hpFactor = 1 - (wildMon.currentHp / Math.max(1, wildMon.maxHp)) * 0.65
  const statusBonus = wildMon.status !== 'none' ? 0.15 : 0
  const brokenBonus = wildMon.brokenTurns > 0 ? 0.25 : 0
  const raw = (rarityBase * (0.55 + hpFactor) * ballMult + statusBonus + brokenBonus) * 100
  return Math.max(5, Math.min(98, Math.round(raw)))
}
