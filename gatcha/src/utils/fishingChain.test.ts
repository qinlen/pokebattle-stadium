import { describe, expect, it } from 'vitest'
import { SHINY_ODDS } from '../data/encounters'
import {
  applyFishingChainIvs,
  evaluateReelPosition,
  fishingShinyChance,
  fishingTierForChain,
  generateReelZone,
  pickFishedSpecies,
  rollFishingShiny,
  rollWaitSchedule,
} from './fishingChain'

describe('fishingChain', () => {
  it('progresses chain tiers cleanly', () => {
    expect(fishingTierForChain(0).level).toBe(0)
    expect(fishingTierForChain(1).level).toBe(0)
    expect(fishingTierForChain(2).level).toBe(1)
    expect(fishingTierForChain(4).level).toBe(2)
    expect(fishingTierForChain(6).level).toBe(3)
    expect(fishingTierForChain(12).shinyMultiplier).toBe(8)
  })

  it('shrinks and repositions target reel zone as chain grows', () => {
    const z0 = generateReelZone(0, () => 0.5)
    const z4 = generateReelZone(4, () => 0.5)
    const z8 = generateReelZone(8, () => 0.5)
    expect(z4.perfectWidth).toBeLessThan(z0.perfectWidth)
    expect(z4.goodWidth).toBeLessThan(z0.goodWidth)
    expect(z8.perfectWidth).toBeLessThan(z4.perfectWidth)

    const leftZone = generateReelZone(2, () => 0.05)
    const rightZone = generateReelZone(2, () => 0.95)
    expect(rightZone.goodStart).toBeGreaterThan(leftZone.goodStart)
    expect(leftZone.perfectStart).toBeGreaterThanOrEqual(leftZone.goodStart)
    expect(leftZone.perfectStart + leftZone.perfectWidth).toBeLessThanOrEqual(leftZone.goodStart + leftZone.goodWidth + 0.001)
  })

  it('evaluates cursor position against dynamic good and perfect zones', () => {
    const zone = { goodStart: 0.3, goodWidth: 0.4, perfectStart: 0.45, perfectWidth: 0.12 }
    expect(evaluateReelPosition(0.15, zone)).toBe('miss')
    expect(evaluateReelPosition(0.35, zone)).toBe('good')
    expect(evaluateReelPosition(0.5, zone)).toBe('perfect')
    expect(evaluateReelPosition(0.65, zone)).toBe('good')
    expect(evaluateReelPosition(0.85, zone)).toBe('miss')
  })

  it('produces varied organic wait schedules and safe nibble timings', () => {
    const fast = rollWaitSchedule(() => 0.05)
    const slow = rollWaitSchedule(() => 0.92)
    expect(slow.waitMs).toBeGreaterThan(fast.waitMs + 1500)
    expect(fast.waitMs).toBeGreaterThanOrEqual(900)
    expect(slow.waitMs).toBeLessThanOrEqual(4700)
    for (const n of slow.nibblesMs) {
      expect(n).toBeLessThan(slow.waitMs - 450)
    }
  })

  it('guarantees high IV floors at chain >= 2', () => {
    const low = { hp: 5, atk: 5, def: 5, spa: 5, spd: 5, spe: 5 }
    const boosted = applyFishingChainIvs(low, 6, 'perfect', () => 0)
    const maxed = Object.values(boosted).filter(v => v === 31).length
    expect(maxed).toBeGreaterThanOrEqual(4)
  })

  it('selects rare species when chain rolls into rare pool', () => {
    const species = pickFishedSpecies('azure-coast', ['krabby', 'buizel'], 6, 'perfect', () => 0.1)
    expect(['dratini', 'starmie', 'lapras']).toContain(species)
  })

  it('uses real SHINY_ODDS (1/4096) base instead of inflated rates', () => {
    expect(fishingShinyChance(0, 'good', 1)).toBeCloseTo(1 / SHINY_ODDS, 6)
    expect(fishingShinyChance(4, 'good', 1)).toBeCloseTo(4 / SHINY_ODDS, 6)
    expect(fishingShinyChance(6, 'good', 1)).toBeCloseTo(8 / SHINY_ODDS, 6)
    expect(rollFishingShiny(true, 0, 'good', 1, () => 0.99)).toBe(true)
    expect(rollFishingShiny(false, 4, 'good', 1, () => 0.05)).toBe(false)
    expect(rollFishingShiny(false, 6, 'perfect', 1, () => 0.001)).toBe(true)
  })
})
