import { ease, lightTools, noise, tau, unit } from './ceremonyArt'

export const LIGHTS_MS = 2900
const arrival = LIGHTS_MS / 1000
const pairs = [1, 1, 2, 3, 4]
const accents = ['#eefaff', '#adff87', '#53faff', '#ff82eb', '#67fff4']

// Gökten inen ışık: tek bir sütun, simetrik akışlar ve düzenli zerreler.
export function drawSkyLights(c: CanvasRenderingContext2D, time: number, spread: number,
  rank: number, light: string, glow: string, crystal = false) {
  const fade = 1 - ease((time - arrival) / .94)
  if (!fade) return
  const { bloom, star } = lightTools(c)
  const matrix = c.getTransform()
  const top = -matrix.f / matrix.d
  const height = 97 - top
  const accent = crystal ? '#c9a6ff' : accents[rank - 1]
  const span = Math.min(spread * .82, 94 + rank * 22)
  const sky = ease(time / .5) * fade
  const gather = ease((time - 1.5) / 1.4)
  c.save()
  c.fillStyle = '#020822'
  c.globalAlpha = .34 * fade
  c.fillRect(-spread, top - 2, spread * 2, c.canvas.height / matrix.d + 4)
  c.globalCompositeOperation = 'lighter'

  // 1) Yukarıda genişleyip mühürde daralan temiz ışık sütunu.
  const shaftTop = span * .62, shaftBottom = span * .3
  const shaft = c.createLinearGradient(0, top, 0, 97)
  shaft.addColorStop(0, light + '00')
  shaft.addColorStop(.2, light + '3d')
  shaft.addColorStop(.72, glow + '38')
  shaft.addColorStop(1, glow + '00')
  c.fillStyle = shaft
  c.globalAlpha = sky
  c.beginPath()
  c.moveTo(-shaftTop, top)
  c.lineTo(shaftTop, top)
  c.lineTo(shaftBottom, 97)
  c.lineTo(-shaftBottom, 97)
  c.closePath()
  c.fill()
  const core = c.createLinearGradient(0, top, 0, 97)
  core.addColorStop(0, '#ffffff00')
  core.addColorStop(.24, '#ffffff5c')
  core.addColorStop(.8, light + '66')
  core.addColorStop(1, light + '00')
  c.fillStyle = core
  c.globalAlpha = sky * (.72 + .18 * Math.sin(time * 3))
  c.beginPath()
  c.moveTo(-span * .16, top)
  c.lineTo(span * .16, top)
  c.lineTo(span * .07, 97)
  c.lineTo(-span * .07, 97)
  c.closePath()
  c.fill()
  bloom(0, top, span * 1.3, height * .7, glow, sky * (crystal ? .42 : .3))
  bloom(0, top, span * .8, 30, light, sky * (crystal ? .5 : .38))
  if (crystal) {
    bloom(0, top, span * 1.5, height * .8, '#6a4dff', sky * .26)
    bloom(0, top, span * .95, 38, '#7fe4ff', sky * .28)
  }

  // 2) Sütun boyunca eşit aralıklı sütunlarda düşen ışık zerreleri.
  const columns = 7 + rank
  for (let col = 0; col < columns; col++) {
    const u = col / (columns - 1) * 2 - 1
    const depth = .35 + .65 * noise(col + 41)
    const baseX = u * span * .78
    const count = 3 + (col % 2)
    for (let j = 0; j < count; j++) {
      const p = (j / count + time * (.26 + .16 * depth) + noise(col * 7 + j) * .12) % 1
      const x = baseX * (1 - p * .45)
      const y = top + p * height
      const a = Math.sin(Math.PI * p) * sky * (.25 + .5 * depth)
      c.fillStyle = j % 2 ? light : accent
      c.globalAlpha = a
      c.fillRect(x - .6, y, 1.2, 3 + depth * 5)
      if (j === 0) bloom(x, y, 5 + 4 * depth, 9 + 6 * depth, light, a * .5)
    }
  }
  if (crystal) {
    // Kristal: sütun boyunca düşen az sayıda kristal kırıntısı.
    for (let col = 0; col < 6; col++) {
      const u = col / 5 * 2 - 1
      const p = (noise(col + 71) + time * .34) % 1
      const x = u * span * .6 * (1 - p * .5)
      const y = top + p * height
      const twinkle = .5 + .5 * Math.sin(col * 2.3 + time * 4)
      c.save()
      c.translate(x, y)
      c.rotate(time * 1.1 + col)
      c.scale(.65 + .4 * twinkle, 1)
      c.globalAlpha = sky * Math.sin(Math.PI * p) * (.4 + .4 * twinkle)
      c.fillStyle = col % 2 ? '#8fe6ff' : '#d7a8ff'
      const s = 3 + 2 * noise(col + 3)
      c.beginPath()
      c.moveTo(0, -s); c.lineTo(s * .55, 0); c.lineTo(0, s); c.lineTo(-s * .55, 0); c.closePath()
      c.fill()
      c.restore()
    }
  }

  // 3) Simetrik akışlar: çiftler aynı anda iner, ortadaki tek sütun tam varışta mühre oturur.
  const pairCount = pairs[rank - 1]
  const total = pairCount * 2 + 1
  for (let i = 0; i < total; i++) {
    const center = i === total - 1
    const k = Math.floor(i / 2)
    const side = i % 2 ? 1 : -1
    const start = center ? arrival - 1.32 : .12 + k / pairCount * 1.05 + (side > 0 ? .12 : 0)
    const flight = center ? 1.32 : 1.12 + .18 * noise(k + 3)
    const progress = (time - start) / flight
    if (progress <= 0) continue
    const hit = time - start - flight
    const head = ease(progress)
    const tail = ease((hit - .3) / 1.15)
    if (tail === 1) continue
    const origin = center ? 0 : side * span * (.8 - .52 * (pairCount === 1 ? 0 : k / (pairCount - 1)))
    const target = origin * .16 * (1 - gather)
    const tint = center ? light : k % 2 ? accent : light
    const halo = tint === accent ? accent : glow
    const strength = fade * ease(progress * 6) * (1 - tail)
    const width = (center ? 2.1 : 1.15) * (2.2 + rank * .42)
    const amp = center ? 0 : 8 + rank * 3.5
    const phase = k * 1.3 + (side > 0 ? .8 : 0) - time * 1.9
    const path = (p: number) => {
      const sway = Math.sin(p * Math.PI * 2 + phase) * amp * Math.sin(p * Math.PI)
      return target + (origin - target) * (1 - ease(p)) + sway
    }
    const end = top + height * head
    const trail = c.createLinearGradient(0, top + tail * height, 0, end)
    trail.addColorStop(0, halo + '00')
    trail.addColorStop(.3, halo + '99')
    trail.addColorStop(.8, tint)
    trail.addColorStop(1, '#ffffff')
    const samples = 40
    const xs: number[] = [], ys: number[] = [], widths: number[] = []
    for (let j = 0; j <= samples; j++) {
      const f = j / samples
      const p = tail + f * (head - tail)
      xs.push(path(p))
      ys.push(top + height * p)
      widths.push(width * (.8 + .2 * Math.cos(phase + 9 * p)) * (1.3 - .85 * f) * unit((1 - f) * 10))
    }
    const ribbon = (size: number, alpha: number) => {
      c.beginPath()
      for (let j = 0; j <= samples; j++) c.lineTo(xs[j] + widths[j] * size, ys[j])
      for (let j = samples; j >= 0; j--) c.lineTo(xs[j] - widths[j] * size, ys[j])
      c.fillStyle = trail
      c.globalAlpha = strength * alpha
      c.fill()
    }
    ribbon(3.6, .05)
    ribbon(1.7, .13)
    ribbon(.62, .42)
    ribbon(.2, .78)
    ribbon(.075, .95)
    const x = path(head)
    const tip = strength * (1 - .85 * ease(hit / .3))
    bloom(x, end, 44, 44, halo, tip * .5)
    bloom(x, end, width * 1.1, 15, tint, tip * .85)
    c.fillStyle = '#ffffff'
    c.globalAlpha = tip
    star(x, end, 3.2 + rank * .5)
    for (let j = 0; j < 6; j++) {
      const p = tail + (head - tail) * ((j + .5) / 6)
      c.fillStyle = j % 2 ? '#ffffff' : tint
      c.globalAlpha = strength * .7 * Math.sin(Math.PI * (j + .5) / 6)
      c.fillRect(path(p) - .7, top + height * p, 1.4, 2.4)
    }
    if (hit <= 0) continue
    const splash = unit(hit / .8)
    const radius = (center ? 150 : 72) * (1 - (1 - splash) ** 3)
    const pulse = fade * (1 - splash)
    bloom(target, 97, center ? 120 : 80, 10, tint, pulse * .5)
    c.strokeStyle = tint
    c.globalAlpha = pulse * .8
    c.lineWidth = 1 + pulse
    c.beginPath()
    c.ellipse(target, 97, radius, radius * .15, 0, 0, tau)
    c.stroke()
    c.globalAlpha = pulse * .4
    c.beginPath()
    c.ellipse(target, 97, radius * .62, radius * .62 * .15, 0, 0, tau)
    c.stroke()
    for (let j = 0; j < 8; j++) {
      const a = j * tau / 8 + .3
      const r = radius * (.55 + .35 * noise(j + k * 9))
      c.fillStyle = j % 2 ? tint : '#ffffff'
      c.globalAlpha = pulse * .9
      star(target + Math.cos(a) * r, 97 + Math.sin(a) * r * .15 - splash * (1 - splash) * 60, 2.4 * pulse)
    }
  }
  const power = ease((time - .9) / 1.9) * fade
  bloom(0, 97, 168, 24, glow, power * .38)
  bloom(0, 97, 104, 8, light, power * .36)
  bloom(0, 97, 120, 110, light, power * .14)
  c.restore()
}
