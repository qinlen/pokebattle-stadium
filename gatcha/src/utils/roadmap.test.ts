import { describe, expect, it } from 'vitest'
import { bossChallengeGate, WORLD_REGIONS } from '../data/worldMaps'
import { emptyJournal } from './adventure'
import { INITIAL_INVENTORY } from './saveSchema'
import {
  claimRoadmapMilestone,
  regionRoadmapSteps,
  restoreClaimedMilestones,
  ROADMAP_MILESTONES,
  trainerRankFor,
  type RoadmapSnapshot,
} from './roadmap'

function baseState(overrides?: Partial<RoadmapSnapshot>): RoadmapSnapshot {
  return {
    badges: [],
    defeatedNpcIds: [],
    journal: emptyJournal(),
    exploration: {},
    mastery: {},
    pokedexCaughtCount: 1,
    towerBestFloor: 0,
    claimedSecretShrines: [],
    ...overrides,
  }
}

describe('bossChallengeGate', () => {
  const meadow = WORLD_REGIONS[0]
  const apex = WORLD_REGIONS[5]

  it('Bölge 1 salon lideri en az 3 eğitmen yenilene kadar kilitlidir', () => {
    const trainers = meadow.npcs.filter(n => n.role === 'trainer')
    expect(bossChallengeGate(meadow, [], []).unlocked).toBe(false)
    expect(bossChallengeGate(meadow, [trainers[0].id, trainers[1].id], []).unlocked).toBe(false)
    const open = bossChallengeGate(meadow, trainers.slice(0, 3).map(n => n.id), [])
    expect(open.unlocked).toBe(true)
    expect(open.defeated).toBe(3)
    expect(open.required).toBe(3)
  })

  it('Apex Sanctum tüm elit eğitmenleri (3/3) ister', () => {
    const trainers = apex.npcs.filter(n => n.role === 'trainer')
    expect(bossChallengeGate(apex, trainers.slice(0, 2).map(n => n.id), []).unlocked).toBe(false)
    expect(bossChallengeGate(apex, trainers.map(n => n.id), []).unlocked).toBe(true)
  })

  it('rozeti alınmış bölgede salon kilidi her zaman açıktır', () => {
    expect(bossChallengeGate(meadow, [], [meadow.badgeId]).unlocked).toBe(true)
  })
})

describe('roadmap ve eğitmen rütbesi', () => {
  it('ilerledikçe rütbe ve seviye eşiği yükselir', () => {
    const start = trainerRankFor(baseState())
    expect(start.current.title).toBe('Çırak')
    expect(start.levelCap).toBe(14)

    const mid = trainerRankFor(baseState({
      badges: ['meadow-badge', 'tidal-badge', 'tectonic-badge'],
      defeatedNpcIds: ['meadow-scout-1', 'meadow-scout-2', 'meadow-ranger-3', 'coast-sailor-1', 'coast-ace-2'],
      pokedexCaughtCount: 40,
    }))
    expect(mid.points).toBeGreaterThan(start.points)
    expect(mid.levelCap).toBe(44)
    expect(mid.rankIndex).toBeGreaterThan(start.rankIndex)
  })

  it('bölge yol haritası 5 net adım döndürür', () => {
    const steps = regionRoadmapSteps(WORLD_REGIONS[0], baseState())
    expect(steps).toHaveLength(5)
    expect(steps.map(s => s.id)).toEqual(['trainers', 'boss', 'story', 'exploration', 'mastery'])
  })

  it('kilometre taşı ödülü yalnız koşul sağlanınca ve tek sefer alınabilir', () => {
    const locked = baseState()
    expect(claimRoadmapMilestone('ilk-3-egitmen', [], locked, INITIAL_INVENTORY)).toBeNull()

    const unlocked = baseState({
      defeatedNpcIds: ['meadow-scout-1', 'meadow-scout-2', 'meadow-ranger-3'],
    })
    const res = claimRoadmapMilestone('ilk-3-egitmen', [], unlocked, INITIAL_INVENTORY)
    expect(res).not.toBeNull()
    expect(res!.claimed).toEqual(['ilk-3-egitmen'])
    expect(res!.inventory.gold).toBe(INITIAL_INVENTORY.gold + 250)
    expect(res!.inventory.greatball).toBe(INITIAL_INVENTORY.greatball + 2)
    expect(res!.inventory.summonShard).toBe(INITIAL_INVENTORY.summonShard + 2)

    const boosted = claimRoadmapMilestone('ilk-3-egitmen', [], unlocked, INITIAL_INVENTORY, 4)
    expect(boosted!.inventory).toEqual({ ...res!.inventory, gold: INITIAL_INVENTORY.gold + 1000 })
    expect(claimRoadmapMilestone('ilk-3-egitmen', boosted!.claimed, unlocked, boosted!.inventory, 4)).toBeNull()

    // İkinci kez alınamaz
    expect(claimRoadmapMilestone('ilk-3-egitmen', res!.claimed, unlocked, res!.inventory)).toBeNull()
  })

  it('restoreClaimedMilestones bilinmeyen ve yinelenen kimlikleri temizler', () => {
    expect(restoreClaimedMilestones(['ilk-rozet', 'ilk-rozet', 'gecersiz', 123])).toEqual(['ilk-rozet'])
    expect(ROADMAP_MILESTONES.length).toBe(10)
  })
})
