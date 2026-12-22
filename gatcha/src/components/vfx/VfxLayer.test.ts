import { describe, expect, it } from 'vitest'
import { drawEvent } from './VfxLayer'
import { capturePose } from './capture'
import { CAPTURE_MS, makeVfxEvent, VFX_KINDS } from '../../types/vfx'

function stubContext() {
  const calls: string[] = []
  const gradient = { addColorStop: () => undefined }
  const ctx = {
    globalAlpha: 1,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineJoin: 'round',
    lineCap: 'round',
    createRadialGradient: () => {
      calls.push('createRadialGradient')
      return gradient
    },
    createLinearGradient: () => {
      calls.push('createLinearGradient')
      return gradient
    },
    measureText: (text: string) => ({ width: text.length * 8 }),
    roundRect: () => calls.push('roundRect'),
    fillText: (text: string) => calls.push(text),
    fillRect: () => calls.push('fillRect'),
    clearRect: () => calls.push('clearRect'),
    beginPath: () => calls.push('beginPath'),
    arc: () => calls.push('arc'),
    fill: () => calls.push('fill'),
    stroke: () => calls.push('stroke'),
    moveTo: () => calls.push('moveTo'),
    lineTo: () => calls.push('lineTo'),
    quadraticCurveTo: () => calls.push('quadraticCurveTo'),
    save: () => calls.push('save'),
    restore: () => calls.push('restore'),
    translate: () => calls.push('translate'),
    rotate: () => calls.push('rotate'),
    scale: () => calls.push('scale'),
    setTransform: () => calls.push('setTransform'),
  }
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls }
}

describe('VfxLayer çizim yolu', () => {
  it('dokuz olay türünün hepsi hata vermeden çizer', () => {
    for (const kind of VFX_KINDS) {
      const { ctx, calls } = stubContext()
      const event = makeVfxEvent(kind, kind === 'weatherShift' ? 'arena' : 'player', 3, { type: 'Fire' })
      expect(() => drawEvent(ctx, event, 0.5, 596, 320)).not.toThrow()
      if (kind === 'cast' || kind === 'impact') {
        expect(calls).toHaveLength(0)
      } else {
        expect(calls.length).toBeGreaterThan(0)
      }
    }
  })

  it('yaşam döngüsünün her aşamasında çizim yapar', () => {
    for (const t of [0, 0.15, 0.5, 0.85, 1]) {
      const { ctx } = stubContext()
      const event = makeVfxEvent('awaken', 'player', 5, { type: 'Dragon' })
      expect(() => drawEvent(ctx, event, t, 596, 320)).not.toThrow()
    }
  })

  it('yakalama olayı uçuş ve sallanma evrelerini ayırır', () => {
    const flight = stubContext()
    drawEvent(flight.ctx, makeVfxEvent('catch', 'foe', 2), 0.2, 596, 320)
    expect(flight.calls.filter((c) => c === 'arc').length).toBeGreaterThan(0)

    const shake = stubContext()
    drawEvent(shake.ctx, makeVfxEvent('catch', 'foe', 2), 0.55, 596, 320)
    expect(shake.calls.filter((c) => c === 'fillRect').length).toBeGreaterThan(0)

    const star = stubContext()
    drawEvent(star.ctx, makeVfxEvent('catch', 'foe', 2, { capture: { ball: 'pokeball', caught: true } }), 0.95, 596, 320)
    expect(star.calls).toContain('YAKALANDI!')
    expect(star.calls.filter(c => c === 'lineTo').length).toBeGreaterThanOrEqual(30)

    const escaped = stubContext()
    drawEvent(escaped.ctx, makeVfxEvent('catch', 'foe', 2, { capture: { ball: 'pokeball', caught: false } }), 0.95, 596, 320)
    expect(escaped.calls).toContain('KURTULDU!')
    expect(escaped.calls).not.toContain('YAKALANDI!')
  })

  it('temastan sonra Pokémon topa girer, top yerde üç kez sallanır ve yalnız kaçışta Pokémon geri gelir', () => {
    const pose = (ms: number, caught = true) => capturePose(ms, caught, 600, 300, 140)
    const hit = pose(CAPTURE_MS.contact)
    expect(hit.x).toBe(hit.target)
    expect(hit.y).toBeCloseTo(hit.hit)
    expect(hit.scale).toBe(1)
    expect(pose(CAPTURE_MS.close).scale).toBe(0)
    for (const start of CAPTURE_MS.shakes) {
      const right = pose(start+120)
      const left = pose(start+270)
      expect(right.x).toBeGreaterThan(hit.x)
      expect(left.x).toBeLessThan(hit.x)
      expect(right.y+right.r).toBeCloseTo(hit.ground)
      expect(left.y).toBe(right.y)
      expect(left.scale).toBe(0)
    }
    expect(pose(CAPTURE_MS.end).scale).toBe(0)
    expect(pose(CAPTURE_MS.end, false).scale).toBeCloseTo(1)
    expect(pose(CAPTURE_MS.end, false).bodyY).toBeCloseTo(0)
  })

  it('kalkan kırılması beyaz flaş ve cam parçaları üretir', () => {
    const { ctx, calls } = stubContext()
    drawEvent(ctx, makeVfxEvent('shieldBreak', 'foe', 9), 0.05, 596, 320)
    expect(calls).toContain('fillRect')
    expect(calls.filter((c) => c === 'moveTo').length).toBeGreaterThan(10)
  })

  it('hava değişimi tüm sahneyi kaplayan degrade çizer', () => {
    const { ctx, calls } = stubContext()
    drawEvent(ctx, makeVfxEvent('weatherShift', 'arena', 4, { type: 'Water' }), 0.4, 596, 320)
    expect(calls).toContain('createLinearGradient')
    expect(calls).toContain('fillRect')
  })
})
