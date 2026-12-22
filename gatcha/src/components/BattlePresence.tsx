import { useLayoutEffect, useRef } from 'react'
import type { PokemonInstance, StatusCondition } from '../types/battle'
import { acquireParticlePool, clamp, glow, line, releaseParticlePool, shard, spark, TAU, type ParticlePool, type PooledParticle } from './move-effects-core'
import { vfxScale } from '../utils/vfxQuality'

let Q = 1
const count = (base: number) => Math.max(1, Math.round(base * Q))
import { PokemonSprite } from './PokemonSprite'
import { individualLook, lookStyle } from '../utils/individuality'

import { BattleBall } from './ItemIcon'

export const RECALL_MS = 480
export const FAINT_MS = 820
const { sin, cos, PI } = Math

function slots(pool: ParticlePool | undefined, want: number): PooledParticle[] {
  if (pool) {
    const out: PooledParticle[] = []
    pool.forEachActive((slot) => out.push(slot))
    if (out.length > 0) return out
  }
  return Array.from({ length: want }, (_, i) => ({
    angle: i * 2.4,
    radius: ((i * 17) % 37) / 37,
    size: ((i * 13) % 29) / 29,
    delay: 0,
    duration: 1,
    index: i,
    active: true,
  }))
}
type Context = CanvasRenderingContext2D
type Props = {
  mon: PokemonInstance
  side: 'player' | 'foe'
  anim: import('../hooks/useBattle').AnimState
  aura?: boolean
  lingerUntil?: number
}

function transfer(ctx: Context, t: number, faint: boolean, dir: number, color: string, pool?: ParticlePool) {
  const burst = faint ? 0.59 : 0.26
  const energy = clamp(1 - Math.abs(t - burst) * (faint ? 3.5 : 2.7))
  const travel = faint ? clamp((t - burst) / 0.41) : clamp(1 - t / burst)
  const lift = faint ? 21 : -9
  if (energy > 0) {
    glow(ctx, 0, lift, 85, color, energy * 0.6)
    ctx.save()
    ctx.translate(0, 48)
    ctx.scale(1, 0.21)
    glow(ctx, 0, 0, 95, color, energy)
    glow(ctx, 0, 0, 58, '#ffffff', energy)
    ctx.restore()
  }

  for (const p of slots(pool, count(36))) {
    const a = p.angle
    const speed = p.radius
    const u = faint ? (t - 0.33 - speed * 0.24) / 0.42 : (t - 0.17 - speed * 0.13) / 0.66
    if (u <= 0 || u >= 1) continue
    const fade = sin(PI * u)
    const r = (faint ? 26 + 33 * fade : 12 + 87 * (1 - (1 - u) ** 3)) * (0.6 + speed * 0.48)
    const x = cos(a + u * 0.4) * r + (faint ? dir * 55 * u ** 2 : 0)
    const y = lift + sin(a) * r * 0.72 + (faint ? -94 * u ** 2 : u * (u * 41 - 20))
    glow(ctx, x, y, 6 + 8 * speed, color, 0.93 * fade)
    if (p.index % 3) shard(ctx, x, y, faint ? -1.57 + dir * 0.5 : a, 14 * fade, 3.4, color, '#ffffff', fade)
    else spark(ctx, x, y, 10 * fade, '#ffffff')
  }

  const core = faint ? clamp((t - 0.38) * 5) * clamp((1 - t) * 6) : clamp(t * 13) * clamp((0.57 - t) * 3.4)
  if (core <= 0) return
  const x = dir * 73 * travel ** 1.65
  const y = lift - 122 * travel
  for (let i = 0; i < 7; i++) {
    const phase = i * TAU / 7 + t * 7
    const d = core * (20 + 46 * travel)
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + cos(phase) * d, y + sin(phase) * d, x - dir * travel * 43, y + travel * 65)
    ctx.strokeStyle = i % 2 ? color : '#ffffff'
    ctx.lineWidth = (i % 2 ? 2.2 : 0.85) * core
    ctx.stroke()
  }
  glow(ctx, x, y, 51 * core, color)
  glow(ctx, x, y, 26 * core, '#ffffff')
  spark(ctx, x, y, 39 * core, '#ffffff')
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(1, 0.08)
  glow(ctx, 0, 0, 93 * core, '#ffffff', 0.85)
  ctx.restore()
}

function stagger(ctx: Context, age: number, top: number, pool?: ParticlePool) {
  const u = clamp(age / 0.53)
  if (u < 1) {
    for (const p of slots(pool, count(15))) {
      const a = (p.index * TAU) / 15
      const r = 43 + (37 + 18 * cos(p.index * 4)) * u
      const x = cos(a) * r, y = sin(a) * r * 0.72 + 68 * u ** 2
      glow(ctx, x, y, 18, '#56cbff', 1 - u)
      shard(ctx, x, y, a + u * 3, 17 + 11 * cos(p.index), 10, '#298ad9', '#e3ffff', 1 - u)
    }
  }
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3 + age * 7
    ctx.save()
    ctx.translate(0, top)
    ctx.beginPath()
    ctx.ellipse(0, 0, 39, 10, -0.08, a - 1.53, a)
    ctx.lineWidth = 1.8
    ctx.strokeStyle = '#fff9a8cc'
    ctx.stroke()
    ctx.translate(cos(a) * 39, sin(a) * 10 - cos(a) * 3)
    glow(ctx, 0, 0, 17, '#ffbd11')
    ctx.rotate(a * 0.6)
    ctx.beginPath()
    for (let j = 0; j < 10; j++) {
      const r = (j % 2 ? 4.6 : 10) * (1 + 0.19 * sin(a))
      ctx.lineTo(r * cos(j * PI / 5), r * sin(j * PI / 5))
    }
    ctx.closePath()
    ctx.strokeStyle = '#995209'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.fillStyle = '#ffed42'
    ctx.fill()
    spark(ctx, 1, -1, 5, '#ffffff')
    ctx.restore()
  }
}

function condition(ctx: Context, status: StatusCondition, t: number, heal: number, pool?: ParticlePool) {
  if (heal >= 0 && heal < 0.68) {
    const u = heal / 0.68
    for (const p of slots(pool, count(8))) {
      const x = cos(p.index * 2.4 + u) * 51, y = 47 - u * 90 + 13 * sin(p.index * 4)
      const s = 6 * sin(u * PI)
      glow(ctx, x, y, s * 3, '#34ffae')
      line(ctx, x - s, y, x + s, y, s * 0.55, '#edfff4')
      line(ctx, x, y - s, x, y + s, s * 0.55, '#edfff4')
    }
  }
  if (status === 'none') return
  if (status === 'SLP' || status === 'FRZ') {
    for (const p of slots(pool, count(6))) {
      const u = (p.index / 6 + t * 0.6) % 1
      const x = (p.index % 2 ? 1 : -1) * (35 + 9 * sin(t * 2 + p.index))
      const y = 32 - u * 96
      const alpha = sin(u * PI)
      glow(ctx, x, y, 15, status === 'SLP' ? '#ba9eff' : '#67dbff', alpha)
      if (status === 'FRZ') shard(ctx, x, y, t + p.index, 13, 6, '#47b5ff', '#eeffff', alpha)
      else spark(ctx, x, y, 4, '#f2e9ff', alpha)
    }
    return
  }
  if (status === 'PAR') {
    for (const side of [-1, 1]) {
      const u = (t * 1.1 + side * 0.18 + 1) % 1
      if (u > 0.56) continue
      const x = side * (43 + sin(t * 15) * 6), y = 17 * sin(t * 5)
      const alpha = sin(PI * u / 0.56)
      glow(ctx, x, y, 26, '#ffbd00', alpha * 0.78)
      for (const w of [5, 2]) {
        const paint = w === 5 ? '#ffac08' : '#fffeab'
        line(ctx, x + 7, y - 19, x - 6, y, w, paint, alpha)
        line(ctx, x - 6, y, x + 6, y, w, paint, alpha)
        line(ctx, x + 6, y, x - 7, y + 19, w, paint, alpha)
      }
    }
    return
  }
  for (const p of slots(pool, count(10))) {
    const u = (t * 0.84 + p.index * 0.37) % 1
    const x = (p.index % 2 ? 1 : -1) * (38 + 13 * sin(p.index * 2.4 + u * 4))
    const y = 49 - u * (72 + 18 * sin(p.index))
    const alpha = sin(PI * u)
    if (status === 'PSN') {
      const r = (4 + 2 * cos(p.index)) * alpha
      glow(ctx, x, y, r * 2.6, '#ae23ed', alpha)
      ctx.fillStyle = '#832adcba'
      ctx.beginPath()
      ctx.arc(x, y, r, 0, TAU)
      ctx.fill()
      spark(ctx, x - r * 0.3, y - r * 0.3, r * 0.65, '#ffdbff')
    } else {
      glow(ctx, x, y, 16 * alpha, '#ff4606', 0.87)
      glow(ctx, x, y, 8 * alpha, '#ffb413')
      shard(ctx, x, y - 2, -PI / 2 + 0.34 * cos(t * 11 + p.index), 13 * alpha, 4, '#ff6a11', '#fff493')
    }
  }
}

export function BattlePresence({ mon, side, anim, aura, lingerUntil = 0 }: Props) {
  const { fainted, awakened, currentHp, status, brokenTurns } = mon
  const player = side === 'player'
  const dir = player ? -1 : 1
  const ball = useRef<HTMLDivElement>(null)
  const recall = anim === 'recall'
  const returning = fainted || recall
  const duration = fainted ? FAINT_MS : recall ? RECALL_MS : 500
  const body = useRef<HTMLDivElement>(null)
  const layer = useRef<HTMLCanvasElement>(null)
  const clock = useRef({ start: 0, hp: currentHp, healed: -Infinity, stun: -Infinity, broken: false })
  const color = returning ? '#ff4562' : mon.shiny ? '#ffda54' : awakened ? '#ffbd3d' : '#26dfff'
  const motion = anim === 'lunge' ? (player ? 'animate-lunge-right' : 'animate-lunge-left')
    : anim === 'hit' ? 'animate-hit-shake' : anim === 'enter' || recall ? '' : 'animate-float-idle'

  useLayoutEffect(() => {
    const now = performance.now()
    const delay = fainted ? Math.max(0, lingerUntil - now - FAINT_MS - 30) : 0
    clock.current.start = now + delay
    if (!body.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const bright = 'brightness(0) invert(1) drop-shadow(0 0 9px var(--presence-color))'
    const frames = returning ? [
      { offset: 0, transform: 'none', opacity: 1, filter: 'none' },
      { offset: 0.24, transform: 'none', opacity: 1, filter: 'none' },
      { offset: 0.4, transform: 'translateY(10%) rotate(' + dir * (fainted ? 13 : 0) + 'deg) scale(1.02,0.89)', opacity: 1, filter: 'brightness(1.25) drop-shadow(0 0 5px #ff4057)' },
      { offset: 0.49, transform: 'translateY(12%) scale(0.77,0.74)', opacity: 1, filter: bright },
      { offset: 0.62, transform: 'translateY(15%) scale(0.04)', opacity: 0, filter: bright },
      { offset: 1, transform: 'scale(0)', opacity: 0, filter: bright },
    ] : [
      { offset: 0, transform: 'scale(0.04)', opacity: 0, filter: bright },
      { offset: 0.44, transform: 'translateY(-7%) scale(0.12)', opacity: 0, filter: bright },
      { offset: 0.65, transform: 'translateY(-6%) scale(0.9,1.08)', opacity: 1, filter: bright },
      { offset: 0.82, transform: 'translateY(3%) scale(1.05,0.94)', opacity: 1, filter: 'brightness(1.18) drop-shadow(0 0 4px var(--presence-color))' },
      { offset: 1, transform: 'none', opacity: 1, filter: 'none' },
    ]
    const presence = body.current.animate(frames, { duration, delay, fill: 'both' })
    const pose = (offset: number, x: number, y: number, spin: number, opacity = 1) => ({
      offset, opacity, transform: 'translate(-50%,-50%) translate(' + dir*x + 'px,' + y + 'px) rotate(' + dir*spin + 'deg)',
    })
    const flight = ball.current?.animate(returning ? [
      pose(0, 111, -56, 180, 0), pose(.19, 46, -34, 80), pose(.38, 0, 21, 0),
      pose(.71, 0, 21, 0), pose(.9, 73, -51, 180), pose(1, 132, -64, 300, 0),
    ] : [
      pose(0, 166, 34, 360, 0), pose(.09, 135, -17, 285), pose(.24, 79, -53, 155),
      pose(.34, 37, -43, 70), pose(.45, 0, -9, 0), pose(.54, 0, -9, 0), pose(.68, 0, -9, 0, 0),
    ], { duration, delay, fill: 'both' })
    return () => { presence.cancel(); flight?.cancel() }
  }, [fainted, returning, duration, dir, lingerUntil])

  useLayoutEffect(() => {
    const canvas = layer.current
    const ctx = canvas?.getContext('2d')
    if (!ctx || !canvas || !body.current) return
    const fx = clock.current
    const now = performance.now()
    if (currentHp > fx.hp && fx.hp > 0) fx.healed = now
    if (brokenTurns > 0 && !fx.broken) fx.stun = now
    fx.hp = currentHp
    fx.broken = brokenTurns > 0
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const ratio = Math.min(2, devicePixelRatio || 1)
    const size = Math.round(272 * ratio)
    if (canvas.width !== size) canvas.width = canvas.height = size
    const top = -body.current.clientHeight * 0.30
    const poolKey = `presence:${mon.uid}`
    const pool = acquireParticlePool(poolKey, Math.max(1, count(36)))
    if (pool.activeCount === 0) {
      for (let i = 0; i < Math.max(1, count(36)); i += 1) {
        const slot = pool.spawn()
        if (!slot) break
        slot.angle = i * 2.4
        slot.radius = ((i * 17) % 37) / 37
        slot.size = ((i * 13) % 29) / 29
        slot.index = i
      }
    }
    let raf = 0
    const draw = (time: number) => {
      Q = vfxScale()
      ctx.setTransform(ratio, 0, 0, ratio, size / 2, size / 2)
      ctx.clearRect(-136, -136, 272, 272)
      ctx.lineCap = ctx.lineJoin = 'round'
      const age = (time - fx.start) / duration
      const stun = (time - fx.stun) / 1000
      const heal = (time - fx.healed) / 1000
      if (!reduced && age >= 0 && age < 1) {
        const open = returning ? clamp((age-.32)*10)*clamp((.71-age)*14) : clamp((age-.4)*11)
        ball.current?.style.setProperty('--split', open*24+'%')
        ball.current?.style.setProperty('--lit', String(open))
        if (returning || age > .32) transfer(ctx, returning ? age : (age-.32)/.68, returning, dir, color, pool)
      }
      if (!returning) {
        if (fx.broken || (!reduced && stun < 0.9)) stagger(ctx, reduced ? 0.7 : stun, top, pool)
        if (age > 0.53 || reduced) condition(ctx, status, reduced ? 0.11 : age * 0.57, reduced ? -1 : heal, pool)
      }
      if (!reduced && (age < 1 || (!returning && (status !== 'none' || fx.broken || stun < 0.9 || heal < 0.68)))) {
        raf = requestAnimationFrame(draw)
      }
    }
    draw(now)
    return () => {
      cancelAnimationFrame(raf)
      releaseParticlePool(poolKey)
    }
  }, [currentHp, brokenTurns, status, returning, duration, dir, color, lingerUntil, mon.uid])

  // Bireyin görünümü yalnız uid'den türetilir; boy hitbox veya stat değiştirmez.
  const look = individualLook(mon.uid, mon.ivs, mon.speciesId)

  return (
    <div className="relative" data-battle-side={side} data-presence={fainted ? 'faint' : anim} data-condition={brokenTurns ? 'broken' : status}>
      <div ref={body} style={{ opacity: fainted ? 0 : 1, '--presence-color': color } as React.CSSProperties}>
        <div className={motion}>
          <div
            data-dragon-dance-aura={aura ? 'active' : undefined}
            data-mon-scale={look.scale}
            data-mon-pattern={look.pattern}
            data-mon-highlight={look.highlight}
            style={{ ...lookStyle(look), ...(aura ? { filter: 'drop-shadow(0 0 3px #b470ed9c) drop-shadow(0 0 9px #9050e650)' } : {}) }}
          >
            <PokemonSprite
              measureFoot
              speciesId={mon.speciesId}
              shiny={mon.shiny}
              name={mon.name}
              dexNumber={mon.dexNumber}
              side={player ? 'back' : 'front'}
              className={player ? 'player-art drop-shadow-[0_6px_12px_rgba(0,0,0,0.28)]' : 'foe-art drop-shadow-[0_6px_10px_rgba(0,0,0,0.25)]'}
            />
            {mon.shiny && !fainted && (
              <svg aria-hidden="true" viewBox="0 0 100 100" className="shiny-stars">
                {[[8, 53, 7], [26, 13, 6], [88, 68, 9], [58, 4, 5], [24, 81, 5], [95, 43, 5]].map(([x, y, r], i) => (
                  <g key={i} transform={`translate(${x} ${y}) scale(${r / 10})`}>
                    <path style={{ animationDelay: `${0.35 + i * 0.12}s` }} d="M0-11Q1-1 9 0Q1 1 0 11Q-1 1-9 0Q-1-1 0-11Z" />
                  </g>
                ))}
              </svg>
            )}
          </div>
        </div>
      </div>
      <div className="capture-ball presence-ball" ref={ball} aria-hidden="true" style={{ color }}>
        <BattleBall item={mon.caughtBall ?? 'pokeball'} />
      </div>
      <canvas ref={layer} aria-hidden="true" className="presence-layer" />
    </div>
  )
}
