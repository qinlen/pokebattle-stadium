import type { WeatherBiome } from '../../types/battle'
import type { WorldRegion } from '../../types/rpg'
import { isBalancedPerf } from '../../utils/vfxQuality'
import { fract, mote, Mote, smooth, tau, veil, Veil, type Brush } from './materials'

export interface Sky {
  biomeId: string
  weather: WeatherBiome
  night: number
  region?: WorldRegion
}

const seeds = Array.from({ length: 520 }, (_, i) => ({
  u: fract(i * .754877666 + .53), v: fract(i * .56984029 + .13),
  z: fract(Math.sin(i * 17.467) * 19947.7), p: fract(Math.sin(i * 13.13) * 51947.5),
}))

function rain(c: Brush, sky: Sky, w: number, h: number, t: number, scale: number, ox: number, oy: number, tile: number) {
  const { region } = sky
  const shear = .23 + .055 * Math.sin(t * 1.75) + .026 * Math.cos(t * 3.6)
  const densityScale = isBalancedPerf() ? 0.6 : 1
  const number = Math.min(seeds.length, Math.round(((region ? 80 : 110) + w * h / 3390) * densityScale))
  const width = w + .43 * h
  const periodY = region ? h * 1.91 + 100 : h + 60
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < number; i++) {
    const { u, v, z, p } = seeds[i]
    const speed = 1.21 + z * .9
    const cycle = t * speed + p
    const tick = Math.floor(cycle)
    const f = fract(cycle)
    const air = .68 + .1 * z
    const endY = region ? fract(v + tick * .431 - oy / periodY) * periodY - 40 : h * .58 + v * .442 * h
    const endX = fract(u + tick * .618034 - ox / width) * width - .36 * h
    const depth = .22 + .78 * z
    if (f < air) {
      const flight = 1 - f / air
      const gap = flight * (region ? .91 * h : h * .76 + .24 * endY)
      const tilt = shear + (p - .5) * .13 + .025 * Math.sin(t * 2.4 + v * tau)
      const px = endX + gap * tilt
      const py = endY - gap
      const len = (13 + z * z * 54) * scale
      if (py < -len || py > h + len || px < -40 || px > w + 35) continue
      mote(c, Mote.rain, px, py, (4 + z * 6.8) * scale, len, (.17 + .47 * depth) * smooth(f * 15), tilt)
    } else {
      if (endX < -28 || endX > w + 28 || endY < -50 || endY > h + 50) continue
      const ground = region?.tiles[Math.floor((endY + oy) / tile)]?.[Math.floor((endX + ox) / tile)]
      if (ground === 'wall' || ground === 'heal' || ground === 'shop') continue
      const wet = ground === 'water'
      const age = (f - air) / (1 - air)
      const r = scale * (wet ? 50 : 15 + 22 * depth) * (.2 + .8 * Math.sqrt(age))
      if (age < .68) {
        mote(c, Mote.splash, endX, endY - .16 * r, r, r * (.65 + .48 * age), (1 - age / .68) * depth)
      }
      if (wet || !region || p < .3) {
        mote(c, Mote.ripple, endX, endY, r, r * (region ? .48 : .29), (1 - age) * (wet ? .95 : .54))
      }
    }
  }
  c.globalCompositeOperation = 'source-over'
}

// Rüzgâr dünya üzerinde ilerler. Kameranın hareketi yalnızca son izdüşümde uygulanır.
function landscapeLight(c: Brush, sky: Sky, w: number, h: number, t: number, ox: number, oy: number, tile: number) {
  const { weather, biomeId, night } = sky
  const storm = weather === 'rain'
  const mine = weather === 'sand'
  const fire = biomeId === 'crimson-caldera' && weather === 'sun'
  const apex = biomeId === 'apex-sanctum' && weather === 'clear'
  const sun = !fire && weather === 'sun'
  // Sıranın kimliği ve fazı yürüyüşten bağımsız. Yalnızca görünür komşular çizilir.
  const bands = (spacing: number, stride: number, speed: number, emit: (x: number, y: number, phase: number) => void) => {
    const first = Math.floor(oy / tile / stride) - 1
    const last = Math.ceil((oy + h) / tile / stride) + 1
    for (let j = first; j <= last; j++) {
      const phase = j * 4.91
      const offset = (j * .432 + .55) * spacing + speed * t * (.85 + .15 * Math.cos(phase))
      const start = Math.floor((ox / tile - offset) / spacing) - 1
      const end = Math.ceil(((ox + w) / tile - offset) / spacing) + 1
      for (let i = start; i <= end; i++) {
        const x = (spacing * i + offset) * tile - ox
        const y = (stride * (j + .4) + .4 * Math.cos(i * 5.06 + phase + .32 * t)) * tile - oy
        if (x < -7 * tile || x > w + 7 * tile || y < -6 * tile || y > h + 6 * tile) continue
        emit(x, y, phase + i * 2.32)
      }
    }
  }
  if (sun || apex || storm) {
    bands(10.7, 5.34, .25, (x, y, phase) => {
      veil(c, Veil.cloud, x, y, tile * 11.4, tile * 6.8, (storm ? .39 : .19) * (1 - night * .6), -.28 + .11 * Math.sin(phase))
    })
  }
  if ((sun || apex) && night < .93) {
    c.globalCompositeOperation = 'lighter'
    bands(5.38, 9.28, 0, (x, y, phase) => {
      const angle = .41 + .042 * Math.sin(t * .39 + phase)
      const alpha = (1 - night) ** 2 * (apex ? .74 : .48) * (.78 + .2 * Math.sin(t * .75 + phase))
      veil(c, Veil.sun, x, y, tile * 7.82, tile * 11.7, alpha, angle)
    })
    c.globalCompositeOperation = 'source-over'
  }
  if (weather === 'aether') {
    c.globalCompositeOperation = 'lighter'
    bands(12.3, 6.94, .09, (x, y, phase) => {
      veil(c, Veil.aurora, x, y - tile * 2.12, tile * 12.28, tile * 3.22, .234, -.17 + .08 * Math.sin(phase + t * .19))
    })
    c.globalCompositeOperation = 'source-over'
  }
  if (storm || mine || fire || apex) {
    if (mine) {
      // Yeraltı kristal madeni: gece yapay turuncu/bej katman yerine çok hafif, serin mağara hava akımı.
      const dayDust = .15 * (1 - night)
      const nightMist = .075 * night
      bands(13.5, 4.6, .36, (x, y, phase) => {
        const drift = Math.sin(phase + .28 * t)
        if (dayDust > .006) {
          veil(c, Veil.dust, x, y, tile * 10.5, tile * (3.2 + .5 * drift), dayDust * (.82 + .16 * drift), -.08 + .05 * drift)
        }
        if (nightMist > .006) {
          veil(c, Veil.mist, x, y, tile * 11.2, tile * (3.4 + .5 * drift), nightMist * (.82 + .16 * drift), -.06 + .04 * drift)
        }
      })
    } else {
      const fog = fire ? Veil.smoke : Veil.mist
      const wind = storm ? -.87 : .49
      const density = fire ? .38 : .25
      bands(11.5, 3.34, wind, (x, y, phase) => {
        const drift = Math.sin(phase + .41 * t)
        veil(c, fog, x, y, tile * 13, tile * (3.64 + .72 * drift), density * (.84 + .15 * drift), -.12 + .09 * drift)
      })
    }
  }
}

function sunlight(c: Brush, w: number, h: number, t: number, night: number, apex: boolean) {
  const daylight = (1 - night) ** 2
  if (daylight < .01) return
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 3; i++) {
    const swing = .035 * Math.sin(t * .39 + i * .6)
    const a = (1 - i) * .52 + swing
    const x = w * .46
    const y = .115 * h
    const length = h * 1.22
    veil(c, Veil.sun, x - .5 * length * Math.sin(a), y + .5 * length * Math.cos(a),
      Math.min(w * .85, length * .66), length, daylight * (apex ? .74 : .48) * (.78 + .2 * Math.sin(t * .75 + i * 3)), a)
  }
  c.globalCompositeOperation = 'source-over'
}

export function paintSky(c: Brush, sky: Sky, w: number, h: number, t: number, ox = 0, oy = 0, tile = 1) {
  const { biomeId, night, region, weather } = sky
  const storm = weather === 'rain'
  const mine = weather === 'sand'
  const ether = weather === 'aether'
  const fire = biomeId === 'crimson-caldera' && weather === 'sun'
  const apex = biomeId === 'apex-sanctum' && weather === 'clear'
  const sun = weather === 'sun' && !fire
  const scale = Math.max(.69, Math.min(1.5, Math.sqrt(w * h / 760000)))
  const gust = .7 * Math.sin(t * .59) + .24 * Math.sin(t * 2.15)
  c.save()
  if (region && (storm || ether || fire)) {
    c.fillStyle = storm ? '#0e365428' : ether ? '#5826970a' : '#a5461818'
    c.fillRect(0, 0, w, h)
  }
  if (region) landscapeLight(c, sky, w, h, t, ox, oy, tile)
  else if (sun || apex || storm) {
    for (let j = 0; j < 3; j++) {
      const x = fract(t * .023 + .36 * j + .27) * 2.1 * w - .55 * w
      veil(c, Veil.cloud, x, (.18 + j * .32 + gust * .09) * h, w * .96, h * .87, (storm ? .32 : .17) * (1 - night * .6), -.28)
    }
  }
  if (!region && (sun || apex)) sunlight(c, w, h, t, night, apex)
  if (!region && ether) {
    c.globalCompositeOperation = 'lighter'
    for (let j = 0; j < 2; j++) {
      const d = j ? -1 : 1
      veil(c, Veil.aurora, w * (.5 + d * .23 * Math.sin(.28 * t + j)),
        h * (.1 + j * .47 + .055 * Math.cos(t * .36 + j)), w * 1.35, h * .7, j ? .26 : .69, d * -.22)
    }
    c.globalCompositeOperation = 'source-over'
  }
  if (!region && (storm || ether || mine || fire || apex)) {
    const fog = storm || ether || apex ? Veil.mist : fire ? Veil.smoke : Veil.dust
    const rate = storm ? -.053 : mine ? .119 : .027
    for (let j = 0; j < 5; j++) {
      const q = fract(t * rate * (.62 + j * .134) + .236 * j)
      const x = (q * 2.14 - .57) * w
      const y = h * (.12 + (j % 3) * .39 + Math.sin(t * .61 + 5 * j) * .09)
      const density = mine ? .51 : fire ? .38 : .25
      veil(c, fog, x, y, w * 1.14, h * (.36 + .099 * (j % 3)),
        density * Math.sin(q * Math.PI) * (j % 3 === 1 ? .74 : 1), -.12 + gust * .1)
    }
  }
  if (storm) {
    // Damlalar ve sıçramalar aynı dünya noktasını kullanır.
    rain(c, sky, w, h, t, scale, ox, oy, tile)
  }
  const densityScale = isBalancedPerf() ? 0.55 : 1
  const count = Math.min(285, Math.round((32 + w * h / 14000) * (mine ? .62 : fire ? 1.4 : storm ? .22 : ether && region ? .45 : .93) * densityScale))
  for (let i = 0; i < count; i++) {
    const { u, v, z, p } = seeds[i]
    const k = t * (.65 + z * .89) + p * tau
    const cycle = fract(p + t * (.14 + z * .12))
    const fade = Math.sin(cycle * Math.PI)
    const size = scale * (.48 + 1.26 * z)
    if (mine) {
      // Yeraltı madeni: hızlı turuncu yaprak/çizgi yerine yavaş süzülen kristal ve mineral tozları.
      const driftX = (fract(u + t * (.016 + .028 * z) + gust * .014 - ox / (w * 1.16)) * 1.16 - .08) * w
      const driftY = (fract(v - t * (.008 + .018 * z) - oy / (h * 1.14) + .022 * Math.sin(k * .75)) * 1.14 - .07) * h
      if (driftX < -24 || driftX > w + 24 || driftY < -24 || driftY > h + 24) continue
      const opacity = (.26 + .22 * z) * fade * (1 - night * .18)
      const isCrystalSpeck = i % 3 === 0 || (night > .45 && i % 2 === 0)
      if (isCrystalSpeck) {
        const s = (5.5 + 4.5 * z) * size
        mote(c, i % 6 === 0 ? Mote.crystal : Mote.ice, driftX, driftY, s, s * (i % 6 === 0 ? 1.25 : 1), opacity, k * .22)
      } else {
        const s = (5 + 3.5 * z) * size
        mote(c, Mote.gold, driftX, driftY, s, s, opacity * (.78 - night * .35))
      }
      continue
    }
    if (sun && i % 5 === 0 && night < .95) {
      const x = (fract(u + t * (.031 + z * .045) + gust * .045 - ox / (w * 1.21)) * 1.21 - .105) * w
      const y = (fract(v + t * (.06 + z * .055) - oy / (h * 1.1)) * 1.1 - .05) * h + 22 * Math.cos(k)
      const lx = x + Math.cos(k * 1.8) * 25
      if (lx < -32 || lx > w + 32 || y < -32 || y > h + 32) continue
      const span = (9 + 6 * z) * size
      mote(c, i % 3 ? Mote.leaf : Mote.copper, lx, y,
        span, span * (.16 + .83 * Math.abs(Math.sin(2.4 * k))), (1 - night) * (.6 + .35 * z), k * .98 + Math.sin(k * 3) * .6)
      continue
    }
    const x = (fract(u + t * (.006 + .012 * z) + gust * .031 - ox / (w * 1.13)) * 1.13 - .065) * w + (fire ? 15 : 8) * Math.cos(2 * k)
    const y = (fract(v - t * (fire ? .112 + .179 * z : .017 + .042 * z) - oy / (h * 1.16)) * 1.16 - .08) * h
    if (x < -44 || x > w + 44 || y < -44 || y > h + 44) continue
    if (fire) {
      mote(c, Mote.fire, x, y, size * 22, size * 25, fade * .75)
      mote(c, i % 3 ? Mote.ember : Mote.coal, x, y, size * 7, size * (9 + z * 13), fade, .59 * Math.sin(k * 4))
    } else if (ether) {
      const light = region ? .69 : 1
      mote(c, i % 3 ? Mote.crystal : Mote.ice, x, y, 15 * size, size * 21, fade * .98 * light, k * .43)
      if (p > .7) mote(c, Mote.star, x, y, size * 38, size * 33, fade ** 14 * .85 * light, .39 * k)
    } else {
      const sparkle = fade ** 9 * (apex ? 1 : .79)
      mote(c, storm || night > .7 ? Mote.ice : Mote.gold, x, y, size * 13, size * 13, .84 * fade)
      if (i % 3 === 0 || apex) mote(c, Mote.star, x, y, size * 29, size * 26, sparkle, p * .42)
    }
  }
  c.restore()
}
