import type { MoveFrame } from '../move-effects-core'
import { clamp01, fract, mote, Mote, tau, veil, Veil } from './materials'
import { refraction, ripple } from './water'

function jet(f: MoveFrame, head: number, tail: number, side: number, gauge: number) {
  const { ctx: c, distance, t, rand } = f
  const width = (u: number) => {
    const pressure = tail > 0 ? Math.sqrt(clamp01((u - tail) * 11)) : 1
    return pressure * gauge * (.38 + u * .78) * (1 + .14 * Math.sin(40 * u - 23 * t) + .085 * Math.sin(89 * u - 35 * t))
  }
  const arc = (u: number) => Math.sin(Math.PI * u) * (-side * (12 + distance * .036) + 4 * Math.sin(17 * u - 13 * t))
  if (head - tail <= .002) return
  const path = new Path2D()
  for (const sign of [-1, 1]) for (let i = 0; i <= 56; i++) {
    const u = tail + (head - tail) * (sign === 1 ? 1 - i / 56 : i / 56)
    const x = distance * u, y = arc(u) + width(u) * (sign + .14 * Math.sin(84 * u + sign * 11 - 33 * t))
    if (!i && sign === -1) path.moveTo(x, y)
    else path.lineTo(x, y)
  }
  path.closePath()
  c.save()
  c.clip(path)
  const x = distance * tail, span = distance * (head - tail)
  const color = c.createLinearGradient(0, -gauge * 2.1, 0, gauge * 1.15)
  color.addColorStop(0, '#1590dc')
  color.addColorStop(.49, '#0354cc')
  color.addColorStop(.73, '#1ecdf8')
  color.addColorStop(1, '#10428e')
  c.fillStyle = color
  c.fill(path)
  refraction(c, t * 2, x, -gauge * 3.5, span, gauge * 6, .94)
  for (let j = 0; j < 11; j++) {
    const root = j * 2.412
    c.beginPath()
    for (let i = 0; i <= 34; i++) {
      const u = tail + (head - tail) * i / 34
      const y = arc(u) + Math.cos(root + u * 14 - t * 17) * width(u) * .93
      if (!i) c.moveTo(distance * u, y)
      else c.lineTo(distance * u, y)
    }
    c.lineWidth = gauge * (.08 + rand(j + 91) * .17)
    c.strokeStyle = ['#75ffff8a', '#c5ffff8c', '#124fa96b', '#ffffffcb'][j % 4]
    c.stroke()
  }
  c.restore()
  for (let i = 0; i < 76; i++) {
    const u = tail + fract(rand(i + 34) + 2.8 * t) * (head - tail)
    const phase = rand(i + 48) * tau
    const spray = Math.cos(phase + t * 8) * (1 + .95 * rand(i + 37))
    const w = width(u)
    const px = u * distance, py = arc(u) + spray * w
    if (i % 4 === 0) mote(c, Mote.foam, px, py, w * 4.5, w * 1.9, .84, .13 * Math.sin(phase + u * 11))
    else mote(c, Mote.flare, px, py, 10 + rand(i) * w * 2.6, 7 + w * .34, .92, (u - .5) * .3 * side)
  }
  const tip = width(head)
  mote(c, Mote.ice, head * distance, arc(head), tip * 5.6, tip * 4.2, .98)
  mote(c, Mote.foam, head * distance, arc(head), tip * 3.2, tip * 2.8, 1, t * 6)
}

function breaker(f: MoveFrame, travel: number, side: number) {
  const { ctx: c, t, angle, rand } = f
  c.save()
  c.translate(f.distance * travel, 0)
  c.rotate(-angle)
  const height = .56 + .71 * travel
  c.scale(side * height, height)
  c.translate(-7, 27)
  const curl = 10 * Math.sin(t * 12)
  const wave = new Path2D()
  wave.moveTo(-138, 15)
  wave.bezierCurveTo(-56, -14, -95, -115, -9, -116 + curl)
  wave.bezierCurveTo(58, -112, 77, -53, 36, -38)
  wave.bezierCurveTo(43, -79, -21, -88, -15, -31)
  wave.quadraticCurveTo(-8, 11, 80, 4)
  wave.quadraticCurveTo(-21, 33, -138, 15)
  const grad = c.createLinearGradient(-48, -107, -7, 12)
  grad.addColorStop(0, '#d8fff8')
  grad.addColorStop(.33, '#18d5f4')
  grad.addColorStop(.72, '#146bcc')
  grad.addColorStop(1, '#12317ab5')
  c.fillStyle = grad
  c.fill(wave)
  c.save()
  c.clip(wave)
  refraction(c, t * 2.8, -145, -134, 250, 175, 1)
  veil(c, Veil.mist, -42, -62, 228, 171, .94, -.84)
  c.restore()
  for (let i = 0; i < 49; i++) {
    const a = i / 48 * 3.22 - 3.14
    const q = 1 - Math.sin(a) * .23
    const x = Math.cos(a) * 59 * q - 6, y = Math.sin(a) * (52 - curl) - 57
    mote(c, Mote.foam, x, y, 37, 22 + 26 * rand(i), .94, a + 3 * t)
    const p = fract(t * 2 + rand(i + 100))
    mote(c, Mote.ice, x + Math.cos(a) * 49 * p, y + 49 * Math.sin(a) * p + p * p * 23, 10, 18, 1 - p, a)
  }
  mote(c, Mote.splash, -26, -4, 237, 91)
  c.restore()
}

export function drawWaterMove(f: MoveFrame) {
  const { ctx: c, p, age, t, id, angle, kind, rand, distance } = f
  const side = Math.cos(angle) >= 0 ? 1 : -1
  const power = id === 'hydropump' || kind === 'surge' ? 1.48 : id === 'watergun' ? .8 : 1
  const time = Math.max(0, age), travel = clamp01((p - .22) / .78)
  const head = travel ** 1.25, tail = clamp01(travel - .91 + time * 3.7)
  c.save()
  c.globalAlpha *= clamp01(p * 6)
  if (kind === 'surge') {
    c.save()
    c.globalAlpha *= clamp01(1 - time * 4)
    if (head > 0) breaker(f, head, side)
    c.restore()
  } else if (kind === 'spray') {
    for (let i = 0; i < 26; i++) {
      const u = travel + time * 3.8 - rand(i) * .85
      if (u <= 0 || u > 1) continue
      const q = 18 + 27 * rand(i + 42), a = i * 3.73 + t * 8
      const x = distance * u, y = Math.sin(u * Math.PI) * (Math.sin(a) * 45 - 14 * side)
      mote(c, Mote.ice, x, y, q * 1.4, q * 1.4, .77)
      mote(c, Mote.ripple, x, y, q, q, 1, a)
      mote(c, Mote.star, x - q * .19, y - q * .18, q * .5, q * .5, .98, a)
    }
  } else {
    jet(f, head, tail, side, power * (id === 'watergun' ? 11 : 15))
    if (id === 'hydropump') {
      for (let i = 0; i < 4; i++) {
        const u = (t * 2.8 + i / 4) % 1
        if (u <= tail || u >= head) continue
        const y = Math.sin(Math.PI * u) * (-side * (12 + distance * .036) + 4 * Math.sin(17 * u - 13 * t))
        const radius = 15 + 23 * u
        mote(c, Mote.ripple, distance * u, y, radius * 2.7, radius, .9, Math.PI / 2)
      }
    }
  }
  if (age >= 0) {
    c.translate(distance, 0)
    c.rotate(-angle)
    const a = clamp01(age / .6)
    const energy = Math.sin(Math.PI * Math.sqrt(a))
    const sizeFactor = power * (id === 'watergun' ? .75 : 1)
    c.scale(side * sizeFactor, sizeFactor)
    if (id === 'hydropump') {
      for (const sign of [-1, 1]) for (let i = 0; i < 8; i++) {
        const u = (i + 1) / 8 * Math.sqrt(a)
        const reach = u * 108 * f.targetScale
        mote(c, Mote.foam, sign * reach, -Math.sin(u * Math.PI) * 46 + u * 27,
          54 - u * 21, 39 - u * 20, 1 - a, sign * (u * 3 - 1.2))
      }
    }
    ripple(c, 0, 32, 221, a, 1.35, .35)
    mote(c, Mote.splash, 12 * a, -9 * a, 98 + 192 * a, 94 + 133 * a, 1 - a)
    veil(c, Veil.mist, 23 * a, -27 * a, 120 + 194 * a, 67 + 130 * a, .66 * energy, -.17)
    for (let i = 0; i < 54; i++) {
      const vx = 34 + (rand(i + 23) - .5) * 225
      const vy = -171 * rand(i + 113) + 42
      const size = 5 + 17 * rand(i + 232)
      mote(c, i % 4 ? Mote.ice : Mote.splash, vx * a, vy * a + 117 * a * a,
        size, size * 1.7, 1 - a, Math.atan2(vy + 234 * a, vx) + Math.PI / 2)
    }
  }
  c.restore()
}
