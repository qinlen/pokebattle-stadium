import type { PokemonInstance } from '../types/battle'
import { resolveChain, spriteChain, spriteKey } from '../utils/spriteLoader'

export const tau = Math.PI * 2
export const unit = (value: number) => Math.max(0, Math.min(1, value))
export function ease(value: number) {
  const t = unit(value)
  return t * t * (3 - 2 * t)
}
export function noise(i: number) {
  const n = Math.sin(i * 127.1 + 17) * 43758.5453
  return n - Math.floor(n)
}

type Context = CanvasRenderingContext2D

// Aynı çizimin şeffaf kenar boşlukları, sunağın yüzeyine temas noktasını değiştirmesin.
export async function prepareArt(mon: PokemonInstance) {
  const { speciesId, dexNumber, shiny = false } = mon
  const src = await resolveChain(spriteKey(speciesId, 'front', shiny, dexNumber), spriteChain(speciesId, 'front', dexNumber, shiny))
  if (!src) throw new Error('Sprite yüklenemedi')
  const image = new Image()
  image.src = src
  await image.decode()
  const mask = document.createElement('canvas')
  const w = mask.width = image.naturalWidth
  const h = mask.height = image.naturalHeight
  const ctx = mask.getContext('2d')!
  ctx.drawImage(image, 0, 0)
  const pixels = ctx.getImageData(0, 0, w, h).data
  let left = w, top = h, right = 0, bottom = 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (pixels[(y * w + x) * 4 + 3] < 16) continue
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  }
  const width = right - left + 1, height = bottom - top + 1
  if (width <= 0 || height <= 0) throw new Error('Boş sprite')
  ctx.globalCompositeOperation = 'source-in'
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, w, h)
  return {
    draw(c: Context, size: number, center: number, white = 0) {
      const scale = size / Math.max(width, height)
      const dw = width * scale, dh = height * scale
      const draw = (source: CanvasImageSource) =>
        c.drawImage(source, left, top, width, height, -dw / 2, center - dh / 2, dw, dh)
      if (white < 1) draw(image)
      if (white > 0) {
        c.save()
        c.globalAlpha *= white
        draw(mask)
        c.restore()
      }
    },
    aspect: height / Math.max(width, height),
  }
}
export type Artwork = Awaited<ReturnType<typeof prepareArt>>

export function lightTools(c: Context) {
  function bloom(x: number, y: number, rx: number, ry: number, color: string, alpha: number) {
    if (alpha <= 0) return
    c.save()
    c.translate(x, y)
    c.scale(rx, ry)
    c.globalAlpha = unit(alpha)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, color)
    g.addColorStop(.32, color + '76')
    g.addColorStop(1, color + '00')
    c.fillStyle = g
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
  function star(x: number, y: number, size: number) {
    c.beginPath()
    c.moveTo(x, y - size)
    c.quadraticCurveTo(x, y, x + size * .68, y)
    c.quadraticCurveTo(x, y, x, y + size)
    c.quadraticCurveTo(x, y, x - size * .68, y)
    c.quadraticCurveTo(x, y, x, y - size)
    c.fill()
  }
  return { bloom, star }
}

export function setStage(canvas: HTMLCanvasElement, c: Context, minWidth = 380) {
  const ratio = Math.min(2, window.devicePixelRatio || 1)
  const w = Math.max(1, Math.round(canvas.clientWidth * ratio))
  const h = Math.max(1, Math.round(canvas.clientHeight * ratio))
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
  const scale = Math.min(w / minWidth, h / 485)
  const center = Math.min(h * .45, h * .36 + (h - 485 * scale) * .28)
  c.setTransform(scale, 0, 0, scale, w / 2, center)
  c.clearRect(-w / scale, -h / scale, 2 * w / scale, 2 * h / scale)
  return w / (2 * scale)
}
