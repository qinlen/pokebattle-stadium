import { useEffect, useRef } from 'react'
import type { WeatherBiome } from '../types/battle'

const fract = (n: number) => n - Math.floor(n)
const particles = Array.from({ length: 360 }, (_, i) => ({
  x: fract(0.5 + i * 0.75487767),
  y: fract(0.3 + i * 0.56984029),
  depth: fract(Math.sin(i * 42.17) * 3571.3),
  phase: fract(Math.sin(i * 7.43) * 911.1),
}))

export function BattleWeather({ weather }: { weather: WeatherBiome }) {
  const layer = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = layer.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || weather === 'clear') return
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let width = 0, height = 0, frame = 0, last = 0
    const start = performance.now()

    function paint(c: CanvasRenderingContext2D, t: number) {
      c.clearRect(0, 0, width, height)
      const density = weather === 'rain' ? 1 : weather === 'sand' ? 0.85 : 0.28
      const count = Math.round(Math.min(360, 95 + width * height / 2000) * density)
      c.lineCap = 'round'
      c.strokeStyle = '#dff7ff'
      for (let i = 0; i < count; i++) {
        const p = particles[i]
        const d = p.depth
        if (weather === 'rain') {
          // Each streak ends at its own point on the ground and leaves a spreading ripple.
          const cycle = t * (1.15 + d * 0.73) + p.phase
          const age = fract(cycle) / 0.76
          const endX = fract(p.x + Math.floor(cycle) * 0.618) * (width + height * 0.25) - height * 0.25
          const endY = (0.58 + 0.43 * p.y) * height
          c.beginPath()
          if (age < 1) {
            const y = endY - (1 - age) * (endY + 35)
            const x = endX + (endY - y) * 0.29
            const length = (0.024 + d * 0.052) * Math.min(height, 520)
            c.globalAlpha = 0.21 + d * 0.45
            c.lineWidth = 0.5 + d * 1.15
            c.moveTo(x, y)
            c.lineTo(x + length * 0.16, y - length * 0.55)
            c.stroke()
            c.beginPath()
            c.globalAlpha *= 0.55
            c.lineWidth *= 0.7
            c.moveTo(x + length * 0.16, y - length * 0.55)
            c.lineTo(x + length * 0.29, y - length)
          } else {
            const ring = (age - 1) * 0.76 / 0.24
            const radius = 1 + ring * (5 + p.y * 12)
            c.globalAlpha = (1 - ring) * 0.82
            c.lineWidth = 0.7 + p.y
            c.ellipse(endX, endY, radius, radius * 0.22, 0, 0, 2 * Math.PI)
          }
          c.stroke()
        } else if (weather === 'sand') {
          const x = fract(p.x + t * (0.32 + d * 0.57)) * (width + 80) - 40
          const y = height * (p.y + 0.036 * Math.sin(t * 4 + p.phase * 20 + x / 110))
          const trail = i % 8 ? 0.4 + d * 2 : 7 + d * 19
          c.globalAlpha = 0.25 + d * 0.5
          c.strokeStyle = i % 3 ? '#ffde89' : '#99501e'
          c.lineWidth = 0.5 + d * 1.6
          c.beginPath()
          c.moveTo(x, y)
          c.lineTo(x + trail, y - trail * 0.11)
          c.stroke()
        } else {
          const ether = weather === 'aether'
          const x = p.x * width + Math.sin(t * 0.9 + p.phase * 12) * 20
          const y = fract(p.y - t * (0.03 + 0.055 * d)) * height
          const size = 0.8 + 2.1 * d
          c.globalAlpha = 0.55 + 0.4 * Math.sin(t * 3 + p.phase * 10)
          c.fillStyle = ether && i % 2 ? '#97ffff' : '#fff8be'
          c.beginPath()
          if (ether) {
            c.moveTo(x, y - size * 3)
            c.lineTo(x + size, y)
            c.lineTo(x, y + size * 3)
            c.lineTo(x - size, y)
          } else {
            c.arc(x, y, size, 0, Math.PI * 2)
          }
          c.fill()
        }
      }
    }

    function tick(now: number) {
      if (now - last >= 1000 / 30 - 1) {
        last = now
        paint(ctx!, (now - start) / 1000)
      }
      frame = requestAnimationFrame(tick)
    }
    function resize() {
      cancelAnimationFrame(frame)
      width = canvas!.clientWidth
      height = canvas!.clientHeight
      const scale = Math.min(window.devicePixelRatio, 1.5)
      canvas!.width = Math.round(width * scale)
      canvas!.height = Math.round(height * scale)
      ctx!.setTransform(scale, 0, 0, scale, 0, 0)
      paint(ctx!, 0)
      if (!motion.matches) frame = requestAnimationFrame(tick)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    motion.addEventListener('change', resize)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      motion.removeEventListener('change', resize)
    }
  }, [weather])

  return weather === 'clear' ? null : (
    <>
      <div className="weather-light" aria-hidden="true" />
      <canvas ref={layer} className="weather-particles" aria-hidden="true" />
    </>
  )
}
