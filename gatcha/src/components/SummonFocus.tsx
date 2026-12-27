import { useEffect, useRef } from 'react'
import { ease, lightTools, noise, tau, unit } from './ceremonyArt'
import { prefersReducedMotion, watchReducedMotion } from '../utils/accessibility'
import orbArt from '../assets/items/voyage-summonOrb.webp'
import goldCrystalArt from '../assets/summon/summon-crystal-gold.webp'
import violetCrystalArt from '../assets/summon/summon-crystal-violet.webp'
import emeraldCrystalArt from '../assets/summon/summon-crystal-emerald.webp'

type Context = CanvasRenderingContext2D
export type CrystalVariant = 'gold' | 'violet' | 'emerald' | 'orb'

const crystalArt: Record<CrystalVariant, HTMLImageElement | null> = { gold: null, violet: null, emerald: null, orb: null }
let crystalArtRequested = false
function loadCrystalArt() {
  if (crystalArtRequested || typeof Image === 'undefined') return
  crystalArtRequested = true
  for (const [key, src] of [['gold', goldCrystalArt], ['violet', violetCrystalArt], ['emerald', emeraldCrystalArt], ['orb', orbArt]] as const) {
    const img = new Image()
    img.decoding = 'async'
    crystalArt[key] = img
    img.src = src
  }
}
loadCrystalArt()

// İki altıgen kesitin yüzlerini kameraya uzaklığa göre sırala.
function crystal(c: Context, phase: number, variant: CrystalVariant) {
  const palette = variant === 'violet'
    ? ['#46229b', '#733ffc', '#cf66ff', '#77d5ff', '#ffeaff']
    : variant === 'emerald'
      ? ['#065f46', '#10b981', '#34d399', '#99f6e4', '#ecfdf5']
      : ['#ac4016', '#f58819', '#ffca39', '#fff189', '#fffde2']
  const vertex = (a: number, y: number, r: number) =>
    [Math.cos(a) * r, y + Math.sin(a) * r * .22, Math.sin(a)] as const
  type Point = ReturnType<typeof vertex>
  const top = vertex(0, -61, 0), bottom = vertex(0, 65, 0)
  const faces: [Point, Point, Point][] = []
  for (let i = 0; i < 6; i++) {
    const a = phase + i * tau / 6
    const l = vertex(a, -13, 35), r = vertex(a + tau / 6, -13, 35)
    const mid = vertex(a + tau / 12, 18, 29), next = vertex(a + tau / 4, 18, 29)
    faces.push([top, l, r], [l, r, mid], [mid, r, next], [mid, next, bottom])
  }
  const depth = ([a, b, d]: Point[]) => a[2] + b[2] + d[2]
  faces.sort((a, b) => depth(a) - depth(b))
  c.lineWidth = .85
  c.strokeStyle = '#fffee78c'
  for (const [a,b,d] of faces) {
    const shade = (a[0] + b[0] + d[0]) / 84
    const index = Math.round(1.5 + 1.5 * Math.cos(4.7 * shade + b[1] * .11))
    const color = c.createLinearGradient(a[0], a[1], d[0], d[1])
    color.addColorStop(0, palette[index])
    color.addColorStop(.6, palette[4 - index])
    color.addColorStop(1, palette[(index + 2) % 5])
    c.beginPath()
    c.moveTo(a[0], a[1])
    c.lineTo(b[0], b[1])
    c.lineTo(d[0], d[1])
    c.closePath()
    c.fillStyle = color
    c.fill()
    c.stroke()
  }
}

export function drawPrism(c: Context, time: number, variant: CrystalVariant, power: number, open = 0) {
  const { bloom, star } = lightTools(c)
  const violet = variant === 'violet'
  const emerald = variant === 'emerald'
  const orb = variant === 'orb'
  const special = violet || emerald || orb
  const rim = orb ? '#ffe397' : violet ? '#e8cdff' : emerald ? '#c8ffe9' : '#ffe399'
  const flare = orb ? '#178ccf' : violet ? '#9652ff' : emerald ? '#10b981' : '#ff982d'
  const pulse = .5 + .5 * Math.sin(time * 2)
  const fade = 1 - open
  c.save()
  c.globalCompositeOperation = 'lighter'
  bloom(0, 0, 152, 148, flare, (.32 + power * .34) * fade)
  if (special) {
    // Kristal: geniş renkli hale ve dönen prizmatik ışık huzmeleri.
    bloom(0, 0, 214, 206, violet ? '#6ad8ff' : '#5eead4', (.2 + power * .26) * fade)
    c.save()
    c.rotate(-time * .17)
    for (let i = 0; i < 12; i++) {
      const a = i * tau / 12
      const len = 122 + 30 * Math.sin(i * 2 + time * 1.3)
      const ray = c.createLinearGradient(Math.cos(a) * 44, Math.sin(a) * 44, Math.cos(a) * len, Math.sin(a) * len)
      ray.addColorStop(0, violet ? (i % 2 ? '#d9b8ff' : '#8fe6ff') : (i % 2 ? '#a7f3d0' : '#5eead4'))
      ray.addColorStop(1, '#00000000')
      c.strokeStyle = ray
      c.globalAlpha = (.3 + .18 * Math.sin(time * 2 + i * 1.5)) * fade
      c.lineWidth = i % 3 ? 1.4 : 2.6
      c.beginPath()
      c.moveTo(Math.cos(a) * 44, Math.sin(a) * 44)
      c.lineTo(Math.cos(a) * len, Math.sin(a) * len)
      c.stroke()
    }
    c.restore()
  }
  c.save()
  c.rotate(time * .11 + power * .7)
  c.scale(1 + open * 1.2, 1 + open * 1.2)
  c.strokeStyle = rim
  c.fillStyle = rim
  for (const r of [76, 93, 97]) {
    c.lineWidth = r === 93 ? 1.15 : .6
    c.globalAlpha = (r === 93 ? .65 : .45) * fade
    c.beginPath()
    c.arc(0,0,r,0,tau)
    c.stroke()
  }
  if (special) {
    // Kristal: zıt yönlerde dönen kesikli dış halkalar.
    for (const [r, dir, alpha, dash] of [[108, -1, .56, 9], [121, 1, .38, 4]] as const) {
      c.save()
      c.rotate(dir * time * .5)
      c.strokeStyle = r === 108 ? (violet ? '#a9e8ff' : '#99f6e4') : (violet ? '#d6b4ff' : '#6ee7b7')
      c.lineWidth = r === 108 ? 1.15 : .8
      c.setLineDash(r === 108 ? [dash, 7] : [dash, 9])
      c.globalAlpha = alpha * fade
      c.beginPath()
      c.arc(0, 0, r, 0, tau)
      c.stroke()
      c.restore()
    }
  }
  for (let i = 0; i < 72; i++) {
    c.rotate(tau / 72)
    c.globalAlpha = (i % 6 ? .46 : .94) * fade
    if (i % 6) c.fillRect(-.45, -90, .9, i % 3 ? 3 : 7)
    else {
      star(0, -93, i % 18 ? 5 : 12)
      c.beginPath()
      c.moveTo(0,-87)
      c.lineTo(4,-76)
      c.lineTo(0,-68)
      c.lineTo(-4,-76)
      c.closePath()
      c.stroke()
    }
  }
  c.restore()
  const orbiters = special ? 6 : 3
  for (let i = 0; i < orbiters; i++) {
    const a = i * tau / orbiters - time * (special ? .62 : .46) - power
    const r = special && i % 2 ? 96 : 76
    const x = Math.cos(a) * r, y = Math.sin(a) * r
    const tint = violet ? (i % 2 ? '#9fe9ff' : '#d7a8ff') : emerald ? (i % 2 ? '#99f6e4' : '#6ee7b7') : flare
    bloom(x,y,special ? 19 : 15,special ? 19 : 15,tint,.94*fade)
    c.fillStyle = '#fffad9'
    c.globalAlpha = fade
    star(x,y,special ? 6 : 5)
  }
  if (special) {
    // Kristal: prizma çevresinde dönen küçük kristal parçaları.
    for (let i = 0; i < 5; i++) {
      const a = i * tau / 5 + time * .42
      const r = 112 + 10 * Math.sin(time * 1.3 + i)
      const x = Math.cos(a) * r, y = Math.sin(a) * r * .9
      c.save()
      c.translate(x, y)
      c.rotate(a + time * .9)
      c.scale(.8 + .25 * Math.sin(time * 2 + i), 1)
      c.globalAlpha = (.62 + .3 * Math.sin(time * 3 + i)) * fade
      c.fillStyle = violet ? (i % 2 ? '#8fe6ff' : '#d7a8ff') : (i % 2 ? '#5eead4' : '#6ee7b7')
      c.beginPath()
      c.moveTo(0, -9); c.lineTo(5, 0); c.lineTo(0, 9); c.lineTo(-5, 0); c.closePath()
      c.fill()
      c.fillStyle = '#ffffffcc'
      c.beginPath()
      c.moveTo(0, -9); c.lineTo(5, 0); c.lineTo(0, 2); c.closePath()
      c.fill()
      c.restore()
    }
  }
  c.translate(0, (pulse-.5)*9*fade - (orb ? 0 : 6 + 9 * power))
  const size = fade * (1 + power * (orb ? .21 : .1))
  c.scale(size,size)
  c.globalAlpha = fade
  bloom(0,0,special ? 96 : 84,special ? 128 : 112,rim,(special ? .52 : .43)*fade)
  c.globalCompositeOperation = 'source-over'
  const art = crystalArt[variant]
  const tilt = Math.sin(time * (emerald ? 1.2 : .9))
  const angle = orb ? .13 * Math.sin(time * .95) + power * .55 : (violet ? .1 : .06) * tilt + power * .12
  if (art?.complete && art.naturalWidth) {
    c.save()
    c.rotate(angle)
    c.scale(1 + open * 1.2, 1 + open * 1.2)
    const drawSize = orb ? 169 : violet ? 174 : emerald ? 160 : 143
    c.drawImage(art, -drawSize / 2, -drawSize / 2, drawSize, drawSize)
    if (!special) {
      // Parlaklık yalnızca altın sikkenin kabartması üzerinden geçsin.
      const x = ((time * .29) % 1) * 420 - 150
      if (x < 110) {
        c.beginPath()
        c.ellipse(0, 0, 64, 65, 0, 0, tau)
        c.clip()
        const sheen = c.createLinearGradient(x - 19, -8, x + 19, 8)
        sheen.addColorStop(0, '#fff6cc00')
        sheen.addColorStop(.5, '#fff9ca9c')
        sheen.addColorStop(1, '#fff6cc00')
        c.fillStyle = sheen
        c.fillRect(-66, -66, 132, 132)
      }
    }
    c.restore()
  } else {
    crystal(c,time*.61 + power * 2.4,variant)
  }
  c.globalCompositeOperation = 'lighter'
  if (orb) {
    // Kürenin önünden geçen ışık yayı, arka halkayla aynı elipsi izler.
    c.save()
    c.rotate(-.38 + .1 * Math.sin(time))
    c.lineWidth = 1.4
    c.strokeStyle = '#6fe2ff'
    c.globalAlpha = .65 * fade
    c.beginPath()
    c.ellipse(0, 0, 111, 34, 0, -.26, Math.PI+.26)
    c.stroke()
    for (let i = 0; i < 3; i++) {
      const phase = time * .91 + i * tau / 3 + power * 1.4
      const x = Math.cos(phase) * 111, y = Math.sin(phase) * 34
      if (y < 0 && Math.abs(x) < 77) continue
      bloom(x,y,18,18, i ? '#5bdeff' : '#ffca5a',.85)
      c.fillStyle = i ? '#a9ffff' : '#ffeaa5'
      star(x,y,i ? 4 : 7)
    }
    c.restore()
    bloom(0,0,25,28,rim,.45+pulse*.3+power)
  } else {
    c.rotate(angle)
    c.scale(1 + open * 1.2, 1 + open * 1.2)
  }
  const tip = orb ? -86 : violet ? -79 : emerald ? -73 : -65
  bloom(0,tip,orb ? 78 : 39,3,rim,.46+.4*pulse)
  if (violet) bloom(0,tip,28,28,'#8fe6ff',.32+.22*pulse)
  if (emerald) bloom(0,tip,28,28,'#5eead4',.32+.22*pulse)
  c.fillStyle = 'white'
  star(0,tip,(orb ? 7 : 4)+3*pulse)
  c.restore()
}

export function drawPrismBurst(c: Context, age: number, light: string, glow: string, rank: number, variant: CrystalVariant = 'gold') {
  if (age < 0 || age > 1.5) return
  const { bloom, star } = lightTools(c)
  const flash = Math.exp(-age * 6)
  const crystal = variant === 'violet' || variant === 'orb'
  const emerald = variant === 'emerald'
  const special = crystal || emerald
  const accent = crystal ? '#8fe6ff' : emerald ? '#5eead4' : rank === 5 ? '#ffe08a' : rank === 4 ? '#c9a6ff' : light
  c.save()
  c.globalCompositeOperation = 'lighter'
  // Çekirdek parlaması kısa ve kontrollü; prizma patlaması sahneyi boğmaz.
  bloom(0, 0, 150, 24, light, .62 * flash)
  bloom(0, 0, 44, 120, glow, .5 * flash)
  if (special) {
    bloom(0, 0, 190, 30, crystal ? '#8fe6ff' : '#5eead4', .42 * flash)
    bloom(0, 0, 56, 150, crystal ? '#7b4dff' : '#10b981', .36 * flash)
  }
  // Zemine yayılan temiz halkalar.
  const rings = rank >= 5 ? 3 : rank >= 4 ? 2 : 1
  for (let i = 0; i < rings; i++) {
    const q = unit((age - i * .1) / 1.05)
    if (q <= 0) continue
    const radius = 26 + (150 + rank * 16 - i * 26) * (1 - (1 - q) ** 3)
    c.globalAlpha = (1 - q) * (i === 0 ? .78 : .5)
    c.strokeStyle = i === 0 ? accent : i === 1 ? (crystal ? '#d7a8ff' : emerald ? '#6ee7b7' : '#ffffff') : '#ffe08a'
    c.lineWidth = 1.3 + (1 - q) * 2.2
    c.beginPath()
    c.ellipse(0, 0, radius, radius * .32, 0, 0, tau)
    c.stroke()
  }
  // Eşit aralıklı ışık huzmeleri.
  const rayP = ease(age / .62)
  if (rayP < 1) {
    const rays = 10 + rank * 3 + (special ? 4 : 0)
    const inner = 26, outer = 54 + (110 + rank * 20) * rayP
    for (let i = 0; i < rays; i++) {
      const a = i * tau / rays + .18
      const len = outer * (.82 + .18 * Math.cos(i * 2.1 + age * 2))
      const grad = c.createLinearGradient(Math.cos(a) * inner, Math.sin(a) * inner, Math.cos(a) * len, Math.sin(a) * len)
      grad.addColorStop(0, i % 3 === 0 ? '#ffffff' : accent)
      grad.addColorStop(1, '#00000000')
      c.strokeStyle = grad
      c.globalAlpha = (1 - rayP) * .62
      c.lineWidth = i % 2 ? 1.2 : 2
      c.beginPath()
      c.moveTo(Math.cos(a) * inner, Math.sin(a) * inner)
      c.lineTo(Math.cos(a) * len, Math.sin(a) * len)
      c.stroke()
    }
  }
  // Düzenli dağılan kıvılcımlar.
  const sparks = 14 + rank * 5 + (special ? 6 : 0)
  for (let i = 0; i < sparks; i++) {
    const a = i * tau / sparks + .4
    const q = unit(age / (.7 + .5 * noise(i + 31)))
    if (q >= 1) continue
    const r = 18 + (70 + 90 * noise(i)) * (1 - (1 - q) ** 3)
    const x = Math.cos(a) * r, y = Math.sin(a) * r * .62 + 40 * q * q
    c.save()
    c.translate(x, y)
    c.rotate(a + q * 1.6)
    c.scale(1 - q * .6, 1 - q * .6)
    c.globalAlpha = (1 - q) * .95
    c.fillStyle = i % 4 === 0 ? '#ffffff' : i % 2 ? accent : light
    star(0, 0, 3.4 + 2.6 * noise(i + 7))
    c.restore()
  }
  c.restore()
}

export function SummonFocus({ variant = 'gold', paused }: { variant?: CrystalVariant; paused: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const c = canvas.getContext('2d')
    if (!c || paused) return
    const { bloom, star } = lightTools(c)
    let frame = 0, previous = -Infinity
    const render = (now: number) => {
      if (!prefersReducedMotion()) frame = requestAnimationFrame(render)
      if (now - previous < 32 || !canvas.clientWidth) return
      previous = now
      const ratio = Math.min(2, window.devicePixelRatio || 1)
      const w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio)
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
      const scale = Math.min(h / 346, w / 365)
      c.setTransform(scale,0,0,scale,w/2,h*.37)
      const width = w / scale
      c.clearRect(-width,-h/scale,width*2,h*2/scale)
      const t = prefersReducedMotion() ? 0 : now / 1000
      const special = variant !== 'gold'
      const violet = variant === 'violet'
      const tint = variant === 'orb' ? '#61deff' : violet ? '#cb9aff' : variant === 'emerald' ? '#7ef0c8' : '#ffd679'
      const ground = h * .245 / scale
      c.globalCompositeOperation = 'lighter'
      bloom(0,ground,special ? 196 : 146,special ? 21 : 15,tint,special ? .82 : .65)
      bloom(0,ground-22,special ? 26 : 18,special ? 78 : 65,tint,special ? .56 : .45)
      if (special) bloom(0,ground,132,13,violet ? '#7fe4ff' : '#5eead4',.42)
      c.fillStyle = tint
      c.strokeStyle = tint
      const rings = special ? 5 : 3
      for (let i=0; i<rings; i++) {
        const f = (i/rings+t*(special ? .42 : .32))%1
        c.strokeStyle = special ? (i % 2 ? (violet ? '#8fe6ff' : '#99f6e4') : (violet ? '#d7a8ff' : '#6ee7b7')) : tint
        c.globalAlpha = (special ? .92 : .84) * Math.sin(f*Math.PI)
        c.lineWidth = special ? 1.4 : 1
        c.beginPath()
        c.ellipse(0,ground,24+f*111,4+f*15,0,0,tau)
        c.stroke()
      }
      const motes = special ? 150 : 88
      for (let i=0; i<motes; i++) {
        const p = (noise(i+1)+t*(.05+.1*noise(i+33)))%1
        const x = (noise(i+30)-.5)*width + 12*Math.sin(t*.68+i)
        const y = ground+28-p*264
        c.globalAlpha = (.55+.4*Math.sin(i+t*2))*Math.sin(p*Math.PI)
        if (special) {
          c.fillStyle = i % 5 === 0 ? (violet ? '#9fe9ff' : '#99f6e4') : i % 3 === 0 ? '#ffffff' : (violet ? '#d7a8ff' : '#6ee7b7')
          if (i % 9 === 0) {
            c.save()
            c.translate(x, y)
            c.rotate(t * 1.4 + i)
            const s = 3.4 + 2.6 * Math.sin(t * 2.2 + i)
            c.beginPath()
            c.moveTo(0, -s); c.lineTo(s * .55, 0); c.lineTo(0, s); c.lineTo(-s * .55, 0); c.closePath()
            c.fill()
            c.restore()
          } else star(x, y, i % 7 ? 1.9 : 5)
        } else {
          star(x,y,i%7 ? 1.6 : 4.3)
        }
      }
      c.globalAlpha = 1
      drawPrism(c,t,variant,0)
    }
    const refresh = () => { cancelAnimationFrame(frame); previous = -Infinity; render(performance.now()) }
    const art = crystalArt[variant]
    art?.addEventListener('load', refresh)
    const observer = new ResizeObserver(refresh)
    observer.observe(canvas)
    const stopMotion = watchReducedMotion(refresh)
    return () => { cancelAnimationFrame(frame); observer.disconnect(); stopMotion(); art?.removeEventListener('load', refresh) }
  }, [variant, paused])
  return <canvas ref={ref} aria-hidden="true" />
}
