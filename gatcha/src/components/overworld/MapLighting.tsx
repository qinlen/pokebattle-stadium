import { memo, useLayoutEffect, useRef } from 'react'
import type { WorldRegion } from '../../types/rpg'
import { tileCode } from '../../data/worldMaps'

const ice = '#62caff', violet = '#b066ff', amber = '#ffac50', fire = '#ff571b'

// Lamp centers in each cell of the existing landmark atlas.
const windows = [
  [[.31,.65],[.66,.34],[.52,.72]], [[.38,.38],[.72,.34],[.9,.62]],
  [[.33,.65],[.67,.34]], [[.35,.39],[.72,.32],[.9,.61]],
  [[.84,.57]], [[.62,.57],[.88,.56]], [[.28,.68],[.6,.41]], [[.92,.61],[.64,.43]],
]

function renderLighting(layer: HTMLDivElement, region: WorldRegion) {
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
      const cell = (region.order === 1 ? 0 : region.order === 2 ? 2 : region.order <= 4 ? 4 : 6) + Number(tile === 'shop')
      const cx = (x - .02) * unit, base = (y + .61) * unit
      const span = 2.34 * unit
      const door = cx + .4 * unit
      pool(color, door, base - unit * .12, 1.72 * unit, 1.06 * unit, '#ffffff', .71)
      pool(shade, door, base - unit * .12, 1.66 * unit, unit, '#ffbe7d', .9)
      pool(bloom, door, base - unit * .12, 1.65 * unit, unit * .75, '#ffaa47', .45)
      for (const [u, v] of windows[cell]) {
        const px = cx + (u - .5) * span, py = base + (v - 1) * span
        illuminate(px, py, unit * .86, unit * .86, amber)
        pool(bloom, px, py, unit * .36, unit * .38, '#ff9b28', .86)
        pool(bloom, px, py, unit * .1, unit * .15, '#fff8ad', .93)
      }
    } else if (tile === 'portal' || tile === 'shrine') {
      illuminate(px, py, 1.56 * unit, 1.43 * unit, tile === 'portal' ? violet : amber)
    }
  }))
}

export const MapLighting = memo(function MapLighting({ region }: { region: WorldRegion }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (ref.current) renderLighting(ref.current, region)
  }, [region])
  const habitat = region.tiles.flatMap((row, y) =>
    row.flatMap((tile, x) => tile === 'grass' || tile === 'crystal' || tile === 'ground' ? [{ x, y }] : []))
  const lightW = (region.width + 2) * 32
  const lightH = region.height * 32
  return (
    <div className="map-lighting" aria-hidden="true" ref={ref}>
      <canvas width={lightW} height={lightH} className="moon-color" />
      <canvas width={lightW} height={lightH} className="moon-shade" />
      <canvas width={lightW} height={lightH} className="moon-bloom" />
      {habitat.length > 0 && (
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
})

