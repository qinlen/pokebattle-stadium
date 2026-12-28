import { memo, useLayoutEffect, useRef } from 'react'
import type { WorldRegion } from '../../types/rpg'
import { prefersReducedMotion, watchReducedMotion } from '../../utils/accessibility'
import { gateLight } from './fieldScenery'
import { Sanctuary } from './MapSprites'

const W = 112, H = 152, TAU = Math.PI * 2

// Açısal koordinatlar ve kesintisiz sis dokusu iki kapı arasında paylaşılır.
function makeFlow() {
  const cloud = new Float32Array(256 * 256)
  const field = new Float32Array(W * H * 4)
  let seed = 741
  for (const cells of [4, 8, 16, 32, 64]) {
    const grid = Float32Array.from({ length: cells * cells }, () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      return seed / 4294967296 - .5
    })
    const step = 256 / cells
    const weight = (4 / cells) ** .77
    for (let y = 0; y < 256; y++) {
      const row = Math.floor(y / step)
      const a = row * cells, b = (row + 1) % cells * cells
      const v = (y % step) / step
      const t = v * v * (3 - 2 * v)
      for (let x = 0; x < 256; x++) {
        const p = Math.floor(x / step), q = (p + 1) % cells
        const u = (x % step) / step
        const s = u * u * (3 - 2 * u)
        const top = grid[a+p] + (grid[a+q] - grid[a+p])*s
        const bottom = grid[b+p] + (grid[b+q] - grid[b+p])*s
        cloud[y * 256 + x] += (top + (bottom - top)*t)*weight
      }
    }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (x+.5) / W * 2 - 1.015, dy = (y+.5) / H * 2 - 1.13
    const r = Math.hypot(dx, dy)
    const a = Math.atan2(dy, dx) / TAU
    const k = (y * W + x) * 4
    field[k] = 256 * a - 96 * Math.log(r + .19) + 5 * Math.sin(19*dy + 3*dx)
    field[k+1] = 146 * r + 6 * Math.sin(dx*6 + dy*3)
    field[k+2] = r
    field[k+3] = .5 * Math.exp(-r*r*112) + .18 * Math.exp(-r*r*15) + .19 * Math.max(0, dy)**3
  }
  return { cloud, field }
}
let shared: ReturnType<typeof makeFlow> | undefined

function palette(order: number, back: boolean) {
  const warm = !back && (order === 4 || order === 6)
  const base = back ? [14, 19, 62] : warm ? [34, 9, 39] : [14, 10, 58]
  const mid = back ? [14, 138, 162] : [
    [91, 45, 191], [11, 113, 181], [65, 45, 196], [190, 50, 22], [127, 47, 178], [179, 94, 34],
  ][order - 1]
  const bright = back ? [100, 255, 205] : warm ? [255, 186, 57] : order === 5 ? [255, 151, 249] : [80, 217, 255]
  const stops = [base, mid, bright, [255, 255, 247]]
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    const n = i / 85
    const j = Math.min(2, Math.floor(n)), s = n-j
    const channel = (k: number) => Math.round(stops[j][k]*(1-s) + stops[j+1][k]*s)
    table[i] = (255 << 24) | (channel(2) << 16) | (channel(1) << 8) | channel(0)
  }
  return table
}

function makeVortex(ctx: CanvasRenderingContext2D, order: number, back: boolean) {
  const { cloud, field } = shared ??= makeFlow()
  const image = ctx.createImageData(W, H)
  const pixels = new Uint32Array(image.data.buffer)
  const colors = palette(order, back)
  const len = pixels.length
  return (time: number, charge: number) => {
    const spin = time * (back ? -24 : 27)
    const spinM67 = spin * .67
    const spin14 = spin * 1.4
    const spin123 = spin * 1.23
    const t22 = time * 22
    const t27 = time * 27
    const t62 = time * 62
    const tide = .052 * Math.sin(2.8 * time)
    const flash = .14 + .08 * Math.sin(time * 2.3)
    const chargeBoost = .046 + charge * .28
    const inv128 = 1 / 128
    for (let i = 0; i < len; i++) {
      const k = i << 2
      const u = field[k] + 1024
      const v = field[k + 1] + 512
      const r = field[k + 2]

      // Inline bilinear cloud sample 1 (mist)
      let su = u + spin, sv = v + t22
      let sx = su < 0 ? (su | 0) - 1 : su | 0
      let sy = sv < 0 ? (sv | 0) - 1 : sv | 0
      let fx = su - sx, fy = sv - sy
      let l = sx & 255, ri = (sx + 1) & 255
      let top = (sy & 255) << 8, bot = ((sy + 1) & 255) << 8
      let a = cloud[top + l] + (cloud[top + ri] - cloud[top + l]) * fx
      let b = cloud[bot + l] + (cloud[bot + ri] - cloud[bot + l]) * fx
      const mist = a + (b - a) * fy

      // Inline bilinear cloud sample 2 (band)
      su = u + u - spinM67 + mist * 44
      sv = 1.6 * v + t27
      sx = su < 0 ? (su | 0) - 1 : su | 0
      sy = sv < 0 ? (sv | 0) - 1 : sv | 0
      fx = su - sx; fy = sv - sy
      l = sx & 255; ri = (sx + 1) & 255
      top = (sy & 255) << 8; bot = ((sy + 1) & 255) << 8
      a = cloud[top + l] + (cloud[top + ri] - cloud[top + l]) * fx
      b = cloud[bot + l] + (cloud[bot + ri] - cloud[bot + l]) * fx
      const band = a + (b - a) * fy

      // Inline bilinear cloud sample 3 (eddy)
      su = u + spin14 + band * 38
      sv = 3 * v + t62 + mist * 67
      sx = su < 0 ? (su | 0) - 1 : su | 0
      sy = sv < 0 ? (sv | 0) - 1 : sv | 0
      fx = su - sx; fy = sv - sy
      l = sx & 255; ri = (sx + 1) & 255
      top = (sy & 255) << 8; bot = ((sy + 1) & 255) << 8
      a = cloud[top + l] + (cloud[top + ri] - cloud[top + l]) * fx
      b = cloud[bot + l] + (cloud[bot + ri] - cloud[bot + l]) * fx
      const eddy = a + (b - a) * fy

      const arc = r + .35 * mist + .16 * band + tide
      let d1 = arc - .805
      if (d1 < 0) d1 = -d1
      const crest = d1 < .232558 ? 1 - d1 * 4.3 : 0
      let d2 = arc + .1 * eddy - .716
      if (d2 < 0) d2 = -d2
      const thread = d2 < .043478 ? 1 - d2 * 23 : 0

      // Aynı sarmalın üzerindeki sis ve ince ışık akımları farklı hızlarda akar.
      const streak = (u + spin123 + 29 * mist + 15 * band + 3 * eddy) * inv128
      const rounded = streak >= 0 ? (streak + .5) | 0 : (streak - .5) | 0
      let ds = streak - rounded
      if (ds < 0) ds = -ds
      const ribbon = ds < .2 ? 1 - ds * 5 : 0
      const r2 = ribbon * ribbon
      const bandPos = .19 + band
      const veil = ribbon * (flash + (bandPos > 0 ? bandPos : 0) + .34 * r2 * r2)
      const rScale = r * 3.3
      const density = (rScale < 1 ? rScale : 1) * (.245 + mist * .45 + band * .41 + eddy * .31)
      const light = chargeBoost + field[k + 3] + density + .34 * crest + .35 * thread + veil * (1 - r * .67)
      let idx = (light * 255) | 0
      if (idx < 0) idx = 0
      else if (idx > 255) idx = 255
      pixels[i] = colors[idx]
    }
    ctx.putImageData(image, 0, 0)
    ctx.fillStyle = '#f6fcff'
    for (let i = 0; i < 63; i++) {
      const t = (i * .618 + time * (.16 + (i % 5) * .035)) % 1
      const a = i * 7.311 + (back ? 1 : -1) * (t * 2.9 + t * t * 3.1)
      const d = (1 - t * t) * .46
      const s = (1 - t) * 1.8 + .38
      ctx.globalAlpha = Math.sin(t * Math.PI) * .95
      ctx.fillRect(W * (.508 + d * Math.cos(a)), H * (.565 + d * Math.sin(a)), s, s)
    }
    ctx.globalAlpha = 1
  }
}

const spillSprites = new Map<string, HTMLCanvasElement>()

function getSpillSprite(hue: string) {
  let sprite = spillSprites.get(hue)
  if (sprite) return sprite
  sprite = document.createElement('canvas')
  sprite.width = 128
  sprite.height = 128
  const gctx = sprite.getContext('2d')!
  const grad = gctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, '#ecffff')
  grad.addColorStop(.19, hue + 'c4')
  grad.addColorStop(.55, hue + '46')
  grad.addColorStop(1, hue + '00')
  gctx.fillStyle = grad
  gctx.fillRect(0, 0, 128, 128)
  spillSprites.set(hue, sprite)
  return sprite
}

// Kemerin önündeki ışık, kemerin arkasındaki akıştan ayrı çizilir.
function makeSpill(ctx: CanvasRenderingContext2D, hue: string, order: number) {
  const sprite = getSpillSprite(hue)
  const spot = (x: number, y: number, w: number, h: number, alpha: number) => {
    ctx.globalAlpha = alpha > 1 ? 1 : alpha
    ctx.drawImage(sprite, x - w, y - h, w * 2, h * 2)
  }
  ctx.globalCompositeOperation = 'lighter'
  return (time: number, charge: number) => {
    ctx.clearRect(0, 0, 240, 320)
    const pulse = .74 + .09 * Math.sin(time * 2.8) + .08 * Math.sin(time * 5.3)
    const strength = pulse + charge * .28
    spot(120, 204, 97, 28, .54 * strength)
    spot(120, 227, 75, 52, .46 * strength)
    spot(120, 194, 49, 16, .68 * strength)
    for (let j = 0; j < 3; j++) {
      const wave = Math.sin(time * 2.2 + j * 1.5)
      spot(120 + wave * 6, 195 + j * 12, 57 - j * 3, 3, .45 * strength)
    }
    for (const side of [-1, 1]) {
      spot(120 + side * 43, 149 + 13 * Math.sin(time * 1.83 + side), 17, 76, .48 * strength)
      spot(120 + side * 37, 107, 21, 31, .31 * strength)
      const gemBase = Math.sin(time * 2.1 - side * .42)
      const g2 = gemBase > 0 ? gemBase * gemBase : 0
      const gem = g2 * g2
      spot(120 + side * 63, order === 3 ? 136 : 133, 15, 25, .35 + .57 * gem)
      spot(120 + side * 63, order === 3 ? 136 : 133, 6, 9, .89 * gem)
    }
    spot(120, 77, 48, 15, strength * .35)
    ctx.fillStyle = '#fffde7'
    for (let i = 0; i < 29; i++) {
      const t = (i * .75488 + time * (.24 + (i % 7) * .021)) % 1
      const x = 120 + (i % 2 ? -1 : 1) * (49 + 39 * Math.sin(i * 4.53)) * (1 - t) + Math.sin(i + t * 6) * 15
      const y = 222 - (88 + (i % 8) * 16) * t + (i % 4) * 4
      const r = 1.7 + .88 * Math.cos(i + time * 2.5)
      const s = Math.sin(t * Math.PI)
      const opacity = s * s
      spot(x, y, 4 * r, 5 * r, opacity * .7)
      ctx.globalAlpha = opacity
      ctx.fillRect(x - r * .5, y - r * .8, r, r * 1.55)
    }
    ctx.globalAlpha = 1
  }
}

export const MapGate = memo(function MapGate({ region, open, returning = false }: {
  region: WorldRegion; open: boolean; returning?: boolean
}) {
  const well = useRef<HTMLCanvasElement>(null)
  const spill = useRef<HTMLCanvasElement>(null)
  const hue = returning ? '#4bfcd1' : gateLight[region.order-1]
  useLayoutEffect(() => {
    const canvas = well.current
    const front = spill.current?.getContext('2d')
    const ctx = canvas?.getContext('2d', { alpha: false })
    const gate = canvas?.parentElement?.parentElement
    if (!canvas || !ctx || !front || !gate || !open) return
    const worldMain = gate.closest<HTMLElement>('.world-main')
    const vortex = makeVortex(ctx, region.order, returning)
    const cast = makeSpill(front, hue, region.order)
    let frame = 0, last = 0, clock = region.order * 1.8, charge = 0
    let visible = false, reduced = prefersReducedMotion()
    const draw = (now: number) => {
      if (visible && !reduced) frame = requestAnimationFrame(draw)
      if (last && (document.hidden || worldMain?.dataset.covered === 'true')) {
        last = now
        return
      }
      const dt = last ? Math.min(.05, (now - last) / 1000) : 0
      last = now
      const pull = Number(gate.style.getPropertyValue('--pull'))
      const focus = gate.hasAttribute('data-near') ? .24 + .76 * pull : 0
      charge += (focus - charge) * (1 - Math.exp(-dt * 14))
      clock += dt * (1 + charge * 1.85)
      vortex(clock, charge)
      cast(clock, charge)
    }
    const sync = () => {
      cancelAnimationFrame(frame)
      last = 0
      if (visible) draw(performance.now())
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    }, { root: gate.closest('.map-window'), rootMargin: '48px' })
    observer.observe(gate)
    const unwatch = watchReducedMotion(value => { reduced = value; sync() })
    return () => { observer.disconnect(); unwatch(); cancelAnimationFrame(frame) }
  }, [hue, open, region.order, returning])

  return <span className="warp-fx" aria-hidden="true">
    {open ? <canvas ref={well} width={W} height={H} className="warp-well" /> : <span className="warp-well sealed" />}
    <Sanctuary order={region.order} />
    {open && <canvas ref={spill} width="240" height="320" className="warp-spill" />}
  </span>
})
