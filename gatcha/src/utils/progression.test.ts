import { describe, expect, it } from 'vitest'
import { createPokemonAtLevel, XP_CURVE, xpNeededForLevel } from '../data/fullPokedexDb'
import { levelAfterBattle, restoreProgression, trainerGold, trainerRewards, wildGold, benchShareFor, BENCH_SHARE, BENCH_SHARE_BADGES, difficulty } from './progression'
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

describe('xpNeededForLevel', () => {
  it('eğri tablosunu sabitler', () => {
    expect(xpNeededForLevel(5)).toBe(86)
    expect(xpNeededForLevel(20)).toBe(300)
    expect(xpNeededForLevel(50)).toBe(1065)
    expect(xpNeededForLevel(90)).toBe(2785)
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
      expect(XP_CURVE[level]).toBe(Math.round(40 + 8 * level + 0.25 * level ** 2))
      expect(xpNeededForLevel(level)).toBe(XP_CURVE[level])
    }
    expect(XP_CURVE[100]).toBe(0)
  })
})

describe('difficulty', () => {
  it('geride kalan oyuncuya alt sınırın altına düşmeyen XP verir', () => {
    expect(difficulty(22, 30)).toBeCloseTo(0.35, 5)
    expect(difficulty(20, 40)).toBeCloseTo(0.35, 5)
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

  it('savaş sonunda geçici durumları sıfırlar', () => {
    const dirty = {
      ...mon(),
      stages: { atk: 2, def: -1, spa: 1, spd: 0, spe: 3 },
      brokenTurns: 2,
      awakened: true,
    }
    const result = levelAfterBattle(dirty, [mon('pikachu', 10)], wildContext, true, false)
    expect(result.pokemon.stages).toEqual({ atk: 0, def: 0, spa: 0, spd: 0, spe: 0 })
    expect(result.pokemon.brokenTurns).toBe(0)
    expect(result.pokemon.awakened).toBe(false)
    expect(result.pokemon.shield).toBe(result.pokemon.maxShield)
  })

  it('boss savaşı vahşi savaştan çok XP verir', () => {
    const foes = [mon('pikachu', 10)]
    const wild = levelAfterBattle(mon(), foes, wildContext, true, false)
    const boss = levelAfterBattle(mon(), foes, { ...wildContext, kind: 'boss' }, true, false)
    expect(boss.gained).toBeGreaterThan(wild.gained)
  })
})

describe('benchShareFor', () => {
  it('üç rozetten önce yedek payı 0.75', () => {
    expect(BENCH_SHARE).toBe(0.75)
    expect(BENCH_SHARE_BADGES).toBe(3)
    expect(benchShareFor(0)).toBe(0.75)
    expect(benchShareFor(2)).toBe(0.75)
  })

  it('üç rozetten sonra tam pay verir', () => {
    expect(benchShareFor(3)).toBe(1)
    expect(benchShareFor(5)).toBe(1)
  })
})

describe('levelAfterBattle yedek payı', () => {
  const foes = [mon('pikachu', 10)]

  it('varsayılan pay yarım', () => {
    const active = levelAfterBattle(mon(), foes, wildContext, true, false)
    const bench = levelAfterBattle(mon(), foes, wildContext, false, false)
    expect(Math.abs(bench.gained - active.gained / 2)).toBeLessThanOrEqual(1)
  })

  it('0.75 pay yedek üyeye daha çok XP verir', () => {
    const half = levelAfterBattle(mon(), foes, wildContext, false, false, 0.5)
    const share = levelAfterBattle(mon(), foes, wildContext, false, false, benchShareFor(0))
    expect(share.gained).toBeGreaterThan(half.gained)
  })

  it('tam pay yedek üyeyi sahaya girenle eşitler', () => {
    const active = levelAfterBattle(mon(), foes, wildContext, true, false)
    const bench = levelAfterBattle(mon(), foes, wildContext, false, false, benchShareFor(3))
    expect(bench.gained).toBe(active.gained)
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
    expect(trainerRewards(npc, true)).toEqual({ rewardGold: 98, rewardBadge: undefined, rewardShards: 0, rewardCrystals: 0, rewardMasterball: 0 })
  })

  it('Master Ball yalnız patronun ilk zaferinde verilir', () => {
    const rewardBadge = { id: 'meadow-badge', name: 'Meadow Badge', regionName: 'Verdant Meadow', color: '#64c' }
    expect(trainerRewards({ rewardGold: 650, rewardBadge, role: 'boss' }, false).rewardMasterball).toBe(1)
    expect(trainerRewards({ rewardGold: 650, rewardBadge, role: 'boss' }, true).rewardMasterball).toBe(0)
    expect(trainerRewards({ rewardGold: 180, role: 'trainer' }, false).rewardMasterball).toBe(0)
  })

  it('rövanşta ödülün %15 ini verir', () => {
    expect(trainerGold(100, false)).toBe(100)
    expect(trainerGold(100, true)).toBe(15)
  })

  it('vahşi altını seviyeyle artar', () => {
    const low = wildGold(mon('pikachu', 5), 5)
    const high = wildGold(mon('pikachu', 40), 40)
    expect(low).toBeGreaterThan(0)
    expect(high).toBeGreaterThan(low)
  })
})
