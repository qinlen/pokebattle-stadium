import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { HeartPulse, Lock, ShoppingBag } from 'lucide-react'
import { PokemonInstance } from '../../types/battle'
import { MapNpc, MapTileType, WorldRegion } from '../../types/rpg'
import { isWalkableTile } from '../../data/worldMaps'
import { ambientSpeciesFor } from '../../data/encounters'
import { PokemonSprite } from '../PokemonSprite'
import { MapAmbience } from './MapAmbience'
import type { EncounterPeriod, MapTint } from '../../utils/dayNight'
import type { TrailRoute } from '../../utils/trail'
import { markClosing, markRemainingMs, MARK_LABEL, type WorldMark } from '../../utils/worldMarks'
import { MapLighting } from './MapLighting'
import { MapWater } from './MapWater'
import {
  DustPuff,
  GrassField,
  Scenery,
  TrainerHero,
  TrainerNpc,
} from './MapSprites'
import { GridPoint } from './pathfinding'
import { FacingDir } from './useOverworldMovement'

interface MapStageProps {
  region: WorldRegion
  period: EncounterPeriod
  playerPos: GridPoint
  eventSteps?: number
  memoryCount?: number
  facing: FacingDir
  isMoving: boolean
  isRunning: boolean
  stepMs: number
  leadMon?: PokemonInstance
  gate: { unlocked: boolean; goal: string }
  defeatedNpcIds: string[]
  pathPreview: GridPoint[]
  onWalkTo: (x: number, y: number) => void
  overview: boolean
  tint?: MapTint
  trail?: TrailRoute | null
  marks?: WorldMark[]
  iceTiles?: Set<string>
  now?: number
  children?: React.ReactNode
}

interface AmbientActor {
  id: string
  x: number
  y: number
  facingLeft: boolean
}

function hashTile(x: number, y: number, salt = 0): number {
  let h = (x * 374761393 + y * 668265263 + salt * 2147483647) | 0
  h = ((h ^ (h >> 13)) * 1274126177) | 0
  return Math.abs(h ^ (h >> 16))
}

const DEBUG_TILE_COLORS: Record<MapTileType, string> = {
  wall: 'rgba(239, 68, 68, 0.42)',
  ground: 'rgba(132, 204, 22, 0.25)',
  path: 'rgba(245, 158, 11, 0.30)',
  bridge: 'rgba(180, 83, 9, 0.48)',
  stairs: 'rgba(148, 163, 184, 0.45)',
  grass: 'rgba(34, 197, 94, 0.48)',
  water: 'rgba(14, 165, 233, 0.48)',
  crystal: 'rgba(168, 85, 247, 0.48)',
  shrine: 'rgba(250, 204, 21, 0.55)',
  heal: 'rgba(244, 63, 94, 0.6)',
  shop: 'rgba(59, 130, 246, 0.6)',
  portal: 'rgba(124, 58, 237, 0.65)',
}

const DEBUG_TILE_SHORT: Record<MapTileType, string> = {
  wall: '#',
  ground: ',',
  path: '.',
  bridge: '=',
  stairs: '^',
  grass: 'g',
  water: 'w',
  crystal: 'c',
  shrine: 's',
  heal: 'H',
  shop: 'M',
  portal: 'P',
}

const terrain = import.meta.glob<string>('../../assets/maps/*.webp', { eager: true, import: 'default' })
const groundImage = (region: WorldRegion) =>
  terrain[`../../assets/maps/${region.id === 'verdant-meadow' ? 'meadow' : region.id}.webp`] || region.mapImage

// Positions use tile units, anchored at the base of each painted object.
const Landscape = React.memo(({ region, unlocked }: { region: WorldRegion; unlocked: boolean }) => {
  const meadow = region.id === 'verdant-meadow'
  const cottage = region.order === 1 ? 0 : region.order === 2 ? 2 : region.order <= 4 ? 4 : 6
  const prop = (x: number, y: number, size: number, sprite: number, className = '', badge?: React.ReactNode) => (
    <div
      className={`map-prop ${className}`}
      style={{ left: `${100 * (x - size / 2) / region.width}%`, top: `${100 * (y - size) / region.height}%`, width: `${100 * size / region.width}%` }}
    >
      <Scenery sprite={sprite} />
      {badge && <span className="map-badge">{badge}</span>}
    </div>
  )

  return (
    <div className="pointer-events-none absolute inset-0 select-none" data-biome={region.id}>
      {meadow ? (
        <div className="meadow-ground" role="img" aria-label={region.name}>
          {/* Match the painted bridge to row 10 without shifting the crossroads or the shore. */}
          <div /><div /><div />
        </div>
      ) : (
        <img src={groundImage(region)} alt={region.name} draggable={false} className="absolute inset-0 w-full h-full" />
      )}

      <MapWater biome={region.id} image={groundImage(region)} />
      {meadow && (
        <>
          {prop(3.48, 8.44, 3.1, 10, 'map-log')}
          {prop(7.61, 8.36, 2.84, 10, 'map-log map-flip')}
          {prop(2.23, 8.15, 1.08, 9, 'map-flowers')}
          {prop(6.53, 7.83, 0.75, 9, 'map-flowers')}
          {prop(0.22, 7.55, 2.9, 11)}
          {prop(11.92, 9.87, 2.4, 11)}
          {prop(6.04, 13.76, 0.86, 9, 'map-flowers')}
          <span className="meadow-falls" />
        </>
      )}
      {region.id === 'azure-coast' && (
        <>
          {prop(0.14, 8.98, 2.8, 15)}
          {prop(11.93, 12.82, 2.75, 15)}
          {/* Reuse the north bridge's painted deck for the only dry route to the shrine. */}
          <span className="coast-crossing" style={{ backgroundImage: `url("${groundImage(region)}")` }} />
        </>
      )}
      {region.id === 'aether-ruins' && (
        <>
          <span className="sky-crossing north" />
          <span className="sky-crossing south" />
        </>
      )}

      {region.tiles.map((row, y) => row.map((tile, x) => {
        const hash = hashTile(x, y, region.order)
        let detail: React.ReactNode
        if (tile === 'heal' || tile === 'shop') {
          const shop = tile === 'shop'
          detail = prop(x - 0.02, y + 0.87, 2.42, cottage + Number(shop), shop ? 'map-shop' : 'map-heal',
            shop ? <ShoppingBag /> : <HeartPulse />)
        } else if (tile === 'portal') {
          detail = prop(x + 0.6, y + 1, 1.48, 12, unlocked ? 'map-gate open' : 'map-gate', !unlocked && <Lock />)
        } else if (tile === 'shrine') {
          detail = prop(x + 0.52, y + 0.95, 1.34, 13, 'map-shrine')
        } else if (tile === 'crystal' && hash % 100 < 40) {
          detail = (
            <span className="map-glint ore animate-twinkle" style={{
              left: `${100 * (x + 0.25 + (hash % 50) / 100) / region.width}%`,
              top: `${100 * (y + 0.5) / region.height}%`,
              animationDelay: `-${(hash % 40) * 0.14}s`,
            }} />
          )
        } else return null
        return <React.Fragment key={`${x}-${y}`}>{detail}</React.Fragment>
      }))}
    </div>
  )
})

export const MapStage: React.FC<MapStageProps> = ({
  region,
  period,
  playerPos,
  eventSteps,
  memoryCount,
  facing,
  isMoving,
  isRunning,
  stepMs,
  leadMon,
  gate,
  defeatedNpcIds,
  pathPreview,
  onWalkTo,
  overview,
  tint,
  trail,
  marks = [],
  iceTiles,
  now = Date.now(),
  children,
}) => {
  const stageRef = useRef<HTMLDivElement>(null)
  const [hoverTile, setHoverTile] = useState<GridPoint | null>(null)
  const [followerPos, setFollowerPos] = useState<GridPoint | null>(null)
  const [stepCount, setStepCount] = useState(0)
  const [regionBanner, setRegionBanner] = useState<string | null>(null)
  const [regionFlash, setRegionFlash] = useState(false)
  const [debugGrid, setDebugGrid] = useState(false)

  const prevPosRef = useRef<GridPoint>(playerPos)
  const prevRegionIdRef = useRef<string>(region.id)
  const bannerRegion = useRef(region.id)

  const isDebugEnabled = useMemo(() => {
    if (!import.meta.env.DEV || typeof window === 'undefined') return false
    return new URLSearchParams(window.location.search).has('mapdebug')
  }, [])

  // Toggle debug grid on 'G' when ?mapdebug=1
  useEffect(() => {
    if (!isDebugEnabled) return
    const onKey = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return
      if (e.key.toLowerCase() === 'g') {
        setDebugGrid((prev) => !prev)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isDebugEnabled])

  // Track follower position & step count
  useLayoutEffect(() => {
    if (prevRegionIdRef.current !== region.id) {
      prevRegionIdRef.current = region.id
      prevPosRef.current = playerPos
      setFollowerPos(null)
      return
    }
    const prev = prevPosRef.current
    if (prev.x !== playerPos.x || prev.y !== playerPos.y) {
      setFollowerPos(prev)
      setStepCount((c) => c + 1)
      prevPosRef.current = playerPos
    }
  }, [playerPos, region.id])

  // Region transition flash + sliding title card (skip initial mount)
  useEffect(() => {
    if (bannerRegion.current === region.id) return
    bannerRegion.current = region.id
    setRegionFlash(true)
    setRegionBanner(region.name)
    const flashTimer = window.setTimeout(() => setRegionFlash(false), 320)
    const bannerTimer = window.setTimeout(() => setRegionBanner(null), 1600)
    return () => {
      window.clearTimeout(flashTimer)
      window.clearTimeout(bannerTimer)
    }
  }, [region.id, region.name])


  // Encounter tiles for ambient decorative wild Pokémon
  const encounterTiles = useMemo<GridPoint[]>(() => {
    const list: GridPoint[] = []
    const npcKeys = new Set(region.npcs.map((n) => `${n.x},${n.y}`))
    region.tiles.forEach((row, y) => {
      row.forEach((tile, x) => {
        if (
          (tile === 'grass' || tile === 'crystal' || (tile === 'water' && region.id === 'azure-coast')) &&
          !npcKeys.has(`${x},${y}`)
        ) {
          list.push({ x, y })
        }
      })
    })
    return list
  }, [region])

  const [ambientActors, setAmbientActors] = useState<AmbientActor[]>([])
  const ambientSpecies = useMemo(() => ambientSpeciesFor(region, period), [region, period])

  // Seed initial ambient wild Pokémon when region changes
  useEffect(() => {
    if (encounterTiles.length === 0 || ambientSpecies.length === 0) {
      setAmbientActors([])
      return
    }
    const chosen: AmbientActor[] = []
    const used = new Set<string>([`${region.spawn.x},${region.spawn.y}`])
    for (let i = 0; i < Math.min(3, ambientSpecies.length); i++) {
      const startIdx = hashTile(i + 3, region.order, 99) % encounterTiles.length
      let picked: GridPoint | null = null
      for (let step = 0; step < encounterTiles.length; step++) {
        const cand = encounterTiles[(startIdx + step) % encounterTiles.length]
        const key = `${cand.x},${cand.y}`
        if (!used.has(key)) {
          used.add(key)
          picked = cand
          break
        }
      }
      if (picked) {
        chosen.push({
          id: `${region.id}-amb-${i}`,
          x: picked.x,
          y: picked.y,
          facingLeft: i % 2 === 1,
        })
      }
    }
    setAmbientActors(chosen)
  }, [encounterTiles, ambientSpecies.length, region.id, region.order, region.spawn.x, region.spawn.y])

  // Periodically hop ambient Pokémon to an adjacent encounter tile
  useEffect(() => {
    if (ambientActors.length === 0) return
    const encounterSet = new Set(encounterTiles.map((t) => `${t.x},${t.y}`))
    const timers: number[] = []

    for (let idx = 0; idx < ambientActors.length; idx += 1) {
      const intervalMs = 3400 + (hashTile(idx, region.order, 42) % 2400)
      const t = window.setInterval(() => {
        setAmbientActors((prev) => {
          const cur = prev[idx]
          if (!cur) return prev
          const player = prevPosRef.current
          const dirs = [
            { x: 1, y: 0 },
            { x: -1, y: 0 },
            { x: 0, y: 1 },
            { x: 0, y: -1 },
          ]
          const valid = dirs
            .map((d) => ({ x: cur.x + d.x, y: cur.y + d.y, dx: d.x }))
            .filter(
              (c) =>
                encounterSet.has(`${c.x},${c.y}`) &&
                !prev.some((other) => other.x === c.x && other.y === c.y) &&
                !(c.x === player.x && c.y === player.y),
            )
          if (valid.length === 0) return prev
          const choice = valid[Math.floor(Math.random() * valid.length)]
          const copy = [...prev]
          copy[idx] = {
            ...cur,
            x: choice.x,
            y: choice.y,
            facingLeft: choice.dx !== 0 ? choice.dx < 0 : cur.facingLeft,
          }
          return copy
        })
      }, intervalMs)
      timers.push(t)
    }

    return () => timers.forEach((t) => window.clearInterval(t))
  }, [ambientActors.length, encounterTiles, region.order])

  const getTileFromPointer = (e: React.PointerEvent<HTMLDivElement>): GridPoint | null => {
    const el = stageRef.current
    if (!el) return null
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null
    const px = e.clientX - rect.left
    const py = e.clientY - rect.top
    const tx = Math.max(0, Math.min(region.width - 1, Math.floor(px / (rect.width / region.width))))
    const ty = Math.max(
      0,
      Math.min(region.height - 1, Math.floor(py / (rect.height / region.height))),
    )
    return { x: tx, y: ty }
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const pt = getTileFromPointer(e)
    if (!pt) return
    setHoverTile((prev) => (prev && prev.x === pt.x && prev.y === pt.y ? prev : pt))
  }

  const handleStageClick = (e: React.PointerEvent<HTMLDivElement>) => {
    // Ignore clicks originating from HUD buttons inside the stage
    if ((e.target as HTMLElement).closest('button')) return
    const pt = getTileFromPointer(e)
    if (pt) onWalkTo(pt.x, pt.y)
  }

  const hoverNpc: MapNpc | undefined = hoverTile
    ? region.npcs.find((n) => n.x === hoverTile.x && n.y === hoverTile.y)
    : undefined
  const hoverTileType = hoverTile ? region.tiles[hoverTile.y]?.[hoverTile.x] : undefined
  const hoverWalkable = Boolean(hoverTileType && isWalkableTile(hoverTileType))

  const hoverLabel = useMemo(() => {
    if (!hoverTile || !hoverTileType) return null
    if (hoverNpc) return `${hoverNpc.name} · ${hoverNpc.title}`
    if (hoverTileType === 'heal') return 'Kamp Şifası'
    if (hoverTileType === 'shop') return 'PokéMart Mağazası'
    if (hoverTileType === 'shrine') return 'Nadir Sunak'
    if (hoverTileType === 'portal') {
      return gate.goal
    }
    return null
  }, [gate.goal, hoverNpc, hoverTile, hoverTileType])

  const playerTile = region.tiles[playerPos.y]?.[playerPos.x]

  const getNpcFacing = (npc: MapNpc): FacingDir => {
    const dist = Math.abs(npc.x - playerPos.x) + Math.abs(npc.y - playerPos.y)
    if (dist <= 2) {
      const dx = playerPos.x - npc.x
      const dy = playerPos.y - npc.y
      if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'right' : 'left'
      return dy >= 0 ? 'down' : 'up'
    }
    return 'down'
  }

  // On first entry, keep the companion on the same bank and clear of trainers.
  const initialCompanionPos = () => {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = playerPos.x + dx
      const y = playerPos.y + dy
      const tile = region.tiles[y]?.[x]
      if (!isWalkableTile(tile)) continue
      if (region.npcs.some((npc) => npc.x === x && npc.y === y)) continue
      const offset = tile === 'bridge' || playerTile === 'bridge' ? 1 : dx ? 0.62 : 0.83
      return { x: playerPos.x + dx * offset, y: playerPos.y + dy * offset }
    }
    return { x: playerPos.x - 0.42, y: playerPos.y + 0.19 }
  }
  const followerDisplayPos = followerPos ?? initialCompanionPos()

  // The contact point is at 80% of the sprite cell. Keep it on the painted deck,
  // including the arched and diagonal spans that cross a tile near its upper edge.
  const actorPosition = ({ x, y }: GridPoint) => {
    let foot = 0.62
    let center = x
    if (region.tiles[y]?.[x] === 'bridge') {
      foot = 0.5
      if (region.id === 'verdant-meadow') foot = 0.68
      if (region.id === 'azure-coast' && y === 3) foot = 0.32
      if (region.id === 'obsidian-mines') foot = 0.76
      if (region.id === 'crimson-caldera' && y === 11) center += 0.19
      if (region.id === 'apex-sanctum' && y === 2) foot = 0.12
      if (region.id === 'apex-sanctum' && x === 6) center -= 0.46
      if (region.id === 'aether-ruins' && y === 6) foot = x === 5 ? 0.07 : x === 6 ? 0 : 0.34
      if (region.id === 'aether-ruins' && y === 10) foot = x === 6 ? 0.35 : 0
    }
    return `translate(${center * 100}%, ${(y + foot - 0.8) * 100}%)`
  }

  // Keep the painted map and every grid layer in the same coordinate system.
  const follow = (pos: number, count: number, unit: 'cqw' | 'cqh') =>
    `clamp(100${unit} - 100%, 50${unit} - ${((pos + 0.5) / count) * 100}%, 0px)`

  const world = (
    <div
      key={`${region.id}-${overview}`}
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setHoverTile(null)}
      onClick={handleStageClick}
      style={
        {
          transform: overview
            ? 'translate(-50%, -50%)'
            : `translate(${follow(playerPos.x, region.width, 'cqw')}, ${follow(playerPos.y, region.height, 'cqh')})`,
          '--step-ms': `${stepMs}ms`,
        } as React.CSSProperties
      }
      className="map-world"
    >
      <Landscape region={region} unlocked={gate.unlocked} />
      <GrassField
        region={region}
        image={groundImage(region)}
        player={playerPos}
        follower={leadMon && followerDisplayPos}
        stepMs={stepMs}
        running={isRunning}
      />

      <MapLighting region={region} />

      {/* z-20: Hover Highlight & Path Preview */}
      <div className="pointer-events-none absolute inset-0 z-20">
        {pathPreview.map((pt, idx) => (
          <div
            key={`path-${idx}-${pt.x}-${pt.y}`}
            style={{ transform: `translate(${pt.x * 100}%, ${pt.y * 100}%)` }}
            className="absolute left-0 top-0 w-[calc(100%/12)] h-[calc(100%/15)] flex items-center justify-center"
          >
            <span
              className={`rounded-full bg-white/85 shadow-[0_0_6px_rgba(255,255,255,0.9)] ${
                idx === pathPreview.length - 1 ? 'w-3 h-3 ring-2 ring-lime-300' : 'w-2 h-2 opacity-75'
              }`}
            />
          </div>
        ))}

        {hoverTile && (hoverWalkable || hoverNpc) && (
          <div
            style={{ transform: `translate(${hoverTile.x * 100}%, ${hoverTile.y * 100}%)` }}
            className="absolute left-0 top-0 w-[calc(100%/12)] h-[calc(100%/15)] flex items-center justify-center"
          >
            <div className="w-[90%] h-[90%] rounded-xl border-2 border-lime-200/95 bg-lime-300/20 shadow-[0_0_14px_rgba(163,230,53,0.75)]" />
            {hoverLabel && (
              <div
                className={`absolute left-1/2 -translate-x-1/2 whitespace-nowrap px-2.5 py-1 rounded-full bg-slate-900/80 backdrop-blur-md border border-white/25 text-white text-[10px] font-bold shadow-lg ${
                  hoverTile.y <= 1 ? 'top-[110%]' : 'bottom-[112%]'
                }`}
              >
                {hoverLabel}
              </div>
            )}
          </div>
        )}
      </div>

      {/* z-30+y: Entities (Ambient Wild Pokémon, NPCs, Follower, Player) */}
      {/* Ambient Wild Pokémon (decorative, non-clickable) */}
      {ambientActors.map((actor, index) => (
        <div
          key={actor.id}
          style={{
            zIndex: 30 + actor.y * 2,
            transform: `translate(${actor.x * 100}%, ${actor.y * 100}%)`,
            transition: 'transform 480ms ease-in-out, opacity 150ms',
            opacity: (actor.x === playerPos.x && actor.y === playerPos.y) ||
              Math.hypot(actor.x - followerDisplayPos.x, actor.y - followerDisplayPos.y) < 0.6 ? 0 : 1,
          }}
          className="pointer-events-none absolute left-0 top-0 w-[calc(100%/12)] h-[calc(100%/15)] flex items-end justify-center"
        >
          <div className="map-creature" data-water={region.tiles[actor.y]?.[actor.x] === 'water'}
            style={{ scale: actor.facingLeft ? '1' : '-1 1' }}>
            <PokemonSprite
              speciesId={ambientSpecies[index]}
              name={ambientSpecies[index]}
              side="front"
              className="w-full h-full"
            />
          </div>
        </div>
      ))}

      {/* NPCs */}
      {region.npcs.map((npc) => {
        const defeated = defeatedNpcIds.includes(npc.id)
        return (
          <div
            key={npc.id}
            style={{
              zIndex: 30 + npc.y * 2,
              transform: actorPosition(npc),
            }}
            className="pointer-events-none absolute left-0 top-0 w-[calc(100%/12)] h-[calc(100%/15)]"
          >
            <TrainerNpc
              npcId={npc.id}
              isBoss={npc.role === 'boss'}
              defeated={defeated}
              facing={getNpcFacing(npc)}
            />
          </div>
        )
      })}

      {/* Lead Follower Pokémon */}
      {leadMon && (
        <div
          style={{
            zIndex: 30 + Math.round(followerDisplayPos.y * 2),
            transform: actorPosition(followerDisplayPos),
            transition: `transform var(--step-ms) linear`,
          }}
          className="pointer-events-none absolute left-0 top-0 w-[calc(100%/12)] h-[calc(100%/15)] flex justify-center"
        >
          <div className={`map-creature partner ${isMoving ? 'moving' : ''}`}
            style={{ scale: followerDisplayPos.x < playerPos.x ? '-1 1' : '1' }}>
            <PokemonSprite
              speciesId={leadMon.speciesId}
              shiny={leadMon.shiny}
              name={leadMon.name}
              dexNumber={leadMon.dexNumber}
              side="front"
              className="w-full h-full"
            />
          </div>
        </div>
      )}

      {/* Player Hero */}
      <div
        style={{
          zIndex: 30 + playerPos.y * 2 + 1,
          transform: actorPosition(playerPos),
          transition: `transform var(--step-ms) linear`,
        }}
        className="pointer-events-none absolute left-0 top-0 w-[calc(100%/12)] h-[calc(100%/15)]"
      >
        <TrainerHero facing={facing} walking={isMoving} running={isRunning} />
      </div>

      {/* Dust follows the runner. Grass stays rooted in world space. */}
      <div
        style={{
          transform: actorPosition(playerPos),
          transition: `transform var(--step-ms) linear`,
        }}
        className="pointer-events-none absolute left-0 top-0 w-[calc(100%/12)] h-[calc(100%/15)] z-[80] flex items-end justify-center"
      >
        {isRunning && isMoving && playerTile !== 'grass' && <DustPuff key={`dust-${stepCount}`} />}
      </div>

      {/* z-84: Buz geçişi · z-85: av izi · z-86: dünya izleri */}
      {iceTiles && iceTiles.size > 0 && (
        <div className="pointer-events-none absolute inset-0 z-[84]" data-ice-count={iceTiles.size}>
          {[...iceTiles].map((tile) => {
            const [x, y] = tile.split(',').map(Number)
            return (
              <div
                key={`ice-${tile}`}
                data-ice-tile={tile}
                className="map-ice-tile"
                style={{
                  left: `${(x / region.width) * 100}%`,
                  top: `${(y / region.height) * 100}%`,
                  width: `${100 / region.width}%`,
                  height: `${100 / region.height}%`,
                }}
              />
            )
          })}
        </div>
      )}
      {trail && trail.stepIndex < trail.steps.length && (
        <div className="pointer-events-none absolute inset-0 z-[85]" data-trail-steps={trail.steps.length} data-trail-index={trail.stepIndex}>
          {trail.steps.map((step, index) => (
            <div
              key={`trail-${index}`}
              data-trail-step={index}
              data-trail-state={index < trail.stepIndex ? 'done' : index === trail.stepIndex ? 'next' : 'ahead'}
              className="map-trail-step"
              style={{
                left: `${((step.x + 0.5) / region.width) * 100}%`,
                top: `${((step.y + 0.5) / region.height) * 100}%`,
              }}
            />
          ))}
        </div>
      )}
      {marks.length > 0 && (
        <div className="pointer-events-none absolute inset-0 z-[86]" data-mark-count={marks.length}>
          {marks.map((mark) => (
            <div
              key={mark.id}
              data-mark-kind={mark.kind}
              data-mark-closing={markClosing(mark, now) ? '1' : '0'}
              data-mark-remaining={markRemainingMs(mark, now)}
              className="map-mark"
              style={{
                left: `${((mark.x + 0.5) / region.width) * 100}%`,
                top: `${((mark.y + 0.5) / region.height) * 100}%`,
              }}
            >
              <span className="map-mark-ring" />
              <span className="map-mark-info">{MARK_LABEL[mark.kind]} · {Math.ceil(markRemainingMs(mark, now) / 1000)} sn</span>
            </div>
          ))}
        </div>
      )}

      {/* z-90: Biome Ambience */}
      <div className="map-ambience pointer-events-none absolute inset-0 z-[90]">
        <MapAmbience biomeId={region.id} weather={region.biomeWeather} />
      </div>

      {/* z-110: Debug Grid Overlay (?mapdebug=1 + G) */}
      {isDebugEnabled && debugGrid && (
        <div
          className="pointer-events-none absolute inset-0 z-[110] grid"
          style={{
            gridTemplateColumns: `repeat(${region.width}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${region.height}, minmax(0, 1fr))`,
          }}
        >
          {region.tiles.map((row, y) =>
            row.map((tile, x) => (
              <div
                key={`dbg-${x}-${y}`}
                style={{ backgroundColor: DEBUG_TILE_COLORS[tile] }}
                className="border border-white/30 flex items-center justify-center text-[9px] font-mono font-bold text-white drop-shadow"
              >
                {DEBUG_TILE_SHORT[tile]}:{x},{y}
              </div>
            )),
          )}
        </div>
      )}
    </div>
  )

  return (
    <div
      className="map-window"
      data-overview={overview}
      data-lighting={region.id}
      data-map-phase={tint?.phase ?? 'day'}
      data-player-pos={`${playerPos.x},${playerPos.y}`}
      data-trail-step={trail ? trail.stepIndex : -1}
      data-trail-steps={trail ? trail.steps.length : 0}
      data-trail-next={trail ? `${trail.steps[trail.stepIndex]?.x ?? -1},${trail.steps[trail.stepIndex]?.y ?? -1}` : ''}
      data-ice-count={iceTiles?.size ?? 0}
      data-ice-tiles={iceTiles ? [...iceTiles].join(' ') : ''}
      data-event-steps={eventSteps ?? 0}
      data-wild-memory={memoryCount ?? 0}
      style={{
        '--night': tint?.nightAmount ?? 0,
        '--twilight': tint?.twilight ?? 0,
        '--map-tint': tint?.color ?? '#ffffff',
      } as React.CSSProperties}
    >
      {overview && <img src={groundImage(region)} alt="" className="map-backdrop absolute inset-0 w-full h-full object-cover opacity-40" />}
      {world}
      <span
        className="map-tint-layer"
        aria-hidden="true"
        data-map-tint={tint?.color ?? '#ffffff'}
        data-map-tint-opacity={tint?.opacity ?? 0}
        style={{ opacity: (tint?.opacity ?? 0) * (tint?.twilight ?? 0) }}
      />
      {/* z-95: Region Transition Flash & Title Card */}
      {regionFlash && (
        <div className="pointer-events-none absolute inset-0 z-[95] bg-white/75 transition-opacity duration-300" />
      )}
      {regionBanner && (
        <div className="pointer-events-none absolute inset-x-0 top-[16%] z-[96] flex justify-center">
          <div className="px-6 py-2.5 rounded-2xl bg-slate-950/75 backdrop-blur-md border border-white/30 text-white font-display font-bold text-lg tracking-wide shadow-2xl animate-region-title-in">
            {regionBanner}
          </div>
        </div>
      )}

      {/* z-100: HUD Controls (Joystick + Action Buttons) */}
      <div className="pointer-events-none absolute inset-0 z-[100]">{children}</div>
    </div>
  )
}
