import { describe, expect, it } from 'vitest'
import {
  currentMassOutbreak,
  instantiateRoamingLegend,
  relocateRoamingLegend,
  restoreRoamingLegend,
  rollOutbreakEncounter,
  spawnRoamingLegend,
} from './worldEvents'

describe('worldEvents', () => {
  it('rotates mass outbreaks deterministically by 30-minute window', () => {
    const a = currentMassOutbreak(0)
    const b = currentMassOutbreak(30 * 60_000)
    expect(a.regionId).not.toBe(b.regionId)
    expect(a.shinyMultiplier).toBe(3)
  })

  it('spawns alpha outbreak pokemon with 3x31 IVs and +3 levels', () => {
    const outbreak = currentMassOutbreak(0)
    const { pokemon, isAlpha } = rollOutbreakEncounter(outbreak, 15, false, () => 0.05)
    expect(isAlpha).toBe(true)
    expect(pokemon.level).toBe(18)
    expect(Object.values(pokemon.ivs!).filter(v => v === 31).length).toBeGreaterThanOrEqual(3)
  })

  it('persists roaming legendary HP and status across relocations', () => {
    const spawned = spawnRoamingLegend([], ['verdant-meadow', 'azure-coast'], () => 0)
    expect(spawned).not.toBeNull()
    const moved = relocateRoamingLegend(spawned!, 42, 'PAR', () => 0.5)
    expect(moved.regionId).not.toBe(spawned!.regionId)
    expect(moved.currentHp).toBe(42)
    expect(moved.status).toBe('PAR')
    expect(moved.encounters).toBe(1)

    const mon = instantiateRoamingLegend(moved)
    expect(mon.currentHp).toBe(42)
    expect(mon.status).toBe('PAR')

    const restored = restoreRoamingLegend(moved)
    expect(restored).toEqual(moved)
  })
})
