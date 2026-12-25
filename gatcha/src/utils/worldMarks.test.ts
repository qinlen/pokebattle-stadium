import { describe, expect, it } from 'vitest'
import {
  activeMarks, addMark, encounterMultiplier, iceBridges, iceCrossing, iceCrossingEndsAt, markAt, markClosing, markFromElements,
  markRemainingMs, stepAllowed, MARK_ENCOUNTER_MULTIPLIER, MARK_LIMIT, MARK_TTL_MS, type WorldMark,
} from './worldMarks'
import { WORLD_REGIONS } from '../data/worldMaps'

const azure = WORLD_REGIONS.find((r) => r.id === 'azure-coast')!

describe('markFromElements', () => {
  it('tek elementi eşler', () => {
    expect(markFromElements(['Fire'])).toBe('fire')
    expect(markFromElements(['Water'])).toBe('water')
    expect(markFromElements(['Psychic'])).toBe('psychic')
  })

  it('art arda aynı elementi tek sayar', () => {
    expect(markFromElements(['Fire', 'Fire', 'Fire'])).toBe('fire')
  })

  it('tanımlı birleşimi kullanır', () => {
    expect(markFromElements(['Fire', 'Ice'])).toBe('mist')
    expect(markFromElements(['Water', 'Electric'])).toBe('electric')
  })

  it('uygun karşılık yoksa iz oluşmaz', () => {
    expect(markFromElements(['Normal'])).toBeNull()
    expect(markFromElements([])).toBeNull()
  })
})

describe('addMark', () => {
  const mark = (x: number, y: number, now: number): WorldMark => ({
    id: `m${x}${y}${now}`, regionId: 'azure-coast', x, y, kind: 'fire',
    createdAt: now, expiresAt: now + MARK_TTL_MS, sourceUid: 'u',
  })

  it('aynı merkeze gelen yeni iz öncekini değiştirir', () => {
    const list = addMark([mark(3, 3, 0)], { regionId: 'azure-coast', x: 3, y: 3, kind: 'water', now: 10, sourceUid: 'u2' })
    expect(list).toHaveLength(1)
    expect(list[0].kind).toBe('water')
  })

  it('üçüncü iz en eskiyi kapatır', () => {
    let list: WorldMark[] = []
    list = addMark(list, { regionId: 'azure-coast', x: 1, y: 1, kind: 'fire', now: 0, sourceUid: 'u' })
    list = addMark(list, { regionId: 'azure-coast', x: 2, y: 2, kind: 'water', now: 10, sourceUid: 'u' })
    list = addMark(list, { regionId: 'azure-coast', x: 3, y: 3, kind: 'ice', now: 20, sourceUid: 'u' })
    expect(list).toHaveLength(MARK_LIMIT)
    expect(list.map((m) => m.x)).toEqual([2, 3])
  })

  it('bölge sınırı ayrı sayılır', () => {
    let list: WorldMark[] = []
    list = addMark(list, { regionId: 'azure-coast', x: 1, y: 1, kind: 'fire', now: 0, sourceUid: 'u' })
    list = addMark(list, { regionId: 'azure-coast', x: 2, y: 2, kind: 'fire', now: 1, sourceUid: 'u' })
    list = addMark(list, { regionId: 'verdant-meadow', x: 5, y: 5, kind: 'grass', now: 2, sourceUid: 'u' })
    expect(list.filter((m) => m.regionId === 'azure-coast')).toHaveLength(2)
  })
})

describe('ömür ve kapanış', () => {
  it('120 saniye sonra etkin değil', () => {
    const list = addMark([], { regionId: 'azure-coast', x: 1, y: 1, kind: 'fire', now: 0, sourceUid: 'u' })
    expect(activeMarks(list, MARK_TTL_MS - 1)).toHaveLength(1)
    expect(activeMarks(list, MARK_TTL_MS)).toHaveLength(0)
  })

  it('son 10 saniyede kapanış işareti verir', () => {
    const list = addMark([], { regionId: 'azure-coast', x: 1, y: 1, kind: 'fire', now: 0, sourceUid: 'u' })
    expect(markClosing(list[0], MARK_TTL_MS - 11_000)).toBe(false)
    expect(markClosing(list[0], MARK_TTL_MS - 5_000)).toBe(true)
    expect(markRemainingMs(list[0], MARK_TTL_MS - 5_000)).toBe(5_000)
  })

  it('kesişen karede en yeni etki kazanır', () => {
    let list: WorldMark[] = []
    list = addMark(list, { regionId: 'azure-coast', x: 4, y: 4, kind: 'fire', now: 0, sourceUid: 'u' })
    list = addMark(list, { regionId: 'azure-coast', x: 4, y: 4, kind: 'ice', now: 30, sourceUid: 'u' })
    expect(markAt(list, 40, 'azure-coast', 4, 4)?.kind).toBe('ice')
  })
})

describe('buz geçişi', () => {  it('Azure kıyısında güvenli geçiş bulur', () => {
    const bridges = iceBridges(azure)
    expect(bridges.length).toBeGreaterThan(0)
    for (const bridge of bridges) {
      expect(bridge.tiles.length).toBeLessThanOrEqual(2)
      expect(bridge.tiles.every((t) => azure.tiles[t.y][t.x] === 'water')).toBe(true)
    }
  })

  it('(2,12)→(3,12)→(4,12) hattını kabul eder', () => {
    const bridge = iceBridges(azure).find((b) => b.tiles.some((t) => t.x === 3 && t.y === 12))
    expect(bridge).toBeTruthy()
    expect(bridge!.from).toEqual({ x: 2, y: 12 })
    expect(bridge!.to).toEqual({ x: 4, y: 12 })
  })

  it('bölge lideri veya NPC üzerine inen hiçbir buz hattı üretmez', () => {
    const bridges = iceBridges(azure)
    const npcKeys = new Set(azure.npcs.map((n) => `${n.x},${n.y}`))
    for (const bridge of bridges) {
      expect(npcKeys.has(`${bridge.from.x},${bridge.from.y}`)).toBe(false)
      expect(npcKeys.has(`${bridge.to.x},${bridge.to.y}`)).toBe(false)
    }
    const boss = azure.npcs.find((n) => n.role === 'boss')!
    expect(boss).toBeTruthy()
    expect(bridges.some((b) => (b.from.x === boss.x && b.from.y === boss.y) || (b.to.x === boss.x && b.to.y === boss.y))).toBe(false)
  })

  it('buz izi yokken geçiş kapalı', () => {
    expect(iceCrossing(azure, [], 0).size).toBe(0)
  })

  it('buz izi varken geçiş açılır', () => {
    const marks = addMark([], { regionId: 'azure-coast', x: 2, y: 12, kind: 'ice', now: 0, sourceUid: 'u' })
    const crossing = iceCrossing(azure, marks, 10)
    expect(crossing.size).toBeGreaterThan(0)
  })

  it('köprü bölgedeki son buz veya sis izi bitene kadar açık kalır', () => {
    const base = { regionId: azure.id, x: 2, y: 12, sourceUid: 'u' }
    const first = addMark([], { ...base, kind: 'ice', now: 0 })
    const local = addMark(first, { ...base, x: 4, kind: 'mist', now: 500 })
    const marks = addMark(local, { ...base, regionId: 'verdant-meadow', kind: 'ice', now: 900 })
    expect(iceCrossingEndsAt(marks, azure.id)).toBe(MARK_TTL_MS + 500)
    expect(iceCrossing(azure, marks, MARK_TTL_MS).has('3,12')).toBe(true)
    expect(iceCrossing(azure, marks, MARK_TTL_MS + 500).size).toBe(0)
  })

  it('süresi biten buz izi geçişi kapatır', () => {
    const marks = addMark([], { regionId: 'azure-coast', x: 2, y: 12, kind: 'ice', now: 0, sourceUid: 'u' })
    expect(iceCrossing(azure, marks, MARK_TTL_MS).size).toBe(0)
  })
})

describe('adım izni', () => {
  it('buz köprüsü etkinken su karesi geçilebilir', () => {
    expect(stepAllowed('water', true)).toBe(true)
  })

  it('buz köprüsü yokken su kareyi kapatır', () => {
    expect(stepAllowed('water', false)).toBe(false)
  })

  it('duvar her durumda kapalı kalır', () => {
    expect(stepAllowed('wall', true)).toBe(false)
    expect(stepAllowed('wall', false)).toBe(false)
  })

  it('çim ve yol her durumda açık', () => {
    expect(stepAllowed('grass', false)).toBe(true)
    expect(stepAllowed('path', false)).toBe(true)
  })

  it('tanımsız karo kapalı', () => {
    expect(stepAllowed(undefined, true)).toBe(false)
  })
})

describe('karşılaşma çarpanı', () => {
  it('izi olan karede 1,5 döner', () => {
    const marks = addMark([], { regionId: 'azure-coast', x: 2, y: 12, kind: 'fire', now: 0, sourceUid: 'u' })
    expect(encounterMultiplier(marks, 10, 'azure-coast', 2, 12)).toBe(MARK_ENCOUNTER_MULTIPLIER)
  })

  it('izi olmayan karede 1 döner', () => {
    const marks = addMark([], { regionId: 'azure-coast', x: 2, y: 12, kind: 'fire', now: 0, sourceUid: 'u' })
    expect(encounterMultiplier(marks, 10, 'azure-coast', 5, 5)).toBe(1)
  })

  it('süresi biten iz çarpanı düşürür', () => {
    const marks = addMark([], { regionId: 'azure-coast', x: 2, y: 12, kind: 'fire', now: 0, sourceUid: 'u' })
    expect(encounterMultiplier(marks, MARK_TTL_MS, 'azure-coast', 2, 12)).toBe(1)
  })
})
