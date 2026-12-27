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
  const sample = (u: number, v: number) => {
    const x = Math.floor(u), y = Math.floor(v)
    const l = x & 255, r = (x+1) & 255, top = (y & 255) << 8, bottom = ((y+1) & 255) << 8
    const a = cloud[top+l] + (cloud[top+r] - cloud[top+l])*(u-x)
    const b = cloud[bottom+l] + (cloud[bottom+r] - cloud[bottom+l])*(u-x)
    return a + (b-a)*(v-y)
  }
  return (time: number, charge: number) => {
    const spin = time * (back ? -24 : 27)
    const tide = .052 * Math.sin(2.8*time)
    const flash = .14 + .08*Math.sin(time*2.3)
    for (let i = 0; i < pixels.length; i++) {
      const k = i * 4, u = field[k]+1024, v = field[k+1]+512, r = field[k+2]
      const mist = sample(u + spin, v + time*22)
      const band = sample(2*u - spin*.67 + mist*44, 1.6*v + time*27)
      const eddy = sample(u + spin*1.4 + band*38, 3*v + time*62 + mist*67)
      const arc = r + .35 * mist + .16 * band + tide
      const crest = Math.max(0, 1 - Math.abs(arc - .805)*4.3)
      const thread = Math.max(0, 1 - Math.abs(arc + .1*eddy - .716)*23)
      // Aynı sarmalın üzerindeki sis ve ince ışık akımları farklı hızlarda akar.
      const streak = (u + spin*1.23 + 29*mist + 15*band + 3*eddy) / 128
      const ribbon = Math.max(0, 1 - Math.abs(streak - Math.round(streak))*5)
      const veil = ribbon * (flash + Math.max(0, .19 + band) + .34*ribbon**4)
      const density = Math.min(1, r*3.3) * (.245 + mist*.45 + band*.41 + eddy*.31)
      const light = .046 + field[k+3] + density + .34*crest + .35*thread + veil * (1-r*.67) + charge*.28
      pixels[i] = colors[Math.min(255, Math.max(0, Math.floor(light*255)))]
    }
    ctx.putImageData(image, 0, 0)
    ctx.fillStyle = '#f6fcff'
    for (let i=0; i<63; i++) {
      const t = (i*.618 + time*(.16 + (i%5)*.035)) % 1
      const a = i*7.311 + (back ? 1 : -1)*(t*2.9+t*t*3.1)
      const d = (1 - t*t) * .46
      const s = (1-t)*1.8 + .38
      ctx.globalAlpha = Math.sin(t*Math.PI)*.95
      ctx.fillRect(W*(.508 + d*Math.cos(a)), H*(.565 + d*Math.sin(a)), s, s)
    }
    ctx.globalAlpha = 1
  }
}

// Kemerin önündeki ışık, kemerin arkasındaki akıştan ayrı çizilir.
function makeSpill(ctx: CanvasRenderingContext2D, hue: string, order: number) {
  const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
  light.addColorStop(0, '#ecffff')
  light.addColorStop(.19, hue + 'c4')
  light.addColorStop(.55, hue + '46')
  light.addColorStop(1, hue + '00')
  const spot = (x: number, y: number, w: number, h: number, alpha: number) => {
    ctx.setTransform(w, 0, 0, h, x, y)
    ctx.globalAlpha = Math.min(alpha, 1)
    ctx.fillStyle = light
    ctx.fillRect(-1, -1, 2, 2)
  }
  ctx.globalCompositeOperation = 'lighter'
  return (time: number, charge: number) => {
    ctx.resetTransform()
    ctx.clearRect(0, 0, 240, 320)
    const pulse = .74 + .09*Math.sin(time*2.8) + .08*Math.sin(time*5.3)
    const strength = pulse + charge*.28
    spot(120, 204, 97, 28, .54*strength)
    spot(120, 227, 75, 52, .46*strength)
    spot(120, 194, 49, 16, .68*strength)
    for (let j=0; j<3; j++) {
      const wave = Math.sin(time*2.2 + j*1.5)
      spot(120+wave*6,195+j*12,57-j*3,3,.45*strength)
    }
    for (const side of [-1, 1]) {
      spot(120+side*43, 149+13*Math.sin(time*1.83+side), 17, 76, .48*strength)
      spot(120+side*37, 107, 21, 31, .31*strength)
      const gem = Math.max(0, Math.sin(time*2.1 - side*.42))**4
      spot(120+side*63, order === 3 ? 136 : 133, 15, 25, .35 + .57*gem)
      spot(120+side*63, order === 3 ? 136 : 133, 6, 9, .89*gem)
    }
    spot(120, 77, 48, 15, strength*.35)
    for (let i=0; i<29; i++) {
      const t = (i*.75488 + time*(.24+i%7*.021)) % 1
      const x = 120 + (i%2 ? -1 : 1)*(49 + 39*Math.sin(i*4.53))*(1-t) + Math.sin(i + t*6)*15
      const y = 222 - (88+i%8*16)*t + (i%4)*4
      const r = 1.7 + .88 * Math.cos(i + time*2.5)
      const opacity = Math.sin(t*Math.PI)**2
      spot(x, y, 4*r, 5*r, opacity*.7)
      ctx.resetTransform()
      ctx.fillStyle = '#fffde7'
      ctx.globalAlpha = opacity
      ctx.fillRect(x-r*.5, y-r*.8, r, r*1.55)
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
    const vortex = makeVortex(ctx, region.order, returning)
    const cast = makeSpill(front, hue, region.order)
    let frame = 0, last = 0, clock = region.order * 1.8, charge = 0
    let visible = false, reduced = prefersReducedMotion()
    const draw = (now: number) => {
      const dt = last ? Math.min(.05, (now - last)/1000) : 0
      last = now
      const pull = Number(gate.style.getPropertyValue('--pull'))
      const focus = gate.hasAttribute('data-near') ? .24 + .76*pull : 0
      charge += (focus-charge)*(1-Math.exp(-dt*14))
      clock += dt*(1+charge*1.85)
      vortex(clock, charge)
      cast(clock, charge)
      if (visible && !reduced) frame = requestAnimationFrame(draw)
    }
    const sync = () => {
      cancelAnimationFrame(frame)
      last = 0
      if (visible) draw(performance.now())
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    }, { root: gate.closest('.map-window'), rootMargin: '96px' })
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
