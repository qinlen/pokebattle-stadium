import { CAPTURE_MS as time, captureDuration, type VfxEvent } from '../../types/vfx'
import { ease, noise, tau, unit } from '../ceremonyArt'
import { glow, line, spark } from '../move-effects-core'
import { fract, mote, Mote, ray, Ray, veil, Veil } from './materials'

export function capturePose(ms: number, caught: boolean, w: number, h: number, size: number) {
  const r = Math.min(26, Math.max(13, Math.min(w*.048, h*.078)))
  const target = w*.75
  const ground = h*.7
  const hit = ground-size*.49
  const high = Math.max(r*1.9, hit-Math.max(r*2.55,size*.52))
  const floor = ground-r
  const flight = unit(ms/time.contact)
  const path = (p: number) => ({
    x: w*(.16+.59*p),
    y: h*.81*(1-p)+hit*p - h*1.43*p*(1-p),
  })
  const { x, y } = path(flight)
  const rebound = unit((ms-time.contact)/(time.rebound-time.contact))
  const lift = 1-(1-rebound)**2
  const reach = Math.min(w*.235,Math.max(r*4.25,size*.8))
  const drift = unit((ms-time.pull)/(time.land-time.pull))
  const ballX = x-reach*lift*(1-ease(drift))
  const absorb = ease((ms-time.pull)/(time.close-90-time.pull))
  const drop = unit((ms-time.close)/(time.land-time.close))
  const verdict = unit((ms-time.verdict)/(captureDuration(caught)-time.verdict))
  const release = caught ? 0 : ease((verdict-.055)/.53)
  const recoil = caught ? 0 : ease(verdict/.24)
  const open = ease((ms-time.rebound)/110)*(1-ease((ms-time.close+115)/115)) + (caught ? 0 : ease(verdict/.12))
  let tilt = 0, pulse = 0
  for (const start of time.shakes) {
    const p = unit((ms-start)/390)
    tilt += Math.sin(tau*p)*Math.sin(Math.PI*p)*1.13
    pulse += Math.sin(Math.PI*p)
  }
  const ballY = ms < time.contact ? y : hit + (high-hit)*lift + (floor-high)*drop*drop
  const exitHeight = Math.max(0,Math.min(hit-size*.5-6,Math.max(r*2.65,size*.38)))
  const scale = 1-absorb + (caught ? 0 : ease((verdict-.13)/.37)+.07*Math.sin(Math.PI*unit((verdict-.42)/.24)))
  const flash = 1-ease(verdict/(caught ? .24 : .18))
  const burst = caught ? 1-ease((verdict-.72)/.28) : 1-ease((verdict-.16)/.46)
  const ready = caught ? absorb === 1 && ms >= time.close : release === 1 && verdict >= .66
  const label = ready ? ease((verdict-(caught ? .035 : .66))/.08)*ease((1-verdict)/.12) : 0
  return {
    r, target, ground, hit, flight, path, absorb, verdict, release, open, pulse, scale, flash, burst, label,
    x: ballX+r*tilt - reach*recoil, y: ballY, angle: flight*tau*2 - lift*tau + tilt - recoil*.72,
    bodyX: (ballX-target)*absorb*(1-release),
    bodyY: (ballY-hit)*absorb*(1-release) - exitHeight*Math.sin(release*Math.PI),
    white: ease((ms-time.pull+50)/200)*(1-ease((verdict-.36)/.18)),
  }
}

export function drawBallBeam(ctx: CanvasRenderingContext2D, x: number, y: number, dx: number, dy: number,
  r: number, spread: number, beam: number, outward: boolean, elapsed: number) {
  const length = Math.hypot(dx, dy)
  const mouth = Math.max(spread, r * .38)
  const clock = elapsed / 1000
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(Math.atan2(dy, dx))
  ctx.globalAlpha *= beam
  const extent = length + mouth * .82
  ray(ctx, Ray.beam, extent * .49, 0, extent, mouth * 2.7, .92)
  ray(ctx, Ray.braid, length * .5, 0, length, mouth * 1.33, .56, .036 * Math.sin(clock * 18))
  glow(ctx, length, 0, mouth * 1.45, '#ff376d', .67)
  const phase = (outward ? -1 : 1) * clock * 12
  for (let j = 0; j < 3; j++) {
    const start = j * tau / 3 + phase
    for (let i = 0; i < 38; i++) {
      const u = (i + .5) / 38
      const a = start + u * 7.4
      const radius = r * .1 + u ** 1.52 * mouth * .96
      const y0 = radius * Math.sin(a)
      const tilt = Math.atan2(Math.cos(a) * radius * 7.4 + Math.sin(a) * mouth * 1.5 * Math.sqrt(u), length)
      const depth = .64 + .34 * Math.cos(a)
      mote(ctx, i % 7 === 0 ? Mote.star : Mote.flare, u * length, y0,
        r * .56 + length * .12, r * (.14 + .44 * depth), depth * (.43 + .55 * u), tilt)
    }
  }
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 42; i++) {
    const p = fract(noise(i) + clock * (1.42 + 1.57 * noise(i + 13)))
    const u = outward ? p : 1 - p
    const twist = i * 2.4 + u * 5 + .4 * phase
    const py = Math.sin(twist) * mouth * u * (1.47 - noise(i + 29))
    const light = Math.sin(p * Math.PI) * (.6 + .4 * Math.cos(twist))
    const size = r * (.27 + .62 * noise(i + 7))
    mote(ctx, Mote.star, length * u, py, size, size, light, twist)
  }
  ray(ctx, Ray.lens, length / 2, 0, length * 1.36, r * 1.47, .79)
  ctx.restore()
  ray(ctx, Ray.rose, x + dx, y + dy, mouth * 3.24, mouth * 2.69, beam * .87, clock * 1.7)
  ray(ctx, Ray.lens, x, y, r * 9, r * 2.38, beam)
  glow(ctx, x, y, r * 1.48, '#fff6ee', beam * .96)
}

export function drawCapture(ctx: CanvasRenderingContext2D, ev: VfxEvent, t: number, w: number, h: number,
  actor?: HTMLDivElement | null, ball?: HTMLDivElement | null) {
  const ms = t*ev.duration
  const caught = ev.capture?.caught ?? true
  const size = actor?.offsetHeight || Math.min(h*.54,w*.31)
  const pose = capturePose(ms,caught,w,h,size)
  const { r,x,y,angle,open,ground,flight,path,hit,target,scale,bodyX,bodyY,white,verdict,release,pulse,flash,burst,label } = pose
  const body = actor?.querySelector<HTMLElement>('[data-battle-side]')
  const shadow = actor?.querySelector<HTMLElement>('.contact-shadow')
  if (body) {
    body.style.visibility = scale === 0 ? 'hidden' : ''
    body.style.transform = `translate(${bodyX}px,${bodyY}px) scale(${scale})`
    body.style.filter = white ? `contrast(${1-white}) brightness(${1+white}) drop-shadow(0 0 8px #ff4866)` : ''
  }
  const escaping = !caught && verdict > 0
  if (shadow) shadow.style.opacity = String(escaping ? ease((verdict-.34)/.2) : unit(scale*scale))
  const vanish = caught ? 0 : ease((verdict-.32)/.22)
  const glowColor = caught && verdict ? '#ffbf3e' : '#ff485e'
  const shine = caught ? (.9+.1*Math.cos(verdict*tau*2))*burst : 1-vanish
  if (ball) {
    ball.toggleAttribute('data-escaped', escaping)
    ball.style.width = r*2.5+'px'
    ball.style.transform = `translate(${x}px,${y}px) rotate(${angle}rad) scale(${1+.48*(1-flight)+vanish*.42})`
    ball.style.opacity = String(1-vanish)
    ball.style.setProperty('--split',open*24+'%')
    ball.style.setProperty('--lit',String(verdict ? shine : Math.max(open, Math.sqrt(pulse))))
    ball.style.color = glowColor
  }

  if (flight < 1) {
    const tail = path(Math.max(0, flight - .21))
    const turn = Math.atan2(y - tail.y, x - tail.x)
    const length = Math.hypot(x - tail.x, y - tail.y)
    ray(ctx, Ray.braid, (x + tail.x) / 2, (y + tail.y) / 2, length, r * 2.54, .74, turn)
    for (let i = 0; i < 34; i++) {
      const q = i / 34
      const p = flight - q * .27
      if (p < 0) break
      const a = path(p)
      const dy = r * Math.sin(i * .48 + ms * .011) * (.27 + q)
      const size = (1 - q) * r
      mote(ctx, Mote.gold, a.x, a.y + dy, size * 2.1, size * 1.2, .7 * (1 - q), turn)
      if (i % 3 === 1) mote(ctx, Mote.star, a.x, a.y - dy, size * 1.33, size, 1 - q, turn + q)
    }
    mote(ctx, Mote.star, x - .9 * r, y - .36 * r, r * 2, r * 2, .72, turn)
    return
  }

  ctx.save()
  ctx.translate(x,ground)
  ctx.scale(1,.21)
  glow(ctx,0,0,r*(2.1+(ground-y)/h),'#101329',(.94-(ground-y)/h)*(1-release))
  ctx.restore()
  const ring = (cy: number, radius: number, color: string, alpha: number, flat = false, cx = x) => {
    ctx.save()
    ctx.translate(cx,cy)
    if (flat) ctx.scale(1,.29)
    ctx.globalAlpha = alpha
    ctx.lineWidth = 2
    ctx.strokeStyle = color
    ctx.beginPath()
    ctx.arc(0,0,radius,0,tau)
    ctx.stroke()
    ctx.restore()
  }
  const impact = unit((ms-time.contact)/(time.rebound-time.contact))
  if (impact < 1) {
    ring(hit,r+size*.46*impact,'#fff6cd',.62*(1-impact),false,target)
    const span = r * 2 + size * 1.92 * ease(impact)
    ray(ctx, Ray.gold, target, hit, span, span, 1 - impact, .56 * impact)
    ray(ctx, Ray.burst, target, hit, span * 1.6, span * 1.35, (1 - impact) ** 2)
    glow(ctx,target,hit,r*2.5,'#ffe3a2',(1-impact)**2)
    spark(ctx,target,hit,r*1.7*(1-impact),'#ffffff')
  }
  const beam = escaping ? open*(1-ease((verdict-.34)/.16)) : ms >= time.beam && ms < time.close ? open : 0
  if (beam > 0) {
    const extend = escaping ? 1 : ease((ms-time.beam)/(time.pull-time.beam-40))
    drawBallBeam(ctx,x,y,(target+bodyX-x)*extend,(hit+bodyY-y)*extend,r,size*.46*scale*extend,
      beam,escaping,ms-(escaping ? time.verdict : time.beam))
  }
  const landing = unit((ms-time.land)/290)
  if (landing > 0 && landing < 1) {
    const span = r * (1.2 + 7.2 * ease(landing))
    ray(ctx, Ray.gold, target, ground, span, span * .26, 1 - landing)
    for (const side of [-1, 1]) veil(ctx, Veil.dust, target + side * span * .31, ground - r * landing * .64,
      span * .71, span * .27, .87 * Math.sin(Math.PI * landing), side * -.16)
  }
  if (pulse) {
    glow(ctx, x, y, r * 2.6, glowColor, pulse * .89)
    ray(ctx, Ray.lens, x, y, r * (4 + 7 * pulse), r * 2.61, pulse * .92)
    ray(ctx, Ray.rose, target, ground, r * (3 + 3 * pulse), r * 1.36, pulse * .75)
  }
  if (!verdict) return

  const elapsed = ms-time.verdict
  glow(ctx,x,y,r*(4+3*flash),caught ? '#ffe397' : '#ff9262',flash*.85)
  glow(ctx,x,y,r*3,'#fffdf2',flash)
  // Aynı iki yay kilitlenir ya da yanlara ayrılır. Renk olmadan da sonuç okunur.
  const stroke = unit(elapsed / (caught ? 890 : 650))
  if (stroke < 1) {
    const p = ease(stroke / .65)
    const radius = r * (caught ? 1.18 + 1.36 * (1-p) : 1.08 + .62 * p)
    const arc = Math.PI * (caught ? .19 + .31 * p : .5 - .28 * p)
    ctx.save()
    ctx.globalAlpha = ease(stroke / .12) * (1 - ease((stroke - .68) / .32))
    for (const dir of [-1, 1]) {
      const cx = caught ? x : target + dir * r * 2.1 * p
      const a = dir === 1 ? 0 : Math.PI
      ctx.beginPath()
      ctx.arc(cx, y, radius, a - arc, a + arc)
      ctx.lineWidth = r * .19
      ctx.strokeStyle = '#2518319c'
      ctx.stroke()
      ctx.lineWidth = r * .095
      ctx.strokeStyle = '#fffef0'
      ctx.stroke()
      spark(ctx, cx + dir * radius * Math.cos(arc), y + dir * radius * Math.sin(arc), r * .34, '#fff')
    }
    ctx.restore()
  }
  if (caught) {
    const wave = unit(elapsed/830)
    const spread = 1-(1-wave)**3
    ctx.save()
    ctx.translate(x,ground)
    ctx.scale(1,.22)
    glow(ctx,0,0,r*(2.8+spread),'#ffbb38',shine*.88)
    glow(ctx,0,0,r*2,'#fff2ac',shine)
    ctx.restore()
    ring(ground,r*(1+3.2*spread),'#fff3b2',.85*(1-wave),true)
    glow(ctx,x,y,r*3.6,glowColor,shine*.68)
    glow(ctx,x,y,r*1.85,'#fff5b2',shine)

    const pulseRadius = r * (3 + 13 * spread)
    ray(ctx, Ray.burst, x, y, r * (9 + spread * 12), r * (9 + spread * 10),
      flash * .92 + .18 * shine, verdict * .52)
    ray(ctx, Ray.gold, x, ground, pulseRadius, pulseRadius * .31, .96 * (1 - wave), 0)
    ray(ctx, Ray.gold, x, y, r * (2.3 + .88 * spread), r * (2.3 + .88 * spread), shine * .95, elapsed * .002)
    for (let i = 0; i < 47; i++) {
      const p = unit((elapsed - noise(i + 102) * 431) / (1030 + noise(i + 31) * 603))
      if (p <= 0 || p === 1) continue
      const a = Math.PI * (1.055 + .89 * noise(i + 7))
      const range = r * (2.1 + 4.7 * noise(i + 19))
      const travel = 1 - (1 - p) ** 3
      const px = x + Math.cos(a) * range * travel + .23 * r * Math.sin(p * 12 + i)
      const py = y + Math.sin(a) * range * travel + r * (3.42 * p * p - 1.6 * p)
      const k = Math.sin(Math.PI * Math.sqrt(p)) * burst
      const span = (.35 + noise(i + 44) * .8) * r
      mote(ctx, Mote.gold, px, py, span * 1.6, span * 1.6, k)
      if (i % 3 === 1) spark(ctx, px, py, span * .26 * k, '#fffacc', k)
      else mote(ctx, Mote.star, px, py, span, span * 1.55, k, a + p * 2)
    }
    for (let i = -1; i <= 1; i++) {
      const p = unit((elapsed - 85 - Math.abs(i) * 115) / 1640)
      const rise = 1 - (1 - p) ** 4
      const px = x + i * r * (2.7 * rise + .27 * Math.sin(p * Math.PI))
      const py = y - r * ((i ? 3.33 : 4.64) * rise - 1.27 * p * p)
      const strength = ease(p / .17) * (1 - ease((p - .57) / .43))
      const size = r * (i ? 1.93 : 2.42) * strength
      const tilt = i * .29 + Math.sin(p * tau) * .14
      mote(ctx, Mote.gold, px, py, size * 3.53, size * 3.53, strength)
      ray(ctx, Ray.medal, px, py, size, size, strength, tilt)
      mote(ctx, Mote.star, px - .14 * size, py - .16 * size, size * 1.28, size, strength * .87, tilt)
      spark(ctx, px, py, size * .2, '#ffffef', strength)
    }
  } else {
    const wave = unit(elapsed / 640)
    const span = r * 2 + size * 2.24 * (1 - (1 - wave) ** 3)
    const cy = hit + bodyY
    ray(ctx, Ray.rose, target, y, span, span * .58, 1 - wave, wave * .46)
    ray(ctx, Ray.cyan, target, cy, span * .83, span * .79, burst, -wave * 1.4)
    ray(ctx, Ray.lens, target, cy, span * 1.8, r * 3.5, flash + burst * .44, -.08)
    mote(ctx, Mote.ice, target, cy, r * 7, r * 9, burst)
    for (let i = 0; i < 38; i++) {
      const p = unit((elapsed - noise(i) * 168) / (610 + noise(i + 9) * 438))
      if (p <= 0 || p === 1) continue
      const a = Math.PI * (1.07 + .86 * noise(i + 53))
      const range = r + size * (.63 + .89 * noise(i + 18))
      const d = range * (1 - (1 - p) ** 3)
      const px = target + Math.cos(a) * d + Math.sin(a + p * 8) * r * p
      const py = ground - r + Math.sin(a) * d - r * release + p * p * range * .74
      const side = r * (.36 + noise(i + 12) * .95)
      const intensity = Math.sin(Math.sqrt(p) * Math.PI)
      mote(ctx, i % 3 ? Mote.ice : Mote.fire, px, py, side * 2, side * 2, intensity)
      if (p < .45) mote(ctx, Mote.flare, px, py, side * (4 - 8 * p), side * .39, 1 - p / .45, a)
      mote(ctx, i % 3 ? Mote.crystal : Mote.ember, px, py, side * .73, side, intensity, a + 7 * p)
    }
    const land = unit((verdict - .46) / .34)
    if (land > 0 && land < 1) {
      const ripple = size * (.5 + 2.3 * Math.sqrt(land))
      ray(ctx, Ray.cyan, target, ground, ripple, ripple * .24, Math.sin(Math.PI * land))
      for (const side of [-1, 1]) veil(ctx, Veil.mist, target + side * ripple * .33, ground - r * land,
        ripple * .58, ripple * .29, Math.sin(Math.PI * land) * .9, -.24 * side)
    }
  }
  if (label > 0) drawVerdict(ctx,caught,target,ground,r,w,h,verdict,label)
}

function drawVerdict(ctx: CanvasRenderingContext2D, caught: boolean, x: number, ground: number,
  r: number, w: number, h: number, verdict: number, opacity: number) {
  const text = caught ? 'YAKALANDI!' : 'KURTULDU!'
  const accent = caught ? '#ffca4e' : '#ff926c'
  const font = Math.min(32,Math.max(15,r*1.32),w*.057,h*.115)
  const rise = 1-ease(verdict/.19)
  ctx.save()
  ctx.globalAlpha = opacity
  ctx.font = 'italic 900 '+font+'px "Plus Jakarta Sans", "Segoe UI", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.letterSpacing = font*.035+'px'
  const half = ctx.measureText(text).width/2
  const room = (w-x-4)/1.045
  const compact = half+font*1.65 > room
  const edge = half+font*(compact ? 1.15 : 1.65)
  ctx.translate(x,Math.min(ground+font*1.42,h-font)+font*.37*rise)
  const fit = compact ? Math.min(1,room/edge) : 1
  const zoom = fit*(1-.14*rise+.045*Math.sin(Math.PI*unit(verdict/.28)))
  ctx.scale(zoom,zoom)

  const shade = ctx.createLinearGradient(-edge,0,edge,0)
  const ink = caught ? '#231a34' : '#39182a'
  shade.addColorStop(0,ink+'00')
  shade.addColorStop(.24,ink+'cf')
  shade.addColorStop(.5,ink+'ed')
  shade.addColorStop(.76,ink+'cf')
  shade.addColorStop(1,ink+'00')
  ctx.fillStyle = shade
  ctx.fillRect(-edge,-font*.71,edge*2,font*1.42)
  for (const side of [-1,1]) {
    const knot = side*(half+font*.6)
    line(ctx,knot,0,side*(edge-font*.23),0,1.5,accent,.85)
    spark(ctx,knot,0,font*.29,accent)
    spark(ctx,knot,0,font*.14,'#ffffff')
  }
  const letters = ctx.createLinearGradient(0,-font*.4,0,font*.38)
  letters.addColorStop(0,'#ffffff')
  letters.addColorStop(.43,caught ? '#fff9d9' : '#fff1e9')
  letters.addColorStop(1,accent)
  ctx.lineJoin = 'round'
  ctx.lineWidth = font*.16
  ctx.strokeStyle = '#141126'
  ctx.strokeText(text,0,0)
  ctx.fillStyle = letters
  ctx.fillText(text,0,0)
  ctx.restore()
}
