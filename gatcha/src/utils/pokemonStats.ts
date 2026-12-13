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

export function rollWildIvs(base?: BaseStats, shiny = false): BaseStats {
  const values = base ? statRows.map(({ key }) => base[key]) : []
  const mean = values.reduce((sum, value) => sum + value, 0) / statRows.length
  // Küçük baz farklarını büyütmeden türün profilini koru. Her IV mümkün kalır.
  const spread = Math.max(1, mean * 0.6, ...values.map(value => Math.abs(value - mean)))
  const roll = (key: keyof BaseStats) => {
    const bias = 0.7 * ((base?.[key] ?? mean) - mean) / spread
    let total = 0
    const limits = ivWeights.map((weight, iv) => total += weight * (1 + bias * (iv / 15.5 - 1)))
    const pick = Math.random() * total
    return limits.findIndex(limit => pick < limit)
  }
  const ivs = { hp: roll('hp'), atk: roll('atk'), def: roll('def'), spa: roll('spa'), spd: roll('spd'), spe: roll('spe') }
  return shiny ? rewardShinyIvs(ivs, base) : ivs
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
