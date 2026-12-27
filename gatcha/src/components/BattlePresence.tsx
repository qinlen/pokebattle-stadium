import { useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import type { FloatingText, PokemonInstance } from '../types/battle'
import { drawCondition, drawSeedDrain, type StatusPhase } from './vfx/conditions'
import { battlePace } from '../utils/battlePace'
import { heightMeters } from '../data/fullPokedexDb'
import { acquireParticlePool, clamp, glow, line, releaseParticlePool, shard, spark, TAU, type ParticlePool, type PooledParticle } from './move-effects-core'
import { vfxScale } from '../utils/vfxQuality'
import { prefersReducedMotion, watchReducedMotion } from '../utils/accessibility'

let Q = 1
const count = (base: number) => Math.max(1, Math.round(base * Q))
import { PokemonSprite } from './PokemonSprite'
import { individualLook, lookStyle } from '../utils/individuality'

import { BattleBall } from './ItemIcon'
import { drawBallBeam } from './vfx/capture'
import { dissolve } from './vfx/faint'
import { ease } from './ceremonyArt'

export const TRAINER_ENTRY_MS = 620
export const RECALL_MS = 600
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
  cue?: FloatingText
  side: 'player' | 'foe'
  wild?: boolean
  anim: import('../hooks/useBattle').AnimState
  aura?: boolean
  enterDelay?: number
  lingerUntil?: number
}

function trainerTransfer(body: HTMLDivElement, ball: HTMLDivElement, returning: boolean, fainted: boolean, dir: number) {
  const stage = body.closest<HTMLElement>('.battle-stage')
  const shadow = body.closest('.battle-actor')?.querySelector<HTMLElement>('.contact-shadow')
  const size = body.offsetHeight
  const r = ball.offsetWidth * .4
  const reach = Math.min(95, (stage?.clientWidth ?? 600)*.17, Math.max(r*3.8,size*.73))
  const lift = Math.min(84, Math.max(38,size*.46))
  const collapse = fainted ? dissolve(body, size, false) : null
  return (ctx: Context, age: number, ms: number) => {
    const t = clamp(age)
    const travel = 1-ease(t/.19)
    const retreat = returning ? ease((t-.84)/.16) : 0
    const x = dir*(reach+92*(travel+retreat))
    const y = -lift+52*travel-27*retreat-34*Math.sin(travel*PI)
    const open = ease((t-.14)/.12)*(1-ease((t-.75)/.09))
    const scale = returning ? 1-ease((t-.27)/.49) : ease((t-.21)/.59)
    const white = returning ? ease((t-.21)/.21) : 1-ease((t-.66)/.23)
    const bx = dir*reach*(1-scale)
    const by = -lift*(1-scale) + (fainted ? size*.1*scale : -size*.09*Math.sin(scale*PI))
    const angle = -dir*(Math.atan2(lift,reach)+TAU*(retreat-travel))
    ball.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px) rotate(${angle}rad)`
    ball.style.opacity = String(ease(t/.1)*(returning ? 1-retreat : 1-ease((t-.75)/.14)))
    ball.style.setProperty('--split',open*24+'%')
    ball.style.setProperty('--lit',String(open))
    body.style.opacity = String(clamp(scale*6))
    body.style.transform = t === 1 ? '' : `translate(${bx}px,${by}px) scale(${scale})`
    body.style.filter = white && t < 1 ? `contrast(${1-white}) brightness(${1+white}) drop-shadow(0 0 8px #ff4866)` : ''
    if (shadow) shadow.style.opacity = String(scale*scale)
    collapse?.(ctx, t, x, y)
    if (open > 0) {
      const extend = returning ? ease((t-.14)/.13) : 1
      drawBallBeam(ctx,x,y,(bx-x)*extend,(by-y)*extend,r,size*.46*scale*extend,open,!returning,ms)
    }
  }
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

function healing(ctx: Context, heal: number, pool?: ParticlePool) {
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
}

export function BattlePresence({ mon, cue, side, anim, wild = false, aura, lingerUntil = 0, enterDelay = 0 }: Props) {
  const still = useSyncExternalStore(watchReducedMotion, prefersReducedMotion)
  const { fainted, currentHp, status, brokenTurns, seeded } = mon
  const player = side === 'player'
  const dir = player ? -1 : 1
  const ball = useRef<HTMLDivElement>(null)
  const recall = anim === 'recall'
  const returning = fainted || recall
  const duration = fainted ? FAINT_MS : wild ? 500 : recall ? RECALL_MS : TRAINER_ENTRY_MS
  const body = useRef<HTMLDivElement>(null)
  const layer = useRef<HTMLCanvasElement>(null)
  const wildEntry = useRef(wild && anim === 'enter').current
  const enterDelayMs = useRef(anim === 'enter' ? enterDelay : 0).current
  const clock = useRef({
    start: 0, hp: currentHp, healed: -Infinity, stun: -Infinity, broken: false,
    status, visible: status, phase: 'idle' as StatusPhase, since: -Infinity, span: 1,
    seedAt: -Infinity, lastCue: cue?.id,
  })
  const motion = anim === 'lunge' ? (player ? 'animate-lunge-right' : 'animate-lunge-left')
    : anim === 'hit' ? 'animate-hit-shake' : anim === 'enter' || recall ? '' : 'animate-float-idle'

  useLayoutEffect(() => {
    const now = performance.now()
    const delay = fainted ? Math.max(0, lingerUntil - now - FAINT_MS - 30) : !wild && recall ? 0 : enterDelayMs
    clock.current.start = now + delay
    if (player || !body.current || prefersReducedMotion()) return
    if (wild) {
      if (!fainted) {
        if (!wildEntry) return
        // Move the shadow with the Pokémon, keeping it grounded through the steps.
        const actor = body.current.closest('.battle-actor')
        const timing: KeyframeAnimationOptions = { duration: 580, delay, fill: 'backwards' }
        const arrival = actor?.animate([
          { transform: 'translateX(calc(25cqw + 60%))' },
          { transform: 'none' },
        ], { ...timing, easing: 'cubic-bezier(.22,.54,.34,1)' })
        const steps = body.current.animate([
          { transform: 'none' },
          { offset: .22, transform: 'translateY(-6%) rotate(-3deg)' },
          { offset: .46, transform: 'translateY(1%) scale(1.03,.97)' },
          { offset: .68, transform: 'translateY(-3%) rotate(-1deg)' },
          { offset: .85, transform: 'translateY(1%) scale(1.02,.98)' },
          { transform: 'none' },
        ], timing)
        return () => { arrival?.cancel(); steps.cancel() }
      }
      const collapse = body.current.animate([
        { transform: 'none', opacity: 1, filter: 'none' },
        { offset: .26, transform: 'translateY(6%) rotate(8deg)', opacity: 1, filter: 'saturate(.51) brightness(1.25)' },
        { offset: .54, transform: 'translateY(14%) rotate(12deg) scale(1,.91)', opacity: .75, filter: 'saturate(.22) brightness(2.55) drop-shadow(0 0 7px #86eaff)' },
        { offset: .83, transform: 'translateY(27%) rotate(14deg) scale(.8,.44)', opacity: 0, filter: 'brightness(3)' },
        { transform: 'translateY(29%) scale(.7,.35)', opacity: 0, filter: 'none' },
      ], { duration, delay, fill: 'both', easing: 'ease-in-out' })
      return () => collapse.cancel()
    }
  }, [wild, wildEntry, fainted, duration, lingerUntil, enterDelayMs, player, recall])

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
    const reduced = still
    const pace = battlePace()
    // A keyed presence starts at the current status. Only a confirmed change on the field is an onset.
    if (status !== fx.status) {
      fx.visible = status === 'none' ? fx.status : status
      fx.phase = status === 'none' ? 'clear' : 'onset'
      fx.since = now
      fx.span = Math.min(750, pace.read * .76)
      fx.status = status
    }
    if (cue?.condition && cue.id !== fx.lastCue) {
      fx.lastCue = cue.id
      if (cue.condition.kind === 'seed') fx.seedAt = now
      else if (status === cue.condition.kind) {
        fx.visible = status
        fx.phase = cue.tone === 'damage' ? 'damage' : 'blocked'
        fx.since = now
        fx.span = fx.phase === 'damage' ? Math.min(530, pace.short) : Math.min(625, pace.read)
      }
    }
    if (reduced || recall) {
      fx.since = fx.seedAt = -Infinity
      fx.visible = status
    }
    let drawTransfer = !wild && !reduced && ball.current && now < fx.start + duration
      ? trainerTransfer(body.current, ball.current, returning, fainted, dir) : null
    const wildFade = wild && fainted && !reduced ? dissolve(body.current, body.current.offsetHeight, true) : null
    const span = drawTransfer || fainted ? 352 : 272
    canvas.toggleAttribute('data-transferring', !!drawTransfer)
    let pendingEntry = drawTransfer && !returning && now < fx.start
    let lastFrame = now
    const ratio = Math.min(2, devicePixelRatio || 1)
    const size = Math.round(span * ratio)
    if (canvas.width !== size) canvas.width = canvas.height = size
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
      const u = clamp((time - fx.since) / fx.span)
      const seedProgress = clamp((time - fx.seedAt) / Math.min(480, pace.short))
      const pulse = u < 1
      const phase = pulse ? fx.phase : 'idle'
      const visible = pulse ? fx.visible : status
      const active = visible !== 'none' && (!returning || (fainted && phase === 'damage'))
      const seed = seedProgress < 1 && !recall
      const animate = active || seed || fx.broken || time - fx.stun < 900 || time - fx.healed < 680
      // Limit steady ambient work, keeping the entry beam and event timing frame-accurate.
      if (!reduced && !drawTransfer && !wildFade && animate && time !== now && time - lastFrame < (pulse || seed ? 14 : 28)) {
        raf = requestAnimationFrame(draw)
        return
      }
      Q = vfxScale()
      ctx.setTransform(1,0,0,1,0,0)
      ctx.clearRect(0,0,size,size)
      const density = size / (drawTransfer || fainted ? span : 272)
      ctx.setTransform(density, 0, 0, density, size / 2, size / 2)
      ctx.lineCap = ctx.lineJoin = 'round'
      // Start on a rendered frame even if loading the arena took longer than the entry delay.
      if (pendingEntry && time >= fx.start) {
        fx.start = time
        pendingEntry = false
      } else if (drawTransfer && !player && !returning && !pendingEntry) {
        // Keep a slow arena load from skipping the opponent's entire beam.
        fx.start += Math.max(0, time - lastFrame - 80)
      }
      lastFrame = time
      const age = (time - fx.start) / duration
      wildFade?.(ctx, age)
      const stun = (time - fx.stun) / 1000
      const heal = (time - fx.healed) / 1000
      if (drawTransfer) {
        drawTransfer(ctx,age,time-fx.start)
        if (age >= 1) {
          drawTransfer = null
          canvas.removeAttribute('data-transferring')
        }
      }
      if (active && (age > .53 || reduced || pulse)) {
        if (canvas.dataset.statusPhase !== phase) canvas.dataset.statusPhase = phase
        drawCondition(ctx, visible, phase, reduced ? .1 : (time - fx.start) / 1000, u, dir, Q)
      } else if (canvas.dataset.statusPhase) delete canvas.dataset.statusPhase
      if (seed) drawSeedDrain(ctx, seedProgress)
      if (!returning) {
        if (fx.broken || (!reduced && stun < .9)) stagger(ctx, reduced ? .7 : stun, -88, pool)
        if (!reduced && heal < .68) healing(ctx, heal, pool)
      }
      if (!reduced && (age < 1 || (!returning && animate))) raf = requestAnimationFrame(draw)
    }
    draw(now)
    return () => {
      cancelAnimationFrame(raf)
      if (drawTransfer) canvas.removeAttribute('data-transferring')
      releaseParticlePool(poolKey)
    }
  }, [player, wild, fainted, currentHp, brokenTurns, status, returning, recall, duration, dir, lingerUntil, mon.uid, cue, still])

  // Bireyin görünümü yalnız uid'den türetilir; boy hitbox veya stat değiştirmez.
  const look = individualLook(mon.uid, mon.ivs, mon.speciesId)
  // Keep tiny species readable and giants inside the arena.
  const height = heightMeters(mon)
  const speciesScale = height < 0.5 ? 0.35 + height * 0.3
    : height <= 2 ? Math.sqrt(height / 2)
    : 1 + 0.1 * (1 - 2 / height)

  return (
    <div className="relative" data-battle-side={side} data-presence={fainted ? 'faint' : anim} data-condition={brokenTurns ? 'broken' : status}
      data-status={status} data-seeded={seeded || undefined}>
      <div ref={body} style={{ opacity: fainted ? 0 : 1, '--species-scale': speciesScale } as React.CSSProperties}>
        <div className={motion}>
          <div
            data-dragon-dance-aura={aura ? 'active' : undefined}
            data-mon-scale={look.scale}
            data-mon-pattern={look.pattern}
            data-mon-highlight={look.highlight}
            style={{ ...lookStyle(look), ...(aura ? { filter: 'drop-shadow(0 0 3px #b470ed9c) drop-shadow(0 0 9px #9050e650)' } : {}) }}
          >
            <PokemonSprite
              battle
              still={still}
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
      {!wild && <div className="capture-ball presence-ball" ref={ball} aria-hidden="true" style={{ color: '#ff485e' }}>
        <BattleBall item={mon.caughtBall ?? 'pokeball'} />
      </div>}
      <canvas ref={layer} aria-hidden="true" className="presence-layer" style={fainted ? { width: 352, height: 352 } : undefined} />
    </div>
  )
}
