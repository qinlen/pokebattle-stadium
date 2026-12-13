import { useEffect, useRef } from 'react'

// Painted shorelines in a 440 × 550 view of the map, after the terrain's CSS scaling.
const water: Record<string, { box: [number, number, number, number]; outline: string }> = {
  'verdant-meadow': {
    box: [14, 344, 242, 176],
    outline: 'M73 350 Q105 348 151 374 L96 375Z M114 406 H144 L142 418 Q166 416 179 422 L168 433 L206 435 Q226 438 245 449 Q217 457 196 473 L128 508 L92 504 L44 472 L55 459 L28 456 L37 440 Q89 434 114 418Z',
  },
  'azure-coast': {
    box: [55, 0, 385, 524],
    outline: 'M254 0 H333 L324 22 L357 35 Q317 76 335 102 H269 Q266 37 254 0Z M283 140 H325 Q328 191 440 193 V247 Q389 199 372 219 L344 256 H243 Q229 230 259 196 Q278 168 266 158 L283 157Z M243 294 H348 L363 313 L357 335 Q357 347 401 373 L404 399 L382 407 L407 421 L396 459 L358 495 L322 514 L281 506 Q284 476 328 457 Q393 409 317 370 Q234 337 243 294Z M60 501 Q61 477 97 476 Q154 455 144 494 L139 512 L97 520 Q64 513 60 501Z',
  },
  'obsidian-mines': {
    box: [184, 105, 118, 260],
    outline: 'M190 124 L232 108 L277 116 L284 155 L293 164 L282 199 L294 223 L285 235 H224 L211 215 L221 187Z M226 266 H285 L293 297 Q267 330 208 355 L225 321 L216 291Z',
  },
  'crimson-caldera': {
    box: [329, 279, 88, 76],
    outline: 'M347 307 Q356 274 409 298 L398 335 Q368 366 335 342Z',
  },
  'aether-ruins': {
    box: [344, 296, 74, 74],
    outline: 'M351 325 Q372 299 405 303 Q424 329 391 364 Q362 364 351 325Z',
  },
  'apex-sanctum': {
    box: [357, 227, 43, 100],
    outline: 'M363 250 Q363 234 383 232 L398 321 Q371 323 366 303Z',
  },
}

function cascade(ctx: CanvasRenderingContext2D, time: number) {
  ctx.strokeStyle = '#e1ffff'
  ctx.fillStyle = '#f4ffff'
  for (let i = 0; i < 24; i++) {
    const lane = Math.sin(i * 17)
    const t = (time * (1.5 + .3 * lane) + i * .618) % 1
    const x = 44 + lane * 10 + 8 * t
    const y = 402 + 35 * t * t
    ctx.globalAlpha = .64 * Math.sin(t * Math.PI)
    ctx.lineWidth = .5 + (i % 4) * .34
    ctx.beginPath()
    ctx.moveTo(x - 2, y - 2)
    ctx.quadraticCurveTo(x, y, x + 1, y + 3 + t * 5)
    ctx.stroke()
    ctx.globalAlpha = .9 * (1 - t)
    ctx.beginPath()
    ctx.arc(53 + lane * (6 + t * 19), 437 - (28 + i % 7 * 4) * t * (1 - t) + 5 * t, .45 + t * .75, 0, Math.PI * 2)
    ctx.fill()
  }
}

export function MapWater({ biome, image }: { biome: string; image: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const area = water[biome]
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!area || !canvas || !ctx) return
    const [left, top, width, height] = area.box
    const shore = new Path2D(area.outline)
    const meadow = biome === 'verdant-meadow'
    const coast = biome === 'azure-coast'
    const texture = new Image()
    texture.src = image
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let last = 0
    let visible = false
    const glints = Array.from({ length: Math.ceil(width * height / 205) }, (_, i) => ({
      x: left + width * (i * .754877666 % 1),
      y: top + height * (i * .569840296 % 1),
      phase: i * 13.73,
    })).filter(p => ctx.isPointInPath(shore, p.x, p.y))
    const beach = coast && new Path2D('M268 168 Q269 189 249 211 Q234 235 245 256 M243 295 Q242 333 296 358 Q339 372 355 403 Q367 432 316 463 Q288 476 281 509')

    // Match the three painted meadow strips and the extended mine and caldera backgrounds.
    const stretch = biome === 'obsidian-mines' ? 1.07 : biome === 'crimson-caldera' ? 1.035 : 1
    const rows = Array.from({ length: height }, (_, i) => {
      const y = top + i
      const scale = meadow ? (y < 401.5 ? 28.2 / 35 : 33.8 / 27) : 1 / stretch
      const anchor = meadow ? (y < 401.5 ? 209 : 550) : 0
      return { y, sourceY: anchor + (y - anchor) * scale, scale }
    })
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw)
      if (now - last < 1000 / 30 - 1 || !texture.naturalWidth) return
      last = now
      const t = now / 1000
      const sx = texture.naturalWidth / 440
      const sy = texture.naturalHeight / 550
      ctx.setTransform(2, 0, 0, 2, -2 * left, -2 * top)
      ctx.clearRect(left, top, width, height)
      ctx.save()
      ctx.clip(shore)
      ctx.globalAlpha = .78
      for (const { y, sourceY, scale } of rows) {
        const swell = Math.sin(y * .18 - t * 2.7)
        const drift = swell * .9 + Math.sin(y * .48 + t * 3.4) * .45
        ctx.drawImage(texture, (left + drift) * sx, (sourceY + swell * .55) * sy, width * sx, scale * sy, left, y, width, 1)
      }
      ctx.lineCap = 'round'
      ctx.strokeStyle = '#e4ffff'
      ctx.fillStyle = '#f3ffff'
      for (let i = 0; i < glints.length; i++) {
        const { x, y, phase } = glints[i]
        if (i % 11 === 0) {
          const age = (t * .19 + phase) % 1
          if (age < .4) {
            ctx.globalAlpha = .58 * Math.sin(age * Math.PI / .4)
            ctx.lineWidth = .75 - age
            ctx.beginPath()
            ctx.ellipse(x, y, 1 + age * 32, .45 + age * 10, 0, .15, 5.7)
            ctx.stroke()
          }
        }
        const light = Math.max(0, Math.sin(phase + t * (1.7 + .6 * Math.sin(phase))))
        if (!light) continue
        const u = x + 3 * Math.sin(phase + t)
        const v = y + 1.5 * Math.sin(phase - 2 * t)
        const length = light * (3.8 + 2.6 * Math.cos(phase))
        const bend = 1.6 * Math.sin(phase + t * 3)
        ctx.globalAlpha = light ** 3 * .76
        ctx.beginPath()
        ctx.moveTo(u - length, v)
        ctx.quadraticCurveTo(u, v + bend - 1, u + length, v + bend)
        ctx.quadraticCurveTo(u + 1, v + bend + 1, u - length, v)
        ctx.fill()
        if (light > .8 && i % 3 === 0) {
          const flare = (light - .8) * 18
          ctx.beginPath()
          ctx.ellipse(u, v + bend * .75, .56, flare, .14, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      if (beach) {
        ctx.setLineDash([7, 3, 14, 2, 3, 4])
        ctx.lineDashOffset = -t * 6
        ctx.translate(2 + 2 * Math.sin(t * 2), 0)
        ctx.globalAlpha = .56 + .2 * Math.cos(t * 2)
        ctx.lineWidth = 1.3
        ctx.stroke(beach)
      }
      ctx.restore()
      if (meadow) cascade(ctx, t)
    }
    const sync = () => {
      cancelAnimationFrame(frame)
      if (visible && !reduced.matches && texture.naturalWidth) frame = requestAnimationFrame(draw)
      else ctx.clearRect(left, top, width, height)
    }
    texture.onload = sync
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync() })
    observer.observe(canvas)
    reduced.addEventListener('change', sync)
    return () => {
      texture.onload = null
      observer.disconnect()
      reduced.removeEventListener('change', sync)
      cancelAnimationFrame(frame)
    }
  }, [area, biome, image])
  if (!area) return null
  const [x, y, w, h] = area.box
  return <canvas ref={ref} aria-hidden="true" width={w * 2} height={h * 2} className="absolute pointer-events-none"
    style={{ left: `${x / 4.4}%`, top: `${y / 5.5}%`, width: `${w / 4.4}%`, height: `${h / 5.5}%` }} />
}
