import { useLayoutEffect, useRef } from 'react'
import { prefersReducedMotion, watchReducedMotion } from '../../utils/accessibility'
import { menuIsOpen } from '../../hooks/useMenuLayer'
import type { Brush } from './materials'

type Focus = { x: number; y: number; width: number }
export type PaintMoment = (ctx: Brush, w: number, h: number, p: number, focus: Focus) => void
type Props = {
  name: string
  duration: number
  paint: PaintMoment
  onFinish?: (active: false) => void
}

export function Moment({ name, duration, paint, onFinish }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || prefersReducedMotion()) {
      onFinish?.(false)
      return
    }
    let frame = 0, timer = 0, w = 0, h = 0, elapsed = 0, last = 0
    const focus = { x: 0, y: 0, width: 0 }
    const emblem = canvas.parentElement?.querySelector('[data-crest]')?.closest('svg')
    function finish() {
      window.clearTimeout(timer)
      cancelAnimationFrame(frame)
      bounds.disconnect()
      if (canvas) canvas.width = canvas.height = 0
      onFinish?.(false)
    }
    const draw = (now: number) => {
      // Seviye ve evrim pencereleri açıkken sonuç efektinin süresini tüketme.
      if (emblem && menuIsOpen()) {
        last = 0
        timer = window.setTimeout(() => { frame = requestAnimationFrame(draw) }, 120)
        return
      }
      if (last) elapsed += now - last
      last = now
      const p = elapsed / duration
      if (p >= 1) return finish()
      if (w && h) {
        ctx.clearRect(0, 0, w, h)
        ctx.save()
        paint(ctx, w, h, p, focus)
        ctx.restore()
      }
      frame = requestAnimationFrame(draw)
    }
    const bounds = new ResizeObserver(() => {
      const area = canvas.getBoundingClientRect()
      w = area.width
      h = area.height
      if (!w || !h) return
      const mark = emblem?.getBoundingClientRect()
      if (mark) {
        focus.x = mark.left - area.left + mark.width / 2
        focus.y = mark.top - area.top + mark.height * .29
        focus.width = mark.width
      }
      const scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3200000 / (w * h)))
      canvas.width = Math.round(w * scale)
      canvas.height = Math.round(h * scale)
      ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0)
      if (!frame) frame = requestAnimationFrame(draw)
    })
    bounds.observe(canvas)
    if (emblem) bounds.observe(emblem)
    const stop = watchReducedMotion(reduced => { if (reduced) finish() })
    return () => {
      stop()
      window.clearTimeout(timer)
      bounds.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [duration, paint, onFinish])
  return <canvas ref={ref} aria-hidden="true" data-moment={name}
    className={name === 'flee' ? 'fixed inset-0 z-[201] h-full w-full pointer-events-none' : 'absolute inset-0 h-full w-full pointer-events-none'} />
}
