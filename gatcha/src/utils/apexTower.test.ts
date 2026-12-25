import { describe, expect, it } from 'vitest'
import { createPokemonAtLevel } from '../data/fullPokedexDb'
import {
  applyTowerRelicsToParty,
  buildTowerTeam,
  restoreTowerState,
  rollRelicChoices,
  towerRewardForFloor,
} from './apexTower'

describe('apexTower', () => {
  it('restores valid tower state and filters invalid relics', () => {
    const s = restoreTowerState({ bestFloor: 7, currentFloor: 3, points: 180, relics: ['swift-start', 'bogus'], shinyCharm: true })
    expect(s.bestFloor).toBe(7)
    expect(s.points).toBe(180)
    expect(s.relics).toEqual(['swift-start'])
    expect(s.shinyCharm).toBe(true)
  })

  it('scales rewards and boss milestones every 5 floors', () => {
    const f1 = towerRewardForFloor(1)
    const f5 = towerRewardForFloor(5)
    expect(f1.isBoss).toBe(false)
    expect(f5.isBoss).toBe(true)
    expect(f5.points).toBeGreaterThan(f1.points)
  })

  it('offers up to 3 unowned relics and applies relic buffs to party', () => {
    const choices = rollRelicChoices(['swift-start'], () => 0)
    expect(choices).toHaveLength(3)
    expect(choices.some(c => c.id === 'swift-start')).toBe(false)

    const party = [createPokemonAtLevel('pikachu', 20)]
    const buffed = applyTowerRelicsToParty(party, ['swift-start', 'iron-aegis', 'power-surge'])
    expect(buffed[0].stages.spe).toBe(1)
    expect(buffed[0].stages.atk).toBe(1)
    expect(buffed[0].shield).toBeGreaterThan(party[0].shield)
  })

  it('builds valid opponent teams for normal and boss floors', () => {
    const boss = buildTowerTeam(5, 30, () => 0.2)
    expect(boss.isBoss).toBe(true)
    expect(boss.team).toHaveLength(3)
  })
})
