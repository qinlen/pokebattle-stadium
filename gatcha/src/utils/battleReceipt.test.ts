import { describe, expect, it, vi } from 'vitest'
import { createPokemonAtLevel } from '../data/fullPokedexDb'
import { healedHp } from '../data/shop'
import { calculateCatchChance } from './battleEngine'
import {
  BATTLE_DROP_TABLE,
  battleDrop,
  battleReceipt,
  compactBattleReceipt,
  dropLevelGapMultiplier,
  formatDropPercent,
  getBattleDropTable,
  resolveDropAttackerLevel,
  wildDrop,
  type BattleDropContext,
  type WildDrop,
} from './battleReceipt'
import { INITIAL_INVENTORY } from './saveSchema'

describe('Çanta ve savaş sonucu', () => {
  it('tam HP ve kalkan dahil son yakalama olasılığını sınırlar', () => {
    const mon = createPokemonAtLevel('charmander', 5)
    mon.encounterTier = 'Common'
    const odds = () => (['pokeball', 'greatball', 'ultraball', 'masterball'] as const)
      .map(ball => calculateCatchChance(mon, ball))
    expect(odds()).toEqual([54, 86, 98, 100])
    mon.brokenTurns = 1
    expect(odds()).toEqual([79, 98, 98, 100])
    mon.encounterTier = 'Legendary'
    mon.status = 'BRN'
    expect(odds()).toEqual([51, 57, 65, 100])
    mon.currentHp = 1
    expect(odds()[0]).toBeGreaterThan(51)
  })

  it('yalnız geçerli hedefi iyileştirir ve HP sınırını aşmaz', () => {
    const mon = { currentHp: 17, maxHp: 21, fainted: false }
    expect(healedHp(mon, 'potion')).toBe(21)
    expect(healedHp(mon, 'revive')).toBe(17)
    const down = { ...mon, currentHp: 0, fainted: true }
    expect(healedHp(down, 'hyperPotion')).toBe(0)
    expect(healedHp(down, 'revive')).toBe(10)
  })

  it('tüm savaş türlerinde tek zar kullanır ve kapalıysa zar atmaz', () => {
    const random = vi.fn(() => 0)
    expect(battleDrop('wild', false, random)).toBeNull()
    expect(battleDrop('npc', false, random)).toBeNull()
    expect(battleDrop('boss', false, random)).toBeNull()
    expect(random).not.toHaveBeenCalled()

    // Vahşi: toplam %47 (toplar %13 · altın %7,6)
    expect(wildDrop('wild', true, () => 0)).toBe('pokeball')
    expect(wildDrop('wild', true, () => 0.08)).toBe('greatball')
    expect(wildDrop('wild', true, () => 0.115)).toBe('ultraball')
    expect(wildDrop('wild', true, () => 0.13)).toBe('potion')
    expect(wildDrop('wild', true, () => 0.16)).toBe('superPotion')
    expect(wildDrop('wild', true, () => 0.175)).toBe('revive')
    expect(wildDrop('wild', true, () => 0.18)).toBe('xpCandyS')
    expect(wildDrop('wild', true, () => 0.29)).toBe('xpCandyM')
    expect(wildDrop('wild', true, () => 0.33)).toBe('xpCandyL')
    expect(wildDrop('wild', true, () => 0.34)).toBe('summonShard')
    expect(wildDrop('wild', true, () => 0.39)).toBe('summonOrb')
    expect(wildDrop('wild', true, () => 0.394)).toBe('goldS')
    expect(wildDrop('wild', true, () => 0.444)).toBe('goldM')
    expect(wildDrop('wild', true, () => 0.464)).toBe('goldL')
    expect(wildDrop('wild', true, () => 0.47)).toBeNull()

    // Sunak vahşi: toplam %67 (toplar %14 · altın %10,5)
    expect(battleDrop('wild', true, () => 0.45, { fromShrine: true })).toBe('summonShard')
    expect(battleDrop('wild', true, () => 0.55, { fromShrine: true })).toBe('summonOrb')
    expect(battleDrop('wild', true, () => 0.565, { fromShrine: true })).toBe('goldS')
    expect(battleDrop('wild', true, () => 0.62, { fromShrine: true })).toBe('goldM')
    expect(battleDrop('wild', true, () => 0.655, { fromShrine: true })).toBe('goldL')
    expect(battleDrop('wild', true, () => 0.67, { fromShrine: true })).toBeNull()

    // Eğitmen (npc): toplam %83 (toplar %16 · altın %13)
    expect(wildDrop('npc', true, () => 0.56)).toBe('summonShard')
    expect(wildDrop('npc', true, () => 0.68)).toBe('summonOrb')
    expect(wildDrop('npc', true, () => 0.70)).toBe('goldS')
    expect(wildDrop('npc', true, () => 0.76)).toBe('goldM')
    expect(wildDrop('npc', true, () => 0.805)).toBe('goldL')
    expect(wildDrop('npc', true, () => 0.83)).toBeNull()

    // Salon lideri (boss): toplam %100 (toplar %12 · altın %8)
    expect(wildDrop('boss', true, () => 0.67)).toBe('summonShard')
    expect(wildDrop('boss', true, () => 0.87)).toBe('summonOrb')
    expect(wildDrop('boss', true, () => 0.92)).toBe('goldM')
    expect(wildDrop('boss', true, () => 0.97)).toBe('goldL')
    expect(wildDrop('boss', true, () => 0.9999)).toBe('goldL')

    expect(formatDropPercent(0.025)).toBe('%2,5')
    expect(formatDropPercent(0.47)).toBe('%47')
  })

  it('100 bin eşit aralıklı zarda tüm savaş türlerinin düşüş sayılarını doğrular', () => {
    const run = (kind: 'wild' | 'npc' | 'boss', fromShrine = false) => {
      const count: Partial<Record<WildDrop, number>> = {}
      for (let i = 0; i < 100000; i++) {
        const item = battleDrop(kind, true, () => i / 100000, { fromShrine })
        if (item) count[item] = (count[item] ?? 0) + 1
      }
      return count
    }

    expect(run('wild')).toEqual({
      pokeball: 8000,
      greatball: 3500,
      ultraball: 1500,
      potion: 3000,
      superPotion: 1500,
      revive: 500,
      xpCandyS: 11000,
      xpCandyM: 4000,
      xpCandyL: 1000,
      summonShard: 5000,
      summonOrb: 400,
      goldS: 5000,
      goldM: 2000,
      goldL: 600,
    })
    expect(run('wild', true)).toEqual({
      pokeball: 3000,
      greatball: 7000,
      ultraball: 4000,
      superPotion: 3500,
      hyperPotion: 1500,
      revive: 1000,
      xpCandyS: 14000,
      xpCandyM: 8000,
      xpCandyL: 3000,
      summonShard: 10000,
      summonOrb: 1500,
      goldS: 5500,
      goldM: 3500,
      goldL: 1500,
    })
    expect(run('npc')).toEqual({
      pokeball: 3000,
      greatball: 8000,
      ultraball: 5000,
      superPotion: 4000,
      hyperPotion: 2500,
      revive: 1500,
      xpCandyS: 18000,
      xpCandyM: 10000,
      xpCandyL: 4000,
      summonShard: 12000,
      summonOrb: 2000,
      goldS: 6000,
      goldM: 4500,
      goldL: 2500,
    })
    expect(run('boss')).toEqual({
      greatball: 4000,
      ultraball: 8000,
      hyperPotion: 4000,
      revive: 3000,
      xpCandyS: 18000,
      xpCandyM: 18000,
      xpCandyL: 12000,
      summonShard: 20000,
      summonOrb: 5000,
      goldM: 5000,
      goldL: 3000,
    })

    // Tek doğruluk kaynağı toplamları 1'i aşmamalı (kayan nokta kaymasını yuvarla)
    for (const table of Object.values(BATTLE_DROP_TABLE)) {
      const sum = Math.round(table.reduce((acc, entry) => acc + entry.chance, 0) * 1_000_000) / 1_000_000
      expect(sum).toBeGreaterThan(0)
      expect(sum).toBeLessThanOrEqual(1)
    }
  })

  it('seviye farkı çarpanını kademeli uygular ve yedek Pokémon cezaya yol açmaz', () => {
    expect(dropLevelGapMultiplier(undefined, 10)).toBe(1)
    expect(dropLevelGapMultiplier(10, undefined)).toBe(1)
    expect(dropLevelGapMultiplier(5, 10)).toBe(1)
    expect(dropLevelGapMultiplier(10, 10)).toBe(1)
    expect(dropLevelGapMultiplier(13, 10)).toBe(1)
    expect(dropLevelGapMultiplier(14, 10)).toBe(0.75)
    expect(dropLevelGapMultiplier(16, 10)).toBe(0.75)
    expect(dropLevelGapMultiplier(17, 10)).toBe(0.5)
    expect(dropLevelGapMultiplier(19, 10)).toBe(0.5)
    expect(dropLevelGapMultiplier(20, 10)).toBe(0.25)
    expect(dropLevelGapMultiplier(23, 10)).toBe(0.25)
    expect(dropLevelGapMultiplier(24, 10)).toBe(0.1)
    expect(dropLevelGapMultiplier(50, 10)).toBe(0.1)

    const team = [
      { uid: 'a', level: 5 },
      { uid: 'b', level: 30 },
      { uid: 'c', level: 50 },
    ]
    // Yalnızca Lv.5 savaşa girerse yedekteki Lv.50 sayılmaz.
    expect(resolveDropAttackerLevel(team, new Set(['a']), 'a')).toBe(5)
    // Lv.30 zayıflatıp Lv.5 son vuruş yapsa bile en yüksek katılımcı (30) baz alınır.
    expect(resolveDropAttackerLevel(team, new Set(['a', 'b']), 'a')).toBe(30)
    // activeUid participants içinde olmasa bile dahil edilir.
    expect(resolveDropAttackerLevel(team, new Set(['a']), 'c')).toBe(50)
  })

  it('bölge ilerlemesine göre üst kademe ganimetleri kademeli açar ve oranları sınırlar', () => {
    const contexts: BattleDropContext[] = ['wild', 'shrine', 'npc', 'boss']
    const r1Locked: WildDrop[] = [
      'greatball',
      'ultraball',
      'superPotion',
      'hyperPotion',
      'revive',
      'xpCandyM',
      'xpCandyL',
      'summonOrb',
      'goldM',
      'goldL',
    ]
    const r2Locked: WildDrop[] = ['ultraball', 'hyperPotion', 'xpCandyL', 'summonOrb', 'goldL']
    const r2Unlocked: WildDrop[] = ['greatball', 'superPotion', 'revive', 'xpCandyM', 'goldM']

    for (const ctx of contexts) {
      const r1 = getBattleDropTable(ctx, { regionOrder: 1 })
      const r1Items = r1.map(entry => entry.item)
      for (const item of r1Locked) expect(r1Items).not.toContain(item)
      expect(r1Items).toContain('xpCandyS')
      if (ctx === 'wild') {
        const candyS = r1.find(entry => entry.item === 'xpCandyS')?.chance ?? 0
        expect(candyS).toBeLessThanOrEqual(0.06)
      }

      const baseItems = new Set(BATTLE_DROP_TABLE[ctx].map(entry => entry.item))
      const r2Items = getBattleDropTable(ctx, { regionOrder: 2 }).map(entry => entry.item)
      for (const item of r2Locked) expect(r2Items).not.toContain(item)
      for (const item of r2Unlocked) {
        if (baseItems.has(item)) expect(r2Items).toContain(item)
      }

      const r3Items = getBattleDropTable(ctx, { regionOrder: 3 }).map(entry => entry.item)
      for (const item of r2Locked) {
        if (baseItems.has(item)) expect(r3Items).toContain(item)
      }

      expect(getBattleDropTable(ctx, { regionOrder: 6 })).toEqual(BATTLE_DROP_TABLE[ctx])

      let prevTotal = 0
      for (let order = 1; order <= 6; order++) {
        const table = getBattleDropTable(ctx, { regionOrder: order })
        for (const entry of table) expect(entry.chance).toBeGreaterThan(0)
        const total = Math.round(table.reduce((sum, entry) => sum + entry.chance, 0) * 1_000_000) / 1_000_000
        expect(total).toBeGreaterThan(0)
        expect(total).toBeLessThanOrEqual(1)
        if (ctx === 'boss') {
          expect(total).toBe(1)
        } else {
          expect(total).toBeGreaterThanOrEqual(prevTotal)
          prevTotal = total
        }
      }
    }
  })

  it('100 bin zarda Bölge 1 kilidini ve seviye farkı cezasını doğrular', () => {
    const rollAll = (kind: 'wild' | 'boss', options: Parameters<typeof battleDrop>[3]) => {
      const counts: Partial<Record<WildDrop, number>> = {}
      let total = 0
      for (let i = 0; i < 100000; i++) {
        const item = battleDrop(kind, true, () => i / 100000, options)
        if (item) {
          counts[item] = (counts[item] ?? 0) + 1
          total++
        }
      }
      return { counts, total }
    }

    const r1Wild = rollAll('wild', { regionOrder: 1 })
    expect(r1Wild.counts.xpCandyM ?? 0).toBe(0)
    expect(r1Wild.counts.xpCandyL ?? 0).toBe(0)
    expect(r1Wild.counts.ultraball ?? 0).toBe(0)
    expect(r1Wild.counts.summonOrb ?? 0).toBe(0)
    expect(r1Wild.counts.xpCandyS ?? 0).toBeGreaterThan(0)
    expect(r1Wild.total).toBeLessThan(47000)

    const r3Normal = rollAll('wild', { regionOrder: 3, attackerLevel: 22, foeLevel: 20 })
    const r3Overleveled = rollAll('wild', { regionOrder: 3, attackerLevel: 40, foeLevel: 20 })
    expect(r3Overleveled.total).toBeGreaterThan(0)
    expect(Math.abs(r3Overleveled.total - r3Normal.total * 0.1)).toBeLessThan(20)

    const r3BossOverleveled = rollAll('boss', { regionOrder: 3, attackerLevel: 40, foeLevel: 20 })
    expect(Math.abs(r3BossOverleveled.total - 10000)).toBeLessThan(20)
  })

  it("aynı topun harcamasını ve düşüşünü birlikte sayar, PP'yi kimliğe göre izler", () => {
    const mon = createPokemonAtLevel('charmander', 5)
    const after = structuredClone(mon)
    after.moves[0].pp--
    const result = battleReceipt(INITIAL_INVENTORY, { pokeball: 2, potion: 1 }, [mon], [after], 'pokeball')
    expect(result).toBe('Poké Ball −2 +1 · Çantada 7 · Potion −1 · Çantada 4 · Charmander −1 PP')
    expect(battleReceipt(INITIAL_INVENTORY, {}, [mon], [mon], 'summonShard')).toBe('Çağırma Parçası +1 · Çantada 1')
    expect(battleReceipt(INITIAL_INVENTORY, {}, [mon], [mon], 'summonOrb')).toBe('Özel Çağırma Küresi +1 · Çantada 1')
    expect(battleReceipt(INITIAL_INVENTORY, {}, [mon], [mon], 'goldL')).toBe('Altın Hazinesi +750 Altın')
    expect(battleReceipt(INITIAL_INVENTORY, {}, [mon], [mon])).toBe('')

    const compact = compactBattleReceipt(INITIAL_INVENTORY, { superPotion: 1 }, [mon], [after])
    expect(compact).toBe('Super Potion −1 (1) · Charmander −1 PP')
    expect(compactBattleReceipt(INITIAL_INVENTORY, {}, [mon], [mon])).toBe('')
  })
})
