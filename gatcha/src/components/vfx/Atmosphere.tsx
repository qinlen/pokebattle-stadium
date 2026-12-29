import { useLayoutEffect, useRef, type RefObject } from 'react'
import type { MapStride } from '../overworld/useOverworldMovement'
import { prefersReducedMotion, watchReducedMotion } from '../../utils/accessibility'
import { isBalancedPerf, subscribeVfxQuality } from '../../utils/vfxQuality'
import { particlesReady, setBrushBase, smooth } from './materials'
import { paintSky, type Sky } from './weather'
import { rainFlashes } from './lightning'

type Props = Sky & { map?: boolean; stride?: RefObject<MapStride>; overview?: boolean; covered?: boolean }

export function Atmosphere(props: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const state = useRef(props)
  const wake = useRef<() => void>()
  useLayoutEffect(() => {
    state.current = props
    wake.current?.()
  }, [props])

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    let w = 0, h = 0, frame = 0, last = 0, clock = 1.53, blend = 1
    let scene = state.current, previous = scene
    let reduced = prefersReducedMotion(), balanced = isBalancedPerf(), visible = true, disposed = false
    const viewOrigin = (sky: Props) => {
      const pos = sky.stride?.current?.position
      const region = sky.region
      const tile = sky.overview && region ? Math.min(w / region.width, h / region.height) : Math.max(w / 12, h / 9, 58)
      let ox = 0, oy = 0
      if (pos && region) {
        ox = Math.min(Math.max(0, (pos.x + .5) * tile - w / 2), Math.max(0, tile * (region.width + .95) - w))
        oy = Math.min(Math.max(0, (pos.y + .5) * tile - h / 2), Math.max(0, tile * region.height - h))
        if (sky.overview) {
          ox = (tile * region.width - w) / 2
          oy = (tile * region.height - h) / 2
        }
      }
      return { ox, oy, tile }
    }
    let camera = viewOrigin(scene), previousCamera = camera
    let lightning: ReturnType<typeof rainFlashes> | undefined
    const paint = (now: number, force = false) => {
      if (disposed || !visible || document.hidden || state.current.covered || !w || !h) return
      if (ctx.isContextLost?.()) return
      const minInterval = balanced ? 1000 / 30 - 1 : 0
      if (!force && last && minInterval && now - last < minInterval) return
      const next = state.current
      if (scene.biomeId !== next.biomeId || scene.weather !== next.weather) {
        previous = scene
        previousCamera = camera
        blend = reduced ? 1 : 0
      }
      scene = next
      camera = viewOrigin(scene)
      const dt = reduced || !last ? 0 : Math.max(0, Math.min(.08, (now - last) / 1000))
      clock += dt
      last = now
      blend = reduced ? 1 : Math.min(1, blend + dt / .48)
      // Yüzey geri geldiğinde tarayıcı piksel ölçeğini ve transform'u sıfırlayabilir.
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.globalAlpha = 1
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      setBrushBase(ctx, canvas.width / w, canvas.height / h, 0, 0)
      if (blend < 1) {
        ctx.globalAlpha = 1 - smooth(blend)
        paintSky(ctx, previous, w, h, clock, previousCamera.ox, previousCamera.oy, previousCamera.tile)
      }
      ctx.globalAlpha = smooth(blend)
      paintSky(ctx, scene, w, h, clock, camera.ox, camera.oy, camera.tile)
      if (!reduced && scene.weather === 'rain') {
        lightning ??= rainFlashes(clock)
        lightning(ctx, w, h, clock, camera.ox, camera.oy)
      } else lightning = undefined
    }
    const motion = state.current.stride?.current
    // Kamera ve hava efektleri aynı konumu aynı karede kullanır.
    if (motion) motion.updateAtmosphere = () => paint(performance.now())
    const tick = (now: number) => {
      frame = 0
      if (disposed || !visible || document.hidden || state.current.covered || !w || !h) return
      if (!motion?.moving || state.current.overview) paint(now)
      if (!reduced) frame = requestAnimationFrame(tick)
    }
    const start = () => {
      if (disposed || frame) return
      last = 0
      frame = requestAnimationFrame(tick)
    }
    wake.current = start
    const resizeCanvas = () => {
      if (!w || !h) return
      const maxDpr = balanced ? 1 : 1.35
      const maxPixels = balanced ? 900_000 : 1_800_000
      const scale = Math.min(window.devicePixelRatio || 1, maxDpr, Math.sqrt(maxPixels / (w * h)))
      canvas.width = Math.max(1, Math.round(w * scale))
      canvas.height = Math.max(1, Math.round(h * scale))
      setBrushBase(ctx, canvas.width / w, canvas.height / h, 0, 0)
    }
    const recover = () => {
      if (disposed || document.hidden || !w || !h) return
      resizeCanvas()
      last = 0
      paint(performance.now(), true)
      start()
    }
    const onVisibility = () => {
      if (!document.hidden) recover()
    }
    const bounds = new ResizeObserver(([{ contentRect }]) => {
      w = contentRect.width
      h = contentRect.height
      if (!w || !h) return
      resizeCanvas()
      start()
    })
    bounds.observe(canvas)
    const view = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; start() })
    view.observe(canvas)
    const stopMotion = watchReducedMotion(value => { reduced = value; start() })
    const stopVfx = subscribeVfxQuality(() => { balanced = isBalancedPerf(); resizeCanvas(); last = 0; paint(performance.now(), true); start() })
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pageshow', recover)
    window.addEventListener('orientationchange', recover)
    canvas.addEventListener('contextrestored', recover)
    void particlesReady.then(start)
    return () => {
      disposed = true
      if (motion) motion.updateAtmosphere = undefined
      cancelAnimationFrame(frame)
      wake.current = undefined
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pageshow', recover)
      window.removeEventListener('orientationchange', recover)
      canvas.removeEventListener('contextrestored', recover)
      bounds.disconnect()
      view.disconnect()
      stopMotion()
      stopVfx()
    }
  }, [])

  return <canvas ref={canvasRef} className={props.map ? 'map-ambience' : 'weather-particles'}
    data-map-weather={props.map ? props.weather : undefined} aria-hidden="true" />
}
