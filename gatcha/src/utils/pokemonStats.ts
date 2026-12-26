import type { BaseStats } from '../types/battle'

export const statRows = [
  { key: 'hp', label: 'Can (HP)', color: 'bg-emerald-500' },
  { key: 'atk', label: 'Saldırı', color: 'bg-orange-500' },
  { key: 'def', label: 'Savunma', color: 'bg-amber-500' },
  { key: 'spa', label: 'Özel saldırı', color: 'bg-sky-500' },
  { key: 'spd', label: 'Özel savunma', color: 'bg-indigo-500' },
  { key: 'spe', label: 'Hız', color: 'bg-rose-500' },
] as const

// Önceki kayıtlar ve sabit takımlar her statta 31 IV ile hesaplanıyordu.
export const PERFECT_IVS: BaseStats = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }

// 29–31, türün güçlü olduğu statlarda bile daha seyrek gelsin.
const ivWeights = Array.from({ length: 32 }, (_, iv) =>
  iv === 31 ? 0.45 : iv === 30 ? 0.65 : iv === 29 ? 0.8 : 1)

function ivDistribution(base?: BaseStats) {
  const values = base ? statRows.map(({ key }) => base[key]) : []
  const mean = values.reduce((sum, value) => sum + value, 0) / statRows.length
  // Küçük baz farklarını büyütmeden türün profilini koru. Her IV mümkün kalır.
  const spread = Math.max(1, mean * 0.6, ...values.map(value => Math.abs(value - mean)))
  return (key: keyof BaseStats) => {
    const bias = 0.7 * ((base?.[key] ?? mean) - mean) / spread
    let total = 0
    const weights = ivWeights.map((weight, iv) => weight * (1 + bias * (iv / 15.5 - 1)))
    const limits = weights.map(weight => total += weight)
    return { weights, limits, total }
  }
}

// Her aralık için toplam olasılık. 186 puan üzerinden yuvarlanan IV yüzdeleriyle eşleşir.
const bonusBands = [
  { min: 70, chance: 0.075 },
  { min: 80, chance: 0.045 },
  { min: 90, chance: 0.018 },
  { min: 95, chance: 0.009 },
  { min: 99, chance: 0.002 },
  { min: 100, chance: 0.001 },
]

// Nadir sunak Pokémon'larında yüksek IV bonusu iki kat daha sık gelir.
const shrineBonusBands = bonusBands.map(({ min, chance }) => ({ min, chance: chance * 2 }))

export const ivThreshold = (percent: number) => Math.max(0, Math.ceil((percent - 0.5) * 186 / 100))

// Aynı tablo hem çekilişte hem olasılık ekranında kullanılır.
function buildBonusTail(bands: typeof bonusBands) {
  const tail = Array<number>(187).fill(0)
  bands.forEach(({ min, chance }, i) => {
    const start = ivThreshold(min)
    const end = ivThreshold(bands[i + 1]?.min ?? 101)
    for (let score = start; score < end; score++) tail[score] = chance / (end - start)
  })
  for (let i = 185; i >= 0; i--) tail[i] += tail[i + 1]
  return tail
}
const bonusTail = buildBonusTail(bonusBands)
const shrineBonusTail = buildBonusTail(shrineBonusBands)

function applyIvBonus(ivs: BaseStats, tail = bonusTail) {
  const roll = 1 - Math.random()
  if (roll > tail[0]) return ivs
  let target = 186
  while (target > 0 && tail[target] < roll) target--
  return fitIvTotal(ivs, Math.max(target, ivQuality(ivs).total))
}

// Dağılımı türün özelliklerine göre koru. Kesirleri bir sonraki özelliğe taşı.
function fitIvTotal(ivs: BaseStats, target: number) {
  const current = ivQuality(ivs).total
  if (current === target) return ivs
  const increasing = target > current
  const missing = increasing ? 186 - current : current
  let sum = Math.floor(Math.random() * missing)
  for (const { key } of statRows) {
    const before = Math.floor(sum / missing)
    sum += increasing ? (31 - ivs[key]) * (186 - target) : ivs[key] * target
    const amount = Math.floor(sum / missing) - before
    ivs[key] = increasing ? 31 - amount : amount
  }
  return ivs
}

// Altı bağımsız IV'nin toplam dağılımı. Nadir uçta yuvarlama kaybı olmaması için yukarıdan topla.
export function ivTail(base?: BaseStats, shrine = false) {
  const distribution = ivDistribution(base)
  let sums = [1]
  for (const { key } of statRows) {
    const { weights, total } = distribution(key)
    const next = Array<number>(sums.length + 31).fill(0)
    sums.forEach((p, i) => weights.forEach((w, j) => { next[i + j] += p * w / total }))
    sums = next
  }
  for (let i = sums.length - 2; i >= 0; i--) sums[i] += sums[i + 1]
  sums[0] = 1
  const tail = shrine ? shrineBonusTail : bonusTail
  return sums.map((p, i) => p + (1 - p) * tail[i])
}

function rollBaseIvs(base?: BaseStats): BaseStats {
  const distribution = ivDistribution(base)
  const roll = (key: keyof BaseStats) => {
    const { limits, total } = distribution(key)
    const pick = Math.random() * total
    return limits.findIndex(limit => pick < limit)
  }
  return { hp: roll('hp'), atk: roll('atk'), def: roll('def'), spa: roll('spa'), spd: roll('spd'), spe: roll('spe') }
}

export function rollWildIvs(base?: BaseStats, shiny = false, shrine = false): BaseStats {
  const ivs = rollBaseIvs(base)
  return shiny ? rewardShinyIvs(ivs, base) : applyIvBonus(ivs, shrine ? shrineBonusTail : bonusTail)
}

// Her nadirlik kendi payını aynı IV tablosuna böler. Çekilişler orta IV'de yoğunlaşır, iki uç da seyrektir.
export const summonIvBands = [
  { min: 0, max: 19, percent: 1 },
  { min: 20, max: 39, percent: 5 },
  { min: 40, max: 59, percent: 36 },
  { min: 60, max: 79, percent: 42 },
  { min: 80, max: 89, percent: 11 },
  { min: 90, max: 94, percent: 3 },
  { min: 95, max: 98, percent: 1.6 },
  { min: 99, max: 99, percent: 0.3 },
  { min: 100, max: 100, percent: 0.1 },
]

// Kristal çağırma: düşük IV aralıkları kalkar, yüksek IV belirgin şekilde daha sık gelir.
export const crystalIvBands = [
  { min: 0, max: 19, percent: 0 },
  { min: 20, max: 39, percent: 2 },
  { min: 40, max: 59, percent: 20 },
  { min: 60, max: 79, percent: 42 },
  { min: 80, max: 89, percent: 22 },
  { min: 90, max: 94, percent: 8 },
  { min: 95, max: 98, percent: 4.5 },
  { min: 99, max: 99, percent: 1 },
  { min: 100, max: 100, percent: 0.5 },
]

// Özel Küre çağırma: IV en az %40 olur, yüksek ve üst düzey IV oranları Kristalden de iyidir.
export const orbIvBands = [
  { min: 0, max: 19, percent: 0 },
  { min: 20, max: 39, percent: 0 },
  { min: 40, max: 59, percent: 12 },
  { min: 60, max: 79, percent: 40 },
  { min: 80, max: 89, percent: 28 },
  { min: 90, max: 94, percent: 11 },
  { min: 95, max: 98, percent: 6.5 },
  { min: 99, max: 99, percent: 1.5 },
  { min: 100, max: 100, percent: 1 },
]

const tickets = 100_000
function buildIvWeights(bands: typeof summonIvBands) {
  return bands.flatMap(({ min, max, percent }) => {
    const count = max - min + 1
    if (percent <= 0) return Array.from({ length: count }, () => 0)
    const mean = Math.round(tickets * percent / 100 / count)
    return Array.from({ length: count }, (_, i) => mean + count - 1 - 2 * i)
  })
}
const summonWeights = buildIvWeights(summonIvBands)
const crystalWeights = buildIvWeights(crystalIvBands)
const orbWeights = buildIvWeights(orbIvBands)

export function summonIvBandsFor(payment: 'gold' | 'crystal' | 'orb') {
  if (payment === 'orb') return orbIvBands
  return payment === 'crystal' ? crystalIvBands : summonIvBands
}

export function summonIvChance(min: number, max = 100, payment: 'gold' | 'crystal' | 'orb' = 'gold') {
  const weights = payment === 'orb' ? orbWeights : payment === 'crystal' ? crystalWeights : summonWeights
  return weights.slice(min, max + 1).reduce((sum, n) => sum + n, 0) / tickets
}

export function rollSummonIvs(base?: BaseStats, payment: 'gold' | 'crystal' | 'orb' = 'gold'): BaseStats {
  const weights = payment === 'orb' ? orbWeights : payment === 'crystal' ? crystalWeights : summonWeights
  let roll = Math.floor(Math.random() * tickets)
  let percent = 0
  while (percent < 100 && roll >= weights[percent]) roll -= weights[percent++]
  const start = ivThreshold(percent)
  const target = start + Math.floor(Math.random() * (ivThreshold(percent + 1) - start))
  return fitIvTotal(rollBaseIvs(base), target)
}

export const SHINY_MIN_IV = 21
export const SHINY_PERFECT_COUNT = 3

export function rewardShinyIvs(ivs: BaseStats, base?: BaseStats): BaseStats {
  // Türün en güçlü statını ve kalan en iyi iki bireysel statı tamamla.
  const keys = statRows.map(row => row.key).sort((a, b) => ivs[b] - ivs[a])
  const strongest = base ? keys.reduce((a, b) => base[b] > base[a] ? b : a) : keys[0]
  const priority = [strongest, ...keys.filter(key => key !== strongest)]
  const boosted = { ...ivs }
  priority.forEach((key, i) => {
    boosted[key] = i < SHINY_PERFECT_COUNT ? 31 : SHINY_MIN_IV + Math.floor(ivs[key] * (32 - SHINY_MIN_IV) / 32)
  })
  return boosted
}

export function ivQuality(ivs = PERFECT_IVS) {
  const total = statRows.reduce((sum, { key }) => sum + ivs[key], 0)
  const percent = Math.round(total * 100 / 186)
  const label = total === 186 ? 'Kusursuz' : total >= 151 ? 'Olağanüstü' : total >= 121 ? 'Çok iyi'
    : total >= 91 ? 'İyi' : total >= 61 ? 'Orta' : 'Düşük'
  const perfect = statRows.filter(({ key }) => ivs[key] === 31).length
  return { total, percent, label, perfect }
}
