import React, { useLayoutEffect, useMemo, useRef } from 'react'
import { Check, Swords } from 'lucide-react'
import { WorldRegion } from '../../types/rpg'
import { GridPoint } from './pathfinding'
import { FacingDir } from './useOverworldMovement'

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
  facing: FacingDir
}> = ({ npcId, isBoss, defeated, facing }) => {
  const index = Math.max(0, RESIDENTS.indexOf(npcId))
  const row = Math.floor(index / 6) + (facing === 'down' ? 0 : facing === 'up' ? 3 : 6)
  return (
    <div className="map-person resident" data-facing={facing} data-boss={isBoss} data-defeated={defeated}>
      <div
        className="map-figure"
        style={{ backgroundPosition: frame(index % 6, row, 6, 9), animationDelay: `-${index * 0.7}s` }}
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

interface GrassProps {
  region: WorldRegion
  image: string
  player: GridPoint
  follower?: GridPoint
  stepMs: number
  running: boolean
}

// The meadow painting extends past the encounter grid along the path and the logs.
function grassRoots(region: WorldRegion) {
  return region.tiles.flatMap((row, y) => row.flatMap((tile, x) => {
    const edge = region.id === 'verdant-meadow' && x === 4 && (y === 2 || y === 3 || y === 4 || y === 8)
    if (tile !== 'grass' && !edge) return []
    return [-1, 1].map(side => {
      const variation = Math.sin(17 * x + 37 * y + side * 5)
      return {
        x, y, side,
        rootX: x + .5 + side * .23 + variation * .075,
        rootY: y + .75 + Math.cos(9 * x + 14 * y + side) * .075,
        size: .68 + variation * .09,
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

export const GrassField = React.memo(({ region, image, player, follower, stepMs, running }: GrassProps) => {
  const roots = useMemo(() => grassRoots(region), [region])
  const field = useRef<HTMLDivElement>(null)
  const followerX = follower?.x
  const followerY = follower?.y
  const playerPoint = useMemo(() => ({ x: player.x, y: player.y }), [player.x, player.y])
  const followerPoint = useMemo(
    () => (followerX === undefined || followerY === undefined ? null : { x: followerX, y: followerY }),
    [followerX, followerY],
  )
  const previous = useRef({ player: playerPoint, follower: followerPoint })

  useLayoutEffect(() => {
    const from = previous.current
    if (!field.current || !roots.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      previous.current = { player: playerPoint, follower: followerPoint }
      return
    }
    const nodes = field.current.children
    const dx = playerPoint.x - from.player.x
    const dy = playerPoint.y - from.player.y
    const active = roots.flatMap((root, i) => {
      if (!root.bend && !root.press && !root.speed && Math.hypot(root.x - playerPoint.x, root.y - playerPoint.y) > 3) return []
      return [{ root, patch: nodes[i] as HTMLElement }]
    })
    let start: number
    let last: number
    // The follower updates in a second layout pass. Commit both positions together on paint.
    let frame = requestAnimationFrame(now => {
      previous.current = { player: playerPoint, follower: followerPoint }
      start = last = now
      if (dx || dy) {
        for (const { root, patch } of active) {
          if (root.x === playerPoint.x && root.y === playerPoint.y) scatterLeaf(patch, root.side, dx, running, stepMs)
        }
      }
      if (active.length) frame = requestAnimationFrame(tick)
    })
    const tick = (now: number) => {
      const dt = Math.min(.025, (now - last) / 1000)
      last = now
      const t = Math.min(1, (now - start) / stepMs)
      const stride = dx || dy ? Math.sin(t * Math.PI) : 0
      let moving = t < 1 && !!(dx || dy)
      for (const { root, patch } of active) {
        let force = 0
        let press = 0
        const contact = (a: GridPoint, b: GridPoint, weight: number) => {
          const x = root.rootX - (a.x + (b.x - a.x) * t + .5)
          const y = root.rootY - (a.y + (b.y - a.y) * t + .75)
          const falloff = weight * Math.max(0, 1 - (x * x + y * y * 1.25) / .72)
          force += falloff * (x * 1.7 + (b.x - a.x) * (1 - t) * .65)
          press = Math.max(press, falloff * (.26 + (running ? .29 : .16) * stride))
        }
        contact(from.player, playerPoint, 1)
        if (followerPoint) contact(from.follower ?? followerPoint, followerPoint, .55)
        if (!force && !press && !root.bend && !root.press && !root.speed) continue
        root.speed += (650 * (force - root.bend) - 24 * root.speed) * dt
        root.bend += root.speed * dt
        root.press += (press - root.press) * dt * 21
        if (Math.abs(root.speed) + Math.abs(root.bend - force) + Math.abs(root.press - press) > .008) {
          moving = true
        } else {
          root.speed = 0
          root.bend = force
          root.press = press
        }
        patch.style.setProperty('--bend', String(Math.max(-1, Math.min(1, root.bend))))
        patch.style.setProperty('--press', String(root.press))
      }
      if (moving) frame = requestAnimationFrame(tick)
    }
    return () => cancelAnimationFrame(frame)
  }, [roots, playerPoint, followerPoint, stepMs, running])

  return (
    <div ref={field} className="map-grass" data-grass={region.id} aria-hidden="true"
      style={{ '--field-image': `url("${image}")` } as React.CSSProperties}>
      {roots.map((root, i) => (
        <div className="map-grass-root" key={i} data-bank={region.id === 'verdant-meadow' && root.y >= 6} style={{
          '--root-x': root.rootX, '--root-y': root.rootY, '--depth': 32 + root.y * 2,
          animationDelay: `${root.rootX * .23 + root.rootY * .12 - 6}s`,
        } as React.CSSProperties}>
          <div className="map-brush" />
          <div className="map-blades" style={{ width: `${100 * root.size}%` }}><Scenery sprite={8} /></div>
          <span className="map-rustle" />
        </div>
      ))}
    </div>
  )
})

export const DustPuff: React.FC = () => (
  <div className="map-dust animate-dust-puff" />
)
