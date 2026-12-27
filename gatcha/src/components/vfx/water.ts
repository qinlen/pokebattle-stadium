import caustics from '../../assets/vfx/caustics.webp'
import { fract, mote, Mote, tau, type Brush } from './materials'

const light = typeof Image === 'undefined' ? undefined : new Image()
if (light) {
  light.decoding = 'async'
  light.src = caustics
}
export const waterReady = light?.decode?.().catch(() => undefined)

// Her karede 2 px taşma kenarı var. Işık alanı hem zaman hem konumda dikişsiz döner.
export function refraction(c: Brush, t: number, x: number, y: number, w: number, h: number, strength: number) {
  if (!light?.complete || !light.naturalWidth) return
  const time = t * 9.6
  const frame = Math.floor(time) % 32
  const mix = fract(time)
  const alpha = c.globalAlpha
  for (let i = 0; i < 2; i++) {
    const f = (frame + i) % 32
    c.globalAlpha = alpha * strength * (i ? mix : 1 - mix)
    c.drawImage(light, 2 + f % 8 * 196, 2 + Math.floor(f / 8) * 196, 192, 192, x, y, w, h)
  }
  c.globalAlpha = alpha
}

export function ripple(c: Brush, x: number, y: number, width: number, age: number, energy: number, flat = .48) {
  if (age >= 1 || age < 0) return
  const size = width * (.09 + .91 * age ** .68)
  const opacity = (1 - age) ** 1.35 * energy
  mote(c, Mote.ripple, x, y, size, size * flat, opacity)
  if (age < .44 && energy > .8) {
    mote(c, Mote.splash, x, y - size * .12, size * .86, size * .78, opacity * (1 - age / .44))
    for (let i = 0; i < 6; i++) {
      const a = i * tau / 6 + .65
      const z = Math.sin(age / .44 * Math.PI) * (i % 2 ? .14 : .095)
      mote(c, Mote.ice, x + Math.cos(a) * size * .47, y + Math.sin(a) * size * .23 - z * width, width * .08, width * .107, opacity)
    }
  }
}
