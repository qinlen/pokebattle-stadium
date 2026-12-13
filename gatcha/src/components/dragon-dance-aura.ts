export interface DanceAuraFrame {
  x: number
  baseY: number
  radius: number
  height: number
  time: number
  charge: number
  boost: number
  seed: number
  intensity: number
}

interface RibbonPoint {
  x: number
  y: number
  depth: number
  top: number
  bottom: number
}

const RIBBONS = [
  { angle: 0.14, length: 3.96, radius: 1.0, level: 0.19, thickness: 0.147, tilt: 0.17,
    palette: ['#ff84d6', '#e924a5', '#6f25c2'], edge: '#ffbbef', alpha: 0.84 },
  { angle: 2.21, length: 3.72, radius: 0.96, level: 0.52, thickness: 0.129, tilt: -0.26,
    palette: ['#ffe4fd', '#f03ab4', '#7221ad'], edge: '#ffd9fc', alpha: 0.83 },
  { angle: 4.32, length: 3.34, radius: 1.06, level: 0.36, thickness: 0.076, tilt: 0.15,
    palette: ['#aabfff', '#8157ee', '#4925a2'], edge: '#b9aeff', alpha: 0.63 },
]

function ease(value: number) {
  const t = Math.min(1, Math.max(0, value))
  return t * t * (3 - 2 * t)
}

function trace(points: RibbonPoint[], center: number, width: number) {
  const path = new Path2D()
  const upper = center - width
  const lower = center + width
  points.forEach((point, index) => {
    const y = point.y + upper * (upper < 0 ? point.top : point.bottom)
    if (index === 0) path.moveTo(point.x, y)
    else path.lineTo(point.x, y)
  })
  for (let i = points.length - 1; i >= 0; i--) {
    const point = points[i]
    path.lineTo(point.x, point.y + lower * (lower < 0 ? point.top : point.bottom))
  }
  path.closePath()
  return path
}

function drawRun(ctx: CanvasRenderingContext2D, points: RibbonPoint[], frame: DanceAuraFrame,
  ribbon: typeof RIBBONS[number], flare: number, alpha: number) {
  if (points.length < 2) return
  const midY = frame.baseY - frame.height * (ribbon.level + flare * 0.22)
  const ramp = ctx.createLinearGradient(frame.x - frame.radius * 0.13, midY - frame.radius * 0.52,
    frame.x + frame.radius * 0.18, midY + frame.radius * 0.46)
  ramp.addColorStop(0, ribbon.palette[0])
  ramp.addColorStop(0.56, ribbon.palette[1])
  ramp.addColorStop(1, ribbon.palette[2])

  // The two paint passes soften the edge without a blur over the caster.
  ctx.fillStyle = ribbon.palette[1]
  ctx.globalAlpha = alpha * 0.10
  ctx.fill(trace(points, 0, 1.92))
  ctx.globalAlpha = alpha * 0.18
  ctx.fill(trace(points, 0, 1.39))
  ctx.fillStyle = ramp
  ctx.globalAlpha = alpha * 0.73
  ctx.fill(trace(points, 0, 1))

  ctx.fillStyle = ribbon.edge
  ctx.globalAlpha = alpha * 0.56
  ctx.fill(trace(points, -0.42, 0.24))
  ctx.globalAlpha = alpha * 0.24
  ctx.fill(trace(points, 0.64, 0.10))
}

function groundLight(ctx: CanvasRenderingContext2D, frame: DanceAuraFrame, alpha: number, flare: number) {
  ctx.save()
  ctx.translate(frame.x, frame.baseY - frame.height * 0.015)
  ctx.scale(1, 0.23 + flare * 0.10)
  const reach = frame.radius * (0.95 + flare * 0.38)
  const light = ctx.createRadialGradient(0, 0, 0, 0, 0, reach)
  light.addColorStop(0, 'rgba(242, 49, 180, 0.57)')
  light.addColorStop(0.48, 'rgba(140, 37, 212, 0.29)')
  light.addColorStop(1, 'rgba(103, 34, 194, 0)')
  ctx.fillStyle = light
  ctx.globalAlpha = alpha
  ctx.fillRect(-reach, -reach, reach * 2, reach * 2)
  ctx.restore()
}

function bodyFlare(ctx: CanvasRenderingContext2D, frame: DanceAuraFrame, alpha: number, near: boolean) {
  ctx.save()
  ctx.translate(frame.x, frame.baseY - frame.height * 0.5)
  ctx.scale(1, near ? 1.23 : 1.44)
  const reach = frame.radius * (near ? 0.55 : 1.03)
  const light = ctx.createRadialGradient(0, 0, 0, 0, 0, reach)
  light.addColorStop(0, near ? 'rgba(255, 211, 249, 0.42)' : 'rgba(239, 82, 228, 0.74)')
  light.addColorStop(0.48, near ? 'rgba(242, 96, 226, 0.20)' : 'rgba(195, 46, 245, 0.37)')
  light.addColorStop(1, 'rgba(140, 60, 230, 0)')
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = alpha
  ctx.fillStyle = light
  ctx.fillRect(-reach, -reach, reach * 2, reach * 2)
  ctx.restore()
}

export function drawDanceAura(rear: CanvasRenderingContext2D, front: CanvasRenderingContext2D, frame: DanceAuraFrame) {
  const { x, baseY, radius, height, time, charge, boost, seed, intensity } = frame
  if (radius <= 0 || height <= 0) return
  const alpha = (boost < 0 ? ease(charge / 0.78) : 1 - ease(boost / 0.70)) * intensity
  if (alpha <= 0) return
  const flare = boost < 0 ? 0 : 1 - Math.exp(-boost * 11)
  const radiusScale = boost < 0 ? 0.78 + 0.22 * ease(charge) : 1 + 0.20 * flare
  const phase = (seed % 113) * 0.055
  rear.save()
  front.save()
  rear.globalCompositeOperation = 'source-over'
  front.globalCompositeOperation = 'source-over'
  groundLight(rear, frame, alpha * 0.91, flare)
  if (boost >= 0) {
    const snap = Math.exp(-boost * 7.1) * intensity
    bodyFlare(rear, frame, snap * 0.79, false)
    bodyFlare(front, frame, snap * 0.54, true)
  }

  RIBBONS.forEach((ribbon, index) => {
    const spin = time * (6.65 - index * 0.75) + phase + ribbon.angle
    const reach = radius * ribbon.radius * radiusScale
    const points: RibbonPoint[] = []
    for (let i = 0; i <= 42; i++) {
      const t = i / 42
      const angle = spin + ribbon.length * t
      const depth = Math.sin(angle)
      const wave = 0.91 + 0.09 * Math.cos(angle * 2.1 + time * 5.6) + 0.043 * Math.sin(t * 19 + phase)
      const offset = Math.cos(angle) * reach * wave
      const climbed = (t - 0.46) * 0.23 + flare * 0.22
      const y = baseY - height * (ribbon.level + climbed) + reach * depth * 0.24 + offset * ribbon.tilt
      const taper = ease(t / 0.28) * ease((1 - t) / 0.14)
      const broad = reach * ribbon.thickness * taper * (0.86 + 0.14 * depth)
      const fray = Math.sin(t * 84 + phase * 4.9 - time * 15) * Math.sin(t * 23 + time * 19)
      points.push({ x: x + offset, y, depth,
        top: broad * (0.78 + 0.22 * fray), bottom: broad * (1.0 - 0.32 * fray) })
    }

    let section = [points[0]]
    let facing = points[0].depth >= 0
    for (let i = 1; i < points.length; i++) {
      const next = points[i]
      if ((next.depth >= 0) !== facing) {
        const last = points[i - 1]
        const fraction = -last.depth / (next.depth - last.depth)
        const joint = { x: last.x + (next.x - last.x) * fraction, y: last.y + (next.y - last.y) * fraction,
          top: last.top + (next.top - last.top) * fraction, bottom: last.bottom + (next.bottom - last.bottom) * fraction,
          depth: 0 }
        section.push(joint)
        drawRun(facing ? front : rear, section, frame, ribbon, flare, alpha * ribbon.alpha)
        section = [joint]
        facing = !facing
      }
      section.push(next)
    }
    drawRun(facing ? front : rear, section, frame, ribbon, flare, alpha * ribbon.alpha)
  })

  front.restore()
  rear.restore()
}
