import type { StatusCondition } from '../../types/battle'
import { clamp, glow, line, shard, spark, TAU } from '../move-effects-core'

type Surface = CanvasRenderingContext2D
type Ailment = Exclude<StatusCondition, 'none'>
export type StatusPhase = 'onset' | 'idle' | 'damage' | 'blocked' | 'clear'
const { PI, sin, cos } = Math
const hues = { PSN: '#cb55ff', BRN: '#ff762a', FRZ: '#65edff', SLP: '#bca8ff', PAR: '#ffe453' }
const sides = [-1, 1]

function poison(ctx: Surface, t: number, power: number, count: number) {
  for (let i = 0; i < count; i++) {
    const u = (t * (.48 + (i % 3) * .05) + .383 * i) % 1
    const sign = i % 2 ? 1 : -1
    const x = sign * (78 + 19 * sin(u * 6 + i * 3.2) + 12 * u)
    const y = 80 - u * (126 + 22 * cos(i) + 24 * power)
    const size = (8 + 4 * cos(i * 2.7) + power * 6) * clamp(u * 6)
    const alpha = clamp(sin(PI * u) * 2.4) * (.8 + .2 * power)
    if (u > .88) {
      const d = size * (1 + (u - .88) * 6)
      for (let k = 0; k < 4; k++) {
        const a = k * PI / 2 + i
        spark(ctx, x + d * cos(a), y + d * sin(a), 3, '#ffd9ff', alpha)
      }
      continue
    }
    glow(ctx, x, y, size * 2.4, '#a70bfa', .66 * alpha)
    ctx.save()
    ctx.globalAlpha *= alpha
    ctx.beginPath()
    ctx.arc(x, y, size, 0, TAU)
    ctx.fillStyle = '#7b12bfdb'
    ctx.fill()
    ctx.strokeStyle = '#ec9eff'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x, y, size * .65, PI * 1.05, PI * 1.51)
    ctx.lineWidth = Math.max(1.6, size * .29)
    ctx.strokeStyle = '#fffaff'
    ctx.stroke()
    spark(ctx, x + size * .44, y + size * .42, size * .35, '#ffaaff')
    ctx.restore()
  }
}

function burn(ctx: Surface, t: number, power: number, count: number) {
  for (const s of sides) {
    for (let i = 0; i < 2; i++) {
      const phase = t * 7 + i * 2 + s
      const x = s * (i ? 68 : 95) + 5 * sin(phase * .4)
      const y = (i ? 85 : 63) + 6 * sin(phase * .6)
      const h = (i ? 28 : 44) + sin(phase) * 9 + power * 32
      glow(ctx, x, y - h * .3, 42 + 15 * power, '#ff4f00', .6)
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(s * (12 + 5 * power), h)
      for (const color of ['#f34616', '#ffb526', '#fff9af']) {
        ctx.fillStyle = color
        ctx.beginPath()
        ctx.moveTo(-.2, 0)
        ctx.bezierCurveTo(-1, -.06, -1.15, -.32, -.62, -.56)
        ctx.quadraticCurveTo(-.61, -.4, -.36, -.41)
        ctx.bezierCurveTo(.42, -.58, -.64, -.59, .19 + sin(phase) * .56, -1.1)
        ctx.bezierCurveTo(-.09, -.66, 1.3, -.56, .96, -.2)
        ctx.quadraticCurveTo(.7, .02, -.2, 0)
        ctx.fill()
        ctx.scale(.68, .71)
      }
      ctx.restore()
    }
  }
  for (let i = 0; i < count; i++) {
    const u = (t * .91 + i * .317) % 1
    const x = (i % 2 ? -1 : 1) * (79 + 21 * sin(i * 3.5 + u * 5))
    const y = 78 - u * (144 + 30 * power)
    const a = sin(PI * u)
    glow(ctx, x, y, 11, '#ff5a00', a)
    shard(ctx, x, y, -PI / 2 + cos(i + u * 4) * .5, 13, 6, '#ff8c19', '#fff98e', a)
  }
}

function electric(ctx: Surface, t: number, power: number) {
  for (const s of sides) {
    const beat = (t * .58 + (s === 1 ? .42 : .05)) % 1
    const alpha = Math.max(power, beat < .24 ? sin(beat * PI / .24) : .1)
    const a = Math.floor(t * 12) + s
    const x = s * (92 + 9 * sin(a * 4))
    const y = 8 + cos(t * 3 + s) * 28
    glow(ctx, x, y, 45, '#ffba0a', alpha * .7)
    if (alpha < .15) {
      spark(ctx, x, y, 7, '#fff9a8', .64)
      continue
    }
    ctx.beginPath()
    ctx.moveTo(x + s * 16, y - 48 - power * 25)
    ctx.lineTo(x - s * 12, y - 16)
    ctx.lineTo(x + s * 12, y - 20)
    ctx.lineTo(x - s * 9, y + 13 - 6 * cos(a))
    ctx.lineTo(x + s * 10, y + 8)
    ctx.lineTo(x - s * 17, y + 46 + power * 18)
    ctx.moveTo(x - s * 9, y + 13 - 6 * cos(a))
    ctx.lineTo(x - s * 26, y + 4)
    ctx.lineTo(x - s * 28, y + 19)
    ctx.save()
    ctx.globalAlpha *= alpha
    ctx.strokeStyle = '#e37e00'
    ctx.lineWidth = 10
    ctx.stroke()
    ctx.strokeStyle = '#ffe737'
    ctx.lineWidth = 7
    ctx.stroke()
    ctx.strokeStyle = '#ffffec'
    ctx.lineWidth = 3.5
    ctx.stroke()
    spark(ctx, x + 12 * s, y - 20, 11, '#ffffbf')
    ctx.restore()
  }
}

function sleep(ctx: Surface, t: number, side: number, power: number, wake: number) {
  for (let i = 0; i < 3; i++) {
    const u = (t * .36 + i / 3) % 1
    const x = side * (72 + u * 28 + 7 * sin(u * 8))
    const y = -5 - u * 94 - wake * 36
    const h = 14 + u * 21 + power * 8
    ctx.save()
    ctx.globalAlpha *= clamp(sin(u * PI) * 1.5) * (1 - wake)
    glow(ctx, x, y, h * 1.24, '#8c78ff', .88)
    ctx.translate(x, y)
    ctx.rotate(sin(u * 5 + i) * .23)
    ctx.scale(h, h)
    ctx.beginPath()
    ctx.moveTo(-.32, -.36)
    ctx.lineTo(.33, -.36)
    ctx.lineTo(-.32, .36)
    ctx.lineTo(.33, .36)
    ctx.lineWidth = .34
    ctx.strokeStyle = '#47328d'
    ctx.stroke()
    ctx.lineWidth = .18
    ctx.strokeStyle = '#f3ecff'
    ctx.stroke()
    ctx.restore()
    spark(ctx, x - side * h * .76, y + 9, 6, '#fff4ae', sin(PI * u) * (1 - wake))
  }
}

function freeze(ctx: Surface, t: number, power: number, crack: number, u: number) {
  for (const s of sides) {
    for (let i = 0; i < 3; i++) {
      const x = s * (45 + 18 * i + crack * (16 + i * 11))
      const y = 88 - i * 6 + crack * (crack * 66 - 70 - i * 8)
      const h = (i === 1 ? 76 : 45) * (1 + power * .38)
      ctx.save()
      ctx.globalAlpha *= (.78 + power * .22) * (1 - crack)
      ctx.translate(x, y)
      ctx.rotate(s * ((i - 1) * .39 + .22 + crack * (i - .8) * 3))
      ctx.scale(i === 1 ? 20 : 16, h)
      ctx.fillStyle = '#086ab8'
      ctx.beginPath()
      ctx.moveTo(0, -1)
      ctx.lineTo(-1, -.69)
      ctx.lineTo(-.74, 0)
      ctx.lineTo(.75, 0)
      ctx.lineTo(1, -.7)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#45c9f7'
      ctx.beginPath()
      ctx.moveTo(0, -1)
      ctx.lineTo(.88, -.7)
      ctx.lineTo(.6, -.07)
      ctx.lineTo(-.45, -.22)
      ctx.fill()
      ctx.fillStyle = '#c7fbff'
      ctx.beginPath()
      ctx.moveTo(-1, -.69)
      ctx.lineTo(0, -1)
      ctx.lineTo(.96, -.7)
      ctx.lineTo(0, -.63)
      ctx.lineTo(-.5, -.32)
      ctx.fill()
      ctx.restore()
      line(ctx, x - 9, y - h * .18, x + 6, y - h * .46, 2, '#dcffff', (1 - crack) * .72)
    }
    glow(ctx, s * 69, 58, 48, '#6fefff', .45 * (1 - crack))
    spark(ctx, s * 75, 12 + sin(t * 2) * 7, 10 + sin(t * 4) * 6, '#ffffff', 1 - crack)
    if (u > 0 && u < 1) {
      for (let i = 0; i < 6; i++) {
        const a = i * 2.4
        const x = s * (74 + sin(a) * u * 41)
        const y = 51 - u * (88 + 55 * cos(a)) + (crack ? u * u * 76 : 0)
        shard(ctx, x, y, a + u * 4, 23, 9, '#24bfff', '#f4ffff', sin(PI * u))
      }
    }
  }
}

// The actor's canvas is centred on the sprite. Leave its face and the damage lane clear.
export function drawCondition(ctx: Surface, kind: Ailment, phase: StatusPhase, t: number, u: number, dir: number, quality: number) {
  const clearing = phase === 'clear'
  const pulse = phase !== 'idle' && !clearing
  const power = pulse ? sin(PI * Math.pow(u, .65)) : 0
  const count = Math.max(4, Math.round((7 + power * 6) * quality))
  ctx.save()
  if (clearing && kind !== 'FRZ' && kind !== 'SLP') {
    ctx.globalAlpha *= 1 - u
    ctx.translate(0, -u * 45)
  }
  if (kind === 'PSN') poison(ctx, t, power, count)
  if (kind === 'BRN') burn(ctx, t, power, count)
  if (kind === 'PAR') electric(ctx, t, power)
  if (kind === 'SLP') sleep(ctx, t, dir, power, clearing ? u : 0)
  if (kind === 'FRZ') freeze(ctx, t, power, clearing ? u : 0, u)
  ctx.restore()
  if (phase === 'idle') return
  const color = hues[kind]
  const strength = sin(u * PI)
  const radius = phase === 'damage' ? 119 - 63 * u : phase === 'blocked' ? 112 - 43 * u : 62 + 55 * u
  ctx.save()
  ctx.globalAlpha *= strength
  ctx.beginPath()
  ctx.ellipse(0, 78, radius, radius * .22, 0, 0, TAU)
  ctx.lineWidth = 6
  ctx.strokeStyle = color
  ctx.stroke()
  ctx.lineWidth = 2
  ctx.strokeStyle = '#ffffff'
  ctx.stroke()
  for (const s of sides) {
    glow(ctx, s * 72, 58, 55, color, .64)
    for (let i = 0; i < count / 2; i++) {
      const x = s * (80 + 26 * sin(i * 2 + u))
      const rise = phase === 'damage' ? (1 - u) * .62 : u
      const y = 74 - rise * (98 + cos(i * 8) * 65)
      spark(ctx, x, y, 6 + 3 * sin(i + 3 * u), clearing ? '#ffffef' : color)
      if (clearing) line(ctx, x, y, x - s * 3, y + 13, 2, '#edfff4', .7)
    }
  }
  ctx.restore()
}

export function drawSeedDrain(ctx: Surface, u: number) {
  ctx.save()
  ctx.globalAlpha *= sin(PI * u)
  for (const s of sides) {
    ctx.beginPath()
    ctx.moveTo(s * 17, 87)
    ctx.bezierCurveTo(s * 87, 107, s * 122, 64, s * 84, 44 - 37 * u)
    ctx.lineWidth = 7
    ctx.strokeStyle = '#339f4b'
    ctx.stroke()
    ctx.lineWidth = 3
    ctx.strokeStyle = '#daff80'
    ctx.stroke()
    glow(ctx, s * 84, 44 - 37 * u, 29, '#9cff4a')
    spark(ctx, s * 84, 44 - 37 * u, 12, '#f4ffe6')
    shard(ctx, s * 95, 46, s * -.8, 31, 18, '#48a242', '#c8ff69')
  }
  ctx.restore()
}
