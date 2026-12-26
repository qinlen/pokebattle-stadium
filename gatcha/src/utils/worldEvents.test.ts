import { describe, expect, it } from 'vitest'
import {
  OUTBREAK_MAX_ENCOUNTERS,
  consumeOutbreakEncounter,
  currentMassOutbreak,
  formatOutbreakRemaining,
  instantiateRoamingLegend,
  outbreakChainBonuses,
  relocateRoamingLegend,
  resolveOutbreakOutcome,
  restoreOutbreakProgress,
  restoreRoamingLegend,
  rollOutbreakEncounter,
  spawnRoamingLegend,
  syncOutbreakProgress,
} from './worldEvents'

describe('worldEvents', () => {
  it('rotates mass outbreaks deterministically by 30-minute window', () => {
    const a = currentMassOutbreak(0)
    const b = currentMassOutbreak(30 * 60_000)
    expect(a.slot).toBe(0)
    expect(b.slot).toBe(1)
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

  it('syncs, resets on slot rollover, and clamps outbreak progress', () => {
    const slot0 = currentMassOutbreak(0)
    const slot1 = currentMassOutbreak(30 * 60_000)
    const fresh = syncOutbreakProgress(null, slot0)
    expect(fresh).toEqual({ slot: slot0.slot, remaining: OUTBREAK_MAX_ENCOUNTERS, chain: 0, fled: 0 })

    const clamped = syncOutbreakProgress({ slot: slot0.slot, remaining: 99, chain: -2, fled: -5 }, slot0)
    expect(clamped).toEqual({ slot: slot0.slot, remaining: OUTBREAK_MAX_ENCOUNTERS, chain: 0, fled: 0 })

    const rolled = syncOutbreakProgress({ slot: slot0.slot, remaining: 1, chain: 6, fled: 2 }, slot1)
    expect(rolled).toEqual({ slot: slot1.slot, remaining: OUTBREAK_MAX_ENCOUNTERS, chain: 0, fled: 0 })
  })

  it('consumes outbreak encounters down to zero without going negative', () => {
    const outbreak = currentMassOutbreak(0)
    let state = syncOutbreakProgress(null, outbreak)
    for (let i = 0; i < OUTBREAK_MAX_ENCOUNTERS + 3; i++) {
      state = consumeOutbreakEncounter(state, outbreak)
    }
    expect(state.remaining).toBe(0)
  })

  it('updates chain bonuses on victory/catch and resets chain on flee/defeat', () => {
    const outbreak = currentMassOutbreak(0)
    let state = consumeOutbreakEncounter(syncOutbreakProgress(null, outbreak), outbreak)
    state = resolveOutbreakOutcome(state, outbreak, 'victory')
    state = resolveOutbreakOutcome(state, outbreak, 'caught')
    expect(state.chain).toBe(2)
    expect(outbreakChainBonuses(outbreak, 0)).toEqual({ shinyMultiplier: 3, alphaChance: 0.22 })
    expect(outbreakChainBonuses(outbreak, 2)).toEqual({ shinyMultiplier: 4, alphaChance: 0.27 })
    expect(outbreakChainBonuses(outbreak, 6)).toEqual({ shinyMultiplier: 6, alphaChance: 0.37 })
    expect(outbreakChainBonuses(outbreak, 10)).toEqual({ shinyMultiplier: 6, alphaChance: 0.42 })

    const fled = resolveOutbreakOutcome(state, outbreak, 'fled')
    expect(fled.chain).toBe(0)
    expect(fled.fled).toBe(1)

    const reChained = resolveOutbreakOutcome(fled, outbreak, 'victory')
    expect(reChained.chain).toBe(1)
    const defeated = resolveOutbreakOutcome(reChained, outbreak, 'defeat')
    expect(defeated.chain).toBe(0)
    expect(defeated.fled).toBe(1)
  })

  it('applies chain bonuses when rolling outbreak encounters', () => {
    const outbreak = currentMassOutbreak(0)
    // At chain 0, alphaChance is 0.22; at chain 6, alphaChance is 0.37.
    const noChain = rollOutbreakEncounter(outbreak, 20, false, () => 0.30, 0)
    const withChain = rollOutbreakEncounter(outbreak, 20, false, () => 0.30, 6)
    expect(noChain.isAlpha).toBe(false)
    expect(withChain.isAlpha).toBe(true)
  })

  it('validates restored outbreak progress', () => {
    expect(restoreOutbreakProgress({ slot: 12, remaining: 4, chain: 3, fled: 1 })).toEqual({
      slot: 12,
      remaining: 4,
      chain: 3,
      fled: 1,
    })
    expect(restoreOutbreakProgress(null)).toBeNull()
    expect(restoreOutbreakProgress({ slot: -1, remaining: 4, chain: 0, fled: 0 })).toBeNull()
    expect(restoreOutbreakProgress({ slot: 1, remaining: 11, chain: 0, fled: 0 })).toBeNull()
    expect(restoreOutbreakProgress({ slot: 1, remaining: 2, chain: 12, fled: 0 })).toBeNull()
    expect(restoreOutbreakProgress({ slot: 1, remaining: 2, chain: 1, fled: -1 })).toBeNull()
  })

  it('formats remaining outbreak countdown cleanly as MM:SS', () => {
    expect(formatOutbreakRemaining(760_000, 0)).toBe('12:40')
    expect(formatOutbreakRemaining(4_200, 0)).toBe('00:05')
    expect(formatOutbreakRemaining(10_000, 12_000)).toBe('00:00')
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
