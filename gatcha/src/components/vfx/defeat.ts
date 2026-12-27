import { noise } from '../ceremonyArt'
import { vfxScale } from '../../utils/vfxQuality'
import { fracture, splinter, mote, Mote, ray, Ray, smooth, tau, veil, Veil } from './materials'
import type { PaintMoment } from './Moment'

export const paintDefeat: PaintMoment = (c, w, h, p, emblem) => {
  const { x, y, width } = emblem
  const size = Math.min(w, h)
  const s = width || size * .51
  const weight = smooth(p / .14) * (1 - smooth((p - .38) / .62))
  const strike = smooth((p - .067) / .044) * (1 - smooth((p - .118) / .152))
  const sink = smooth((p - .19) / .78)
  const pool = size * (.9 - .67 * sink)
  const floor = h * .87
  const heart = w * .25
  const shadow = c.createRadialGradient(w * .74, h * .52, 0, w * .74, h * .52, w * .83)
  shadow.addColorStop(0, '#10225500')
  shadow.addColorStop(.54, '#18173493')
  shadow.addColorStop(1, '#090d21ea')
  c.globalAlpha = weight
  c.fillStyle = shadow
  c.fillRect(0, 0, w, h)
  c.globalAlpha = 1

  for (let i = 0; i < 5; i++) {
    const direction = i % 2 ? 1 : -1
    const drift = .29 * (1 - .68 * sink) * direction
    const py = h * (.91 + .13 * Math.cos(i * 4) - .24 * p)
    veil(c, Veil.cloud, w * (.33 + drift) + size * .14 * Math.sin(i), py,
      w * .91, size * (.51 + .35 * p), weight * .83, direction * .11)
  }
  veil(c, Veil.mist, heart, floor, pool * 1.38, pool * .3, weight * .79, -.06)
  mote(c, Mote.arc, heart, floor, pool, pool * .23, weight * .6)
  mote(c, Mote.ice, heart, floor, pool * .57, pool * .19, weight * .63)
  const shatter = smooth((p - .081) / .077)
  fracture(c, x, y, s * (1.16 + 1.64 * shatter), shatter * (1 - smooth((p - .24) / .48)))
  ray(c, Ray.lens, x, y, s * 2.65, s * .68, strike * .94, -.14)
  mote(c, Mote.fire, x, y, s * (1.3 - .73 * sink), s, weight * .74)
  for (let i = 0; i < 42 * vfxScale(); i++) {
    const t = (p - .09 - noise(i + 27) * .089) / (.35 + noise(i + 31) * .46)
    if (t < 0 || t >= 1) continue
    const a = 2.4 * i
    const distance = (.46 + .92 * noise(i + 8)) * s * (1 - (1 - t) ** 4)
    const px = x + Math.cos(a) * distance
    const py = y + Math.sin(a) * distance * .61 + size * (.92 * t * t - .13 * t)
    const spread = s * (.022 + .088 * noise(i + 5) ** 3)
    const spin = a + (i % 2 ? 1 : -1) * t * (4 + 7 * noise(i + 19))
    const alpha = smooth(t * 14) * (1 - smooth((t - .32) / .68))
    splinter(c, i % 4, px, py, spread * (.22 + Math.abs(Math.sin(spin))), spread * 1.62, alpha, spin)
    mote(c, Mote.flare, px, py, 2.2 * spread, spread * .33, Math.max(0, Math.cos(spin)) ** 10 * alpha, spin)
  }
  // Küller alanın içinden, farklı derinliklerde zemine doğru çöker.
  for (let i = 0; i < 106 * vfxScale(); i++) {
    const t = (p - .5 * noise(i)) / (.36 + noise(i + 78) * .35)
    if (t < 0 || t >= 1) continue
    const a = tau * noise(i + 51) + t * 4
    const z = noise(i + 91)
    const px = w * (noise(i + 65) * .82 - .09 * t) + size * .044 * Math.sin(a)
    const py = h * (.83 * noise(i + 16) + t * .52) + size * .016 * Math.cos(a)
    const r = size * (.011 + z ** 2 * .038)
    const alpha = weight * Math.sin(t * Math.PI) * (.52 + z * .46)
    mote(c, i % 6 === 0 ? Mote.fire : Mote.ice, px, py, r, r, alpha * .59)
    mote(c, i % 6 === 0 ? Mote.coal : Mote.crystal, px, py, r * .39, r * .55, alpha, a)
  }
}
