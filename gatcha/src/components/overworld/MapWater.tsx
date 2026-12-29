import { useLayoutEffect, useRef, type RefObject } from 'react'
import { useCanvasRecovery } from './useCanvasRecovery'
import { tileCode } from '../../data/worldMaps'
import type { WorldRegion } from '../../types/rpg'
import type { MapStride } from './useOverworldMovement'
import type { GridPoint } from './pathfinding'
import { prepareGround } from './TileGround'
import { dockAt } from './fieldScenery'
import { fract, mote, Mote, particlesReady, setBrushBase, veil, Veil } from '../vfx/materials'
import { refraction, ripple, waterReady } from '../vfx/water'
import { prefersReducedMotion, watchReducedMotion } from '../../utils/accessibility'
import { isBalancedPerf, subscribeVfxQuality } from '../../utils/vfxQuality'
import surfaceArt from '../../assets/maps/lava-clouds.webp'

const size = 48
const bedScale = 1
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

interface Bounds {
  minX: number
  maxX: number
  minY: number
  maxY: number
}

interface WaterBed {
  bed: HTMLCanvasElement
  lights: (GridPoint & { surface: Surface; phase: number })[]
  lake: Path2D
  gaps: Path2D
  banks: (GridPoint & { dx: number; dy: number; angle: number; phase: number })[]
  field: (Surface | null)[][]
  liquidBox: Bounds | null
  waterBox: Bounds | null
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
  const job = pending
  bed.addEventListener('contextlost', () => {
    if (surfaces.get(region)?.bed === bed) surfaces.delete(region)
    if (pending === job) pending = undefined
  })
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
  const gaps = new Path2D()
  const banks: WaterBed['banks'] = []
  let lMinX = Infinity, lMaxX = -Infinity, lMinY = Infinity, lMaxY = -Infinity
  let wMinX = Infinity, wMaxX = -Infinity, wMinY = Infinity, wMaxY = -Infinity
  for (let y = 0; y < region.height; y++) for (let x = 0; x < region.width; x++) {
    const row = field[y], surface = row[x]
    if (!surface) continue
    const u = x * size, v = y * size
    if (x < lMinX) lMinX = x
    if (x > lMaxX) lMaxX = x
    if (y < lMinY) lMinY = y
    if (y > lMaxY) lMaxY = y
    const palette = pixels[surface]
    if (surface === 'water') {
      if (x < wMinX) wMinX = x
      if (x > wMaxX) wMaxX = x
      if (y < wMinY) wMinY = y
      if (y > wMaxY) wMaxY = y
      lake.rect(u, v, size, size)
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (field[y + dy]?.[x + dx] === 'water') continue
        const px = u + size * (.5 + dx * .5), py = v + size * (.5 + dy * .5)
        banks.push({ x: px, y: py, dx, dy, angle: Math.atan2(dy, dx) + Math.PI * .5, phase: px * .016 + py * .022 })
      }
    } else {
      gaps.rect(u - 6, v - 6, size + 12, size + 12)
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
    if (surface === 'lava' && region.tiles[y][x] === 'bridge') {
      yield
      continue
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
  if (gap !== 'water') {
    // Tek parça doku bölge boyunca devam eder. Göllerin yüzeyi ve hareketli katmanlar ayrı kalır.
    const art = new Image()
    art.onload = () => {
      if (ctx.isContextLost?.()) return
      const mask = new Path2D(lake)
      mask.rect(-size, 0, width / bedScale, height / bedScale)
      const side = art.naturalHeight
      ctx.save()
      ctx.translate(margin, 0)
      ctx.scale(bedScale, bedScale)
      ctx.clip(mask, 'evenodd')
      if (gap === 'lava') ctx.clip(gaps)
      ctx.globalCompositeOperation = 'source-atop'
      ctx.globalAlpha = gap === 'lava' ? .96 : .88
      if (gap === 'sky') {
        ctx.drawImage(art, side, 0, side, side, -size, 0, width / bedScale, height / bedScale)
      } else {
        // Dar lav kanallarında çatlaklar görünür kalsın.
        const halfWidth = width / (2 * bedScale), halfHeight = height / (2 * bedScale)
        ctx.translate(halfWidth - size, halfHeight)
        for (const [x, y] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
          ctx.save()
          ctx.scale(x, y)
          ctx.drawImage(art, 0, 0, side, side, 0, 0, halfWidth, halfHeight)
          ctx.restore()
        }
      }
      ctx.restore()
    }
    art.src = surfaceArt
  }
  const liquidBox = lMinX <= lMaxX ? {
    minX: Math.max(0, lMinX - 1),
    maxX: Math.min(region.width, lMaxX + 2),
    minY: Math.max(0, lMinY - 1),
    maxY: Math.min(region.height, lMaxY + 2),
  } : null
  const waterBox = wMinX <= wMaxX ? {
    minX: wMinX * size,
    maxX: (wMaxX + 1) * size,
    minY: wMinY * size,
    maxY: (wMaxY + 1) * size,
  } : null
  return { bed, lights, lake, gaps, banks, field, liquidBox, waterBox }
}

const surfaces = new Map<WorldRegion, WaterBed>()
let pending: { region: WorldRegion; painter: ReturnType<typeof makeSurface> } | undefined

function isUsableCanvas(canvas: HTMLCanvasElement | undefined): canvas is HTMLCanvasElement {
  return !!canvas && canvas.width > 0 && canvas.height > 0 && !canvas.getContext('2d')?.isContextLost?.()
}

function prepareWater(region: WorldRegion, deadline = Infinity) {
  const cached = surfaces.get(region)
  if (cached) {
    if (isUsableCanvas(cached.bed)) return true
    surfaces.delete(region)
  }
  if (pending?.region !== region) pending = { region, painter: makeSurface(region) }
  do {
    const next = pending.painter.next()
    if (next.done) {
      pending = undefined
      if (!isUsableCanvas(next.value.bed)) return false
      surfaces.set(region, next.value)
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
  const revision = useCanvasRecovery(base)
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || !base.current) return
    if (revision > 0) {
      const activeBed = base.current.querySelector('canvas') ?? undefined
      if (!isUsableCanvas(activeBed) || !isUsableCanvas(surfaces.get(region)?.bed)) {
        surfaces.delete(region)
      }
    }
    prepareWater(region)
    const surface = surfaces.get(region)!
    surfaces.delete(region)
    surfaces.set(region, surface)
    const { bed, lights, lake, gaps, field, banks, liquidBox, waterBox } = surface
    base.current.replaceChildren(bed)
    if (!motion.current || !liquidBox) {
      canvas.width = 1
      canvas.height = 1
      canvas.style.display = 'none'
      return
    }
    canvas.style.display = ''
    canvas.style.left = '0'
    const viewport = canvas.closest<HTMLElement>('.map-window')
    const worldMain = viewport?.closest<HTMLElement>('.world-main')
    const dock = dockAt(region)
    let viewCols = 12, viewRows = 9, originX = -1, originY = -1
    const bounds = new ResizeObserver(([{ contentRect: { width, height } }]) => {
      const tile = Math.max(width / 12, height / 9, 58)
      viewCols = width / tile
      viewRows = height / tile
    })
    if (viewport) bounds.observe(viewport)
    const hasWaterInRect = (x0: number, y0: number, x1: number, y1: number) => {
      const c0 = Math.max(0, Math.floor(x0 / size))
      const c1 = Math.min(region.width - 1, Math.floor(x1 / size))
      const r0 = Math.max(0, Math.floor(y0 / size))
      const r1 = Math.min(region.height - 1, Math.floor(y1 / size))
      for (let r = r0; r <= r1; r++) {
        const row = field[r]
        for (let c = c0; c <= c1; c++) {
          if (row[c] === 'water') return true
        }
      }
      return false
    }
    let disposed = false
    let reduced = prefersReducedMotion()
    let balanced = isBalancedPerf()
    let frame = 0, last = 0, visible = false
    let previous = motion.current?.footfall
    const ripples: (GridPoint & { start: number; dx: number; dy: number; strength: number })[] = []
    function draw(now: number) {
      if (!ctx || !canvas || !liquidBox || ctx.isContextLost?.()) return
      if (visible && !reduced) frame = requestAnimationFrame(draw)
      const minInterval = balanced ? 1000 / 30 - 1 : 1000 / 60 - 1
      if (last && (now - last < minInterval || document.hidden || worldMain?.dataset.covered === 'true')) return
      last = now
      const t = now / 1000
      const foot = motion.current?.footfall
      if (foot && foot !== previous && !reduced) {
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
      const focus = motion.current?.position
      // Sabit zemin tam boy kalır. Hareketli katman kamerayı tam karo adımlarıyla izler.
      const full = !focus || viewport?.dataset.overview === 'true' || reduced
      if (!full && (focus.x + viewCols / 2 + 2 < liquidBox.minX || focus.x - viewCols / 2 - 2 > liquidBox.maxX ||
        focus.y + viewRows / 2 + 2 < liquidBox.minY || focus.y - viewRows / 2 - 2 > liquidBox.maxY)) return
      const cols = Math.min(liquidBox.maxX - liquidBox.minX, full ? region.width : Math.ceil(viewCols) + 2)
      const rows = Math.min(liquidBox.maxY - liquidBox.minY, full ? region.height : Math.ceil(viewRows) + 2)
      const x = Math.max(liquidBox.minX, Math.min(liquidBox.maxX - cols, Math.floor((focus?.x ?? 0) - viewCols / 2)))
      const y = Math.max(liquidBox.minY, Math.min(liquidBox.maxY - rows, Math.floor((focus?.y ?? 0) - viewRows / 2)))
      const animScale = balanced ? 1 : 1.5
      if (canvas.width !== Math.round(cols * size * animScale) || canvas.height !== Math.round(rows * size * animScale)) {
        canvas.width = Math.round(cols * size * animScale)
        canvas.height = Math.round(rows * size * animScale)
        canvas.style.width = `${cols / region.width * 100}%`
        canvas.style.height = `${rows / region.height * 100}%`
      }
      if (originX !== x * size || originY !== y * size) {
        originX = x * size
        originY = y * size
        canvas.style.transform = `translate3d(calc(var(--tile) * ${x}), calc(var(--tile) * ${y}), 0)`
      }
      const dLeft = originX, dTop = originY
      const dRight = dLeft + cols * size, dBottom = dTop + rows * size
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.globalAlpha = 1
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      setBrushBase(ctx, animScale, animScale, -originX * animScale, -originY * animScale)
      if (region.order === 5) {
        ctx.save()
        ctx.clip(gaps)
        for (let row = Math.floor(dTop / 144); row <= Math.ceil(dBottom / 144); row++) {
          const drift = Math.sin(row * 7 + t * .37)
          const span = size * region.width
          veil(ctx, Veil.mist, span * (.5 + .13 * drift), row * 144, span * 1.44, 198, .24, .09 * drift)
        }
        ctx.restore()
      }

      while (ripples.length && t - ripples[0].start >= 1) ripples.shift()
      const hasWaterInView = !!waterBox && dRight >= waterBox.minX && dLeft <= waterBox.maxX && dBottom >= waterBox.minY && dTop <= waterBox.maxY
      if (hasWaterInView && waterBox) {
        const wLeft = Math.max(dLeft, waterBox.minX)
        const wTop = Math.max(dTop, waterBox.minY)
        const wRight = Math.min(dRight, waterBox.maxX)
        const wBottom = Math.min(dBottom, waterBox.maxY)
        ctx.save()
        ctx.clip(lake)
        const w = 4.6 * size, h = 3.2 * size
        for (let sy = Math.floor(wTop / h) * h; sy < wBottom; sy += h) {
          for (let sx = Math.floor(wLeft / w) * w; sx < wRight; sx += w) {
            if (hasWaterInRect(sx, sy, sx + w, sy + h)) {
              refraction(ctx, t, sx, sy, w, h, region.order === 2 ? .61 : .47)
            }
          }
        }
        for (const edge of banks) {
          if (edge.x < wLeft - size || edge.x > wRight + size || edge.y < wTop - size || edge.y > wBottom + size) continue
          const beat = .5 + .5 * Math.sin(t * 2.25 + edge.phase)
          const wash = 2.9 + beat * 4
          const x = edge.x - edge.dx * wash
          const y = edge.y - edge.dy * wash
          mote(ctx, Mote.foam, x, y, size * 1.57, 7 + 9 * beat, .26 + .5 * beat, edge.angle)
          mote(ctx, Mote.flare, x - edge.dx, y - edge.dy, size * 1.26, 10, .36 + .44 * beat, edge.angle)
        }
        if (dock) {
          const x = (dock.x + .5 + dock.side) * size, y = dock.y * size
          if (x >= wLeft - size && x <= wRight + size && y >= wTop - size && y <= wBottom + size) {
            const bob = x + .27 * dock.side * size
            const phase = fract(t / 2.35)
            if (region.order === 2) {
              const swell = Math.sin(t * 2.8)
              mote(ctx, Mote.foam, x + 1.8 * swell, y + .985 * size, 31 + 4 * swell, 7, .68 + .16 * swell)
            }
            ripple(ctx, x, y + .97 * size, 36, fract(t * .72), .97)
            ripple(ctx, x, y + .34 * size, 30, fract(t * .72 + .54), .72)
            ripple(ctx, bob, y + .65 * size + Math.cos(phase * Math.PI * 2), 30, fract(phase + .22), .85)
            mote(ctx, Mote.ice, bob, y + .68 * size, 11, 6, .64 + .31 * Math.cos(phase * Math.PI * 2))
          }
        }
        for (const point of lights) {
          const { x, y, phase } = point
          if (point.surface !== 'water' || x < wLeft || x > wRight || y < wTop || y > wBottom) continue
          const age = fract(phase + t * (.31 + .17 * fract(phase)))
          const peak = Math.sin(age * Math.PI) ** 4
          if (peak < .04) continue
          const u = x + 5 * Math.sin(t * 1.4 + phase), v = y + 2 * Math.sin(t - phase)
          mote(ctx, Mote.flare, u, v, 5 + peak * 14, 6, peak * .97, .16 * Math.sin(phase))
          if (phase < 6) mote(ctx, Mote.star, u, v, 14, 16, peak ** 3, age * .47)
          if (phase > 27) ripple(ctx, u, v, 23, age, .56)
        }
        for (const wave of ripples) {
          const dt = t - wave.start
          const x = wave.x + wave.dx * 21 * dt, y = wave.y + wave.dy * 21 * dt
          ripple(ctx, x, y, 104 * wave.strength, dt, 1.65 * wave.strength, .56)
          ripple(ctx, x, y, 78 * wave.strength, (dt - .14) / .84, .8 * wave.strength, .56)
        }
        ctx.restore()
      }
      for (const { x, y, phase, surface } of lights) {
        if (surface === 'water' || x < dLeft || x > dRight || y < dTop || y > dBottom) continue
        const lava = surface === 'lava'
        const age = fract(phase + t * (lava ? .48 : .11))
        const peak = Math.sin(age * Math.PI)
        const u = x + 3 * Math.sin(t + phase), v = y + (lava ? -age * 19 : Math.sin(t - phase))
        if (lava && phase > 24) mote(ctx, Mote.fire, x, y, 13, 17, .66 * peak)
        mote(ctx, lava ? Mote.ember : Mote.star, u, v, 5 + 4 * peak, 6 + 5 * peak, peak ** 3)
      }
    }
    const sync = () => {
      cancelAnimationFrame(frame)
      last = 0
      previous = motion.current?.footfall
      if (reduced) ripples.length = 0
      draw(performance.now())
    }
    sync()
    void Promise.all([waterReady, particlesReady]).then(() => { if (!disposed && reduced) sync() })
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync() })
    observer.observe(viewport ?? canvas)
    canvas.addEventListener('contextrestored', sync)
    const stopMotion = watchReducedMotion(value => { reduced = value; sync() })
    const stopVfx = subscribeVfxQuality(() => { balanced = isBalancedPerf(); sync() })
    return () => {
      disposed = true
      canvas.removeEventListener('contextrestored', sync)
      bounds.disconnect()
      observer.disconnect()
      stopMotion()
      stopVfx()
      cancelAnimationFrame(frame)
    }
  }, [region, motion, revision])
  return <>
    <div ref={base} aria-hidden="true" />
    <canvas ref={ref} data-water-surface aria-hidden="true" width={1} height={1} className="field-surface" />
  </>
}
