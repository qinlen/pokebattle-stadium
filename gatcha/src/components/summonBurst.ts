import { lightTools, noise, tau, unit } from './ceremonyArt'

const spectrum = ['#ff8fa3', '#ffd166', '#8dffb0', '#7fe4ff', '#b79bff', '#ff9be0']

// Açılış anındaki patlama: kısa çekirdek flaşı, zemine yayılan halkalar, eşit aralıklı huzmeler
// ve düzenli dağılan kıvılcımlar. Pokémon'u yıkamadan sahnenin merkezini aydınlatır.
export function drawRevealBurst(c: CanvasRenderingContext2D, age: number, rank: number, crystal: boolean, shiny: boolean,
  light: string, glow: string, spread: number) {
  if (age < 0 || age > 2.6) return
  const { bloom, star } = lightTools(c)
  const flash = Math.exp(-age * 11)
  const after = Math.exp(-age * 3.6)
  const legendary = rank === 5
  const epic = rank === 4
  const accent = legendary ? '#ffe08a' : epic ? '#d7a8ff' : crystal ? '#b9a2ff' : light
  c.save()
  c.globalCompositeOperation = 'lighter'

  // 1) Kısa çekirdek flaşı ve yumuşak art ışıma.
  bloom(0, 22, 150 + rank * 14, 140 + rank * 12, '#ffffff', flash * (legendary ? .34 : .3))
  bloom(0, 22, 210 + rank * 16, 190 + rank * 14, glow, after * (legendary ? .18 : .14))
  if (legendary) {
    bloom(0, 10, 70, 230, '#fff3b0', Math.exp(-age * 4.4) * .18)
    bloom(0, 30, 330, 290, '#ffcf5a', Math.exp(-age * 2.4) * .16)
    c.fillStyle = '#fff3c4'
    c.globalAlpha = Math.exp(-age * 12) * .08
    c.fillRect(-spread, -400, spread * 2, 800)
  }
  if (epic) bloom(0, 22, 250, 230, '#a855f7', Math.exp(-age * 2.8) * .16)
  if (crystal) bloom(0, 22, 280, 250, '#7b4dff', Math.exp(-age * 3) * .14)

  // 2) Zemine yayılan temiz halkalar.
  const rings = legendary ? 3 : epic ? 2 : 1
  for (let i = 0; i < rings; i++) {
    const q = unit((age - i * .11) / 1.05)
    if (q <= 0) continue
    const radius = Math.max(2, 30 + (legendary ? 300 : epic ? 250 : 190) * (1 - (1 - q) ** 3) - i * 34)
    c.globalAlpha = (1 - q) * (i === 0 ? .85 : .55)
    c.strokeStyle = i === 0 ? accent : i === 1 ? '#ffffff' : '#75fff5'
    c.lineWidth = 1.4 + (1 - q) * 2.6
    c.beginPath()
    c.ellipse(0, 97, radius, radius * .16, 0, 0, tau)
    c.stroke()
  }

  // 3) Eşit aralıklı dışa yayılan huzmeler.
  const rayP = unit(age / (legendary ? 1.15 : .85))
  if (rayP < 1) {
    const rays = 12 + rank * 4 + (crystal ? 4 : 0)
    const inner = 44, outer = 70 + (legendary ? 330 : epic ? 270 : 190) * (1 - (1 - rayP) ** 3)
    for (let i = 0; i < rays; i++) {
      const a = i * tau / rays + .16
      const len = outer * (.84 + .16 * Math.cos(i * 2.3 + age * 1.6))
      const grad = c.createLinearGradient(Math.cos(a) * inner, 30 + Math.sin(a) * inner, Math.cos(a) * len, 30 + Math.sin(a) * len)
      grad.addColorStop(0, i % 3 === 0 ? '#ffffff' : accent)
      grad.addColorStop(1, '#00000000')
      c.strokeStyle = grad
      c.globalAlpha = (1 - rayP) * (legendary ? .62 : .5)
      c.lineWidth = i % 2 ? 1.4 : 2.6
      c.beginPath()
      c.moveTo(Math.cos(a) * inner, 30 + Math.sin(a) * inner)
      c.lineTo(Math.cos(a) * len, 30 + Math.sin(a) * len)
      c.stroke()
    }
  }

  // 4) Düzenli dağılan kıvılcımlar.
  const sparks = 26 + rank * 12
  for (let i = 0; i < sparks; i++) {
    const a = i * tau / sparks + .25
    const q = unit(age / (.75 + .85 * noise(i + 5)))
    if (q >= 1) continue
    const r = 54 + (90 + 150 * noise(i + 17)) * (1 - (1 - q) ** 3)
    const x = Math.cos(a) * r
    const y = 30 + Math.sin(a) * r * .78 + 90 * q * q
    if (y > 128) continue
    const twinkle = .6 + .4 * Math.sin(i * 2.1 + age * 14)
    c.save()
    c.translate(x, y)
    c.rotate(a + q * 2.2)
    c.scale(.5 + .5 * (1 - q), 1)
    c.globalAlpha = (1 - q) * twinkle
    c.fillStyle = i % 5 === 0 ? '#ffffff' : i % 3 === 0 ? '#75fff5' : i % 2 ? accent : light
    star(0, 0, (2.4 + 2.4 * noise(i + 3)) * (legendary ? 1.3 : 1))
    c.restore()
  }

  // 5) Epik: mor-camgöbeği kristal kırıkları; Efsanevi: altın kırıklar.
  if (rank >= 4) {
    const shards = legendary ? 18 : 10
    for (let i = 0; i < shards; i++) {
      const a = i * tau / shards + .5
      const q = unit(age / (.8 + .7 * noise(i + 41)))
      if (q >= 1) continue
      const r = 46 + (80 + 130 * noise(i + 9)) * (1 - (1 - q) ** 3)
      const x = Math.cos(a) * r
      const y = 30 + Math.sin(a) * r * .72 + 70 * q * q
      if (y > 126) continue
      c.save()
      c.translate(x, y)
      c.rotate(a + q * 3.4)
      c.scale(.6 + .4 * Math.abs(Math.sin(q * 6 + i)), 1)
      c.globalAlpha = (1 - q) * .95
      c.fillStyle = legendary ? (i % 2 ? '#ffd76a' : '#fff3c4') : (i % 2 ? '#c9a6ff' : '#8fe6ff')
      c.beginPath()
      c.moveTo(0, -9); c.lineTo(5, 0); c.lineTo(0, 9); c.lineTo(-5, 0); c.closePath()
      c.fill()
      c.restore()
    }
  }

  // 6) Shiny: gökkuşağı halkası ve prizmatik kıvılcımlar.
  if (shiny) {
    const q = unit(age / 1.3)
    if (q < 1) {
      const radius = 40 + 210 * (1 - (1 - q) ** 3)
      const grad = c.createLinearGradient(-radius, 0, radius, 0)
      spectrum.forEach((color, i) => grad.addColorStop(i / (spectrum.length - 1), color))
      c.strokeStyle = grad
      c.globalAlpha = (1 - q) * .85
      c.lineWidth = 2 + (1 - q) * 3.5
      c.beginPath()
      c.ellipse(0, 30, radius, radius * .8, 0, 0, tau)
      c.stroke()
    }
    for (let i = 0; i < 16; i++) {
      const a = i * tau / 16 + .3
      const q = unit(age / (.8 + .6 * noise(i + 61)))
      if (q >= 1) continue
      const r = 60 + (100 + 110 * noise(i + 23)) * (1 - (1 - q) ** 3)
      const x = Math.cos(a) * r, y = 30 + Math.sin(a) * r * .8
      const color = spectrum[i % spectrum.length]
      bloom(x, y, 14, 14, color, (1 - q) * .6)
      c.fillStyle = color
      c.globalAlpha = 1 - q
      star(x, y, 4.5 * (1 - q * .5))
    }
  }
  c.restore()
}

// Efsanevi açılışının ardından sönümlenen altın sütun, halkalar ve kıvılcımlar.
export function drawLegendaryAfterglow(c: CanvasRenderingContext2D, la: number) {
  if (la < 0 || la > 2.6) return
  const { bloom } = lightTools(c)
  c.save()
  c.globalCompositeOperation = 'lighter'
  bloom(0, 10, 66, 220, '#fff3b0', Math.exp(-la * 4.2) * .24)
  bloom(0, 30, 380, 330, '#ffcf5a', Math.exp(-la * 2.2) * .2)
  bloom(0, 94, 320, 12, '#fffef8', Math.exp(-la * 3.2) * .34)
  for (let i = 0; i < 3; i++) {
    const p = 1 - (1 - unit((la - i * .13) / .9)) ** 3
    if (p <= 0) continue
    const r = 34 + (340 - i * 56) * p
    c.globalAlpha = (1 - p) * .85
    c.strokeStyle = i === 1 ? '#75fff5' : i === 2 ? '#ffffff' : '#ffe083'
    c.lineWidth = 1.2 + (1 - p) * 2.8
    c.beginPath()
    c.ellipse(0, 97, r, r * .15, 0, 0, tau)
    c.stroke()
  }
  for (let i = 0; i < 72; i++) {
    const q = unit(la / (.7 + 1.1 * noise(5 + i)))
    if (q >= 1) continue
    const a = Math.PI * (.98 + noise(i + 10) * 1.04)
    const r = 60 + (95 + 300 * noise(i)) * (1 - (1 - q) ** 3)
    const x = r * Math.cos(a), y = 94 + r * Math.sin(a) + 150 * q * q
    if (y > 132) continue
    c.globalAlpha = (1 - q) * unit((r - 70) / 50)
    c.save()
    c.translate(x, y)
    c.rotate(a + q * 3)
    c.scale(.2 + .8 * Math.abs(Math.sin(q * 8 + i)), 1)
    c.fillStyle = i % 4 ? '#ffcf51' : '#79fff6'
    c.beginPath()
    c.moveTo(-8, 0); c.lineTo(3, -2); c.lineTo(7, 0); c.lineTo(-3, 2)
    c.fill()
    c.restore()
  }
  c.restore()
}

// Işık toplama evresi: parçacıklar dışarıdan merkeze doğru akar.
export function drawGather(c: CanvasRenderingContext2D, seconds: number, charge: number, rank: number, crystal: boolean, light: string) {
  if (charge <= 0) return
  const { bloom, star } = lightTools(c)
  const count = 18 + rank * 6
  const accent = crystal ? '#8fe6ff' : rank === 5 ? '#ffe08a' : rank === 4 ? '#d7a8ff' : light
  const speed = .42 + charge * .5
  c.save()
  c.globalCompositeOperation = 'lighter'
  c.lineCap = 'round'
  for (let i = 0; i < count; i++) {
    const p = (noise(i + 600) + seconds * (speed + .22 * noise(i + 630))) % 1
    const a = i * tau / count + .2 + p * 1.6
    const r = 190 * (1 - p) ** 1.4 + 20
    const x = Math.cos(a) * r
    const y = 24 + Math.sin(a) * r * .72
    const fade = Math.sin(Math.PI * p) * charge
    // Kısa kuyruk: parçacık merkeze süzülürken iz bırakır.
    const tail = Math.max(0, p - .07)
    const r2 = 190 * (1 - tail) ** 1.4 + 20
    const a2 = i * tau / count + .2 + tail * 1.6
    c.strokeStyle = i % 2 ? accent : light
    c.globalAlpha = fade * .45
    c.lineWidth = 1.4
    c.beginPath()
    c.moveTo(Math.cos(a2) * r2, 24 + Math.sin(a2) * r2 * .72)
    c.lineTo(x, y)
    c.stroke()
    c.fillStyle = i % 3 === 0 ? '#ffffff' : i % 2 ? accent : light
    c.globalAlpha = fade * .9
    star(x, y, 1.6 + 2.2 * (1 - p))
    if (i % 4 === 0) bloom(x, y, 10, 10, accent, fade * .5)
  }
  c.restore()
}
