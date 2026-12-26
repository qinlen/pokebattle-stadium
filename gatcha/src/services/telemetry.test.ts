import { describe, expect, it } from 'vitest'
import { TelemetryClient } from './telemetry'
import { rowsToCsv } from './adminService'

describe('TelemetryClient battle aggregation & queue', () => {
  it('aggregates moves, balls, deployed pokemon, specials, and drops into a single battle_end event', () => {
    const client = new TelemetryClient()
    client.startBattle({
      kind: 'wild',
      regionId: 'verdant-meadow',
      enemySpeciesId: 'pikachu',
      enemyShiny: true,
      leadSpecies: 'charmander',
    })
    client.recordBattleMove({ speciesId: 'charmander', moveId: 'ember', effectiveness: 2, isCrit: true })
    client.recordBattleMove({ speciesId: 'charmander', moveId: 'ember', effectiveness: 1, isCrit: false })
    client.recordBattleDeploy('bulbasaur')
    client.recordBattleBall('pokeball', false)
    client.recordBattleBall('greatball', true)
    client.recordBattleSpecial('bond')
    client.recordBattleSpecial('terrain')

    const evt = client.finishBattle({
      outcome: 'caught',
      turns: 4,
      goldEarned: 120,
      drops: [{ item: 'xpCandyS', qty: 1, penalty: false }],
    })

    expect(evt).not.toBeNull()
    expect(evt?.type).toBe('battle_end')
    expect(evt?.speciesId).toBe('pikachu')
    const p = evt?.payload as Record<string, unknown>
    expect(p.outcome).toBe('caught')
    expect(p.enemyShiny).toBe(true)
    expect(p.bondUsed).toBe(true)
    expect(p.megaUsed).toBe(false)
    expect(p.terrainTriggers).toBe(1)
    expect(p.deployed).toEqual(['charmander', 'bulbasaur'])
    expect(p.movesUsed).toEqual([{ speciesId: 'charmander', moveId: 'ember', count: 2, superEff: 1, crits: 1 }])
    expect(p.ballsThrown).toEqual([
      { ball: 'pokeball', thrown: 1, caught: 0 },
      { ball: 'greatball', thrown: 1, caught: 1 },
    ])
    expect(p.drops).toEqual([{ item: 'xpCandyS', qty: 1, penalty: false }])
    expect(client.getQueueSnapshot()).toHaveLength(1)
  })

  it('caps queue length safely and ignores events when disabled', () => {
    const client = new TelemetryClient()
    for (let i = 0; i < 130; i += 1) {
      client.track({ type: 'item_use', payload: { item: 'potion', qty: 1 } })
    }
    expect(client.getQueueSnapshot().length).toBeLessThanOrEqual(100)

    const disabled = new TelemetryClient()
    disabled.setDisabled(true)
    disabled.track({ type: 'starter_picked', speciesId: 'charmander' })
    expect(disabled.getQueueSnapshot()).toHaveLength(0)
  })

  it('exports CSV rows with proper escaping', () => {
    const csv = rowsToCsv([
      { name: 'Ash, "K"', score: 100 },
      { name: 'Misty', score: 250 },
    ])
    expect(csv).toBe('name,score\n"Ash, ""K""",100\nMisty,250')
  })
})
