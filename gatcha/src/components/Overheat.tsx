import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import { OVERHEAT_FRAGMENT, OVERHEAT_VERTEX } from './overheat-flame'

const CHARGE_MS = 295
const PUFF_STRIDE = 9
const PUFF_CAPACITY = 96
export const OVERHEAT_CONTACT_MS = 575
export const OVERHEAT_AFTERGLOW_MS = 1500
const AFTERGLOW_SECONDS = OVERHEAT_AFTERGLOW_MS / 1000

export interface OverheatCast {
  startedAt: number
  seed: number
  willHit: boolean
  targetUid: string
  contactAt?: number
}

type Point = [number, number]
type FlameFrame = {
  width: number
  height: number
  origin: Point
  head: Point
  direction: Point
  target: Point
  scale: number
  time: number
  charge: number
  flight: number
  impact: number
  pathEnd: Point
  arc: number
  flightSeconds: number
  intensity: number
}

type Props = {
  cast: OverheatCast
  sourceArt: RefObject<HTMLDivElement>
  targetArt: RefObject<HTMLDivElement>
}

function createFlame(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    depth: false,
    premultipliedAlpha: true,
  })
  if (!gl) return null

  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader
    console.warn('Overheat shader:', gl.getShaderInfoLog(shader))
    gl.deleteShader(shader)
    return null
  }

  const vertex = compile(gl.VERTEX_SHADER, OVERHEAT_VERTEX)
  const fragment = compile(gl.FRAGMENT_SHADER, OVERHEAT_FRAGMENT)
  const program = gl.createProgram()
  if (vertex && fragment && program) {
    gl.attachShader(program, vertex)
    gl.attachShader(program, fragment)
    gl.linkProgram(program)
  }
  gl.deleteShader(vertex)
  gl.deleteShader(fragment)
  if (!program || !gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    return null
  }

  const vertexArray = gl.createVertexArray()
  const instances = gl.createBuffer()
  if (!vertexArray || !instances) {
    gl.deleteVertexArray(vertexArray)
    gl.deleteBuffer(instances)
    gl.deleteProgram(program)
    return null
  }

  gl.bindVertexArray(vertexArray)
  gl.bindBuffer(gl.ARRAY_BUFFER, instances)
  gl.bufferData(gl.ARRAY_BUFFER, PUFF_CAPACITY * PUFF_STRIDE * Float32Array.BYTES_PER_ELEMENT, gl.DYNAMIC_DRAW)
  const stride = PUFF_STRIDE * Float32Array.BYTES_PER_ELEMENT
  for (const [location, size, offset] of [[0, 4, 0], [1, 4, 16], [2, 1, 32]]) {
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride, offset)
    gl.vertexAttribDivisor(location, 1)
  }
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  gl.useProgram(program)
  const size = gl.getUniformLocation(program, 'uSize')

  return {
    draw(frame: FlameFrame, puffs: Float32Array, count: number) {
      if (gl.isContextLost()) return false
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform2f(size, frame.width, frame.height)
      if (count > 0) {
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, puffs, 0, count * PUFF_STRIDE)
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, count)
      }
      return true
    },
    clear() { gl.clear(gl.COLOR_BUFFER_BIT) },
    dispose() {
      gl.deleteBuffer(instances)
      gl.deleteVertexArray(vertexArray)
      gl.deleteProgram(program)
    },
  }
}

function resizeCanvas(canvas: HTMLCanvasElement, width: number, height: number, pixelRatio: number) {
  const pixelWidth = Math.round(width * pixelRatio)
  const pixelHeight = Math.round(height * pixelRatio)
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth
    canvas.height = pixelHeight
  }
}

function anchor(art: HTMLElement, frame: DOMRect, width: number, height: number, x: number, y: number): Point {
  const box = art.getBoundingClientRect()
  return [
    (box.left - frame.left + box.width * x) * width / frame.width,
    (box.top - frame.top + box.height * y) * height / frame.height,
  ]
}

function sparkSeeds(seed: number) {
  let state = (seed + 1) | 0
  const next = () => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return (state >>> 0) / 4294967296
  }
  return Array.from({ length: 74 }, () => ({
    angle: next() * 2 * Math.PI,
    speed: next(),
    delay: next(),
    size: next(),
    color: next(),
  }))
}

function fillPuffs(frame: FlameFrame, seeds: ReturnType<typeof sparkSeeds>, puffs: Float32Array) {
  const { origin, head, target, direction, pathEnd, scale, time, charge, flight, impact, arc, flightSeconds } = frame
  let count = 0
  const emit = (x: number, y: number, w: number, h: number, rotation: number,
    opacity: number, life: number, seed: number, kind = 0) => {
    const offset = count++ * PUFF_STRIDE
    puffs[offset] = x
    puffs[offset + 1] = y
    puffs[offset + 2] = w * scale
    puffs[offset + 3] = h * scale
    puffs[offset + 4] = rotation
    puffs[offset + 5] = opacity * frame.intensity
    puffs[offset + 6] = life
    puffs[offset + 7] = seed
    puffs[offset + 8] = kind
  }

  if (charge > 0) {
    emit(origin[0], origin[1] + 2, 34, 27, 0, charge * 0.23, charge, 0, 2)
    for (let i = 0; i < 8; i++) {
      const puff = seeds[i]
      const age = (time * (2.7 + puff.speed) + puff.delay) % 1
      const width = (10 + puff.size * 7) * (0.55 + 0.45 * charge)
      const distance = scale * (12 + 9 * puff.speed) * (1 - age)
      const x = origin[0] + Math.cos(puff.angle + age) * distance
      const y = origin[1] + Math.sin(puff.angle + age) * distance - age * 6 * scale
      emit(x, y, width, width * (1.05 + puff.speed * 0.35), (puff.size - 0.5) * 0.73,
        Math.sin(age * Math.PI) * charge * 0.86, age * 0.62, puff.color)
    }
    return count
  }

  const sinceRelease = time - CHARGE_MS / 1000
  for (let i = 0; i < 30; i++) {
    const puff = seeds[i]
    const launched = (i + 0.12 + puff.delay * 0.76) / 30 * flightSeconds
    const seconds = sinceRelease - launched
    const lifetime = 0.10 + puff.speed * 0.16
    const smokeLifetime = lifetime + 0.16
    if (seconds < 0 || seconds >= smokeLifetime) continue
    const age = Math.min(seconds / lifetime, 1)
    const path = (launched / flightSeconds) ** 1.15
    const spread = (puff.size - 0.5) * (10 + age * 29)
    const x = origin[0] + (pathEnd[0] - origin[0]) * path + scale * (spread - seconds * 9)
    const y = origin[1] + (pathEnd[1] - origin[1]) * path - Math.sin(path * Math.PI) * arc
      + scale * (Math.sin(puff.angle) * 6 - seconds * (38 + puff.speed * 58))
    const width = 9 + puff.speed * 8 + age * 7
    if (i % 4 === 0 && seconds > 0.045) {
      const smokeAge = seconds / smokeLifetime
      emit(x, y - smokeAge * 8, width * 1.45, width * 1.22, puff.angle,
        Math.sin(smokeAge * Math.PI) * 0.28, smokeAge, puff.color, 1)
    }
    if (age < 1) {
      const opacity = Math.min(1, seconds * 85) * (1 - age) ** 1.5
      emit(x, y, width, width * (0.85 + puff.size * 0.45), -0.54 + puff.size * 0.7, opacity * 0.78, age, puff.color)
    }
  }

  if (flight > 0) {
    const fade = Math.min(1, (1 - flight) * 22)
    const swell = Math.min(1, 0.73 + flight * 5) * (1 - flight * 0.15)
    const tilt = Math.atan2(direction[1], direction[0]) * 0.6 - 0.67
    emit(head[0], head[1], 44 * swell, 33 * swell, tilt, fade * 0.23, flight, 0, 2)
    for (let i = 0; i < 6; i++) {
      const puff = seeds[i + 30]
      const age = (time * (2.2 + puff.speed * 1.8) + puff.delay) % 1
      const back = (i * 1.6 + age * 8) * scale * swell
      const x = head[0] - direction[0] * back
      const y = head[1] - direction[1] * back + scale * Math.sin(puff.angle) * (4 + 12 * age)
      const size = (15 + puff.size * 11) * swell
      emit(x, y, size, size * 1.18, tilt + Math.sin(puff.angle) * 0.42,
        fade * Math.sin(age * Math.PI) ** 0.6 * 0.98, age * 0.58, puff.color)
    }
  }

  if (impact >= 0) {
    const flash = Math.exp(-impact * 17)
    emit(target[0], target[1], 48 + impact * 25, 39, 0, flash * 0.66, impact, 0, 2)
    emit(target[0], target[1] + 21 * scale, 43, 14, 0, (1 - impact / AFTERGLOW_SECONDS) * 0.27, impact, 0, 2)

    for (let i = 0; i < 10; i++) {
      const puff = seeds[i + 55]
      const seconds = impact - 0.10 - puff.delay * 0.25
      const lifetime = 0.58 + puff.speed * 0.54
      if (seconds <= 0 || seconds >= lifetime) continue
      const age = seconds / lifetime
      const x = target[0] + scale * (Math.cos(puff.angle) * (12 + age * 42) + 9 * age)
      const y = target[1] + scale * (18 - 73 * age + Math.sin(puff.angle) * 17)
      const size = 16 + 18 * age + puff.size * 9
      emit(x, y, size * 1.13, size, puff.angle + age, Math.sin(age * Math.PI) * 0.54, age, puff.color, 1)
    }

    for (let i = 0; i < 23; i++) {
      const puff = seeds[i + 32]
      const baseFlame = i >= 14
      const delay = baseFlame ? 0.045 + puff.delay * 0.32 : puff.delay * 0.085
      const seconds = impact - delay
      const lifetime = baseFlame
        ? AFTERGLOW_SECONDS - delay - puff.speed * 0.13
        : 0.24 + puff.speed * 0.28
      if (seconds < 0 || seconds >= lifetime) continue
      const age = seconds / lifetime
      const spread = Math.cos(puff.angle) * (8 + 23 * (1 - Math.exp(-seconds * 9)))
      const rise = baseFlame
        ? (18 + puff.speed * 25) * (1 - Math.exp(-seconds * 3.6))
        : (59 + 76 * puff.speed) * seconds
      const x = target[0] + scale * (spread + Math.sin(puff.angle) * 5 + seconds * 14)
      const y = target[1] + scale * (12 + puff.size * 12 - rise)
      const size = baseFlame ? (17 + puff.size * 12) * (1 - 0.54 * age) : 13 + puff.size * 12 + age * 9
      const opacity = Math.min(1, 0.25 + seconds * 32) * (1 - age) ** (baseFlame ? 0.76 : 0.9)
      emit(x, y, size, size * (1.11 + age * 0.23), Math.cos(puff.angle) * 0.46,
        opacity * 0.98, age, puff.color)
    }
  }
  return count
}

function drawFallback(ctx: CanvasRenderingContext2D, puffs: Float32Array, count: number) {
  for (let i = 0; i < count; i++) {
    const j = i * PUFF_STRIDE
    const kind = puffs[j + 8]
    ctx.save()
    ctx.translate(puffs[j], puffs[j + 1])
    ctx.rotate(puffs[j + 4])
    ctx.scale(puffs[j + 2], puffs[j + 3])
    const grd = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    grd.addColorStop(0, kind === 1 ? '#58423c' : '#ffd884')
    grd.addColorStop(0.48, kind === 1 ? '#4a383577' : '#ff6617b3')
    grd.addColorStop(1, kind === 1 ? '#4a383500' : '#ef430a00')
    ctx.globalAlpha = puffs[j + 5]
    ctx.fillStyle = grd
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
}

function drawSparks(ctx: CanvasRenderingContext2D, frame: FlameFrame, sparks: ReturnType<typeof sparkSeeds>) {
  const { origin, head, direction, target, time, scale, charge, flight, impact } = frame

  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  for (let index = 0; index < sparks.length; index++) {
    const spark = sparks[index]
    let x: number, y: number, vx: number, vy: number, opacity: number

    if (charge > 0 && index < 16) {
      const age = (time * (2.1 + spark.speed) + spark.delay) % 1
      const theta = spark.angle + age * 3.6
      const radius = (12 + 58 * (1 - age) * (0.4 + spark.speed)) * scale
      vx = Math.cos(theta)
      vy = Math.sin(theta) * 0.72
      x = origin[0] + vx * radius
      y = origin[1] + vy * radius
      opacity = Math.sin(age * Math.PI) * charge * 0.53
    } else if (flight > 0 && index < 18) {
      const age = (flight * (1.6 + spark.speed * 0.8) + spark.delay) % 1
      const distance = age * (32 + 106 * spark.speed) * scale * Math.min(1, 4 * flight)
      const spread = Math.sin(spark.angle) * (5 + 24 * age) * scale
      vx = direction[0]
      vy = direction[1]
      x = head[0] - vx * distance - vy * spread
      y = head[1] - vy * distance + vx * spread + Math.sin(age * 7 + spark.angle) * 5 * scale
      opacity = Math.sin(age * Math.PI) * Math.min(1, (1 - flight) * 15) * 0.85
    } else if (impact >= 0 && index < 60) {
      const age = impact - spark.delay * (index < 52 ? 0.075 : 0.31)
      const lifetime = 0.24 + spark.speed * 0.52
      if (age < 0 || age >= lifetime) continue
      const drift = index < 52 ? 1 : 0.45
      const speed = (75 + 202 * spark.speed) * drift
      const pushX = Math.cos(spark.angle) * speed + direction[0] * 48
      const pushY = Math.sin(spark.angle) * speed * 0.58 - 94
      x = target[0] + scale * (pushX * age + 12 * Math.cos(spark.angle))
      y = target[1] + scale * (pushY * age + 125 * age * age + 13 * Math.sin(spark.angle))
      vx = pushX / 225
      vy = (pushY + 250 * age) / 225
      opacity = (1 - age / lifetime) ** 1.25 * Math.min(1, age * 90)
    } else {
      continue
    }

    const length = (1 + spark.speed * 5) * scale
    ctx.globalAlpha = opacity * frame.intensity
    ctx.strokeStyle = spark.color > 0.76 ? '#fff1b6' : spark.color > 0.3 ? '#ffae43' : '#ff6825'
    ctx.lineWidth = (0.6 + spark.size * 1.25) * scale
    ctx.beginPath()
    ctx.moveTo(x - vx * length, y - vy * length)
    ctx.lineTo(x, y)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

export function Overheat({ cast, sourceArt, targetArt }: Props) {
  const flameLayer = useRef<HTMLCanvasElement>(null)
  const sparkLayer = useRef<HTMLCanvasElement>(null)
  const renderer = useRef<ReturnType<typeof createFlame>>(null)
  const puffs = useMemo(() => new Float32Array(PUFF_CAPACITY * PUFF_STRIDE), [])
  const seeds = useMemo(() => sparkSeeds(cast.seed), [cast.seed])

  useLayoutEffect(() => {
    const canvas = flameLayer.current
    if (!canvas) return
    const flame = createFlame(canvas)
    renderer.current = flame
    return () => { flame?.dispose() }
  }, [])

  useLayoutEffect(() => {
    const art = sourceArt.current
    if (!art || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const recoil = art.animate([
      { transform: 'none' },
      { transform: 'translate(-6px, 3px) scale(0.97)', offset: 0.48 },
      { transform: 'translate(11px, -3px) scale(1.04)', offset: 0.58 },
      { transform: 'none' },
    ], { duration: OVERHEAT_CONTACT_MS, easing: 'linear' })
    return () => recoil.cancel()
  }, [cast.startedAt, sourceArt])

  useLayoutEffect(() => {
    if (cast.contactAt === undefined) return
    const sprite = targetArt.current?.querySelector('img')
    if (!sprite || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const base = sprite.style.filter
    const light = sprite.animate([
      { filter: base },
      { filter: `${base} brightness(1.48) saturate(1.24) drop-shadow(0 0 10px #ff8a2f)`, offset: 0.15 },
      { filter: `${base} brightness(1.11) drop-shadow(0 0 5px #ef511b)`, offset: 0.48 },
      { filter: base },
    ], { duration: 335, easing: 'ease-out' })
    return () => light.cancel()
  }, [cast.contactAt, targetArt])

  useLayoutEffect(() => {
    const canvas = flameLayer.current
    const overlay = sparkLayer.current
    const ctx = overlay?.getContext('2d')
    const source = sourceArt.current
    const target = targetArt.current
    if (!canvas || !overlay || !ctx || !source || !target) return

    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5)
    const clear = () => {
      renderer.current?.clear()
      ctx.clearRect(0, 0, overlay.width, overlay.height)
    }
    let animation = 0
    const draw = (now: number) => {
      const elapsed = now - cast.startedAt
      const contact = cast.contactAt
      const impact = contact === undefined ? -1 : Math.max(0, (now - contact) / 1000)
      if (impact > AFTERGLOW_SECONDS || (impact < 0 && elapsed > OVERHEAT_CONTACT_MS + 130)) {
        clear()
        return
      }

      const bounds = overlay.getBoundingClientRect()
      const width = overlay.clientWidth
      const height = overlay.clientHeight
      if (width === 0 || height === 0) return
      resizeCanvas(canvas, width, height, pixelRatio)
      resizeCanvas(overlay, width, height, pixelRatio)
      ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
      ctx.clearRect(0, 0, width, height)

      const scale = Math.max(0.55, Math.min(width / 620, 1.15))
      const origin = anchor(source, bounds, width, height, 0.71, 0.36)
      const center = anchor(target, bounds, width, height, 0.45, 0.49)
      const endX = center[0] + (cast.willHit ? 0 : 100 * scale)
      const endY = center[1] - (cast.willHit ? 0 : 56 * scale)
      const charging = elapsed < CHARGE_MS && impact < 0
      const flightTime = OVERHEAT_CONTACT_MS - CHARGE_MS + (cast.willHit ? 0 : 90)
      const progress = Math.min(1, Math.max(0, (elapsed - CHARGE_MS) / flightTime))
      const path = progress ** 1.15
      const arc = (reducedMotion ? 20 : 38) * scale
      const dx = endX - origin[0]
      const dy = endY - origin[1]
      const headingY = dy - Math.cos(path * Math.PI) * arc * Math.PI
      const distance = Math.hypot(dx, headingY) || 1

      const frame: FlameFrame = {
        width, height, origin, scale, impact,
        head: [origin[0] + path * dx, origin[1] + path * dy - Math.sin(path * Math.PI) * arc],
        direction: [dx / distance, headingY / distance],
        target: center,
        time: elapsed / 1000,
        charge: charging ? Math.max(0.001, (elapsed / CHARGE_MS) ** 0.65) : 0,
        flight: charging || impact >= 0 || progress === 1 ? 0 : Math.max(0.001, progress),
        pathEnd: [endX, endY],
        flightSeconds: flightTime / 1000,
        arc,
        intensity: reducedMotion ? 0.65 : 1,
      }

      const count = fillPuffs(frame, seeds, puffs)
      if (!renderer.current?.draw(frame, puffs, count)) drawFallback(ctx, puffs, count)
      drawSparks(ctx, frame, seeds)
      animation = requestAnimationFrame(draw)
    }

    animation = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(animation)
      clear()
    }
  }, [cast, puffs, seeds, sourceArt, targetArt])

  return (
    <div aria-hidden="true" className="absolute inset-0 z-30 pointer-events-none" data-overheat={cast.contactAt === undefined ? 'cast' : 'impact'}>
      <canvas ref={flameLayer} className="absolute inset-0 h-full w-full" />
      <canvas ref={sparkLayer} className="absolute inset-0 h-full w-full" />
    </div>
  )
}
