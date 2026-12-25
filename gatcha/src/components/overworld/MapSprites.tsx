import React, { useLayoutEffect, useMemo, useRef } from 'react'
import { Check, Swords } from 'lucide-react'
import { FIELD_NOTES } from '../../data/fieldNotes'
import { tileCode } from '../../data/worldMaps'
import { treeAt } from './fieldScenery'
import { BiomeDecor } from './BiomeDecor'
import { prefersReducedMotion } from '../../utils/accessibility'
import { WorldRegion } from '../../types/rpg'
import { GridPoint } from './pathfinding'
import type { FacingDir, MapStride } from './useOverworldMovement'

const RESIDENTS = [
  'meadow-scout-1', 'meadow-scout-2', 'meadow-boss', 'coast-sailor-1', 'coast-ace-2', 'coast-boss',
  'mines-miner-1', 'mines-ace-2', 'mines-boss', 'caldera-ace-1', 'caldera-ace-2', 'caldera-boss',
  'aether-oracle-1', 'aether-ace-2', 'aether-boss', 'apex-elite-1', 'apex-boss',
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
  const rawIndex = RESIDENTS.indexOf(npcId)
  const index = rawIndex >= 0
    ? rawIndex
    : [...npcId].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, 0) % RESIDENTS.length
  const safeIndex = Math.abs(index)
  const row = Math.floor(safeIndex / 6) + (facing === 'down' ? 0 : facing === 'up' ? 3 : 6)
  return (
    <div className="map-person resident" data-facing={facing} data-boss={isBoss} data-defeated={defeated}
      data-look={watching || defeated ? undefined : safeIndex % 2 ? 'left' : 'right'}
      style={{ '--idle-period': (4.6 + safeIndex % 5 * .83) + 's', '--stance': (safeIndex % 2 ? -1 : 1) * (isBoss ? 1 : 2.5) + 'deg',
        '--profile': (Math.floor(safeIndex / 6) + 6) * 12.5 + '%' } as React.CSSProperties}>
      <div
        className="map-figure"
        style={{ backgroundPosition: frame(safeIndex % 6, row, 6, 9), animationDelay: `-${safeIndex * 0.7}s` }}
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

// Keep each trunk inside its collision tile. Only the canopy overhangs its neighbours.
function plants(region: WorldRegion) {
  const coastal = region.id === 'azure-coast'
  if (!coastal && region.id !== 'verdant-meadow') return []
  const sign = FIELD_NOTES[region.id]
  return region.tiles.flatMap((row, y) => row.flatMap((tile, x) => {
    const code = tileCode(region, x, y)
    if (sign.x === x && sign.y === y) return []
    const seed = 113 * x + 73 * y + region.order * 37
    const a = Math.sin(seed * 3.17)
    const b = Math.cos(seed * 7.53)
    const side = a > 0 ? 1 : -1
    const neighbours = [row[x - 1], row[x + 1], region.tiles[y - 1]?.[x], region.tiles[y + 1]?.[x]]
    if (tile === 'ground' && neighbours.some(t => t === 'grass' || t === 'wall') && b > -.22) {
      const edge = row[x - 1] === 'wall' ? -1 : row[x + 1] === 'wall' ? 1 : side
      return [{ x: x + .5 + edge * .31, y: y + .43 + a * .22, width: .38 + b * .08, sprite: 9, depth: 4, tint: a }]
    }
    if (code === 'R') {
      const grove = tileCode(region, x, y+1) === 'R'
      const fallen = tileCode(region, x-1, y) === 'R' && tileCode(region, x+1, y) === 'R'
      if (grove) return [{ x: x+.5+a*.14, y: y+.93, width: 1.63+b*.17, sprite: 11, depth: 30+y*2, tint: a }]
      if (fallen) return [{ x: x+.5, y: y+1.28, width: 2.12, sprite: 10, depth: 30+y*2, tint: b }]
      return [{ x: x+.5, y: y+.64, width: .52+b*.16, sprite: 9, depth: 30+y*2, tint: b }]
    }
    if (code !== '#' && code !== 'X') return []
    const tree = treeAt(region, x, y)
    const group = [tree]
    if (y !== region.height - 1 && b < -.5) {
      group.push({ x: tree.x - side * .28, y: tree.y - .06, width: .51 + a * .09, sprite: 9, depth: tree.depth, tint: b })
    }
    return group
  }))
}

export const TerrainProps = React.memo(({ region, player }: { region: WorldRegion; player: GridPoint }) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const activeIndicesRef = useRef<Set<number>>(new Set())
  const foliage = useMemo(() => {
    const props = plants(region)
    if (!props.length) return props
    for (let y = 0; y < region.height; y++) {
      for (const x of [-1, region.width]) {
        const tree = treeAt(region, x, y)
        props.push({ ...tree, depth: 3, width: tree.width * 1.12 })
      }
    }
    return props
  }, [region])

  // Update only nearby canopy opacity/sway directly on the DOM to avoid re-rendering ~180 props per tile step.
  useLayoutEffect(() => {
    const container = containerRef.current
    if (!container) return
    const children = container.children
    const prevActive = activeIndicesRef.current
    const nextActive = new Set<number>()
    const px = player.x + .5
    const py = player.y + .62

    for (let i = 0; i < foliage.length; i++) {
      const { x, y, width, sprite } = foliage[i]
      const dx = px - x
      const dy = py - y
      const tree = sprite === 11 || sprite === 15
      const behind = tree && dy < 0 && dy > -width && Math.abs(dx) < width * .47
      const near = dx * dx + dy * dy < 1.7
      if (!behind && !near) continue
      const el = children[i] as HTMLElement | undefined
      if (!el) continue
      nextActive.add(i)
      el.dataset.behind = behind ? 'true' : 'false'
      el.style.setProperty('--sway', near ? (dx > 0 ? '-4deg' : '4deg') : '0deg')
    }

    for (const idx of prevActive) {
      if (nextActive.has(idx)) continue
      const el = children[idx] as HTMLElement | undefined
      if (!el) continue
      el.dataset.behind = 'false'
      el.style.setProperty('--sway', '0deg')
    }
    activeIndicesRef.current = nextActive
  }, [foliage, player.x, player.y])

  return useMemo(() => (
    <div ref={containerRef} className="terrain-props" aria-hidden="true" data-terrain={region.id}>
      {foliage.map(({ x, y, width, sprite, depth, tint }, i) => {
        const tree = sprite === 11 || sprite === 15
        return <div key={i} data-prop={tree ? 'tree' : sprite === 10 ? 'log' : 'bush'}
          data-trunk={tree ? Math.floor(x) + ',' + (depth - 30) / 2 : undefined}
          data-behind="false"
          style={{
            left: 100 * (x - width / 2) / region.width + '%', top: 100 * (y - width) / region.height + '%',
            width: 100 * width / region.width + '%', zIndex: depth,
            filter: `hue-rotate(${tint * (tree ? 12 : 46)}deg) brightness(${1 + tint * .12})`,
            '--sway': '0deg',
            animationDelay: -i * 1.83 + 's',
          } as React.CSSProperties}>
          <Scenery sprite={sprite} />
        </div>
      })}
      <BiomeDecor region={region} />
    </div>
  ), [foliage, region])
})

interface GrassProps {
  region: WorldRegion
  player: GridPoint
  follower: boolean
  moving: boolean
  motion: React.RefObject<MapStride>
  stepMs: number
  running: boolean
}

function grassRoots(region: WorldRegion) {
  return region.tiles.flatMap((row, y) => row.flatMap((tile, x) => {
    if (tile !== 'grass') return []
    // A taller rear tuft frames each encounter. Two shorter tufts part in front of the feet.
    return [0, -1, 1].map(side => {
      const variation = Math.sin(17 * x + 37 * y + side * 5)
      return {
        x, y, side,
        rootX: x + .5 + side * .26 + variation * .11,
        rootY: y + (side ? .91 : .59) + Math.cos(9 * x + 14 * y + side) * .064,
        size: (side ? .75 : 1.02) + variation * .1,
        bend: 0, speed: 0, press: 0,
      }
    })
  }))
}

function scatterLeaf(patch: HTMLElement, side: number, dx: number, running: boolean, stepMs: number) {
  const drift = side * (running ? 6 : 4) + dx * 2
  patch.querySelector('.map-rustle')?.animate([
    { transform: 'translate(0,0)', opacity: 0 },
    { transform: `translate(${drift * 60}%, -620%) rotate(${side * 65}deg)`, opacity: 1, offset: .38 },
    { transform: `translate(${drift * 100}%, 30%) rotate(${side * 190}deg)`, opacity: 0 },
  ], { delay: stepMs * .42, duration: 400 + side * 55, easing: 'ease-out' })
}

export const GrassField = React.memo(({ region, player, follower, moving, motion, stepMs, running }: GrassProps) => {
  const roots = useMemo(() => grassRoots(region), [region])
  const field = useRef<HTMLDivElement>(null)
  const previous = useRef(player)

  useLayoutEffect(() => {
    const from = previous.current
    previous.current = player
    const step = motion.current
    if (!step || !field.current || !roots.length || prefersReducedMotion()) return
    const nodes = field.current.children
    const dx = player.x - from.x
    const dy = player.y - from.y
    const active = roots.flatMap((root, i) => {
      if (!root.bend && !root.press && !root.speed && Math.hypot(root.x - player.x, root.y - player.y) > 3) return []
      return [{ root, patch: nodes[i] as HTMLElement }]
    })
    if (!active.length) return
    if (dx || dy) {
      for (const { root, patch } of active) {
        if (root.side && root.x === player.x && root.y === player.y) scatterLeaf(patch, root.side, dx, running, stepMs)
      }
    }
    let last = performance.now()
    let frame = requestAnimationFrame(tick)
    function tick(now: number) {
      const dt = Math.max(0, Math.min(.025, (now - last) / 1000))
      last = now
      if (!step) return
      const stride = moving ? Math.abs(Math.sin(step.travelled * Math.PI)) : 0
      let activeMotion = moving
      for (const { root, patch } of active) {
        let force = 0
        let press = 0
        const contact = (point: GridPoint, weight: number) => {
          const x = root.rootX - (point.x + .5)
          const y = root.rootY - (point.y + .75)
          const falloff = weight * Math.max(0, 1 - (x * x + y * y * 1.25) / .72)
          force += falloff * x * 1.7
          press = Math.max(press, falloff * (.26 + (running ? .29 : .16) * stride))
        }
        contact(step.position, 1)
        if (follower && step.partner) contact(step.partner, .55)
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
        patch.style.setProperty('--bend', String(Math.max(-1, Math.min(1, root.bend))))
        patch.style.setProperty('--press', String(root.press))
      }
      if (activeMotion) frame = requestAnimationFrame(tick)
    }
    return () => cancelAnimationFrame(frame)
  }, [roots, player, follower, moving, motion, stepMs, running])

  return useMemo(() => (
    <div ref={field} className="map-grass" data-grass={region.id} aria-hidden="true">
      {roots.map((root, i) => (
        <div className="map-grass-root" key={i} style={{
          '--density': root.side ? .82 : .94, '--root-x': root.rootX, '--root-y': root.rootY,
          '--depth': (root.side ? 32 : 29) + root.y * 2,
          '--wind-delay': `${root.rootX * .31 + root.rootY * .15 - 7}s`,
        } as React.CSSProperties}>
          <div className="map-blades" style={{ width: `${100 * root.size}%`, aspectRatio: root.side ? '1' : '1.2' }}>
            <Scenery sprite={8} />
          </div>
          {!!root.side && <span className="map-rustle" />}
        </div>
      ))}
    </div>
  ), [region.id, roots])
})

export const DustPuff: React.FC = () => (
  <div className="map-dust animate-dust-puff" />
)
