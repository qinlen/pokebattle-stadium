import { describe, expect, it, vi } from 'vitest'
import { activity, encountersFor } from '../data/encounters'
import { WORLD_REGIONS } from '../data/worldMaps'
import { speciesShare } from './gacha'
import { hash32 } from './individuality'
import { buildGachaPool, speciesTier } from './gachaPool'
import { traceBoost, traceRates, traceTargets, traceTierIndex } from './traceTargets'
import { addGift, extraIvChance, farewellGift, restoreTraces, spendTrace, SUPPORT_SALES, traceIvs } from './traceHunt'
import { planTrail } from './trail'
import { mapInteractions } from '../components/overworld/interactions'

describe('Veda izleri', () => {
  it('ikinci IV çekilişi şansı salınan IV ile artar, eski izler bonus almaz', () => {
    const gift = { speciesId: 'pidgey', stat: 'spe' } as const
    expect([undefined, 0, 50, 80, 95, 100, 101].map(ivPercent => extraIvChance({ ...gift, ivPercent })))
      .toEqual([0, 0, 0.25, 0.64, 0.9025, 1, 0])
  })

  it('en fazla bir kez dener, 31 garantisini iki sete de uygulayıp toplamı yüksek olanı seçer', () => {
    const gift = { speciesId: 'pidgey', stat: 'spe', ivPercent: 50 } as const
    const first = { hp: 10, atk: 20, def: 10, spa: 20, spd: 10, spe: 31 }
    const second = { hp: 20, atk: 15, def: 20, spa: 15, spd: 10, spe: 0 }
    const retry = vi.fn(() => second)
    expect(traceIvs(gift, first, retry, () => 0.25)).toEqual(first)
    expect(retry).not.toHaveBeenCalled()
    expect(traceIvs(gift, first, retry, () => 0.249)).toEqual({ ...second, spe: 31 })
    expect(retry).toHaveBeenCalledTimes(1)
    expect(second.spe).toBe(0)
  })

  it('kusursuz izde bile ikinci çekiliş ilk sonucu düşürmez', () => {
    const first = { hp: 22, atk: 31, def: 31, spa: 23, spd: 21, spe: 31 }
    const retry = vi.fn(() => ({ ...first, hp: 21, spd: 31 }))
    const gift = { speciesId: 'pikachu', stat: 'spd', ivPercent: 100 } as const
    expect(traceIvs(gift, first, retry, () => 0.9999)).toEqual({ ...first, spd: 31 })
    expect(retry).toHaveBeenCalledTimes(1)
  })

  it('numaralı adımları etkileşim noktalarının üzerine koymaz', () => {
    for (const region of WORLD_REGIONS) {
      const avoid = mapInteractions(region)
      const route = planTrail(region, region.spawn, { avoid, rand: () => 0.4, length: 4 })
      expect(route?.steps.length).toBeGreaterThanOrEqual(2)
      for (const point of route!.steps) {
        expect(avoid.some(p => p.x === point.x && p.y === point.y)).toBe(false)
      }
    }
  })

  it('en güçlü IV’yi saklar ve aynı izleri biriktirir', () => {
    const gift = farewellGift({ uid: '1', speciesId: 'pidgey', ivs: { hp: 4, atk: 1, def: 0, spa: 8, spd: 2, spe: 24 } })
    expect(gift.stat).toBe('spe')
    const stock = addGift(addGift(restoreTraces(), gift), gift)
    expect(stock.gifts).toEqual([{ ...gift, count: 2 }])
    const next = spendTrace(stock, { gift, supported: false })!
    expect(next.gifts[0].count).toBe(1)
    expect(next.trips).toBe(1)
    expect(spendTrace(next, { gift, supported: true })).toBeNull()
    expect(spendTrace(next, { gift: { ...gift, stat: 'hp' }, supported: false })).toBeNull()
  })

  it('desteği tek başına veya izle kullanır, artan satışı taşır', () => {
    const gift = { speciesId: 'pidgey', stat: 'hp' } as const
    const stock = addGift({ ...restoreTraces(), sales: SUPPORT_SALES * 2 + 35 }, gift)
    const first = spendTrace(stock, { supported: true })!
    expect(first.gifts).toEqual(stock.gifts)
    const second = spendTrace(first, { gift, supported: true })!
    expect(second).toEqual({ gifts: [], sales: 35, trips: 2 })
    expect(spendTrace(second, { supported: true })).toBeNull()
    expect(spendTrace(second, { gift, supported: false })).toBeNull()
    expect(spendTrace(second, { supported: false })).toBeNull()
  })

  it('normal ve destekli kartlar için temel oranları ve kademe sınırlarını uygular', () => {
    for (const supported of [false, true]) {
      const rates = traceRates(supported)
      expect(rates).toEqual(supported ? [0, 25, 55, 18, 2] : [45, 35, 16, 3.8, 0.2])
      const counts = [0, 0, 0, 0, 0]
      for (let i = 0; i < 1000; i++) counts[traceTierIndex(rates, (i + 0.5) / 1000)]++
      expect(counts).toEqual(rates.map(percent => percent * 10))
    }
  })

  it('nadirlik ve IV birbirinden bağımsız katkı sağlar, her çekilişte toplam %100 kalır', () => {
    const gift = { speciesId: 'pidgey', stat: 'spe', ivPercent: 50 } as const
    expect(traceBoost(gift)).toBe(5)
    expect(traceBoost({ ...gift, speciesId: 'snorlax' })).toBe(9)
    expect(traceBoost({ ...gift, ivPercent: 90 })).toBe(9)
    const best = { ...gift, speciesId: 'mewtwo', ivPercent: 100 }
    expect(traceBoost(best)).toBe(20)
    expect(traceRates(false, best)).toEqual([36, 37, 19.8, 6.24, 0.96])
    expect(traceRates(true, best)).toEqual([0, 20, 49, 25.4, 5.6])
    for (const supported of [false, true]) {
      expect(traceRates(supported, gift).reduce((sum, v) => sum + v, 0)).toBeCloseTo(100)
    }
  })

  it('her bölgede ve vakitte desteği yalnız üçüncü kartta kullanır, türün çağırma kademesini korur', () => {
    for (const region of WORLD_REGIONS) {
      for (const period of ['day', 'night'] as const) {
        const local = new Set(encountersFor(region, period).map(row => row.mon.speciesId))
        const gift = { speciesId: 'caterpie', stat: 'spe' } as const
        for (const seed of [3, 7, 11, 25, 51, 99]) {
          const normal = traceTargets(region, period, {}, gift, false, seed)
          const targets = traceTargets(region, period, {}, gift, true, seed)
          expect(targets.slice(0, 2)).toEqual(normal)
          expect(targets.map(t => t.supported)).toEqual([false, false, true])
          expect(new Set(targets.map(row => row.mon.speciesId)).size).toBe(3)
          expect(targets[2].tier).not.toBe('Common')
          for (const { mon, tier, share } of targets) {
            expect(tier).toBe(speciesTier(mon.speciesId))
            expect([period, 'both']).toContain(activity(mon.speciesId))
            expect(local.has(mon.speciesId) || mon.types.some(t => region.preferredTypes.includes(t))).toBe(true)
            expect(share > 0 && share < 1).toBe(true)
          }
        }
      }
    }
  })

  it('aynı kademede çağırma ağırlığını hem çekilişte hem görünme oranında kullanır', () => {
    const region = WORLD_REGIONS[5]
    const local = new Set(encountersFor(region, 'day').map(row => row.mon.speciesId))
    const pool = buildGachaPool().filter(row => row.rarity === 'Legendary' && local.has(row.speciesId))
    const found = new Map<string, number>()
    for (let trips = 0; trips < 2000 && found.size < pool.length; trips++) {
      const [row] = traceTargets(region, 'day', {}, undefined, true, hash32(`test-iz-179:${trips}`))
      expect(row.supported).toBe(true)
      if (row.tier !== 'Legendary') continue
      expect(row.chance).toBeCloseTo(row.share * 2)
      found.set(row.mon.speciesId, row.share)
    }
    for (const entry of pool) expect(found.get(entry.speciesId)).toBeCloseTo(speciesShare(pool, entry))
    expect(found.get('arceus')!).toBeLessThan(found.get('rayquaza')!)
  })

  it('nadir normal kart market hakkı istemez, destekli efsanevi ise desteği harcar', () => {
    const gift = { speciesId: 'bulbasaur', stat: 'spe', ivPercent: 33 } as const
    const targets = traceTargets(WORLD_REGIONS[0], 'day', {}, gift, true, hash32('test-iz-179:0'))
    expect(targets[0].tier).toBe('Rare')
    expect(targets[2].tier).toBe('Legendary')
    expect(targets[2].share).toBeLessThan(1)
    const stock = addGift({ ...restoreTraces(), sales: 525 }, gift)
    expect(spendTrace(stock, { gift, supported: targets[0].supported })?.sales).toBe(525)
    expect(spendTrace(stock, { gift, supported: targets[2].supported })?.sales).toBe(25)
  })

  it('ilk hedefte ortak tipe, ikincide henüz yakalanmamış türe öncelik verir', () => {
    const region = WORLD_REGIONS[0]
    const caught = Object.fromEntries(encountersFor(region, 'day').map(row => [row.mon.speciesId, 'caught' as const]))
    const dex = { ...caught, pidgey: 'seen' as const }
    const gift = { speciesId: 'caterpie', stat: 'spe' } as const
    const [first, second] = traceTargets(region, 'day', dex, gift, false, 3)
    expect(first.mon.types).toContain('Bug')
    expect(second.mon.speciesId).toBe('pidgey')
    expect(traceTargets(region, 'day', caught, gift, false, 3)).toHaveLength(2)
  })

  it('aynı seçimleri korur, yeni tohumla çeşitlendirir ve hak yoksa hedef üretmez', () => {
    const region = WORLD_REGIONS[0]
    const choices = (seed: number) => traceTargets(region, 'day', {}, { speciesId: 'pidgey', stat: 'hp' }, true, seed).map(row => row.mon.speciesId)
    expect(choices(5)).toEqual(choices(5))
    expect(choices(5)).not.toEqual(choices(6))
    expect(traceTargets(region, 'day', {}, undefined, false, 5)).toEqual([])
  })
})
