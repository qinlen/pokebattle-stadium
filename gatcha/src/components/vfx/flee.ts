import { noise } from '../ceremonyArt'
import { vfxScale } from '../../utils/vfxQuality'
import type { PaintMoment } from './Moment'
import { smooth, veil, Veil } from './materials'

// Savaştan haritaya sakin, okunaklı geri çekilme geçişi: kısa bir karartma perdesi ve hafif rüzgâr çizgileri.
export const paintFlee: PaintMoment = (c, w, h, p) => {
  const size = Math.min(w, h)
  const power = smooth(p * 5) * (1 - smooth((p - .22) / .78))
  if (power <= 0.004) return

  c.save()

  // 1. Yumuşak kenar vinyeti: haritayı örtmeden kısa bir sahne geçişi hissi verir.
  const vignette = c.createRadialGradient(w * .5, h * .5, size * (.18 + .42 * p), w * .5, h * .5, Math.hypot(w, h) * .62)
  vignette.addColorStop(0, 'rgba(10, 18, 32, 0)')
  vignette.addColorStop(1, `rgba(10, 18, 32, ${(power * .24).toFixed(3)})`)
  c.fillStyle = vignette
  c.fillRect(0, 0, w, h)

  // 2. Hafif adım tozu (mavi dalga yerine yumuşak, düşük opaklıklı nötr toz bulutu).
  for (let i = 0; i < 3; i++) {
    const spread = (i - 1) * size * .14
    const px = w * (.54 - .16 * p) + spread
    const py = h * (.56 + .05 * i)
    veil(c, Veil.dust, px, py, size * (.46 + .18 * p), size * .2, power * .14, -.08)
  }

  // 3. Az sayıda, sola doğru süzülen ince geri çekilme çizgileri.
  const streakCount = Math.max(6, Math.round(14 * vfxScale()))
  c.lineCap = 'round'
  for (let i = 0; i < streakCount; i++) {
    const startDelay = .18 * noise(i + 41)
    const t = (p - startDelay) / (.62 + .2 * noise(i + 97))
    if (t <= 0 || t >= 1) continue
    const y = h * (.14 + .72 * noise(i + 17))
    const x0 = w * (.18 + .74 * noise(i + 73)) - w * .22 * t
    const len = size * (.06 + .09 * noise(i + 123)) * (1 - .35 * t)
    const alpha = Math.sin(t * Math.PI) * power * .26
    if (alpha <= 0.005) continue
    const grad = c.createLinearGradient(x0, y, x0 + len, y)
    grad.addColorStop(0, `rgba(226, 236, 248, ${alpha.toFixed(3)})`)
    grad.addColorStop(1, 'rgba(226, 236, 248, 0)')
    c.strokeStyle = grad
    c.lineWidth = 1.25 + noise(i + 205) * 1.1
    c.beginPath()
    c.moveTo(x0, y)
    c.lineTo(x0 + len, y + 1.5)
    c.stroke()
  }

  c.restore()
}
