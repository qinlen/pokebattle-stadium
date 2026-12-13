import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { createProjectileRenderer, projectileAnchor, type ProjectilePoint, type ProjectileRenderFrame } from './battle-projectile-renderer'
import { DRAGON_PULSE_FRAGMENT } from './dragon-pulse-shader'

const CHARGE_MS = 320
const AFTERMATH_SECONDS = 0.86
export const DRAGON_PULSE_CONTACT_MS = 690

export interface DragonPulseCast {
  startedAt: number
  contactAt?: number
  seed: number
  targetUid: string
  willHit: boolean
  missed: boolean
}

type Frame = ProjectileRenderFrame & { flightSeconds: number; distance: number }
type Props = {
  cast: DragonPulseCast
  sourceArt: RefObject<HTMLDivElement>
  targetArt: RefObject<HTMLDivElement>
}

const travelProgress = (time: number) => (time + time ** 1.55) * 0.5

function makeShards(seed: number) {
  let state = seed + 1
  const sample = () => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return (state >>> 0) / 4294967296
  }
  return Array.from({ length: 56 }, () => ({
    angle: sample() * Math.PI * 2,
    phase: sample(),
    speed: sample(),
    size: sample(),
  }))
}

function drawShards(ctx: CanvasRenderingContext2D, frame: Frame, shards: ReturnType<typeof makeShards>) {
  const { origin, target, direction, distance, time, charge, flightSeconds, impact, scale, intensity } = frame
  const [dx, dy] = direction
  const count = intensity < 1 ? 28 : shards.length
  ctx.lineCap = 'round'
  ctx.globalCompositeOperation = 'lighter'

  for (let i = 0; i < count; i++) {
    const shard = shards[i]
    let x: number, y: number, vx: number, vy: number, opacity: number

    if (charge > 0 && i < 19) {
      const age = (time * (2.5 + shard.speed) + shard.phase) % 1
      const theta = shard.angle + age * 0.52
      const radius = (8 + (1 - age) ** 1.28 * (21 + 31 * shard.speed)) * scale
      vx = Math.cos(theta)
      vy = Math.sin(theta) * 0.68
      x = origin[0] + vx * radius
      y = origin[1] + vy * radius
      opacity = Math.sin(age * Math.PI) * charge * 0.61
    } else if (impact >= 0) {
      const delay = i < 41 ? 0.085 * shard.phase : 0.2 + 0.18 * shard.phase
      const age = impact - delay
      const lifetime = 0.22 + shard.speed * 0.46
      if (age <= 0 || age >= lifetime) continue
      const along = Math.cos(shard.angle) * (0.45 + shard.speed * 0.33) + 0.33
      const across = Math.sin(shard.angle) * (0.46 + shard.speed * 0.58)
      vx = dx * along - dy * across
      vy = dy * along + dx * across
      const spread = (17 + (1 - Math.exp(-age * 6.2)) * (48 + shard.speed * 82)) * scale
      x = target[0] + vx * spread
      y = target[1] + vy * spread + age * (age * 30 - 21) * scale
      opacity = Math.min(1, age * 72) * (1 - age / lifetime) ** 1.4
    } else if (charge === 0 && i < 24) {
      const start = (i + shard.phase) / 24
      const age = time - CHARGE_MS / 1000 - start * flightSeconds
      const lifetime = 0.12 + shard.speed * 0.19
      if (age <= 0 || age >= lifetime) continue
      const path = distance * travelProgress(start) + age * 43 * scale
      const spread = scale * Math.sin(shard.angle) * (5 + age * 69)
      x = origin[0] + dx * path - dy * spread
      y = origin[1] + dy * path + dx * spread
      vx = dx - dy * Math.sin(shard.angle) * 0.44
      vy = dy + dx * Math.sin(shard.angle) * 0.44
      opacity = Math.min(1, age * 90) * (1 - age / lifetime) ** 1.6 * 0.79
    } else {
      continue
    }

    const length = (1 + shard.speed * (impact < 0 ? 8 : 14)) * scale
    ctx.globalAlpha = opacity * intensity
    ctx.strokeStyle = shard.size > 0.78 ? '#fff1ff' : shard.size > 0.29 ? '#e590ff' : '#a992ff'
    ctx.lineWidth = (0.58 + shard.size * 1.48) * scale
    ctx.beginPath()
    ctx.moveTo(x - vx * length, y - vy * length)
    ctx.lineTo(x, y)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

function drawFallback(ctx: CanvasRenderingContext2D, frame: Frame) {
  const { origin, head, target, direction, charge, flight, scale, impact, intensity, time } = frame
  if (flight > 0) {
    ctx.save()
    ctx.translate(...origin)
    ctx.rotate(Math.atan2(direction[1], direction[0]))
    const length = Math.hypot(head[0] - origin[0], head[1] - origin[1])
    const gradient = ctx.createLinearGradient(0, 0, Math.max(1, length), 0)
    gradient.addColorStop(0, '#a348f500')
    gradient.addColorStop(0.35, '#851ddb8a')
    gradient.addColorStop(0.76, '#e98cff')
    gradient.addColorStop(1, '#fff6ff')
    ctx.globalAlpha = intensity * Math.min(1, (1 - flight) * 22)
    ctx.strokeStyle = gradient
    ctx.lineCap = 'round'
    for (const side of [-1, 0, 1]) {
      ctx.lineWidth = (side === 0 ? 6 : 1.7) * scale
      ctx.beginPath()
      ctx.moveTo(0, 0)
      for (let i = 1; i <= 18; i++) {
        const t = i / 18
        ctx.lineTo(t * length, (side * 5 * Math.sin(t * 19 - time * 22) + side * 7) * scale * Math.sin(t * Math.PI))
      }
      ctx.stroke()
    }
    ctx.restore()
  }

  if (charge <= 0 && impact < 0) return
  const [x, y] = impact < 0 ? origin : target
  const radius = (impact < 0 ? 12 + 15 * charge : 28 + 65 * Math.min(0.55, impact)) * scale
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius)
  glow.addColorStop(0, '#fff6ff')
  glow.addColorStop(0.25, '#f2adff')
  glow.addColorStop(0.55, '#a63ff69f')
  glow.addColorStop(1, '#9b41eb00')
  ctx.globalAlpha = intensity * (impact < 0 ? charge : Math.exp(-impact * 6.8))
  ctx.fillStyle = glow
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  ctx.globalAlpha = 1
}

export function DragonPulse({ cast, sourceArt, targetArt }: Props) {
  const energyLayer = useRef<HTMLCanvasElement>(null)
  const shardLayer = useRef<HTMLCanvasElement>(null)
  const renderer = useRef<ReturnType<typeof createProjectileRenderer>>(null)
  const shards = useMemo(() => makeShards(cast.seed), [cast.seed])

  useLayoutEffect(() => {
    if (!energyLayer.current) return
    const energy = createProjectileRenderer(energyLayer.current, DRAGON_PULSE_FRAGMENT, 'Dragon Pulse')
    renderer.current = energy
    return () => energy?.dispose()
  }, [])

  useLayoutEffect(() => {
    const source = sourceArt.current
    if (!source || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const breath = source.animate([
      { transform: 'none' },
      { transform: 'translate(-5px, 3px) scale(0.98, 1.02)', offset: 0.43 },
      { transform: 'translate(8px, -2px) rotate(-2deg)', offset: 0.53 },
      { transform: 'none' },
    ], { duration: DRAGON_PULSE_CONTACT_MS })
    return () => breath.cancel()
  }, [cast.startedAt, sourceArt])

  useLayoutEffect(() => {
    if (cast.contactAt === undefined || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const target = targetArt.current
    const sprite = target?.querySelector('img')
    if (!target || !sprite) return
    const base = sprite.style.filter
    const reaction = target.animate([
      { transform: 'none' },
      { transform: 'translate(10px, -3px) rotate(3deg)', offset: 0.23 },
      { transform: 'translate(-3px, 1px)', offset: 0.70 },
      { transform: 'none' },
    ], { duration: 335, easing: 'ease-out' })
    const light = sprite.animate([
      { filter: `${base} brightness(1.21) drop-shadow(3px 0 9px #c27dff)` },
      { filter: `${base} drop-shadow(1px 0 4px #a66aef)`, offset: 0.42 },
      { filter: base },
    ], { duration: 250, easing: 'ease-out' })
    return () => {
      reaction.cancel()
      light.cancel()
    }
  }, [cast.contactAt, targetArt])

  useLayoutEffect(() => {
    const canvas = energyLayer.current
    const overlay = shardLayer.current
    const ctx = overlay?.getContext('2d')
    const source = sourceArt.current
    const defender = targetArt.current
    if (!canvas || !overlay || !ctx || !source || !defender) return

    const intensity = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.65 : 1
    const ratio = Math.min(devicePixelRatio || 1, 1.5)
    const flightMs = DRAGON_PULSE_CONTACT_MS - CHARGE_MS + (cast.willHit ? 0 : 93)
    const clear = () => {
      renderer.current?.clear()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, overlay.width, overlay.height)
    }

    let frameId = 0
    const draw = (now: number) => {
      const elapsed = Math.max(0, now - cast.startedAt)
      const impact = cast.contactAt === undefined ? -1 : Math.max(0, (now - cast.contactAt) / 1000)
      if (impact >= AFTERMATH_SECONDS || (impact < 0 && elapsed > CHARGE_MS + flightMs + 245)) {
        clear()
        return
      }

      const bounds = overlay.getBoundingClientRect()
      const size: ProjectilePoint = [overlay.clientWidth, overlay.clientHeight]
      if (!size[0] || !size[1]) return
      const width = Math.round(size[0] * ratio)
      const height = Math.round(size[1] * ratio)
      for (const layer of [canvas, overlay]) {
        if (layer.width !== width || layer.height !== height) {
          layer.width = width
          layer.height = height
        }
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      ctx.clearRect(0, 0, ...size)

      const scale = Math.max(0.55, Math.min(size[0] / 620, 1.13))
      const origin = projectileAnchor(source, bounds, size, 0.69, 0.37)
      const target = projectileAnchor(defender, bounds, size, 0.45, 0.49)
      const x = target[0] - origin[0] + (cast.willHit ? 0 : 58 * scale)
      const y = target[1] - origin[1] - (cast.missed ? 68 * scale : 0)
      const distance = Math.hypot(x, y) || 1
      const progress = Math.min(1, Math.max(0, (elapsed - CHARGE_MS) / flightMs))
      const t = travelProgress(progress)
      const charging = elapsed < CHARGE_MS && impact < 0
      const frame: Frame = {
        size, origin, target, distance, scale, impact, intensity,
        head: [origin[0] + x * t, origin[1] + y * t],
        direction: [x / distance, y / distance],
        time: elapsed / 1000,
        charge: charging ? Math.max(0.001, (elapsed / CHARGE_MS) ** 0.85) : 0,
        flight: charging || impact >= 0 || progress >= 1 ? 0 : Math.max(0.001, progress),
        flightSeconds: flightMs / 1000,
      }
      if (!renderer.current?.draw(frame, cast.seed)) drawFallback(ctx, frame)
      drawShards(ctx, frame, shards)
      frameId = requestAnimationFrame(draw)
    }

    frameId = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frameId)
      clear()
    }
  }, [cast, sourceArt, targetArt, shards])

  return (
    <div aria-hidden="true" className="absolute inset-0 z-30 pointer-events-none" data-dragon-pulse={cast.contactAt === undefined ? 'cast' : 'impact'}>
      <canvas ref={energyLayer} className="absolute inset-0 w-full h-full" />
      <canvas ref={shardLayer} className="absolute inset-0 w-full h-full" />
    </div>
  )
}
