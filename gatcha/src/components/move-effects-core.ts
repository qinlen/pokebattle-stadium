import type { PokemonType } from '../types/battle'

type Context = CanvasRenderingContext2D
export interface MoveFrame {
  ctx: Context
  id: string
  kind: string
  type: PokemonType
  t: number
  p: number
  age: number
  seed: number
  light: string
  color: string
  dark: string
  rand: (i: number) => number
  distance: number
  angle: number
}

export const TAU = Math.PI * 2
export const clamp = (n: number) => Math.max(0, Math.min(1, n))

type Palette = [string, string, string]
export const palettes: Record<PokemonType, Palette> = {
  Normal: ['#fffde6', '#ffc565', '#b35841'],
  Fire: ['#fff494', '#ff6c14', '#c41e16'],
  Water: ['#d6ffff', '#2ccaff', '#0755cc'],
  Ice: ['#f2ffff', '#70f6ff', '#3584d5'],
  Grass: ['#f3ff96', '#89ea36', '#0b8e56'],
  Electric: ['#fffdd0', '#ffdd23', '#ef790a'],
  Fighting: ['#ffebaf', '#ff7841', '#b32132'],
  Rock: ['#ffe3ad', '#d99154', '#663b31'],
  Ground: ['#fff194', '#f49b32', '#74332a'],
  Psychic: ['#ffe3ff', '#ff68d5', '#7d20dc'],
  Ghost: ['#f3bfff', '#ad53ff', '#31106f'],
  Fairy: ['#fff1eb', '#ff98e5', '#c149b5'],
  Dark: ['#ffabc9', '#c22c7c', '#230f47'],
  Bug: ['#fbffb0', '#b4f22f', '#488609'],
  Flying: ['#ffffff', '#99fbff', '#4775d9'],
  Dragon: ['#ffe1ff', '#da64ff', '#6024dc'],
  Poison: ['#ffbbff', '#dd46fb', '#681098'],
  Steel: ['#ffffff', '#99e3ff', '#485987'],
}

export function glow(ctx: Context, x: number, y: number, r: number, color: string, opacity = 1) {
  if (r <= 0 || opacity <= 0) return
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(0.42, color + '85')
  g.addColorStop(1, color + '00')
  const alpha = ctx.globalAlpha
  ctx.globalAlpha *= opacity
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
  ctx.globalAlpha = alpha
}

export function line(ctx: Context, x: number, y: number, x2: number, y2: number, width: number, color: string, opacity = 1) {
  if (width <= 0 || opacity <= 0) return
  const alpha = ctx.globalAlpha
  ctx.globalAlpha *= opacity
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x2, y2)
  ctx.stroke()
  ctx.globalAlpha = alpha
}

export function shard(ctx: Context, x: number, y: number, angle: number, length: number, width: number, color: string, light: string, opacity = 1) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.scale(length, width)
  ctx.globalAlpha *= clamp(opacity)
  for (const face of [color, light]) {
    ctx.fillStyle = face
    ctx.beginPath()
    ctx.moveTo(-0.5, 0)
    ctx.lineTo(-0.15, 0.55)
    ctx.lineTo(0.5, 0)
    ctx.lineTo(-0.26, -0.04)
    ctx.fill()
    ctx.scale(1, -0.72)
  }
  ctx.restore()
}

export function spark(ctx: Context, x: number, y: number, r: number, color: string, opacity = 1) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(r * 0.75, r)
  ctx.globalAlpha *= clamp(opacity)
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(1, 0)
  for (let i = 0; i < 4; i++) {
    ctx.quadraticCurveTo(0.09, 0.09, 0, 1)
    ctx.rotate(TAU / 4)
  }
  ctx.fill()
  ctx.restore()
}
