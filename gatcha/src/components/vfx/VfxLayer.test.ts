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
    strokeText: () => calls.push('strokeText'),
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
    drawEvent(flight.ctx, makeVfxEvent('catch', 'foe', 2), (CAPTURE_MS.contact + 100) / CAPTURE_MS.end, 596, 320)
    expect(flight.calls.filter((c) => c === 'arc').length).toBeGreaterThan(0)

    const shake = stubContext()
    drawEvent(shake.ctx, makeVfxEvent('catch', 'foe', 2), 0.55, 596, 320)
    expect(shake.calls.filter((c) => c === 'fillRect').length).toBeGreaterThan(0)

    const star = stubContext()
    drawEvent(star.ctx, makeVfxEvent('catch', 'foe', 2, { capture: { ball: 'pokeball', caught: true } }), 0.8, 596, 320)
    expect(star.calls).toContain('YAKALANDI!')
    expect(star.calls.filter(c => c === 'quadraticCurveTo').length).toBeGreaterThanOrEqual(36)

    const escaped = stubContext()
    drawEvent(escaped.ctx, makeVfxEvent('catch', 'foe', 2, { capture: { ball: 'pokeball', caught: false } }), 0.95, 596, 320)
    expect(escaped.calls).toContain('KURTULDU!')
    expect(escaped.calls).not.toContain('YAKALANDI!')
  })

  it('sonuç yazısı yalnızca top kapandıktan veya Pokémon sahaya döndükten sonra çizilir', () => {
    for (const caught of [true, false]) {
      const event = makeVfxEvent('catch', 'foe', 1, { capture: { ball: 'pokeball', caught } })
      const text = caught ? 'YAKALANDI!' : 'KURTULDU!'
      const before = stubContext()
      const ms = caught ? CAPTURE_MS.close - 1 : CAPTURE_MS.verdict + 850
      drawEvent(before.ctx, event, ms / event.duration, 360, 280)
      expect(before.calls).not.toContain(text)
      for (let t = 0; t < event.duration; t += 10) {
        const pose = capturePose(t, caught, 360, 280, 90)
        if (pose.label === 0) continue
        expect(pose.scale).toBeCloseTo(caught ? 0 : 1)
        if (caught) expect(pose.open).toBe(0)
        else expect(pose.bodyY).toBeCloseTo(0)
      }
    }
  })

  it('yalnızca başarılı yakalamada topun parıltısı daha uzun sürer', () => {
    const duration = (caught: boolean) => makeVfxEvent('catch', 'foe', 1, { capture: { ball: 'pokeball', caught } }).duration
    expect(duration(false)).toBe(CAPTURE_MS.end)
    expect(duration(true)).toBe(CAPTURE_MS.end + 950)
    expect(capturePose(CAPTURE_MS.end + 450, true, 600, 300, 140).burst).toBeGreaterThan(.5)
    expect(capturePose(duration(true), true, 600, 300, 140).burst).toBe(0)
  })

  it('temastan sonra Pokémon topa girer, top yerde üç kez sallanır ve yalnız kaçışta Pokémon geri gelir', () => {
    const pose = (ms: number, caught = true) => capturePose(ms, caught, 600, 300, 140)
    const hit = pose(CAPTURE_MS.contact)
    expect(hit.x).toBe(hit.target)
    expect(hit.y).toBeCloseTo(hit.hit)
    expect(hit.scale).toBe(1)
    const rebound = pose(CAPTURE_MS.rebound)
    expect(rebound.x).toBeLessThan(hit.x)
    expect(rebound.y).toBeLessThan(hit.y)
    expect(rebound.open).toBe(0)
    expect(pose(CAPTURE_MS.pull).scale).toBe(1)
    const pulling = pose((CAPTURE_MS.pull+CAPTURE_MS.close)/2)
    expect(pulling.open).toBe(1)
    expect(pulling.bodyX).toBeLessThan(0)
    expect(pulling.bodyY).toBeLessThan(0)
    expect(pulling.target+pulling.bodyX).toBeGreaterThan(pulling.x)
    expect(pulling.hit+pulling.bodyY).toBeGreaterThan(pulling.y)
    expect(pose(CAPTURE_MS.close).scale).toBe(0)
    const falling = pose((CAPTURE_MS.close+CAPTURE_MS.land)/2)
    expect(falling.y).toBeGreaterThan(rebound.y)
    expect(falling.y+falling.r).toBeLessThan(hit.ground)
    expect(falling.pulse).toBe(0)
    expect(CAPTURE_MS.shakes[0]).toBe(CAPTURE_MS.land)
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
