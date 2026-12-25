import { CAPTURE_MS as time, captureDuration, type VfxEvent } from '../../types/vfx'
import { ease, noise, tau, unit } from '../ceremonyArt'
import { glow, line, spark } from '../move-effects-core'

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
  const length = Math.hypot(dx,dy)
  ctx.save()
  ctx.translate(x,y)
  ctx.rotate(Math.atan2(dy,dx))
  ctx.globalAlpha = beam
  const g = ctx.createLinearGradient(0,0,length+spread,0)
  g.addColorStop(0,'#fff8ec')
  g.addColorStop(.38,'#ff598fba')
  g.addColorStop(.76,'#ff316578')
  g.addColorStop(1,'#ff1b5500')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.moveTo(0,-r*.18)
  ctx.lineTo(length+spread,-spread)
  ctx.lineTo(length+spread,spread)
  ctx.lineTo(0,r*.18)
  ctx.fill()
  line(ctx,0,0,length,0,r*.48,'#ff477d',.68)
  line(ctx,0,0,length,0,r*.17,'#fff4f8',.96)
  glow(ctx,length,0,spread*1.55,'#ff5783',.52)
  for(let i=0;i<24;i++) {
    const p = (noise(i)+elapsed/330)%1
    const side = Math.sin(i*2.4+p*2)*spread
    const progress = outward ? p : 1-p
    const px = length*progress, py = side*progress
    const tail = Math.min(p,.14)*(outward ? -1 : 1)
    line(ctx,px,py,px+length*tail,py+side*tail,r*.07,'#ffd9e7',Math.sin(p*Math.PI))
    spark(ctx,px,py,r*(.09+.11*noise(i+7)),'#fffbea',Math.sin(p*Math.PI))
  }
  ctx.restore()
  glow(ctx,x,y,r*2.6,'#ff425a',beam*.85)
  glow(ctx,x,y,r*1.4,'#fffbea',beam*.85)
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
    ball.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) rotate(${angle}rad) scale(${1+.48*(1-flight)+vanish*.42})`
    ball.style.opacity = String(1-vanish)
    ball.style.setProperty('--split',open*24+'%')
    ball.style.setProperty('--lit',String(verdict ? shine : Math.max(open, Math.sqrt(pulse))))
    ball.style.color = glowColor
  }

  if (flight < 1) {
    for (let i=1; i<=18; i++) {
      const a = path(Math.max(0,flight-i*.009))
      const b = path(Math.max(0,flight-(i-1)*.009))
      const f = 1-i/19
      line(ctx,a.x,a.y,b.x,b.y,r*.88*f,'#ffba64',.7*f)
      line(ctx,a.x,a.y,b.x,b.y,r*.28*f,'#fffbe9',f)
      if (!(i%4)) spark(ctx,a.x,a.y+r*Math.sin(i*4+ms*.01),r*.34*f,'#fff6aa',f)
    }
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
    ring(hit,r+size*.46*impact,'#fff6cd',1-impact,false,target)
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
  if(landing>0 && landing<1) ring(ground,r*(.5+2.5*landing),'#ffefc2',(1-landing)*.78,true,target)
  if (pulse) glow(ctx,x,y,r*3.2,glowColor,pulse*.95)
  if (!verdict) return

  const elapsed = ms-time.verdict
  glow(ctx,x,y,r*(4+3*flash),caught ? '#ffe397' : '#ff9262',flash*.85)
  glow(ctx,x,y,r*3,'#fffdf2',flash)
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

    // A short fan of light settles into three staggered glints.
    for (let i=0;i<13;i++) {
      const a = Math.PI*(1.06+i*.073)
      const length = r*(1.8+noise(i)*2.7)*ease(elapsed/310)
      const dx = Math.cos(a), dy = Math.sin(a)
      line(ctx,x+dx*r,y+dy*r,x+dx*length,y+dy*length,1.6,'#fff2ad',flash*.82)
      const p = unit((elapsed-noise(i+1)*320)/1250)
      const d = r*(1.2+(1-(1-p)**3)*(1.1+noise(i)*2))
      spark(ctx,x+dx*d,y+dy*d-r*p,r*(.09+.16*noise(i+8)),'#fffadc',Math.sin(p*Math.PI))
    }
    for (let i=-1; i<=1; i++) {
      const p = unit((elapsed-85-Math.abs(i)*115)/1310)
      const rise = 1-(1-p)**4
      const px = x+i*r*2.28*rise
      const py = y-r*((i ? 2.25 : 3.65)*rise+.48*p)
      const strength = ease(p/.18)*(1-ease((p-.52)/.48))
      const radius = r*(i ? .61 : .87)*strength
      glow(ctx,px,py,radius*2.6,'#ffb21b',strength*.85)
      spark(ctx,px,py,radius*1.3,'#ffb321')
      spark(ctx,px,py,radius,'#fff9bd')
      spark(ctx,px,py,radius*.57,'#ffffff')
    }
  } else {
    const wave = unit(elapsed/580)
    const radius = r+size*.7*ease(wave)
    const cy = y+(hit-y)*release
    ring(cy,radius,'#ff965f',(1-wave)*.5,false,target)
    glow(ctx,target,cy,r*2.8,'#fff7e5',flash)
    for (let i=0;i<17;i++) {
      const a = Math.PI*(1.05+.9*i/16)
      const p = unit((elapsed-noise(i)*110)/620)
      const d = (r+size*(.54+.56*noise(i+18)))*(1-(1-p)**3)
      const dx = Math.cos(a), dy = Math.sin(a)
      const px = target+dx*d, py = y+dy*d-r*release+r*p*p
      const length = r*1.7*Math.sin(p*Math.PI)
      line(ctx,px,py,px-dx*length,py-dy*length,3,'#ff7045',burst*flash)
      line(ctx,px,py,px-dx*length,py-dy*length,1.3,'#fff4d7',burst*flash)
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
