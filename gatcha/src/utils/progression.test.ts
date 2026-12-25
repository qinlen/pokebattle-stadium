import { describe, expect, it } from 'vitest'
import { FULL_POKEDEX, findPokedexTemplate, createPokemonAtLevel, XP_CURVE, xpNeededForLevel } from '../data/fullPokedexDb'
import { individualRepairCost, defeatPenalty, healAtCamp, restoreShield, shieldRepairCost, levelAfterBattle, restoreProgression, trainerGold, trainerRewards, wildGold, benchShareFor, BENCH_SHARE, BENCH_SHARE_HIGH, BENCH_SHARE_BADGES, difficulty } from './progression'
import type { RpgEncounterContext } from '../types/rpg'

const wildContext: RpgEncounterContext = {
  kind: 'wild',
  regionId: 'verdant-meadow',
  regionName: 'Verdant Meadow',
  rewardGold: 0,
}

function mon(speciesId = 'charmander', level = 10) {
  return createPokemonAtLevel(speciesId, level, { isPlayerOwned: true })
}

it('dallı evrimde ilk hedefi seçmez ve ertelenen seçimi her savaşta tekrarlamaz', () => {
  const branches = FULL_POKEDEX.filter(t => t.evoLevel && (t.evos?.filter(id => findPokedexTemplate(id)).length ?? 0) > 1)
  expect(branches.length).toBeGreaterThanOrEqual(29)
  for (const t of branches) {
    const member = mon(t.speciesId, t.evoLevel! - 1)
    member.xp = member.nextLevelXp! - 1
    const result = levelAfterBattle(member, [member], wildContext, true, false)
    expect(result.needsChoice).toBe(true)
    expect(result.evolution).toBeNull()
    expect(result.pokemon.speciesId).toBe(member.speciesId)
    expect(levelAfterBattle(result.pokemon, [member], wildContext, true, false).needsChoice).toBe(false)
  }
})

describe('xpNeededForLevel', () => {
  it('eğri tablosunu sabitler', () => {
    expect(xpNeededForLevel(5)).toBe(143)
    expect(xpNeededForLevel(20)).toBe(691)
    expect(xpNeededForLevel(50)).toBe(3880)
    expect(xpNeededForLevel(90)).toBe(15328)
  })

  it('100. seviyede sıfır döner', () => {
    expect(xpNeededForLevel(100)).toBe(0)
    expect(xpNeededForLevel(120)).toBe(0)
  })

  it('seviyeyle birlikte artar', () => {
    for (let level = 1; level < 99; level++) {
      expect(xpNeededForLevel(level + 1)).toBeGreaterThan(xpNeededForLevel(level))
    }
  })

  it('XP_CURVE tablosu fonksiyonla birebir aynı', () => {
    expect(XP_CURVE).toHaveLength(101)
    for (let level = 0; level < 100; level++) {
      expect(XP_CURVE[level]).toBe(Math.round(55 + 14 * level + 0.65 * level ** 2 + 0.012 * level ** 3))
      expect(xpNeededForLevel(level)).toBe(XP_CURVE[level])
    }
    expect(XP_CURVE[100]).toBe(0)
  })
})

describe('difficulty', () => {
  it('geride kalan oyuncuya alt sınırın altına düşmeyen XP verir', () => {
    expect(difficulty(22, 30)).toBeCloseTo(0.78 ** 6, 5)
    expect(difficulty(20, 40)).toBeCloseTo(0.08, 5)
  })

  it('eşit seviyede 1, güçlü rakipte 1 üstünde kalır', () => {
    expect(difficulty(20, 20)).toBe(1)
    expect(difficulty(30, 20)).toBeGreaterThan(1)
  })
})

describe('levelAfterBattle', () => {
  it('savaşa giren üyeye XP verir', () => {
    const result = levelAfterBattle(mon(), [mon('pikachu', 10)], wildContext, true, false)
    expect(result.gained).toBeGreaterThan(0)
    expect(result.pokemon.xp).toBe(result.gained)
  })

  it('savaşa girmeyen üyeye yarı XP verir', () => {
    const foes = [mon('pikachu', 10)]
    const active = levelAfterBattle(mon(), foes, wildContext, true, false)
    const bench = levelAfterBattle(mon(), foes, wildContext, false, false)
    expect(Math.abs(bench.gained - active.gained / 2)).toBeLessThanOrEqual(1)
  })

  it('yakalanan Pokémon için XP yarıya iner', () => {
    const foes = [mon('pikachu', 10)]
    const defeated = levelAfterBattle(mon(), foes, wildContext, true, false)
    const caught = levelAfterBattle(mon(), foes, wildContext, true, true)
    expect(Math.abs(caught.gained - defeated.gained / 2)).toBeLessThanOrEqual(1)
  })

  it('bayılan üyeye XP vermez', () => {
    const fainted = { ...mon(), fainted: true, currentHp: 0 }
    expect(levelAfterBattle(fainted, [mon('pikachu', 10)], wildContext, true, false).gained).toBe(0)
  })

  it('100. seviyede XP vermez', () => {
    const capped = mon('charmander', 100)
    expect(levelAfterBattle(capped, [mon('pikachu', 100)], wildContext, true, false).gained).toBe(0)
  })

  it('yeterli XP gelince seviye atlatır ve statları yeniler', () => {
    const near = { ...mon('charmander', 10), xp: xpNeededForLevel(10) - 1 }
    const result = levelAfterBattle(near, [mon('pikachu', 30)], wildContext, true, false)
    expect(result.pokemon.level).toBeGreaterThan(10)
    expect(result.pokemon.maxHp).toBeGreaterThan(near.maxHp)
    expect(result.pokemon.nextLevelXp).toBe(xpNeededForLevel(result.pokemon.level))
  })

  it('seviye atlarken kalan XP eşiğin altında kalır', () => {
    const near = { ...mon('charmander', 10), xp: xpNeededForLevel(10) - 1 }
    const result = levelAfterBattle(near, [mon('pikachu', 30)], wildContext, true, false)
    expect(result.pokemon.xp).toBeLessThan(xpNeededForLevel(result.pokemon.level))
  })

  it('savaş sonunda geçici durumları siler, kırık kalkanı korur', () => {
    const dirty = {
      ...mon(),
      stages: { atk: 2, def: -1, spa: 1, spd: 0, spe: 3 },
      shield: 0, brokenTurns: 2, shieldBreaks: 3,
      awakened: true,
    }
    const result = levelAfterBattle(dirty, [mon('pikachu', 10)], wildContext, true, false)
    expect(result.pokemon.stages).toEqual({ atk: 0, def: 0, spa: 0, spd: 0, spe: 0 })
    expect(result.pokemon).toMatchObject({ shield: 0, brokenTurns: 2, shieldBreaks: 3 })
    expect(result.pokemon.awakened).toBe(false)
  })

  it('boss savaşı vahşi savaştan çok XP verir', () => {
    const foes = [mon('pikachu', 10)]
    const wild = levelAfterBattle(mon(), foes, wildContext, true, false)
    const boss = levelAfterBattle(mon(), foes, { ...wildContext, kind: 'boss' }, true, false)
    expect(boss.gained).toBeGreaterThan(wild.gained)
  })
})

describe('benchShareFor', () => {
  it('üç rozetten önce yedek payı 0.45', () => {
    expect(BENCH_SHARE).toBe(0.45)
    expect(BENCH_SHARE_BADGES).toBe(3)
    expect(benchShareFor(0)).toBe(0.45)
    expect(benchShareFor(2)).toBe(0.45)
  })

  it('üç rozetten sonra 0.65 pay verir', () => {
    expect(BENCH_SHARE_HIGH).toBe(0.65)
    expect(benchShareFor(3)).toBe(0.65)
    expect(benchShareFor(5)).toBe(0.65)
  })
})

describe('levelAfterBattle yedek payı', () => {
  const foes = [mon('pikachu', 10)]

  it('varsayılan pay yarım', () => {
    const active = levelAfterBattle(mon(), foes, wildContext, true, false)
    const bench = levelAfterBattle(mon(), foes, wildContext, false, false)
    expect(Math.abs(bench.gained - active.gained / 2)).toBeLessThanOrEqual(1)
  })

  it('0.65 pay yedek üyeye yarım paydan daha çok XP verir', () => {
    const half = levelAfterBattle(mon(), foes, wildContext, false, false, 0.5)
    const share = levelAfterBattle(mon(), foes, wildContext, false, false, benchShareFor(3))
    expect(share.gained).toBeGreaterThan(half.gained)
  })

  it('0.45 pay sahaya giren üyeden belirgin şekilde az XP verir', () => {
    const active = levelAfterBattle(mon(), foes, wildContext, true, false)
    const bench = levelAfterBattle(mon(), foes, wildContext, false, false, benchShareFor(0))
    expect(bench.gained).toBeLessThan(active.gained)
    expect(Math.abs(bench.gained - active.gained * 0.45)).toBeLessThanOrEqual(1)
  })

  it('sahaya giren üyeyi pay değiştirmez', () => {
    const half = levelAfterBattle(mon(), foes, wildContext, true, false, 0.5)
    const full = levelAfterBattle(mon(), foes, wildContext, true, false, 1)
    expect(full.gained).toBe(half.gained)
  })
})

describe('restoreProgression', () => {
  it('XP değerini sonraki seviye eşiğinin altına sıkıştırır', () => {
    const restored = restoreProgression({ ...mon(), xp: 999999, nextLevelXp: undefined })
    expect(restored.nextLevelXp).toBe(xpNeededForLevel(restored.level))
    expect(restored.xp).toBeLessThan(restored.nextLevelXp!)
  })

  it('eksik IV alanını tamamlar', () => {
    const restored = restoreProgression({ ...mon(), ivs: undefined })
    expect(restored.ivs).toEqual({ hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 })
  })
})

describe('altın ödülleri', () => {
  it('lider rövanşında rozet ve kaynakları tekrar vermez', () => {
    const rewardBadge = { id: 'meadow-badge', name: 'Meadow Badge', regionName: 'Verdant Meadow', color: '#64c' }
    const npc = { rewardGold: 650, rewardBadge, role: 'boss' as const }
    expect(trainerRewards(npc, false)).toEqual({ rewardGold: 650, rewardBadge, rewardShards: 1, rewardCrystals: 1, rewardMasterball: 1 })
    expect(trainerRewards(npc, true)).toEqual({ rewardGold: 65, rewardBadge: undefined, rewardShards: 0, rewardCrystals: 0, rewardMasterball: 0 })
  })

  it('Master Ball yalnız patronun ilk zaferinde verilir', () => {
    const rewardBadge = { id: 'meadow-badge', name: 'Meadow Badge', regionName: 'Verdant Meadow', color: '#64c' }
    expect(trainerRewards({ rewardGold: 650, rewardBadge, role: 'boss' }, false).rewardMasterball).toBe(1)
    expect(trainerRewards({ rewardGold: 650, rewardBadge, role: 'boss' }, true).rewardMasterball).toBe(0)
    expect(trainerRewards({ rewardGold: 180, role: 'trainer' }, false).rewardMasterball).toBe(0)
  })

  it('rövanşta ödülün %10 unu verir', () => {
    expect(trainerGold(100, false)).toBe(100)
    expect(trainerGold(100, true)).toBe(10)
  })

  it('vahşi altını seviyeyle artar', () => {
    const low = wildGold(mon('pikachu', 5), 5)
    const high = wildGold(mon('pikachu', 40), 40)
    expect(low).toBeGreaterThan(0)
    expect(high).toBeGreaterThan(low)
  })
})

describe('Kamp ve yenilgi', () => {
  it('ücretsiz iyileştirme PP doldurur, kalkan onarımını ayrıca hesaplar', () => {
    const member = { ...mon(), itemConsumed: true, currentHp: 0, fainted: true, shield: 0, brokenTurns: 1, shieldBreaks: 2 }
    member.moves[0].pp = 0
    const healed = healAtCamp(member)
    expect(healed).toMatchObject({ currentHp: member.maxHp, fainted: false, shield: 0, brokenTurns: 1 })
    expect(healed.itemConsumed).toBe(false)
    expect(healed.moves[0].pp).toBe(healed.moves[0].maxPp)
    expect(shieldRepairCost([{ ...healed, shield: 2 }])).toBe(120)
    expect([3, 2, 1, 0].map(shield => individualRepairCost({ ...healed, shield }))).toEqual([0, 40, 80, 120])
    expect(shieldRepairCost([healed, healed])).toBe(240)
    const repaired = restoreShield(healed)
    expect(repaired).toMatchObject({ shield: member.maxShield, brokenTurns: 0, shieldBreaks: 2 })
    expect(shieldRepairCost([repaired])).toBe(0)
    expect([0, 9, 405, 2000].map(g => defeatPenalty(g, 1))).toEqual([0, 9, 32, 160])
  })
})
