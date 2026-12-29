import veilsUrl from '../../assets/vfx/atmosphere.webp'
import motesUrl from '../../assets/vfx/motes.webp'
import radianceUrl from '../../assets/vfx/radiance.webp'
import foilUrl from '../../assets/vfx/foil.webp'
import fractureUrl from '../../assets/vfx/fracture.webp'

export const tau = Math.PI * 2
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x))
export const fract = (x: number) => x - Math.floor(x)
export const smooth = (x: number) => { const t = clamp01(x); return t * t * (3 - 2 * t) }
export type Brush = CanvasRenderingContext2D

const baseTransforms = new WeakMap<Brush, [number, number, number, number]>()

export function setBrushBase(c: Brush, sx: number, sy: number, tx: number, ty: number) {
  c.setTransform(sx, 0, 0, sy, tx, ty)
  baseTransforms.set(c, [sx, sy, tx, ty])
}

function atlas(url: string) {
  if (typeof Image === 'undefined') return
  const image = new Image()
  image.decoding = 'async'
  image.src = url
  return image
}
const veils = atlas(veilsUrl)
const motes = atlas(motesUrl)
let radiance: HTMLImageElement | undefined
let ribbons: HTMLImageElement | undefined
let glass: HTMLImageElement | undefined
export function prepareBattleMaterials() {
  if (radiance && ribbons && glass) return
  radiance ??= atlas(radianceUrl)
  ribbons ??= atlas(foilUrl)
  glass ??= atlas(fractureUrl)
  for (const image of [radiance, ribbons, glass]) void image?.decode?.().catch(() => undefined)
}
export const particlesReady = Promise.all([veils?.decode?.(), motes?.decode?.()]).catch(() => undefined)

export const Veil = { sun: 0, cloud: 1, dust: 2, mist: 3, aurora: 4, smoke: 5 } as const
export const Ray = { beam: 0, burst: 1, gold: 2, cyan: 3, rose: 4, braid: 5, medal: 6, lens: 7 } as const
export const Mote = {
  leaf: 0, copper: 1, ember: 2, crystal: 3, gold: 4, star: 5, ice: 6, fire: 7,
  rain: 8, ripple: 9, splash: 10, foam: 11, vapor: 12, arc: 13, coal: 14, flare: 15,
} as const

// Konumlar yerel piksel cinsinden. Üst katmanın tonu ve dönüşümü damgaya aktarılır.
function stamp(c: Brush, img: HTMLImageElement | undefined, size: number, cols: number, cell: number,
  x: number, y: number, w: number, h: number, alpha: number, angle: number) {
  if (alpha < .004 || !img?.naturalWidth || !img.complete || w <= 0 || h <= 0) return
  const a = c.globalAlpha
  c.globalAlpha = a * Math.min(1, alpha)
  const sx = size * (cell % cols) + 1
  const sy = size * Math.floor(cell / cols) + 1
  if (angle) {
    const base = baseTransforms.get(c)
    if (base) {
      const [bsx, bsy, btx, bty] = base
      const cos = Math.cos(angle), sin = Math.sin(angle)
      c.setTransform(bsx * cos, bsy * sin, -bsx * sin, bsy * cos, bsx * x + btx, bsy * y + bty)
      c.drawImage(img, sx, sy, size - 2, size - 2, -w / 2, -h / 2, w, h)
      c.setTransform(bsx, 0, 0, bsy, btx, bty)
    } else {
      c.translate(x, y)
      c.rotate(angle)
      c.drawImage(img, sx, sy, size - 2, size - 2, -w / 2, -h / 2, w, h)
      c.rotate(-angle)
      c.translate(-x, -y)
    }
  } else c.drawImage(img, sx, sy, size - 2, size - 2, x - w / 2, y - h / 2, w, h)
  c.globalAlpha = a
}

export function veil(c: Brush, cell: number, x: number, y: number, w: number, h: number, alpha = 1, angle = 0) {
  stamp(c, veils, 512, 3, cell, x, y, w, h, alpha, angle)
}

export function mote(c: Brush, cell: number, x: number, y: number, w: number, h = w, alpha = 1, angle = 0) {
  stamp(c, motes, 256, 4, cell, x, y, w, h, alpha, angle)
}

export function ray(c: Brush, cell: number, x: number, y: number, w: number, h = w, alpha = 1, angle = 0) {
  stamp(c, radiance ??= atlas(radianceUrl), 384, 4, cell, x, y, w, h, alpha, angle)
}

export function foil(c: Brush, cell: number, x: number, y: number, w: number, h: number, alpha: number, angle: number) {
  stamp(c, ribbons ??= atlas(foilUrl), 128, 4, cell, x, y, w, h, alpha, angle)
}

export function fracture(c: Brush, x: number, y: number, span: number, alpha: number) {
  stamp(c, glass ??= atlas(fractureUrl), 512, 2, 0, x, y, span, span, alpha, 0)
}

export function splinter(c: Brush, cell: number, x: number, y: number, w: number, h: number, alpha: number, angle: number) {
  stamp(c, glass ??= atlas(fractureUrl), 256, 4, [2, 3, 6, 7][cell], x, y, w, h, alpha, angle)
}
