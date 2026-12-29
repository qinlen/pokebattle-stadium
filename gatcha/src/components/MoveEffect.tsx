import { useLayoutEffect, useRef, type RefObject } from 'react'
import type { MoveDefinition } from '../types/battle'
import { targetsOpponent } from '../utils/moveRules'
import { prefersReducedMotion } from '../utils/accessibility'
import { projectileAnchor, type ProjectilePoint } from './battle-projectile-renderer'
import {
  acquireParticlePool,
  clamp,
  glow,
  line,
  palettes,
  releaseParticlePool,
  shard,
  spark,
  PARTICLE_POOL_CAPACITY,
  type MoveFrame,
  type ParticlePool,
} from './move-effects-core'
import { drawMelee, meleeGroups } from './move-melee-effects'
import { drawRanged, rangedGroups } from './move-ranged-effects'
import { drawStatus, statusGroups } from './move-status-effects'
import { vfxScale } from '../utils/vfxQuality'
import { statusVfxKind } from '../utils/battleEngine'

const STATUS_KIND: Record<ReturnType<typeof statusVfxKind>, string> = {
  heal: 'statusHeal',
  buff: 'statusBuff',
  debuff: 'statusDebuff',
  bind: 'statusBind',
}

let Q = 1
const count = (base: number) => Math.max(1, Math.round(base * Q))

export const MOVE_CONTACT_MS = 420

export interface MoveCast {
  move: MoveDefinition
  attackerSide: 'player' | 'foe'
  casterUid: string
  targetUid: string
  startedAt: number
  contactAt?: number
  seed: number
  willHit: boolean
  missed: boolean
  rank?: number
}

interface Props {
  cast: MoveCast
  playerArt: RefObject<HTMLDivElement>
  foeArt: RefObject<HTMLDivElement>
  rank?: number
}

const effects = new Map<string, { kind: string; draw: (frame: MoveFrame, hostile: boolean) => void }>()
for (const [groups, draw] of [[meleeGroups, drawMelee], [rangedGroups, drawRanged], [statusGroups, drawStatus]] as const) {
  for (const [kind, ids] of Object.entries(groups)) {
    for (const id of ids.split(' ')) effects.set(id, { kind, draw })
  }
}

function charge(f: MoveFrame, hostileStatus: boolean) {
  const { ctx, color, light, p, t, rand, distance } = f
  const strength = Math.sin(Math.PI * clamp(p * 1.68))
  if (strength > 0) {
    glow(ctx, 0, 0, 39, color, strength)
    spark(ctx, 0, 0, 19, light, strength)
    for (let i = 0; i < count(13); i++) {
      const a = i * 2.4 + t * 3
      const r = (24 + rand(i) * 32) * (1 - p * 1.5)
      shard(ctx, Math.cos(a) * r, Math.sin(a) * r, a, 11, 3, color, light, strength)
    }
  }
  if (hostileStatus && p < 1) {
    for (let i = 0; i < count(19); i++) {
      const u = clamp((p - i * 0.015) * 1.08)
      const x = distance * u
      const y = Math.sin(u * Math.PI) * Math.sin(t * 13 + i * 0.62) * 22
      glow(ctx, x, y, 13, color, 1 - i / 19)
      spark(ctx, x, y, 6, light, 1 - i / 19)
    }
  }
}

function spawnImpact(pool: ParticlePool, f: MoveFrame, total: number) {
  const { rand } = f
  for (let i = 0; i < total; i++) {
    const particle = pool.spawn()
    if (!particle) break
    particle.index = i
    particle.angle = i * 2.4 + rand(i + 21)
    particle.radius = 34 + 59 * rand(i + 77)
    particle.size = 4 + rand(i + 16) * 9
    particle.delay = rand(54 + i) * 0.08
    particle.duration = 0.29 + rand(i) * 0.35
  }
}

function impact(f: MoveFrame, power: number) {
  const { ctx, type, kind, id, age, rand, light, dark, color, pool } = f
  const burn = type === 'Fire' || kind === 'detonate'
  const chip = type === 'Ice' || type === 'Rock' || type === 'Ground' || type === 'Steel'
  const liquid = type === 'Water' || type === 'Poison'
  const flash = Math.exp(-age * 13)
  const compact = id === 'ember' || id === 'watergun' || id === 'scratch'
  const intensity = (0.72 + Math.min(150, power) / 300) * (compact ? .68 : 1)
  ctx.scale(intensity, intensity)
  glow(ctx, 0, 0, 84, color, 0.19 + flash * 0.54)
  glow(ctx, 0, 0, 51, light, flash * 0.85)
  spark(ctx, 0, 0, 59, '#ffffff', flash)
  if (pool.activeCount === 0) spawnImpact(pool, f, count(compact ? 18 : 32))
  pool.forEachActive((particle) => {
    const i = particle.index
    const u = (age - particle.delay) / particle.duration
    if (u < 0 || u >= 1) return
    const a = particle.angle
    const r = 12 + (1 - (1 - u) ** 3) * particle.radius
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r * 0.77 + (liquid || chip ? 65 * u * u - 29 * u : -20 * u)
    const w = particle.size
    const fade = 1 - u
    if (i % 4 === 0) {
      line(ctx, x, y, x - Math.cos(a) * 25 * fade, y - Math.sin(a) * 25 * fade, 2.4 * fade, light, fade)
    } else if (chip || type === 'Grass') {
      shard(ctx, x, y, a + u * 2.8, w * 2.2, w * (type === 'Ice' ? 0.52 : 1), dark, light, fade)
    } else if (liquid) {
      glow(ctx, x, y, w * 1.5, color, fade)
      line(ctx, x, y, x - 1, y - 1, w * 0.7, color, fade)
      spark(ctx, x - w * 0.17, y - 1, w * 0.45, light, fade)
    } else if (burn) {
      const h = y * 0.69 - u * 35
      glow(ctx, x * 0.65, h, w * 2.3, dark, fade)
      glow(ctx, x * 0.65, h, w * 1.7, color, fade)
      glow(ctx, x * 0.65, h, w, light, fade)
    } else if (type === 'Electric') {
      const dx = Math.cos(a) * w
      const dy = Math.sin(a) * w
      line(ctx, x, y, x + dx - dy, y + dy + dx, 3, color, fade)
      line(ctx, x + dx - dy, y + dy + dx, x + dx * 2.6, y + dy * 2.6, 2, light, fade)
    } else {
      glow(ctx, x, y, w * 1.6, color, fade)
      spark(ctx, x, y, w, light, fade)
    }
  })
  if (id === 'icebeam' || id === 'blizzard' || id === 'iciclecrash') {
    for (let i = -3; i <= 3; i++) {
      const r = 19 + rand(6 + i) * 32 + 7 * Math.abs(i)
      shard(ctx, i * 14, 46 - r * 0.42, -Math.PI / 2 + i * 0.18, r * clamp(age * 9), 16, '#169add', '#dcffff', 0.74)
    }
  }
}

export function MoveEffect({ cast, playerArt, foeArt, rank = 1 }: Props) {
  const layer = useRef<HTMLCanvasElement>(null)
  const { move, attackerSide, contactAt } = cast
  const stage = Math.min(3, Math.max(1, Math.round(rank)))
  const id = move.id === 'uTurn' && move.category === 'Special' ? 'bugbuzz' : move.id.toLowerCase()
  const poolKey = `${cast.casterUid}:${cast.startedAt}:${id}`
  const status = move.category === 'Status'
  const self = status && !targetsOpponent(move)
  const statusKind = status ? STATUS_KIND[statusVfxKind(move)] : null
  const { kind, draw: drawEffect } = effects.get(id) ?? (status
    ? { kind: statusKind ?? 'statusBuff', draw: drawStatus }
    : move.category === 'Physical' ? { kind: 'rush', draw: drawMelee }
    : { kind: move.drainPercent ? 'siphon' : 'comet', draw: drawRanged })
  const source = attackerSide === 'player' ? playerArt : foeArt
  const target = self ? source : attackerSide === 'player' ? foeArt : playerArt
  const [light, color, dark] = id === 'blueflare' ? palettes.Water
    : kind === 'detonate' ? palettes.Fire : palettes[move.type]

  useLayoutEffect(() => {
    const art = target.current
    const sprite = art?.querySelector('img')
    if (!art || !sprite || status || contactAt === undefined || prefersReducedMotion()) return
    const dx = (attackerSide === 'player' ? 1 : -1) * Math.min(11, 4 + move.power / 17)
    const recoil = art.animate([
      { transform: 'none' },
      { transform: 'translate(' + dx + 'px,-3px) rotate(' + dx * 0.28 + 'deg)', offset: 0.22 },
      { transform: 'translateX(' + -dx * 0.32 + 'px)', offset: 0.62 },
      { transform: 'none' },
    ], { duration: 335, easing: 'ease-out' })
    const base = sprite.style.filter
    const rim = sprite.animate([
      { filter: base + ' brightness(1.25) drop-shadow(0 0 10px ' + color + ')' },
      { filter: base + ' drop-shadow(0 0 6px ' + color + ')', offset: 0.62 },
      { filter: base },
    ], { duration: 560, easing: 'ease-out' })
    return () => {
      rim.cancel()
      recoil.cancel()
    }
  }, [target, color, status, contactAt, attackerSide, move.power])

  useLayoutEffect(() => {
    const canvas = layer.current
    const ctx = canvas?.getContext('2d')
    const caster = source.current
    const recipient = target.current
    if (!canvas || !ctx || !caster || !recipient) return
    const pool = acquireParticlePool(poolKey)
    const dir = attackerSide === 'player' ? 1 : -1
    const ratio = Math.min(devicePixelRatio || 1, 1.75)
    const reduced = prefersReducedMotion()
    const opacity = reduced ? 0.72 : 1
    const targetHeight = recipient.offsetHeight
    const seed = [...id].reduce((v, c) => (v * 31 + c.charCodeAt(0)) >>> 0, cast.seed)
    const rand = (i: number) => {
      let n = Math.imul(seed + i, 0x9e3779b1)
      n = Math.imul(n ^ (n >>> 16), 0x21f0aaad)
      return ((n ^ (n >>> 15)) >>> 0) / 4294967296
    }
    let raf = 0
    const draw = (now: number) => {
      Q = vfxScale() * (1 + (stage - 1) * 0.35)
      const elapsed = reduced ? MOVE_CONTACT_MS * .78 : Math.max(0, now - cast.startedAt)
      const age = contactAt === undefined ? -1 : reduced ? .13 : Math.max(0, (now - contactAt) / 1000)
      ctx.resetTransform()
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      if (age >= 0.65 || (age < 0 && elapsed > MOVE_CONTACT_MS + 135)) {
        if (canvas.dataset.poolActive !== '0') canvas.dataset.poolActive = '0'
        releaseParticlePool(poolKey)
        return
      }
      const size: ProjectilePoint = [canvas.clientWidth, canvas.clientHeight]
      if (!size[0] || !size[1]) return
      const bounds = canvas.getBoundingClientRect()
      const width = Math.round(size[0] * ratio), pixelHeight = Math.round(size[1] * ratio)
      if (canvas.width !== width || canvas.height !== pixelHeight) {
        canvas.width = width
        canvas.height = pixelHeight
      }
      const scale = Math.max(0.7, Math.min(size[0] / 580, 1.04))
      const origin = projectileAnchor(caster, bounds, size, 0.5 + dir * 0.19, 0.44)
      const dest = projectileAnchor(recipient, bounds, size, 0.5, 0.5)
      const reach = cast.willHit || cast.missed ? 1 : 0.62
      const dx = (dest[0] - origin[0]) * reach + (cast.missed ? dir * 54 : 0)
      const dy = (dest[1] - origin[1]) * reach - (cast.missed ? 97 : 0)
      const angle = Math.atan2(dy, dx)
      const distance = Math.hypot(dx, dy) / scale
      const p = age >= 0 ? 1 : clamp(elapsed / MOVE_CONTACT_MS)
      const frame: MoveFrame = { ctx, id, kind, type: move.type, t: elapsed / 1000, p, age,
        seed, light, color, dark, rand, distance, angle, pool, density: Q,
        statDrop: statusKind === 'statusDebuff', targetScale: Math.max(.68, Math.min(1.45, targetHeight / (100 * scale))) }
      ctx.save()
      ctx.lineJoin = ctx.lineCap = 'round'
      ctx.globalAlpha = opacity * (cast.willHit ? clamp((0.65 - age) / 0.28) : clamp((1 - p) * 3))
      ctx.scale(ratio, ratio)
      if (!self) {
        ctx.save()
        ctx.translate(...origin)
        ctx.scale(scale, scale)
        ctx.rotate(angle)
        charge(frame, status)
        if (!status) drawEffect(frame, true)
        ctx.restore()
      }
      ctx.translate(...dest)
      ctx.scale(scale, scale)
      if (status && cast.willHit) drawEffect(frame, !self)
      else if (!status && age >= 0) impact(frame, move.power)
      ctx.restore()
      const active = String(pool.activeCount)
      if (canvas.dataset.poolActive !== active) canvas.dataset.poolActive = active
      if (!reduced) raf = requestAnimationFrame(draw)
    }
    draw(performance.now())
    const clear = reduced ? window.setTimeout(() => {
      ctx.resetTransform()
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      canvas.dataset.poolActive = '0'
      releaseParticlePool(poolKey)
    }, MOVE_CONTACT_MS) : undefined
    return () => {
      window.clearTimeout(clear)
      cancelAnimationFrame(raf)
      releaseParticlePool(poolKey)
    }
  }, [cast, attackerSide, color, contactAt, dark, drawEffect, id, kind, light, move, poolKey, self, source, status, statusKind, target, stage])

  return <canvas ref={layer} aria-hidden="true" data-move-effect={id} data-move-rank={stage} data-phase={contactAt === undefined ? 'cast' : 'impact'}
    data-pool-capacity={PARTICLE_POOL_CAPACITY} data-pool-active="0"
    className="absolute inset-0 w-full h-full z-30 pointer-events-none" />
}
