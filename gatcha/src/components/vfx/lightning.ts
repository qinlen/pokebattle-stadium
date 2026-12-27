import lightningUrl from '../../assets/vfx/lightning.webp'
import { Mote, mote, smooth, type Brush } from './materials'

let clouds: HTMLImageElement | undefined

export function prepareLightning() {
  if (!clouds) {
    clouds = new Image()
    clouds.decoding = 'async'
    clouds.src = lightningUrl
    void clouds.decode?.().catch(() => undefined)
  }
}

export function rainFlashes(start: number) {
  prepareLightning()
  // Görsel rastgelelik, karşılaşma ve savaş zarlarından bağımsızdır.
  let seed = Math.floor((performance.timeOrigin + performance.now()) * 1000)
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  let next = start + 3.5 + 5.2 * random()
  let onset = -Infinity, power = 0, echo = 0, delay = 0
  let x = 0, y = 0, width = 0, side = 1, cell = 0
  return (c: Brush, w: number, h: number, time: number, ox: number, oy: number) => {
    if (time >= next) {
      onset = time
      next = onset + 7.2 + 13.8 * random()
      power = .6 + .4 * random()
      echo = random() < .47 ? .36 + .28 * random() : 0
      delay = .24 + random() * .17
      side = random() < .5 ? -1 : 1
      cell = Math.floor(random() * 4)
      width = Math.min(w * 1.32, h * 1.42) * (.69 + .38 * random())
      x = ox + w * (.12 + .76 * random())
      y = oy + width * (.14 + random() * .12)
    }
    const t = time - onset
    if (t > 1.28 || !clouds?.naturalWidth) return
    const after = Math.max(0, t - delay)
    const peak = smooth(t / .073) * Math.exp(-Math.max(0, t - .073) * 9)
    const secondary = echo * smooth(after / .058) * Math.exp(-Math.max(0, after - .058) * 10)
    const tail = smooth(t / .076) * Math.exp(-t * 3.95) * (1 - smooth((t - .8) / .48))
    const intensity = power * (peak + secondary + tail * .33)
    const px = x - ox, py = y - oy
    c.save()
    c.translate(px, py)
    c.scale(side, 1)
    const alpha = c.globalAlpha
    c.globalAlpha = alpha * Math.min(1, intensity)
    c.drawImage(clouds, cell % 2 * 512 + 1, Math.floor(cell / 2) * 512 + 1, 510, 510,
      -width * .5, -width * .277, width, width * .554)
    c.globalAlpha = alpha
    c.globalCompositeOperation = 'lighter'
    mote(c, Mote.ice, 0, -.08 * width, width * 2.9, width * 2.15, intensity * .52)
    mote(c, Mote.ice, 0, .49 * width, width * 1.86, width * .53, power * (.24 * peak + .23 * secondary + .16 * tail))
    c.restore()
  }
}
