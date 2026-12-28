import { describe, expect, it } from 'vitest'
import { isAlternateFormId } from '../data/pokemonData'
import { CRYSTAL_SHINY_ODDS, ORB_SHINY_ODDS, SHINY_ODDS, SHRINE_SHINY_ODDS, rollWildIndividual } from '../data/encounters'
import { WORLD_REGIONS } from '../data/worldMaps'
import { vi } from 'vitest'
import { rarityOdds, rollGacha, speciesShare } from './gacha'
import { ivTail, ivThreshold, rollWildIvs, ivQuality, summonIvBands, crystalIvBands, orbIvBands, summonIvChance, rollSummonIvs } from './pokemonStats'
import { findPokedexTemplate } from '../data/fullPokedexDb'
import { buildGachaPool, createSummon } from './gachaPool'

describe('buildGachaPool', () => {
  const pool = buildGachaPool()

  it('her çağırmada Shiny sınırını ayrı uygular ve istatistikleri bonuslu IV ile hesaplar', () => {
    const rng = vi.spyOn(Math, 'random').mockReturnValue(0.2)
    try {
      const draws = Array.from({ length: 10 }, (_, i) => {
        rng.mockReturnValueOnce(i === 0 || i === 8 ? 1 / SHINY_ODDS - Number.EPSILON : 1 / SHINY_ODDS)
        return createSummon('pikachu', 50, 'Sunak')
      })
      expect(draws.map(m => m.shiny)).toEqual([true, false, false, false, false, false, false, false, true, false])
      for (const mon of [draws[0], draws[8]]) {
        expect(ivQuality(mon.ivs).perfect).toBeGreaterThanOrEqual(3)
        expect(Math.min(...Object.values(mon.ivs!))).toBeGreaterThanOrEqual(21)
        expect(mon.ivs!.spe).toBe(31)
        expect(mon.maxHp).toBeGreaterThan(draws[1].maxHp)
        expect(mon.currentHp).toBe(mon.maxHp)
      }
    } finally { rng.mockRestore() }
  })

  it('efsanevi dahil her çağırma kendi IV değerlerini üretir', () => {
    const rng = vi.spyOn(Math, 'random')
    try {
      for (const rarity of ['Common', 'Rare', 'Legendary']) {
        const id = pool.find(m => m.rarity === rarity)!.speciesId
        rng.mockReturnValue(0.15)
        const low = createSummon(id, 20, 'Verdant Meadow')
        rng.mockReturnValue(0.75)
        const high = createSummon(id, 20, 'Verdant Meadow')
        expect(low.ivs!.hp).toBeLessThan(high.ivs!.hp)
        expect(low.maxHp).toBeLessThan(high.maxHp)
      }
    } finally { rng.mockRestore() }
  })

  it('üst kademede ortalama bir tür daha seyrek gelir', () => {
    let previous = 1
    for (const row of rarityOdds()) {
      const individual = row.percent / 100 / pool.filter(m => m.rarity === row.rarity).length
      expect(individual).toBeGreaterThan(0)
      expect(individual).toBeLessThan(previous)
      previous = individual
    }
    expect(pool.find(m => m.speciesId === 'pikachu')?.rarity).toBe('Epic')
    expect(pool.find(m => m.speciesId === 'dragonite')?.rarity).toBe('Epic')
    expect(pool.find(m => m.speciesId === 'mew')?.rarity).toBe('Legendary')
  })

  it('her kademe kendi payını dağıtır, Arceus normal ve garantili çekilişlerde Celebi’den daha nadirdir', () => {
    for (const row of rarityOdds()) {
      const entries = pool.filter(m => m.rarity === row.rarity)
      expect(entries.reduce((sum, m) => sum + speciesShare(entries, m), 0)).toBeCloseTo(1, 12)
    }
    const pair = ['arceus', 'celebi'].map(id => pool.find(m => m.speciesId === id)!)
    expect(pair.every(m => m.rarity === 'Legendary')).toBe(true)
    const share = speciesShare(pair, pair[0])
    expect(share).toBeLessThan(0.5)
    for (const pity of [0, 79]) {
      const draw = (r: number) => rollGacha(pair, { pity, pulls: pity }, () => r).pick
      expect(draw(share - 1e-8)).toBe(pair[0])
      expect(draw(share + 1e-8)).toBe(pair[1])
    }
  })

  it('her kademe korunur, düşük IV seyrektir ve %60 üstünde şans azalır', () => {
    expect(summonIvChance(0)).toBe(1)
    for (const row of rarityOdds()) {
      let previous = Infinity
      let sum = 0
      for (let i = 0; i <= 100; i++) {
        const chance = row.percent * summonIvChance(i, i)
        expect(chance).toBeGreaterThan(0)
        if (i > 60) expect(chance).toBeLessThan(previous)
        previous = chance
        sum += chance
      }
      expect(sum).toBeCloseTo(row.percent, 12)
    }
    expect(summonIvChance(0, 19)).toBe(0.01)
    expect(summonIvChance(0, 39)).toBe(0.06)
    expect(summonIvChance(80)).toBe(0.16)
    expect(summonIvChance(90)).toBe(0.05)
    expect(summonIvChance(100)).toBe(0.001)
  })

  it('çekilen IV aralıkları ile sunak tablosu aynı sınırları kullanır', () => {
    const rng = vi.spyOn(Math, 'random')
    try {
      let start = 0
      for (const { min, max, percent } of summonIvBands) {
        expect(summonIvChance(min, max)).toBeCloseTo(percent / 100, 12)
        for (const [r, expected] of [[start + 0.000001, min], [start + percent / 100 - 0.000001, max]]) {
          rng.mockReturnValueOnce(r).mockReturnValue(0.52)
          const ivs = rollSummonIvs()
          expect(ivQuality(ivs).percent).toBe(expected)
          expect(Object.values(ivs).every(v => v >= 0 && v <= 31)).toBe(true)
        }
        start += percent / 100
      }
    } finally { rng.mockRestore() }
  })

  it('kristal çağırma daha yüksek IV, daha yüksek Shiny ve daha güçlü tür dağılımı sunar', () => {
    expect(summonIvChance(0, 19, 'crystal')).toBe(0)
    expect(summonIvChance(80, 100, 'crystal')).toBeGreaterThan(summonIvChance(80, 100, 'gold'))
    expect(summonIvChance(90, 100, 'crystal')).toBeGreaterThan(summonIvChance(90, 100, 'gold'))
    expect(crystalIvBands.reduce((sum, band) => sum + band.percent, 0)).toBeCloseTo(100, 12)
    for (const { min, max, percent } of crystalIvBands) {
      expect(summonIvChance(min, max, 'crystal')).toBeCloseTo(percent / 100, 12)
    }
    const pair = ['arceus', 'celebi'].map(id => pool.find(m => m.speciesId === id)!)
    expect(speciesShare(pair, pair[0], 'crystal')).toBeLessThan(speciesShare(pair, pair[0], 'gold'))
    const legends = pool.filter(m => m.rarity === 'Legendary')
    const goldLegend = rarityOdds('gold').find(row => row.rarity === 'Legendary')!.percent / 100
    const crystalLegend = rarityOdds('crystal').find(row => row.rarity === 'Legendary')!.percent / 100
    for (const mon of legends) {
      expect(crystalLegend * speciesShare(legends, mon, 'crystal')).toBeGreaterThan(goldLegend * speciesShare(legends, mon, 'gold'))
    }
    const rng = vi.spyOn(Math, 'random').mockReturnValue(0.2)
    try {
      for (const [payment, odds] of [['gold', SHINY_ODDS], ['crystal', CRYSTAL_SHINY_ODDS], ['orb', ORB_SHINY_ODDS]] as const) {
        rng.mockReturnValueOnce(3 / odds)
        expect(createSummon('pikachu', 50, 'Sunak', payment, 2).shiny).toBe(false)
        rng.mockReturnValueOnce(3 / odds)
        expect(createSummon('pikachu', 50, 'Sunak', payment, 4).shiny).toBe(true)
      }
      rng.mockReturnValueOnce(1 / CRYSTAL_SHINY_ODDS - Number.EPSILON)
      expect(createSummon('pikachu', 50, 'Sunak', 'crystal').shiny).toBe(true)
      rng.mockReturnValueOnce(1 / CRYSTAL_SHINY_ODDS + Number.EPSILON)
      expect(createSummon('pikachu', 50, 'Sunak', 'crystal').shiny).toBe(false)
      rng.mockReturnValueOnce(1 / SHINY_ODDS - Number.EPSILON)
      expect(createSummon('pikachu', 50, 'Sunak', 'gold').shiny).toBe(true)
      rng.mockReturnValueOnce(1 / SHINY_ODDS - Number.EPSILON)
      expect(createSummon('pikachu', 50, 'Sunak', 'crystal').shiny).toBe(true)
    } finally { rng.mockRestore() }
  })

  it('özel küre çağırma kristalden daha iyi IV, Shiny ve efsanevi oranı sunar', () => {
    expect(ORB_SHINY_ODDS).toBeLessThan(CRYSTAL_SHINY_ODDS)
    expect(summonIvChance(0, 39, 'orb')).toBe(0)
    expect(summonIvChance(80, 100, 'orb')).toBeGreaterThan(summonIvChance(80, 100, 'crystal'))
    expect(summonIvChance(90, 100, 'orb')).toBeGreaterThan(summonIvChance(90, 100, 'crystal'))
    expect(orbIvBands.reduce((sum, band) => sum + band.percent, 0)).toBeCloseTo(100, 12)
    for (const { min, max, percent } of orbIvBands) {
      expect(summonIvChance(min, max, 'orb')).toBeCloseTo(percent / 100, 12)
    }
    const legends = pool.filter(m => m.rarity === 'Legendary')
    const crystalLegend = rarityOdds('crystal').find(row => row.rarity === 'Legendary')!.percent / 100
    const orbLegend = rarityOdds('orb').find(row => row.rarity === 'Legendary')!.percent / 100
    for (const mon of legends) {
      expect(orbLegend * speciesShare(legends, mon, 'orb')).toBeGreaterThan(crystalLegend * speciesShare(legends, mon, 'crystal'))
    }
    const rng = vi.spyOn(Math, 'random').mockReturnValue(0.2)
    try {
      rng.mockReturnValueOnce(1 / ORB_SHINY_ODDS - Number.EPSILON)
      expect(createSummon('pikachu', 50, 'Sunak', 'orb').shiny).toBe(true)
      rng.mockReturnValueOnce(1 / ORB_SHINY_ODDS + Number.EPSILON)
      expect(createSummon('pikachu', 50, 'Sunak', 'orb').shiny).toBe(false)
    } finally { rng.mockRestore() }
  })

  it('0 rozetle bile tam çağırma havuzu (Destansı ve Efsanevi dahil) kilitsiz açıktır', () => {
    expect(buildGachaPool(0)).toBe(pool)
    expect(buildGachaPool(0).some(m => m.rarity === 'Epic')).toBe(true)
    expect(buildGachaPool(0).some(m => m.rarity === 'Legendary')).toBe(true)
  })

  it('vahşi IV eşiklerinin olasılığı azalır', () => {
    for (const row of rarityOdds()) {
      const id = pool.find(m => m.rarity === row.rarity)!.speciesId
      const tail = ivTail(findPokedexTemplate(id)!.baseStats)
      expect(tail[0]).toBe(1)
      expect(tail[186]).toBeGreaterThan(0)
      expect(tail.slice(1).every((p, i) => p < tail[i])).toBe(true)
    }
    expect(ivTail()[186]).toBeCloseTo(0.001, 9)
    expect(ivTail()[ivThreshold(90)]).toBeCloseTo(0.03, 3)
    expect(ivTail()[ivThreshold(80)]).toBeCloseTo(0.078, 2)
  })

  it.each([[0.87, 70], [0.93, 80], [0.975, 90], [0.99, 95], [0.998, 99], [0.9995, 100]])('IV bonusu %f için en az %i verir', (roll, minimum) => {
    const rng = vi.spyOn(Math, 'random').mockReturnValue(roll)
    try {
      for (const v of [0, 0.2, 0.6, 0.1, 0.3, 0.45]) rng.mockReturnValueOnce(v)
      const ivs = rollWildIvs()
      expect(Object.values(ivs).every(v => Number.isInteger(v) && v >= 0 && v <= 31)).toBe(true)
      expect(ivQuality(ivs).percent).toBeGreaterThanOrEqual(minimum)
    } finally { rng.mockRestore() }
  })

  it('sunak Pokémon\'ları daha yüksek Shiny ve IV şansına sahiptir', () => {
    expect(SHRINE_SHINY_ODDS).toBeLessThan(SHINY_ODDS)
    const rng = vi.spyOn(Math, 'random')
    try {
      const region = WORLD_REGIONS[0]
      rng.mockReturnValue(0.5)
      rng.mockReturnValueOnce(0.5).mockReturnValueOnce(1 / SHRINE_SHINY_ODDS - Number.EPSILON)
      expect(rollWildIndividual(region, region.levelRange[0], undefined, true).shiny).toBe(true)
      rng.mockReturnValue(0.5)
      rng.mockReturnValueOnce(0.5).mockReturnValueOnce(1 / SHRINE_SHINY_ODDS + Number.EPSILON)
      expect(rollWildIndividual(region, region.levelRange[0], undefined, true).shiny).toBe(false)
      rng.mockReturnValue(0.5)
      rng.mockReturnValueOnce(0.5).mockReturnValueOnce(1 / SHINY_ODDS + Number.EPSILON)
      expect(rollWildIndividual(region, region.levelRange[0], undefined, false).shiny).toBe(false)
    } finally { rng.mockRestore() }
    expect(ivTail(undefined, true)[ivThreshold(90)]).toBeGreaterThan(ivTail()[ivThreshold(90)])
    expect(ivTail(undefined, true)[ivThreshold(80)]).toBeGreaterThan(ivTail()[ivThreshold(80)])
    expect(ivTail(undefined, true)[186]).toBeCloseTo(0.002, 3)
  })

  it('sunakta IV bonusu normalden daha sık devreye girer', () => {
    const rng = vi.spyOn(Math, 'random')
    try {
      const low = [0, 0.2, 0.6, 0.1, 0.3, 0.45]
      rng.mockReturnValue(0.8)
      for (const v of low) rng.mockReturnValueOnce(v)
      expect(ivQuality(rollWildIvs(undefined, false, false)).percent).toBeLessThan(70)
      rng.mockReturnValue(0.8)
      for (const v of low) rng.mockReturnValueOnce(v)
      expect(ivQuality(rollWildIvs(undefined, false, true)).percent).toBeGreaterThanOrEqual(70)
    } finally { rng.mockRestore() }
  })

  it('havuz boş değil', () => {
    expect(pool.length).toBeGreaterThan(0)
  })

  it('alternatif form içermez', () => {
    expect(pool.some((entry) => isAlternateFormId(entry.speciesId))).toBe(false)
  })

  it('beş nadirlik de bulunur', () => {
    const rarities = new Set(pool.map((entry) => entry.rarity))
    expect(rarities.has('Common')).toBe(true)
    expect(rarities.has('Uncommon')).toBe(true)
    expect(rarities.has('Epic')).toBe(true)
    expect(rarities.has('Rare')).toBe(true)
    expect(rarities.has('Legendary')).toBe(true)
  })

  it('speciesId tekrarı yok', () => {
    const ids = pool.map((entry) => entry.speciesId)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('aynı diziyi önbellekten döndürür', () => {
    expect(buildGachaPool()).toBe(pool)
  })
})
