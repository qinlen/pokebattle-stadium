import { ease, lightTools, noise, tau, unit } from './ceremonyArt'
import { drawChargeCore, drawThreads } from './summonThreads'

// Bu resimde sunağın merkezi (836,590), iki kristalin merkezleri (350,118) ve (1322,118).
export function drawSanctuary(c: CanvasRenderingContext2D, scene: HTMLImageElement, spread: number) {
  const width = Math.min(2.84 * spread, Math.max(2 * spread, 792))
  const scale = width / scene.naturalWidth
  const top = 97 - 590 * scale
  c.save()
  c.drawImage(scene, -width/2, top, width, scene.naturalHeight * scale)
  const shade = c.createLinearGradient(0, top, 0, top+scene.naturalHeight*scale)
  shade.addColorStop(0, '#101c3400')
  shade.addColorStop(.16, '#02082520')
  shade.addColorStop(.60, '#05103055')
  shade.addColorStop(1, '#070e20ef')
  c.fillStyle = shade
  c.fillRect(-width/2, top, width, scene.naturalHeight*scale)
  if (top > -174) {
    const edge = c.createLinearGradient(0,top,0,top+52)
    edge.addColorStop(0,'black')
    edge.addColorStop(1,'transparent')
    c.globalCompositeOperation = 'destination-out'
    c.fillStyle = edge
    c.fillRect(-width/2, top-1, width, 54)
    // Parlama dokusunun siyah zemini şeffaf kenarlarda görünmemeli.
    c.globalCompositeOperation = 'destination-over'
    const sky = c.createLinearGradient(0,top-80,0,top+60)
    sky.addColorStop(0,'#080e20')
    sky.addColorStop(1,'#162943')
    c.fillStyle = sky
    c.fillRect(-spread,-400,spread*2,800)
  }
  c.restore()
  return { x: 486 * scale, y: top + 118 * scale }
}

export function drawAltar(c: CanvasRenderingContext2D, seconds: number, age: number,
  charge: number, gold: boolean, light: string, glow: string, pillar: {x: number; y: number}, surge: HTMLImageElement | null, crystal = false, rank = 3) {
  const { bloom, star } = lightTools(c)
  const gem = gold ? '#ffae2e' : '#a264ff'
  const rim = gold ? '#fff2a1' : '#aefbff'
  const flare = Math.exp(-Math.abs(age) * 4)
  const energy = charge * (1 - ease(age / .9))
  const beam = ease((age + .24) / .34) * (1 - ease((age - .12) / .83))
  c.save()
  c.globalCompositeOperation = 'lighter'
  for (const side of [-1,1]) {
    const x = pillar.x * side, y = pillar.y
    bloom(x,y,crystal ? 68 : 52,crystal ? 98 : 80,gem,crystal ? .3+energy*.74 : .22+energy*.64)
    bloom(x,y,crystal ? 88 : 70,3,rim,crystal ? .24+energy*.62 : .16+energy*.52)
    if (crystal) bloom(x,y,46,46,'#7fe4ff',.22+energy*.5)
  }
  // Işık iki kristalden çıkıp zemindeki mührün merkezinde birleşir.
  drawThreads(c, seconds, age, charge, rank, crystal, light, glow, rim, gem, pillar)
  c.globalAlpha = 1
  bloom(0,97,crystal ? 190 : 144,crystal ? 30 : 24,glow,crystal ? .3+energy*.2 : .28+energy*.22)
  bloom(0,97,crystal ? 128 : 101,crystal ? 14 : 11,light,crystal ? .18+energy*.2 : .16+energy*.22)
  if (crystal) bloom(0,97,150,22,'#6ad8ff',.14+energy*.14)
  drawChargeCore(c, seconds, age, charge, rank, crystal, light)
  for (let i=0; i<3; i++) {
    const p = (seconds*.82+i/3)%1
    const r = 9+115*(age<0 ? 1-p : p)
    c.globalAlpha = Math.sin(Math.PI*p)*(.26+.68*energy)
    c.strokeStyle = i ? light : rim
    c.lineWidth = 1.3
    c.beginPath()
    c.ellipse(0,97,r,r*.142,0,0,tau)
    c.stroke()
  }
  // Epik ve Efsanevi: mühür çevresinde dönen ince ışık yayları.
  if (rank >= 4 && energy > 0) {
    const arcs = rank === 5 ? 3 : 2
    const color = rank === 5 ? '#ffe08a' : '#c9a6ff'
    const radius = rank === 5 ? 104 : 92
    for (let i = 0; i < arcs; i++) {
      c.save()
      c.translate(0, 97)
      c.scale(1, .16)
      c.rotate(seconds * (rank === 5 ? .9 : .7) + i * tau / arcs)
      c.strokeStyle = i === 0 ? color : light
      c.lineWidth = 1.6
      c.globalAlpha = energy * (.55 - i * .12)
      c.beginPath()
      c.arc(0, 0, radius + i * 14, 0, tau * .72)
      c.stroke()
      c.restore()
    }
  }
  // Efsanevi: şarj boyunca mühürden yükselen altın kıvılcımlar.
  if (rank === 5 && charge > 0 && age < 0) {
    for (let i = 0; i < 24; i++) {
      const p = (noise(i + 220) + seconds * (.5 + .3 * noise(i + 240))) % 1
      const x = (noise(i + 260) - .5) * 180
      const y = 97 - p * 200
      c.fillStyle = i % 3 ? '#ffd76a' : '#fff3c4'
      c.globalAlpha = Math.sin(Math.PI * p) * charge * .8
      star(x, y, 1.6 + 1.6 * Math.sin(seconds * 4 + i) ** 2)
    }
  }
  // Işık tek bir noktadan değil, zemindeki mührün üzerinden yükselir.
  const lift = ease((seconds-.28)/1.08)*(1-ease((age+.18)/.8))
  if (lift>0) {
    for (let i=0; i<(crystal ? 64 : 34); i++) {
      const x = (noise(i)-.5)*(crystal ? 240 : 190)
      const p = (noise(i+8)+seconds*(.33+.55*noise(i+44)))%1
      const high = (113+180*noise(i+1))*lift
      const gradient = c.createLinearGradient(x,97,x,97-high)
      gradient.addColorStop(0,light)
      gradient.addColorStop(.28,glow+'a1')
      gradient.addColorStop(1,glow+'00')
      c.fillStyle = gradient
      c.globalAlpha = lift*(.09+.17*Math.sin(p*Math.PI))*(crystal ? 1.3 : 1)
      c.fillRect(x,97-high,1+12*noise(i+2),high)
      c.globalAlpha = (1-p)*lift
      c.fillStyle = i%3 ? light : '#fff'
      c.fillRect(x,97-(1+high)*p,1.2,1+9*p)
    }
    if (crystal) {
      // Kristal: mühürden yükselen dönen kristal parçaları.
      for (let i=0; i<22; i++) {
        const x = (noise(i+150)-.5)*210
        const p = (noise(i+170)+seconds*(.26+.4*noise(i+190)))%1
        const y = 97 - (1+190*noise(i+160))*p*lift
        c.save()
        c.translate(x, y)
        c.rotate(seconds*1.6 + i)
        c.scale(.7 + .4*Math.sin(seconds*2.6 + i), 1)
        c.globalAlpha = lift * Math.sin(p*Math.PI) * .9
        c.fillStyle = i%2 ? '#8fe6ff' : '#d7a8ff'
        const s = 3 + 3*noise(i+180)
        c.beginPath()
        c.moveTo(0,-s); c.lineTo(s*.55,0); c.lineTo(0,s); c.lineTo(-s*.55,0); c.closePath()
        c.fill()
        c.restore()
      }
    }
  }
  if (surge?.naturalWidth) {
    const impact = unit((age+.04)/.44)
    const surgePower = ease((age+.065)/.19)*(1-ease((age-.32)/1.24))
    const kindle = ease((seconds-.53)/1.12)*(1-ease((age+.65)/.56))
    c.globalCompositeOperation = 'screen'
    if (kindle) {
      const ledge = Math.min(1,seconds/2.13)
      const width = 234+131*ledge
      const height = width*surge.naturalHeight/surge.naturalWidth
      c.globalAlpha = kindle*.36
      c.drawImage(surge,-width*.475,97-height*.93,width,height)
    }
    if (surgePower) {
      const width = 288+278*(1-(1-impact)**3)
      const height = width*surge.naturalHeight/surge.naturalWidth
      c.globalAlpha = surgePower*.82
      c.drawImage(surge,-width*.475,97-height*.93,width,height)
    }
    c.globalCompositeOperation = 'lighter'
  }
  bloom(0,98,crystal ? 190 : 158,crystal ? 15 : 12,'#ffffff',crystal ? .24+flare*.3 : .18+flare*.3)
  bloom(0,90,crystal ? 150 : 125,crystal ? 86 : 72,light,beam*(crystal ? .24 : .2))
  for (let i=0; i<(crystal ? 70 : 40); i++) {
    const p = (noise(i+4) + seconds*(.44+noise(i)*.32))%1
    const x = Math.cos(i*2.4+p*.82)*(86+34*p)
    c.fillStyle = crystal ? (i%3 ? '#8fe6ff' : '#ffffff') : i%2 ? rim : 'white'
    c.globalAlpha = (1-p) * (.45 + .55*energy)
    star(x,96-176*p,(2+i%5)*(1-p)*(crystal ? 1.25 : 1))
  }
  c.restore()
}
