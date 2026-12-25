import { ease, lightTools, noise, tau } from './ceremonyArt'

// Açılış bittikten sonra Pokémon izlenirken sahnenin canlı kalmasını sağlayan ortam katmanı.
export function drawAmbient(c: CanvasRenderingContext2D, seconds: number, age: number, rank: number,
  crystal: boolean, light: string, glow: string, front: boolean) {
  if (age <= 0) return
  const settle = ease((age - .25) / 1.05)
  if (settle <= 0) return
  const { bloom, star } = lightTools(c)
  const legendary = rank === 5
  const pulse = .5 + .5 * Math.sin(seconds * 2.2)
  const centerY = 20
  c.save()
  c.globalCompositeOperation = 'lighter'

  if (!front) {
    bloom(0, centerY, legendary ? 260 : 200, legendary ? 240 : 190,
      legendary ? '#ffcf5a' : glow, settle * (legendary ? .22 + .1 * pulse : .1 + .05 * pulse))
    if (crystal) bloom(0, centerY, 235, 215, '#7b4dff', settle * (.1 + .05 * pulse))
    if (legendary) {
      // Dönen altın güneş ışınları.
      c.save()
      c.translate(0, centerY)
      c.rotate(seconds * .16)
      for (let i = 0; i < 28; i++) {
        const a = i * tau / 28
        const len = 190 + 70 * Math.sin(i * 1.9 + seconds * 1.4)
        const ray = c.createLinearGradient(Math.cos(a) * 40, Math.sin(a) * 40, Math.cos(a) * len, Math.sin(a) * len)
        ray.addColorStop(0, i % 2 ? '#ffe9a8' : '#ffc24d')
        ray.addColorStop(1, '#00000000')
        c.strokeStyle = ray
        c.globalAlpha = settle * (.1 + .08 * Math.sin(i * 2.3 + seconds * 1.8))
        c.lineWidth = i % 3 ? 2.2 : 4.5
        c.beginPath()
        c.moveTo(Math.cos(a) * 40, Math.sin(a) * 40)
        c.lineTo(Math.cos(a) * len, Math.sin(a) * len)
        c.stroke()
      }
      c.restore()
    }
    if (crystal) {
      // Ters yönde dönen prizmatik huzmeler.
      c.save()
      c.translate(0, centerY)
      c.rotate(-seconds * .14)
      for (let i = 0; i < 10; i++) {
        const a = i * tau / 10
        const len = 210 + 60 * Math.sin(i * 1.7 + seconds * 1.2)
        const ray = c.createLinearGradient(Math.cos(a) * 30, Math.sin(a) * 30, Math.cos(a) * len, Math.sin(a) * len)
        ray.addColorStop(0, i % 2 ? '#d9b8ff' : '#8fe6ff')
        ray.addColorStop(1, '#00000000')
        c.strokeStyle = ray
        c.globalAlpha = settle * (.1 + .07 * Math.sin(i * 2.1 + seconds * 2))
        c.lineWidth = i % 2 ? 2 : 3.5
        c.beginPath()
        c.moveTo(Math.cos(a) * 30, Math.sin(a) * 30)
        c.lineTo(Math.cos(a) * len, Math.sin(a) * len)
        c.stroke()
      }
      c.restore()
    }
  }

  // Pokémon çevresinde zıt yönlerde dönen parıltılar.
  const orbitCount = legendary ? 24 : crystal ? 16 : 10
  for (let i = 0; i < orbitCount; i++) {
    const dir = i % 2 ? 1 : -1
    const a = i * tau / orbitCount + seconds * .55 * dir + i * .3
    const rx = (legendary ? 155 : 128) + 22 * Math.sin(seconds * 1.3 + i)
    const y = centerY + Math.sin(a) * rx * .34
    if ((Math.sin(a) > 0) !== front) continue
    const x = Math.cos(a) * rx
    const twinkle = .5 + .5 * Math.sin(seconds * 3.6 + i * 1.7)
    const col = legendary ? (i % 3 ? '#ffe08a' : '#ffffff')
      : crystal ? (i % 3 === 0 ? '#ffffff' : i % 2 ? '#8fe6ff' : '#d7a8ff')
        : (i % 2 ? light : '#ffffff')
    bloom(x, y, 7 + 6 * twinkle, 7 + 6 * twinkle, col, settle * (.35 + .35 * twinkle))
    c.fillStyle = col
    c.globalAlpha = settle * (.55 + .45 * twinkle)
    star(x, y, (legendary ? 3.4 : 2.6) + 2.2 * twinkle)
  }

  // Zeminden yükselen ışık zerreleri.
  const motes = legendary ? 64 : crystal ? 46 : 28
  for (let i = 0; i < motes; i++) {
    const p = (noise(i + 500) + seconds * (.09 + .08 * noise(i + 530))) % 1
    const x = (noise(i + 560) - .5) * (legendary ? 300 : 250) + 10 * Math.sin(seconds * 1.4 + i)
    const y = 97 - p * (legendary ? 260 : 220)
    const col = legendary ? (i % 4 ? '#ffd76a' : '#fff3c4')
      : crystal ? (i % 3 ? '#9fe9ff' : '#d7a8ff') : light
    c.fillStyle = col
    c.globalAlpha = Math.sin(Math.PI * p) * settle * (.5 + .4 * Math.sin(seconds * 3 + i))
    if (i % 5 === 0) star(x, y, 1.8 + 1.6 * Math.sin(seconds * 2.4 + i) ** 2)
    else c.fillRect(x, y, 1.2, 2 + (i % 3))
  }

  if (front) {
    // Zemindeki genişleyen ışık halkaları.
    const rings = legendary ? 3 : 2
    for (let i = 0; i < rings; i++) {
      const p = (seconds * (legendary ? .42 : .34) + i / rings) % 1
      const r = 34 + (legendary ? 170 : 130) * p
      c.globalAlpha = settle * (1 - p) * (legendary ? .55 : .4)
      c.strokeStyle = legendary ? (i % 2 ? '#ffe08a' : '#ffb84d')
        : crystal ? (i % 2 ? '#8fe6ff' : '#d7a8ff') : light
      c.lineWidth = 1.2 + (1 - p) * 1.6
      c.beginPath()
      c.ellipse(0, 97, r, r * .16, 0, 0, tau)
      c.stroke()
    }
    if (legendary) {
      // Yükselen altın ışık sütunu.
      const grad = c.createLinearGradient(0, 97, 0, -150)
      grad.addColorStop(0, '#ffd76a')
      grad.addColorStop(.5, '#ffb84d80')
      grad.addColorStop(1, '#ffb84d00')
      c.fillStyle = grad
      c.globalAlpha = settle * (.22 + .08 * pulse)
      c.fillRect(-34, -150, 68, 247)
      bloom(0, 97, 120, 16, '#ffe9a8', settle * (.4 + .2 * pulse))
      // Ön yörüngede dönen altın kıvılcımlar.
      for (let i = 0; i < 10; i++) {
        const a = i * tau / 10 - seconds * .7
        const rx = 162 + 20 * Math.sin(seconds * 1.5 + i)
        const y = centerY + Math.sin(a) * rx * .34
        if (Math.sin(a) <= 0) continue
        const x = Math.cos(a) * rx
        const twinkle = .5 + .5 * Math.sin(seconds * 4 + i)
        bloom(x, y, 10 + 6 * twinkle, 10 + 6 * twinkle, '#ffd76a', settle * (.4 + .3 * twinkle))
        c.fillStyle = '#fff6d0'
        c.globalAlpha = settle * (.6 + .4 * twinkle)
        star(x, y, 4 + 2.5 * twinkle)
      }
    }
    if (crystal) {
      // Ön yörüngede dönen kristal parçaları.
      for (let i = 0; i < 12; i++) {
        const a = i * tau / 12 + seconds * .5
        const rx = 138 + 18 * Math.sin(seconds * 1.1 + i)
        const y = centerY + Math.sin(a) * rx * .34
        if (Math.sin(a) <= 0) continue
        const x = Math.cos(a) * rx
        c.save()
        c.translate(x, y)
        c.rotate(a + seconds * 1.8)
        c.scale(.7 + .4 * Math.sin(seconds * 2.4 + i), 1)
        c.globalAlpha = settle * (.55 + .35 * Math.sin(seconds * 3 + i))
        c.fillStyle = i % 2 ? '#8fe6ff' : '#d7a8ff'
        const s = 4 + 2 * Math.sin(seconds * 2 + i)
        c.beginPath()
        c.moveTo(0, -s); c.lineTo(s * .55, 0); c.lineTo(0, s); c.lineTo(-s * .55, 0); c.closePath()
        c.fill()
        c.fillStyle = '#ffffffcc'
        c.beginPath()
        c.moveTo(0, -s); c.lineTo(s * .55, 0); c.lineTo(0, 2); c.closePath()
        c.fill()
        c.restore()
      }
    }
  }
  c.restore()
}
