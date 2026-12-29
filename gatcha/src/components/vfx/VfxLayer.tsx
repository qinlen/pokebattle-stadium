import { BattleBall } from '../ItemIcon'
import { drawCapture } from './capture'
import { Mote, mote, veil, Veil } from './materials'
import { useLayoutEffect, useRef, type RefObject } from 'react'
import { CAPTURE_MS, type VfxEvent, type VfxSide } from '../../types/vfx'
import { prefersReducedMotion } from '../../utils/accessibility'
import { acquireParticlePool, clamp, glow, line, palettes, releaseParticlePool, shard, spark, type ParticlePool, type PooledParticle } from '../move-effects-core'
import { vfxScale } from '../../utils/vfxQuality'

let Q = 1
const count = (base: number) => Math.max(1, Math.round(base * Q))

const TAU = Math.PI * 2

function anchor(side: VfxSide, w: number, h: number): [number, number] {
  if (side === 'player') return [w * 0.25, h * 0.59]
  if (side === 'foe') return [w * 0.75, h * 0.46]
  return [w * 0.5, h * 0.5]
}

function seeded(seed: number, i: number) {
  let n = Math.imul(Math.floor(seed * 4294967296) + i, 0x9e3779b1)
  n = Math.imul(n ^ (n >>> 16), 0x21f0aaad)
  return ((n ^ (n >>> 15)) >>> 0) / 4294967296
}

function poolSlots(pool: ParticlePool | undefined, seed: number, want: number): PooledParticle[] {
  if (pool) {
    const out: PooledParticle[] = []
    pool.forEachActive((slot) => out.push(slot))
    if (out.length > 0) return out
  }
  return Array.from({ length: want }, (_, i) => ({
    angle: seeded(seed, i) * TAU,
    radius: seeded(seed, i + 40),
    size: seeded(seed, i + 80),
    delay: seeded(seed, i + 120),
    duration: 1,
    index: i,
    active: true,
  }))
}

function drawFaint(ctx: CanvasRenderingContext2D, ev: VfxEvent, t: number, x: number, ground: number, scale: number, pool?: ParticlePool) {
  const fade = (1 - t) ** 2
  const spread = scale * (106 + 84 * t)
  ctx.save()
  ctx.translate(x, ground)
  ctx.scale(1, .25)
  glow(ctx, 0, 0, spread * .49, '#293457', fade * .55)
  ctx.restore()
  veil(ctx, Veil.mist, x, ground - t * 15, spread, spread * .43, fade * .67)
  for (const p of poolSlots(pool, ev.seed, count(16))) {
    const a = p.angle + t * 2
    const r = (.13 + p.radius * .38) * spread
    const px = x + Math.cos(a) * r
    const py = ground + Math.sin(a) * r * .29 - (8 + t * (14 + 49 * p.delay)) * scale
    const width = (10 + 18 * p.size) * scale
    mote(ctx, Mote.ice, px, py, width, width, fade)
    mote(ctx, Mote.crystal, px, py, width * .23, width * .46, fade, a)
  }
}

function drawAwaken(ctx: CanvasRenderingContext2D, ev: VfxEvent, t: number, x: number, y: number, scale: number, pool?: ParticlePool) {
  const [light, color, dark] = palettes[ev.type ?? 'Psychic']
  const ring = clamp(t * 1.6)
  const fade = 1 - clamp((t - 0.45) / 0.55)
  glow(ctx, x, y, 90 * scale * (0.5 + ring), color, fade * 0.55)
  glow(ctx, x, y, 44 * scale, light, fade * 0.8)
  for (let i = 0; i < 3; i++) {
    const r = (26 + i * 22 + ring * 96) * scale
    ctx.globalAlpha *= fade * (0.75 - i * 0.18)
    ctx.strokeStyle = i === 0 ? light : color
    ctx.lineWidth = (4 - i) * scale
    ctx.beginPath()
    ctx.arc(x, y, r, 0, TAU)
    ctx.stroke()
    ctx.globalAlpha /= fade * (0.75 - i * 0.18)
  }
  for (const p of poolSlots(pool, ev.seed, count(20))) {
    const a = (p.index / count(20)) * TAU + p.radius * 0.4
    const inner = (24 + ring * 40) * scale
    const outer = inner + (34 + p.size * 52) * scale * (1 - t * 0.5)
    line(ctx, x + Math.cos(a) * inner, y + Math.sin(a) * inner, x + Math.cos(a) * outer, y + Math.sin(a) * outer,
      (2.6 - p.index * 0.06) * scale, p.index % 3 === 0 ? light : color, fade)
  }
  for (const p of poolSlots(pool, ev.seed, count(14))) {
    const a = p.angle
    const r = (30 + t * 120) * scale * (0.4 + p.radius)
    spark(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, 4.5 * scale * fade, light, fade)
  }
  glow(ctx, x, y, 26 * scale, dark, fade * 0.4)
}

function drawEvolve(ctx: CanvasRenderingContext2D, ev: VfxEvent, t: number, x: number, y: number, w: number, h: number, scale: number) {
  const flash = Math.sin(Math.PI * clamp(t / 0.55))
  ctx.globalAlpha *= flash * 0.55
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, w, h)
  ctx.globalAlpha /= flash * 0.55 || 1
  const [light, color] = palettes[ev.type ?? 'Normal']
  glow(ctx, x, y, 96 * scale * (0.5 + flash), light, flash * 0.8)
  for (let i = 0; i < count(18); i++) {
    const a = (i / 18) * TAU + t * 1.6
    const r = (34 + seeded(ev.seed, i) * 40) * scale * (1 - t * 0.35)
    shard(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.85, a + t * 2.4, 16 * scale, 4 * scale, color, light, 1 - t)
  }
}

function drawShieldBreak(ctx: CanvasRenderingContext2D, ev: VfxEvent, t: number, x: number, y: number, w: number, h: number, scale: number, pool?: ParticlePool) {
  const flash = Math.exp(-t * 9)
  ctx.globalAlpha *= flash * 0.5
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, w, h)
  ctx.globalAlpha /= flash * 0.5 || 1
  glow(ctx, x, y, 70 * scale, '#7dd3fc', flash * 0.9)
  for (const p of poolSlots(pool, ev.seed, count(22))) {
    const a = p.angle
    const speed = 40 + p.radius * 90
    const r = t * speed * scale
    const px = x + Math.cos(a) * r
    const py = y + Math.sin(a) * r * 0.8 + t * t * 40 * scale
    shard(ctx, px, py, a + t * 3.2, (10 + p.size * 12) * scale, 4.5 * scale, '#38bdf8', '#e0f2fe', 1 - t)
  }
}

function drawLevelUp(ctx: CanvasRenderingContext2D, ev: VfxEvent, t: number, x: number, y: number, scale: number, pool?: ParticlePool) {
  const fade = 1 - t
  glow(ctx, x, y, 54 * scale * (0.7 + t * 0.5), '#fbbf24', fade * 0.5)
  for (const p of poolSlots(pool, ev.seed, count(14))) {
    const a = p.angle
    const r = (16 + p.radius * 34) * scale
    const rise = t * (70 + p.size * 60) * scale
    spark(ctx, x + Math.cos(a) * r, y + Math.sin(a) * r * 0.6 - rise, 4.6 * scale * fade, '#fde68a', fade)
  }
  ctx.globalAlpha *= fade * 0.6
  ctx.strokeStyle = '#fbbf24'
  ctx.lineWidth = 2.4 * scale
  ctx.beginPath()
  ctx.arc(x, y, (26 + t * 52) * scale, 0, TAU)
  ctx.stroke()
  ctx.globalAlpha /= fade * 0.6
}

function drawWeatherShift(ctx: CanvasRenderingContext2D, ev: VfxEvent, t: number, w: number, h: number) {
  const [light, color] = palettes[ev.type ?? 'Flying']
  const sweep = clamp(t * 1.4)
  const band = w * 0.42
  const cx = -band + sweep * (w + band * 2)
  const grad = ctx.createLinearGradient(cx - band, 0, cx + band, h)
  grad.addColorStop(0, color + '00')
  grad.addColorStop(0.5, light + '55')
  grad.addColorStop(1, color + '00')
  ctx.globalAlpha *= 1 - t * 0.7
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)
  ctx.globalAlpha /= 1 - t * 0.7 || 1
}

export function drawEvent(ctx: CanvasRenderingContext2D, ev: VfxEvent, t: number, w: number, h: number, pool?: ParticlePool) {
  Q = vfxScale()
  const scale = Math.max(0.72, Math.min(w / 580, 1.05))
  const [x, y] = anchor(ev.side, w, h)
  switch (ev.kind) {
    case 'faint':
      drawFaint(ctx, ev, t, x, h * (ev.side === 'foe' ? .7 : .88), scale, pool)
      break
    case 'awaken':
      drawAwaken(ctx, ev, t, x, y, scale, pool)
      break
    case 'evolve':
      drawEvolve(ctx, ev, t, x, y, w, h, scale)
      break
    case 'catch':
      drawCapture(ctx, ev, t, w, h)
      break
    case 'shieldBreak':
      drawShieldBreak(ctx, ev, t, x, y, w, h, scale, pool)
      break
    case 'levelUp':
      drawLevelUp(ctx, ev, t, x, y, scale, pool)
      break
    case 'weatherShift':
      drawWeatherShift(ctx, ev, t, w, h)
      break
    default:
      break
  }
}

export function VfxLayer({ events, foeArt }: { events: VfxEvent[]; foeArt?: RefObject<HTMLDivElement> }) {
  const ball = useRef<HTMLDivElement>(null)
  const capture = events.find(ev => ev.capture)?.capture
  const layer = useRef<HTMLCanvasElement>(null)
  const pools = useRef(new Map<string, ParticlePool>())

  useLayoutEffect(() => {
    const canvas = layer.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || events.length === 0) return
    const reduced = prefersReducedMotion()
    const ratio = Math.min(devicePixelRatio || 1, 1.75)
    const actor = capture && foeArt?.current
    const registry = pools.current
    let raf = 0

    const poolFor = (ev: VfxEvent) => {
      const key = `vfx:${ev.id}`
      const existing = pools.current.get(key)
      if (existing) return existing
      const want = Math.max(1, count(ev.kind === 'shieldBreak' ? 22 : ev.kind === 'awaken' ? 20 : 16))
      const pool = acquireParticlePool(key, want)
      for (let i = 0; i < want; i += 1) {
        const slot = pool.spawn()
        if (!slot) break
        slot.angle = seeded(ev.seed, i) * TAU
        slot.radius = seeded(ev.seed, i + 40)
        slot.size = seeded(ev.seed, i + 80)
        slot.delay = seeded(ev.seed, i + 120)
        slot.index = i
      }
      pools.current.set(key, pool)
      return pool
    }

    const paint = (now: number) => {
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (!w || !h) return
      const pw = Math.round(w * ratio)
      const ph = Math.round(h * ratio)
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw
        canvas.height = ph
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      ctx.clearRect(0, 0, w, h)
      ctx.lineJoin = ctx.lineCap = 'round'
      let alive = false
      for (const ev of events) {
        const raw = (now - ev.startedAt) / ev.duration
        if (raw < 0) {
          alive = true
          continue
        }
        if (raw > 1) {
          const key = `vfx:${ev.id}`
          if (pools.current.has(key)) {
            releaseParticlePool(key)
            pools.current.delete(key)
          }
          continue
        }
        alive = true
        ctx.save()
        if (ev.capture) {
          // Azaltılmış harekette oyun doğrudan 320 ms'lik sonuç adımına geçer.
          const still = CAPTURE_MS.verdict + (ev.duration - CAPTURE_MS.verdict) * (ev.capture.caught ? .26 : .78)
          drawCapture(ctx, ev, reduced ? still / ev.duration : raw, w, h, actor, ball.current)
        } else drawEvent(ctx, ev, reduced ? 0.55 : raw, w, h, poolFor(ev))
        ctx.restore()
      }
      if (alive && !reduced) raf = requestAnimationFrame(paint)
    }

    paint(performance.now())
    let clearTimer = 0
    if (reduced) {
      const last = events.reduce((max, ev) => Math.max(max, ev.startedAt + ev.duration), 0)
      clearTimer = window.setTimeout(() => {
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
      }, Math.max(0, last - performance.now()) + 80)
    }
    return () => {
      cancelAnimationFrame(raf)
      if (actor) {
        const body = actor.querySelector<HTMLElement>('[data-battle-side]')
        body?.style.removeProperty('visibility')
        body?.style.removeProperty('transform')
        body?.style.removeProperty('filter')
        actor.querySelector<HTMLElement>('.contact-shadow')?.style.removeProperty('opacity')
      }
      if (clearTimer) window.clearTimeout(clearTimer)
      for (const key of registry.keys()) releaseParticlePool(key)
      registry.clear()
    }
  }, [events, foeArt, capture])

  return <>
    <canvas
      ref={layer}
      aria-hidden="true"
      data-vfx-count={events.length}
      className="vfx-layer absolute inset-0 w-full h-full z-30 pointer-events-none"
    />
    {capture && <div className="capture-ball" ref={ball} data-ball-flight={capture.ball} aria-hidden="true">
      <BattleBall item={capture.ball} />
    </div>}
  </>
}
