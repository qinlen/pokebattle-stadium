import { describe, expect, it } from 'vitest'
import {
  completeReturn, GAME_DAY_MS, MAX_RETURNS, MEMORY_LIMIT, missPeriod, MISSED_PERIOD_LIMIT,
  rememberWild, returnEligible, type RememberedWild,
} from './wildMemory'

const base = (uid: string, over: Partial<RememberedWild> = {}): RememberedWild => ({
  uid,
  speciesId: 'magikarp',
  level: 10,
  special: 'none',
  firstSeenRegion: 'azure-coast',
  firstSeenAt: 0,
  returns: 0,
  nextEligibleAt: GAME_DAY_MS,
  missedPeriods: 0,
  ...over,
})

describe('rememberWild', () => {
  it('bölge başına en fazla iki birey tutar', () => {
    let list: RememberedWild[] = []
    list = rememberWild(list, { uid: 'a', speciesId: 'magikarp', level: 5, regionId: 'azure-coast', now: 0 })
    list = rememberWild(list, { uid: 'b', speciesId: 'tentacool', level: 6, regionId: 'azure-coast', now: 10 })
    list = rememberWild(list, { uid: 'c', speciesId: 'wingull', level: 7, regionId: 'azure-coast', now: 20 })
    expect(list).toHaveLength(MEMORY_LIMIT)
    expect(list.map((e) => e.uid)).toEqual(['b', 'c'])
  })

  it('iki kişilik sınırı bölgeler arasında paylaşmaz', () => {
    const list = rememberWild([base('a'), base('b')], {
      uid: 'c', speciesId: 'eevee', level: 5, regionId: 'verdant-meadow', now: 20, shieldBreaks: 2,
    })
    expect(list.map(e => e.uid)).toEqual(['a', 'b', 'c'])
    expect(list[2].shieldBreaks).toBe(2)
  })

  it('aynı kimlikteki kaydı yerinde günceller', () => {
    let list = rememberWild([], { uid: 'a', speciesId: 'magikarp', level: 5, regionId: 'azure-coast', now: 0 })
    list = rememberWild(list, { uid: 'a', speciesId: 'magikarp', level: 9, regionId: 'azure-coast', now: 100 })
    expect(list).toHaveLength(1)
    expect(list[0].level).toBe(9)
    expect(list[0].firstSeenAt).toBe(0)
  })

  it('iki özel birey varken yeni sıradan aday onları silmez', () => {
    const list = rememberWild(
      [base('m1', { special: 'mirror' }), base('g1', { special: 'giant' })],
      { uid: 'plain', speciesId: 'wingull', level: 5, regionId: 'azure-coast', now: 50 },
    )
    expect(list.map((e) => e.uid)).toEqual(['m1', 'g1'])
  })

  it('yeni özel aday en eski özel kaydın yerini alır', () => {
    const list = rememberWild(
      [base('m1', { special: 'mirror', firstSeenAt: 0 }), base('g1', { special: 'giant', firstSeenAt: 10 })],
      { uid: 'm2', speciesId: 'staryu', level: 8, regionId: 'azure-coast', now: 50, special: 'mirror' },
    )
    expect(list.map((e) => e.uid)).toEqual(['g1', 'm2'])
  })

  it('ayrılmış birey yerinden edilmez', () => {
    const list = rememberWild(
      [base('m1', { special: 'mirror' }), base('plain')],
      { uid: 'm2', speciesId: 'staryu', level: 8, regionId: 'azure-coast', now: 50, special: 'mirror' },
      ['m1'],
    )
    expect(list.map((e) => e.uid)).toContain('m1')
  })
})

describe('returnEligible', () => {
  it('bir oyun günü önce dönüş yok', () => {
    expect(returnEligible(base('a'), GAME_DAY_MS - 1, 'azure-coast').reason).toBe('too-early')
    expect(returnEligible(base('a'), GAME_DAY_MS, 'azure-coast').eligible).toBe(true)
  })

  it('en fazla iki tamamlanmış dönüş', () => {
    expect(returnEligible(base('a', { returns: MAX_RETURNS }), GAME_DAY_MS * 5, 'azure-coast').reason).toBe('max-returns')
  })

  it('üç uygun dönem kaçırılırsa kayıt kapanır', () => {
    let entry = base('a')
    for (let i = 0; i < MISSED_PERIOD_LIMIT; i++) entry = missPeriod(entry)
    expect(returnEligible(entry, GAME_DAY_MS * 5, 'azure-coast').reason).toBe('closed')
  })

  it('başka bölgede uygun değil', () => {
    expect(returnEligible(base('a'), GAME_DAY_MS, 'verdant-meadow').reason).toBe('wrong-region')
  })

  it('tamamlanan dönüş sayacı artırır ve sonraki zamanı ileri atar', () => {
    const next = completeReturn(base('a'), GAME_DAY_MS)
    expect(next.returns).toBe(1)
    expect(next.nextEligibleAt).toBe(GAME_DAY_MS * 2)
  })
})
