import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { Check, Swords } from 'lucide-react'
import { FIELD_NOTES } from '../../data/fieldNotes'
import { tileCode } from '../../data/worldMaps'
import { prefersReducedMotion } from '../../utils/accessibility'
import { treeAt, type cottageAt } from './fieldScenery'
import { BiomeDecor } from './BiomeDecor'
import { WorldRegion } from '../../types/rpg'
import { GridPoint } from './pathfinding'
import type { FacingDir, MapStride } from './useOverworldMovement'

const RESIDENTS = [
  'meadow-scout-1', 'meadow-scout-2', 'meadow-boss', 'coast-sailor-1', 'coast-ace-2', 'coast-boss',
  'mines-miner-1', 'mines-ace-2', 'mines-boss', 'caldera-ace-1', 'caldera-ace-2', 'caldera-boss',
  'aether-oracle-1', 'aether-ace-2', 'aether-boss', 'apex-elite-1', 'apex-boss',
]
const RANGERS = [
  'meadow-ranger-3', 'meadow-ace-4', 'coast-fisher-3', 'coast-ace-4', 'mines-geologist-3', 'mines-ace-4',
  'caldera-blacksmith-3', 'caldera-ace-4', 'aether-scholar-3', 'aether-ace-4', 'apex-veteran-2', 'apex-ace-3',
]

// The atlas uses the same profile, mirrored by the parent, for both horizontal directions.
function frame(col: number, row: number, cols: number, rows: number) {
  return `${(100 * col) / (cols - 1)}% ${(100 * row) / (rows - 1)}%`
}

export const TrainerHero: React.FC<{
  facing: FacingDir
  walking: boolean
  running: boolean
}> = ({ facing, walking, running }) => (
  <div className="map-person courier" data-facing={facing} data-gait={walking ? (running ? 'run' : 'walk') : 'idle'}>
    <div className="map-figure" />
  </div>
)

export const TrainerNpc: React.FC<{
  npcId: string
  isBoss: boolean
  defeated: boolean
  watching: boolean
  facing: FacingDir
}> = ({ npcId, isBoss, defeated, watching, facing }) => {
  const personRef = useRef<HTMLDivElement>(null)
  const ranger = RANGERS.indexOf(npcId)
  const index = ranger >= 0 ? ranger : Math.max(0, RESIDENTS.indexOf(npcId))
  const rows = ranger >= 0 ? 6 : 9
  const base = ranger >= 0 ? 3 * Math.floor(index / 6) : Math.floor(index / 6)
  const offset = ranger >= 0 ? 1 : 3
  const row = base + offset * (facing === 'down' ? 0 : facing === 'up' ? 1 : 2)
  const height = isBoss ? .89 : npcId.includes('scout') ? .71 : .77 + (index % 4) * .023
  const idlePeriod = 4.6 + (index % 5) * .83
  const lookSide = watching || defeated ? undefined : index % 2 ? 'left' : 'right'

  // Periodically flip to the profile sprite via a lightweight timer instead of animating
  // non-compositable background-position-y every frame.
  useEffect(() => {
    const el = personRef.current
    if (!el) return
    if (!lookSide || prefersReducedMotion()) {
      el.removeAttribute('data-glancing')
      return
    }
    const cycleMs = idlePeriod * 2000
    const onMs = Math.round(cycleMs * 0.14)
    const offMs = Math.round(cycleMs - onMs)
    const initialPhase = (index * 700) % cycleMs
    const startOffset = cycleMs * 0.62 - initialPhase
    let timer = 0
    let glancing = false
    const schedule = (delay: number, nextGlance: boolean) => {
      timer = window.setTimeout(() => {
        if (!document.hidden && !el.hasAttribute('data-offscreen')) {
          glancing = nextGlance
          if (glancing) el.setAttribute('data-glancing', 'true')
          else el.removeAttribute('data-glancing')
        } else if (glancing) {
          glancing = false
          el.removeAttribute('data-glancing')
        }
        schedule(nextGlance ? onMs : offMs, !nextGlance)
      }, Math.max(50, delay))
    }
    if (startOffset < 0 && -startOffset < onMs) {
      glancing = true
      el.setAttribute('data-glancing', 'true')
      schedule(onMs + startOffset, false)
    } else {
      schedule(startOffset < 0 ? startOffset + cycleMs : startOffset, true)
    }
    return () => {
      window.clearTimeout(timer)
      el.removeAttribute('data-glancing')
    }
  }, [idlePeriod, index, lookSide])

  return (
    <div ref={personRef} className="map-person resident" data-facing={facing} data-boss={isBoss} data-defeated={defeated}
      data-atlas={ranger >= 0 ? 'rangers' : 'travelers'}
      data-look={lookSide}
      style={{ '--idle-period': idlePeriod + 's', '--stance': (index % 2 ? -1 : 1) * (isBoss ? 1 : 2.5) + 'deg',
        '--height': height, '--profile': 100 * (base + 2 * offset) / (rows - 1) + '%' } as React.CSSProperties}>
      <div
        className="map-figure"
        style={{ backgroundPosition: frame(index % 6, row, 6, rows), animationDelay: `-${index * 0.7}s` }}
      />
      <span className="map-badge">
        {defeated ? <Check /> : isBoss ? <Swords /> : '!'}
      </span>
    </div>
  )
}

export const Scenery: React.FC<{ sprite: number; className?: string }> = ({ sprite, className = '' }) => (
  <span
    aria-hidden="true"
    className={`map-scenery ${className}`}
    style={{ backgroundPosition: frame(sprite % 4, Math.floor(sprite / 4), 4, 4) }}
  />
)

// lodges.webp içindeki ahşap kanatlar. Taş söveler açılırken sabit kalır.
const doors = [
  [224,230,62,72], [223,228,62,75], [224,227,60,75], [224,219,62,83],
  [221,213,66,90], [227,201,62,101], [223,220,61,84], [224,214,66,89],
  [223,212,63,87], [222,216,61,84], [228,219,52,83], [228,220,53,86],
]

export function Lodge({ house }: { house: ReturnType<typeof cottageAt> }) {
  const { sprite, chimney } = house
  const [x, y, w, h] = doors[sprite]
  const cell = 352
  const rocky = sprite >= 4 && sprite < 8
  const shop = sprite % 2 === 1
  const leaves = [11, 16, 14, 13, 18, 17, 16, 17, 12, 14, 10, 11][sprite]
  return <span className="map-scenery map-lodge" aria-hidden="true"
    style={{ backgroundPosition: frame(sprite % 4, Math.floor(sprite / 4), 4, 3) }}>
    <span className="lodge-entry" style={{
      width: w*100/cell + '%', height: h*100/cell + '%', left: x*100/cell + '%', top: y*100/cell + '%',
    }}>
      <span style={{
        backgroundSize: `${400*cell/w}% ${300*cell/h}%`,
        backgroundPosition: `${100*((sprite%4)*cell+x)/(4*cell-w)}% ${100*(Math.floor(sprite/4)*cell+y)/(3*cell-h)}%`,
      }} />
    </span>
    {chimney && <span className="lodge-flue" style={{ left: chimney[0] * 100 + '%', top: chimney[1] * 100 + '%' }}>
      <i /><i /><i />
    </span>}
    <span className="lodge-foot" data-rock={rocky}>
      {rocky ? <Scenery sprite={14} /> : <Plant species={leaves} flip={shop} />}
      <Plant species={shop ? 16 : 19} />
    </span>
    <span className="lodge-foot east" data-rock={rocky}>
      <Plant species={leaves} flip={!shop} />
      <Plant species={shop ? 17 : 15} flip />
    </span>
  </span>
}

export function Sanctuary({ order, shrine = false }: { order: number; shrine?: boolean }) {
  const sprite = (order - 1) * 2 + Number(shrine)
  return <span className="map-scenery map-sanctuary" aria-hidden="true"
    style={{ backgroundPosition: frame(sprite % 4, Math.floor(sprite / 4), 4, 3) }} />
}

const Plant = React.memo(function Plant({ species, flip = false }: { species: number; flip?: boolean }) {
  // Eğik huş ve palmiyede sprite merkezi ile gövde merkezi farklıdır.
  const shift = species === 2 ? 12 : species === 5 ? 24 : species === 8 ? 5 : 0
  return <span className="map-scenery map-plant" style={{
    backgroundPosition: frame(species % 5, Math.floor(species / 5), 5, 4),
    translate: shift ? `${flip ? -shift : shift}% 0` : undefined,
    scale: flip ? '-1 1' : undefined,
  }} />
})

type PlantSite = Omit<ReturnType<typeof treeAt>, 'kind'> & { kind: 'tree' | 'bush' | 'log' }

function plants(region: WorldRegion): PlantSite[] {
  const coast = region.id === 'azure-coast'
  if (!coast && region.id !== 'verdant-meadow') return []
  const sign = FIELD_NOTES[region.id]
  const sites: PlantSite[] = []
  region.tiles.forEach((row, y) => row.forEach((tile, x) => {
    const code = tileCode(region, x, y)
    if (sign.x === x && sign.y === y) return
    const seed = 113 * x + 73 * y + region.order * 37
    const a = Math.sin(seed * 3.17)
    const b = Math.cos(seed * 7.53)
    const side = a > 0 ? 1 : -1
    const species = (coast ? [13, 10, 14, 12, 13] : [10, 11, 12, 10, 12])[(x + 2*y + Number(b > .64)) % 5]
    const bush = (px: number, py: number, width: number, depth: number) =>
      sites.push({ x: px, y: py, width, depth, species, kind: 'bush', tint: b, flip: a < 0 })
    const neighbours = [row[x - 1], row[x + 1], region.tiles[y - 1]?.[x], region.tiles[y + 1]?.[x]]
    if (tile === 'ground' && neighbours.some(t => t === 'grass' || t === 'wall') && b > -.33 &&
        !neighbours.includes('water') && !region.npcs.some(n => n.x === x && n.y === y)) {
      const edge = row[x - 1] === 'wall' ? -1 : row[x + 1] === 'wall' ? 1 : side
      bush(x + .5 + edge * .38, y + .56 + a * .3, .29 + b * .19, 4)
    }
    if (code === 'R') {
      const grove = tileCode(region, x, y+1) === 'R'
      const fallen = tileCode(region, x-1, y) === 'R' && tileCode(region, x+1, y) === 'R'
      if (grove) sites.push(treeAt(region, x, y))
      else if (fallen && b < .35) sites.push({ x: x+.5, y: y+.98, width: 1.47, species: 10, kind: 'log', depth: 30+y*2, tint: b, flip: false })
      else bush(x+.5+a*.14, y+.56+b*.06, .78+b*.18, 30+y*2)
      return
    }
    if (code !== '#' && code !== 'X') return
    const tree = treeAt(region, x, y)
    sites.push(tree)
    if (y !== region.height - 1 && b < .03) {
      bush(tree.x - side * .36, tree.y - .015, .5 + a * .14, tree.depth)
    }
  }))
  return sites
}

export const TerrainProps = React.memo(({ region, motion, follower, visible }: Pick<GrassProps, 'region' | 'motion' | 'follower' | 'visible'>) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const all = useMemo(() => {
    const props = plants(region)
    if (!props.length) return []
    for (let y = 0; y < region.height; y++) {
      for (const x of [-1, region.width]) {
        const tree = treeAt(region, x, y)
        props.push({ ...tree, depth: 3, width: tree.width * 1.12 })
      }
    }
    return props.map((site, id) => ({ ...site, id }))
  }, [region])
  const foliage = useMemo(() => all.filter(visible), [all, visible])

  useLayoutEffect(() => {
    const container = containerRef.current
    const stride = motion.current
    if (!container || !stride || !foliage.length) return
    // Bölge boyunca bir kez kurulur; yürürken her adımda yeniden kurulup DOM temizliği yapmaz.
    const items = foliage.flatMap(({ x, y, width, kind, species, flip }, i) => {
      if (kind === 'log') return []
      const el = container.children[i] as HTMLElement
      const scenery = el.firstElementChild as HTMLElement | null
      const tree = kind === 'tree'
      const lean = species === 5 ? .24 : species === 2 ? .12 : 0
      const crownX = x + lean * width * (flip ? -1 : 1)
      return [{ x: crownX, y, width, tree, el, scenery, sway: 0, behind: false, press: 0 }]
    })
    const update = () => {
      const hero = stride.position
      const pet = follower ? stride.partner : undefined
      for (const obj of items) {
        const dx = hero.x + .5 - obj.x, dy = hero.y + .61 - obj.y
        if (!obj.behind && !obj.sway && !obj.press && (Math.abs(dx) > 3.5 || Math.abs(dy) > 4)) continue
        const ux = pet ? pet.x + .5 - obj.x : 10, uy = pet ? pet.y + .62 - obj.y : 10
        const behind = obj.tree && ((dy < -.14 && dy > -obj.width * .87 && Math.abs(dx) < obj.width * .4)
          || (uy < -.14 && uy > -obj.width * .85 && Math.abs(ux) < obj.width * .36))
        if (behind !== obj.behind) {
          obj.el.dataset.behind = String(behind)
          obj.behind = behind
        }
        const radius = obj.tree ? obj.width * .45 + .21 : obj.width * .43 + .22
        const height = obj.tree ? obj.width * .38 : obj.width * .1
        const pressure = (x: number, y: number) => Math.max(0, 1 - (x*x + (y + height)**2) / (radius * radius))
        const push = pressure(dx, dy), brush = pet ? .52 * pressure(ux, uy) : 0
        const sway = Math.round(-(dx * push + ux * brush) / radius * (obj.tree ? 9 : 38))
        const press = obj.tree ? 0 : Math.round(Math.max(push, brush) * 28)
        if (sway !== obj.sway || press !== obj.press) {
          obj.sway = sway
          obj.press = press
          if (obj.scenery) {
            obj.scenery.style.transform = sway || press
              ? `skewX(${sway}deg) scaleY(${(1 - press / 100).toFixed(2)})`
              : ''
          }
        }
      }
    }
    stride.updateCanopy = update
    update()
    return () => {
      stride.updateCanopy = undefined
      for (const obj of items) {
        if (obj.behind) obj.el.dataset.behind = 'false'
        if ((obj.sway || obj.press) && obj.scenery) obj.scenery.style.transform = ''
      }
    }
  }, [foliage, motion, follower])

  return useMemo(() => (
    <div ref={containerRef} className="terrain-props" aria-hidden="true" data-terrain={region.id}>
      {foliage.map(({ x, y, width, kind, species, depth, tint, flip, id }) => (
        <div key={id} data-prop={kind}
          data-trunk={kind === 'tree' && depth >= 30 ? Math.floor(x) + ',' + (depth - 30) / 2 : undefined}
          data-behind="false"
          style={{
            left: 100 * (x - width / 2) / region.width + '%', top: 100 * (y - width) / region.height + '%',
            width: 100 * width / region.width + '%', zIndex: depth,
            '--tone': .94 + tint * .075, '--sway': '0deg',
            animationDelay: -id * 1.83 + 's',
          } as React.CSSProperties}>
          {kind === 'log' ? <Scenery sprite={10} /> : <Plant species={species} flip={flip} />}
        </div>
      ))}
      <BiomeDecor region={region} />
    </div>
  ), [foliage, region])
})

interface GrassProps {
  region: WorldRegion
  visible: (point: GridPoint) => boolean
  follower: boolean
  moving: boolean
  motion: React.RefObject<MapStride>
  reduced: boolean
  running: boolean
}

function grassRoots(region: WorldRegion) {
  return region.tiles.flatMap((row, y) => row.flatMap((tile, x) => {
    if (tile !== 'grass') return []
    // A taller rear tuft frames each encounter. Two shorter tufts part in front of the feet.
    return [0, -1, 1].map(side => {
      const variation = Math.sin(17 * x + 37 * y + side * 5)
      return {
        x, y, side, id: (x + y * region.width) * 3 + side,
        rootX: x + .5 + side * .275 + variation * .14,
        rootY: y + (side ? .89 : .54) + Math.cos(9 * x + 14 * y + side) * .105,
        species: 15 + (Math.floor((variation + 1) * 137) + x + 2 * y + region.order) % 5,
        size: (side ? .7 : .94) + variation * .125,
        bend: 0, speed: 0, press: 0, lastBend: 0, lastPress: 0,
      }
    })
  }))
}

function scatterLeaf(patch: HTMLElement, side: number, dx: number, running: boolean) {
  const drift = side * (running ? 6 : 4) + dx * 2
  patch.querySelector('.map-rustle')?.animate([
    { transform: 'translate(0,0)', opacity: 0, visibility: 'visible' },
    { transform: `translate(${drift * 60}%, -620%) rotate(${side * 65}deg)`, opacity: 1, visibility: 'visible', offset: .38 },
    { transform: `translate(${drift * 100}%, 30%) rotate(${side * 190}deg)`, opacity: 0, visibility: 'hidden' },
  ], { duration: (running ? 480 : 385) + side * 45, easing: 'ease-out' })
}

export const GrassField = React.memo(({ region, follower, moving, motion, reduced, running, visible }: GrassProps) => {
  const all = useMemo(() => grassRoots(region), [region])
  const roots = useMemo(() => all.filter(visible), [all, visible])
  const field = useRef<HTMLDivElement>(null)
  const lastStep = useRef(motion.current?.footfall)
  const runningRef = useRef(running)
  runningRef.current = running

  useLayoutEffect(() => {
    const step = motion.current
    if (!step || !field.current || !roots.length) return
    const nodes = field.current.children
    if (reduced) {
      lastStep.current = step.footfall
      roots.forEach((root, index) => {
        if (!root.press && !root.bend && !root.speed) return
        root.press = root.bend = root.speed = root.lastBend = root.lastPress = 0
        const patch = nodes[index] as HTMLElement
        const blades = patch.firstElementChild as HTMLElement | null
        if (blades) {
          blades.style.transform = ''
          blades.style.opacity = ''
        }
      })
      return
    }
    const items = roots.map((root, i) => {
      const patch = nodes[i] as HTMLElement
      const blades = patch.firstElementChild as HTMLElement | null
      return { root, patch, blades, density: root.side ? .82 : .94 }
    })
    if (!items.length) return
    let last = performance.now()
    let frame = requestAnimationFrame(tick)
    function tick(now: number) {
      const dt = Math.max(0, Math.min(.025, (now - last) / 1000))
      last = now
      if (!step) return
      const isRun = runningRef.current
      const foot = step.footfall
      const landing = foot && foot !== lastStep.current
      lastStep.current = foot
      let activeMotion = step.moving
      const hx = step.position.x + .5, hy = step.position.y + .75
      for (const { root, patch, blades, density } of items) {
        if (!root.bend && !root.press && !root.speed &&
          (Math.abs(root.rootX - hx) > 2.6 || Math.abs(root.rootY - hy) > 2.6) &&
          (!follower || !step.partner || Math.abs(root.rootX - step.partner.x - .5) > 1 || Math.abs(root.rootY - step.partner.y - .75) > 1)) continue
        let force = 0
        let press = 0
        if (landing && Math.hypot(root.rootX - foot.x, root.rootY - foot.y) < .58) {
          root.speed += (root.side || -foot.dx) * (isRun ? 8 : 4)
          if (root.side) scatterLeaf(patch, root.side, foot.dx, isRun)
        }
        const contact = (point: GridPoint, weight: number) => {
          const x = root.rootX - (point.x + .5)
          const y = root.rootY - (point.y + .75)
          const falloff = weight * Math.max(0, 1 - (x * x + y * y * 1.25) / .72)
          force += falloff * (x * 1.88 + .1 * root.side + (step.moving && foot ? foot.dx * .32 : 0))
          const behindHeel = root.side && y < 0 ? Math.min(.32, -y * 1.12) : 0
          press = Math.max(press, falloff * ((step.moving ? isRun ? .54 : .4 : .27) + behindHeel))
        }
        contact(step.position, 1)
        if (follower && step.partner) contact(step.partner, .68)
        if (!force && !press && !root.bend && !root.press && !root.speed) continue
        root.speed += (650 * (force - root.bend) - 24 * root.speed) * dt
        root.bend += root.speed * dt
        root.press += (press - root.press) * dt * 21
        if (Math.abs(root.speed) + Math.abs(root.bend - force) + Math.abs(root.press - press) > .008) {
          activeMotion = true
        } else {
          root.speed = 0
          root.bend = force
          root.press = press
        }
        const bend = Math.round(Math.max(-1, Math.min(1, root.bend)) * 100)
        const depth = Math.round(root.press * 100)
        if (blades && (bend !== root.lastBend || depth !== root.lastPress)) {
          blades.style.transform = bend || depth
            ? `skewX(${(-40 * bend / 100).toFixed(2)}deg) scaleY(${(1 - depth / 100).toFixed(2)})`
            : ''
          if (depth !== root.lastPress) {
            blades.style.opacity = depth ? String(Math.max(.44, density - (depth / 100) * .56).toFixed(2)) : ''
          }
        }
        root.lastBend = bend
        root.lastPress = depth
      }
      if (activeMotion) frame = requestAnimationFrame(tick)
    }
    return () => cancelAnimationFrame(frame)
  }, [roots, follower, moving, motion, reduced])

  return useMemo(() => (
    <div ref={field} className="map-grass" data-grass={region.id} aria-hidden="true">
      {roots.map(root => (
        <div className="map-grass-root" key={root.id} style={{
          '--density': root.side ? .82 : .94, '--root-x': root.rootX, '--root-y': root.rootY,
          '--depth': (root.side ? 32 : 29) + root.y * 2,
          '--wind-delay': `${root.rootX * .31 + root.rootY * .15 - 7}s`,
        } as React.CSSProperties}>
          <div className="map-blades" style={{ width: `${100 * root.size}%`, aspectRatio: root.side ? '1' : '1.2' }}>
            <Plant species={root.species} flip={root.id % 2 === 0} />
          </div>
          {!!root.side && <span className="map-rustle" />}
        </div>
      ))}
    </div>
  ), [region.id, roots])
})
