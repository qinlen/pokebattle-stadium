import type { MoveDefinition, MoveInstance, MovePreview, PokemonInstance, StageKey, StatusCondition, WeatherBiome } from '../types/battle'

export function moveUnavailable(move: MoveInstance | undefined, hasActed = false) {
  if (!move || move.pp <= 0) return 'Kullanım bitti'
  if (hasActed && (move.id === 'fakeout' || move.id === 'firstimpression')) return 'Yalnız ilk hamlede'
  return ''
}

type Changes = Partial<Record<StageKey, number>>
export const statNames: Record<StageKey, string> = {
  atk: 'fiziksel saldırı', def: 'fiziksel savunma', spa: 'özel saldırı', spd: 'özel savunma', spe: 'hız',
  accuracy: 'isabet', evasion: 'kaçınma',
}

const stageFactors = [1, 1.3, 1.6, 1.85, 2]
export function damageRange({ minDamage, maxDamage }: MovePreview) {
  return (minDamage === maxDamage ? minDamage : `${minDamage}–${maxDamage}`) + ' HP'
}

export const STAGE_LIMIT = stageFactors.length - 1
export const moveWeather: Partial<Record<string, WeatherBiome>> = { raindance: 'rain', sunnyday: 'sun', sandstorm: 'sand' }
const specialEffects: Record<string, string> = {
  leechseed: 'Rakip sahada kaldığı sürece her tur sonunda azami canının 1/8’ini kullanıcı tarafına aktarır. Çimen türleri bağışıktır.',
  raindance: 'Yağmur başlatır. Su saldırıları güçlenir, Ateş saldırıları zayıflar.',
  sunnyday: 'Güneş açar. Ateş saldırıları güçlenir, Su saldırıları zayıflar.',
  sandstorm: 'Kum fırtınası başlatır. Kaya ve Yer saldırıları güçlenir.',
  haze: 'İki tarafın özellik kademelerini sıfırlar.',
  whirlwind: 'Rakibin özellik kademelerini sıfırlar.',
  roar: 'Rakibin özellik kademelerini sıfırlar.',
  psychup: 'Rakibin özellik kademelerini kopyalar.',
  topsyturvy: 'Rakibin özellik kademelerini tersine çevirir.',
  heartswap: 'İki tarafın özellik kademelerini takas eder.',
  guardswap: 'İki tarafın savunma kademelerini takas eder.',
  powerswap: 'İki tarafın saldırı kademelerini takas eder.',
  speedswap: 'İki tarafın hız kademelerini takas eder.',
  guardsplit: 'İki tarafın savunma kademelerini ortalamalarına eşitler.',
  powersplit: 'İki tarafın saldırı kademelerini ortalamalarına eşitler.',
  painsplit: 'İki tarafın kalan canını ortalamalarına eşitler. Azami canı aşamaz.',
}

export function targetsOpponent(move: MoveDefinition) {
  return Boolean(move.category !== 'Status' || move.foeStatChange || move.statusEffect || move.setsHazard ||
    (specialEffects[move.id] && !moveWeather[move.id]))
}

export function moveAccuracy(user: PokemonInstance, foe: PokemonInstance, move: MoveDefinition) {
  if (move.alwaysHits || !targetsOpponent(move)) return 100
  const stage = (user.stages.accuracy ?? 0) - (foe.stages.evasion ?? 0)
  return Math.min(100, move.accuracy * getStageMultiplier(stage))
}

export function applyStageMove(id: string, self: PokemonInstance, foe: PokemonInstance) {
  if (!specialEffects[id] || moveWeather[id] || id === 'leechseed' || id === 'painsplit') return false
  const own = { ...self.stages }
  const other = { ...foe.stages }
  for (const key of Object.keys(statNames) as StageKey[]) {
    const a = own[key] ?? 0, b = other[key] ?? 0
    if (id === 'haze') own[key] = other[key] = 0
    else if (id === 'roar' || id === 'whirlwind') other[key] = 0
    else if (id === 'psychup') own[key] = b
    else if (id === 'topsyturvy') other[key] = -b
    else if (id === 'heartswap' || (id.startsWith('guard') && (key === 'def' || key === 'spd')) ||
      (id.startsWith('power') && (key === 'atk' || key === 'spa')) || (id === 'speedswap' && key === 'spe')) {
      if (id.endsWith('split')) own[key] = other[key] = Math.trunc((a + b) / 2)
      else { own[key] = b; other[key] = a }
    }
  }
  self.stages = own
  foe.stages = other
  return true
}
export function getStageMultiplier(stage: number): number {
  const factor = stageFactors[Math.min(STAGE_LIMIT, Math.abs(stage))]
  return stage < 0 ? 1 / factor : factor
}

export function changeStages(mon: PokemonInstance, changes: Changes) {
  const stages = { ...mon.stages }
  const labels: string[] = []
  for (const key of Object.keys(changes) as StageKey[]) {
    const old = stages[key] ?? 0
    stages[key] = Math.max(-STAGE_LIMIT, Math.min(STAGE_LIMIT, old + changes[key]!))
    const delta = stages[key] - old
    if (delta) labels.push(`${statNames[key]} ${delta > 0 ? '+' : ''}${delta}`)
  }
  return { stages, labels }
}

// Bire bir savaşta takım, alan ve eşya etkileri mevcut kademelere uyarlanır.
const effects: Record<string, Partial<MoveDefinition>> = {}
function assign(ids: string, effect: Partial<MoveDefinition>) {
  for (const id of ids.split(' ')) effects[id] = effect
}
function boost(ids: string, selfStatChange: Changes, statChance = 1) {
  assign(ids, { selfStatChange, statChance })
}
function weaken(ids: string, foeStatChange: Changes, statChance = 1) {
  assign(ids, { foeStatChange, statChance })
}

boost('curse', { atk: 1, def: 1, spe: -1 })
boost('bellydrum', { atk: 3, def: -1, spd: -1 })
boost('shellsmash', { atk: 2, spa: 2, spe: 1, def: -1, spd: -1 })
boost('batonpass afteryou celebrate happyhour', { spe: 1, atk: 1 })
boost('charge electricterrain magnetrise', { spa: 1, spe: 1 })
boost('bestow assist copycat sketch sleeptalk dragoncheer', { atk: 1, spa: 1 })
boost('coaching', { atk: 1, def: 1 })
boost('acupressure transform doodle', { spa: 1, spd: 1 })
boost('protect detect auroraveil camouflage safeguard', { def: 1, spd: 1 })
boost('allyswitch teleport', { def: 1, spe: 1 })
boost('aromaticmist lightscreen', { spd: 2 })
boost('reflect', { def: 2 })
boost('endure ragepowder banefulbunker burningbulwark', { def: 1 })
boost('craftyshield', { spd: 1 })
boost('splash', { spe: 1 })
assign('aquaring grassyterrain recycle', { healPercent: 25, selfStatChange: { spd: 1 } })
assign('aromatherapy', { curesStatus: true, healPercent: 20 })
assign('defog', { clearsHazards: true, foeStatChange: { spd: -1 } })
weaken('attract confuseray disable destinybond', { atk: -1, spa: -1 })
weaken('charm', { atk: -2 })
weaken('captivate eerieimpulse', { spa: -2 })
weaken('growl babydolleyes', { atk: -1 })
weaken('confide', { spa: -1 })
weaken('faketears', { spd: -2 })
weaken('stringshot cottonspore stickyweb block meanlook', { spe: -2 })
weaken('odorsleuth', { def: -1, spd: -1 })
weaken('encore', { spe: -1, atk: -1 })
assign('supersonic', { accuracy: 85, foeStatChange: { spe: -1, spa: -1 } })

boost('tailwind', { spe: 2 })
boost('focusenergy laserfocus helpinghand instruct gearup', { atk: 1, spa: 1 })
boost('lockon mindreader', { accuracy: 2 })
boost('quickguard wideguard mist followme stockpile magneticflux spikyshield kingsshield obstruct silktrap substitute shedtail magiccoat', { def: 1, spd: 1 })
boost('snowscape hail chillyreception flowershield', { def: 2 })
boost('mistyterrain conversion2 watersport', { spd: 2 })
boost('mimic mirrormove metronome naturepower roleplay conversion reflecttype', { atk: 1, spa: 1 })
boost('rototiller powertrick', { atk: 2 })
boost('psychicterrain', { spa: 2 })
assign('decorate', { selfStatChange: { atk: 2, spa: 2 }, foeStatChange: undefined })
assign('takeheart', { curesStatus: true, selfStatChange: { spa: 1, spd: 1 } })
assign('rest healbell junglehealing lunarblessing purify healingwish lunardance revivalblessing', { curesStatus: true, healPercent: 35 })
assign('swallow healpulse floralhealing', { healPercent: 50 })
assign('ingrain stuffcheeks teatime', { healPercent: 25, selfStatChange: { def: 1 } })
assign('strengthsap', { healPercent: 35, foeStatChange: { atk: -1 } })
assign('yawn', { statusEffect: { condition: 'SLP', chance: 1 } })
assign('spikes toxicspikes', { setsHazard: 'Stealth Rock' })
assign('courtchange', { clearsHazards: true, setsHazard: 'Stealth Rock' })
weaken('gravity foresight', { evasion: -2 })
weaken('quash trickroom fairylock', { spe: -2 })
weaken('sweetkiss teeterdance worryseed torment taunt imprison spite grudge perishsong partingshot', { atk: -1, spa: -1 })
weaken('swagger', { atk: -2 })
weaken('flatter', { spa: -2 })
weaken('octolock soak forestscurse trickortreat magicpowder gastroacid', { def: -1, spd: -1 })
weaken('simplebeam electrify entrainment', { spa: -1, spd: -1 })
weaken('magicroom wonderroom trick switcheroo skillswap', { def: -1, spe: -1 })
weaken('venomdrench', { atk: -1, spa: -1, spe: -1 })
assign('psychoshift', { curesStatus: true, foeStatChange: { spa: -1 } })

boost('rapidspin', { spe: 1 })
boost('poweruppunch', { atk: 1 })
boost('diamondstorm', { def: 1 }, 0.5)
boost('meteormash', { atk: 1 }, 0.2)
boost('chargebeam', { spa: 1 }, 0.7)
weaken('psychic earthpower energyball flashcannon bugbuzz', { spd: -1 }, 0.1)
weaken('shadowball', { spd: -1 }, 0.2)
weaken('moonblast', { spa: -1 }, 0.3)
weaken('crunch liquidation', { def: -1 }, 0.2)
weaken('bulldoze icywind mudshot lowsweep pounce electroweb', { spe: -1 })
weaken('snarl strugglebug skittersmack spiritbreak', { spa: -1 })
weaken('breakingswipe chillingwater lunge', { atk: -1 })
weaken('gravapple firelash', { def: -1 })
weaken('acidspray', { spd: -2 })
weaken('appleacid', { spd: -1 })
assign('triattack', { statusEffect: { condition: 'PAR', chance: 0.2 } })
assign('gigadrain leechlife drainpunch bitterblade dreameater', { drainPercent: 50 })
assign('drainingkiss', { drainPercent: 75 })
assign('dualwingbeat', { power: 80 })
assign('doublehit', { power: 70 })
assign('bonemerang', { power: 100 })

export function balanceMove(source: MoveDefinition): MoveDefinition {
  const move = { ...source, ...effects[source.id.toLowerCase()] }
  if (move.healPercent === 50) move.healPercent = 35
  // Yüksek güç, düşük isabet veya kullanıcının özellik kaybıyla dengelenir.
  if (move.isSelfKO) move.power = move.id === 'explosion' ? 180 : 160
  else if (move.power > 105) {
    const cost = Object.values(move.selfStatChange ?? {}).some(v => v < 0)
    const ceiling = cost ? 135 : (move.priority ?? 0) < 0 ? 120 : 105 + (100 - move.accuracy)
    move.power = Math.min(move.power, ceiling)
  }
  move.description = describeMove(move)
  return move
}

export function rankedPower(move: MoveDefinition, rank = 1) {
  return Math.round(move.power * (1 + (rank - 1) * 0.1))
}

const variablePower: Record<string, string> = {}
for (const [ids, description] of [
  ['electroball', 'Kullanıcı rakibinden ne kadar hızlıysa o kadar güçlüdür.'],
  ['gyroball', 'Rakip kullanıcıdan ne kadar hızlıysa o kadar güçlüdür.'],
  ['flail reversal', 'Kullanıcının kalan can oranı azaldıkça güçlenir.'],
  ['heatcrash heavyslam', 'Kullanıcı rakibinden ne kadar ağırsa o kadar güçlüdür.'],
  ['lowkick grassknot', 'Rakip ağırlaştıkça güçlenir.'],
  ['wringout crushgrip', 'Rakibin kalan can oranıyla güçlenir.'],
  ['waterspout eruption dragonenergy', 'Kullanıcının kalan can oranıyla güçlenir.'],
  ['powertrip storedpower', 'Kullanıcının her pozitif kademesi 20 taban güç ekler.'],
  ['nightshade seismictoss', 'Temel hasar kullanıcının seviyesidir.'],
  ['superfang ruination naturesmadness', 'Temel hasar rakibin kalan canının yarısıdır.'],
  ['finalgambit', 'Temel hasar kullanıcının kalan canıdır.'],
  ['endeavor', 'Rakibin canı daha yüksekse aradaki fark kadar hasar verir.'],
  ['fissure guillotine horndrill sheercold', 'İsabet ederse rakibi tek vuruşta bayıltır. Daha yüksek seviyeli rakiplerde etkisizdir.'],
]) {
  for (const id of ids.split(' ')) variablePower[id] = description
}

export function powerLabel(move: MoveDefinition, rank = 1) {
  return variablePower[move.id] ? 'Değişken' : rankedPower(move, rank) || '—'
}

export function rankedMove(move: MoveDefinition, rank = 1, ppSpent = 0): MoveInstance {
  const maxPp = move.maxPp + (rank - 1) * 2
  return { ...move, maxPp, pp: Math.max(0, maxPp - ppSpent), description: describeMove(move, rank) }
}

export function supportHealing(move: MoveDefinition, rank = 1) {
  return (move.healPercent ?? 0) + (rank - 1) * 5
}

export function rankBonusText(move: MoveDefinition, rank: number) {
  const steps = rank - 1
  if (!steps) return 'Temel seviye'
  if (['endeavor', 'fissure', 'guillotine', 'horndrill', 'sheercold'].includes(move.id))
    return `+${steps * 2} PP · Hasar koşulları değişmez`
  if (['nightshade', 'seismictoss', 'superfang', 'ruination', 'naturesmadness', 'finalgambit'].includes(move.id))
    return `+%${steps * 10} temel hasar · +${steps * 2} PP`
  const effect = move.category === 'Status' ? `Başarılı hamlede +%${steps * 5} can` : `+%${steps * 10} güç`
  const shield = rank === 3 && move.category !== 'Status' ? ' · Kalkan kırarsa 1 ek puan kırar' : ''
  return `${effect} · +${steps * 2} PP${shield}`
}

export const statusNames = { BRN: 'Yanık', PAR: 'Felç', PSN: 'Zehir', SLP: 'Uyku', FRZ: 'Donma' }
export function canApplyStatus(mon: PokemonInstance, condition: Exclude<StatusCondition, 'none'>) {
  if (mon.fainted || mon.status !== 'none') return false
  if (condition === 'BRN') return !mon.types.includes('Fire')
  if (condition === 'PAR') return !mon.types.includes('Electric')
  if (condition === 'SLP') return !['insomnia', 'vitalspirit'].includes(mon.ability.id)
  if (condition === 'FRZ') return !mon.types.includes('Ice')
  return !mon.types.includes('Steel') && !mon.types.includes('Poison')
}

export const STAGE_LIMIT_REASON = 'Kademe sınırı'

export function statusBlocked(user: PokemonInstance, foe: PokemonInstance, move: MoveDefinition, rocks = false) {
  if (move.category !== 'Status') return null
  if (move.id === 'thunderwave' && foe.types.includes('Ground')) return 'Yer bağışık'
  if (['spore', 'sleeppowder', 'stunspore', 'poisonpowder', 'leechseed'].includes(move.id) && foe.types.includes('Grass')) return 'Çimen bağışık'
  if (move.id === 'leechseed' && foe.seeded) return 'Zaten tohumlu'
  if (move.setsHazard && rocks && !move.foeStatChange && !move.selfStatChange) return 'Tuzak kurulu'
  if (move.clearsHazards || moveWeather[move.id] || move.setsHazard) return null
  if (move.statusEffect && canApplyStatus(foe, move.statusEffect.condition)) return null
  if (move.curesStatus && user.status !== 'none') return null
  if (move.healPercent && user.currentHp < user.maxHp) return null
  const boost = boostForMoveset(move, user.moves)
  if (boost || move.foeStatChange) {
    if (boost && changeStages(user, boost).labels.length) return null
    if (move.foeStatChange && changeStages(foe, move.foeStatChange).labels.length) return null
    return STAGE_LIMIT_REASON
  }
  if (move.statusEffect) return foe.status !== 'none' ? 'Durum etkisi var' : 'Bağışık'
  if (move.healPercent) return 'Can dolu'
  return null
}

export const SLEEP_WAKE_CHANCE = 1 / 3
export const FREEZE_THAW_CHANCE = 0.2

// Uyku/donma durumundaki Pokémon hamle denerken: hamle yapamaz mı, durumdan çıkar mı?
// Sleep Talk ve Snore uyurken kullanılabilir. `roll` [0,1) aralığında bir rastgele sayıdır.
export function resolveActionStatus(status: StatusCondition, moveId: string, roll: number) {
  const stuck = status === 'FRZ' || (status === 'SLP' && !['sleeptalk', 'snore'].includes(moveId))
  const recovers = stuck && roll < (status === 'SLP' ? SLEEP_WAKE_CHANCE : FREEZE_THAW_CHANCE)
  return { incapacitated: stuck && !recovers, recovers }
}

function describeChanges(changes: Changes, target: string, chance: number) {
  const parts: string[] = []
  for (const delta of new Set(Object.values(changes))) {
    const names = (Object.keys(changes) as StageKey[]).filter(k => changes[k] === delta).map(k => statNames[k])
    const list = names.length > 1 ? names.slice(0, -1).join(', ') + ' ve ' + names[names.length - 1] : names[0]
    parts.push(`${list} ${names.length > 1 ? 'değerlerini' : 'değerini'} ${Math.abs(delta)} kademe ${delta > 0 ? 'artırır' : 'azaltır'}`)
  }
  return `${chance < 1 ? `%${Math.round(chance * 100)} ihtimalle ${target.toLowerCase()}` : target} ${parts.join(', ')}.`
}

export function boostForMoveset(move: MoveDefinition, moves?: MoveDefinition[]) {
  const changes = move.selfStatChange
  if (!moves || move.category !== 'Status' || !changes || (changes.atk && changes.spa)) return changes
  const physical = moves.some(m => m.category === 'Physical')
  const special = moves.some(m => m.category === 'Special')
  if (physical === special) return changes
  const { atk, spa, ...rest } = changes
  if (special && atk && atk > 0) return { ...rest, spa: atk }
  if (physical && spa && spa > 0) return { ...rest, atk: spa }
  return changes
}

export function describeMove(move: MoveDefinition, rank = 1, moves?: MoveDefinition[]) {
  const parts: string[] = []
  if (move.category !== 'Status') {
    parts.push(move.category === 'Physical' ? 'Fiziksel hasar verir.' : 'Özel hasar verir.')
  }
  if (move.id === 'facade') parts.push('Kullanıcı yanmış, zehirlenmiş veya felçliyse güç ikiye katlanır.')
  if (move.id === 'fakeout' || move.id === 'firstimpression') parts.push('Yalnızca sahaya girdikten sonraki ilk hamlede çalışır.')
  if (move.id === 'falseswipe' || move.id === 'holdback') parts.push('Rakibe en az 1 can bırakır.')
  if (variablePower[move.id]) parts.push(variablePower[move.id])
  if (move.id === 'struggle') parts.push('PP kalmadığında kullanılır. Kullanıcı azami canının dörtte birini kaybeder.')
  if (move.recoilPercent) parts.push(`Kullanıcı verdiği hasarın %${move.recoilPercent} kadarını da kendisi alır.`)
  const boost = boostForMoveset(move, moves)
  if (boost) parts.push(describeChanges(boost, 'Kullanıcının', move.statChance ?? 1))
  if (move.foeStatChange) parts.push(describeChanges(move.foeStatChange, 'Rakibin', move.statChance ?? 1))
  if (move.statusEffect) {
    const { condition, chance } = move.statusEffect
    const effect = {
      BRN: 'yakar. Fiziksel saldırısı yarıya iner ve tur sonunda azami canının 1/16’sını kaybeder. Ateş türleri bağışıktır.',
      PSN: 'zehirler. Tur sonunda azami canının 1/8’ini kaybeder. Zehir ve Çelik türleri bağışıktır.',
      PAR: 'felç eder. Hızı yarıya iner. Elektrik türleri bağışıktır.',
      SLP: 'uyutur. Her tur 1/3 ihtimalle uyanır; uyurken hamle yapamaz.',
      FRZ: 'dondurur. Her tur %20 ihtimalle çözülür; donukken hamle yapamaz. Buz türleri bağışıktır.',
    }[condition]
    parts.push(`Rakibi ${chance < 1 ? `%${Math.round(chance * 100)} ihtimalle ` : ''}${effect}`)
  }
  if (specialEffects[move.id]) parts.push(specialEffects[move.id])
  if (move.flinchChance) parts.push(`Önce vurursa %${Math.round(move.flinchChance * 100)} ihtimalle rakibin o tur hamle yapmasını engeller.`)
  if (move.curesStatus) parts.push('Kullanıcının durum sorununu giderir.')
  if (move.category === 'Status' && supportHealing(move, rank)) {
    parts.push(`Başarılıysa kullanıcının azami canının %${supportHealing(move, rank)} kadarını yeniler.`)
  }
  if (move.drainPercent) parts.push(`Verdiği hasarın %${move.drainPercent} kadarını can olarak geri kazanır.`)
  if (move.setsHazard) parts.push('Rakibin sahasına kaya tuzağı kurar. Sonradan giren rakipler azami canlarının 1/8’ini kaybeder.')
  if (move.clearsHazards) parts.push('Kendi tarafındaki kaya tuzağını temizler.')
  if (move.critBonus) parts.push('Temel kritik vuruş şansı %25.')
  if (move.priority) parts.push(move.priority > 0 ? `Önceliği +${move.priority}. Normal hamlelerden önce yapılır.` : `Önceliği ${move.priority}. Normal hamlelerden sonra yapılır.`)
  if (move.isSelfKO) parts.push('İsabet ederse kullanıcı da bayılır.')
  return parts.join(' ')
}
