import { describe, expect, it } from 'vitest'
import { createPokemonAtLevel, getMoveById } from '../data/fullPokedexDb'
import {
  awakenFoe,
  calculateDamage, applyShieldDamage,
  resolveShieldHit,
  guardRecipient, guardTransfer, switchPreview,
  calculateCatchChance,
  computeTimelineSlots,
  getEffectiveStat,
  pickBotMove,
  pickBotReplacement,
  playerActsFirst,
  previewMoveOutcome,
  shouldBotSwitch,
  statusVfxKind,
  turnOrder, compareOrder,
} from './battleEngine'
import type { MoveInstance } from '../types/battle'

import { moveUnavailable, rankedMove, rankBonusText } from './moveRules'

it('kırık yedek tam kalkana ulaştığında ceza biter', () => {
  const hurt = { ...mon(), shield: 0, maxShield: 3, brokenTurns: 1 }
  const partial = guardTransfer(guardTransfer(hurt))
  expect(partial.brokenTurns).toBe(1)
  expect(guardTransfer(partial)).toMatchObject({ shield: 3, brokenTurns: 0 })
})

it.each(['fakeout', 'firstimpression'])('%s sahaya her girişte yalnız ilk hamlede kullanılabilir', id => {
  const move = { ...tackle, id }
  expect(moveUnavailable(move, false)).toBe('')
  expect(moveUnavailable(move, true)).toBeTruthy()
  expect(pickBotMove({ ...mon(), moves: [move], hasActed: true }, mon(), 'Pro', false).id).toBe('struggle')
})

it.each(['Easy', 'Pro', 'Master'] as const)('durum bağışıklığını önizleme ve rakip birlikte görür (%s)', difficulty => {
  const wave = rankedMove(getMoveById('thunderwave')!)
  const bot = { ...mon('pikachu'), moves: [wave, tackle] }
  const foe = mon('diglett')
  const mods = { tacticalMode: true, weather: 'clear' as const, lastFieldType: null }
  expect(previewMoveOutcome(bot, foe, wave, mods).immuneReason).toBe('Yer bağışık')
  expect(calculateDamage(bot, foe, { ...wave, alwaysHits: true }).effectiveness).toBe(0)
  expect(pickBotMove(bot, foe, difficulty, false)).toBe(tackle)
})

it('durum hamlesi birleşik etkilerden biri çalışıyorsa kullanılabilir', () => {
  const user = mon()
  const target = mon('bulbasaur')
  const preview = (id: string) => previewMoveOutcome(user, target, rankedMove(getMoveById(id)!),
    { tacticalMode: true, weather: 'clear', lastFieldType: null })
  expect(preview('spore').effectiveness).toBe(0)
  expect(preview('strengthsap').effectiveness).toBe(1)
  target.stages.atk = -4
  expect(preview('strengthsap').effectiveness).toBe(0)
  user.currentHp--
  expect(preview('strengthsap').effectiveness).toBe(1)
  target.types = ['Water']
  target.seeded = true
  expect(preview('leechseed').effectiveness).toBe(0)
})

it.each([1, 2, 3] as const)('Endeavor R%i can farkını aşmaz', rank => {
  const move = rankedMove(getMoveById('endeavor')!, rank)
  const user = { ...mon(), currentHp: 10, skillRanks: { endeavor: rank } }
  const target = { ...mon('pikachu'), currentHp: 80, maxHp: 100 }
  expect(calculateDamage(user, target, move).damage).toBe(70)
  expect(rankBonusText(getMoveById('guillotine')!, rank)).not.toContain('güç')
})

it.each([['oddish', 'sun'], ['magikarp', 'rain']] as const)('%s hız bonusu sırayı etkiler ve Air Lock durdurur', (id, weather) => {
  const user = mon(id)
  const target = mon()
  user.stats = { ...user.stats, spe: 20 }
  target.stats = { ...target.stats, spe: 25 }
  const order = () => compareOrder(user, target, tackle, tackle, 'assault', true, false, weather)
  expect(compareOrder(user, target, tackle, tackle, 'assault', true, false)).toBe('foe')
  expect(order()).toBe('player')
  expect(turnOrder(user, target, tackle, { ...tackle, priority: 1 }, 'assault', true, false, false, weather)).toBe('foe')
  expect(getEffectiveStat({ ...user, status: 'PAR', brokenTurns: 1 }, 'spe', undefined, false, true, weather)).toBe(9)
  target.ability = { ...target.ability, id: 'airlock' }
  expect(order()).toBe('foe')
})

it('değişim bedeli ve tuzak önizlemesi', () => {
  const user = { ...mon(), currentHp: 1, maxHp: 80, item: { ...mon().item, id: 'berry' } }
  expect(switchPreview(user, true, true, false, 1)).toMatchObject({ assist: true, loss: 1, hp: 0 })
  expect(switchPreview(user, true, true, true, 3).assist).toBe(false)
  expect(switchPreview(user, false, true, false, 0).assist).toBe(false)
  expect(switchPreview({ ...user, item: { ...user.item, id: 'boots' } }, true, false, false, 3)).toMatchObject({ loss: 0, assist: false })
})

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

it('önizlemede isabet, kaçınma ve garanti isabet bayıltma bilgisini günceller', () => {
  const user = mon()
  const foe = { ...mon('pikachu'), currentHp: 1 }
  const preview = (move = tackle) => previewMoveOutcome(user, foe, move, { tacticalMode: true, weather: 'clear', lastFieldType: null })
  expect(preview()).toMatchObject({ accuracy: 100, isLethal: true })
  user.stages.accuracy = -1
  expect(preview().accuracy).toBeCloseTo(76.92)
  expect(preview().isLethal).toBe(false)
  foe.stages.evasion = 1
  expect(preview().accuracy).toBeCloseTo(62.5)
  expect(preview({ ...tackle, alwaysHits: true })).toMatchObject({ accuracy: 100, isLethal: true })
})

it('Custap Berry yalnız %25 altında ve aynı öncelikte sıra kazandırır', () => {
  const slow = createPokemonAtLevel('squirtle', 5, { isPlayerOwned: true })
  const fast = mon('charmander', 5)
  slow.currentHp = 1
  const order = () => compareOrder(slow, fast, tackle, tackle, 'assault', true, false)
  expect(order()).toBe('player')
  expect(slow.itemConsumed).toBe(false)
  expect(turnOrder(slow, fast, tackle, { ...tackle, priority: 1 }, 'assault', true, false)).toBe('foe')
  slow.itemConsumed = true
  expect(order()).toBe('foe')
  slow.itemConsumed = false
  slow.currentHp = slow.maxHp / 4
  expect(order()).toBe('foe')
  expect(compareOrder(slow, slow, tackle, tackle, 'assault', false, false)).toBe('tie')
})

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
  it.each(['Easy', 'Pro', 'Master'] as const)('skips capped Harden without changing learnsets (%s)', difficulty => {
    const bot = createPokemonAtLevel('metapod', 5)
    const foe = createPokemonAtLevel('ditto', 5)
    const pick = () => pickBotMove(bot, foe, difficulty, false).id
    expect(pick()).toBe('harden')
    bot.stages.def = 4
    expect(pick()).toBe('struggle')
    expect(bot.moves[0].pp).toBe(40)
    const mirror = createPokemonAtLevel('metapod', 5)
    mirror.stages.def = 4
    expect(pickBotMove(bot, mirror, difficulty, false).id).toBe('struggle')
    expect(pickBotMove(mirror, bot, difficulty, false).id).toBe('struggle')
    expect(pickBotMove(foe, bot, difficulty, false).id).toBe('transform')
    const hit = createPokemonAtLevel('charmander', 5).moves.find(m => m.category !== 'Status')!
    bot.moves.push(hit)
    expect(pick()).toBe(hit.id)
  })
  it('yalnız açığa çıkan bağışıklığı öğrenir, ikinci seçimde de boşa vurmaz', () => {
    const bot = mon('charizard', 45)
    const target = mon('heatran', 45)
    const fire: MoveInstance = { ...tackle, id: 'flamethrower', power: 90, type: 'Fire', category: 'Special' }
    bot.moves = [fire, tackle]
    expect(target.ability.id).toBe('flashfire')
    expect(pickBotMove(bot, target, 'Pro', false).id).toBe(fire.id)
    for (let i = 0; i < 30; i++) expect(pickBotMove(bot, target, 'Master', false, undefined, true)).toBe(tackle)
    bot.ability = { ...bot.ability, id: 'moldbreaker' }
    expect(pickBotMove(bot, target, 'Pro', false, undefined, true)).toBe(fire)
    bot.moves = [fire]
    expect(pickBotMove(bot, target, 'Master', false, undefined, true)).toBe(fire)
  })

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

  it('usta ilk kalkandaki fazla puanı ikinci kalkana taşımaz', () => {
    const master = { ...mon('steelix', 45), masterPhase: 1 as const, maxShield: 2, shield: 2 }
    expect(resolveShieldHit(master, 0)).toMatchObject({ shield: 2, opensSecondShield: false })
    expect(resolveShieldHit(master, 1)).toEqual({ shield: 1, opensSecondShield: true, broke: false })
    expect(resolveShieldHit(master, 3, 1)).toEqual({ shield: 1, opensSecondShield: true, broke: false })
    const preview = previewMoveOutcome(mon(), master, ember, mods)
    expect(preview).toMatchObject({ shieldBreak: 1, breaksShield: false, opensSecondShield: true })
    const second = { ...master, masterPhase: 2 as const, shield: 1 }
    expect(resolveShieldHit(second, 2)).toEqual({ shield: 0, opensSecondShield: false, broke: true })
    expect(previewMoveOutcome(mon(), second, ember, mods)).toMatchObject({ shieldBreak: 1, breaksShield: true })
    expect(resolveShieldHit({ ...second, shield: 2 }, 2).broke).toBe(true)
    expect(resolveShieldHit({ ...master, masterPhase: undefined }, 2).broke).toBe(true)
  })

  it('kesin bayılacak veya kırılma penceresi süren hedefe kırma rozeti vermez', () => {
    const foe = { ...mon('bulbasaur'), shield: 1 }
    expect(previewMoveOutcome(mon(), { ...foe, currentHp: 1 }, ember, mods).shieldBreak).toBe(0)
    expect(previewMoveOutcome(mon(), { ...foe, brokenTurns: 1 }, ember, mods).shieldBreak).toBe(0)
  })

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

it('savunma önce aktifi, ardından ilk uygun yedeği seçer', () => {
  const active = mon()
  const hurt = { ...mon(), shield: 1 }
  const broken = { ...mon(), shield: 0, brokenTurns: 1 }
  expect(guardRecipient([active], 0)).toBe(-1)
  expect(guardRecipient([hurt, broken], 0)).toBe(0)
  expect(guardRecipient([active, { ...hurt, fainted: true }, broken, hurt], 0)).toBe(2)
  expect(guardRecipient([broken, hurt], 0)).toBe(-1)
})

describe('Faz 1 · Akıllı Savaş AI ve Dinamik Arena Zemini', () => {
  it('steam zemini Su/Ateş, charged zemini Elektrik/Çelik hasarını artırır; frozen + Elektrik +1 kalkan kırar', () => {
    const user = mon('charizard', 30)
    const foe = { ...mon('snorlax', 30), shield: 3, maxShield: 3 }
    const water: MoveInstance = { ...tackle, id: 'surf', name: 'Surf', type: 'Water', category: 'Special', power: 90 }
    const elec: MoveInstance = { ...tackle, id: 'thunderbolt', name: 'Thunderbolt', type: 'Electric', category: 'Special', power: 90 }
    const steel: MoveInstance = { ...tackle, id: 'flashcannon', name: 'Flash Cannon', type: 'Steel', category: 'Special', power: 80 }

    const baseWater = previewMoveOutcome(user, foe, water, { tacticalMode: true, weather: 'clear', lastFieldType: null, arenaTerrain: null })
    const steamWater = previewMoveOutcome(user, foe, water, { tacticalMode: true, weather: 'clear', lastFieldType: null, arenaTerrain: 'steam' })
    expect(steamWater.maxDamage).toBeGreaterThan(baseWater.maxDamage)

    const baseElec = previewMoveOutcome(user, foe, elec, { tacticalMode: true, weather: 'clear', lastFieldType: null, arenaTerrain: null })
    const chargedElec = previewMoveOutcome(user, foe, elec, { tacticalMode: true, weather: 'clear', lastFieldType: null, arenaTerrain: 'charged' })
    expect(chargedElec.maxDamage).toBeGreaterThan(baseElec.maxDamage)

    const baseSteel = previewMoveOutcome(user, foe, steel, { tacticalMode: true, weather: 'clear', lastFieldType: null, arenaTerrain: null })
    const chargedSteel = previewMoveOutcome(user, foe, steel, { tacticalMode: true, weather: 'clear', lastFieldType: null, arenaTerrain: 'charged' })
    expect(chargedSteel.maxDamage).toBeGreaterThan(baseSteel.maxDamage)

    const frozenElec = previewMoveOutcome(user, foe, elec, { tacticalMode: true, weather: 'clear', lastFieldType: null, arenaTerrain: 'frozen' })
    expect(frozenElec.shieldDamage).toBe(baseElec.shieldDamage + 1)
  })

  it('pickBotReplacement Pro/Master zorlukta avantajlı yedeği seçer, Easy sıradakini seçer', () => {
    const player = mon('charizard', 30)
    const weakGrass = mon('bulbasaur', 30)
    const strongWater = mon('blastoise', 30)
    expect(pickBotReplacement([weakGrass, strongWater], player, 'Easy', false)).toBe(0)
    expect(pickBotReplacement([weakGrass, strongWater], player, 'Pro', false)).toBe(1)
    expect(pickBotReplacement([weakGrass, strongWater], player, 'Master', false)).toBe(1)
  })

  it('pickBotReplacement kaya tuzağından ölecek yedeği atlar', () => {
    const player = mon('charizard', 30)
    const dyingWater = { ...mon('blastoise', 30), currentHp: 1, maxHp: 100 }
    const healthyRock = mon('golem', 30)
    expect(pickBotReplacement([dyingWater, healthyRock], player, 'Master', true)).toBe(1)
  })

  it('shouldBotSwitch ağır dezavantajda değişir ve döngü korumasını uygular', () => {
    const player = mon('charizard', 35)
    const trapped = mon('paras', 25)
    const counter = mon('blastoise', 35)
    const mods = { tacticalMode: true, weather: 'clear' as const, lastFieldType: null }
    expect(shouldBotSwitch([trapped, counter], 0, player, 'Easy', false, mods, -10, 1)).toBeNull()
    expect(shouldBotSwitch([trapped, counter], 0, player, 'Master', false, mods, -10, 1)).toBe(1)
    expect(shouldBotSwitch([trapped, counter], 0, player, 'Master', false, mods, 1, 2)).toBeNull()
  })

  it('pickBotMove bitirici hamle varken gereksiz durum hamlesi yerine saldırıyı, yavaş ve düşük candayken öncelikli bitirişi seçer', () => {
    const bot = { ...mon('scizor', 30), currentHp: 10, maxHp: 100 }
    const player = { ...mon('pikachu', 30), currentHp: 8, maxHp: 100 }
    const qa: MoveInstance = { ...tackle, id: 'bulletpunch', name: 'Bullet Punch', type: 'Steel', power: 40, priority: 1 }
    const heavy: MoveInstance = { ...tackle, id: 'ironhead', name: 'Iron Head', type: 'Steel', power: 80, priority: 0 }
    const rocks: MoveInstance = { ...tackle, id: 'stealthrock', name: 'Stealth Rock', type: 'Rock', category: 'Status', power: 0, setsHazard: 'Stealth Rock' }
    bot.moves = [rocks, heavy, qa]
    let qaCount = 0
    for (let i = 0; i < 50; i++) {
      if (pickBotMove(bot, player, 'Master', false).id === 'bulletpunch') qaCount++
    }
    expect(qaCount).toBeGreaterThanOrEqual(30)
  })

  it('pickBotMove kendi sahasında kaya tuzağı varken Defog ve durum sorunu varken temizlemeyi tercih eder', () => {
    const bot = mon('corviknight', 30)
    const player = mon('snorlax', 30)
    const defog = rankedMove(getMoveById('defog')!)
    const peck: MoveInstance = { ...tackle, id: 'peck', name: 'Peck', type: 'Flying', power: 35 }
    bot.moves = [peck, defog]
    expect(pickBotMove(bot, player, 'Pro', false, undefined, false, true).id).toBe('defog')

    const healer = { ...mon('blissey', 30), status: 'BRN' as const }
    const aroma = rankedMove(getMoveById('aromatherapy')!)
    healer.moves = [tackle, aroma]
    expect(pickBotMove(healer, player, 'Pro', false).id).toBe('aromatherapy')
  })

  it('awakenFoe çift Mega formda hamle setine göre X veya Y seçer', () => {
    const physChar = {
      ...mon('charizard', 50),
      moves: [
        { ...tackle, id: 'flareblitz', type: 'Fire' as const, category: 'Physical' as const, power: 120 },
        { ...tackle, id: 'dragonclaw', type: 'Dragon' as const, category: 'Physical' as const, power: 80 },
      ],
    }
    expect(awakenFoe(physChar)?.speciesId).toBe('charizardmegax')

    const specChar = {
      ...mon('charizard', 50),
      moves: [
        { ...tackle, id: 'flamethrower', type: 'Fire' as const, category: 'Special' as const, power: 90 },
        { ...tackle, id: 'airslash', type: 'Flying' as const, category: 'Special' as const, power: 75 },
      ],
    }
    expect(awakenFoe(specChar)?.speciesId).toBe('charizardmegay')
    expect(awakenFoe(physChar, () => 0.99)?.speciesId).toBe('charizardmegay')
  })
})
