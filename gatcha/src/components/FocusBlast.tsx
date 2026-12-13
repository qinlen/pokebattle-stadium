import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { createProjectileRenderer, projectileAnchor, type ProjectilePoint as Point, type ProjectileRenderFrame } from './battle-projectile-renderer'
import { FOCUS_BLAST_FRAGMENT } from './focus-blast-shader'

const CHARGE_MS = 370
const AFTERMATH_SECONDS = 0.86
export const FOCUS_BLAST_CONTACT_MS = 715

export interface FocusBlastCast {
  startedAt: number
  contactAt?: number
  seed: number
  targetUid: string
  willHit: boolean
  missed: boolean
}

type Frame = ProjectileRenderFrame & {
  end: Point
  arc: number
  flightSeconds: number
}

type Props = {
  cast: FocusBlastCast
  sourceArt: RefObject<HTMLDivElement>
  targetArt: RefObject<HTMLDivElement>
}

function pickSparks(seed: number) {
  let state = seed + 1
  const next = () => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return (state >>> 0) / 4294967296
  }
  return Array.from({ length: 56 }, () => ({
    angle: next() * 2 * Math.PI, speed: next(), delay: next(), size: next(), amber: next() < 0.22,
  }))
}

function projectilePoint(origin: Point, end: Point, arc: number, progress: number): Point {
  const t = progress ** 1.46
  return [origin[0] + (end[0] - origin[0]) * t, origin[1] + (end[1] - origin[1]) * t - 4 * arc * t * (1 - t)]
}

function drawFallback(ctx: CanvasRenderingContext2D, frame: Frame) {
  const { origin, head, target, charge, flight, impact, intensity, scale } = frame
  const glow = ([x, y]: Point, radius: number, opacity: number) => {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius)
    gradient.addColorStop(0, '#fffefa')
    gradient.addColorStop(0.23, '#c7fcff')
    gradient.addColorStop(0.49, '#44c9ffbc')
    gradient.addColorStop(1, '#236bfa00')
    ctx.globalAlpha = opacity * intensity
    ctx.fillStyle = gradient
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  }
  if (charge > 0) glow(origin, scale * (7 + charge * 29), Math.min(1, charge * 1.5))
  if (flight > 0) {
    for (let i = 4; i >= 0; i--) {
      const n = i * 12 * scale
      glow([head[0] - frame.direction[0] * n, head[1] - frame.direction[1] * n],
        (37 - i * 4) * scale, Math.min(1, (1 - flight) * 23) * (1 - i * 0.21))
    }
  }
  if (impact >= 0) glow(target, (23 + 119 * Math.min(impact, 0.36)) * scale, Math.exp(-impact * 5.8))
  ctx.globalAlpha = 1
}

function drawSparks(ctx: CanvasRenderingContext2D, frame: Frame, sparks: ReturnType<typeof pickSparks>) {
  const { origin, end, target, direction, arc, charge, scale, time, impact, flightSeconds } = frame
  const count = frame.intensity < 1 ? 31 : sparks.length
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  for (let i = 0; i < count; i++) {
    const spark = sparks[i]
    let x: number, y: number, vx: number, vy: number, opacity: number

    if (charge > 0 && i < 32) {
      const age = (time * (1.8 + spark.speed * 2) + spark.delay) % 1
      const phi = spark.angle + age * 0.95
      const radius = (14 + (1 - age) ** 1.55 * (42 + 46 * spark.speed)) * scale
      vx = Math.cos(phi)
      vy = Math.sin(phi) * 0.69
      x = origin[0] + vx * radius
      y = origin[1] + vy * radius
      opacity = Math.sin(age * Math.PI) * charge * 0.71
    } else if (impact >= 0) {
      const age = impact - spark.delay * (i < 38 ? 0.065 : 0.21)
      const life = 0.21 + spark.speed * 0.58
      if (age < 0 || age >= life) continue
      const speed = 0.32 + spark.speed * 0.74
      vx = Math.cos(spark.angle) * speed + direction[0] * 0.28
      vy = Math.sin(spark.angle) * speed * 0.66 - 0.12
      const reach = (1 - Math.exp(-age * 4.5)) * (40 + 92 * spark.speed) * scale
      x = target[0] + vx * reach
      y = target[1] + vy * reach + age * age * 43 * scale
      opacity = Math.min(1, age * 62) * (1 - age / life) ** 1.35
    } else if (charge === 0 && i < 22) {
      const birth = (i + spark.delay) / 22 * flightSeconds
      const age = time - CHARGE_MS / 1000 - birth
      const life = 0.10 + spark.speed * 0.21
      if (age < 0 || age >= life) continue
      const point = projectilePoint(origin, end, arc, birth / flightSeconds)
      vx = direction[0]
      vy = direction[1]
      x = point[0] + Math.cos(spark.angle) * age * 42 * scale
      y = point[1] + (Math.sin(spark.angle) * (4 + age * 39) - age * 20) * scale
      opacity = Math.min(1, age * 95) * (1 - age / life) ** 1.8 * 0.64
    } else {
      continue
    }

    const length = (2 + spark.speed * 10) * scale
    ctx.globalAlpha = opacity * frame.intensity
    ctx.strokeStyle = impact >= 0 && spark.amber ? '#ffd28e' : spark.size > 0.69 ? '#e5fcff' : '#60cfff'
    ctx.lineWidth = (0.65 + spark.size * 1.25) * scale
    ctx.beginPath()
    ctx.moveTo(x - vx * length, y - vy * length)
    ctx.lineTo(x, y)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

export function FocusBlast({ cast, sourceArt, targetArt }: Props) {
  const energyLayer = useRef<HTMLCanvasElement>(null)
  const sparkLayer = useRef<HTMLCanvasElement>(null)
  const renderer = useRef<ReturnType<typeof createProjectileRenderer>>(null)
  const sparks = useMemo(() => pickSparks(cast.seed), [cast.seed])

  useLayoutEffect(() => {
    if (!energyLayer.current) return
    const energy = createProjectileRenderer(energyLayer.current, FOCUS_BLAST_FRAGMENT, 'Focus Blast')
    renderer.current = energy
    return () => energy?.dispose()
  }, [])

  useLayoutEffect(() => {
    const art = sourceArt.current
    if (!art || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const motion = art.animate([
      { transform: 'none' },
      { transform: 'translate(-6px, 4px) scale(0.96)', offset: 0.46 },
      { transform: 'translate(12px, -2px) scale(1.045)', offset: 0.58 },
      { transform: 'none' },
    ], { duration: FOCUS_BLAST_CONTACT_MS })
    return () => motion.cancel()
  }, [cast.startedAt, sourceArt])

  useLayoutEffect(() => {
    if (cast.contactAt === undefined || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const target = targetArt.current
    const sprite = target?.querySelector('img')
    if (!target || !sprite) return
    const base = sprite.style.filter
    const recoil = target.animate([
      { transform: 'none' },
      { transform: 'translate(9px, -2px) scale(0.97, 1.02)', offset: 0.22 },
      { transform: 'translate(-2px, 1px)', offset: 0.63 },
      { transform: 'none' },
    ], { duration: 290, easing: 'ease-out' })
    const flash = sprite.animate([
      { filter: `${base} brightness(1.27) drop-shadow(0 0 8px #7eeaff)` },
      { filter: `${base} brightness(1.06) drop-shadow(0 0 3px #389dff)`, offset: 0.42 },
      { filter: base },
    ], { duration: 225, easing: 'ease-out' })
    return () => {
      recoil.cancel()
      flash.cancel()
    }
  }, [cast.contactAt, targetArt])

  useLayoutEffect(() => {
    const canvas = energyLayer.current
    const overlay = sparkLayer.current
    const ctx = overlay?.getContext('2d')
    const source = sourceArt.current
    const targetArtElement = targetArt.current
    if (!canvas || !overlay || !ctx || !source || !targetArtElement) return

    const intensity = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.65 : 1
    const ratio = Math.min(devicePixelRatio || 1, 1.5)
    const flightMs = FOCUS_BLAST_CONTACT_MS - CHARGE_MS + (cast.willHit ? 0 : 114)
    const clear = () => {
      renderer.current?.clear()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, overlay.width, overlay.height)
    }
    let animation = 0
    const draw = (now: number) => {
      const elapsed = Math.max(0, now - cast.startedAt)
      const impact = cast.contactAt === undefined ? -1 : Math.max(0, (now - cast.contactAt) / 1000)
      if (impact >= AFTERMATH_SECONDS || (impact < 0 && elapsed > CHARGE_MS + flightMs + 260)) {
        clear()
        return
      }

      const bounds = overlay.getBoundingClientRect()
      const size: Point = [overlay.clientWidth, overlay.clientHeight]
      if (!size[0] || !size[1]) return
      for (const layer of [canvas, overlay]) {
        const w = Math.round(size[0] * ratio)
        const h = Math.round(size[1] * ratio)
        if (layer.width !== w || layer.height !== h) {
          layer.width = w
          layer.height = h
        }
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      ctx.clearRect(0, 0, ...size)
      const scale = Math.max(0.55, Math.min(size[0] / 620, 1.13))
      const origin = projectileAnchor(source, bounds, size, 0.74, 0.54)
      const target = projectileAnchor(targetArtElement, bounds, size, 0.44, 0.51)
      const end: Point = [target[0] + (cast.willHit ? 0 : (cast.missed ? 86 : 56) * scale),
        target[1] - (cast.missed ? 77 * scale : 0)]
      const arc = 13 * scale
      const charging = impact < 0 && elapsed < CHARGE_MS
      const progress = Math.min(1, Math.max(0, (elapsed - CHARGE_MS) / flightMs))
      const dx = end[0] - origin[0]
      const dy = end[1] - origin[1] - 4 * arc * (1 - 2 * progress ** 1.46)
      const distance = Math.hypot(dx, dy) || 1
      const frame: Frame = {
        size, origin, end, target, arc, scale, impact, intensity,
        head: projectilePoint(origin, end, arc, progress),
        direction: [dx / distance, dy / distance],
        time: elapsed / 1000,
        charge: charging ? Math.max(0.001, (elapsed / CHARGE_MS) ** 0.77) : 0,
        flight: charging || impact >= 0 || progress >= 1 ? 0 : Math.max(0.001, progress),
        flightSeconds: flightMs / 1000,
      }
      if (!renderer.current?.draw(frame, cast.seed)) drawFallback(ctx, frame)
      drawSparks(ctx, frame, sparks)
      animation = requestAnimationFrame(draw)
    }
    animation = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(animation)
      clear()
    }
  }, [cast, sourceArt, targetArt, sparks])

  return (
    <div aria-hidden="true" className="absolute inset-0 z-30 pointer-events-none" data-focus-blast={cast.contactAt === undefined ? 'cast' : 'impact'}>
      <canvas ref={energyLayer} className="absolute inset-0 w-full h-full" />
      <canvas ref={sparkLayer} className="absolute inset-0 w-full h-full" />
    </div>
  )
}
