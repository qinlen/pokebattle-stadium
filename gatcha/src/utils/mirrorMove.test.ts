import { describe, expect, it } from 'vitest'
import {
  announceMirror, initialMirrorState, mirrorActive, mirrorEligible, MIRROR_LAST_CHANCE_TURN,
  MIRROR_POWER_CAP, MIRROR_WINDOW_TURN, openWindow, spendReflection, tryCopy,
} from './mirrorMove'
import type { MoveDefinition } from '../types/battle'

const move = (over: Partial<MoveDefinition> = {}): MoveDefinition => ({
  id: 'thunderbolt', name: 'Thunderbolt', type: 'Electric', category: 'Special',
  power: 90, accuracy: 100, maxPp: 15, description: '', ...over,
})

describe('mirrorEligible', () => {
  it('80 güce kadar tek hedefli saldırı kopyalanabilir', () => {
    expect(mirrorEligible(move({ power: 80 })).ok).toBe(true)
    expect(mirrorEligible(move({ power: MIRROR_POWER_CAP + 1 })).reason).toBe('power')
  })

  it('durum hamlesi kopyalanmaz', () => {
    expect(mirrorEligible(move({ category: 'Status', power: 0 })).reason).toBe('status')
  })

  it('zincirleme hamle kopyalanmaz', () => {
    expect(mirrorEligible(move({ id: 'mirror-move', power: 0 })).ok).toBe(false)
    expect(mirrorEligible(move({ id: 'metronome', power: 0 })).reason).toBe('blocked')
  })

  it('geri tepme ve kendini feda kopyalanmaz', () => {
    expect(mirrorEligible(move({ recoilPercent: 25 })).reason).toBe('recoil')
    expect(mirrorEligible(move({ isSelfKO: true })).reason).toBe('self-sacrifice')
  })

  it('değişken güç kopyalanmaz', () => {
    expect(mirrorEligible(move({ power: 0 })).reason).toBe('variable')
  })
})

describe('pencere akışı', () => {
  it('ilk tur ilan, ikinci tur pencere', () => {
    let state = initialMirrorState()
    state = announceMirror(state, 1)
    expect(state.phase).toBe('announced')
    state = openWindow(state, MIRROR_WINDOW_TURN)
    expect(state.phase).toBe('window')
  })

  it('pencere yalnız 2 ve 4. turda açılır', () => {
    const state = announceMirror(initialMirrorState(), 1)
    expect(openWindow(state, 3).phase).toBe('announced')
    expect(openWindow(state, MIRROR_LAST_CHANCE_TURN).phase).toBe('window')
    const third = openWindow(openWindow(state, 2), 3)
    expect(third.phase).toBe('announced')
    expect(openWindow(openWindow(third, 4), 5).phase).toBe('idle')
  })

  it('isabetli pozitif hasarlı uygun hamle kopyalanır', () => {
    let state = openWindow(announceMirror(initialMirrorState(), 1), MIRROR_WINDOW_TURN)
    state = tryCopy({ state, turn: MIRROR_WINDOW_TURN, move: move({ power: 60 }), hit: true, positiveDamage: true, immune: false, blocked: false })
    expect(state.phase).toBe('copied')
    expect(state.moveId).toBe('thunderbolt')
  })

  it('ıska, bağışıklık ve engel kopya üretmez', () => {
    const base = openWindow(announceMirror(initialMirrorState(), 1), MIRROR_WINDOW_TURN)
    for (const over of [{ hit: false }, { immune: true }, { blocked: true }, { positiveDamage: false }]) {
      const next = tryCopy({ state: base, turn: MIRROR_WINDOW_TURN, move: move({ power: 60 }), hit: true, positiveDamage: true, immune: false, blocked: false, ...over })
      expect(next.phase).toBe('window')
    }
  })

  it('başarıdan sonra pencere yeniden açılmaz', () => {
    let state = openWindow(announceMirror(initialMirrorState(), 1), MIRROR_WINDOW_TURN)
    state = tryCopy({ state, turn: MIRROR_WINDOW_TURN, move: move({ power: 60 }), hit: true, positiveDamage: true, immune: false, blocked: false })
    expect(openWindow(state, MIRROR_LAST_CHANCE_TURN).phase).toBe('copied')
  })

  it('yansıma bir kez harcanır', () => {
    let state = openWindow(announceMirror(initialMirrorState(), 1), MIRROR_WINDOW_TURN)
    state = tryCopy({ state, turn: MIRROR_WINDOW_TURN, move: move({ power: 60 }), hit: true, positiveDamage: true, immune: false, blocked: false })
    state = spendReflection(state)
    expect(state.phase).toBe('spent')
    expect(mirrorActive(state)).toBe(false)
  })
})
