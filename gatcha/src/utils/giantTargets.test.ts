import { describe, expect, it } from 'vitest'
import {
  announcePreparation, applyGiantHit, clearGiantTransient, giantEligible, giantPartsFor,
  initialGiantState, pickGiantSpecies, preparationResolves, type GiantState,
} from './giantTargets'

const state = (over: Partial<GiantState> = {}): GiantState => ({ ...initialGiantState('g1', 'charizard', 3), ...over })

describe('giantPartsFor', () => {
  it('kanatlı ve zırhlı türde üç parça', () => {
    expect(giantPartsFor('charizard')).toEqual(['body', 'wing'])
    expect(giantPartsFor('steelix')).toEqual(['body', 'armor'])
  })

  it('kanatsız ve kabuksuz türde yalnız gövde', () => {
    expect(giantPartsFor('magikarp')).toEqual(['body'])
    expect(giantEligible('magikarp')).toBe(false)
  })

  it('hem kanat hem zırh varsa üç parça', () => {
    expect(giantPartsFor('skarmory')).toEqual(['body', 'wing', 'armor'])
  })
})

describe('applyGiantHit', () => {
  it('ıska ve sıfır hasar ilerletmez', () => {
    const base = state()
    expect(applyGiantHit({ state: base, part: 'armor', hit: false, damage: 10, turn: 1 }).state).toBe(base)
    expect(applyGiantHit({ state: base, part: 'armor', hit: true, damage: 0, turn: 1 }).state).toBe(base)
  })

  it('zırh iki farklı eylemle açılır', () => {
    let s = state({ parts: ['body', 'armor'] })
    s = applyGiantHit({ state: s, part: 'armor', hit: true, damage: 12, turn: 1 }).state
    expect(s.armorOpen).toBe(false)
    s = applyGiantHit({ state: s, part: 'armor', hit: true, damage: 12, turn: 2 }).state
    expect(s.armorOpen).toBe(true)
  })

  it('açılmış eklem gövde vuruşunda kalkana +1 ekler', () => {
    let s = state({ parts: ['body', 'armor'], armorOpen: true })
    const result = applyGiantHit({ state: s, part: 'body', hit: true, damage: 20, turn: 3 })
    expect(result.shieldDelta).toBe(1)
    expect(result.state.armorOpen).toBe(false)
    s = result.state
    const second = applyGiantHit({ state: s, part: 'body', hit: true, damage: 20, turn: 4 })
    expect(second.shieldDelta).toBe(0)
  })

  it('kanat vuruşu ilan edilen hazırlığı keser', () => {
    let s = state({ parts: ['body', 'wing'] })
    s = announcePreparation(s, 'fire-blast', 1)
    expect(s.preparation).toBe('announced')
    const result = applyGiantHit({ state: s, part: 'wing', hit: true, damage: 15, turn: 2 })
    expect(result.interrupted).toBe(true)
    expect(result.state.preparation).toBe('interrupted')
  })

  it('kanatsız türde hazırlık ilan edilmez', () => {
    const s = announcePreparation(state({ parts: ['body'] }), 'fire-blast', 1)
    expect(s.preparation).toBe('none')
  })

  it('hazırlık en erken üçüncü turda çözülür', () => {
    const s = announcePreparation(state({ parts: ['body', 'wing'] }), 'fire-blast', 1)
    expect(preparationResolves(s, 2)).toBe(false)
    expect(preparationResolves(s, 3)).toBe(true)
  })

  it('geçici durum temizlenir', () => {
    const s = clearGiantTransient(state({ armorOpen: true, shieldBonus: 1, target: 'armor' }))
    expect(s.armorOpen).toBe(false)
    expect(s.shieldBonus).toBe(0)
    expect(s.target).toBe('body')
  })
})

describe('hazırlık çözülmesi', () => {
  it('gövde vuruşu ilan edilen turu ötelemez', () => {
    const base = initialGiantState('u1', 'skarmory', 40)
    const announced = announcePreparation(base, 'air-slash', 1)
    const hit = applyGiantHit({ state: announced, part: 'body', hit: true, damage: 18, turn: 2 }).state
    expect(hit.preparationTurn).toBe(1)
    expect(preparationResolves(hit, 2)).toBe(false)
    expect(preparationResolves(hit, 3)).toBe(true)
  })

  it('ilan birinci turda yapılır ve üçüncü turda çözülür', () => {
    const base = initialGiantState('u2', 'skarmory', 40)
    const announced = announcePreparation(base, 'air-slash', 1)
    expect(announced.preparation).toBe('announced')
    expect(preparationResolves(announced, 2)).toBe(false)
    expect(preparationResolves(announced, 3)).toBe(true)
  })
})

describe('pickGiantSpecies', () => {
  it('parçasız türleri atlar, uygun türü seçer', () => {
    expect(pickGiantSpecies(['eevee', 'psyduck', 'skarmory'])).toBe('skarmory')
  })

  it('uygun tür yoksa null döner', () => {
    expect(pickGiantSpecies(['eevee', 'psyduck'])).toBeNull()
  })

  it('boş listede null döner', () => {
    expect(pickGiantSpecies([])).toBeNull()
  })
})
