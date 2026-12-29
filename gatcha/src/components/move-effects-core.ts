import type { PokemonType } from '../types/battle'
import { TYPE_PALETTE } from '../data/typePalette'

type Context = CanvasRenderingContext2D
export interface MoveFrame {
  ctx: Context
  id: string
  kind: string
  type: PokemonType
  t: number
  p: number
  age: number
  seed: number
  light: string
  color: string
  dark: string
  rand: (i: number) => number
  distance: number
  angle: number
  targetScale: number
  statDrop: boolean
  density: number
  pool: ParticlePool
}

export const TAU = Math.PI * 2
export const clamp = (n: number) => Math.max(0, Math.min(1, n))

type Palette = [string, string, string]
export const palettes = Object.fromEntries(
  Object.entries(TYPE_PALETTE).map(([type, { light, base, dark }]) => [type, [light, base, dark]]),
) as Record<PokemonType, Palette>

export function glow(ctx: Context, x: number, y: number, r: number, color: string, opacity = 1) {
  if (r <= 0 || opacity <= 0) return
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(0.42, color + '85')
  g.addColorStop(1, color + '00')
  const alpha = ctx.globalAlpha
  ctx.globalAlpha *= opacity
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
  ctx.globalAlpha = alpha
}

export function line(ctx: Context, x: number, y: number, x2: number, y2: number, width: number, color: string, opacity = 1) {
  if (width <= 0 || opacity <= 0) return
  const alpha = ctx.globalAlpha
  ctx.globalAlpha *= opacity
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x2, y2)
  ctx.stroke()
  ctx.globalAlpha = alpha
}

export function shard(ctx: Context, x: number, y: number, angle: number, length: number, width: number, color: string, light: string, opacity = 1) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.scale(length, width)
  ctx.globalAlpha *= clamp(opacity)
  for (const face of [color, light]) {
    ctx.fillStyle = face
    ctx.beginPath()
    ctx.moveTo(-0.5, 0)
    ctx.lineTo(-0.15, 0.55)
    ctx.lineTo(0.5, 0)
    ctx.lineTo(-0.26, -0.04)
    ctx.fill()
    ctx.scale(1, -0.72)
  }
  ctx.restore()
}

export const PARTICLE_POOL_CAPACITY = 64

export interface PooledParticle {
  angle: number
  radius: number
  size: number
  delay: number
  duration: number
  index: number
  active: boolean
}

export interface ParticlePoolStats {
  capacity: number
  active: number
  peak: number
  spawns: number
  overflows: number
}

export class ParticlePool {
  readonly capacity: number
  private readonly items: PooledParticle[]
  private cursor = 0
  private live = 0
  private peak = 0
  private spawns = 0
  private overflows = 0

  constructor(capacity = PARTICLE_POOL_CAPACITY) {
    this.capacity = Math.max(1, Math.floor(capacity))
    this.items = Array.from({ length: this.capacity }, () => ({
      angle: 0, radius: 0, size: 0, delay: 0, duration: 1, index: 0, active: false,
    }))
  }

  spawn(): PooledParticle | null {
    for (let n = 0; n < this.capacity; n++) {
      const slot = this.items[(this.cursor + n) % this.capacity]
      if (slot.active) continue
      this.cursor = (this.cursor + n + 1) % this.capacity
      slot.active = true
      this.live++
      this.spawns++
      if (this.live > this.peak) this.peak = this.live
      return slot
    }
    this.overflows++
    return null
  }

  release() {
    for (const slot of this.items) slot.active = false
    this.live = 0
    this.cursor = 0
  }

  get activeCount() { return this.live }
  get peakActive() { return this.peak }
  get totalSpawns() { return this.spawns }
  get overflowCount() { return this.overflows }

  forEachActive(fn: (particle: PooledParticle) => void) {
    for (const slot of this.items) if (slot.active) fn(slot)
  }

  stats(): ParticlePoolStats {
    return { capacity: this.capacity, active: this.live, peak: this.peak, spawns: this.spawns, overflows: this.overflows }
  }
}

const pools = new Map<string, ParticlePool>()

export function acquireParticlePool(key: string, capacity = PARTICLE_POOL_CAPACITY): ParticlePool {
  const existing = pools.get(key)
  if (existing) return existing
  const pool = new ParticlePool(capacity)
  pools.set(key, pool)
  return pool
}

export function releaseParticlePool(key: string): boolean {
  const pool = pools.get(key)
  if (!pool) return false
  pool.release()
  pools.delete(key)
  return true
}

export function releaseAllParticlePools(): number {
  const count = pools.size
  for (const pool of pools.values()) pool.release()
  pools.clear()
  return count
}

export function particlePoolStats() {
  let capacity = 0, active = 0, peak = 0, spawns = 0, overflows = 0
  for (const pool of pools.values()) {
    const s = pool.stats()
    capacity += s.capacity
    active += s.active
    peak += s.peak
    spawns += s.spawns
    overflows += s.overflows
  }
  return { pools: pools.size, capacity, active, peak, spawns, overflows }
}

if (import.meta.env.DEV && typeof window !== 'undefined') {
  ;(window as unknown as Record<string, unknown>).__particlePoolStats = particlePoolStats
}

export function spark(ctx: Context, x: number, y: number, r: number, color: string, opacity = 1) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(r * 0.75, r)
  ctx.globalAlpha *= clamp(opacity)
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(1, 0)
  for (let i = 0; i < 4; i++) {
    ctx.quadraticCurveTo(0.09, 0.09, 0, 1)
    ctx.rotate(TAU / 4)
  }
  ctx.fill()
  ctx.restore()
}
