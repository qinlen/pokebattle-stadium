import { describe, expect, it } from 'vitest'
import { WORLD_REGIONS } from '../data/worldMaps'
import {
  WATCH_MODIFIERS, WATCH_ROUNDS, emptyWatch, restoreWatch, watchDefeat, watchModifier, watchModifierInfo,
  watchRegion, watchReward, watchVictory,
} from './watch'

describe('Fener Nöbeti', () => {
  it('bozuk kaydı sıfırlar ve sınırları uygular', () => {
    expect(restoreWatch(null)).toEqual(emptyWatch())
    expect(restoreWatch({ best: 99, round: 99 })).toEqual({ best: 0, round: 0 })
    expect(restoreWatch({ best: 2, round: 3 })).toEqual({ best: 3, round: 3 })
    expect(restoreWatch({ best: 4, round: -1 })).toEqual({ best: 4, round: 0 })
  })

  it('tur bölgesini ve değiştiricisini sırayla seçer', () => {
    expect(watchRegion(0).id).toBe(WORLD_REGIONS[0].id)
    expect(watchRegion(99).id).toBe(WORLD_REGIONS[WORLD_REGIONS.length - 1].id)
    expect(watchModifier(0)).toBe(WATCH_MODIFIERS[0].id)
    expect(watchModifier(WATCH_MODIFIERS.length)).toBe(WATCH_MODIFIERS[0].id)
    expect(watchModifierInfo(watchModifier(1)).label).toBe(WATCH_MODIFIERS[1].label)
  })

  it('zaferde turu ilerletir, ödülü bir kez verir ve son turda sıfırlar', () => {
    const first = watchVictory({ best: 0, round: 0 }, 0)
    expect(first.next).toEqual({ best: 1, round: 1 })
    expect(first.reward).toEqual(watchReward(0))
    expect(first.finished).toBe(false)

    const wrongRound = watchVictory({ best: 1, round: 1 }, 0)
    expect(wrongRound.next).toEqual({ best: 1, round: 1 })
    expect(wrongRound.reward).toBeNull()

    const last = watchVictory({ best: 5, round: WATCH_ROUNDS - 1 }, WATCH_ROUNDS - 1)
    expect(last.finished).toBe(true)
    expect(last.next).toEqual({ best: WATCH_ROUNDS, round: 0 })
    expect(last.reward).toEqual(watchReward(WATCH_ROUNDS - 1))
  })

  it('yenilgi turu sıfırlar, en iyi seriyi korur', () => {
    expect(watchDefeat({ best: 3, round: 4 })).toEqual({ best: 3, round: 0 })
  })
})
