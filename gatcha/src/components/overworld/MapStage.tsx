import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { soundEngine } from '../../utils/soundEngine'
import { prefersReducedMotion, watchReducedMotion } from '../../utils/accessibility'
import { PartnerIcon } from './PartnerSite'
import type { PartnerMission } from '../../data/partnerRoutes'
import type { localClues } from '../../data/fieldStories'
import type { FieldLoot } from '../../data/fieldLoot'
import type { BackPortal, BerryBush, FishingSpot } from '../../data/fieldExtras'
import { ItemIcon } from '../ItemIcon'
import { HeartPulse, Lock, ShoppingBag, PawPrint, Search } from 'lucide-react'
import fieldInteractionsSheet from '../../assets/maps/field-interactions.webp'
import { PokemonInstance } from '../../types/battle'
import { MapNpc, MapTileType, WorldRegion } from '../../types/rpg'
import { tileCode } from '../../data/worldMaps'
import { FIELD_NOTES } from '../../data/fieldNotes'
import { ambientSpeciesFor } from '../../data/encounters'
import { PokemonSprite } from '../PokemonSprite'
import { Companion, gaitOf } from './Companion'
import { MapAmbience } from './MapAmbience'
import type { EncounterPeriod, MapTint } from '../../utils/dayNight'
import type { TrailRoute } from '../../utils/trail'
import { stepAllowed, MARK_STEP_PERCENT, markClosing, markRemainingMs, MARK_LABEL, type WorldMark } from '../../utils/worldMarks'
import { MapLighting } from './MapLighting'
import { TileGround } from './TileGround'
import { cottageAt } from './fieldScenery'
import { MapWater } from './MapWater'
import {
  DustPuff,
  GrassField,
  Scenery,
  TerrainProps,
  TrainerHero,
  TrainerNpc,
} from './MapSprites'
import { GridPoint } from './pathfinding'
import type { FacingDir, MapStride } from './useOverworldMovement'

interface MapStageProps {
  region: WorldRegion
  period: EncounterPeriod
  playerPos: GridPoint
  eventSteps?: number
  memoryCount?: number
  contact: GridPoint | null
  facing: FacingDir
  isMoving: boolean
  isRunning: boolean
  stepMs: number
  stride: React.MutableRefObject<MapStride>
  leadMon?: PokemonInstance
  gate: { unlocked: boolean; goal: string }
  defeatedNpcIds: string[]
  waypoint?: GridPoint
  pathPreview: GridPoint[]
  onWalkTo: (x: number, y: number, aim?: GridPoint) => void
  clues: ReturnType<typeof localClues>
  lootItems?: FieldLoot[]
  backPortal?: BackPortal
  fishingSpot?: FishingSpot
  berryBushes?: BerryBush[]
  partnerSite?: PartnerMission
  siteOpen?: boolean
  onReadMark: (mark: WorldMark) => void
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

const Landscape = React.memo(({ region, unlocked, player, entrance }: { region: WorldRegion; unlocked: boolean; player: React.RefObject<GridPoint>; entrance?: MapTileType }) => {
  const prop = (x: number, y: number, size: number, sprite: number, className = '', badge?: React.ReactNode, hit?: string) => (
    <div
      data-hit-point={hit}
      className={`map-prop ${className}`}
      style={{ zIndex: 29 + Math.ceil(y - 1) * 2, left: `${100 * (x - size / 2) / region.width}%`, top: `${100 * (y - size) / region.height}%`, width: `${100 * size / region.width}%` }}
    >
      <Scenery sprite={sprite} />
      {badge && <span className="map-badge">{badge}</span>}
    </div>
  )

  return (
    <div className="pointer-events-none absolute inset-0 select-none" data-biome={region.id}>
      <MapWater region={region} player={player} />
      <TileGround region={region} />
      {region.tiles.map((row, y) => row.map((tile, x) => {
        const hash = hashTile(x, y, region.order)
        let detail: React.ReactNode
        if (tile === 'heal' || tile === 'shop') {
          const shop = tile === 'shop'
          const cottage = cottageAt(region, x, y, shop)
          detail = prop(cottage.x, cottage.y, cottage.size, cottage.sprite, (shop ? 'map-shop' : 'map-heal') + (entrance === tile ? ' approaching' : ''),
            shop ? <ShoppingBag /> : <HeartPulse />, `${x},${y}`)
        } else if (tile === 'portal') {
          detail = prop(x + 0.6, y + 1, 1.48, 12, unlocked ? 'map-gate open' : 'map-gate', !unlocked && <Lock />, `${x},${y}`)
        } else if (tile === 'shrine') {
          detail = prop(x + 0.52, y + 0.95, 1.34, 13, 'map-shrine', <ItemIcon item="evoCrystal" />, `${x},${y}`)
        } else if (tile === 'crystal') {
          detail = (
            <>
              {prop(x + (hash % 2 ? .24 : .76), y + .64, .65, 14, 'map-crystals')}
              <span className="map-glint ore animate-twinkle" style={{
                left: `${100 * (x + 0.25 + (hash % 50) / 100) / region.width}%`,
                top: `${100 * (y + 0.5) / region.height}%`,
                animationDelay: `-${(hash % 40) * 0.14}s`,
              }} />
            </>
          )
        } else return null
        return <React.Fragment key={`${x}-${y}`}>{detail}</React.Fragment>
      }))}
    </div>
  )
})

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const follow = (pos: number, count: number, unit: 'cqw' | 'cqh') =>
  `clamp(min(0px, 100${unit} - 100%), 50${unit} - ${((pos + 0.5) / count) * 100}%, 0px)`

function footY(region: WorldRegion, { x, y }: GridPoint) {
  const tx = Math.round(x), ty = Math.round(y)
  const tile = region.tiles[ty]?.[tx]
  const offset = tile === 'shop' || tile === 'heal' ? .23 : tile === 'portal' || tile === 'shrine' ? .29 : 0
  return y - .18 + offset * Math.max(0, 1 - 2 * Math.hypot(x - tx, y - ty))
}

const translate = (x: number, y: number) => `translate3d(${x * 100}%, ${y * 100}%, 0)`

export const MapStage: React.FC<MapStageProps> = ({
  region,
  period,
  playerPos,
  eventSteps,
  memoryCount,
  facing,
  contact,
  isMoving,
  isRunning,
  stepMs,
  stride,
  leadMon,
  gate,
  defeatedNpcIds,
  pathPreview,
  waypoint,
  onWalkTo,
  clues,
  lootItems = [],
  backPortal,
  fishingSpot,
  berryBushes = [],
  partnerSite,
  siteOpen,
  onReadMark,
  overview,
  tint,
  trail,
  marks = [],
  iceTiles,
  now = Date.now(),
  children,
}) => {
  const stageRef = useRef<HTMLDivElement>(null)
  const heroRef = useRef<HTMLDivElement>(null)
  const partnerRef = useRef<HTMLDivElement>(null)
  const trailCursor = useRef(-.85)
  const footCycle = useRef({ at: 0, phase: 0 })
  const [reduced, setReduced] = useState(() => prefersReducedMotion())
  useEffect(() => watchReducedMotion(setReduced), [])
  const dustRef = useRef<HTMLDivElement>(null)
  const tracks = useRef<(GridPoint & { at: number })[]>([])
  const [hoverTile, setHoverTile] = useState<GridPoint | null>(null)
  const stepCountRef = useRef(0)
  const [prints, setPrints] = useState<(GridPoint & { id: number; angle: number })[]>([])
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

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) entry.target.toggleAttribute('data-offscreen', !entry.isIntersecting)
    }, { root: stage.parentElement, rootMargin: '120px' })
    stage.querySelectorAll('.terrain-props > [data-prop], .map-blades').forEach(node => observer.observe(node))
    return () => observer.disconnect()
  }, [region, overview])

  useLayoutEffect(() => {
    if (!contact || prefersReducedMotion()) return
    const stage = stageRef.current
    const dx = contact.x - prevPosRef.current.x
    const dy = contact.y - prevPosRef.current.y
    if (Math.abs(dx) + Math.abs(dy) !== 1) return
    stage?.querySelector('.courier .map-figure')?.animate([
      { translate: '0 0' }, { translate: `${dx*5}% ${dy*5}%`, offset: .28 },
      { translate: `${-dx}% ${-dy}%`, offset: .68 }, { translate: '0 0' },
    ], { duration: 184, easing: 'ease-out' })
    stage?.querySelector(`[data-trunk="${contact.x},${contact.y}"] .map-scenery`)?.animate([
      { rotate: '0deg' }, { rotate: (dx || dy)*5 + 'deg' }, { rotate: (dx || dy)*-2 + 'deg' }, { rotate: '0deg' },
    ], { duration: 420, easing: 'ease-out' })
  }, [contact])

  // Tile changes still drive the existing terrain sounds and effects.
  useLayoutEffect(() => {
    if (prevRegionIdRef.current !== region.id) {
      prevRegionIdRef.current = region.id
      prevPosRef.current = playerPos
      setPrints([])
      return
    }
    const prev = prevPosRef.current
    if (prev.x !== playerPos.x || prev.y !== playerPos.y) {
      const tile = region.tiles[playerPos.y]?.[playerPos.x]
      if (isMoving && tile) {
        soundEngine.playFootstep(tile, stepMs)
        if (tile === 'path' || (region.id === 'azure-coast' && tile === 'ground')) {
          const angle = Math.atan2(playerPos.x - prev.x, prev.y - playerPos.y) * 180 / Math.PI
          const mark = { ...stride.current.position, angle, id: stepCountRef.current }
          setPrints(old => [...old.slice(-5), mark])
        }
      }
      stepCountRef.current += 1
      prevPosRef.current = playerPos
    }
  }, [playerPos, region, stepMs, isMoving, stride])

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
    const targetCount = Math.min(7, Math.max(3, Math.floor(encounterTiles.length / 10)))
    for (let i = 0; i < targetCount; i++) {
      const startIdx = (Math.floor((i * encounterTiles.length) / targetCount) + (hashTile(i + 3, region.order, 99) % 7)) % encounterTiles.length
      let picked: GridPoint | null = null
      for (let step = 0; step < encounterTiles.length; step++) {
        const cand = encounterTiles[(startIdx + step) % encounterTiles.length]
        const key = `${cand.x},${cand.y}`
        if (!used.has(key) && Math.hypot(cand.x - prevPosRef.current.x, cand.y - prevPosRef.current.y) > 1) {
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

  // Startle nearby wild Pokémon without letting them cross a bank or a wall.
  useLayoutEffect(() => {
    if (!isMoving) return
    setAmbientActors(actors => {
      const distance = (p: GridPoint) => Math.abs(playerPos.x - p.x) + Math.abs(playerPos.y - p.y)
      const moved = actors.slice()
      actors.forEach((actor, i) => {
        const dist = distance(actor)
        if (dist > (isRunning ? 2 : 1)) return
        const away = encounterTiles.filter(p =>
          Math.abs(p.x - actor.x) + Math.abs(p.y - actor.y) === 1 && distance(p) > dist &&
          (region.tiles[p.y][p.x] === 'water') === (region.tiles[actor.y]?.[actor.x] === 'water') &&
          !moved.some(other => other.x === p.x && other.y === p.y))
        if (!away.length) return
        const next = away[hashTile(actor.x, actor.y, i) % away.length]
        moved[i] = { ...actor, ...next, facingLeft: next.x < actor.x }
      })
      return moved.some((a, i) => a !== actors[i]) ? moved : actors
    })
  }, [encounterTiles, isMoving, isRunning, playerPos, region])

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
                (region.tiles[c.y][c.x] === 'water') === (region.tiles[cur.y]?.[cur.x] === 'water') &&
                Math.hypot(c.x - player.x, c.y - player.y) > 1,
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
  }, [ambientActors.length, encounterTiles, region])

  const getTileFromPointer = (e: React.PointerEvent<HTMLDivElement>): GridPoint | null => {
    const el = stageRef.current
    if (!el) return null
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return null
    const px = e.clientX - rect.left
    const py = e.clientY - rect.top
    const tx = Math.floor(px / (rect.width / region.width))
    const ty = Math.floor(py / (rect.height / region.height))
    const target = e.target as HTMLElement
    const hit = target.closest<HTMLElement>('[data-hit-point]')
    // Sprite margins must not intercept adjacent paths. Roofs and badges still select their owner.
    if (hit?.dataset.hitPoint) {
      const code = tileCode(region, tx, ty)
      if (code === 'h' || code === 'm' || hit.dataset.mapNpc || target.closest('.map-badge')) {
        const [x, y] = hit.dataset.hitPoint.split(',').map(Number)
        return { x, y }
      }
    }
    return { x: tx, y: ty }
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return
    const pt = getTileFromPointer(e)
    if (!pt) return
    setHoverTile((prev) => (prev && prev.x === pt.x && prev.y === pt.y ? prev : pt))
  }

  const handleStageClick = (e: React.PointerEvent<HTMLDivElement>) => {
    // Ignore clicks originating from HUD buttons inside the stage
    if ((e.target as HTMLElement).closest('button')) return
    const pt = getTileFromPointer(e)
    if (!pt) return
    const rect = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - rect.left) * region.width / rect.width - .5
    const y = (e.clientY - rect.top) * region.height / rect.height - .5
    onWalkTo(pt.x, pt.y, { x, y })
  }

  const hoverNpc: MapNpc | undefined = hoverTile
    ? region.npcs.find((n) => n.x === hoverTile.x && n.y === hoverTile.y)
    : undefined
  const hoverLoot = hoverTile
    ? lootItems.find((item) => item.x === hoverTile.x && item.y === hoverTile.y)
    : undefined
  const hoverBerry = hoverTile
    ? berryBushes.find((b) => b.x === hoverTile.x && b.y === hoverTile.y)
    : undefined
  const hoverBack = hoverTile && backPortal && backPortal.x === hoverTile.x && backPortal.y === hoverTile.y
    ? backPortal : undefined
  const hoverFish = hoverTile && fishingSpot && fishingSpot.x === hoverTile.x && fishingSpot.y === hoverTile.y
    ? fishingSpot : undefined
  const hoverTileType = hoverTile ? region.tiles[hoverTile.y]?.[hoverTile.x] : undefined
  const note = FIELD_NOTES[region.id]
  const hoverIce = !!hoverTile && !!iceTiles?.has(`${hoverTile.x},${hoverTile.y}`)
  const hoverWalkable = stepAllowed(hoverTileType, hoverIce)

  const hoverLabel = useMemo(() => {
    if (!hoverTile || !hoverTileType) return null
    if (note?.x === hoverTile.x && note.y === hoverTile.y) return 'Yol tabelası · Oku'
    if (hoverIce) return 'Buz köprüsü'
    if (hoverBack) return `← ${hoverBack.targetRegionName} · Dön`
    if (hoverFish) return `${hoverFish.label} · Olta at`
    if (hoverBerry) return `${hoverBerry.name} · Topla`
    if (hoverLoot) return `${hoverLoot.label} · Al`
    if (hoverNpc) return `${hoverNpc.name} · ${hoverNpc.title}`
    if (hoverTileType === 'heal') return 'Kamp Şifası'
    if (hoverTileType === 'shop') return 'PokéMart Mağazası'
    if (hoverTileType === 'shrine') return 'Nadir sunak · Çağrı yap'
    if (hoverTileType === 'portal') {
      return gate.goal
    }
    return null
  }, [gate.goal, hoverBack, hoverBerry, hoverFish, hoverLoot, hoverNpc, hoverTile, hoverTileType, note, hoverIce])

  const playerTile = region.tiles[playerPos.y]?.[playerPos.x]
  const entrance = [playerTile, region.tiles[playerPos.y-1]?.[playerPos.x], region.tiles[playerPos.y]?.[playerPos.x+1],
    region.tiles[playerPos.y+1]?.[playerPos.x], region.tiles[playerPos.y]?.[playerPos.x-1]].find(tile => tile === 'heal' || tile === 'shop')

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
      if (!stepAllowed(tile, !!iceTiles?.has(`${x},${y}`))) continue
      if (note?.x === x && note.y === y) continue
      if (region.npcs.some((npc) => npc.x === x && npc.y === y)) continue
      const offset = tile === 'bridge' || playerTile === 'bridge' ? 1 : dx ? 0.62 : 0.83
      return { x: playerPos.x + dx * offset, y: playerPos.y + dy * offset }
    }
    return { x: playerPos.x - 0.42, y: playerPos.y + 0.19 }
  }
  const start = initialCompanionPos()
  const startRef = useRef(start)
  startRef.current = start
  const followerDisplayPos = stride.current.partner ?? start
  const actorPosition = (point: GridPoint) => `translate(${point.x * 100}%, ${footY(region, point) * 100}%)`

  // The companion traces the same bends, falling back at speed and catching up on stops.
  useLayoutEffect(() => {
    const stage = stageRef.current!
    const hero = heroRef.current!
    const figure = hero.querySelector<HTMLElement>('.map-figure')!
    const partner = partnerRef.current
    const motion = stride.current
    const gait = leadMon && gaitOf(leadMon)
    let settling = 0
    let last = performance.now()
    let previous = motion.position
    const draw = () => {
      const { position, travelled } = motion
      const { x, y } = position
      hero.style.transform = translate(x, footY(region, position))
      hero.style.zIndex = String(31 + Math.floor(y + .5) * 2)
      if (dustRef.current) dustRef.current.style.transform = hero.style.transform
      if (motion.pin) {
        motion.pin.style.left = `${100 * (x + .5) / region.width}%`
        motion.pin.style.top = `${100 * (y + .5) / region.height}%`
      }
      if (!overview) {
        stage.style.transform = `translate3d(${follow(x, region.width, 'cqw')}, ${follow(y, region.height, 'cqh')}, 0)`
      }
      const now = performance.now()
      const dt = Math.min(.06, (now - last) / 1000)
      last = now
      const active = motion.moving && !reduced
      const cycle = footCycle.current
      const terrain = region.tiles[Math.round(y)]?.[Math.round(x)]
      const strideLength = isRunning ? 2.35 : terrain === 'grass' ? 1.55 : terrain === 'bridge' ? 1.7 : 1.9
      if (travelled < cycle.at) cycle.phase = 0
      else cycle.phase = (cycle.phase + (travelled - cycle.at) / strideLength) % 1
      cycle.at = travelled
      const frame = active ? 1 + Math.floor(cycle.phase * 24) : 0
      figure.style.backgroundPositionX = `${frame * 100 / 24}%`
      const lateral = x - previous.x
      const vertical = y - previous.y
      previous = position
      if (!active || lateral || vertical) {
        const lean = active ? lateral / Math.max(.001, Math.hypot(lateral, vertical)) * (isRunning ? 7 : 3) : 0
        hero.style.setProperty('--lean', lean + 'deg')
      }
      const history = tracks.current
      if (!motion.partner || !history.length) {
        history.length = 0
        trailCursor.current = travelled - .85
        history.push({ x: startRef.current.x, y: startRef.current.y, at: trailCursor.current })
      }
      if (travelled > history[history.length - 1].at) history.push({ x, y, at: travelled })
      const gap = reduced || !travelled ? .85 : motion.moving ? isRunning ? 1.06 : .82 : .61
      const target = travelled - gap
      const behind = Math.max(trailCursor.current, reduced ? target : Math.min(target, trailCursor.current + dt * (isRunning ? 11 : 7)))
      trailCursor.current = behind
      while (history.length > 2 && history[1].at <= behind) history.shift()
      const [a, b] = history
      const t = (behind - a.at) / (b.at - a.at)
      const followPoint = { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) }
      motion.partner = followPoint
      if (partner) {
        partner.style.transform = translate(followPoint.x, footY(region, followPoint))
        partner.style.zIndex = String(30 + Math.round(followPoint.y) * 2)
        const walking = motion.moving || target - behind > .01
        const dx = walking ? b.x - a.x : x - followPoint.x
        const dy = walking ? b.y - a.y : y - followPoint.y
        const back = dy < -Math.abs(dx) * .85
        partner.dataset.view = back ? 'back' : 'front'
        if (Math.abs(dx) > .001) partner.style.setProperty('--face', (dx > 0) !== back ? '-1' : '1')
        const phase = behind * Math.PI * (gait === 'bound' ? 1.6 : 2.3)
        const beat = walking && !reduced ? Math.sin(phase) : 0
        const jump = gait === 'bound' ? Math.max(0, beat) * (isRunning ? 25 : 17)
          : gait === 'trot' ? Math.abs(beat) * (isRunning ? 9 : 5) : 0
        partner.style.setProperty('--hop', -jump + '%')
        const bank = gait === 'fly' ? Math.max(-8, Math.min(8, -dx * 45)) : beat * (gait === 'glide' ? 7 : 3)
        partner.style.setProperty('--bank', (walking ? bank : 0) + 'deg')
        partner.style.setProperty('--drift', (gait === 'glide' ? beat * 8 : 0) + '%')
        if (!motion.moving && target - behind > .001 && !settling) {
          settling = requestAnimationFrame(() => { settling = 0; draw() })
        }
      }
    }
    motion.draw = draw
    draw()
    return () => { motion.draw = undefined; cancelAnimationFrame(settling) }
  }, [stride, region, overview, leadMon, isMoving, isRunning, reduced])

  const world = (
    <div
      key={`${region.id}-${overview}`}
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setHoverTile(null)}
      onClick={handleStageClick}
      style={
        {
          transform: overview ? 'translate(-50%, -50%)' : undefined,
          '--step-ms': `${stepMs}ms`,
          '--cols': region.width,
          '--rows': region.height,
        } as React.CSSProperties
      }
      className="map-world"
    >
      <Landscape entrance={entrance} player={prevPosRef} region={region} unlocked={gate.unlocked} />
      {prints.map(p => <span aria-hidden="true" key={p.id} className="field-print"
        style={{ left: 100 * (p.x + (p.id % 2 ? .57 : .43)) / region.width + '%',
          top: 100 * (p.y + .62) / region.height + '%', rotate: p.angle + 'deg' }} />)}
      <TerrainProps region={region} player={playerPos} />
      <GrassField
        region={region}
        player={playerPos}
        follower={!!leadMon}
        moving={isMoving}
        motion={stride}
        stepMs={stepMs}
        running={isRunning}
      />

      <MapLighting region={region} />
      {waypoint && <span className="quest-waypoint" aria-hidden="true" style={{
        left: (waypoint.x + .5) * 100 / region.width + '%',
        top: (waypoint.y + .65) * 100 / region.height + '%',
      }} />}
      {note && <button type="button" className="field-sign" title="Yol tabelası" aria-label="Yol tabelasına git ve oku"
        onClick={() => onWalkTo(note.x, note.y)}
        style={{ left: `${100 * note.x / region.width}%`, top: `${100 * note.y / region.height}%` }}>
        <svg viewBox="0 0 64 64" aria-hidden="true">
          <ellipse cx="30" cy="57" rx="21" ry="5" fill="#20190c" opacity=".36" />
          <g stroke="#492b1a" strokeWidth="2" strokeLinejoin="round">
            <path d="M26 7h9v49l-9 1Z" fill="#8e5429" />
            <path d="M5 12 49 9 60 21 50 33 6 36 8 25Z" fill="#955025" />
            <path d="M5 9 49 6 60 18 50 30 6 33 8 22Z" fill="#c58a48" />
            <path d="m8 11 40-3 9 10M11 27l10-1" fill="none" stroke="#ffdb89" />
            <path d="m20 19 17-1-1-6 12 7-11 9v-5l-17 1Z" fill="#fff3ba" stroke="#80511f" />
          </g>
          <circle cx="13" cy="17" r="2" fill="#4e392a" />
        </svg>
      </button>}

      {/* z-20: Hover Highlight & Path Preview */}
      <div className="pointer-events-none absolute inset-0 z-20">
        {pathPreview.map((pt, idx) => (
          <div
            key={`path-${idx}-${pt.x}-${pt.y}`}
            style={{ transform: actorPosition(pt) }}
            className="absolute left-0 top-0 w-[calc(100%/var(--cols))] h-[calc(100%/var(--rows))] flex items-center justify-center"
          >
            <span
              className={`relative top-[30%] rounded-full bg-white/85 shadow-[0_0_6px_rgba(255,255,255,0.9)] ${
                idx === pathPreview.length - 1 ? 'w-2 h-2 ring-2 ring-white/70' : 'w-1.5 h-1.5 opacity-60'
              }`}
            />
          </div>
        ))}

        {hoverTile && (hoverWalkable || hoverNpc) && (
          <div
            style={{ transform: actorPosition(hoverTile) }}
            className="absolute left-0 top-0 w-[calc(100%/var(--cols))] h-[calc(100%/var(--rows))] flex items-center justify-center"
          >
            <div className="w-[46%] h-[19%] translate-y-[125%] rounded-[50%] border-2 border-white/80 bg-white/15 shadow-[0_2px_5px_#17312277]" />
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
            transform: actorPosition(actor),
            transition: isMoving ? 'transform 210ms ease-out, opacity 150ms' : 'transform 480ms ease-in-out, opacity 150ms',
            opacity: (actor.x === playerPos.x && actor.y === playerPos.y) ||
              Math.hypot(actor.x - followerDisplayPos.x, actor.y - followerDisplayPos.y) < 0.6 ? 0 : 1,
          }}
          className="pointer-events-none absolute left-0 top-0 w-[calc(100%/var(--cols))] h-[calc(100%/var(--rows))] flex items-end justify-center"
        >
          <div className="map-creature" data-water={region.tiles[actor.y]?.[actor.x] === 'water'}
            style={{ scale: actor.facingLeft ? '1' : '-1 1' }}>
            <PokemonSprite
              speciesId={ambientSpecies[index % ambientSpecies.length]}
              name={ambientSpecies[index % ambientSpecies.length]}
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
            data-map-npc={npc.id}
            data-waypoint={waypoint?.x === npc.x && waypoint.y === npc.y || undefined}
            data-hit-point={`${npc.x},${npc.y}`}
            style={{
              zIndex: 30 + npc.y * 2,
              transform: actorPosition(npc),
            }}
            className="pointer-events-none absolute left-0 top-0 w-[calc(100%/var(--cols))] h-[calc(100%/var(--rows))]"
          >
            <TrainerNpc
              npcId={npc.id}
              isBoss={npc.role === 'boss'}
              defeated={defeated}
              watching={Math.hypot(npc.x - playerPos.x, npc.y - playerPos.y) <= 2.5}
              facing={getNpcFacing(npc)}
            />
          </div>
        )
      })}

      {/* Lead Follower Pokémon */}
      {leadMon && (
        <div
          ref={partnerRef}
          className="pointer-events-none absolute left-0 top-0 w-[calc(100%/var(--cols))] h-[calc(100%/var(--rows))] flex justify-center"
        >
          <Companion key={leadMon.speciesId + String(leadMon.shiny)} mon={leadMon} moving={isMoving} reduced={reduced} />
        </div>
      )}

      {/* Player Hero */}
      <div
        ref={heroRef}
        className="pointer-events-none absolute left-0 top-0 w-[calc(100%/var(--cols))] h-[calc(100%/var(--rows))]"
      >
        <TrainerHero facing={facing} walking={isMoving} running={isRunning} />
      </div>

      {/* Dust follows the runner. Grass stays rooted in world space. */}
      <div
        ref={dustRef}
        className="pointer-events-none absolute left-0 top-0 w-[calc(100%/var(--cols))] h-[calc(100%/var(--rows))] z-[80] flex items-end justify-center"
      >
        {isRunning && isMoving && (playerTile === 'ground' || playerTile === 'path') && <DustPuff key={`dust-${playerPos.x}-${playerPos.y}`} />}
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
              className={trail.trace ? 'map-trail-step trace-step' : 'map-trail-step'}
              style={{
                left: `${((step.x + 0.5) / region.width) * 100}%`,
                top: `${((step.y + 0.5) / region.height) * 100}%`,
              }}
            >{trail.trace && (index < trail.stepIndex ? '✓' : index + 1)}</div>
          ))}
        </div>
      )}
      {partnerSite && <button type="button" className="field-clue partner-site" data-partner-site={partnerSite.id}
        data-open={siteOpen} title={partnerSite.title} aria-label={partnerSite.title + (siteOpen ? ' · Kestirme' : ' · Yoldaş görevi')}
        style={{ left: `${100 * (partnerSite.x + .5) / region.width}%`, top: `${100 * (partnerSite.y + .5) / region.height}%` }}
        onClick={() => onWalkTo(partnerSite.x, partnerSite.y)}>
        <PartnerIcon route={partnerSite.route} open={siteOpen}/>
      </button>}
      {backPortal && (
        <button
          type="button"
          className="field-back-portal"
          data-back-portal={backPortal.targetRegionId}
          title={`← ${backPortal.targetRegionName} bölgesine dön`}
          aria-label={`${backPortal.targetRegionName} bölgesine dön`}
          style={{
            left: `${(100 * (backPortal.x + 0.5)) / region.width}%`,
            top: `${(100 * (backPortal.y + 0.72)) / region.height}%`,
            zIndex: 29 + backPortal.y * 2,
          }}
          onClick={() => onWalkTo(backPortal.x, backPortal.y)}
        >
          <span
            aria-hidden="true"
            className="interaction-sprite"
            style={{ backgroundImage: `url(${fieldInteractionsSheet})`, backgroundPosition: '100% 0%' }}
          />
        </button>
      )}
      {fishingSpot && (
        <button
          type="button"
          className="field-fishing"
          data-fishing={fishingSpot.id}
          title={`${fishingSpot.label} · Balık tut`}
          aria-label={`${fishingSpot.label} · Olta at`}
          style={{
            left: `${(100 * (fishingSpot.x + 0.5)) / region.width}%`,
            top: `${(100 * (fishingSpot.y + 0.72)) / region.height}%`,
            zIndex: 29 + fishingSpot.y * 2,
          }}
          onClick={() => onWalkTo(fishingSpot.x, fishingSpot.y)}
        >
          <span
            aria-hidden="true"
            className="interaction-sprite"
            style={{ backgroundImage: `url(${fieldInteractionsSheet})`, backgroundPosition: '0% 0%' }}
          />
        </button>
      )}
      {berryBushes.map(berry => (
        <button
          type="button"
          key={berry.id}
          className="field-berry"
          data-berry={berry.id}
          title={`${berry.name} · Topla`}
          aria-label={`${berry.name} · Topla`}
          style={{
            left: `${(100 * (berry.x + 0.5)) / region.width}%`,
            top: `${(100 * (berry.y + 0.68)) / region.height}%`,
            zIndex: 29 + berry.y * 2,
          }}
          onClick={() => onWalkTo(berry.x, berry.y)}
        >
          <span
            aria-hidden="true"
            className="interaction-sprite"
            style={{ backgroundImage: `url(${fieldInteractionsSheet})`, backgroundPosition: '50% 0%' }}
          />
        </button>
      ))}
      {lootItems.map(loot => (
        <button
          type="button"
          key={loot.id}
          className="field-loot"
          data-loot={loot.id}
          title={`${loot.label} · Al`}
          aria-label={`${loot.label} · Al`}
          style={{
            left: `${(100 * (loot.x + 0.5)) / region.width}%`,
            top: `${(100 * (loot.y + 0.6)) / region.height}%`,
          }}
          onClick={() => onWalkTo(loot.x, loot.y)}
        >
          <ItemIcon item={loot.ballVisual} />
        </button>
      ))}
      {clues.map(clue => (
        <button type="button" key={clue.npc.id} className="field-clue" data-clue={clue.npc.id}
          title={clue.name} aria-label={clue.name + ' · İncele'}
          style={{ left: `${100 * (clue.x + .5) / region.width}%`, top: `${100 * (clue.y + .5) / region.height}%` }}
          onClick={() => onWalkTo(clue.x, clue.y)}>
          <Search size={16} />
        </button>
      ))}
      {marks.length > 0 && (
        <div className="pointer-events-none absolute inset-0 z-[86]" data-mark-count={marks.length}>
          {marks.map(mark => {
            const special = ['heal','shop','portal','shrine'].includes(region.tiles[mark.y]?.[mark.x])
            const label = special ? 'Savaş izi' : `Karşılaşma %${MARK_STEP_PERCENT}`
            return (
              <button type="button" key={mark.id}
                data-mark-kind={mark.kind}
                data-mark-closing={markClosing(mark, now) ? '1' : '0'}
                data-mark-remaining={markRemainingMs(mark, now)}
                data-compact={special || marks.length > 1}
                className="map-mark" title={`Savaş izi · ${MARK_LABEL[mark.kind]} · İncele`}
                aria-label={`${MARK_LABEL[mark.kind]} izi · ${label} · İncele`}
                style={{
                  left: `${100 * (mark.x + .5) / region.width}%`,
                  top: `${100 * (mark.y + .5) / region.height}%`,
                }}
                onClick={() => onReadMark(mark)}>
                <PawPrint size={14} />
                <span className="map-mark-info">{label}</span>
              </button>
            )
          })}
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
      data-south={playerPos.y >= region.height - 4}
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
        <div className="region-arrival pointer-events-none absolute inset-x-0 top-[16%] z-[96] flex justify-center">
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
