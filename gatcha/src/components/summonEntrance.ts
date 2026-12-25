import { ease, lightTools, noise, tau, unit, type Artwork } from './ceremonyArt'

type Context = CanvasRenderingContext2D

const prismColors = ['#66ffea', '#6eaaff', '#d893ff', '#ff87ba', '#ffe680', '#85ffbb']

export function drawShinyHalo(c: Context, age: number, time = age) {
  if (age < -.82) return
  const { star, bloom } = lightTools(c)
  const charge = ease((age + .82) / .82)
  const flare = Math.sin(Math.PI * ease(age / 1.1))
  const radius = 55 + 78 * charge + 22 * flare
  const pulse = .5 + .5 * Math.sin(time * 2.6)
  c.save()
  c.translate(0, -9)
  c.scale(1, .86)
  bloom(0, 0, radius * 1.3, radius * 1.3, '#fff2b0', charge * (.07 + .05 * pulse))
  c.rotate(time * .42)
  const spectrum = c.createLinearGradient(-radius, -radius, radius, radius)
  prismColors.forEach((color, i) => spectrum.addColorStop(i / (prismColors.length - 1), color))
  c.strokeStyle = spectrum
  c.lineCap = 'round'
  for (let i = 0; i < 2; i++) {
    const angle = i * Math.PI
    c.beginPath()
    c.arc(0, 0, radius, angle, angle + Math.PI * charge)
    c.globalAlpha = charge * (.22 + .06 * pulse)
    c.lineWidth = 15 + 13 * flare
    c.stroke()
    c.globalAlpha = charge * .95
    c.lineWidth = 2.2
    c.stroke()
  }
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 24; i++) {
    const a = i * tau / 24
    const twinkle = .5 + .5 * Math.cos(i * 2.6 + time * 4.2)
    const big = i % 4 === 0
    const size = (big ? 8 + 6 * twinkle : 2 + 3 * twinkle) * charge
    const r = radius + (big ? 0 : (10 + noise(i) * 44) * (1 + flare))
    const x = Math.cos(a) * r, y = Math.sin(a) * r
    const color = prismColors[i % prismColors.length]
    bloom(x, y, size * 2.4, size * 2.4, color, charge * (.25 + twinkle * .3))
    c.save()
    c.translate(x, y)
    c.rotate(-time * .42)
    c.globalAlpha = charge * (.65 + .35 * twinkle)
    c.fillStyle = color
    star(0, 0, size * 1.4)
    c.fillStyle = '#ffffff'
    star(0, 0, size * .9)
    c.restore()
  }
  c.restore()
}

// Kaynak resmin gerçek alfa sınırı boyunca hem oluşum cephesini hem kıvılcımları örnekle.
export function prepareEntrance(art: Artwork, rank: number, glow: string, light: string) {
  const n = 320
  const surface = document.createElement('canvas')
  surface.width = surface.height = n
  const layer = surface.getContext('2d', { willReadFrequently: true })!
  layer.translate(n/2,n/2)
  art.draw(layer,n-4,0)
  const src = layer.getImageData(0,0,n,n).data
  const frame = layer.createImageData(n,n)
  const pixels = frame.data
  const delays = new Float32Array(n*n)
  const tones = new Float32Array(n*n)
  const tint = parseInt(glow.slice(1),16)
  const points: number[] = []
  const edges: number[] = []
  const duration = rank === 5 ? 1.65 : rank === 4 ? 1.12 : .74
  for (let i=0; i<n*n; i++) {
    if (!src[4*i+3]) continue
    points.push(i)
    const x = i%n, y = Math.floor(i/n)
    const row = (n/2-y)/(n*art.aspect) + .5
    const turbulence = Math.sin(x*.053+Math.cos(y*.06)*2) + .55*Math.sin(x*.116+y*.142)
    delays[i] = .11 + .69*row + .048*turbulence + .046*noise(i)
    const luminance = (src[i*4]*.3 + src[i*4+1]*.55 + src[i*4+2]*.15)/255
    tones[i] = unit(luminance*.92 + turbulence*.08 + .05)
    if (src[i*4+3] > 80 && (src[(i-2)*4+3] < 80 || src[(i+2)*4+3] < 80 ||
        src[(i-2*n)*4+3] < 80 || src[(i+2*n)*4+3] < 80)) edges.push(i)
  }

  return (c: Context, age: number, time = 0) => {
    const p = unit(1+age/duration)
    if (!p) return
    const swell = Math.sin(Math.PI*unit(age/.61))
    const rise = ease(p)
    const size = (rank === 5 ? 216 : 195)*(.63+.37*rise + .082*swell)
    const center = 97 - size*art.aspect/2 - (3+69*(1-art.aspect))*rise - 17*swell
    const { bloom, star } = lightTools(c)
    c.save()
    c.globalCompositeOperation = 'source-over'
    bloom(0,98,89,9,'#282645',.52*ease(age/.85))
    c.shadowColor = '#0f203f'
    c.shadowBlur = 10
    if (age >= .48) {
      // Açılıştan sonra Pokémon hafifçe nefes alıp süzülür.
      const bob = Math.sin(time * 2.1) * 2.2
      const breathe = 1 + .012 * Math.sin(time * 2.7)
      art.draw(c,size * breathe,center + bob)
      c.restore()
      return
    }
    const fill = p*1.36
    const heat = .78*ease((p-.69)/.31)*(1-ease(age/.35))
    const sweep = age/.48*1.26
    for (const i of points) {
      const j = 4*i
      const d = delays[i]
      const wave = fill-d
      const color = unit((sweep+d-1)*7)
      const edge = unit(1-Math.abs(wave-.055)*6)
      const luma = tones[i]
      const flare = unit(1-Math.abs(wave-.42)*15)
      const hot = unit(heat + edge + flare*.48 + luma*luma*.95)
      const shade = .22+.78*unit(luma*1.62+heat+edge)
      const tintMix = (1-color)*(1-hot)*shade
      const shine = (1-color)*hot
      pixels[j] = src[j]*color + (tint>>16)*tintMix + 255*shine
      pixels[j+1] = src[j+1]*color + (tint>>8&255)*tintMix + 251*shine
      pixels[j+2] = src[j+2]*color + (tint&255)*tintMix + 228*shine
      pixels[j+3] = src[j+3]*unit(wave*10)
    }
    layer.putImageData(frame,0,0)
    c.shadowColor = age < .32 ? light : '#0f203f'
    c.shadowBlur = age < .32 ? 12*(1-ease((age-.16)/.16)) : 10*ease((age-.32)/.16)
    c.drawImage(surface,-size/2,center-size/2,size,size)
    c.shadowBlur = 0
    c.globalCompositeOperation = 'lighter'
    for (let j=0; j<edges.length; j+=5) {
      const i = edges[j]
      const lead = delays[i]-fill
      const x = (i%n/n-.5)*size
      const y = (Math.floor(i/n)/n-.5)*size+center
      if (lead>0 && lead<.4) {
        const q = lead/.4
        const dir = noise(i)>.5 ? 1 : -1
        const px = x+dir*160*q*q+12*Math.sin(i+q*9)*q
        const py = y+(96-y)*q-32*Math.sin(q*Math.PI)
        c.fillStyle = i%2 ? light : '#fff'
        c.globalAlpha = unit(p*7)*(1-q)
        star(px,py,1+3*noise(i+1))
      } else if (lead<=0 && j%3===0) {
        c.fillStyle = '#fff8db'
        c.globalAlpha = (.55+.44*Math.sin(i+age*12))*(1-ease(age/.46))
        star(x,y,1+noise(i)*4)
      }
    }
    c.restore()
  }
}

// Zeminden yükselen izlerin derinliğine göre bir bölümü gövdenin önünden geçer.
export function drawSpirals(c: Context, seconds: number, age: number, rank: number, color: string, front: boolean, crystal = false) {
  const power = ease(seconds/.58)*(1-ease((age+.32)/.72))
  if (!power) return
  const { star } = lightTools(c)
  c.save()
  c.globalCompositeOperation = 'lighter'
  c.lineCap = 'round'
  const speed = seconds*.65 + .32*ease((age+.68)/.68)
  const count = rank >= 4 ? 4 : 2
  for (let j=0; j<count; j++) {
    const phase = j*tau/count+seconds*1.38
    const head = (speed+j/count)%1
    const radius = 104+20*Math.sin(phase)
    let lastX=0, lastY=0
    for (let step=0; step<=56; step++) {
      const u = step/56
      const t = (1+head-.39*(1-u))%1
      const a = phase+t*7.1
      const r = (66+radius*Math.sin(t*Math.PI)*.51)*(1-.63*ease((age+.38)/.4))
      const x = Math.cos(a)*r
      const y = 97-t*247+Math.sin(a)*r*.15
      const alpha = unit(Math.min(t,1-t)*5)*power*u
      if (step && t>.007 && alpha>0 && (Math.sin(a)>0) === front) {
        const bright = crystal ? (j%3 === 0 ? '#c9a6ff' : j%3 === 1 ? '#82fff2' : color) : j%2 ? color : '#82fff2'
        c.beginPath()
        c.moveTo(lastX,lastY)
        c.lineTo(x,y)
        c.strokeStyle = bright
        c.globalAlpha = alpha*(crystal ? .14 : .095)
        c.lineWidth = u*(crystal ? 12 : 9)
        c.stroke()
        c.strokeStyle = u>.84 ? 'white' : bright
        c.globalAlpha = alpha*(crystal ? .95 : .83)
        c.lineWidth = u*(crystal ? 2.2 : 1.75)
        c.stroke()
        if (step===56 || step%4===0) {
          c.fillStyle = bright
          star(x,y,(step===56 ? 8 : u*4)*(crystal ? 1.25 : 1))
        }
      }
      lastX=x
      lastY=y
    }
  }
  c.restore()
}
