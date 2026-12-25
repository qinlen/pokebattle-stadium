import { describe, expect, it } from 'vitest'
import { activity, encountersFor } from '../data/encounters'
import { WORLD_REGIONS } from '../data/worldMaps'
import { habitatFor, habitatSummary, periodText, regionRequirement, regionUnlocked } from './habitat'

describe('habitatFor', () => {
  it('her bölgenin ortak, nadir ve efsanevi türlerini o bölgede gösterir', () => {
    for (const region of WORLD_REGIONS) {
      for (const id of [...region.commonSpecies, ...region.featuredRare, ...region.featuredLegendary]) {
        const info = habitatFor(id)
        expect(info.regions.some(row => row.regionId === region.id), `${id} @ ${region.id}`).toBe(true)
      }
    }
  })

  it('gündüz/gece dönemini karşılaşma tablosuyla aynı verir', () => {
    for (const region of WORLD_REGIONS) {
      for (const period of ['day', 'night'] as const) {
        for (const row of encountersFor(region, period)) {
          const info = habitatFor(row.mon.speciesId)
          const entry = info.regions.find(item => item.regionId === region.id)
          expect(entry, row.mon.speciesId).toBeTruthy()
          expect(entry!.periods.includes(period), `${row.mon.speciesId} ${period}`).toBe(true)
          expect(entry!.tier).toBe(row.tier)
          expect(entry!.normal).toBeGreaterThanOrEqual(row.normal)
          expect(entry!.shrine).toBeGreaterThanOrEqual(row.shrine)
        }
      }
    }
  })

  it('yalnız o vakitte çıkan tür tek dönem taşır', () => {
    const dayOnly = [...new Set(WORLD_REGIONS.flatMap(region => region.commonSpecies))].find(id => activity(id) === 'day')
    const nightOnly = [...new Set(WORLD_REGIONS.flatMap(region => region.commonSpecies))].find(id => activity(id) === 'night')
    expect(dayOnly).toBeTruthy()
    expect(nightOnly).toBeTruthy()
    for (const region of habitatFor(dayOnly!).regions) expect(region.periods).toEqual(['day'])
    for (const region of habitatFor(nightOnly!).regions) expect(region.periods).toEqual(['night'])
  })

  it('hiçbir tabloda olmayan tür için dürüst kaynak listesi verir', () => {
    const info = habitatFor('not-a-real-species')
    expect(info.regions).toEqual([])
    expect(info.summonRarity).toBeNull()
    expect(info.evolvesFrom).toEqual([])
    expect(habitatSummary(info)).toBe('Bu sürümde bulunamıyor')
  })

  it('evrimle gelen tür için ön evrimini listeler', () => {
    const info = habitatFor('wartortle')
    expect(info.evolvesFrom.some(item => item.speciesId === 'squirtle')).toBe(true)
    expect(info.summonRarity).not.toBeNull()
  })
})

describe('bölge kilidi', () => {
  it('ilk bölge her zaman açıktır, sonraki bölge önceki rozeti ister', () => {
    const [first, second] = WORLD_REGIONS
    expect(regionUnlocked(first.id, [])).toBe(true)
    expect(regionUnlocked(second.id, [])).toBe(false)
    expect(regionUnlocked(second.id, [first.badgeId])).toBe(true)
    expect(regionRequirement(second.id)).toContain(first.badgeName)
    expect(regionRequirement(first.id)).toBe('')
  })
})

describe('periodText', () => {
  it('iki dönemi "Her saat", tek dönemi gündüz/gece yazar', () => {
    expect(periodText(['day', 'night'])).toBe('Her saat')
    expect(periodText(['day'])).toBe('Gündüz')
    expect(periodText(['night'])).toBe('Gece')
  })
})
