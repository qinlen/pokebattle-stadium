import { describe, expect, it } from 'vitest'
import { createPokemonAtLevel } from '../data/fullPokedexDb'
import {
  calculateCatchChance,
  computeTimelineSlots,
  getEffectiveStat,
  pickBotMove,
  previewMoveOutcome,
} from './battleEngine'
import type { MoveInstance } from '../types/battle'

function mon(speciesId = 'charmander', level = 20) {
  return createPokemonAtLevel(speciesId, level)
}

const tackle: MoveInstance = {
  id: 'tackle',
  name: 'Tackle',
  type: 'Normal',
  category: 'Physical',
  power: 40,
  accuracy: 100,
  maxPp: 40,
  pp: 40,
  description: 'Tackle',
}

describe('computeTimelineSlots', () => {
  it('hızlı taraf önce görünür', () => {
    const slots = computeTimelineSlots(mon('pikachu'), mon('charmander'), 'assault', null, true, false)
    expect(slots[0].side).toBe('player')
  })

  it('yavaş taraf sonra görünür', () => {
    const slots = computeTimelineSlots(mon('charmander'), mon('pikachu'), 'assault', null, true, false)
    expect(slots[0].side).toBe('foe')
  })

  it('beş slot üretir ve kimlikleri benzersizdir', () => {
    const slots = computeTimelineSlots(mon('pikachu'), mon('charmander'), 'assault', null, true, false)
    expect(slots).toHaveLength(5)
    expect(new Set(slots.map(s => s.id)).size).toBe(5)
  })

  it('vurgulanan hamleyi ilk slota yazar', () => {
    const slots = computeTimelineSlots(mon('pikachu'), mon('charmander'), 'assault', tackle, true, false)
    expect(slots[0].label).toBe('Tackle')
    expect(slots[0].isHighlighted).toBe(true)
  })

  it('kalkanı kırılan rakip için ekstra slot üretir', () => {
    const broken = { ...mon('charmander'), brokenTurns: 2 }
    const slots = computeTimelineSlots(mon('pikachu'), broken, 'assault', null, true, false)
    expect(slots[0].label).toBe('Burst!')
    expect(slots[0].side).toBe('player')
  })

  it('taktik modda Hız duruşu yavaş tarafı öne geçirir', () => {
    const slow = mon('charmander')
    const fast = mon('pikachu')
    const tactical = computeTimelineSlots(slow, fast, 'overclock', null, true, false)
    const classic = computeTimelineSlots(slow, fast, 'overclock', null, false, false)
    expect(tactical[0].side).toBe('player')
    expect(classic[0].side).toBe('foe')
  })
})

describe('getEffectiveStat', () => {
  it('Savunma duruşu savunmayı %30 artırır', () => {
    const target = { ...mon('charmander'), isNfe: false, item: { ...mon('charmander').item, id: 'leftovers' } }
    expect(getEffectiveStat(target, 'def', 'guard')).toBe(Math.floor(target.stats.def * 1.3))
  })

  it('Eviolite ile Savunma duruşu birlikte çarpılır', () => {
    const target = mon('charmander')
    const eviolite = Math.floor(target.stats.def * 1.5)
    expect(getEffectiveStat(target, 'def', 'guard')).toBe(Math.floor(eviolite * 1.3))
  })

  it('Hız duruşu hızı %25 artırır', () => {
    const target = mon('charmander')
    expect(getEffectiveStat(target, 'spe', 'overclock')).toBe(Math.floor(target.stats.spe * 1.25))
  })

  it('Saldırı duruşu saldırıyı %20 artırır', () => {
    const target = mon('charmander')
    expect(getEffectiveStat(target, 'atk', 'assault')).toBe(Math.floor(target.stats.atk * 1.2))
  })

  it('felç hızı yarıya indirir', () => {
    const target = { ...mon('charmander'), status: 'PAR' as const }
    expect(getEffectiveStat(target, 'spe')).toBe(Math.floor(target.stats.spe * 0.5))
  })

  it('kalkan kırılması hızı %35 düşürür', () => {
    const target = { ...mon('charmander'), brokenTurns: 1 }
    expect(getEffectiveStat(target, 'spe')).toBe(Math.floor(target.stats.spe * 0.65))
  })

  it('Chrono Gear hızı %15 artırır', () => {
    const target = mon('charmander')
    expect(getEffectiveStat(target, 'spe', undefined, true)).toBe(Math.floor(target.stats.spe * 1.15))
  })

  it('hiçbir zaman 1in altına inmez', () => {
    const target = { ...mon('charmander'), stats: { ...mon('charmander').stats, spe: 0 } }
    expect(getEffectiveStat(target, 'spe')).toBeGreaterThanOrEqual(1)
  })
})

describe('calculateCatchChance', () => {
  it('Master Ball her zaman yakalar', () => {
    expect(calculateCatchChance(mon('rayquaza', 70), 'masterball')).toBe(100)
  })

  it('sonuç %5 ile %98 arasında kalır', () => {
    for (const ball of ['pokeball', 'greatball', 'ultraball'] as const) {
      const chance = calculateCatchChance(mon('pikachu', 10), ball)
      expect(chance).toBeGreaterThanOrEqual(5)
      expect(chance).toBeLessThanOrEqual(98)
    }
  })

  it('daha iyi top daha yüksek şans verir', () => {
    const target = mon('pikachu', 10)
    expect(calculateCatchChance(target, 'ultraball')).toBeGreaterThan(calculateCatchChance(target, 'pokeball'))
  })

  it('canı azalan Pokémon daha kolay yakalanır', () => {
    const full = mon('pikachu', 10)
    const weak = { ...full, currentHp: 1 }
    expect(calculateCatchChance(weak, 'pokeball')).toBeGreaterThan(calculateCatchChance(full, 'pokeball'))
  })
})

describe('pickBotMove', () => {
  it('her zaman kullanılabilir bir hamle seçer', () => {
    const bot = mon('pikachu')
    const move = pickBotMove(bot, mon('charmander'), 'Easy', false)
    expect(bot.moves.some(m => m.id === move.id)).toBe(true)
  })

  it('Master zorluk aynı durumda aynı hamleyi seçer', () => {
    const bot = mon('pikachu')
    const player = mon('charmander')
    const first = pickBotMove(bot, player, 'Master', false)
    const second = pickBotMove(bot, player, 'Master', false)
    expect(second.id).toBe(first.id)
  })

  it('tüm PP bittiğinde Struggle döner', () => {
    const bot = { ...mon('pikachu'), moves: mon('pikachu').moves.map(m => ({ ...m, pp: 0 })) }
    expect(pickBotMove(bot, mon('charmander'), 'Master', false).id).toBe('struggle')
  })
})

describe('previewMoveOutcome', () => {
  it('durum hamlesi hasar önizlemez', () => {
    const status = { ...tackle, id: 'growl', category: 'Status' as const, power: 0 }
    const preview = previewMoveOutcome(mon('charmander'), mon('pikachu'), status, { tacticalMode: false, weather: 'clear' as const, lastFieldType: null })
    expect(preview.minDamage).toBe(0)
    expect(preview.maxDamage).toBe(0)
    expect(preview.isLethal).toBe(false)
  })

  it('saldırı hamlesi pozitif hasar aralığı verir', () => {
    const preview = previewMoveOutcome(mon('charmander'), mon('pikachu'), tackle, { tacticalMode: false, weather: 'clear' as const, lastFieldType: null })
    expect(preview.maxDamage).toBeGreaterThan(0)
    expect(preview.maxDamage).toBeGreaterThanOrEqual(preview.minDamage)
  })

  it('hasar rakibin kalan canını aşmaz', () => {
    const defender = { ...mon('pikachu'), currentHp: 3 }
    const preview = previewMoveOutcome(mon('charmander', 60), defender, tackle, { tacticalMode: false, weather: 'clear' as const, lastFieldType: null })
    expect(preview.maxDamage).toBeLessThanOrEqual(defender.currentHp)
  })
})
