import { memo, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import sceneryUrl from '../../assets/maps/route-scenery.webp'
import { useCanvasRecovery } from './useCanvasRecovery'
import { cottageAt, dockAt, gateAt, terrainCode as cell, treeAt } from './fieldScenery'
import type { WorldRegion } from '../../types/rpg'
import { decorTileKeys } from './BiomeDecor'
import { backPortalFor } from '../../data/fieldExtras'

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
  const ux0 = Math.imul(u, 73856093), ux1 = Math.imul(u + 1, 73856093)
  const vy0 = Math.imul(v, 19349663), vy1 = Math.imul(v + 1, 19349663)
  const h00 = (Math.imul((ux0 ^ vy0) ^ ((ux0 ^ vy0) >>> 11), 1597334677) >>> 0)
  const h10 = (Math.imul((ux1 ^ vy0) ^ ((ux1 ^ vy0) >>> 11), 1597334677) >>> 0)
  const h01 = (Math.imul((ux0 ^ vy1) ^ ((ux0 ^ vy1) >>> 11), 1597334677) >>> 0)
  const h11 = (Math.imul((ux1 ^ vy1) ^ ((ux1 ^ vy1) >>> 11), 1597334677) >>> 0)
  return ((h00 * (1 - a) + h10 * a) * (1 - b) + (h01 * (1 - a) + h11 * a) * b) * (1 / 4294967296) - .5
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

const scratchImages = new Map<number, ImageData>()

function getScratchImage(ctx: Context, pixels: number, clear: boolean) {
  let img = scratchImages.get(pixels)
  if (!img) {
    img = ctx.createImageData(pixels, pixels)
    scratchImages.set(pixels, img)
  } else if (clear) {
    img.data.fill(0)
  }
  return img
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
  const path = road(tile)
  const north = road(n), east = road(e), south = road(s), west = road(w)
  const nw = wet(n), ew = wet(e), sw = wet(s), ww = wet(w)
  const anyWet = nw || ew || sw || ww || wet(diagonals[0]) || wet(diagonals[1]) || wet(diagonals[2]) || wet(diagonals[3])
  const terrain = getScratchImage(ctx, pixels, anyWet)
  const data = terrain.data
  const inside = tile === 'g'
  const hasGrassBoundary = inside
    ? (n !== 'g' || e !== 'g' || s !== 'g' || w !== 'g' || diagonals[0] !== 'g' || diagonals[1] !== 'g' || diagonals[2] !== 'g' || diagonals[3] !== 'g')
    : (n === 'g' || e === 'g' || s === 'g' || w === 'g' || diagonals[0] === 'g' || diagonals[1] === 'g' || diagonals[2] === 'g' || diagonals[3] === 'g')
  const lowerLeft = s === 'w' && !wet(diagonals[2])
  const lowerRight = s === 'w' && !wet(diagonals[3])
  const shadow = (v: string) => v === 'R' || v === '#'
  const above = shadow(n), left = shadow(w)
  const invScale = 1 / scale
  const axScaled = ax * scale, ayScaled = ay * scale
  for (let py = 0; py < pixels; py++) {
    const j = (py + .5) * invScale - .5
    const Y = ay + j
    const sideY = j < 24 ? n : s
    const nearY = j < 24 ? j : 47 - j
    const diagRow = j >= 24 ? 2 : 0
    const dy = nw && sw ? (j < 47 - j ? j : 47 - j) : nw ? j : sw ? 47 - j : 48
    const rowOff = py * pixels
    for (let px = 0; px < pixels; px++) {
      const i = (px + .5) * invScale - .5
      const X = ax + i
      const cluster = noise(X / 19, Y / 13)
      const fleck = noise(X / 4, Y / 3)
      const grain = hash(axScaled + px, ayScaled + py) - .5
      const detail = cluster * 32 + fleck * 21 + grain * 12
      const wobble = 4.5 * cluster + 2 * fleck + grain * invScale
      const sideX = i < 24 ? w : e
      const nearX = i < 24 ? i : 47 - i
      const diagonal = diagonals[(i >= 24 ? 1 : 0) + diagRow]
      let edge = 48 + wobble
      if (anyWet) {
        const dx = ww && ew ? (i < 47 - i ? i : 47 - i) : ww ? i : ew ? 47 - i : 48
        let corner = wet(diagonal) ? Math.sqrt(nearX * nearX + nearY * nearY) : 48
        let shoreX = dx, shoreY = dy
        if (nearX < 20 && nearY < 20) {
          if (diagonal === 'w' && !wet(sideX) && !wet(sideY)) {
            const a = 20 + nearX, b = 20 + nearY
            corner = Math.sqrt(a * a + b * b) - 20
          }
          if (!wet(diagonal)) {
            if (sideX === 'w' && !wet(sideY)) {
              const a = 20 + nearX, b = 20 - nearY
              shoreX = Math.sqrt(a * a + b * b) - 20
            }
            if (sideY === 'w' && !wet(sideX)) {
              const a = 20 + nearY, b = 20 - nearX
              shoreY = Math.sqrt(a * a + b * b) - 20
            }
          }
        }
        edge = Math.min(shoreX, shoreY, (dx + dy - 9) * .72, corner) + wobble
        if (edge < 0 && (dx < 6 || dy < 6)) continue
      }
      let tone = detail
      let color = p.soil
      let habitat = (inside ? 48 : -48) + wobble * 3
      if (hasGrassBoundary) {
        const bx = (sideX === 'g') !== inside ? nearX : 48
        const by = (sideY === 'g') !== inside ? nearY : 48
        const bd = (diagonal === 'g') !== inside ? Math.sqrt(nearX * nearX + nearY * nearY) : 48
        const boundary = bx < by ? (bx < bd ? bx : bd) : (by < bd ? by : bd)
        habitat = (inside ? boundary : -boundary) + wobble * 3
      }
      if (habitat > 1) {
        color = p.verge
        tone += habitat < 7 ? 7 : -4
      } else if (tile === 'c') {
        tone += 3 + fleck * 30
      }
      if (coast && edge < 20 + wobble * 3) {
        color = p.trail
        tone -= Math.max(0, 8 - edge) * 2 + Math.max(0, edge - 12) * 3
      }
      let worn = 0
      if (path) {
        const di = i - 23.5, dj = j - 23.5
        const absDi = di < 0 ? -di : di, absDj = dj < 0 ? -dj : dj
        const rx = (i < 24 ? west : east) ? 0 : absDi
        const ry = (j < 24 ? north : south) ? 0 : absDj
        const turn = !rx && !ry && absDi > 14 && absDj > 14
        const cornerFill = turn && road(diagonal)
        const d1 = Math.sqrt(rx * rx + dj * dj)
        const d2 = Math.sqrt(di * di + ry * ry)
        const dist = cornerFill ? 0 : (d1 < d2 ? d1 : d2)
          + wobble * 1.6 - (turn ? Math.max(0, 3 - Math.abs(nearX - nearY)) : 0)
        if (dist < 19) {
          color = p.trail
          tone = detail * .8 + (dist > 16 ? -12 : dist > 13 ? -5 : 3)
          if (region.order < 3) worn = Math.max(0, (dist - 13) * .128)
          if (sky) {
            const row = Math.floor((Y + .5) / 12)
            const u = (X + .5 + row * 11) % 24, v = (Y + .5) % 12
            tone += (hash(Math.floor((X + .5 + row * 11) / 24), row) - .5) * 14
            if (v >= 11 || u >= 23) tone -= 31
            else if (v < 1 || u < 1) tone += 11
          }
        } else if (dist < 21) tone -= 9
      }

      if (rock) {
        const side = Math.min(w === 'R' ? 48 : i, e === 'R' ? 48 : 47 - i)
        const back = n === 'R' ? 48 : j
        const front = s === 'R' ? 48 : 47 - j
        const lip = Math.min(side, back, (side + back - 10) * .7, (side + front - 11) * .7) + wobble
        const height = front + wobble - Math.max(0, 7 - side)
        if (lip > 1 && height > 0) {
          const top = height > 20 && lip > 4
          color = top ? p.cap : p.stone
          if (top) {
            tone += Math.min(lip - 4, height - 20) < 2 ? 28 : 0
            if (region.order >= 3) tone += noise(X / 9, Y / 8) * 42
          } else {
            const fissure = noise((X + Math.floor(j / 9)) / 6, Math.floor(Y / 12)) * 48
            tone += fissure + (height < 4 || lip < 2 ? -47 : height > 17 ? 22 : -10)
            if ((height + 4 * cluster) % 9 < 1.3) tone -= 19
          }
        } else {
          // Yumuşak taban gölgesi: kaya kenarından karo sınırına doğru sıfıra sönümlenir (köşeli iz bırakmaz).
          const borderDist = Math.min(side, back, front)
          const edgeT = Math.max(0, Math.min(1, borderDist / 7))
          tone -= 26 * edgeT * edgeT * (3 - 2 * edgeT)
        }
      }
      if (!rock && (tile === '#' || above || left)) {
        const smooth01 = (v: number) => {
          const t = Math.max(0, Math.min(1, v))
          return t * t * (3 - 2 * t)
        }
        const organic = .86 + .14 * cluster
        let castDrop = 0
        if (tile === '#') {
          const spread = Math.hypot(i - 24, j - 26)
          castDrop = Math.max(castDrop, 28 * smooth01((21 - spread) / 14) * organic)
        }
        if (above) {
          const fadeV = smooth01((19 - j + wobble * .45) / 19)
          const fadeL = shadow(diagonals[0]) ? 1 : smooth01(i / 14)
          const fadeR = shadow(diagonals[1]) ? 1 : smooth01((47 - i) / 14)
          castDrop = Math.max(castDrop, 26 * fadeV * fadeL * fadeR * organic)
        }
        if (left) {
          const fadeH = smooth01((16 - i + wobble * .4) / 16)
          const fadeT = shadow(diagonals[0]) ? 1 : smooth01(j / 14)
          const fadeB = shadow(diagonals[2]) ? 1 : smooth01((47 - j) / 14)
          castDrop = Math.max(castDrop, 22 * fadeH * fadeT * fadeB * organic)
        }
        if (castDrop > 0) tone -= castDrop
      }
      if (edge < 2 && !coast) {
        color = p.stone
        tone = detail - 43
      } else if (sw && s !== '=' && 47 - j + wobble < (sky ? 15 : 9) -
        Math.max(0, lowerLeft ? 15 - i : 0, lowerRight ? i - 32 : 0)) {
        color = coast ? p.trail : p.stone
        tone = coast ? -14 + detail : detail + noise(X / 6, Y / 18) * 45 - 32 + (47 - j) * 2
      } else if (edge < 4) tone += 17
      let blend = worn
      if (tile === 'c' && color === p.soil) {
        // Kristal zemini komşu kristal karolarıyla birleşir, dış sınıra varmadan sıfıra sönümlenir (kare artefakt üretmez).
        const dxC = Math.min(w === 'c' ? 48 : i, e === 'c' ? 48 : 47 - i)
        const dyC = Math.min(n === 'c' ? 48 : j, s === 'c' ? 48 : 47 - j)
        const cornerC = Math.hypot(Math.max(0, 16 - dxC), Math.max(0, 16 - dyC))
        let inset = Math.min(dxC, dyC, 16 - cornerC)
        if (sideX === 'c' && sideY === 'c' && diagonal !== 'c') {
          inset = Math.min(inset, Math.hypot(nearX, nearY))
        }
        const edgeT = Math.max(0, Math.min(1, (inset - 1.5) / 11))
        const smoothEdge = edgeT * edgeT * (3 - 2 * edgeT)
        blend = 0.62 * smoothEdge * Math.max(0, Math.min(1, 0.78 + wobble * 0.06))
      }
      if (!rock && edge > 4 && tile !== 'c') {
        if (color === p.verge) blend = Math.max(0, .55 - habitat * .054)
        else if (color === p.soil) blend = Math.max(0, .45 + habitat * .054)
        else if (coast && !path) blend = Math.min(1, Math.max(0, (edge - 7 - wobble * 2) * .081))
      }
      const into = tile === 'c' ? p.stone : color === p.soil ? p.verge : p.soil
      const k = (rowOff + px) << 2
      data[k] = color[0] + (into[0] - color[0]) * blend + tone
      data[k + 1] = color[1] + (into[1] - color[1]) * blend + tone
      data[k + 2] = color[2] + (into[2] - color[2]) * blend + tone * .65
      data[k + 3] = 255
    }
  }
  // putImageData tuvalin ötelemesini kullanmaz.
  ctx.putImageData(terrain,(ax + size) * scale,ay * scale)

  // Details stay local to a cell and are stable on re-entry.
  ctx.save()
  ctx.translate(ax,ay)
  let seed = Math.floor(hash(x+31,y+region.order)*1e6)
  const rand = () => hash(++seed, 291)
  const meadow = region.order < 3
  if (coast && (nw || ew || sw || ww) && !rock) {
    for (let i = 0; i < 18; i++) {
      const u = 5 + 38 * hash(ax + i, ay), v = 5 + 38 * hash(ay + i, ax)
      if (Math.min(nw ? v : 48, ew ? 48 - u : 48, sw ? 48 - v : 48, ww ? u : 48) > 13) continue
      ctx.fillStyle = i % 3 ? '#ac6b434f' : '#fff2beae'
      ctx.fillRect(u, v, 1 + hash(i, ax) * 1.6, .8)
    }
  }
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
  if (region.order === 1 && tile === 'g' && hasGrassBoundary) {
    for (let i = 0; i < 4; i++) {
      if (!road([n, e, s, w][i])) continue
      for (let j = 0; j < 4; j++) {
        const along = 6 + hash(ax + j, ay + i) * 36, inset = 4 + hash(ay + j, ax + i) * 5
        const u = i % 2 ? (i === 1 ? size - inset : inset) : along
        const v = i % 2 ? along : i === 2 ? size - inset : inset
        for (let k = -1; k <= 1; k++) {
          ctx.fillStyle = k === 0 ? '#c6db6acc' : '#54813ebb'
          ctx.beginPath()
          ctx.moveTo(u - 1, v)
          ctx.quadraticCurveTo(u, v - 3, u + 3.6 * k, v - 4.5 + k * k)
          ctx.lineTo(u + 1, v)
          ctx.fill()
        }
      }
    }
  }
  if (region.order === 4 && anyWet) {
    for (let i = 0; i < 4; i++) {
      if ([n, e, s, w][i] !== '~') continue
      ctx.save()
      ctx.translate(24, 24)
      ctx.rotate(i * Math.PI / 2)
      ctx.translate(-24, -24)
      for (let j = 0; j < 9; j++) {
        const u = 3 + j * 5.2, v = 3 + hash(ax + j, ay + i) * 4
        ctx.fillStyle = j % 2 ? '#602739b0' : '#402036b0'
        ctx.beginPath()
        ctx.moveTo(u - 3, 1)
        ctx.lineTo(u + 2.5, 1)
        ctx.lineTo(u + 2, v)
        ctx.lineTo(u - 2, v + .6)
        ctx.fill()
        ctx.fillStyle = '#ff982bbd'
        ctx.fillRect(u - 2, 1, 3.7, .8)
      }
      ctx.restore()
    }
  }
  if (region.order === 5 && (path || rock)) {
    const u = 9 + hash(x, y) * 29, v = rock ? 34 : 4 + hash(y, x) * 39
    ctx.strokeStyle = '#69577770'
    ctx.lineWidth = .7
    ctx.beginPath()
    ctx.moveTo(u - 6, v - 3)
    ctx.lineTo(u, v)
    ctx.lineTo(u - 1, v + 2)
    ctx.lineTo(u + 5, v + 4)
    ctx.stroke()
    for (let i = 0; i < (rock ? 8 : 3); i++) {
      const px = u + hash(ax + i, ay) * 13 - 6, py = v + hash(ay + i, ax) * 7 - 3
      ctx.fillStyle = '#675a7480'
      ctx.fillRect(px, py, 2.4, 1.5)
      ctx.fillStyle = '#fff0c9b8'
      ctx.fillRect(px, py, 2, .65)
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
  if (rock && !hasDecor && region.order >= 3 && scenery?.naturalWidth) {
    // Atlasın ilk iki sırası maden ve kaldera, üçüncü sırası harabe ve zirve için.
    if (!sky || s !== 'R') {
      const row = sky ? 2 : region.order - 3
      const col = sky ? 2 * (region.order - 5) + Math.floor(rand() * 2) : Math.floor(rand() * 4)
      const width = sky ? 31 + rand() * 8 : 24 + rand() * 21
      const left = 1 + rand() * (size - width - 2)
      const base = sky ? 33 : s === 'R' ? 30 + rand() * 16 : 23 + rand() * 8
      if (!sky && (width < 33 || s === 'R')) {
        const rear = 14 + rand() * 14
        const offset = left + width / 2 < 24 ? 47 - rear : 1
        ctx.drawImage(scenery, ((col + 1) % 4) * 192, row * 192, 192, 192, offset, base - rear - rand() * 11, rear, rear)
      }
      ctx.fillStyle = sky ? '#36295255' : '#1c112b70'
      ctx.beginPath()
      ctx.ellipse(left + width * .52, base - 3, width * .47, 4, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.drawImage(scenery, col * 192, row * 192, 192, 192, left, base - width, width, width)
    }
  } else if (rock && !hasDecor && (region.order === 3 || region.order === 4)) {
    const depth = s === 'R' ? 46 : 25
    const volcanic = region.order === 4
    const start = 9 + rand()*24
    const h = depth * (.56 + rand()*.21)
    for (let k=0; k<3; k++) {
      outcrop(ctx,volcanic,rand,6+rand()*36,9+rand()*(depth-10),4+rand()*7)
    }
    outcrop(ctx,volcanic,rand,start,h,10+rand()*7)
    if (rand() > .38) outcrop(ctx,volcanic,rand,start+5,h+5,4+rand()*5)
  } else if (rock && !hasDecor && sky && s !== 'R') column(ctx,rand)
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
  ctx.save()
  ctx.translate(0, 1.8)
  stroke(ties, 6, '#291a3877')
  stroke(rails, 6, '#21162d83')
  ctx.restore()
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
  ctx.fillStyle = '#1a172d55'
  ctx.fillRect(0,top-1,48,length+8)
  ctx.fillStyle = '#1a172d8c'
  ctx.fillRect(0,top,48,length+4)
  if (scenery?.naturalWidth) {
    // Her köprü şeridi üç karoluk. Açık kavşaklarda yalnızca ilgili korkuluğu kırp.
    const row = sky ? 6 : region.order === 3 ? 5 : 4
    const sx = ((vertical ? y : x) % 3) * 256
    const sy = row * 192
    ctx.drawImage(scenery, sx, sy, 256, 192, 0, 0, size, size)
    if (!upper) ctx.drawImage(scenery, sx, sy + 44, 256, 48, 0, 0, size, 12)
    if (!lower) ctx.drawImage(scenery, sx, sy + 100, 256, 48, 0, 36, size, 12)
  } else {
    paintPlanks(ctx, x, y, sky, top, length, upper, lower)
  }
  if (region.order === 4) {
    for (const end of [0, 48]) {
      if ((vertical ? (end ? s : n) : (end ? e : w)) === '=') continue
      const char = ctx.createLinearGradient(end, 0, end ? 34 : 14, 0)
      char.addColorStop(0, '#381423ab')
      char.addColorStop(1, '#45152700')
      ctx.fillStyle = char
      ctx.fillRect(end ? 34 : 0, top, 14, length)
    }
  }
  if (region.order === 3) {
    for (const y of [16,32]) {
      ctx.fillStyle = '#22152d77'
      ctx.fillRect(0, y, size, 4)
      ctx.fillStyle = '#3d3446'
      ctx.fillRect(0,y-2,size,4)
      ctx.fillStyle = '#d3c1aa'
      ctx.fillRect(0,y-1,size,2)
    }
  }
  ctx.restore()
}

function paintPlanks(ctx: Context, x: number, y: number, sky: boolean, top: number, length: number, upper: boolean, lower: boolean) {
  ctx.fillStyle = sky ? '#88738e' : '#57342e'
  ctx.fillRect(0,top,48,length)
  for (let i = 0; i < 48; i+=8) {
    const planks = ctx.createLinearGradient(0,top,0,top+length)
    planks.addColorStop(0, sky ? '#c8ac94' : '#9e5c3c')
    planks.addColorStop(.23, sky ? '#efd6ad' : '#dca264')
    planks.addColorStop(.69, (sky ? ['#dec5ac','#e5ceb9','#eedac0'] : ['#b77442','#ce8a52','#c88347'])[Math.floor(hash(x+i,y)*3)])
    planks.addColorStop(1, sky ? '#a68b8e' : '#8a5033')
    ctx.fillStyle = planks
    ctx.fillRect(i,top+1,7,length-3)
    ctx.fillStyle = '#fff1b28a'
    ctx.fillRect(i,top+1,1,length-4)
    ctx.fillRect(i,top+2,7,1)
    ctx.fillStyle = '#47274347'
    if (!sky) {
      ctx.fillRect(i+3,top+7+i%7,.65,10)
      ctx.fillRect(i+5,top+19+i%6,.65,7)
    }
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
      ctx.fillStyle = '#50302b'
      ctx.fillRect(i-3.4,j-3,6.8,6)
      ctx.fillStyle = sky ? '#ffe0ac' : '#ca844c'
      ctx.fillRect(i-2.6,j-3,4,5)
      ctx.fillStyle = '#ffdc94'
      ctx.fillRect(i-3.5,j,7,1)
      ctx.beginPath()
      ctx.ellipse(i,j-3,3.4,2.45,0,0,Math.PI*2)
      ctx.strokeStyle = '#66382b'
      ctx.lineWidth = .87
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = sky ? '#dcaa5d' : '#b47140'
      ctx.beginPath()
      ctx.ellipse(i,j-3,1.9,1.18,0,0,Math.PI*2)
      ctx.fill()
    }
  }
}

function shore(ctx: Context, region: WorldRegion, x: number, y: number) {
  const liquid = cell(region,x,y)
  const lava = liquid === '~' && region.order === 4
  const sky = liquid === '~' && !lava
  const dock = dockAt(region)
  const coast = region.order === 2
  ctx.save()
  ctx.translate((x+.5)*size,(y+.5)*size)
  for (const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]) {
    const next = cell(region,x+dx,y+dy)
    const rim = liquid === 'w' && region.order >= 4 && (next === '~' || next === '=')
    if (rim || (!wet(next) && next !== ' ')) {
      if (rim) {
        ctx.fillStyle = region.order === 4 ? '#57303c' : '#63557c'
        ctx.fillRect(-24,-25,48,5)
        ctx.fillStyle = region.order === 4 ? '#b57549' : '#e6c899'
        ctx.fillRect(-24,-24,48,1.6)
      }
      if (lava || sky) {
        const shade = ctx.createLinearGradient(0,-24,0,dy < 0 ? -12 : -18)
        shade.addColorStop(0, lava ? '#ffa124b0' : '#41336570')
        shade.addColorStop(1,'transparent')
        ctx.fillStyle = shade
        const edge = (side: number) => {
          const px = x - side * dy, py = y + side * dx
          return cell(region,px,py) === liquid && !wet(cell(region,px+dx,py+dy)) ? 0 : 9
        }
        ctx.beginPath()
        ctx.moveTo(-24,-24)
        ctx.lineTo(24,-24)
        ctx.lineTo(24 - edge(1),-11)
        ctx.lineTo(-24 + edge(-1),-11)
        ctx.fill()
      }
      if (lava) {
        if (scenery?.naturalWidth) {
          for (let i = -24; i < 24; i += 8) {
            const seed = hash(x * 48 + i, y * 19 + dx + 3 * dy)
            const w = 6 + seed * 13
            const col = Math.floor(hash(i + 30 * y, x + 2 * dy) * 4)
            ctx.drawImage(scenery, col * 192, 192, 192, 192, i + 4 - w / 2, -21 - w + seed * 3, w, w)
          }
        }
      } else if (!sky) {
        const seed = x*73 + y*91 + dx*11 + dy*29
        const pier = dock && dock.x === x+dx && dock.y === y+dy
        // Köşeyi paylaşan iki kıyı, aynı yayın yarısını kendi yönünden çizer.
        const turn = (side: number) => {
          const sx = x - side * dy, sy = y + side * dx
          const beside = cell(region, sx, sy)
          if (rim || beside === '=') return 0
          if (!wet(beside)) return 1
          return beside === 'w' && cell(region,sx+dx,sy+dy) === 'w' ? -1 : 0
        }
        const left = turn(-1), right = turn(1)
        const bank = (u: number) => {
          const bend = u < 0 ? left : right
          const radius = bend > 0 ? 20 : 14
          const t = bend ? Math.max(0, 1 - (24 - Math.abs(u)) / radius) : 0
          const arc = radius * .25 * t * t
          const grain = Math.sin((u+24) * Math.PI/48) * (noise(u/8,seed) * 5 + noise(u/2.4,seed)*2)
          return { x: u - Math.sign(u) * arc, y: -24 + bend * arc + ((rim ? 3.5 : .9) + grain) * (1 - t*t) }
        }
        const points = Array.from({ length: 49 }, (_, i) => bank(i - 24))
        const bankColor = coast ? '#e8c885' : region.order === 1 ? '#76634b' : region.order === 4 ? '#884f42' : '#73647d'
        const palette = palettes[region.id]
        const land = coast ? palette.trail : next === 'R' || next === '#' ? palette.stone : palette.soil
        ctx.beginPath()
        const back = rim ? -22 : -27.5
        ctx.moveTo(-11,back)
        ctx.lineTo(left < 0 ? -17 : left ? -28 : -24, left < 0 ? -31 : back)
        for (const p of points) ctx.lineTo(p.x,p.y)
        ctx.lineTo(right < 0 ? 17 : right ? 28 : 24, right < 0 ? -31 : back)
        ctx.lineTo(11,back)
        // Yalnızca arazinin boş kalan köşelerini doldur. Kıyı bandı suyla aynı eğriyi izler.
        if (!rim) ctx.globalCompositeOperation = 'destination-over'
        ctx.fillStyle = rim ? bankColor : 'rgb(' + land.join(',') + ')'
        ctx.fill()
        ctx.globalCompositeOperation = 'source-over'
        ctx.lineCap = 'round'
        if (!rim) {
          ctx.beginPath()
          for (const p of points) ctx.lineTo(p.x, p.y - .86)
          ctx.strokeStyle = bankColor
          ctx.lineWidth = 3.1
          ctx.stroke()
        }
        for (let i=-24;i<24;i+=2) {
          const h = hash(seed, i + 92)
          const start = points[i+24], end = points[i+26]
          const v = start.y
          ctx.strokeStyle = h > .26 ? '#e0fff8c4' : '#88fff776'
          ctx.lineWidth = .5 + h * .8
          ctx.beginPath()
          ctx.moveTo(start.x,v+.65)
          ctx.lineTo(end.x,end.y+.65)
          ctx.stroke()
          if (pier || h < .66 || Math.abs(i) > 19 || Math.abs(start.x - i) > 1) continue
          const r = 1 + hash(seed, i) * 2.5
          ctx.fillStyle = '#0e383c65'
          ctx.beginPath()
          ctx.ellipse(i+.7, v+.4, r+1,r*.74,0,0,Math.PI*2)
          ctx.fill()
          ctx.fillStyle = coast ? '#be9665' : '#66615c'
          ctx.beginPath()
          ctx.ellipse(i,v-.55,r,r*.73,.25,0,Math.PI*2)
          ctx.fill()
          ctx.fillStyle = coast ? '#ffe2a3' : '#c4b693'
          ctx.beginPath()
          ctx.ellipse(i-.33,v-1.4,r*.79,r*.4,-.13,0,Math.PI*2)
          ctx.fill()
          if (h > .93 && region.order < 3 && next !== '.') {
            for (let j=-2;j<=2;j++) {
              ctx.beginPath()
              ctx.moveTo(i, v-1)
              ctx.quadraticCurveTo(i+j*1.7,v-4,i+j*3,v-6-hash(i,j)*5)
              ctx.lineTo(i+1.6,v-1)
              ctx.fillStyle = j%2 ? '#839e40' : '#517835'
              ctx.fill()
            }
          }
        }
      }
    }
    ctx.rotate(Math.PI/2)
  }
  ctx.restore()
}

// Draw the same terrain cells once for the field and the small navigation chart.
let cache = new WeakMap<WorldRegion, HTMLCanvasElement>()
const detailedCache = new Map<WorldRegion, HTMLCanvasElement>()

function createGround(region: WorldRegion, scale: number) {
  const layer = document.createElement('canvas')
  layer.width = (region.width + 2) * size * scale
  layer.height = region.height * size * scale
  layer.className = 'tile-ground'
  layer.addEventListener('contextlost', () => {
    if (cache.get(region) === layer) cache.delete(region)
    if (detailedCache.get(region) === layer) detailedCache.delete(region)
    if (preview?.ctx.canvas === layer) preview = undefined
  })
  const ctx = layer.getContext('2d')!
  ctx.scale(scale,scale)
  ctx.translate(size, 0)
  return ctx
}

// Kapı önü döşemesi patikaya doğru seyrekleşir. Kıyıda ve uçurumda taşlar karada kalır.
function threshold(ctx: Context, region: WorldRegion, x: number, y: number, base: number, building: boolean, offset = 0) {
  const dark = region.order === 3 || region.order === 4
  const faces = dark ? ['#9b7462', '#b08c74', '#896a61', '#a98670']
    : region.order >= 5 ? ['#d5c6b8', '#dbc8a5', '#e9dac2', '#b6abb0']
    : ['#b89c7f', '#ceb699', '#cfb094', '#b79e88']
  ctx.save()
  ctx.beginPath()
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const code = cell(region, x+i, y+j)
    if (!wet(code) && !'R#X'.includes(code)) ctx.rect(i*size, j*size, size, size)
  }
  ctx.clip()
  ctx.translate(24 + offset, base)
  const east = building && cell(region,x+1,y) === '.' && region.order !== 3
  let index = 0
  const rand = () => hash(91*x + index++, 127*y + region.order*39)
  const radius = building ? 39 : 35
  ctx.save()
  ctx.scale(1, .46)
  const soil = ctx.createRadialGradient(0, 0, 1, 0, 0, radius)
  soil.addColorStop(0, '#664236b8')
  soil.addColorStop(.57, '#8155335c')
  soil.addColorStop(1, '#86523300')
  ctx.fillStyle = soil
  ctx.fillRect(-radius, -radius, 2*radius, 2*radius)
  ctx.restore()
  for (let row = -1; row <= 2; row++) {
    const reach = east ? 36 : 24
    for (let u = -29 - (row % 2) * 6; u < reach;) {
      const width = 8 + rand()*8
      const px = u
      u += width + rand()*.8
      const py = row * 5.8 + rand() * 1.2
      const edge = Math.hypot((px + width/2) * (east && px > 0 ? .77 : 1), (py+2)*1.55)
      if (edge > 18 + rand()*10) continue
      const chip = 1.2 + rand() * 2.1
      ctx.save()
      ctx.translate(px, py)
      ctx.rotate((rand()-.5) * (edge < 14 ? .07 : .25))
      ctx.globalAlpha = Math.max(.13, .86 - Math.max(0, edge - 9) * .044)
      ctx.beginPath()
      ctx.moveTo(chip, 0)
      ctx.lineTo(width - 1, rand()*.5)
      ctx.lineTo(width, 2.6 + rand()*1.7)
      ctx.lineTo(width - chip, 5.4)
      ctx.lineTo(1 + rand(), 4 + rand()*1.5)
      ctx.lineTo(0, 1 + rand()*2)
      ctx.closePath()
      ctx.lineJoin = 'round'
      ctx.lineWidth = .85
      ctx.strokeStyle = '#452e2b8a'
      ctx.stroke()
      ctx.clip()
      ctx.fillStyle = faces[Math.floor(rand()*faces.length)]
      ctx.fill()
      ctx.fillStyle = '#fff4cf92'
      ctx.fillRect(chip, 0, (width-chip-1)*.87, .95)
      ctx.fillStyle = '#59403755'
      ctx.fillRect(0, 4.3, width, 1.1)
      for (let i=0; i<16; i++) {
        ctx.fillStyle = i%2 ? '#fffad440' : '#40263235'
        ctx.fillRect(width*rand(), rand()*5, .6 + rand() * 1.8, .7)
      }
      ctx.restore()
    }
  }
  ctx.globalAlpha = 1
  for (let i = 0; i < 38; i++) {
    const px = (rand() - .5) * (building ? 112 : 77) - (building ? 20 : 0)
    const py = rand()*11 - 5.5
    if (Math.abs(px) < 15 || (east && px > 0)) continue
    ctx.fillStyle = ['#38292289','#ded18b91','#4a6329ad','#5942348f'][i%4]
    ctx.beginPath()
    ctx.ellipse(px,py,rand()*2.5+.6,rand()*.7+.45,rand()-.5,0,Math.PI*2)
    ctx.fill()
  }
  ctx.restore()
}

// Temas gölgeleri ve bitki dipleri tek seferde zemine işlenir, yürürken tekrar çizilmez.
function groundContact(ctx: Context, region: WorldRegion, x: number, y: number) {
  const code = cell(region, x, y)
  const back = backPortalFor(region.id)
  const gate = code === 'P' || (back?.x === x && back.y === y)
  const tree = code === '#' || (region.order < 3 && code === 'R' && cell(region, x, y+1) === 'R')
  const cottage = code === 'H' || code === 'M'
  if (!tree && !cottage && !gate && !'!scg'.includes(code)) return
  const shadow = (cx: number, cy: number, rx: number, ry: number, color: string) => {
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(rx, ry)
    const gradient = ctx.createRadialGradient(0,0,0,0,0,1)
    gradient.addColorStop(0, color)
    gradient.addColorStop(1, 'transparent')
    ctx.fillStyle = gradient
    ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }
  ctx.save()
  ctx.translate(x * size, y * size)
  if (tree) {
    const plant = treeAt(region, x, y)
    const u = (plant.x - x) * size, v = (plant.y - y - plant.width * .055) * size
    const r = plant.width * size
    shadow(u + 9, v - 3, r * .63, r * .33, '#0c272976')
    shadow(u, v, r * .34, r * .085, '#382321b5')
    for (let i = 0; i < 17; i++) {
      const a = hash(x + 8*i, y + 10) * Math.PI * 2
      const d = 8 + hash(x + 7,y + 4*i) * 14
      const px = u + d * Math.cos(a), py = v + d * Math.sin(a) * .41
      ctx.fillStyle = ['#35682d9e','#96b642ab','#315632b0','#c5d864a6'][i % 4]
      ctx.beginPath()
      ctx.ellipse(px, py, 1.8, .68, a, 0, Math.PI*2)
      ctx.fill()
    }
  } else if (cottage) {
    const house = cottageAt(region, x, y, code === 'M')
    const u = (house.x - x) * size, v = (house.y - y - .035 * house.size) * size
    threshold(ctx, region, x, y, v, true)
    const left = u + (house.walls[0] - .5) * house.size * size
    const right = u + (house.walls[1] - .5) * house.size * size
    shadow(right-1, v-33, 20, 48, '#25243985')
    shadow(right+4, v-15, 16, 28, '#25243a6b')
    shadow(u+7, v-9, 72, 25, '#24182ba1')
    for (let cx = left; cx < right; cx += 12) shadow(cx, v-3, 18, 6, '#201528ba')
    shadow(24, v, 20, 3.5, '#301c1fb3')
  } else if (gate || code === 's') {
    const v = gate ? 43 : 42
    const offset = code === 'P' ? gateAt(region, x, y).offset * size : 0
    threshold(ctx, region, x, y, v, false, offset)
    ctx.translate(offset, 0)
    shadow(30, v-4, gate ? 52 : 39, 14, '#281f35b8')
    shadow(24, v, gate ? 41 : 31, 5, '#2f1d23db')
  } else if (code === 'g') {
    shadow(28, 31, 35, 25, '#112f2657')
  } else if (code === '!') {
    shadow(28, 39, 16, 6, '#392a22a3')
  } else if (code === 'c') {
    shadow(25, 29, 26, 9, '#361f5d63')
  }
  ctx.restore()
}

function finishGroundCell(ctx: Context, region: WorldRegion, x: number, y: number) {
  const tile = region.tiles[y][x]
  if (tile === 'bridge') paintBridge(ctx, region, x, y)
  else if (wet(cell(region, x, y))) shore(ctx, region, x, y)
  else groundContact(ctx, region, x, y)
}

function mirrorGroundMargins(ctx: Context, region: WorldRegion) {
  // Kenarları henüz ekrana bağlanmamış katmanda hazırla. Oynanabilir alan değişmez.
  const { width, height } = ctx.canvas
  const margin = width / (region.width + 2)
  ctx.setTransform(-1, 0, 0, 1, 0, 0)
  ctx.drawImage(ctx.canvas, margin, 0, margin, height, -margin, 0, margin, height)
  ctx.drawImage(ctx.canvas, width - margin * 2, 0, margin, height, -width, 0, margin, height)
  ctx.resetTransform()
}

let preview: { region: WorldRegion; ctx: Context; index: number; finishing: number } | undefined

// Yavaş bağlantıda ilk harita eski çizimlerle açılabilir. Atlas geldiğinde yalnızca zeminleri yenile.
const scenery = typeof Image === 'undefined' ? undefined : new Image()
if (scenery) {
  scenery.onload = () => {
    cache = new WeakMap()
    detailedCache.clear()
    preview = undefined
  }
  scenery.src = sceneryUrl
}
const hasScenery = () => !!scenery?.naturalWidth
function onSceneryLoad(redraw: () => void) {
  scenery?.addEventListener('load', redraw)
  return () => scenery?.removeEventListener('load', redraw)
}

function isUsableCanvas(canvas: HTMLCanvasElement | undefined): canvas is HTMLCanvasElement {
  return !!canvas && canvas.width > 0 && canvas.height > 0 && !canvas.getContext('2d')?.isContextLost?.()
}

export function prepareGround(region: WorldRegion, deadline = Infinity) {
  const cached = cache.get(region)
  if (cached) {
    if (isUsableCanvas(cached)) return true
    cache.delete(region)
  }
  if (preview?.region === region && !isUsableCanvas(preview.ctx.canvas)) preview = undefined
  if (preview?.region !== region) preview = { region, ctx: createGround(region, 1), index: 0, finishing: 0 }
  const { ctx } = preview
  const total = region.width * region.height
  while (preview.index < total) {
    const i = preview.index++
    paintTile(ctx, region, i % region.width, Math.floor(i / region.width), 1)
    if (deadline !== Infinity && performance.now() >= deadline) return false
  }
  while (preview.finishing < total) {
    const i = preview.finishing++
    finishGroundCell(ctx, region, i % region.width, Math.floor(i / region.width))
    if (deadline !== Infinity && performance.now() >= deadline) return false
  }
  mirrorGroundMargins(ctx, region)
  cache.set(region, ctx.canvas)
  preview = undefined
  return true
}

function landscape(region: WorldRegion) {
  prepareGround(region)
  return cache.get(region)!
}

function drawField(host: HTMLDivElement, region: WorldRegion) {
  let cachedDetail = detailedCache.get(region)
  if (cachedDetail) {
    if (!isUsableCanvas(cachedDetail)) {
      detailedCache.delete(region)
      cachedDetail = undefined
    } else {
      detailedCache.delete(region)
      detailedCache.set(region, cachedDetail)
    }
  }
  let canvas = cachedDetail ?? landscape(region)
  host.replaceChildren(canvas)

  // Keep the field playable while the higher resolution surface is painted in small batches.
  let frame = 0
  const maxScale = region.width * region.height > 250 ? 2 : 4
  const total = region.width * region.height
  const observer = new ResizeObserver(([entry]) => {
    cancelAnimationFrame(frame)
    const width = entry.contentRect.width * window.devicePixelRatio
    const scale = Math.min(maxScale, Math.ceil(width / ((region.width + 2) * size) - .1))
    if (scale <= 1 || (canvas.width >= (region.width + 2) * size * scale && isUsableCanvas(canvas))) return
    const surface = createGround(region, scale)
    let lost = false
    surface.canvas.addEventListener('contextlost', () => { lost = true }, { once: true })
    let index = 0
    let finishing = 0
    const paint = () => {
      if (lost || surface.isContextLost?.()) {
        observer.unobserve(host)
        observer.observe(host)
        return
      }
      const deadline = performance.now() + 3.5
      while (index < total) {
        paintTile(surface, region, index % region.width, Math.floor(index / region.width), scale)
        index++
        if (performance.now() >= deadline) {
          frame = requestAnimationFrame(paint)
          return
        }
      }
      while (finishing < total) {
        finishGroundCell(surface, region, finishing % region.width, Math.floor(finishing / region.width))
        finishing++
        if (performance.now() >= deadline) {
          frame = requestAnimationFrame(paint)
          return
        }
      }
      mirrorGroundMargins(surface, region)
      detailedCache.delete(region)
      detailedCache.set(region, surface.canvas)
      if (detailedCache.size > 2) detailedCache.delete(detailedCache.keys().next().value!)
      canvas = surface.canvas
      host.replaceChildren(canvas)
    }
    frame = requestAnimationFrame(paint)
  })
  observer.observe(host)
  return () => {
    observer.disconnect()
    cancelAnimationFrame(frame)
  }
}

export const TileGround = memo(({ region, chart = false }: { region: WorldRegion; chart?: boolean }) => {
  const ref = useRef<HTMLDivElement>(null)
  const revision = useCanvasRecovery(ref)
  const artReady = useSyncExternalStore(onSceneryLoad, hasScenery, hasScenery)
  useLayoutEffect(() => {
    if (revision > 0) {
      const active = ref.current?.querySelector('canvas') ?? undefined
      if (!isUsableCanvas(active)) {
        cache.delete(region)
        detailedCache.delete(region)
      }
    }
    if (!chart) return drawField(ref.current!, region)
    const canvas = document.createElement('canvas')
    canvas.width = region.width * size
    canvas.height = region.height * size
    canvas.className = 'tile-ground'
    const ctx = canvas.getContext('2d')!
    region.tiles.forEach((row,y) => row.forEach((tile,x) => {
      ctx.fillStyle = tile === 'water' || region.order < 4 ? '#319ec3' : region.order >= 5 ? '#8e95cb' : '#ed703f'
      ctx.fillRect(x*size,y*size,size,size)
    }))
    ctx.drawImage(landscape(region), -size, 0)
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
    ref.current!.replaceChildren(canvas)
  }, [region, chart, revision, artReady])
  return <div aria-hidden="true" className={chart ? 'tile-ground' : 'field-surface'} ref={ref} />
})

