import { memo, useLayoutEffect, useMemo, useRef, type CSSProperties } from 'react'
import { useCanvasRecovery } from './useCanvasRecovery'
import type { WorldRegion } from '../../types/rpg'
import type { MapTint } from '../../utils/dayNight'
import { backPortalFor } from '../../data/fieldExtras'
import { tileCode } from '../../data/worldMaps'
import { cottageAt, gateAt, gateLight } from './fieldScenery'

const ice = '#62caff', violet = '#b066ff', amber = '#ffac50', fire = '#ff571b'

function renderLighting(layer: HTMLDivElement, region: WorldRegion, unlocked: boolean) {
  const [color, shade, bloom] = Array.from(layer.querySelectorAll('canvas'), canvas => canvas.getContext('2d'))
  if (!color || !shade || !bloom) return
  const { width, height } = color.canvas
  // The terrain includes one extra column on each side of the playable grid.
  const unit = width / (region.width + 2)
  const gridWidth = region.width * unit
  for (const ctx of [color, shade, bloom]) ctx.setTransform(1, 0, 0, 1, unit, 0)
  const pool = (ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, hex: string, power: number) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(rx, ry)
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    grad.addColorStop(0, hex)
    grad.addColorStop(.28, hex + 'a5')
    grad.addColorStop(.62, hex + '39')
    grad.addColorStop(1, hex + '00')
    ctx.globalAlpha = power
    ctx.fillStyle = grad
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }

  const sky = color.createLinearGradient(0, 0, gridWidth, height)
  sky.addColorStop(0, '#36429f')
  sky.addColorStop(.36, region.order < 3 ? '#116f86' : '#424994')
  sky.addColorStop(.67, region.order < 3 ? '#175f9c' : '#5b48a1')
  sky.addColorStop(1, '#50318d')
  color.globalCompositeOperation = 'source-over'
  color.fillStyle = sky
  color.fillRect(-unit, 0, width, height)
  if (region.order < 3) {
    region.tiles.forEach((row, y) => row.forEach((tile, x) => {
      if (tile === 'grass') pool(color, (x + .5) * unit, (y + .5) * unit, unit * 2, unit * 2, '#068d76', .42)
    }))
  }
  color.globalCompositeOperation = 'destination-out'
  bloom.clearRect(-unit, 0, width, height)
  const moonlight = shade.createLinearGradient(0, 0, gridWidth, height)
  moonlight.addColorStop(0, '#7396de')
  moonlight.addColorStop(.5, '#6584c5')
  moonlight.addColorStop(1, '#485f9a')
  shade.fillStyle = moonlight
  shade.fillRect(-unit, 0, width, height)

  const illuminate = (x: number, y: number, rx: number, ry: number, hue: string, strength = 1) => {
    pool(color, x, y, rx, ry, '#ffffff', strength)
    pool(shade, x, y, rx, ry, '#ffffff', strength)
    pool(bloom, x, y, rx * 1.12, ry * 1.12, hue, .36 * strength)
  }
  // Lava and rock are both solid walls in the collision grid.
  const caldera = region.id === 'crimson-caldera'
  const back = backPortalFor(region.id)
  if (back) illuminate((back.x + .5) * unit, (back.y + .34) * unit, unit * 1.4, unit * 1.35, '#33ded6', .94)
  region.tiles.forEach((row, y) => row.forEach((tile, x) => {
    const px = (x + .5) * unit, py = (y + .5) * unit
    if (caldera && (tileCode(region, x, y) === '~' || tile === 'bridge')) {
      illuminate(px, py, unit * 1.7, unit * 1.35, fire, tile === 'bridge' ? .36 : .83)
    } else if (tile === 'water') {
      illuminate(px, py, unit * 1.8, unit * 1.55, ice, .38)
    } else if (tile === 'crystal') {
      illuminate(px, py, unit, unit, caldera ? fire : violet, .84)
    } else if (tile === 'bridge' && region.order >= 5) {
      illuminate(px, py, unit * 1.2, unit, amber, .56)
    } else if (tile === 'heal' || tile === 'shop') {
      const house = cottageAt(region, x, y, tile === 'shop')
      const cx = house.x * unit, base = house.y * unit
      const span = house.size * unit
      const door = px
      pool(color, door, base - unit * .12, 1.72 * unit, 1.06 * unit, '#ffffff', .71)
      pool(shade, door, base - unit * .12, 1.66 * unit, unit, '#ffbe7d', .9)
      pool(bloom, door, base - unit * .12, 1.65 * unit, unit * .75, '#ffaa47', .45)
      for (const [u, v] of house.lights) {
        const px = cx + (u - .5) * span, py = base + (v - 1) * span
        illuminate(px, py, unit * .86, unit * .86, amber)
        pool(bloom, px, py, unit * .36, unit * .38, '#ff9b28', .86)
        pool(bloom, px, py, unit * .1, unit * .15, '#fff8ad', .93)
      }
    } else if (tile === 'portal' || tile === 'shrine') {
      const gate = tile === 'portal'
      const offset = gate ? gateAt(region, x, y).offset : 0
      illuminate(px + offset*unit, py - (gate ? .28 : .2) * unit, 1.58 * unit, 1.43 * unit,
        gate && unlocked ? gateLight[region.order - 1] : amber, gate && !unlocked ? .47 : 1)
    }
  }))
}

export const MapLighting = memo(function MapLighting({ region, tint, unlocked }: { region: WorldRegion; tint?: MapTint; unlocked: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const revision = useCanvasRecovery(ref)
  useLayoutEffect(() => {
    if (ref.current) renderLighting(ref.current, region, unlocked)
  }, [region, unlocked, revision])
  const habitat = useMemo(() => region.tiles.flatMap((row, y) =>
    row.flatMap((tile, x) => tile === 'grass' || tile === 'crystal' || tile === 'ground' ? [{ x, y }] : [])), [region])
  const lightW = (region.width + 2) * 32
  const lightH = region.height * 32
  const night = tint?.nightAmount ?? 0
  const twilight = tint?.twilight ?? 0
  const nightIdle = night <= 0
  const twilightIdle = twilight <= 0
  return (
    <div
      className="map-lighting"
      aria-hidden="true"
      ref={ref}
      data-night-idle={nightIdle ? 'true' : undefined}
      data-twilight-idle={twilightIdle ? 'true' : undefined}
      style={{
        '--night': night, '--twilight': twilight, '--map-tint': tint?.color ?? '#fff',
      } as CSSProperties}
    >
      <canvas width={lightW} height={lightH} className="moon-color" />
      <canvas width={lightW} height={lightH} className="moon-shade" />
      <canvas width={lightW} height={lightH} className="moon-bloom" />
      {habitat.length > 0 && !nightIdle && (
        <span className="night-sparks">
          {Array.from({ length: 42 }, (_, i) => {
            const { x, y } = habitat[Math.floor((i * .618034 % 1) * habitat.length)]
            return (
              <i key={i} style={{
                left: `${100 * (x + .15 + i * .4731 % .7) / region.width}%`,
                top: `${100 * (y + .15 + i * .8362 % .7) / region.height}%`,
                width: 1.4 + i % 3, height: 1.4 + i % 3,
                animationDelay: `-${(i * 3.74) % 6}s`, animationDuration: `${3.8 + i % 4}s`,
              }} />
            )
          })}
        </span>
      )}
    </div>
  )
}, (a, b) => a.region === b.region && a.unlocked === b.unlocked && a.tint?.nightAmount === b.tint?.nightAmount && a.tint?.color === b.tint?.color)

