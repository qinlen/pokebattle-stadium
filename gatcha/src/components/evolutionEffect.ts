import { ease, lightTools, noise, setStage, tau, unit, type Artwork } from './ceremonyArt'

const grid = 256
const firstSize = 164
const finalSize = 208
const foot = 104
const centerY = (art: Artwork, size: number) => foot - size * art.aspect / 2

// İki formun dış hatlarına olan işaretli uzaklıklar yalnızca başlangıçta hesaplanır.
function contour(ctx: CanvasRenderingContext2D, art: Artwork, size: number) {
  ctx.clearRect(-grid/2, -grid/2, grid, grid)
  art.draw(ctx, size, centerY(art, size), 1)
  const alpha = ctx.getImageData(0, 0, grid, grid).data
  const distance = new Float32Array(grid * grid)
  const inside = (i: number) => alpha[4*i+3] >= 128
  for (let i = 0; i < distance.length; i++) {
    const solid = inside(i)
    distance[i] = solid !== inside(i-1) || solid !== inside(i+1) ||
      solid !== inside(i-grid) || solid !== inside(i+grid) ? .5 : grid
  }
  for (const step of [1,-1]) {
    const offset = step*grid
    for (let i = step > 0 ? grid+1 : distance.length-grid-2; i >= grid+1 && i < distance.length-grid-1; i += step) {
      distance[i] = Math.min(distance[i], distance[i-step]+1, distance[i-offset]+1,
        distance[i-offset-step]+1.414, distance[i-offset+step]+1.414)
    }
  }
  for (let i = 0; i < distance.length; i++) if (inside(i)) distance[i] *= -1
  return distance
}

function blendForms(before: Artwork, after: Artwork) {
  const surface = document.createElement('canvas')
  surface.width = surface.height = grid
  const ctx = surface.getContext('2d', {willReadFrequently: true})!
  ctx.translate(grid/2, grid/2)
  const from = contour(ctx, before, firstSize)
  const to = contour(ctx, after, finalSize)
  const frame = ctx.createImageData(grid, grid)
  const pixels = frame.data
  return (c: CanvasRenderingContext2D, mix: number) => {
    for (let i=0; i<from.length; i++) {
      const d = from[i] + (to[i] - from[i]) * mix
      const j = i*4
      pixels[j+3] = 255 * unit(.5-d)
      if (d > .5) continue
      const edge = unit(1 + d/7)
      pixels[j] = 255 - 107*edge
      pixels[j+1] = 255 - 15*edge
      pixels[j+2] = 255
    }
    ctx.putImageData(frame, 0, 0)
    c.drawImage(surface, -grid/2, -grid/2)
  }
}

export type EvolutionPhase = 'charge' | 'silhouette' | 'formed' | 'reveal'

export function playTransformation(canvas: HTMLCanvasElement, before: Artwork, after: Artwork,
  color: string, advance: (phase: EvolutionPhase) => void) {
  const c = canvas.getContext('2d')!
  const { bloom, star } = lightTools(c)
  const morph = blendForms(before, after)
  const start = performance.now()
  let frame = 0
  let phase: EvolutionPhase = 'charge'
  function render(now: number) {
    const t = Math.max(0, (now-start)/1000)
    if (t >= 4.15) { advance('reveal'); return }
    const next = t < 1.08 ? 'charge' : t < 2.44 ? 'silhouette' : 'formed'
    if (next !== phase) { phase = next; advance(phase) }
    const spread = setStage(canvas,c)
    const progress = unit((t-1.08)/1.36)
    const mix = ease(progress)
    const age = t-2.44
    const energy = ease(t/1.08)*(1-ease(age/.63))
    const burst = Math.exp(-Math.abs(age)*6)
    const light = age < 0 ? '#74eeff' : '#ffea85'
    c.save()
    c.globalCompositeOperation = 'lighter'
    bloom(0,0,330,249,color,.58+.38*burst)
    bloom(0,0,158,166,'#476bff',.28+energy*.24)
    c.fillStyle = '#dbfdff'
    for (let i=0; i<108; i++) {
      const x = spread*(noise(i)*2-1)
      const y = 136-(noise(i+1)*340+t*(10+i%25))%340
      c.globalAlpha = .32+.29*Math.sin(i+t*3)
      star(x,y,1+i%4)
    }

    // Kıvrımların öndeki yarısı silüetten sonra çizilir.
    function orbit(front: boolean) {
      if (age >= .54) return
      c.save()
      c.lineCap = 'round'
      for (let band=0; band<3; band++) {
        const angle = t*2.8 + band*tau/3 + 6*progress
        const pathRadius = 130 - 32*energy + 53*ease(age/.6)
        for (let i=0; i<54; i++) {
          const p = i/54
          const theta = angle + p*4
          if ((Math.sin(theta)>0) !== front) continue
          const y = 121 - ((t*.38+band/3+.18*p)%1)*250
          const alpha = Math.sin(Math.PI*(121-y)/250) * p * (1-ease(age/.54))
          const x = pathRadius*Math.cos(theta)
          c.globalAlpha = alpha * (front ? .74 : .54)
          c.strokeStyle = band === 1 ? '#ffdc78' : '#90faff'
          c.lineWidth = (.65+energy*2.7)*p
          c.beginPath()
          c.moveTo(x,y)
          c.lineTo(pathRadius*Math.cos(theta+.08),y-.86)
          c.stroke()
          if (i%5 === 3) {
            c.fillStyle = 'white'
            star(x,y,2+4*p)
          }
        }
      }
      c.restore()
    }
    orbit(false)
    bloom(0,113,186,18,light,.58+.34*energy)
    for (let ring=0; ring<3; ring++) {
      const q = (t*.95+ring/3)%1
      c.globalAlpha = (1-q)*(.5+.4*energy)
      c.lineWidth = 1.6-q
      c.strokeStyle = light
      c.beginPath()
      c.ellipse(0,113,40+q*138,5+q*17,0,0,tau)
      c.stroke()
    }
    c.globalAlpha = 1
    if (age > 0 && age < .82) {
      const p = 1-(1-unit(age/.82))**3
      c.strokeStyle = 'white'
      c.lineWidth = 3-2*p
      c.globalAlpha = (1-p)**.6
      c.beginPath()
      c.arc(0,0,67+212*p,0,tau)
      c.stroke()
      for (let i=0; i<30; i++) {
        c.rotate(tau/30)
        const length = (113+150*noise(i))*p
        c.globalAlpha = (1-p)*.7
        c.fillStyle = i%2 ? light : '#baffff'
        c.beginPath()
        c.moveTo(-3,44)
        c.lineTo(0,59+length)
        c.lineTo(3,44)
        c.fill()
      }
    }
    c.save()
    c.globalCompositeOperation = 'source-over'
    c.globalAlpha = 1
    const scale = 1 + .08*Math.sin(Math.PI*unit(age/.48))
    c.translate(0, foot * (1-scale))
    c.scale(scale,scale)
    c.shadowColor = light
    c.shadowBlur = 8 + 15*energy
    if (progress === 0) before.draw(c, firstSize, centerY(before, firstSize), ease((t-.56)/.52))
    else if (progress < 1) morph(c, mix)
    else after.draw(c, finalSize, centerY(after, finalSize), 1-ease(age/.48))
    c.restore()
    orbit(true)
    bloom(0,0,260,7,'#ffffff',burst)
    bloom(0,0,180,152,light,burst*.74)
    for (let i=0; i<88; i++) {
      const a = i*2.4 + Math.min(t,2.44)*.8
      const p = age < 0 ? (noise(i+56)+t*.62)%1 : unit(age/(.65+noise(i)*1.29))
      if (p >= 1) continue
      const r = age < 0 ? 216-150*p : 58 + (97+noise(i+11)*158)*(1-(1-p)**3)
      const x = r*Math.cos(a), y = r*Math.sin(a)*.72 + (age < 0 ? 0 : 116*p*p)
      c.globalAlpha = (age < 0 ? Math.sin(p*Math.PI) : 1-p)*unit((135-y)/23)
      c.fillStyle = i%3 ? light : 'white'
      star(x,y,(i%7+2)*(age<0 ? .68 : 1))
    }
    c.restore()
    frame = requestAnimationFrame(render)
  }
  frame = requestAnimationFrame(render)
  return () => cancelAnimationFrame(frame)
}
