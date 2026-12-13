import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { drawDanceAura, type DanceAuraFrame } from './dragon-dance-aura'

export const DRAGON_DANCE_BOOST_MS = 650
const AFTERGLOW_MS = 690

export interface DragonDanceCast {
  startedAt: number
  boostAt?: number
  casterUid: string
  seed: number
}

function seedMotes(seed: number) {
  let state = seed + 1
  const next = () => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return (state >>> 0) / 4294967296
  }
  return Array.from({ length: 48 }, () => ({ angle: next() * Math.PI * 2, phase: next(), speed: next(), size: next() }))
}

function drawMotes(
  rear: CanvasRenderingContext2D,
  front: CanvasRenderingContext2D,
  frame: DanceAuraFrame,
  motes: ReturnType<typeof seedMotes>,
) {
  const { x, baseY, radius, height, time, charge, boost, intensity } = frame
  rear.save()
  front.save()
  for (const layer of [rear, front]) {
    layer.globalCompositeOperation = 'lighter'
    layer.lineCap = 'round'
  }

  const count = intensity < 1 ? 28 : motes.length
  for (let index = 0; index < count; index++) {
    const mote = motes[index]
    let theta: number, progress: number, orbit: number, opacity: number
    if (boost < 0) {
      progress = (mote.phase + time * (0.7 + mote.speed * 1.25)) % 1
      theta = mote.angle + time * (4.9 + mote.speed * 2.9)
      orbit = radius * (0.64 + mote.speed * 0.58) * (0.68 + charge * 0.32)
      opacity = Math.sin(progress * Math.PI) * charge * 0.73
    } else {
      const age = boost - mote.phase * (index < 28 ? 0.09 : 0.26)
      const lifetime = 0.23 + mote.speed * 0.39
      if (age <= 0 || age >= lifetime) continue
      progress = age / lifetime
      theta = mote.angle + progress * 0.87
      orbit = radius * (0.58 + mote.speed * 0.44 + (1 - Math.exp(-age * 7)) * 0.56)
      opacity = Math.min(1, age * 50) * (1 - progress) ** 1.2
    }

    const depth = Math.sin(theta)
    const layer = depth >= 0 ? front : rear
    const px = x + Math.cos(theta) * orbit
    const rise = boost < 0 ? progress * 0.71 : 0.26 + progress * (0.41 + 0.24 * mote.speed)
    const py = baseY - height * rise + depth * radius * 0.20
    const length = (2 + mote.size * 8) * intensity
    layer.strokeStyle = mote.size > 0.84 ? '#ffe8ff' : mote.size > 0.41 ? '#f485f8' : '#b88bff'
    layer.lineWidth = 0.65 + mote.speed * 1.46
    layer.globalAlpha = opacity * (depth >= 0 ? 1 : 0.58) * intensity
    layer.beginPath()
    layer.moveTo(px + depth * length * 0.71, py + length)
    layer.lineTo(px, py)
    layer.stroke()
  }
  front.restore()
  rear.restore()
}

function drawCrackle(ctx: CanvasRenderingContext2D, frame: DanceAuraFrame) {
  const { x, baseY, radius, height, time, charge, boost, seed, intensity } = frame
  const power = boost < 0 ? charge ** 2.2 * 0.58 : Math.exp(-boost * 5.7)
  if (power < 0.05) return
  const tick = Math.floor(time * 19)
  const flicker = (step: number, branch: number) => Math.sin((step + 3) * 4.72 + branch * 8.71 + tick * 2.06 + seed)
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3 + time * 1.65 + flicker(0, i) * 0.36
    const sx = Math.cos(angle)
    const sy = Math.sin(angle)
    if (sx + sy * 0.33 < -0.2 && boost < 0) continue
    const ox = x + sx * radius * 0.56
    const oy = baseY - (0.40 + 0.19 * sy) * height
    const stretch = (0.32 + 0.22 * (flicker(1, i) + 1)) * radius
    ctx.beginPath()
    ctx.moveTo(ox, oy)
    for (let step = 1; step < 6; step++) {
      const u = step / 5
      const bend = flicker(step, i) * radius * 0.115 * Math.sin(u * Math.PI)
      ctx.lineTo(ox + sx * stretch * u - sy * bend, oy + sy * stretch * u * 0.88 + sx * bend - u * height * 0.11)
    }
    ctx.strokeStyle = i % 3 === 0 ? '#9473ff' : '#f45ef1'
    ctx.lineWidth = 3.2
    ctx.globalAlpha = power * 0.23 * intensity
    ctx.stroke()
    ctx.strokeStyle = '#fae7ff'
    ctx.lineWidth = 0.86
    ctx.globalAlpha = power * (0.43 + Math.abs(flicker(0, i)) * 0.48) * intensity
    ctx.stroke()
  }
  ctx.restore()
}

export function DragonDance({ cast, playerArt }: { cast: DragonDanceCast; playerArt: RefObject<HTMLDivElement> }) {
  const rearLayer = useRef<HTMLCanvasElement>(null)
  const frontLayer = useRef<HTMLCanvasElement>(null)
  const motes = useMemo(() => seedMotes(cast.seed), [cast.seed])

  useLayoutEffect(() => {
    const art = playerArt.current
    if (!art || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const dance = art.animate([
      { transform: 'none' },
      { transform: 'translate(-5px, 3px) rotate(-7deg) scale(0.99, 0.96)', offset: 0.19 },
      { transform: 'translate(7px, -8px) rotate(7deg) scale(0.96, 1.025)', offset: 0.39 },
      { transform: 'translate(-4px, 2px) rotate(-4deg)', offset: 0.59 },
      { transform: 'translate(1px, -8px) scale(1.04, 1.015)', offset: 0.78 },
      { transform: 'none' },
    ], { duration: DRAGON_DANCE_BOOST_MS + 180, easing: 'ease-in-out' })
    return () => dance.cancel()
  }, [cast.startedAt, playerArt])

  useLayoutEffect(() => {
    if (cast.boostAt === undefined || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const sprite = playerArt.current?.querySelector('img')
    if (!sprite) return
    const base = sprite.style.filter
    const glow = sprite.animate([
      { filter: `${base} saturate(1.20) brightness(1.17) drop-shadow(0 0 11px #df7aff)` },
      { filter: `${base} drop-shadow(0 0 5px #c259ee)`, offset: 0.43 },
      { filter: base },
    ], { duration: 405, easing: 'ease-out' })
    return () => glow.cancel()
  }, [cast.boostAt, playerArt])

  useLayoutEffect(() => {
    const rear = rearLayer.current
    const front = frontLayer.current
    const backCtx = rear?.getContext('2d')
    const frontCtx = front?.getContext('2d')
    const art = playerArt.current
    if (!rear || !front || !backCtx || !frontCtx || !art) return

    const intensity = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.65 : 1
    const ratio = Math.min(devicePixelRatio || 1, 1.5)
    const contexts = [backCtx, frontCtx]
    let frameId = 0
    const clear = () => {
      for (const ctx of contexts) {
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
      }
    }
    const draw = (now: number) => {
      const elapsed = Math.max(0, now - cast.startedAt)
      const boost = cast.boostAt === undefined ? -1 : Math.max(0, now - cast.boostAt)
      if (boost >= AFTERGLOW_MS || (boost < 0 && elapsed > DRAGON_DANCE_BOOST_MS + 190)) {
        clear()
        return
      }
      const bounds = front.getBoundingClientRect()
      const width = front.clientWidth
      const height = front.clientHeight
      if (!width || !height) return
      const pixelsWide = Math.round(width * ratio)
      const pixelsHigh = Math.round(height * ratio)
      for (const ctx of contexts) {
        if (ctx.canvas.width !== pixelsWide || ctx.canvas.height !== pixelsHigh) {
          ctx.canvas.width = pixelsWide
          ctx.canvas.height = pixelsHigh
        }
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
        ctx.clearRect(0, 0, width, height)
      }

      const body = art.getBoundingClientRect()
      const scale = Math.min(1, Math.max(0.66, width / 495))
      const frame: DanceAuraFrame = {
        x: (body.left + body.width * 0.52 - bounds.left) * width / bounds.width,
        baseY: (body.top + body.height * 0.94 - bounds.top) * height / bounds.height,
        radius: 62 * scale,
        height: body.height * 0.79 * height / bounds.height,
        time: elapsed / 1000,
        charge: boost < 0 ? Math.min(1, elapsed / DRAGON_DANCE_BOOST_MS) ** 0.73
          * (1 - Math.min(1, Math.max(0, elapsed - DRAGON_DANCE_BOOST_MS) / 190)) : 0,
        boost: boost < 0 ? -1 : boost / 1000,
        seed: cast.seed,
        intensity,
      }
      drawDanceAura(backCtx, frontCtx, frame)
      drawMotes(backCtx, frontCtx, frame, motes)
      drawCrackle(frontCtx, frame)
      frameId = requestAnimationFrame(draw)
    }
    frameId = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frameId)
      clear()
    }
  }, [cast, playerArt, motes])

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0" data-dragon-dance={cast.boostAt === undefined ? 'cast' : 'boost'}>
      <canvas ref={rearLayer} className="absolute inset-0 z-[19] h-full w-full" />
      <canvas ref={frontLayer} className="absolute inset-0 z-[29] h-full w-full" />
    </div>
  )
}
