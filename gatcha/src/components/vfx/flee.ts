import { noise } from '../ceremonyArt'
import { vfxScale } from '../../utils/vfxQuality'
import type { PaintMoment } from './Moment'
import { Mote, mote, smooth, tau, veil, Veil } from './materials'

// Hızlanan kameranın önünde, uzak yapraklar rüzgâra daha geç katılır.
export const paintFlee: PaintMoment = (c, w, h, p) => {
  const size = Math.min(w, h)
  const power = smooth(p * 6) * (1 - smooth((p - .32) / .68))
  const x = w * (.54 - .12 * p), y = h * (.58 - .08 * p)
  const reach = .14 + 1.34 * p * p
  for (let i = 0; i < 7; i++) {
    const a = (i + p * .61) * tau / 7
    const k = (.59 + noise(i) * .21) * Math.sqrt(reach)
    const px = x + Math.cos(a) * w * k, py = y + Math.sin(a) * h * k
    veil(c, i % 3 ? Veil.mist : Veil.dust, px, py, size * 1.32, size * .43, power * .77, a + .31)
  }
  for (let i = 0; i < 104 * vfxScale(); i++) {
    const t = (p - .29 * noise(i + 54)) / (.48 + .31 * noise(i + 193))
    if (t <= 0 || t >= 1) continue
    const a = tau * noise(i) + .53 * t
    const d = .048 + noise(i + 88) * .26 + .78 * t ** 2
    const dx = Math.cos(a) * w, dy = Math.sin(a) * h
    const px = x + dx * d, py = y + dy * d
    const span = size * (.011 + .09 * t * t) * (.52 + noise(i + 45))
    const alpha = Math.sin(t * Math.PI) * power
    const tilt = Math.atan2(dy, dx) + .17
    mote(c, Mote.flare, px, py, span * 6, span * .24, alpha * .68, tilt)
    if (i % 3 === 0) {
      const turn = Math.cos(t * 15 + i)
      mote(c, i % 2 ? Mote.leaf : Mote.copper, px, py, span * 1.43, span * (.22 + Math.abs(turn)), alpha, tilt + turn)
    } else mote(c, i % 5 ? Mote.ice : Mote.gold, px, py, span * 2, span * .52, alpha, tilt)
  }
}
