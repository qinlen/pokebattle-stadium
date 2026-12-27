import { noise } from '../ceremonyArt'
import { vfxScale } from '../../utils/vfxQuality'
import { clamp01, mote, Mote, ray, Ray, smooth, veil, Veil, type Brush } from './materials'

// Ayak hizası için zaten okunan 64×64 sprite. Bayılma anında GPU'dan piksel okunmaz.
export const silhouettes = new WeakMap<HTMLImageElement, Uint8ClampedArray>()

export function dissolve(body: HTMLDivElement, size: number, wild: boolean) {
  const img = body.querySelector<HTMLImageElement>('img[data-sprite-state]')
  const pixels = img && silhouettes.get(img)
  const visible: number[] = []
  if (pixels) for (let i = 0; i < 4096; i++) if (pixels[4 * i + 3] > 80) visible.push(i)
  const foot = Math.floor((visible[visible.length - 1] ?? 3776) / 64)
  const ground = (foot - 31) * size / 64
  const reach = Math.min(147, size * .76 + 41)
  const shards = Array.from({ length: Math.round(64 * vfxScale()) }, (_, i) => {
    const index = visible[Math.floor(noise(i + 17) * visible.length)]
    const x = index === undefined ? (noise(i) - .5) * .64 : ((index % 64) - 31.5) / 64
    const y = index === undefined ? (noise(i + 7) - .5) * .77 : (Math.floor(index / 64) - 31.5) / 64
    const depth = noise(i + 80)
    return { x: x * size, y: y * size, depth, phase: i * 2.4,
      launch: .08 + (y + .5) * .25 + noise(i + 13) * .15,
      width: (4 + depth * 9) * Math.min(1.46, reach / 110) }
  })

  return (c: Brush, t: number, ex = 0, ey = 0) => {
    if (t <= 0 || t >= 1) return
    const fall = smooth((t - .07) / .73)
    const pulse = smooth(t / .27) * (1 - smooth((t - .31) / .59))
    const drift = Math.sin(t * Math.PI)
    const spread = reach * (.28 + 1.67 * Math.sqrt(t))
    const y = Math.min(135, ground + size * .055)
    veil(c, Veil.cloud, 0, y, spread, spread * .32, pulse * .93)
    mote(c, wild ? Mote.ice : Mote.fire, 0, y, spread, spread * .22, pulse * .8)
    for (const side of [-1, 1]) {
      const dx = side * Math.min(100, spread * .27)
      veil(c, wild ? Veil.mist : Veil.dust, dx, y - reach * .18 * t,
        reach * .91, reach * (.16 + .48 * t), pulse * .84, -.28 * side)
    }
    if (wild) {
      veil(c, Veil.aurora, 0, -reach * .12, reach * .85, reach * 1.64, pulse * .88, .16 * drift)
      mote(c, Mote.ice, 0, size * fall * .15, reach * 1.35, reach * 1.56, pulse * .85)
      ray(c, Ray.cyan, 0, y, spread, spread * (.2 + .17 * drift), pulse * .84)
    }
    for (const s of shards) {
      const u = clamp01((t - s.launch) / ((wild ? .98 : .79) - s.launch))
      if (u <= 0 || u >= 1) continue
      const k = smooth(u)
      const curl = Math.sin(u * Math.PI)
      const alpha = Math.min(1, curl * 1.69)
      const a = s.phase + u * 5.2
      const fx = s.x + Math.cos(a) * (.07 + .19 * s.depth) * reach * curl
      const fy = s.y + size * .085 + Math.sin(a) * reach * .17 * curl
      const x = wild ? fx * (1 + k * .31) : fx * (1 - k) + ex * k
      const py = wild ? fy - reach * (.35 + .63 * s.depth) * k : fy * (1 - k) + ey * k - reach * .21 * curl
      const width = s.width * (1 - .56 * k)
      mote(c, wild ? Mote.ice : Mote.fire, x, py, width * 2.84, width * 2.84, alpha * .93)
      mote(c, wild ? Mote.crystal : Mote.ember, x, py, width * (.36 + .63 * Math.abs(Math.cos(a))), width, alpha, a)
      if (s.depth > .77) mote(c, Mote.flare, x, py, width * 2.72, width * .33, alpha, wild ? -1.47 : Math.atan2(ey - py, ex - x))
    }
  }
}
