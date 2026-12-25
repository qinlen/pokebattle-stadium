import { useLayoutEffect, useRef, type RefObject } from 'react'
import { tileCode } from '../../data/worldMaps'
import type { WorldRegion } from '../../types/rpg'
import type { GridPoint } from './pathfinding'
import { paintMargins } from './TileGround'
import { prefersReducedMotion, watchReducedMotion } from '../../utils/accessibility'

const size = 48
const bedScale = 2
type Surface = 'water' | 'lava' | 'sky'
const colors = {
  water: ['#12518b','#14629c','#1576ab','#1689b9','#219ec4','#29b3c7','#39c6cc','#62d9cf','#94e5d0'],
  lava: ['#64213b','#892740','#ac3037','#d53c2c','#f75c1d','#ff8021','#ffad31','#ffd855','#fff193'],
  sky: ['#54498f','#665ca9','#7974c3','#8f90d6','#a3ade6','#b9c1ef','#d0d2f8','#e3e3ff','#fff3ff'],
}

function hash(x: number, y: number) {
  const n = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  return (Math.imul(n ^ (n >>> 13), 1274126177) >>> 0) / 4294967296
}

function noise(x: number, y: number) {
  const u = Math.floor(x), v = Math.floor(y)
  const a = x - u, b = y - v
  return (1 - b) * ((1 - a) * hash(u, v) + a * hash(u + 1, v))
    + b * ((1 - a) * hash(u, v + 1) + a * hash(u + 1, v + 1))
}

// Sample in world coordinates so currents and cloud banks continue between adjacent cells.
function shade(surface: Surface, x: number, y: number, depth: number) {
  const grain = noise(x / 9, y / 5) - .5
  const swell = noise(x / 43, y / 22) - .5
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
  return 6.8 - Math.min(1, depth / 31) * 4.9 + swell * 3 + grain * 1.6 + noise(x / 12, y / 2) * .9
}

function makeSurface(region: WorldRegion) {
  const gap = region.id === 'crimson-caldera' ? 'lava'
    : region.id === 'aether-ruins' || region.id === 'apex-sanctum' ? 'sky' : 'water'
  const field = region.tiles.map((row, y) => row.map((tile, x): Surface | null => {
    if (tile === 'water') return 'water'
    if (tile === 'bridge' || tileCode(region, x, y) === '~') return gap
    return null
  }))
  const bed = document.createElement('canvas')
  bed.width = region.width * size * bedScale
  bed.height = region.height * size * bedScale
  const ctx = bed.getContext('2d')!
  ctx.scale(bedScale, bedScale)
  const step = 1 / bedScale
  const lights: (GridPoint & { surface: Surface; phase: number })[] = []
  const lake = new Path2D()
  field.forEach((row, y) => row.forEach((surface, x) => {
    if (!surface) return
    const u = x * size, v = y * size
    if (surface === 'water') lake.rect(u, v, size, size)
    // Extend beneath the rounded corners of the land above. Only exposed edges are shallow.
    const left = row[x - 1] !== surface, right = row[x + 1] !== surface
    const top = field[y - 1]?.[x] !== surface, bottom = field[y + 1]?.[x] !== surface
    for (let j = -6; j < size + 6; j += step) {
      for (let i = -6; i < size + 6; i += step) {
        const dx = i < 0 ? -1 : i >= size ? 1 : 0
        const dy = j < 0 ? -1 : j >= size ? 1 : 0
        if ((dx || dy) && field[y + dy]?.[x + dx]) continue
        let depth = Math.min(left ? i : size, right ? size - i : size, top ? j : size, bottom ? size - j : size)
        if (surface === 'water' && field[y + (j < 24 ? -1 : 1)]?.[x + (i < 24 ? -1 : 1)] !== surface) {
          depth = Math.min(depth, Math.hypot(Math.min(i, size - i), Math.min(j, size - j)))
        }
        const index = Math.floor(shade(surface, u + i, v + j, depth))
        ctx.fillStyle = colors[surface][Math.max(0, Math.min(8, index))]
        ctx.fillRect(u + i, v + j, step, step)
      }
    }
    for (let i = 0; i < (surface === 'water' ? 12 : surface === 'lava' ? 7 : 4); i++) {
      const phase = hash(x * 17 + i, y + 1) * 31
      lights.push({ x: u + 6 + 36 * hash(i + v, u + 5), y: v + 5 + 38 * hash(u + i, v + 3), phase, surface })
    }
  }))
  return { bed, lights, lake, field }
}

export function MapWater({ region, player }: { region: WorldRegion; player: RefObject<GridPoint> }) {
  const base = useRef<HTMLCanvasElement>(null)
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    const background = base.current?.getContext('2d')
    if (!canvas || !ctx || !background) return
    const { bed, lights, lake, field } = makeSurface(region)
    background.clearRect(0, 0, background.canvas.width, background.canvas.height)
    paintMargins(background, bed, size * bedScale)
    background.drawImage(bed, size * bedScale, 0)
    ctx.setTransform(1, 0, 0, 1, size, 0)
    let frame = 0, last = 0, visible = false
    let previous = player.current
    const ripples: (GridPoint & { start: number })[] = []
    function draw(now: number) {
      if (!ctx) return
      if (visible && !prefersReducedMotion()) frame = requestAnimationFrame(draw)
      if (now - last < 50 && last) return
      last = now
      const t = now / 1000
      const point = player.current
      if (point && (previous?.x !== point.x || previous?.y !== point.y)) {
        previous = point
        for (const [dx, dy] of [[0,1],[1,0],[-1,0],[0,-1],[0,0]]) {
          if (field[point.y + dy]?.[point.x + dx] !== 'water') continue
          ripples.push({ x: (point.x + .5) * size + dx * 29, y: (point.y + .5) * size + dy * 29, start: t + .1 })
          break
        }
      }
      ctx.globalAlpha = 1
      ctx.clearRect(-size, 0, ctx.canvas.width, ctx.canvas.height)
      for (const { x, y, phase, surface } of lights) {
        const water = surface === 'water', lava = surface === 'lava'
        const age = (phase + t * (lava ? .48 : water ? .33 : .11)) % 1
        const peak = Math.sin(age * Math.PI)
        const u = Math.round(x + 3 * Math.sin(t + phase)), v = Math.round(y + (lava ? -age * 12 : Math.sin(t - phase)))
        ctx.globalAlpha = peak ** 3 * (water ? .63 : .86)
        ctx.fillStyle = lava ? '#ffeb65' : '#e7ffff'
        const r = water ? Math.round(peak * (2 + 2 * Math.sin(phase))) : 0
        ctx.fillRect(u - r, v, 1 + r * 2, 1)
        if (phase < 6 && peak > .83) ctx.fillRect(u, v - 2, 1, 5)
        if (water && r > 1) ctx.fillRect(u + 1, v + 2, r, 1)
      }
      while (ripples.length && t - ripples[0].start >= 1) ripples.shift()
      if (!ripples.length) return
      ctx.save()
      ctx.clip(lake)
      ctx.strokeStyle = '#d7fffc'
      for (const wave of ripples) {
        for (const offset of [0, .17]) {
          const age = t - wave.start - offset
          if (age < 0 || age >= .82) continue
          ctx.globalAlpha = .9 - age
          ctx.beginPath()
          ctx.ellipse(wave.x, wave.y, 2 + 28 * age, 1 + 12 * age, 0, 0, Math.PI * 2)
          ctx.stroke()
        }
      }
      ctx.restore()
    }
    const sync = () => {
      cancelAnimationFrame(frame)
      last = 0
      draw(performance.now())
    }
    sync()
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync() })
    observer.observe(canvas)
    const stopMotion = watchReducedMotion(sync)
    return () => {
      observer.disconnect()
      stopMotion()
      cancelAnimationFrame(frame)
    }
  }, [region, player])
  return <>
    <canvas ref={base} aria-hidden="true" width={(region.width + 2) * size * bedScale}
      height={region.height * size * bedScale} className="field-surface" />
    <canvas ref={ref} aria-hidden="true" width={(region.width + 2) * size}
      height={region.height * size} className="field-surface" />
  </>
}
