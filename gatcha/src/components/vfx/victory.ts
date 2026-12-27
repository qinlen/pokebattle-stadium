import { noise } from '../ceremonyArt'
import { vfxScale } from '../../utils/vfxQuality'
import { foil, mote, Mote, ray, Ray, smooth, tau, veil, Veil, type Brush } from './materials'
import type { PaintMoment } from './Moment'

function bloom(c: Brush, x: number, y: number, radius: number, t: number, seed: number, cool: boolean) {
  if (t <= 0 || t >= 1) return
  const flare = smooth(t / .08) * (1 - smooth(t / .56))
  const spread = 1 - (1 - t) ** 3
  const core = radius * (1 + spread)
  if (!cool) ray(c, Ray.burst, x, y, core * 1.6, core * 1.6, flare, seed + t * .33)
  mote(c, cool ? Mote.ice : Mote.gold, x, y, core, core, flare)
  for (let i = 0; i < 38 * vfxScale(); i++) {
    const a = i * 2.4 + seed
    const length = radius * (.51 + noise(i + seed) * .62)
    const alpha = smooth(t * 15) * (1 - smooth((t - .26) / .72))
    const drop = radius * t * t * .85
    const dx = length * Math.cos(a), dy = length * Math.sin(a)
    const px = x + spread * dx, py = y + spread * dy + drop
    const size = radius * (.04 + .17 * noise(i + 86))
    const angle = Math.atan2(dy * 3 * (1 - t) ** 2 + 1.7 * t * radius, dx * 3 * (1 - t) ** 2)
    mote(c, cool ? Mote.ice : Mote.gold, px, py, size * 1.6, size * 1.6, alpha)
    mote(c, Mote.flare, px, py, size * (3.4 - 2.6 * t), size * .24, alpha, angle)
    if (i % 3 === 0) mote(c, Mote.star, px, py, size * 1.3, size * 1.8, alpha * (.6 + .4 * Math.sin(a + 32 * t)), a + t)
  }
}

export const paintVictory: PaintMoment = (c, w, h, p, emblem) => {
  const size = Math.min(w, h)
  const { x, y, width } = emblem
  const s = width || size * .5
  const strength = smooth(p * 17) * (1 - smooth((p - .46) / .52))
  const rise = smooth(p * 5)
  const charge = Math.sin(p * Math.PI)
  const span = s * (1.36 + rise * 1.25)
  const heroX = w * .25, foot = h * .88
  veil(c, Veil.sun, heroX + .065 * w, h * .45, size * 1.72, h * 1.53, strength, .25)
  veil(c, Veil.sun, x, y + h * .33, s * 2.1, h * 1.47, strength * .81, -.13)
  ray(c, Ray.burst, x, y, span * 1.7, span * 1.64, strength, .82 * p)
  ray(c, Ray.burst, x, y, span * 1.2, span * 1.2, strength * .74, 1.66 - p * .53)
  ray(c, Ray.gold, x, y, s * (1.02 + .27 * rise), s * (1.02 + .27 * rise), strength * .96, p * 1.56)
  mote(c, Mote.gold, x, y, span * .82, span * .71, strength)
  mote(c, Mote.star, x, y, span, span * .29, strength * .9)
  const aura = size * (.24 + .57 * rise + .06 * Math.sin(tau * p))
  ray(c, Ray.gold, heroX, foot, aura, aura * .247, strength, .015)
  mote(c, Mote.gold, heroX, foot, aura, aura * .28, strength * .92)
  for (let i = 0; i < 48 * vfxScale(); i++) {
    const t = (p - noise(i + 7) * .57) / .41
    if (t < 0 || t > 1) continue
    const a = i * 2.4 + t * 3.31
    const dx = Math.cos(a) * size * (.13 + .14 * noise(i))
    const px = heroX + dx * (1 - .45 * t)
    const py = foot + Math.sin(a) * .06 * size - t * size * (.27 + .31 * noise(i + 19))
    const r = size * (.02 + noise(i + 92) * .043)
    const alpha = Math.sin(Math.PI * t) * strength
    mote(c, Mote.gold, px, py, r * 1.63, r * 1.63, alpha)
    mote(c, Mote.star, px, py, r, 1.66 * r, alpha, t * .52)
  }
  bloom(c, w * .18, h * .24, size * .22, (p - .068) / .39, 38, false)
  bloom(c, w * .52, h * .34, size * .19, (p - .196) / .38, 27, true)
  bloom(c, w * .91, h * .22, size * .21, (p - .297) / .36, 70, false)
  bloom(c, w * .34, h * .21, size * .25, (p - .446) / .39, 54, false)

  // Konfetiler ilk fırlayışın ardından hava direnciyle yavaşlayıp dönerek düşer.
  for (let i = 0; i < 144 * vfxScale(); i++) {
    const depth = noise(i + 163)
    const t = (p - .04 - .35 * noise(i + 73)) / (.53 + .28 * depth)
    if (t < 0 || t > 1) continue
    const dir = i % 2 ? 1 : -1
    const drag = 1 - Math.exp(-4 * t)
    const turn = (13 + noise(i) * 15) * t + i
    const px = w * (.5 + dir * (.53 - drag * (.08 + .92 * noise(i + 83)))) + Math.sin(turn * .57) * t * size * .077
    const py = h * (1.04 - (.76 + noise(i + 37) * .74) * (1 - Math.exp(-7 * t)) + 1.55 * t * t) + Math.cos(turn) * t * size * .023
    if (py > h + 36 || py < -36) continue
    const span = size * (.011 + .042 * depth ** 2)
    const width = span * (.17 + Math.abs(Math.cos(turn)))
    const alpha = (.55 + .45 * depth) * smooth(charge / .52) * (1 - smooth((t - .76) / .24))
    foil(c, i % 8, px, py, width, span * 1.47, alpha, turn * .51)
    if (depth > .56) {
      const flash = Math.max(0, Math.sin(turn + .3)) ** 14
      mote(c, Mote.star, px, py, span * 2.64, span * 2.64, alpha * flash, -turn * .22)
    }
  }
}
