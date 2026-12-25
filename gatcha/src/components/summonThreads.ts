import { ease, lightTools, noise, tau } from './ceremonyArt'

type Point = readonly [number, number]

// İki yan kristalden mühür merkezine uzanan ışık iplikleri.
// Her iplik kendi şeridinde ilerler: şeritler birbirinin üstüne binmez, böylece karışmaz.
export function drawThreads(c: CanvasRenderingContext2D, seconds: number, age: number, charge: number,
  rank: number, crystal: boolean, light: string, glow: string, rim: string, gem: string, pillar: { x: number; y: number }) {
  const fade = 1 - ease((age + .04) / .3)
  const intro = ease(seconds / .3)
  const power = Math.min(1, charge * 2.5) * fade * intro
  if (power <= 0) return
  const { bloom, star } = lightTools(c)
  const perSide = rank >= 5 ? 6 : rank >= 4 ? 5 : crystal ? 4 : 3
  const laneGap = 16
  const accent = rank === 5 ? '#ffe08a' : rank === 4 ? '#d7a8ff' : crystal ? '#8fe6ff' : light
  const warm = rank === 5 ? '#fff3c4' : crystal ? '#e6d6ff' : rim
  const speed = .55 + charge * .95
  c.save()
  c.globalCompositeOperation = 'lighter'
  c.lineCap = 'round'
  c.lineJoin = 'round'
  for (const side of [-1, 1] as const) {
    const x0 = pillar.x * side, y0 = pillar.y
    const dx = -x0, dy = 97 - y0
    const len = Math.hypot(dx, dy) || 1
    // Şerit yönü: kristalden mühre giden doğruya dik.
    const nx = -dy / len, ny = dx / len
    for (let k = 0; k < perSide; k++) {
      const lane = (k - (perSide - 1) / 2) * laneGap
      const main = k === Math.floor((perSide - 1) / 2)
      const tint = main ? warm : k % 2 ? accent : light
      const halo = main ? rim : k % 2 ? accent : glow
      const phase = k * 1.37 + (side > 0 ? .9 : 0)
      const wave = 4 + rank * 1.1
      const sway = Math.sin(seconds * 2.1 + phase) * wave * 2
      const ctrlX = x0 + dx * .5 + nx * (lane * 2 + sway)
      const ctrlY = y0 + dy * .5 + ny * (lane * 2 + sway)
      const at = (p: number): Point => {
        const q = 1 - p
        const wob = Math.sin(p * Math.PI * 2 + phase + seconds * 1.5) * wave * Math.sin(p * Math.PI)
        return [
          x0 * q * q + ctrlX * 2 * q * p + nx * wob,
          y0 * q * q + ctrlY * 2 * q * p + 97 * p * p + ny * wob,
        ]
      }
      const head = ease((seconds - k * .05) / .5)
      if (head <= 0) continue
      const samples = 44
      const path = (from: number, to: number) => {
        c.beginPath()
        for (let i = 0; i <= samples; i++) {
          const pt = at(from + (to - from) * i / samples)
          if (i === 0) c.moveTo(pt[0], pt[1])
          else c.lineTo(pt[0], pt[1])
        }
      }
      const grad = c.createLinearGradient(x0, y0, 0, 97)
      grad.addColorStop(0, gem)
      grad.addColorStop(.4, tint)
      grad.addColorStop(1, '#ffffff')
      // 1) Geniş yumuşak hale, 2) orta gövde, 3) parlak çekirdek.
      path(0, head)
      c.strokeStyle = halo
      c.globalAlpha = power * (main ? .1 : .06)
      c.lineWidth = main ? 15 : 10
      c.stroke()
      path(0, head)
      c.strokeStyle = tint
      c.globalAlpha = power * (main ? .3 : .2)
      c.lineWidth = main ? 5.5 : 3.6
      c.stroke()
      path(0, head)
      c.strokeStyle = grad
      c.globalAlpha = power * (main ? .98 : .78)
      c.lineWidth = main ? 2.6 : 1.7
      c.stroke()
      // İplik üzerindeki sabit parıltılar.
      for (let s = 0; s < 3; s++) {
        const q = ((s + .5) / 3 + k * .07) * head
        if (q <= 0 || q >= head) continue
        const pt = at(q)
        const tw = .5 + .5 * Math.sin(seconds * 5 + s * 2.1 + k)
        c.fillStyle = '#ffffff'
        c.globalAlpha = power * (.35 + .55 * tw)
        star(pt[0], pt[1], (main ? 2.6 : 1.9) * (.6 + .6 * tw))
      }
      // Kristalden mühre doğru koşan enerji kuyrukları.
      for (let j = 0; j < 2; j++) {
        const p = ((seconds * speed + k * .19 + j * .5 + (side > 0 ? .37 : 0)) % 1) * head
        if (p <= .02) continue
        const tail = Math.max(0, p - .11)
        const steps = 6
        for (let s = 0; s < steps; s++) {
          const q0 = tail + (p - tail) * s / steps
          const q1 = tail + (p - tail) * (s + 1) / steps
          const a = at(q0), b = at(q1)
          const f = (s + 1) / steps
          c.beginPath()
          c.moveTo(a[0], a[1])
          c.lineTo(b[0], b[1])
          c.strokeStyle = s >= steps - 2 ? '#ffffff' : tint
          c.globalAlpha = power * (.12 + .8 * f)
          c.lineWidth = (main ? 3 : 2.1) * (.45 + .55 * f)
          c.stroke()
        }
        const hp = at(p)
        bloom(hp[0], hp[1], main ? 22 : 15, main ? 22 : 15, halo, power * .85)
        c.fillStyle = '#ffffff'
        c.globalAlpha = power
        star(hp[0], hp[1], main ? 5.6 : 4)
      }
    }
  }
  c.restore()
}

// Şarj evresinde mühür merkezinde biriken enerji: büyüyen çekirdek, içe büzülen halkalar,
// hızlanan yaylar ve merkeze çekilen kıvılcımlar. Şarj sonunda çekirdek titrer.
export function drawChargeCore(c: CanvasRenderingContext2D, seconds: number, age: number, charge: number,
  rank: number, crystal: boolean, light: string) {
  if (charge <= 0 || age > .12) return
  const fade = 1 - ease(age / .12)
  const power = Math.min(1, charge * 2.2) * fade
  if (power <= 0) return
  const { bloom, star } = lightTools(c)
  const legendary = rank === 5
  const epic = rank === 4
  const core = legendary ? '#fff3c4' : crystal ? '#e9dcff' : light
  const ring = legendary ? '#ffe08a' : epic ? '#d7a8ff' : crystal ? '#8fe6ff' : light
  const grow = charge * charge
  const pulse = .5 + .5 * Math.sin(seconds * (6 + charge * 14))
  c.save()
  c.globalCompositeOperation = 'lighter'
  // 1) Merkezde büyüyen çekirdek.
  bloom(0, 97, 26 + 64 * grow, 26 + 64 * grow, core, power * (.28 + .34 * grow + .1 * pulse))
  bloom(0, 97, 70 + 120 * grow, 70 + 120 * grow, ring, power * (.1 + .16 * grow))
  if (legendary) {
    bloom(0, 97, 46 + 90 * grow, 46 + 90 * grow, '#ffcf5a', power * (.16 + .22 * grow))
    // Yükselen altın enerji sütunu şarjla birlikte uzar.
    const h = 60 + 150 * charge
    const grad = c.createLinearGradient(0, 97, 0, 97 - h)
    grad.addColorStop(0, '#fff3c4')
    grad.addColorStop(.4, '#ffd76a99')
    grad.addColorStop(1, '#ffd76a00')
    c.fillStyle = grad
    c.globalAlpha = power * (.3 + .25 * grow)
    c.beginPath()
    c.moveTo(-10 - 14 * charge, 97)
    c.lineTo(10 + 14 * charge, 97)
    c.lineTo(4 + 5 * charge, 97 - h)
    c.lineTo(-4 - 5 * charge, 97 - h)
    c.closePath()
    c.fill()
  }
  // 2) Merkeze doğru büzülen halkalar: enerji toplanıyor hissi.
  const rings = legendary ? 4 : epic ? 3 : 2
  for (let i = 0; i < rings; i++) {
    const p = (seconds * (.9 + charge * .7) + i / rings) % 1
    const r = 8 + (legendary ? 132 : 108) * (1 - p) ** 1.6
    c.globalAlpha = power * p * p * (legendary ? 1 : .8)
    c.strokeStyle = i % 2 ? ring : '#ffffff'
    c.lineWidth = 1.2 + 2 * p
    c.beginPath()
    c.ellipse(0, 97, r, r * .2, 0, 0, tau)
    c.stroke()
  }
  // 3) İçe doğru dönen enerji yayları (şarj arttıkça hızlanır).
  const arcs = legendary ? 4 : epic ? 3 : 2
  const arcR = (legendary ? 96 : 80) * (1 - charge * .45)
  for (let i = 0; i < arcs; i++) {
    const a0 = seconds * (1.4 + charge * 3.2) + i * tau / arcs
    c.strokeStyle = i % 2 ? ring : '#ffffff'
    c.lineWidth = 1.8 + charge * 1.4
    c.globalAlpha = power * (.45 + .5 * charge)
    c.beginPath()
    c.ellipse(0, 97, arcR + i * 5, (arcR + i * 5) * .24, 0, a0, a0 + .9 + charge * .5)
    c.stroke()
  }
  // 4) Merkeze hızla çekilen kıvılcımlar (şarj sonunda hızlanır).
  const motes = legendary ? 46 : epic ? 32 : 20
  for (let i = 0; i < motes; i++) {
    const p = (noise(i + 700) + seconds * (.5 + charge * 1.1 + .3 * noise(i + 720))) % 1
    const a = i * tau / motes + seconds * (.6 + charge * 1.4)
    const r = (legendary ? 150 : 120) * (1 - p) ** 1.5 + 6
    const x = Math.cos(a) * r, y = 97 + Math.sin(a) * r * .32
    const alpha = power * Math.min(1, p * 3) * (1 - p * .2)
    c.fillStyle = i % 3 === 0 ? '#ffffff' : i % 2 ? ring : core
    c.globalAlpha = alpha
    star(x, y, 1.4 + 2.4 * p)
    if (i % 4 === 0) bloom(x, y, 8 + 8 * p, 8 + 8 * p, ring, alpha * .5)
  }
  // 5) Şarj sonuna doğru çekirdek titrer ve dışa kıvılcım saçar.
  if (charge > .72) {
    const tension = (charge - .72) / .28
    const jitter = tension * 3.2
    const jx = Math.sin(seconds * 61) * jitter, jy = Math.cos(seconds * 53) * jitter * .6
    bloom(jx, 97 + jy, 22 + 26 * tension, 22 + 26 * tension, '#ffffff', power * tension * (.5 + .4 * pulse))
    for (let i = 0; i < 14; i++) {
      const p = (seconds * 2.4 + i / 14) % 1
      const a = i * tau / 14 + seconds * .8
      const r = 10 + 70 * p * tension
      c.fillStyle = i % 2 ? ring : '#ffffff'
      c.globalAlpha = power * tension * (1 - p)
      star(Math.cos(a) * r, 97 + Math.sin(a) * r * .32, 2.2 * (1 - p))
    }
  }
  c.restore()
}
