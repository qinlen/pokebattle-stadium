import { describe, expect, it } from 'vitest'
import { createPokemonAtLevel } from '../data/fullPokedexDb'
import {
  applyShieldDamage,
  calculateCatchChance,
  computeTimelineSlots,
  getEffectiveStat,
  pickBotMove,
  playerActsFirst,
  previewMoveOutcome,
  statusVfxKind,
  turnOrder,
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
    expect(slots[0].label).toBe('Patlama!')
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

describe('turnOrder', () => {
  const quickAttack: MoveInstance = { ...tackle, id: 'quickattack', priority: 1 }
  const slowMove: MoveInstance = { ...tackle, id: 'avalanche', priority: -1 }

  it('öncelikli hamle hızdan bağımsız önce gider', () => {
    const slow = mon('charmander')
    const fast = mon('pikachu')
    expect(turnOrder(slow, fast, quickAttack, tackle, 'assault', true, false)).toBe('player')
  })

  it('negatif öncelikli hamle sonra gider', () => {
    const fast = mon('pikachu')
    const slow = mon('charmander')
    expect(turnOrder(fast, slow, slowMove, tackle, 'assault', true, false)).toBe('foe')
  })

  it('eşit öncelikte hızlı taraf önce gider', () => {
    expect(turnOrder(mon('pikachu'), mon('charmander'), tackle, tackle, 'assault', true, false)).toBe('player')
    expect(turnOrder(mon('charmander'), mon('pikachu'), tackle, tackle, 'assault', true, false)).toBe('foe')
  })

  it('eşit hızda deterministik modda oyuncu önce gider', () => {
    const a = mon('charmander')
    const b = { ...a, uid: 'clone' }
    expect(turnOrder(a, b, tackle, tackle, 'assault', true, false)).toBe('player')
  })

  it('rastgele eşitlik her iki tarafı da üretir', () => {
    const a = mon('charmander')
    const b = { ...a, uid: 'clone' }
    const sides = new Set<string>()
    for (let i = 0; i < 60; i++) sides.add(turnOrder(a, b, tackle, tackle, 'assault', true, false, true))
    expect(sides.size).toBe(2)
  })

  it('taktik modda Hız duruşu yavaş tarafı öne geçirir', () => {
    const slow = mon('charmander')
    const fast = mon('pikachu')
    expect(turnOrder(slow, fast, tackle, tackle, 'overclock', true, false)).toBe('player')
    expect(turnOrder(slow, fast, tackle, tackle, 'overclock', false, false)).toBe('foe')
  })
})

describe('playerActsFirst', () => {
  it('turnOrder ile aynı sonucu verir', () => {
    const cases: [string, string, 'assault' | 'guard' | 'overclock', boolean][] = [
      ['pikachu', 'charmander', 'assault', true],
      ['charmander', 'pikachu', 'assault', true],
      ['charmander', 'pikachu', 'overclock', true],
      ['charmander', 'pikachu', 'overclock', false],
    ]
    for (const [playerId, foeId, stance, tactical] of cases) {
      const player = mon(playerId)
      const foe = mon(foeId)
      const expected = turnOrder(player, foe, tackle, null, stance, tactical, false) === 'player'
      expect(playerActsFirst(player, foe, stance, tackle, tactical, false)).toBe(expected)
    }
  })

  it('Chrono şeridi ile aynı sırayı üretir', () => {
    const player = mon('charmander')
    const foe = mon('pikachu')
    for (const tactical of [true, false]) {
      const first = playerActsFirst(player, foe, 'overclock', tackle, tactical, false)
      const slots = computeTimelineSlots(player, foe, 'overclock', tackle, tactical, false)
      expect(slots[0].side).toBe(first ? 'player' : 'foe')
    }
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

  it('Master zorluk aynı durumda çeşitlilik gösterir', () => {
    const bot = mon('pikachu')
    const player = mon('charmander')
    const picks = new Set<string>()
    for (let i = 0; i < 40; i++) picks.add(pickBotMove(bot, player, 'Master', false).id)
    expect(picks.size).toBeGreaterThan(1)
  })

  it('Master zorluk yine de en iyi hamleye yakın kalır', () => {
    const bot = mon('pikachu')
    const player = mon('charmander')
    const counts = new Map<string, number>()
    for (let i = 0; i < 60; i++) {
      const id = pickBotMove(bot, player, 'Master', false).id
      counts.set(id, (counts.get(id) ?? 0) + 1)
    }
    const top = Math.max(...counts.values())
    expect(top / 60).toBeGreaterThan(0.5)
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

describe('previewMoveOutcome kalkan kırma önizlemesi', () => {
  const ember: MoveInstance = {
    id: 'ember',
    name: 'Ember',
    type: 'Fire',
    category: 'Special',
    power: 40,
    accuracy: 100,
    maxPp: 25,
    pp: 25,
    description: 'Ember',
  }
  const mods = { tacticalMode: true, weather: 'clear' as const, lastFieldType: null }

  it('süper etkili hamle iki kalkan puanı kırar', () => {
    const preview = previewMoveOutcome(mon('charmander'), { ...mon('bulbasaur'), shield: 3, maxShield: 3 }, ember, mods)
    expect(preview.shieldDamage).toBe(2)
    expect(preview.shieldBreak).toBe(2)
    expect(preview.breaksShield).toBe(false)
  })

  it('kalan kalkana eşit kırma puanı kalkanı kırar', () => {
    const preview = previewMoveOutcome(mon('charmander'), { ...mon('bulbasaur'), shield: 2, maxShield: 3 }, ember, mods)
    expect(preview.shieldBreak).toBe(2)
    expect(preview.breaksShield).toBe(true)
  })

  it('kalandan büyük kırma puanı yalnız kalan kadar düşürür', () => {
    const preview = previewMoveOutcome(mon('charmander'), { ...mon('bulbasaur'), shield: 1, maxShield: 3 }, ember, mods)
    expect(preview.shieldBreak).toBe(1)
    expect(preview.breaksShield).toBe(true)
  })

  it('zırh bonusu toplam kırma puanına eklenir', () => {
    const preview = previewMoveOutcome(mon('charmander'), { ...mon('bulbasaur'), shield: 3, maxShield: 3 }, tackle, { ...mods, shieldBonus: 1 })
    expect(preview.shieldDamage).toBe(0)
    expect(preview.shieldBreak).toBe(1)
    expect(preview.breaksShield).toBe(false)
  })

  it('taktik mod kapalıyken veya kalkan yokken önizleme sıfırdır', () => {
    const defender = { ...mon('bulbasaur'), shield: 3, maxShield: 3 }
    const off = previewMoveOutcome(mon('charmander'), defender, ember, { tacticalMode: false, weather: 'clear' as const, lastFieldType: null })
    expect(off.shieldBreak).toBe(0)
    expect(off.breaksShield).toBe(false)
    const noShield = previewMoveOutcome(mon('charmander'), { ...defender, shield: 0 }, ember, mods)
    expect(noShield.shieldBreak).toBe(0)
    expect(noShield.breaksShield).toBe(false)
  })

  it('bağışıklık ve durum hamlesi kalkan kırmaz', () => {
    const immune = previewMoveOutcome(mon('charmander'), { ...mon('gastly'), shield: 3, maxShield: 3 }, tackle, mods)
    expect(immune.shieldBreak).toBe(0)
    expect(immune.breaksShield).toBe(false)
    const status = { ...tackle, id: 'growl', category: 'Status' as const, power: 0 }
    const st = previewMoveOutcome(mon('charmander'), { ...mon('bulbasaur'), shield: 3, maxShield: 3 }, status, mods)
    expect(st.shieldBreak).toBe(0)
    expect(st.breaksShield).toBe(false)
  })

  it('bağışık hamlede zırh bonusu kalkan kırmaz', () => {
    const immune = previewMoveOutcome(mon('charmander'), { ...mon('gastly'), shield: 3, maxShield: 3 }, tackle, { ...mods, shieldBonus: 1 })
    expect(immune.shieldBreak).toBe(0)
    expect(immune.breaksShield).toBe(false)
  })
})

describe('applyShieldDamage', () => {
  it('kalkanı vuruş ve bonus toplamı kadar düşürür', () => {
    expect(applyShieldDamage(3, 1, 1)).toEqual({ shield: 1, broke: false, overflow: 0 })
  })

  it('tam sıfırda kırılma tetikler, fazlalık bırakmaz', () => {
    expect(applyShieldDamage(1, 0, 1)).toEqual({ shield: 0, broke: true, overflow: 0 })
  })

  it('bonus kalandan büyükse kalkan sıfırda kalır ve fazlalık raporlanır', () => {
    expect(applyShieldDamage(1, 2, 1)).toEqual({ shield: 0, broke: true, overflow: 2 })
  })

  it('kalkan yokken veya puan sıfırken durumu değiştirmez', () => {
    expect(applyShieldDamage(0, 2, 1)).toEqual({ shield: 0, broke: false, overflow: 0 })
    expect(applyShieldDamage(3, 0, 0)).toEqual({ shield: 3, broke: false, overflow: 0 })
  })

  it('negatif girdileri sıfır sayar', () => {
    expect(applyShieldDamage(2, -5, -1)).toEqual({ shield: 2, broke: false, overflow: 0 })
  })
})

describe('statusVfxKind', () => {
  const status = { ...tackle, category: 'Status' as const, power: 0 }

  it('can yenileyen hamleyi heal sayar', () => {
    expect(statusVfxKind({ ...status, healPercent: 50 })).toBe('heal')
  })

  it('durum efekti ve tuzakları bind sayar', () => {
    expect(statusVfxKind({ ...status, statusEffect: { condition: 'burn', chance: 100 } })).toBe('bind')
    expect(statusVfxKind({ ...status, setsHazard: 'Stealth Rock' })).toBe('bind')
  })

  it('rakip statını düşüreni debuff sayar', () => {
    expect(statusVfxKind({ ...status, foeStatChange: { atk: -1 } })).toBe('debuff')
  })

  it('kendi statını yükselteni buff sayar', () => {
    expect(statusVfxKind({ ...status, selfStatChange: { spa: 2 } })).toBe('buff')
  })

  it('nötr durum hamlesi buff çizer', () => {
    expect(statusVfxKind(status)).toBe('buff')
  })
})
