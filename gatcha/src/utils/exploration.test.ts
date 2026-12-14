import { describe, expect, it } from 'vitest'
import { explorationPercent, tileKey, walkableTileKeys } from './exploration'
import type { WorldRegion } from '../types/rpg'

const region = {
  tiles: [
    ['wall', 'ground', 'ground'],
    ['ground', 'water', 'path'],
  ],
} as unknown as WorldRegion

describe('exploration', () => {
  it('yalnızca yürünebilir karoları sayar', () => {
    expect(walkableTileKeys(region)).toEqual([tileKey(1, 0), tileKey(2, 0), tileKey(0, 1), tileKey(2, 1)])
  })

  it('ziyaret yüzdesini yuvarlar', () => {
    expect(explorationPercent(region, [])).toBe(0)
    expect(explorationPercent(region, [tileKey(1, 0)])).toBe(25)
    expect(explorationPercent(region, [tileKey(1, 0), tileKey(2, 0), tileKey(0, 1)])).toBe(75)
  })

  it('tamamlanınca 100 döner ve yürünebilir olmayan karoları yok sayar', () => {
    const all = walkableTileKeys(region)
    expect(explorationPercent(region, [...all, tileKey(0, 0), tileKey(1, 1)])).toBe(100)
  })

  it('son karodan önce yuvarlama ödül vermez', () => {
    const map = { tiles: [Array(240).fill('path')], spawn: { x: 0, y: 0 } } as WorldRegion
    const keys = walkableTileKeys(map)
    expect(explorationPercent(map, keys.slice(1))).toBe(99)
    expect(explorationPercent(map, keys)).toBe(100)
  })

  it('eğitmen, geçit ve arkalarında kapalı kalan kareleri istemez', () => {
    const map = { tiles: [['path', 'path', 'portal', 'path']], spawn: { x: 1, y: 0 },
      npcs: [{ x: 0, y: 0 }] } as WorldRegion
    expect(walkableTileKeys(map)).toEqual([tileKey(1, 0)])
  })

  it('karosuz bölgede sıfır döner', () => {
    const empty = { tiles: [['wall']] } as unknown as WorldRegion
    expect(explorationPercent(empty, [])).toBe(0)
  })
})
