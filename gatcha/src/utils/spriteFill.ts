import { useEffect, useState } from 'react'

/**
 * Pokémon sprite tuvalleri farklı miktarda saydam dolgu taşır; `object-contain`
 * yalnızca tuvali eşitler, artwork'ün görünen boyutu tür başına değişir.
 * Bu yardımcı opak sınır kutusunu ölçüp artwork'ü sabit bir dolgu oranına getirir.
 */
export const AVATAR_FILL_TARGET = 0.8
const MAX_SCALE = 2.4

const cache = new Map<string, number>()
const pending = new Map<string, Promise<number>>()

function measure(src: string): Promise<number> {
  const cached = cache.get(src)
  if (cached !== undefined) return Promise.resolve(cached)
  const running = pending.get(src)
  if (running) return running
  const task = new Promise<number>((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = img.naturalWidth
        canvas.height = img.naturalHeight
        // Boyut ölçümü haritanın GPU çizim kuyruğunu beklemesin.
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        if (!ctx || !canvas.width || !canvas.height) {
          resolve(1)
          return
        }
        ctx.drawImage(img, 0, 0)
        const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
        let minX = canvas.width
        let minY = canvas.height
        let maxX = -1
        let maxY = -1
        for (let y = 0; y < canvas.height; y++) {
          for (let x = 0; x < canvas.width; x++) {
            if (data[(y * canvas.width + x) * 4 + 3] > 16) {
              if (x < minX) minX = x
              if (x > maxX) maxX = x
              if (y < minY) minY = y
              if (y > maxY) maxY = y
            }
          }
        }
        const fill = maxX < 0 ? 1 : Math.max(maxX - minX + 1, maxY - minY + 1) / canvas.width
        cache.set(src, fill)
        resolve(fill)
      } catch {
        resolve(1)
      }
    }
    img.onerror = () => resolve(1)
    img.src = src
  }).finally(() => pending.delete(src))
  pending.set(src, task)
  return task
}

/** Artwork'ü hedef dolgu oranına getiren ölçek; ölçüm yoksa 1. */
export function useSpriteFillScale(src: string | null | undefined, target = AVATAR_FILL_TARGET) {
  const [scale, setScale] = useState(1)
  useEffect(() => {
    if (!src) {
      setScale(1)
      return
    }
    let alive = true
    measure(src).then((fill) => {
      if (!alive || !fill) return
      setScale(Math.min(MAX_SCALE, Math.max(1, target / fill)))
    })
    return () => {
      alive = false
    }
  }, [src, target])
  return scale
}
