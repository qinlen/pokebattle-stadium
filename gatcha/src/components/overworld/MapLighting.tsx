import { memo, useLayoutEffect, useRef } from 'react'
import type { WorldRegion } from '../../types/rpg'

// Each light is anchored to the artwork in percentages, including the stretched shorelines.
type Light = [x: number, y: number, width: number, height: number, color: string]
const ice = '#62caff', violet = '#b066ff', amber = '#ffac50', fire = '#ff571b'
const lights: Record<string, Light[]> = {
  'verdant-meadow': [[29, 82, 28, 15, '#33dbea'], [12, 80, 8, 9, ice], [30, 71, 6, 4, ice]],
  'azure-coast': [[68, 9, 11, 18, ice], [73, 38, 20, 15, '#2cefeb'], [77, 68, 15, 21, ice],
    [69, 87, 16, 11, '#39e3ff'], [23, 90, 10, 6, ice]],
  'obsidian-mines': [[62, 14, 15, 12, violet], [78, 11, 9, 8, ice], [97, 12, 7, 7, violet],
    [58, 35, 17, 25, '#20dbed'], [45, 37, 7, 6, violet], [72, 38, 9, 7, violet],
    [96, 38, 10, 10, violet], [10, 49, 13, 11, ice], [24, 56, 13, 11, violet],
    [71, 52, 10, 8, violet], [11, 75, 16, 15, violet], [32, 81, 8, 6, violet],
    [65, 77, 13, 10, ice], [94, 66, 9, 7, ice], [78, 96, 14, 12, violet], [19, 20, 15, 9, amber]],
  'crimson-caldera': [[46, 30, 10, 9, '#fb2440'], [11, 70, 9, 8, '#fb2440'],
    [85, 58, 12, 9, ice], [50, 43, 82, 11, fire], [91, 74, 27, 8, fire],
    [63, 81, 19, 9, fire], [48, 94, 13, 15, fire]],
  'aether-ruins': [[48, 26, 13, 11, violet], [90, 44, 12, 8, violet], [16, 80, 10, 9, violet],
    [86, 84, 11, 9, violet], [85, 27, 9, 10, ice], [89, 66, 14, 16, ice],
    [57, 67, 13, 5, ice], [52, 41, 16, 7, '#ffcf8b']],
  'apex-sanctum': [[79, 31, 13, 10, violet], [16, 69, 12, 10, violet], [88, 79, 10, 8, violet],
    [37, 92, 8, 7, violet], [86, 50, 9, 16, ice], [50, 15, 36, 12, '#ffc872']],
}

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

  const sky = color.createLinearGradient(0, 0, width, height)
  sky.addColorStop(0, '#36429f')
  sky.addColorStop(.36, region.order < 3 ? '#116f86' : '#424994')
  sky.addColorStop(.67, region.order < 3 ? '#175f9c' : '#5b48a1')
  sky.addColorStop(1, '#50318d')
  color.globalCompositeOperation = 'source-over'
  color.fillStyle = sky
  color.fillRect(0, 0, width, height)
  if (region.order < 3) {
    pool(color, width * .54, height * .22, width * .29, height * .33, '#068d76', .8)
    pool(color, width * .19, height * .72, width * .24, height * .23, '#10708b', .65)
  }
  color.globalCompositeOperation = 'destination-out'
  shade.fillStyle = '#4a639f'
  shade.fillRect(0, 0, width, height)
  bloom.clearRect(0, 0, width, height)
  pool(shade, width * .63, height * .32, width * .67, height * .72, '#91bbff', .74)
  pool(shade, width * .28, height * .83, width * .52, height * .42, '#87b6fa', .62)

  const illuminate = (x: number, y: number, rx: number, ry: number, hue: string) => {
    pool(color, x, y, rx, ry, '#ffffff', 1)
    pool(shade, x, y, rx, ry, '#ffffff', 1)
    pool(bloom, x, y, rx * 1.12, ry * 1.12, hue, .36)
  }
  for (const [x, y, w, h, hue] of lights[region.id] ?? []) {
    illuminate(x * width / 100, y * height / 100, w * width / 100, h * height / 100, hue)
  }
  if (region.id === 'crimson-caldera') {
    for (const [x, y] of [[6,43],[26,43],[67,43],[89,43],[61,81],[51,89]]) {
      illuminate(x * width / 100, y * height / 100, width * .24, height * .087, fire)
    }
  }
  if (region.id === 'apex-sanctum') {
    for (const x of [.26, .74]) illuminate(x * width, .128 * height, width * .14, height * .06, amber)
  }
  const unit = width / region.width
  region.tiles.forEach((row, y) => row.forEach((tile, x) => {
    if (tile === 'heal' || tile === 'shop') {
      const cell = (region.order === 1 ? 0 : region.order === 2 ? 2 : region.order <= 4 ? 4 : 6) + Number(tile === 'shop')
      const cx = (x - .02) * unit, base = (y + .87) * unit
      const span = 2.42 * unit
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
      const gate = tile === 'portal'
      illuminate((x + (gate ? .6 : .52)) * unit, (y + .36) * unit, 1.56 * unit, 1.43 * unit, gate ? violet : amber)
    }
  }))
}

export const MapLighting = memo(function MapLighting({ region }: { region: WorldRegion }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (ref.current) renderLighting(ref.current, region)
  }, [region])
  return (
    <div className="map-lighting" aria-hidden="true" ref={ref}>
      <canvas width="480" height="600" className="moon-color" />
      <canvas width="480" height="600" className="moon-shade" />
      <canvas width="480" height="600" className="moon-bloom" />
      {region.order <= 2 && (
        <span className="night-sparks">
          {Array.from({ length: 34 }, (_, i) => (
            <i key={i} style={{
              left: `${5 + (i * 47.31) % 90}%`,
              top: `${6 + (i * 83.62) % 88}%`,
              width: 1.4 + i % 3, height: 1.4 + i % 3,
              animationDelay: `-${(i * 3.74) % 6}s`, animationDuration: `${3.8 + i % 4}s`,
            }} />
          ))}
        </span>
      )}
    </div>
  )
})

