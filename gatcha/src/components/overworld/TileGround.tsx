import { memo, useLayoutEffect, useRef } from 'react'
import { terrainCode as cell } from './fieldScenery'
import type { WorldRegion } from '../../types/rpg'
import { decorTileKeys } from './BiomeDecor'

const size = 48
type Context = CanvasRenderingContext2D
type RGB = [number, number, number]
type Palette = { soil: RGB; trail: RGB; stone: RGB; cap: RGB; verge: RGB }

const palettes: Record<string, Palette> = {
  'verdant-meadow': { soil: [135,190,90], trail: [232,191,129], stone: [140,111,90], cap: [105,157,74], verge: [75,142,69] },
  'azure-coast': { soil: [169,199,113], trail: [247,218,157], stone: [164,123,96], cap: [109,163,82], verge: [73,155,95] },
  'obsidian-mines': { soil: [115,106,133], trail: [167,138,121], stone: [92,74,105], cap: [135,120,151], verge: [83,69,105] },
  'crimson-caldera': { soil: [140,95,85], trail: [204,139,94], stone: [98,57,63], cap: [142,77,76], verge: [114,74,57] },
  'aether-ruins': { soil: [162,185,158], trail: [229,208,176], stone: [120,105,146], cap: [171,165,195], verge: [94,150,127] },
  'apex-sanctum': { soil: [198,199,210], trail: [242,227,195], stone: [142,125,157], cap: [206,187,191], verge: [109,147,156] },
}

function hash(x: number, y: number) {
  const h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663)
  return (Math.imul(h ^ h >>> 11, 1597334677) >>> 0) / 4294967296
}

function noise(x: number, y: number) {
  const u = Math.floor(x), v = Math.floor(y)
  const a = x - u, b = y - v
  return (hash(u,v) * (1-a) + hash(u+1,v) * a) * (1-b)
    + (hash(u,v+1) * (1-a) + hash(u+1,v+1) * a) * b - .5
}

const road = (s: string) => '.HM=sP^'.includes(s)
const wet = (s: string) => '~w='.includes(s)

// Facets share a light direction across the entire mountainside.
function outcrop(ctx: Context, volcanic: boolean, rand: () => number, x: number, y: number, r: number) {
  const colors = volcanic
    ? ['#382937','#5e3a40','#805054','#ac6355','#d68363','#99504d']
    : ['#302e49','#49435e','#635876','#81738e','#ae9bb3','#70607e']
  const h = r * (.72 + rand() * .65)
  const peak = (rand() - .54) * r * .7
  const facet = (color: number,...coords: number[]) => {
    ctx.fillStyle = colors[color]
    ctx.beginPath()
    for (let i=0; i<coords.length; i+=2) ctx.lineTo(Math.round(coords[i]),Math.round(coords[i+1]))
    ctx.closePath()
    ctx.fill()
  }
  ctx.save()
  ctx.translate(x,y)
  facet(0,-r,0, -r*.7,-h*.73, peak,-h-1, r*.72,-h*.76, r+1,-1, r*.5,3, -r*.55,4)
  facet(1,peak,-h, r*.66,-h*.74, r,-1, r*.44,1, -r*.4,3)
  facet(2,-r,0, -r*.7,-h*.74, peak,-h, r*.1,-h*.38, -r*.33,2)
  facet(3,-r*.7,-h*.74, peak,-h, r*.66,-h*.74, peak+r*.26,-h*.55, -r*.5,-h*.6)
  facet(4,-r*.7,-h*.74, peak,-h, r*.57,-h*.76, peak,-h*.85, -r*.52,-h*.53)
  facet(5,-r*.58,-h*.43, -r*.49,-h*.68, peak+r*.15,-h*.52, -r*.3,-h*.24)
  ctx.restore()
}

function column(ctx: Context, rand: () => number) {
  const height = 11 + Math.floor(15 * rand())
  ctx.fillStyle = '#51435f80'
  ctx.beginPath()
  ctx.ellipse(27,27,19,8,0,0,Math.PI*2)
  ctx.fill()
  for (const [top, width] of [[27,32],[23,27],[23-height,28]]) {
    ctx.fillStyle = '#806e87'
    ctx.fillRect(24-width/2,top,width,5)
    ctx.fillStyle = '#cfb67e'
    ctx.fillRect(24-width/2,top,width,3)
    ctx.fillStyle = '#fff5cd'
    ctx.fillRect(24-width/2,top,width-3,1)
  }
  const faces = ['#c3afad','#fff2cd','#e8d6c2','#cbbaaf','#b29fa3','#968495']
  faces.forEach((color,i) => {
    ctx.fillStyle = color
    ctx.fillRect(12+i*4,27-height,4,height-4)
  })
  ctx.fillStyle = '#f9e9ce'
  ctx.fillRect(12,20-height,24,4)
  ctx.fillStyle = '#be9565'
  ctx.fillRect(22,26-height,4,5)
}

// Each stamp has a four-neighbour mask. Contact with the next stamp shapes
// its road junctions, bank, cliff face and surface material at each edge.
function paintTile(ctx: Context, region: WorldRegion, x: number, y: number, scale: number) {
  const tile = cell(region,x,y)
  if (wet(tile)) return
  const p = palettes[region.id]
  const n = cell(region,x,y-1), e = cell(region,x+1,y)
  const s = cell(region,x,y+1), w = cell(region,x-1,y)
  const diagonals = [cell(region,x-1,y-1),cell(region,x+1,y-1),cell(region,x-1,y+1),cell(region,x+1,y+1)]
  const coast = region.order === 2
  const sky = region.order >= 5
  const rock = tile === 'R'
  const ax = x * size, ay = y * size
  const pixels = size * scale
  const terrain = ctx.createImageData(pixels,pixels)
  const data = terrain.data
  const path = road(tile)
  const north = road(n), east = road(e), south = road(s), west = road(w)
  const nw = wet(n), ew = wet(e), sw = wet(s), ww = wet(w)
  const shadow = (v: string) => v === 'R' || v === '#' || v === 'h' || v === 'm'
  const above = shadow(n), left = shadow(w)
  for (let py = 0; py < pixels; py++) {
    const j = (py + .5) / scale - .5
    for (let px = 0; px < pixels; px++) {
      const i = (px + .5) / scale - .5
      const X = ax + i, Y = ay + j
      const cluster = noise(X / 19, Y / 13)
      const fleck = noise(X / 4, Y / 3)
      const grain = hash(ax * scale + px, ay * scale + py) - .5
      const detail = cluster * 32 + fleck * 21 + grain * 12
      const wobble = 3 * cluster + 2 * fleck + grain / scale
      const dx = ww && ew ? Math.min(i,47-i) : ww ? i : ew ? 47-i : 48
      const dy = nw && sw ? Math.min(j,47-j) : nw ? j : sw ? 47-j : 48
      const sideX = i < 24 ? w : e, sideY = j < 24 ? n : s
      const nearX = i < 24 ? i : 47-i, nearY = j < 24 ? j : 47-j
      const diagonal = diagonals[Number(i>=24) + 2*Number(j>=24)]
      const corner = wet(diagonal) ? Math.hypot(nearX,nearY) : 48
      const edge = Math.min(dx, dy, (dx+dy-9)*.72, corner) + wobble
      if (edge < 0 && (dx < 6 || dy < 6)) continue
      let tone = detail
      let color = p.soil
      const inside = tile === 'g'
      const boundary = Math.min((sideX === 'g') !== inside ? nearX : 48, (sideY === 'g') !== inside ? nearY : 48,
        (diagonal === 'g') !== inside ? Math.hypot(nearX,nearY) : 48)
      const habitat = (inside ? boundary : -boundary) + wobble*3
      if (habitat > 1) {
        color = p.verge
        tone += habitat < 7 ? 7 : -4
      } else if (tile === 'c') {
        color = p.stone
        tone += 8 + fleck * 30
      }
      if (coast && edge < 20 + wobble * 3) {
        color = p.trail
        tone -= Math.max(0, 8 - edge) * 2 + Math.max(0,edge-12)*3
      }
      if (path) {
        const rx = (i < 24 ? west : east) ? 0 : Math.abs(i - 23.5)
        const ry = (j < 24 ? north : south) ? 0 : Math.abs(j - 23.5)
        const turn = !rx && !ry && Math.abs(i-23.5) > 14 && Math.abs(j-23.5) > 14
        const cornerFill = turn && road(diagonal)
        const dist = cornerFill ? 0 : Math.min(Math.hypot(rx, j - 23.5), Math.hypot(i - 23.5, ry))
          + wobble * 1.6 - (turn ? Math.max(0, 3 - Math.abs(nearX-nearY)) : 0)
        if (dist < 19) {
          color = p.trail
          tone = detail * .73 + (dist > 16 ? -17 : dist > 13 ? -7 : 3)
          if (sky) {
            const row = Math.floor((Y + .5) / 12)
            const u = (X + .5 + row * 11) % 24, v = (Y + .5) % 12
            tone += (hash(Math.floor((X+.5+row*11)/24),row)-.5)*14
            if (v >= 11 || u >= 23) tone -= 31
            else if (v < 1 || u < 1) tone += 11
          }
        } else if (dist < 21) tone -= 15
      }

      if (rock) {
        const side = Math.min(w === 'R' ? 48 : i, e === 'R' ? 48 : 47-i)
        const back = n === 'R' ? 48 : j
        const front = s === 'R' ? 48 : 47-j
        const lip = Math.min(side, back, (side+back-10)*.7, (side+front-11)*.7) + wobble
        const height = front + wobble - Math.max(0, 7-side)
        if (lip > 1 && height > 0) {
          const top = height > 20 && lip > 4
          color = top ? p.cap : p.stone
          if (top) {
            tone += Math.min(lip-4,height-20) < 2 ? 28 : 0
            if (region.order >= 3) tone += noise(X/9,Y/8)*42
          } else {
            const fissure = noise((X+Math.floor(j/9))/6, Math.floor(Y/12)) * 48
            tone += fissure + (height < 4 || lip < 2 ? -47 : height > 17 ? 22 : -10)
            if ((height + 4 * cluster) % 9 < 1.3) tone -= 19
          }
        } else tone -= 31
      }
      if (!rock) {
        const spread = tile === '#' ? Math.hypot(i-24,j-26) : 64
        const cast = Math.min(spread, above ? Math.hypot((i-24)*.8,j+12) : 64, left ? Math.hypot(i+17,(j-24)*.8) : 64)
        tone -= Math.max(0, 25-cast+wobble) * 2.55
      }
      if (edge < 2 && !coast) {
        color = p.stone
        tone = detail - 43
      } else if (sw && s !== '=' && 47-j+wobble < (sky ? 15 : 9)) {
        color = coast ? p.trail : p.stone
        tone = coast ? -14 + detail : detail + noise(X/6,Y/18)*45 - 32 + (47-j)*2
      } else if (edge < 4) tone += 17
      const k = (py * pixels + px) * 4
      data[k] = color[0] + tone
      data[k+1] = color[1] + tone
      data[k+2] = color[2] + tone * .65
      data[k+3] = 255
    }
  }
  ctx.putImageData(terrain,ax * scale,ay * scale)

  // Details stay local to a cell and are stable on re-entry.
  ctx.save()
  ctx.translate(ax,ay)
  let seed = Math.floor(hash(x+31,y+region.order)*1e6)
  const rand = () => hash(++seed, 291)
  const meadow = region.order < 3
  for (let k = 0; k < (path ? 14 : 21); k++) {
    const u = 3+Math.floor(rand()*41), v = 3+Math.floor(rand()*40)
    if (rock && s !== 'R' && v > 24) continue
    const turf = !path && (meadow || tile === 'g' || region.order === 5 && !rock) && !(coast && (nw || ew || sw || ww))
    if (turf && tile !== 'c') {
      ctx.fillStyle = rand() > .5 ? '#24663164' : '#47732970'
      ctx.beginPath()
      ctx.ellipse(u+2,v+.25,2,.65,0,0,Math.PI*2)
      ctx.fill()
      ctx.fillStyle = rand() > .7 ? '#eff997a6' : '#cbeb758a'
      ctx.beginPath()
      ctx.moveTo(u+1,v)
      ctx.lineTo(u,v-2)
      ctx.lineTo(u+1.7,v-1)
      ctx.lineTo(u+2.6,v-3)
      ctx.lineTo(u+2.5,v-.8)
      ctx.lineTo(u+4,v-1.6)
      ctx.lineTo(u+3,v)
      ctx.fill()
      if (rand() > .93) {
        ctx.fillStyle = rand() > .48 ? '#fff6c4' : '#ffdb66'
        ctx.beginPath()
        ctx.ellipse(u+1.5,v-2,1.5,1,0,0,Math.PI*2)
        ctx.fill()
      }
    } else {
      const width = rand() > .84 ? 4 : 2
      ctx.fillStyle = '#45233b48'
      ctx.beginPath()
      ctx.ellipse(u+width/2,v+.25,width/2,.7,0,0,Math.PI*2)
      ctx.fill()
      ctx.fillStyle = '#fff4c880'
      ctx.beginPath()
      ctx.ellipse(u+(width-1)/2,v-.4,(width-1)/2,.6,0,0,Math.PI*2)
      ctx.fill()
    }
  }
  const hasDecor = rock && decorTileKeys(region).has(`${x},${y}`)
  if (rock && hasDecor) {
    // Dekorun oturduğu karede üst üste gevşek kaya çizilmez; doğal düz taş/kül tabanı bırakılır.
    ctx.fillStyle = region.order === 4 ? '#22152644' : '#1b182e3d'
    ctx.beginPath()
    ctx.ellipse(24, 31, 15, 7, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  if (rock && !hasDecor && (region.order === 3 || region.order === 4)) {
    const depth = s === 'R' ? 46 : 25
    const volcanic = region.order === 4
    const start = 9 + rand()*24
    const h = depth * (.56 + rand()*.21)
    for (let k=0; k<3; k++) {
      outcrop(ctx,volcanic,rand,6+rand()*36,9+rand()*(depth-10),4+rand()*7)
    }
    outcrop(ctx,volcanic,rand,start,h,10+rand()*7)
    if (rand() > .38) outcrop(ctx,volcanic,rand,start+5,h+5,4+rand()*5)
  }
  if (rock && !hasDecor && sky && s !== 'R') column(ctx,rand)
  if (region.order === 3 && tile === '.') {
    track(ctx, [n,e,s,w].map(neighbour => neighbour === '.' || neighbour === '='))
  }
  if (tile === '^') {
    ctx.fillStyle = '#5d5059'
    ctx.fillRect(1,0,46,48)
    for (let j=0;j<48;j+=8) {
      ctx.fillStyle = '#b5aaa0'
      ctx.fillRect(5,j,38,5)
      ctx.fillStyle = '#f5e3c2'
      ctx.fillRect(5,j+4,38,1)
      ctx.fillRect(2,j,2,7)
      ctx.fillRect(44,j,2,7)
    }
  }
  ctx.restore()
}

// Join rail centres across seams. Curves use the same gauge as the straights.
function track(ctx: Context, exits: boolean[]) {
  const arms = exits.filter(Boolean).length
  if (!arms) return
  const corner = exits.findIndex((open,i) => open && exits[(i+1)%4])
  const bend = arms === 2 && corner >= 0
  const ties = new Path2D()
  const rails = new Path2D()
  ctx.save()
  ctx.translate(24,24)
  if (bend) {
    ctx.rotate(corner*Math.PI/2)
    for (const radius of [16,32]) {
      rails.moveTo(24, radius-24)
      rails.arc(24,-24,radius,Math.PI/2,Math.PI)
    }
    for (let i=0;i<5;i++) {
      const angle = Math.PI*(.55+i*.1)
      ties.moveTo(24+Math.cos(angle)*11,-24+Math.sin(angle)*11)
      ties.lineTo(24+Math.cos(angle)*37,-24+Math.sin(angle)*37)
    }
  } else {
    exits.forEach((open,i) => {
      if (!open) return
      const dx = [0,1,0,-1][i], dy = [-1,0,1,0][i]
      for (const d of [4,12,20]) {
        ties.moveTo(dx*d-dy*13,dy*d+dx*13)
        ties.lineTo(dx*d+dy*13,dy*d-dx*13)
      }
      const start = arms === 1 ? -1 : exits[(i+2)%4] ? 0 : 8
      for (const r of [-8,8]) {
        rails.moveTo(dx*start+dy*r,dy*start+dx*r)
        rails.lineTo(dx*24+dy*r,dy*24+dx*r)
      }
    })
  }
  const stroke = (path: Path2D, width: number, color: string) => {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke(path)
  }
  stroke(ties,5,'#633d38')
  stroke(ties,3,'#a87755')
  stroke(rails,4,'#3d3446')
  stroke(rails,2,'#d3c1aa')
  ctx.restore()
}

function paintBridge(ctx: Context, region: WorldRegion, x: number, y: number) {
  const n = cell(region,x,y-1), s = cell(region,x,y+1)
  const w = cell(region,x-1,y), e = cell(region,x+1,y)
  const barrier = (v: string) => '~w#RXhm'.includes(v)
  const vertical = n === '=' || s === '=' || (w !== '=' && e !== '=' && barrier(w) && barrier(e))
  const sky = region.order >= 5
  ctx.save()
  ctx.translate((x+.5)*size, (y+.5)*size)
  if (vertical) ctx.rotate(Math.PI / 2)
  ctx.translate(-24,-24)
  const upper = barrier(vertical ? e : n), lower = barrier(vertical ? w : s)
  const top = upper ? 5 : 0, length = 48 - top - (lower ? 5 : 0)
  ctx.fillStyle = '#1a172d66'
  ctx.fillRect(0,top,48,length+4)
  ctx.fillStyle = sky ? '#88738e' : '#57342e'
  ctx.fillRect(0,top,48,length)
  for (let i = 0; i < 48; i+=8) {
    ctx.fillStyle = (sky ? ['#dec5ac','#e5ceb9','#eedac0'] : ['#b77442','#ce8a52','#c88347'])[Math.floor(hash(x+i,y)*3)]
    ctx.fillRect(i,top+1,7,length-3)
    ctx.fillStyle = '#fff1b28a'
    ctx.fillRect(i,top+1,1,length-4)
    ctx.fillRect(i,top+2,7,1)
    ctx.fillStyle = '#47274347'
    ctx.fillRect(i+3,top+7+i%7,1,10)
    ctx.fillRect(i+5,top+19+i%6,1,7)
    ctx.fillRect(i+3,top+4,2,2)
    ctx.fillRect(i+3,top+length-6,2,2)
  }
  for (const j of [upper ? 5 : -1, lower ? 42 : -1]) {
    if (j < 0) continue
    ctx.fillStyle = '#45253f'
    ctx.fillRect(0,j-2,48,5)
    ctx.fillStyle = sky ? '#ebbc71' : '#a36139'
    ctx.fillRect(0,j-2,48,3)
    ctx.fillStyle = '#ffe6a6'
    ctx.fillRect(0,j-2,48,1)
    for (const i of [8,32]) {
      ctx.fillStyle = '#462a32'
      ctx.fillRect(i-4,j-4,8,9)
      ctx.fillStyle = sky ? '#f5dfbb' : '#cc8c4f'
      ctx.fillRect(i-3,j-3,6,5)
      ctx.fillStyle = '#ffdf92'
      ctx.fillRect(i-2,j-3,4,1)
    }
  }
  if (region.order === 3) {
    for (const y of [16,32]) {
      ctx.fillStyle = '#3d3446'
      ctx.fillRect(0,y-2,size,4)
      ctx.fillStyle = '#d3c1aa'
      ctx.fillRect(0,y-1,size,2)
    }
  }
  ctx.restore()
}

function shore(ctx: Context, region: WorldRegion, x: number, y: number) {
  const liquid = cell(region,x,y)
  const lava = liquid === '~' && region.order === 4
  const sky = liquid === '~' && !lava
  ctx.save()
  ctx.translate((x+.5)*size,(y+.5)*size)
  for (const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]) {
    const next = cell(region,x+dx,y+dy)
    if (!wet(next) && next !== ' ') {
      const shade = ctx.createLinearGradient(0,-24,0,dy < 0 ? -12 : -18)
      shade.addColorStop(0, lava ? '#ffed5c' : sky ? '#523c7199' : '#154063aa')
      shade.addColorStop(1,'transparent')
      ctx.fillStyle = shade
      ctx.fillRect(-24,-24,48,13)
      if (!sky) {
        ctx.fillStyle = lava ? '#ffdb54' : '#c6fff7cc'
        for (let i=-24;i<24;i+=3) {
          const h = hash(x*48+i, y*7+dx+dy)
          if (h > .18) ctx.fillRect(i,-23+Math.round(h),3,1)
        }
      }
    }
    ctx.rotate(Math.PI/2)
  }
  ctx.restore()
}

// Draw the same terrain cells once for the field and the small navigation chart.
const cache = new WeakMap<WorldRegion, HTMLCanvasElement>()
let detailed: { region: WorldRegion; layer: HTMLCanvasElement } | undefined

function createGround(region: WorldRegion, scale: number) {
  const layer = document.createElement('canvas')
  layer.width = region.width * size * scale
  layer.height = region.height * size * scale
  const ctx = layer.getContext('2d')!
  ctx.scale(scale,scale)
  return ctx
}

function finishGround(ctx: Context, region: WorldRegion) {
  region.tiles.forEach((row,y) => row.forEach((tile,x) => {
    if (tile === 'bridge') paintBridge(ctx, region,x,y)
    else if (wet(cell(region,x,y))) shore(ctx, region,x,y)
  }))
}

function landscape(region: WorldRegion) {
  const cached = cache.get(region)
  if (cached) return cached
  const ctx = createGround(region,1)
  region.tiles.forEach((row,y) => row.forEach((_,x) => paintTile(ctx, region,x,y,1)))
  finishGround(ctx,region)
  cache.set(region,ctx.canvas)
  return ctx.canvas
}

// Extend only the painted border. The playable grid and pointer coordinates stay local to the map.
export function paintMargins(ctx: Context, layer: HTMLCanvasElement, margin = size) {
  const { width, height } = layer
  ctx.save()
  ctx.scale(-1, 1)
  ctx.drawImage(layer, 0, 0, margin, height, -margin, 0, margin, height)
  ctx.drawImage(layer, width - margin, 0, margin, height, -width - 2 * margin, 0, margin, height)
  ctx.restore()
}

function drawField(ctx: Context, region: WorldRegion) {
  const canvas = ctx.canvas
  const show = (layer: HTMLCanvasElement) => {
    const margin = layer.width / region.width
    canvas.width = layer.width + 2 * margin
    canvas.height = layer.height
    paintMargins(ctx,layer,margin)
    ctx.drawImage(layer,margin,0)
  }
  show(detailed?.region === region ? detailed.layer : landscape(region))

  // Keep the field playable while the higher resolution surface is painted in small batches.
  let frame = 0
  const maxScale = region.width * region.height > 250 ? 2 : 4
  const observer = new ResizeObserver(([entry]) => {
    cancelAnimationFrame(frame)
    const width = entry.contentRect.width * window.devicePixelRatio
    const scale = Math.min(maxScale, Math.ceil(width / ((region.width + 2) * size) - .1))
    if (scale <= 1 || canvas.width >= (region.width + 2) * size * scale) return
    const surface = createGround(region,scale)
    let index = 0
    const paint = () => {
      const deadline = performance.now() + 3.5
      while (index < region.width * region.height) {
        paintTile(surface,region,index % region.width,Math.floor(index / region.width),scale)
        index++
        if (performance.now() >= deadline) {
          frame = requestAnimationFrame(paint)
          return
        }
      }
      finishGround(surface,region)
      detailed = { region, layer: surface.canvas }
      show(surface.canvas)
    }
    frame = requestAnimationFrame(paint)
  })
  observer.observe(canvas)
  return () => {
    observer.disconnect()
    cancelAnimationFrame(frame)
  }
}

export const TileGround = memo(({ region, chart = false }: { region: WorldRegion; chart?: boolean }) => {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const ctx = ref.current!.getContext('2d')!
    if (!chart) return drawField(ctx, region)
    region.tiles.forEach((row,y) => row.forEach((tile,x) => {
      ctx.fillStyle = tile === 'water' || region.order < 4 ? '#319ec3' : region.order >= 5 ? '#8e95cb' : '#ed703f'
      ctx.fillRect(x*size,y*size,size,size)
    }))
    ctx.drawImage(landscape(region),0,0)
    region.tiles.forEach((row,y) => row.forEach((tile,x) => {
      if (cell(region,x,y) !== '#' && tile !== 'grass') return
      ctx.fillStyle = tile === 'grass' ? '#4b9044' : '#285f3a'
      ctx.beginPath()
      ctx.arc((x+.5)*size,(y+.5)*size,23,0,Math.PI*2)
      ctx.fill()
      ctx.fillStyle = '#cbff7c47'
      ctx.beginPath()
      ctx.arc((x+.4)*size,(y+.4)*size,16,0,Math.PI*2)
      ctx.fill()
    }))
  },[region, chart])
  return <canvas aria-hidden="true" className={chart ? 'tile-ground' : 'tile-ground field-surface'} ref={ref}
    width={(region.width + (chart ? 0 : 2))*size} height={region.height*size} />
})

