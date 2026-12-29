import { clamp, glow, line, shard, spark, TAU, type MoveFrame } from './move-effects-core'
import { drawWaterMove } from './vfx/waterMove'
import { mote, Mote } from './vfx/materials'

export const rangedGroups = {
  fissure: 'earthquake bulldoze earthpower precipiceblades stompingtantrum stoneedge eruption dig fissure landswrath rocktomb thousandwaves',
  avalanche: 'avalanche iciclecrash mountaingale rockslide diamondstorm dracometeor waterspout makeitrain thousandarrows judgment',
  lightning: 'thunderbolt boltstrike discharge electrodrift electroweb electroshot freezeshock overdrive risingvoltage shockwave thunder thundercage thunderclap thundershock voltswitch',
  inferno: 'flamethrower overheat ember blueflare burnup heatwave burningjealousy dragonbreath fierydance flameburst iceburn incinerate inferno lavaplume mysticalfire sacredfire torchsong',
  detonate: 'selfdestruct explosion mindblown shelltrap fireblast fusionflare searingshot',
  comet: 'sludgebomb energyball shadowball moonblast terablast focusblast aurasphere powergem pollenpuff hiddenpower seedbomb gravapple gunkshot electroball finalgambit fling flowertrick mistball naturalgift octazooka present pyroball rockthrow rockwrecker seedflare smackdown syrupbomb weatherball zapcannon',
  stream: 'scald hydropump brine chillingwater steameruption acidspray acid belch appleacid mudshot frostbreath hydrosteam mudslap shellsidearm sludge snipeshot strangesteam venoshock watergun',
  beam: 'icebeam aurorabeam chargebeam steelbeam signalbeam chloroblast flashcannon moongeistbeam fleurcannon armorcannon aeroblast dragonpulse coreenforcer dragonenergy dynamaxcannon ficklebeam freezingglare hyperbeam luminacrash lusterpurge photongeyser prismaticlaser psybeam roaroftime solarbeam technoblast twinbeam',
  triad: 'triattack',
  sonic: 'hypervoice bugbuzz snore uproar alluringvoice synchronoise boomburst chatter sparklingaria echoedvoice snarl round disarmingvoice clangingscales eeriespell relicsong',
  spiral: 'hurricane gust ominouswind fairywind icywind bleakwindstorm blizzard clearsmog firespin glaciate leaftornado magmastorm powdersnow sandsearstorm sandtomb silverwind smog springtidestorm twister whirlpool wildboltstorm sheercold',
  surge: 'surf wavecrash waterfall muddywater sludgewave',
  spray: 'bubblebeam bubble leafstorm petaldance petalblizzard barbbarrage attackorder ancientpower strugglebug bulletseed dragondarts furyattack iceshard iciclespear infestation leafage magicalleaf metalburst payday pinmissile razorleaf rockblast saltcure scaleshot swift triplearrows twineedle watershuriken',
  rift: 'aircutter airslash spacialrend secretsword esperwing tachyoncutter',
  siphon: 'gigadrain dreameater drainingkiss absorb matchagotcha megadrain oblivionwing paraboliccharge',
  mind: 'psychic futuresight confusion psyshock expandingforce extrasensory hex bittermalice grassknot hyperspacehole infernalparade malignantchain mirrorcoat mysticalpower naturesmadness nightshade psystrike psychoboost ruination storedpower wringout',
  pulse: 'darkpulse nightdaze fierywrath dazzlinggleam revelationdance doomdesire freezedry orderup originpulse spitup spiritshackle terastarstorm terrainpulse vacuumwave waterpulse',
}

const { sin, cos, PI } = Math
const prism = ['#ff5247', '#66eeff', '#ffe633']

function orb(f: MoveFrame, x: number, y: number, r: number) {
  const { ctx, id, color, light, dark, t } = f
  const shadow = id === 'shadowball' || id === 'nightdaze'
  glow(ctx, x, y, r * 2.2, color, 0.86)
  const fill = ctx.createRadialGradient(x - r * 0.2, y - r * 0.25, 0, x, y, r)
  fill.addColorStop(0, shadow ? '#110423' : '#ffffff')
  fill.addColorStop(0.54, shadow ? dark : light)
  fill.addColorStop(0.93, color)
  fill.addColorStop(1, shadow ? light : dark)
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.fill()
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3 + t * 11
    ctx.beginPath()
    ctx.ellipse(x, y, r * 1.25, r * 0.9, a, -1.4, 0.38)
    ctx.lineWidth = 1.8
    ctx.strokeStyle = i === 1 ? dark : light
    ctx.stroke()
    spark(ctx, x + cos(a) * r * 1.24, y + sin(a) * r * 1.24, 5, light)
  }
}

function bolt(f: MoveFrame, x: number, y: number, u: number, v: number, seed: number, width: number) {
  const { ctx, t, rand, color, light, dark } = f
  const length = Math.hypot(u - x, v - y)
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(Math.atan2(v - y, u - x))
  ctx.beginPath()
  ctx.moveTo(0, 0)
  for (let i = 1; i <= 12; i++) {
    const offset = (rand(seed * 13 + i + 91 * Math.floor(t * 21)) - 0.5) * sin(i * PI / 12)
    ctx.lineTo(i * length / 12, offset * Math.min(49, length * 0.44))
  }
  for (const [size, paint] of [[5, dark + '38'], [2.3, color], [0.84, light], [0.34, '#ffffff']] as const) {
    ctx.lineWidth = width * size
    ctx.strokeStyle = paint
    ctx.stroke()
  }
  ctx.restore()
}

function terrain(f: MoveFrame) {
  const { ctx, id, kind, p, t, age, rand, color, light, dark, distance, angle } = f
  const fall = Math.max(0, age)
  const side = cos(angle) > 0 ? 1 : -1
  ctx.translate(distance, 0)
  ctx.rotate(-angle)
  if (kind === 'avalanche') {
    const meteor = id === 'dracometeor'
    for (let i = 0; i < 11; i++) {
      const u = clamp((p - 0.25 + fall * 2.3 - rand(i) * 0.41) / 0.75)
      if (!u || u === 1) continue
      const x = (rand(i + 33) - 0.5) * 104 - side * (1 - u) * (meteor ? 128 : 48)
      const y = (u ** 1.5 - 1) * 176 + (rand(i + 21) - 0.5) * 56
      const w = 9 + rand(i + 40) * 11
      const dx = -side * (meteor ? 40 : 16)
      line(ctx, x, y, x + dx, y - 54, w, color, 0.34)
      glow(ctx, x, y, w * 2.2, meteor ? '#ff6a1c' : color)
      if (meteor) orb(f, x, y, w * 0.8)
      else shard(ctx, x, y, PI / 2 + dx / 61, id === 'rockslide' ? w * 1.38 : w * 2.7, w, dark, light)
    }
    return
  }
  const cracks = id === 'earthquake' || id === 'bulldoze' || id === 'stompingtantrum'
  const depth = id === 'precipiceblades' || id === 'stoneedge' ? 96 : 74
  let lastX = -distance * cos(angle), lastY = 46 - distance * sin(angle)
  for (let i = 1; i <= 14; i++) {
    const k = Math.min(1, i / 10)
    const elapsed = p + fall * 2.38 - k * 0.91 - Math.max(0, i - 10) * 0.056
    if (elapsed <= 0) break
    const u = clamp(elapsed * 4.5) * clamp((1.25 - elapsed) * 1.55)
    const x = (k - 1) * distance * cos(angle) + (rand(i + 11) - 0.5) * (i > 10 ? 97 : 17)
    const y = 46 + (k - 1) * distance * sin(angle) + (rand(i + 75) - 0.5) * 17
    const w = 9 + rand(i) * 14
    line(ctx, lastX, lastY, x, y, 6, dark, u)
    line(ctx, lastX, lastY, x, y, 1.7, light, u)
    lastX = x
    lastY = y
    if (!u) continue
    glow(ctx, x, y, w * 2, color, 0.76 * u)
    const h = (cracks ? 24 : depth) * u * (0.24 + k * 0.76) * (0.37 + rand(33 + i) * 0.74)
    if (id === 'eruption') {
      glow(ctx, x, y - h * 0.6, 28, color, u)
      glow(ctx, x, y - h, 19, light, u)
    } else {
      const tilt = side * (0.43 - rand(50 + i) * 0.85)
      shard(ctx, x, y - h * 0.39, -PI / 2 + tilt, h, w * 1.8, dark, color, u)
      shard(ctx, x + tilt * h * 0.21, y - h * 0.57, -PI / 2 + tilt, h * 0.63, w * 0.53, color, light, u)
    }
    glow(ctx, x, y - 2, w * 1.45, light, 0.59 * u)
    shard(ctx, x - w * elapsed, y - u * w * 2, t * 8 + i, w, w * 0.72, dark, color, u)
  }
}

// Local +X runs from the caster to the intended point of contact.
function fireStream(f: MoveFrame, head: number, age: number, side: number) {
  const { ctx, t, rand, distance, density, targetScale } = f
  const small = f.id === 'ember'
  const tail = clamp(age * 4.6)
  const spread = (u: number) => (7 + u * 27) * (1 + .09 * Math.min(2, density))
  const axis = (u: number) => side * sin(u * PI) * (sin(11 * u - t * 16) * 6 - 12)
  if (!small && head > tail) {
    for (const [width, tint] of [[1.15, '#ae1c11bb'], [.92, '#ff4a0d'], [.59, '#ff9e13'], [.28, '#fff89d']] as const) {
      ctx.beginPath()
      for (const s of [-1, 1]) for (let i = 0; i <= 48; i++) {
        const u = tail + (head - tail) * (s < 0 ? i : 48 - i) / 48
        const wave = u * 42 - t * 35 + s * 2 + width
        const w = spread(u) * width * (1 + .24 * sin(wave) + .1 * sin(wave * 3.2))
        const edge = Math.sqrt(clamp((head - u) * 16) * clamp((u - tail) * 18))
        ctx.lineTo(distance * u - Math.min(distance * (u - tail), w * (.8 + .6 * sin(wave))) * edge, axis(u) + s * w * edge)
      }
      ctx.fillStyle = tint
      ctx.fill()
    }
  }
  const count = (small ? 4 : 14) + Math.round((small ? 4 : 12) * density)
  for (let i = 0; i < count; i++) {
    const u = small ? head * (1 - .28 * rand(i)) + age * 3 : tail + (head - tail) * ((rand(i) + t * 2.3) % 1)
    if (u <= 0 || u >= 1 || head <= tail) continue
    const y = axis(u) + (rand(i + 43) - .5) * spread(u) * (small ? 1.45 : 2.5)
    const r = (small ? 6 : 11) + rand(82 + i) * (small ? 9 : 18)
    const x = u * distance
    mote(ctx, Mote.fire, x, y, r * 2.4, r * 4, .92, PI / 2 + .24 * sin(i + t * 11))
    if (!small && i % 2 === 0) {
      const lift = side * r * (1 + .9 * rand(i + 14))
      ctx.fillStyle = i % 4 ? '#ff6412ce' : '#ffe06cce'
      ctx.beginPath()
      ctx.moveTo(x + r * .4, y)
      ctx.quadraticCurveTo(x - r, y + lift * .18, x - r * 2.7, y - lift)
      ctx.quadraticCurveTo(x - r * .65, y - lift, x + r * .4, y)
      ctx.fill()
    } else if (small) {
      glow(ctx, x, y, 1.7 * r, '#ff5310', .93)
      line(ctx, Math.max(0, x - r * 1.7), y, x, y, r * .36, '#ffd449')
      spark(ctx, x, y, .57 * r, '#fffbe1')
    }
  }
  if (small || age <= 0) return
  const open = clamp(age / .31)
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const u = (i + 1) / 7 * Math.sqrt(open)
    const x = distance + targetScale * (u * 82 - 32)
    const y = s * targetScale * sin(u * 2.35) * 58 - side * 34 * u * u
    glow(ctx, x, y, 28 - 12 * u, '#ff5510', 1 - open)
    line(ctx, x - 14, y - 12 * s * cos(u * 2.35), x, y, 9 - 6 * u, '#ffcd35', 1 - open)
    mote(ctx, Mote.fire, x, y, 54 - 19 * u, 84 - 27 * u, 1 - open, PI / 2 + s * (1.5 - u * 2.35))
  }
}

export function drawRanged(f: MoveFrame) {
  const { ctx, id, kind, p, t, age, rand, color, light, dark, distance: d, angle } = f
  if (f.type === 'Water' && (kind === 'stream' || kind === 'surge' || id.startsWith('bubble'))) return drawWaterMove(f)
  const hit = age >= 0
  const a = Math.max(0, age)
  const travel = clamp((p - 0.22) / 0.78)
  const x = d * travel ** 1.25
  const arc = sin(travel * PI)
  const side = cos(angle) < 0 ? -1 : 1
  const fade = clamp(1 - a * 3.8)
  ctx.save()
  ctx.globalAlpha *= clamp(p * 5)
  if (kind === 'fissure' || kind === 'avalanche') {
    terrain(f)
  } else if (kind === 'lightning') {
    if (id === 'thunderbolt' || id === 'boltstrike' || id === 'thunder') {
      ctx.translate(d, 0)
      ctx.rotate(-angle)
      const y = -175 * (1 - travel)
      glow(ctx, 0, -91, 74, color, 0.6)
      if (fade) {
        ctx.globalAlpha *= fade
        bolt(f, 28, -192, 0, y, 1, 6)
        for (let i = 0; i < 4; i++) bolt(f, 6, y - 46, (i - 1.5) * 39, y + rand(i) * 30, i + 2, 1.75)
        glow(ctx, 0, y, 52, light)
      }
    } else if (fade) {
      ctx.globalAlpha *= fade
      for (let i = -2; i <= 2; i++) bolt(f, 0, 0, x, i * 21 * (id === 'electroweb' ? travel : arc), i + 3, i ? 1.6 : 4)
    }
  } else if (kind === 'beam' || kind === 'triad') {
    const wide = id.includes('cannon') || id === 'aeroblast'
    const size = wide ? 18 : 10
    const split = kind === 'triad' || id === 'aurorabeam'
    const start = d * (1 - fade)
    if (fade) {
      ctx.globalAlpha *= fade
      for (let i = -1; i <= 1; i++) {
        const paint = split ? prism[i + 1] : color
        ctx.beginPath()
        for (let j = 0; j <= 32; j++) {
          const u = j / 32
          const wave = sin(u * 17 - t * 32 + i) * (split ? 14 : 5)
          ctx.lineTo(start + u * (x - start), (wave + i * (split ? 22 : 8)) * sin(PI * u))
        }
        for (const [width, style] of [[size * 2, paint + '45'], [size * 0.86, paint], [size * 0.32, '#ffffff']] as const) {
          ctx.strokeStyle = style
          ctx.lineWidth = width
          ctx.stroke()
        }
      }
      glow(ctx, x, 0, 51, light)
      spark(ctx, x, 0, 36, '#ffffff')
    }
  } else if (id === 'ember' || id === 'flamethrower') {
    fireStream(f, travel ** 1.25, a, side)
  } else if (kind === 'inferno' || kind === 'stream') {
    const fire = kind === 'inferno'
    const wave = id === 'heatwave' || id === 'acidspray'
    for (let i = 0; i < 64; i++) {
      const u = clamp(travel + a * 3.8 - i / 64 * 0.88)
      if (!u || u === 1) continue
      const w = (wave ? 62 : fire ? 30 : 17) * u
      const h = w * (rand(i) * 2 - 1) + sin(i * 0.34 + t * 19) * 6
      const r = (6 + rand(i + 70) * 16) * (0.42 + u)
      const dx = d * u ** 1.25
      const dy = h - side * (fire ? 12 * u : sin(u * PI) * 18)
      if (fire) {
        glow(ctx, dx, dy, r * 1.6, dark, 0.62)
        glow(ctx, dx, dy, r, color)
        glow(ctx, dx, dy, r * 0.57, light)
      } else {
        line(ctx, dx, dy, dx - r, dy + 2, r * 0.72, dark, 0.68)
        line(ctx, dx, dy, dx - r, dy + 2, r * 0.57, color)
        line(ctx, dx, dy - 2, dx - r, dy, r * 0.18, light)
      }
    }
  } else if (kind === 'sonic' || kind === 'pulse' || kind === 'surge') {
    const surf = kind === 'surge'
    const music = /voice|aria|round|chatter/.test(id)
    const n = id === 'boomburst' ? 7 : 5
    for (let i = 0; i < n; i++) {
      const u = travel + a * 2.6 - i * 0.15
      if (u <= 0 || u > 1.15) continue
      const r = 13 + u * (surf ? 56 : 42)
      ctx.save()
      ctx.translate(d * u, 0)
      ctx.globalAlpha *= clamp((1.15 - u) * 5)
      if (surf) {
        ctx.rotate(-angle)
        for (let j = 0; j < 14; j++) {
          const h = j / 13
          const dx = side * (sin(h * 4.8) * r * 0.49 + h * 26)
          const dy = 42 - h * r * 1.5
          line(ctx, dx, dy, dx - side * 32, dy, 22, color, 0.72)
          glow(ctx, dx, dy, 16, h > 0.69 ? light : dark, 0.74)
          spark(ctx, dx + side * rand(j) * 20, dy - 12, 6, light)
        }
      } else {
        ctx.beginPath()
        ctx.ellipse(0, 0, r * 0.51, r, 0, -1.75, 1.75)
        for (const [width, paint] of [[12, dark + '79'], [7, color], [2, light]] as const) {
          ctx.lineWidth = width
          ctx.strokeStyle = paint
          ctx.stroke()
        }
        if (music) {
          ctx.translate(0, r * (i % 2 ? -0.63 : 0.75))
          ctx.rotate(-angle + 0.23)
          line(ctx, -4, 0, 0, 0, 9, light)
          line(ctx, 3, 0, 3, -17, 3, light)
          line(ctx, 3, -17, 10, -14, 4, light)
        } else if (kind === 'pulse') {
          for (let j = -2; j <= 2; j++) spark(ctx, r * 0.51 * cos(j * 0.72), r * sin(j * 0.72), 12, light)
        }
      }
      ctx.restore()
    }
  } else if (kind === 'spray' || kind === 'spiral') {
    const wind = kind === 'spiral'
    const bubbles = id.startsWith('bubble')
    const leaves = /leaf|petal/.test(id)
    const count = wind || leaves ? 36 : 18
    for (let i = 0; i < count; i++) {
      const u = travel + a * 2.9 - rand(i) * 0.83
      if (u < 0 || u >= 1.14) continue
      const phase = t * 13 + TAU * rand(i + 49)
      const w = 5 + rand(i + 93) * 9
      const r = (wind ? 66 : 39) * sin(PI * u * 0.8)
      const dx = d * u
      const dy = r * sin(phase)
      ctx.save()
      ctx.globalAlpha *= clamp((1.14 - u) * 7) * (0.76 + 0.24 * cos(phase))
      if (wind || bubbles) {
        const radius = wind ? r * 0.85 : w
        glow(ctx, dx, dy, radius * 1.35, color, wind ? 0.23 : 0.58)
        ctx.beginPath()
        ctx.ellipse(dx, dy, radius, wind ? radius * 0.22 : radius, wind ? -angle : 0, phase, phase + (wind ? 2.9 : TAU))
        ctx.lineWidth = 2
        ctx.strokeStyle = light
        ctx.stroke()
        if (bubbles) spark(ctx, dx - w * 0.4, dy - w * 0.45, w * 0.49, '#ffffff')
        if (id === 'blizzard') shard(ctx, dx, dy, phase, w * 2, 5, color, light)
      } else {
        const petal = id.startsWith('petal')
        const rock = id === 'ancientpower'
        shard(ctx, dx, dy, id === 'barbbarrage' ? 0 : phase, w * 2.4, rock ? w * 1.65 : w, petal ? '#fd64bf' : dark, petal ? '#ffe0fa' : light)
        if (id === 'attackorder' || id === 'strugglebug') {
          for (const s of [-1, 1]) shard(ctx, dx - 5, dy + 6 * s, -s * 0.76, w, 6, color, light)
        }
      }
      ctx.restore()
    }
  } else if (kind === 'rift' || kind === 'mind' || kind === 'siphon') {
    const cut = kind === 'rift'
    const drain = kind === 'siphon'
    const count = cut ? (id === 'aircutter' ? 3 : 1) : 17
    for (let i = 0; i < count; i++) {
      const phase = t * 9 + TAU * i / count
      const u = drain && hit ? 1 - clamp(a * 2.6 - rand(i) * 0.5) : travel
      const r = (drain ? 26 : 52) * (0.32 + u * 0.68) * (1 + a * 1.1)
      const dx = u * d + (cut ? 0 : cos(phase) * r * 0.64)
      const dy = cut ? (i - (count - 1) / 2) * 29 : r * sin(phase)
      if (cut) {
        ctx.save()
        ctx.translate(dx, dy)
        ctx.rotate(-0.68 + i * 0.5 + a * 2)
        ctx.globalAlpha *= fade
        const h = 45 + a * 150
        ctx.beginPath()
        ctx.moveTo(-24, -h)
        ctx.quadraticCurveTo(32, 0, -24, h)
        ctx.quadraticCurveTo(64, 0, -24, -h)
        ctx.fillStyle = color
        ctx.fill()
        ctx.lineWidth = 2.5
        ctx.strokeStyle = light
        ctx.stroke()
        ctx.restore()
      } else {
        glow(ctx, dx, dy, 18, color, 0.83)
        if (drain) spark(ctx, dx, dy, 10, light)
        else shard(ctx, dx, dy, phase + 1.57, r * 0.68, 7, dark, light)
      }
    }
    if (id === 'futuresight' || id === 'hex') {
      ctx.translate(x, 0)
      ctx.rotate(-angle)
      ctx.fillStyle = dark
      ctx.beginPath()
      ctx.ellipse(0, -31, 29, 14, 0, 0, TAU)
      ctx.fill()
      shard(ctx, 0, -31, PI / 2, 26, 13, color, light)
    }
  } else {
    const bomb = kind === 'detonate'
    const lob = /bomb|gravapple|gunkshot|moonblast|mindblown/.test(id)
    const h = lob ? -side * 59 * arc : 0
    const r = (bomb ? 30 : 23) * (0.23 + clamp(p * 3) * 0.77)
    if (fade) {
      ctx.globalAlpha *= fade
      for (let i = 12; i > 0; i--) {
        const u = Math.max(0, travel - i * 0.026)
        const y = (lob ? -side * 59 * sin(u * PI) : 0) + sin(t * 24 + i) * 4
        glow(ctx, d * u ** 1.25, y, r * (1.35 - i / 13), i > 6 ? dark : color, 1 - i / 13)
      }
      if (id === 'powergem' || id === 'terablast') {
        for (let i = 0; i < 6; i++) shard(ctx, x, h, i * PI / 3 + t * 3, 54, 26, color, light)
      } else orb(f, x, h, r)
      if (bomb) {
        ctx.translate(x, h)
        ctx.rotate(-angle)
        for (let j = 0; j < (id === 'fireblast' ? 5 : 12); j++) {
          const theta = id === 'fireblast' ? [-1.57, -0.25, 0.93, 2.21, 3.39][j] : j * TAU / 12 + t
          const len = 33 + 25 * travel + 180 * a
          for (let k = 1; k <= 5; k++) {
            const y = len * k / 5
            glow(ctx, cos(theta) * y, sin(theta) * y, 21 - k, color)
            glow(ctx, cos(theta) * y, sin(theta) * y, 12 - k, light)
          }
        }
      }
    }
  }
  ctx.restore()
}
