import { describe, expect, it } from 'vitest'
import {
  masteredSpeciesCount,
  recordResearchEvent,
  researchProgress,
  restoreClaimedSecretShrines,
  restoreResearch,
} from './pokedexResearch'

describe('pokedexResearch', () => {
  it('tracks 3 research milestones and grants gold mastery at 3/3', () => {
    let rec = recordResearchEvent({}, 'pikachu', 'caught')
    expect(researchProgress(rec.pikachu)).toEqual({ done: 1, total: 3, mastered: false })

    rec = recordResearchEvent(rec, 'pikachu', 'move')
    rec = recordResearchEvent(rec, 'pikachu', 'move')
    rec = recordResearchEvent(rec, 'pikachu', 'move')
    rec = recordResearchEvent(rec, 'pikachu', 'evolved-or-defeated')
    expect(researchProgress(rec.pikachu)).toEqual({ done: 3, total: 3, mastered: true })
    expect(masteredSpeciesCount(rec)).toBe(1)
  })

  it('restores valid research records and secret shrine claims safely', () => {
    const restored = restoreResearch({ eevee: { caught: true, movesSeen: 3, defeatedOrEvolved: true }, bad: null })
    expect(masteredSpeciesCount(restored)).toBe(1)
    expect(restoreClaimedSecretShrines(['verdant-meadow', 'verdant-meadow', 123])).toEqual(['verdant-meadow'])
  })
})
