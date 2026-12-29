import { useEffect, useRef, useState } from 'react'
import { getFpsCounterEnabled, subscribeFpsCounter } from '../utils/fpsMeter'

const UPDATE_INTERVAL_MS = 400

export function FpsCounter() {
  const [enabled, setEnabled] = useState(getFpsCounterEnabled)
  const badgeRef = useRef<HTMLDivElement>(null)
  const textRef = useRef<HTMLSpanElement>(null)

  useEffect(() => subscribeFpsCounter(setEnabled), [])

  useEffect(() => {
    if (!enabled) return
    let frameId = 0
    let lastFrameAt = 0
    let windowStart = 0
    let frames = 0
    let sumMs = 0

    const reset = () => {
      lastFrameAt = 0
      windowStart = 0
      frames = 0
      sumMs = 0
    }

    const tick = (now: number) => {
      frameId = requestAnimationFrame(tick)
      if (document.hidden) {
        reset()
        return
      }
      if (!lastFrameAt) {
        lastFrameAt = now
        windowStart = now
        return
      }
      const dt = now - lastFrameAt
      lastFrameAt = now
      // Sekme arka plandan döndüğünde oluşan dev boşluğu ortalamaya katma
      if (dt > 500) {
        reset()
        return
      }
      frames += 1
      sumMs += dt
      const elapsed = now - windowStart
      if (elapsed >= UPDATE_INTERVAL_MS && frames > 0) {
        const avgMs = sumMs / frames
        const fps = Math.round(1000 / Math.max(0.1, avgMs))
        const tier = fps >= 55 ? 'good' : fps >= 40 ? 'warn' : 'poor'
        const badge = badgeRef.current
        const text = textRef.current
        if (badge && badge.dataset.tier !== tier) badge.dataset.tier = tier
        if (text) text.textContent = `${fps} FPS · ${avgMs.toFixed(1)} ms`
        windowStart = now
        frames = 0
        sumMs = 0
      }
    }

    const onVisibility = () => {
      if (document.hidden) reset()
    }
    document.addEventListener('visibilitychange', onVisibility)
    frameId = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frameId)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [enabled])

  if (!enabled) return null

  return (
    <div
      ref={badgeRef}
      className="fps-meter-badge"
      data-fps-counter="true"
      data-tier="good"
      aria-hidden="true"
    >
      <span className="fps-meter-dot" />
      <span ref={textRef}>-- FPS · -- ms</span>
    </div>
  )
}
