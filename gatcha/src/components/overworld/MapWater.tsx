import { useLayoutEffect, useRef, type RefObject } from 'react'
import { tileCode } from '../../data/worldMaps'
import type { WorldRegion } from '../../types/rpg'
import type { MapStride } from './useOverworldMovement'
import type { GridPoint } from './pathfinding'
import { prepareGround } from './TileGround'
import { dockAt } from './fieldScenery'
import { fract, mote, Mote, particlesReady } from '../vfx/materials'
import { refraction, ripple, waterReady } from '../vfx/water'
import { prefersReducedMotion, watchReducedMotion } from '../../utils/accessibility'

const size = 48
const bedScale = 2
type Surface = 'water' | 'lava' | 'sky'
const colors = {
  water: ['#12518b','#14629c','#1576ab','#1689b9','#219ec4','#29b3c7','#39c6cc','#62d9cf','#94e5d0'],
  lava: ['#64213b','#892740','#ac3037','#d53c2c','#f75c1d','#ff8021','#ffad31','#ffd855','#fff193'],
  sky: ['#54498f','#665ca9','#7974c3','#8f90d6','#a3ade6','#b9c1ef','#d0d2f8','#e3e3ff','#fff3ff'],
}

// Tek piksel başına bir Canvas komutu yerine kıyı tonlarını tek seferde yaz.
const pixels = Object.fromEntries(Object.entries(colors).map(([key, ramp]) =>
  [key, ramp.map(hex => Number.parseInt(hex.slice(1), 16))])) as Record<Surface, number[]>

function hash(x: number, y: number) {
  const n = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  return (Math.imul(n ^ (n >>> 13), 1274126177) >>> 0) / 4294967296
}

function noise(x: number, y: number, smooth = false) {
  const u = Math.floor(x), v = Math.floor(y)
  const dx = x - u, dy = y - v
  const a = smooth ? dx * dx * (3 - 2 * dx) : dx
  const b = smooth ? dy * dy * (3 - 2 * dy) : dy
  return (1 - b) * ((1 - a) * hash(u, v) + a * hash(u + 1, v))
    + b * ((1 - a) * hash(u, v + 1) + a * hash(u + 1, v + 1))
}

// Sample in world coordinates so currents and cloud banks continue between adjacent cells.
function shade(surface: Surface, x: number, y: number, depth: number) {
  const grain = noise(x / 9, y / 5, surface === 'water') - .5
  const swell = noise(x / 43, y / 22, surface === 'water') - .5
  if (surface === 'sky') {
    const cloud = noise(x / 92, y / 38) + swell * .45 + grain * .22
    const edgeShade = depth < 9 ? (9 - depth) * .32 : 0
    return 1.5 + 1.8 * Math.sin(y / 94) + cloud * 3 + Math.max(0, cloud - .62) * 10 - edgeShade
  }
  if (surface === 'lava') {
    const crack = Math.abs(noise(x / 22 + swell, y / 18 + grain * .35) - .5)
    const rim = depth < 8 ? -3.4 + depth * .18 : depth < 14 ? 1.8 - (depth - 8) * .18 : 0
    return 5 - crack * 12 + (crack < .065 ? 2.5 : 0) + swell * 3 + grain + rim
  }
  const current = noise(x / 12 + swell, y / 2 + grain, true)
  return 6.8 - Math.min(1, depth / 31) * 4.9 + swell * 3 + grain * 1.6 + current * .9
}

interface WaterBed {
  bed: HTMLCanvasElement
  lights: (GridPoint & { surface: Surface; phase: number })[]
  lake: Path2D
  banks: (GridPoint & { dx: number; dy: number; angle: number; phase: number })[]
  field: (Surface | null)[][]
}

function* makeSurface(region: WorldRegion): Generator<void, WaterBed> {
  const gap = region.id === 'crimson-caldera' ? 'lava'
    : region.id === 'aether-ruins' || region.id === 'apex-sanctum' ? 'sky' : 'water'
  const field = region.tiles.map((row, y) => row.map((tile, x): Surface | null => {
    if (tile === 'water') return 'water'
    if (tile === 'bridge' || tileCode(region, x, y) === '~') return gap
    return null
  }))
  const bed = document.createElement('canvas')
  const margin = size * bedScale
  bed.width = (region.width + 2) * margin
  bed.height = region.height * size * bedScale
  bed.className = 'field-surface'
  bed.setAttribute('aria-hidden', 'true')
  const ctx = bed.getContext('2d')!
  const { width, height } = bed
  const image = ctx.createImageData(width, height)
  const data = image.data
  const step = 1 / bedScale
  const lights: WaterBed['lights'] = []
  const lake = new Path2D()
  const banks: WaterBed['banks'] = []
  for (let y = 0; y < region.height; y++) for (let x = 0; x < region.width; x++) {
    const row = field[y], surface = row[x]
    if (!surface) continue
    const u = x * size, v = y * size
    const palette = pixels[surface]
    if (surface === 'water') {
      lake.rect(u, v, size, size)
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (field[y + dy]?.[x + dx] === 'water') continue
        const px = u + size * (.5 + dx * .5), py = v + size * (.5 + dy * .5)
        banks.push({ x: px, y: py, dx, dy, angle: Math.atan2(dy, dx) + Math.PI * .5, phase: px * .016 + py * .022 })
      }
    }
    // Extend beneath the rounded corners of the land above. Only exposed edges are shallow.
    const left = row[x - 1] !== surface, right = row[x + 1] !== surface
    const top = field[y - 1]?.[x] !== surface, bottom = field[y + 1]?.[x] !== surface
    // Sığlık 31 birim sürer, yarım kare ise 24. Ortada köşe değiştirmek renk basamağı oluşturur.
    const nw = !top && !left && field[y - 1][x - 1] !== surface
    const ne = !top && !right && field[y - 1][x + 1] !== surface
    const sw = !bottom && !left && field[y + 1][x - 1] !== surface
    const se = !bottom && !right && field[y + 1][x + 1] !== surface
    for (let j = -6; j < size + 6; j += step) {
      for (let i = -6; i < size + 6; i += step) {
        const dx = i < 0 ? -1 : i >= size ? 1 : 0
        const dy = j < 0 ? -1 : j >= size ? 1 : 0
        if ((dx || dy) && field[y + dy]?.[x + dx]) continue
        const edgeX = Math.min(left ? i : size, right ? size - i : size)
        const edgeY = Math.min(top ? j : size, bottom ? size - j : size)
        let depth = Math.min(edgeX, edgeY)
        if (surface === 'water') {
          if (dx || dy) depth = 0
          else if (edgeX < 20 && edgeY < 20) depth = Math.max(0, 20 - Math.sqrt((20 - edgeX) ** 2 + (20 - edgeY) ** 2))
          else if (nw || ne || sw || se) {
            const a = i * i, b = (size - i) ** 2, c = j * j, d = (size - j) ** 2
            depth = Math.min(depth, Math.sqrt(Math.min(nw ? a + c : Infinity, ne ? b + c : Infinity,
              sw ? a + d : Infinity, se ? b + d : Infinity)))
          }
        }
        const px = margin + (u + i) * bedScale, py = (v + j) * bedScale
        if (px < 0 || py < 0 || px >= width || py >= height) continue
        const value = Math.max(0, Math.min(8, shade(surface, u + i, v + j, depth)))
        const index = Math.min(7, Math.floor(value))
        const mix = surface === 'water' ? value - index : Math.floor(value) - index
        const a = palette[index], b = palette[index+1]
        const k = (py * width + px) * 4
        data[k] = (a >>> 16) * (1 - mix) + (b >>> 16) * mix
        data[k+1] = (a >>> 8 & 255) * (1 - mix) + (b >>> 8 & 255) * mix
        data[k+2] = (a & 255) * (1 - mix) + (b & 255) * mix
        // Kıyı gölgesi de derinliği izler, karenin ucunda dik kesilmez.
        if (surface === 'water' && depth < 8) {
          const d = 1 - depth / 8
          const shadow = d * d * (3 - 2 * d) * .61
          data[k] += (21 - data[k]) * shadow
          data[k+1] += (64 - data[k+1]) * shadow
          data[k+2] += (99 - data[k+2]) * shadow
        }
        data[k+3] = 255
      }
    }
    for (let i = 0; i < (surface === 'water' ? 12 : surface === 'lava' ? 7 : 4); i++) {
      const phase = hash(x * 17 + i, y + 1) * 31
      lights.push({ x: u + 6 + 36 * hash(i + v, u + 5), y: v + 5 + 38 * hash(u + i, v + 3), phase, surface })
    }
    yield
  }
  const rgba = new Uint32Array(data.buffer)
  for (let y = 0; y < height; y++) {
    const left = y * width + margin, right = (y + 1) * width - margin
    for (let i = 0; i < margin; i++) {
      rgba[left - 1 - i] = rgba[left + i]
      rgba[right + i] = rgba[right - 1 - i]
    }
  }
  ctx.putImageData(image, 0, 0)
  return { bed, lights, lake, banks, field }
}

const surfaces = new Map<WorldRegion, WaterBed>()
let pending: { region: WorldRegion; painter: ReturnType<typeof makeSurface> } | undefined

function prepareWater(region: WorldRegion, deadline = Infinity) {
  if (surfaces.has(region)) return true
  if (pending?.region !== region) pending = { region, painter: makeSurface(region) }
  do {
    const next = pending.painter.next()
    if (next.done) {
      surfaces.set(region, next.value)
      pending = undefined
      if (surfaces.size > 2) surfaces.delete(surfaces.keys().next().value!)
      return true
    }
  } while (deadline === Infinity || performance.now() < deadline)
  return false
}

// Geçide yaklaşırken komşu bölgeyi hazırla. Erken geçilirse kalan iş aynı noktadan sürer.
export function warmLandscape(region: WorldRegion, ready: () => void) {
  let frame = requestAnimationFrame(prepare)
  function prepare() {
    const deadline = performance.now() + 3
    if (!prepareGround(region, deadline) || !prepareWater(region, deadline)) frame = requestAnimationFrame(prepare)
    else ready()
  }
  return () => cancelAnimationFrame(frame)
}

export function MapWater({ region, motion }: { region: WorldRegion; motion: RefObject<MapStride> }) {
  const base = useRef<HTMLDivElement>(null)
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || !base.current) return
    prepareWater(region)
    const surface = surfaces.get(region)!
    surfaces.delete(region)
    surfaces.set(region, surface)
    const { bed, lights, lake, field, banks } = surface
    base.current.replaceChildren(bed)
    if (!motion.current) return
    const viewport = canvas.closest<HTMLElement>('.map-window')
    const dock = dockAt(region)
    ctx.setTransform(bedScale, 0, 0, bedScale, size * bedScale, 0)
    let disposed = false
    let frame = 0, last = 0, visible = false
    let previous = motion.current?.footfall
    const ripples: (GridPoint & { start: number; dx: number; dy: number; strength: number })[] = []
    function draw(now: number) {
      if (!ctx) return
      if (visible && !prefersReducedMotion()) frame = requestAnimationFrame(draw)
      if (last && (now - last < 1000 / 60 - 1 || document.hidden)) return
      last = now
      const t = now / 1000
      const foot = motion.current?.footfall
      if (foot && foot !== previous && !prefersReducedMotion()) {
        previous = foot
        const col = Math.floor(foot.x), row = Math.floor(foot.y)
        let best = .74, px = 0, py = 0
        // Project the contact onto exposed water, never onto the bridge deck, lava or sky.
        for (let y = row - 1; y <= row + 1; y++) for (let x = col - 1; x <= col + 1; x++) {
          if (field[y]?.[x] !== 'water' || region.tiles[y][x] === 'bridge') continue
          const u = Math.max(x + .08, Math.min(x + .92, foot.x))
          const v = Math.max(y + .08, Math.min(y + .92, foot.y))
          const d = Math.hypot(u - foot.x, v - foot.y)
          if (d >= best) continue
          best = d
          px = u
          py = v
        }
        if (best < .74) ripples.push({
          x: px * size, y: py * size, start: t, dx: px - foot.x, dy: py - foot.y,
          strength: (foot.running ? 1.24 : 1) * (1 - best * .51),
        })
      }
      ctx.globalAlpha = 1
      ctx.clearRect(-size, 0, ctx.canvas.width, ctx.canvas.height)
      const focus = motion.current?.position
      const full = !focus || viewport?.dataset.overview === 'true'
      const left = full ? 0 : Math.max(0, Math.min(region.width - 14, focus.x - 7.5)) * size
      const top = full ? 0 : Math.max(0, Math.min(region.height - 11, focus.y - 6)) * size
      const right = full ? region.width * size : Math.max(left + 15 * size, (focus.x + 8) * size)
      const bottom = full ? region.height * size : Math.max(top + 12 * size, (focus.y + 6) * size)
      ctx.save()
      ctx.clip(lake)
      const w = 4.6 * size, h = 3.2 * size
      for (let sy = Math.floor(top / h) * h; sy < bottom; sy += h) {
        for (let sx = Math.floor(left / w) * w; sx < right; sx += w) {
          refraction(ctx, t, sx, sy, w, h, region.order === 2 ? .61 : .47)
        }
      }
      for (const edge of banks) {
        if (edge.x < left || edge.x > right || edge.y < top || edge.y > bottom) continue
        const beat = .5 + .5 * Math.sin(t * 2.25 + edge.phase)
        const wash = 2.9 + beat * 4
        const x = edge.x - edge.dx * wash
        const y = edge.y - edge.dy * wash
        mote(ctx, Mote.foam, x, y, size * 1.57, 7 + 9 * beat, .26 + .5 * beat, edge.angle)
        mote(ctx, Mote.flare, x - edge.dx, y - edge.dy, size * 1.26, 10, .36 + .44 * beat, edge.angle)
      }
      if (dock) {
        const x = (dock.x + .5 + dock.side) * size, y = dock.y * size
        const bob = x + .27 * dock.side * size
        const phase = fract(t / 2.35)
        ripple(ctx, x, y + .97 * size, 36, fract(t * .72), .97)
        ripple(ctx, x, y + .34 * size, 30, fract(t * .72 + .54), .72)
        ripple(ctx, bob, y + .65 * size + Math.cos(phase * Math.PI * 2), 30, fract(phase + .22), .85)
        mote(ctx, Mote.ice, bob, y + .68 * size, 11, 6, .64 + .31 * Math.cos(phase * Math.PI * 2))
      }
      for (const point of lights) {
        const { x, y, phase } = point
        if (point.surface !== 'water' || x < left || x > right || y < top || y > bottom) continue
        const age = fract(phase + t * (.31 + .17 * fract(phase)))
        const peak = Math.sin(age * Math.PI) ** 4
        if (peak < .04) continue
        const u = x + 5 * Math.sin(t * 1.4 + phase), v = y + 2 * Math.sin(t - phase)
        mote(ctx, Mote.flare, u, v, 5 + peak * 14, 6, peak * .97, .16 * Math.sin(phase))
        if (phase < 6) mote(ctx, Mote.star, u, v, 14, 16, peak ** 3, age * .47)
        if (phase > 27) ripple(ctx, u, v, 23, age, .56)
      }
      while (ripples.length && t - ripples[0].start >= 1) ripples.shift()
      for (const wave of ripples) {
        const dt = t - wave.start
        const x = wave.x + wave.dx * 21 * dt, y = wave.y + wave.dy * 21 * dt
        ripple(ctx, x, y, 104 * wave.strength, dt, 1.65 * wave.strength, .56)
        ripple(ctx, x, y, 78 * wave.strength, (dt - .14) / .84, .8 * wave.strength, .56)
      }
      ctx.restore()
      for (const { x, y, phase, surface } of lights) {
        if (surface === 'water' || x < left || x > right || y < top || y > bottom) continue
        const lava = surface === 'lava'
        const age = fract(phase + t * (lava ? .48 : .11))
        const peak = Math.sin(age * Math.PI)
        const u = x + 3 * Math.sin(t + phase), v = y + (lava ? -age * 12 : Math.sin(t - phase))
        mote(ctx, lava ? Mote.ember : Mote.star, u, v, 5 + 4 * peak, 6 + 5 * peak, peak ** 3)
      }
    }
    const sync = () => {
      cancelAnimationFrame(frame)
      last = 0
      previous = motion.current?.footfall
      if (prefersReducedMotion()) ripples.length = 0
      draw(performance.now())
    }
    sync()
    void Promise.all([waterReady, particlesReady]).then(() => { if (!disposed && prefersReducedMotion()) sync() })
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync() })
    observer.observe(canvas)
    const stopMotion = watchReducedMotion(sync)
    return () => {
      disposed = true
      observer.disconnect()
      stopMotion()
      cancelAnimationFrame(frame)
    }
  }, [region, motion])
  return <>
    <div ref={base} aria-hidden="true" />
    <canvas ref={ref} data-water-surface aria-hidden="true" width={(region.width + 2) * size * bedScale}
      height={region.height * size * bedScale} className="field-surface" />
  </>
}
