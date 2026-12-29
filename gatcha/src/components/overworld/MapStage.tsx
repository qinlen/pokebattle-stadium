import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { soundEngine } from '../../utils/soundEngine'
import { prefersReducedMotion, watchReducedMotion } from '../../utils/accessibility'
import { isConstrainedDevice } from '../../utils/vfxQuality'
import { PartnerIcon } from './PartnerSite'
import type { PartnerMission } from '../../data/partnerRoutes'
import type { localClues } from '../../data/fieldStories'
import type { FieldLoot } from '../../data/fieldLoot'
import { fishingSpotFor, type BackPortal, type BerryBush, type FishingSpot } from '../../data/fieldExtras'
import { ItemIcon } from '../ItemIcon'
import { HeartPulse, ShoppingBag, PawPrint, Search } from 'lucide-react'
import { MapGate } from './MapGate'
import { PokemonInstance } from '../../types/battle'
import { MapNpc, MapTileType, WorldRegion } from '../../types/rpg'
import { tileCode, WORLD_REGIONS } from '../../data/worldMaps'
import { FIELD_NOTES } from '../../data/fieldNotes'
import { ambientSpeciesFor } from '../../data/encounters'
import { PokemonSprite } from '../PokemonSprite'
import { Companion, gaitOf } from './Companion'
import { MapAmbience } from './MapAmbience'
import { prepareLightning } from '../vfx/lightning'
import type { EncounterPeriod, MapTint } from '../../utils/dayNight'
import type { TrailRoute } from '../../utils/trail'
import { stepAllowed, MARK_STEP_PERCENT, markClosing, markRemainingMs, MARK_LABEL, type WorldMark } from '../../utils/worldMarks'
import { MapLighting } from './MapLighting'
import { TileGround } from './TileGround'
import { cottageAt, dockAt, gateAt, gateLight } from './fieldScenery'
import { useI18n } from '../../i18n'
import { MapWater, warmLandscape } from './MapWater'
import { MapPier } from './MapPier'
import {
  GrassField,
  Lodge,
  Sanctuary,
  Scenery,
  TerrainProps,
  TrainerHero,
  TrainerNpc,
} from './MapSprites'
import { GridPoint } from './pathfinding'
import type { FacingDir, MapStride } from './useOverworldMovement'

const findSprites: Record<string, number> = {
  oran: 0, sitrus: 1, lum: 2, ember: 3, astral: 4, golden: 5,
  potion: 6, superPotion: 7, hyperPotion: 8, revive: 9, gold: 10, skillShard: 11,
  evoCrystal: 12, greatball: 13, ultraball: 14, masterball: 15,
}

interface MapStageProps {
  covered: boolean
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

const Landscape = React.memo(({ region, unlocked, motion, entrance }: { region: WorldRegion; unlocked: boolean; motion: React.RefObject<MapStride>; entrance?: MapTileType }) => {
  const prop = (x: number, y: number, size: number, art: React.ReactNode, className = '', badge?: React.ReactNode, hit?: string) => (
    <div
      data-hit-point={hit}
      className={`map-prop ${className}`}
      style={{ zIndex: (hit ? 30 : 29) + Math.ceil(y - 1) * 2, left: `${100 * (x - size / 2) / region.width}%`, top: `${100 * (y - size) / region.height}%`, width: `${100 * size / region.width}%` }}
    >
      {art}
      {badge && <span className="map-badge">{badge}</span>}
    </div>
  )

  return (
    <div className="pointer-events-none absolute inset-0 select-none" data-biome={region.id}>
      <MapWater region={region} motion={motion} />
      <TileGround region={region} />
      {region.tiles.map((row, y) => row.map((tile, x) => {
        const hash = hashTile(x, y, region.order)
        let detail: React.ReactNode
        if (tile === 'heal' || tile === 'shop') {
          const shop = tile === 'shop'
          const cottage = cottageAt(region, x, y, shop)
          detail = prop(cottage.x, cottage.y, cottage.size, <Lodge house={cottage} />, (shop ? 'map-shop' : 'map-heal') + (entrance === tile ? ' approaching' : ''),
            shop ? <ShoppingBag /> : <HeartPulse />, `${x},${y}`)
        } else if (tile === 'stairs') {
          detail = <span className="trail-stairs" style={{ left: `${100 * x / region.width}%`, top: `${100 * y / region.height}%` }} />
        } else if (tile === 'portal' && motion !== inactive) {
          const gate = gateAt(region, x, y)
          detail = prop(x + .5 + gate.offset, y + .99, gate.size, <MapGate region={region} open={unlocked} />,
            unlocked ? 'map-gate open' : 'map-gate', !unlocked && <i className="gate-seal" />, `${x},${y}`)
        } else if (tile === 'shrine') {
          detail = prop(x + .5, y + .95, 1.44, <Sanctuary order={region.order} shrine />, 'map-shrine', <ItemIcon item="evoCrystal" />, `${x},${y}`)
        } else if (tile === 'crystal') {
          const dropX = x + (hash % 2 ? .25 : .75) + (hash % 9 - 4) * .021
          const dropY = y + .41 + (hash % 23) * .019
          const size = .4 + (hash % 15) * .021
          detail = (
            <>
              {prop(dropX, dropY, size, <Scenery sprite={14} />, `map-crystals ore-${hash % 3}`)}
              <span className="map-glint ore animate-twinkle" style={{
                left: `${100 * (dropX - size * .1) / region.width}%`,
                top: `${100 * (dropY - size * .6) / region.height}%`,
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
  `clamp(min(0px, 100${unit} - 100%${unit === 'cqw' ? ' - var(--tile) * .95' : ''}), 50${unit} - ${((pos + 0.5) / count) * 100}%, 0px)`

const camera = (region: WorldRegion, { x, y }: GridPoint) =>
  `translate3d(${follow(x, region.width, 'cqw')}, ${follow(y, region.height, 'cqh')}, 0)`

function cameraPx(region: WorldRegion, { x, y }: GridPoint, vw: number, vh: number) {
  if (vw <= 0 || vh <= 0) return camera(region, { x, y })
  const tile = Math.max(vw / 12, vh / 9, 58)
  const mapW = tile * region.width
  const mapH = tile * region.height
  const minX = Math.min(0, vw - mapW - tile * .95)
  const tx = Math.max(minX, Math.min(0, vw * .5 - ((x + .5) / region.width) * mapW))
  const minY = Math.min(0, vh - mapH)
  const ty = Math.max(minY, Math.min(0, vh * .5 - ((y + .5) / region.height) * mapH))
  return `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`
}

const inactive: React.RefObject<MapStride> = { current: null }

function useVisibleTiles(region: WorldRegion, playerPos: GridPoint, overview: boolean) {
  // Görüş en fazla 12 × 9 karo. Dört karoluk adımlarla geniş tampon tutarak yürürken DOM churn'ü azalt.
  const cameraX = Math.max(6, Math.min(region.width - 5, 4 * Math.round((playerPos.x + .5) / 4)))
  const cameraY = Math.max(4.5, Math.min(region.height - 4.5, 4 * Math.round((playerPos.y + .5) / 4)))
  return useMemo(() => (p: GridPoint) => overview ||
    (Math.abs(p.x - cameraX) < 11.35 && p.y > cameraY - 8.25 && p.y < cameraY + 10.5),
  [cameraX, cameraY, overview])
}

function footY(region: WorldRegion, { x, y }: GridPoint) {
  const tx = Math.round(x), ty = Math.round(y)
  const tile = region.tiles[ty]?.[tx]
  const offset = tile === 'portal' || tile === 'shrine' ? .23 : 0
  return y - .18 + offset * Math.max(0, 1 - 2 * Math.hypot(x - tx, y - ty))
}

const translate = (x: number, y: number) => `translate3d(${x * 100}%, ${y * 100}%, 0)`

function centerWave(wave: HTMLElement, target: HTMLElement) {
  const rect = target.getBoundingClientRect()
  const viewport = wave.parentElement!.getBoundingClientRect()
  wave.style.left = rect.left + rect.width * .5 - viewport.left + 'px'
  wave.style.top = rect.top + rect.height * .48 - viewport.top + 'px'
}

export const MapStage: React.FC<MapStageProps> = React.memo(({
  covered,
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
  const { t, lang } = useI18n()
  const gather = lang === 'en' ? 'Harvest' : 'Topla'
  const collect = lang === 'en' ? 'Collect' : 'Al'
  const stageRef = useRef<HTMLDivElement>(null)
  const viewportSize = useRef({ w: 0, h: 0 })
  const waveRef = useRef<HTMLSpanElement>(null)
  const waveAnimation = useRef<Animation | null>(null)
  const heroRef = useRef<HTMLDivElement>(null)
  const partnerRef = useRef<HTMLDivElement>(null)
  const trailCursor = useRef(-.85)
  const footCycle = useRef({ at: 0, phase: 0, id: 0 })
  const [reduced, setReduced] = useState(() => prefersReducedMotion())
  useEffect(() => watchReducedMotion(setReduced), [])
  const printsRef = useRef<HTMLDivElement>(null)
  const tracks = useRef<(GridPoint & { at: number })[]>([])
  const [hoverTile, setHoverTile] = useState<GridPoint | null>(null)
  const [regionBanner, setRegionBanner] = useState<string | null>(null)
  const [regionFlash, setRegionFlash] = useState(false)
  const [debugGrid, setDebugGrid] = useState(false)
  const visible = useVisibleTiles(region, playerPos, overview)

  const prevPosRef = useRef<GridPoint>(playerPos)
  const bannerRegion = useRef(region.id)
  const gatePos = useMemo(() => {
    const y = region.tiles.findIndex(row => row.includes('portal'))
    if (y >= 0) return { x: region.tiles[y].indexOf('portal'), y }
  }, [region])
  const nearGate = (point?: GridPoint) => !!point && Math.hypot(point.x - playerPos.x, point.y - playerPos.y) < 9
  const [firstVisit, setFirstVisit] = useState(region.order === 1)
  const [prepared, setPrepared] = useState<{ target: WorldRegion; phase: number }>()
  const firstGate = region.order === 1 && gate.unlocked && firstVisit
  const approaching = gate.unlocked && (firstGate || nearGate(gatePos)) ? WORLD_REGIONS[region.order]
    : nearGate(backPortal) ? WORLD_REGIONS[region.order - 2] : undefined
  const destination = approaching?.order === region.order + 1 ? gatePos : backPortal
  const phase = prepared && prepared.target === approaching ? prepared.phase : 0
  // Masaüstünde zemin önbelleği yeterli. Dokunmatik ve düşük çekirdekli cihazlarda dekoru da hazırla.
  const stageArrival = !overview && (firstGate || phase > 0 ||
    (!!destination && Math.hypot(destination.x - playerPos.x, destination.y - playerPos.y) <= Math.SQRT2 && isConstrainedDevice()))
  const buffer = phase && !overview ? approaching : undefined
  const pier = buffer && fishingSpotFor(buffer.id)
  const spawnVisible = useVisibleTiles(buffer ?? region, (buffer ?? region).spawn, false)
  useEffect(() => {
    if (!approaching) {
      setPrepared(undefined)
      return
    }
    if (approaching.biomeWeather === 'rain' && !prefersReducedMotion()) prepareLightning()
    let frame = 0
    const stop = warmLandscape(approaching, () => {
      if (!stageArrival) return
      const prepare = (phase: number) => {
        React.startTransition(() => setPrepared({ target: approaching, phase }))
        if (phase < 3) frame = requestAnimationFrame(() => prepare(phase + 1))
      }
      frame = requestAnimationFrame(() => prepare(1))
    })
    return () => { stop(); cancelAnimationFrame(frame) }
  }, [approaching, stageArrival])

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

  const nightActive = (tint?.nightAmount ?? 0) > 0

  useEffect(() => {
    const win = stageRef.current?.parentElement
    if (!win) return
    const syncSize = () => {
      viewportSize.current.w = win.clientWidth
      viewportSize.current.h = win.clientHeight
      stride.current.draw?.()
    }
    syncSize()
    const ro = new ResizeObserver(syncSize)
    ro.observe(win)
    return () => ro.disconnect()
  }, [region.id, stride])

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

  useLayoutEffect(() => {
    prevPosRef.current = playerPos
  }, [playerPos])

  // Varış ışığı yeni haritadaki oyuncunun ayaklarından açılır.
  useEffect(() => {
    if (bannerRegion.current === region.id) return
    bannerRegion.current = region.id
    setFirstVisit(false)
    const wave = waveRef.current, hero = heroRef.current
    let placement: ResizeObserver | undefined
    if (wave && hero && waveAnimation.current?.playState === 'running') {
      placement = new ResizeObserver(() => {
        placement?.disconnect()
        centerWave(wave, hero)
      })
      placement.observe(hero)
    }
    setRegionFlash(!prefersReducedMotion())
    setRegionBanner(region.name)
    const flashTimer = window.setTimeout(() => setRegionFlash(false), 680)
    const bannerTimer = window.setTimeout(() => setRegionBanner(null), 1600)
    return () => {
      placement?.disconnect()
      window.clearTimeout(flashTimer)
      window.clearTimeout(bannerTimer)
    }
  }, [region.id, region.name])


  // Encounter tiles for ambient decorative wild Pokémon
  const encounterTiles = useMemo<GridPoint[]>(() => {
    const list: GridPoint[] = []
    const dock = dockAt(region)
    const npcKeys = new Set(region.npcs.map((n) => `${n.x},${n.y}`))
    region.tiles.forEach((row, y) => {
      row.forEach((tile, x) => {
        if (
          (tile === 'grass' || tile === 'crystal' || (tile === 'water' && region.id === 'azure-coast')) &&
          !npcKeys.has(`${x},${y}`) && !(dock && dock.x + dock.side === x && dock.y === y)
        ) {
          list.push({ x, y })
        }
      })
    })
    return list
  }, [region])

  const [ambientActors, setAmbientActors] = useState<AmbientActor[]>([])
  const ambientSpecies = useMemo(() => ambientSpeciesFor(region, period), [region, period])
  const offscreenObserverRef = useRef<{ observer: IntersectionObserver; seen: WeakSet<Element> } | null>(null)

  useEffect(() => {
    const stage = stageRef.current
    if (!stage?.parentElement) return
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) entry.target.toggleAttribute('data-offscreen', !entry.isIntersecting)
    }, { root: stage.parentElement, rootMargin: '48px' })
    offscreenObserverRef.current = { observer, seen: new WeakSet() }
    return () => {
      observer.disconnect()
      offscreenObserverRef.current = null
    }
  }, [region])

  useEffect(() => {
    const stage = stageRef.current
    const tracker = offscreenObserverRef.current
    if (!stage?.parentElement || !tracker) return
    stage
      .querySelectorAll('.terrain-props > div, .map-blades, .lodge-flue, .map-shrine, .map-creature:not(.partner), .resident, .map-glint, .field-fishing, .field-berry, .field-loot, .night-sparks i')
      .forEach(node => {
        if (!tracker.seen.has(node)) {
          tracker.seen.add(node)
          tracker.observer.observe(node)
        }
      })
  }, [region, visible, nightActive, ambientActors.length])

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
      if (code === 'h' || code === 'm' || hit.dataset.mapNpc || hit.matches('.map-gate,.map-shrine') || target.closest('.map-badge')) {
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
    if (hoverBerry) return `${hoverBerry.name} · ${gather}`
    if (hoverLoot) return `${hoverLoot.label} · ${collect}`
    if (hoverNpc) return `${hoverNpc.name} · ${hoverNpc.title}`
    if (hoverTileType === 'heal') return 'Kamp Şifası'
    if (hoverTileType === 'shop') return 'PokéMart Mağazası'
    if (hoverTileType === 'shrine') return 'Nadir sunak · Çağrı yap'
    if (hoverTileType === 'portal') {
      return gate.goal
    }
    return null
  }, [gate.goal, gather, collect, hoverBack, hoverBerry, hoverFish, hoverLoot, hoverNpc, hoverTile, hoverTileType, note, hoverIce])

  const playerTile = region.tiles[playerPos.y]?.[playerPos.x]
  const entrance = playerTile === 'heal' || playerTile === 'shop' ? playerTile : undefined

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

  const isRunningRef = useRef(isRunning)
  isRunningRef.current = isRunning

  // The companion traces the same bends, falling back at speed and catching up on stops.
  useLayoutEffect(() => {
    const stage = stageRef.current!
    const hero = heroRef.current!
    const courier = hero.querySelector<HTMLElement>('.courier')
    const figure = hero.querySelector<HTMLElement>('.map-figure')!
    const partner = partnerRef.current
    const partnerPose = partner?.querySelector<HTMLElement>('.partner-pose') ?? null
    const motion = stride.current
    const dock = dockAt(region)
    const warp = stage.querySelector<HTMLElement>('.map-gate')
    const offset = gatePos ? gateAt(region, gatePos.x, gatePos.y).offset : 0
    const back = stage.querySelector<HTMLElement>('.field-back-portal')
    if (reduced) {
      waveAnimation.current?.cancel()
      if (waveRef.current) waveRef.current.style.display = ''
    }
    const energize = (el: HTMLElement | null, point: GridPoint | undefined, actor: GridPoint) => {
      if (!el || !point) return 0
      const distance = Math.hypot(point.x - actor.x, point.y - actor.y)
      const near = distance < 1.68
      if (el.hasAttribute('data-near') !== near) el.toggleAttribute('data-near', near)
      if (!near || reduced || !motion.moving || (el === warp && !gate.unlocked)) {
        if (el.style.getPropertyValue('--pull')) el.style.removeProperty('--pull')
        return 0
      }
      const power = Math.min(1, Math.max(0, (1.08 - distance) / .6))
      // Dalga dünya katmanının dışında kalır ve bölge değişirken de ilerler.
      const wave = waveRef.current
      if (Math.max(Math.abs(point.x - actor.x), Math.abs(point.y - actor.y)) < .66 &&
          wave && waveAnimation.current?.playState !== 'running' &&
          distance < Math.hypot(point.x - previous.x, point.y - previous.y)) {
        wave.style.display = 'block'
        centerWave(wave, el)
        wave.style.color = el === warp ? gateLight[region.order - 1] : '#4bfcd1'
        const anim = wave.animate([
          { transform: 'scale(.08,.65)', opacity: 0 },
          { transform: 'scale(.31,.91)', opacity: .88, offset: .19 },
          { transform: 'scale(1,.64)', opacity: .46, offset: .55 },
          { transform: 'scale(1.63,.39)', opacity: 0 },
        ], { duration: 540, easing: 'ease-out' })
        anim.onfinish = () => { wave.style.display = '' }
        anim.oncancel = () => { wave.style.display = '' }
        waveAnimation.current = anim
      }
      const value = power.toFixed(2)
      if (el.style.getPropertyValue('--pull') !== value) el.style.setProperty('--pull', value)
      return power
    }
    const gait = leadMon && gaitOf(leadMon)
    let settling = 0
    let last = performance.now()
    let previous = motion.position
    let lastFrame = -1
    let lastHeroZ = ''
    let lastHeroPull = ''
    let lastLean = ''
    let lastPartnerZ = ''
    let lastFace = ''
    let lastHop = ''
    let lastBank = ''
    let lastDrift = ''
    const draw = () => {
      const { position, travelled } = motion
      const { x, y } = position
      const runningNow = isRunningRef.current
      const entry = energize(warp, gatePos, position)
      const pull = Math.max(entry, energize(back, backPortal, position))
      const pullVal = pull ? pull.toFixed(2) : ''
      if (pullVal !== lastHeroPull) {
        lastHeroPull = pullVal
        if (pullVal) {
          figure.style.transform = `scale(${(1 - pull * .36).toFixed(3)})`
          figure.style.opacity = String((1 - pull * .74).toFixed(3))
        } else {
          figure.style.transform = ''
          figure.style.opacity = ''
        }
      }
      hero.style.transform = translate(x + offset * entry, footY(region, position))
      const heroZ = String(31 + Math.floor(y + .5) * 2)
      if (heroZ !== lastHeroZ) {
        lastHeroZ = heroZ
        hero.style.zIndex = heroZ
      }
      if (motion.pin) motion.pin.style.transform = translate(x, y)
      if (!overview) {
        const { w: vw, h: vh } = viewportSize.current
        stage.style.transform = cameraPx(region, position, vw, vh)
        if (motion.moving) motion.updateAtmosphere?.()
      }
      const now = performance.now()
      const dt = Math.min(.06, (now - last) / 1000)
      last = now
      const active = motion.moving && !reduced
      const cycle = footCycle.current
      const onDock = dock && Math.abs(y - dock.y) < .28 && (x - dock.x) * dock.side >= -.05 && (x - dock.x) * dock.side <= dock.reach + .01
      const terrain = onDock ? 'bridge' : region.tiles[Math.round(y)]?.[Math.round(x)]
      const strideLength = runningNow ? 2.35 : terrain === 'grass' ? 1.55 : terrain === 'stairs' ? 1.4 : terrain === 'bridge' ? 1.7 : 1.9
      const lateral = x - previous.x
      const vertical = y - previous.y
      const distance = Math.hypot(lateral, vertical)
      previous = position
      const next = travelled < cycle.at ? 0 : cycle.phase + (travelled - cycle.at) / strideLength
      // Foot plants in the 24-frame atlas occur just after full extension, half a cycle apart.
      const contact = motion.moving && Math.floor(next * 2 + .25) > Math.floor(cycle.phase * 2 + .25)
      cycle.at = travelled
      cycle.phase = next % 1
      const frame = active ? 1 + Math.floor(cycle.phase * 24) : 0
      if (frame !== lastFrame) {
        figure.style.backgroundPositionX = `${frame * 100 / 24}%`
        lastFrame = frame
      }
      if (!active || distance) {
        const dx = distance ? lateral / distance : 0
        const dy = distance ? vertical / distance : 0
        const lean = active ? (dx * (runningNow ? 5 : 2)).toFixed(2) + 'deg' : '0deg'
        if (lean !== lastLean) {
          lastLean = lean
          if (courier) courier.style.rotate = lean
        }
        if (contact && terrain) {
          soundEngine.playFootstep(terrain)
          if (!reduced && printsRef.current) {
            const side = cycle.phase < .5 ? 1 : -1
            const step = { x: x + .5 + dy * side * .062, y: y + .63 - dx * side * .062, dx, dy, running: runningNow }
            motion.footfall = step
            const print = terrain === 'path' || (region.id === 'azure-coast' && terrain === 'ground')
            const dust = runningNow && (terrain === 'path' || terrain === 'ground')
            if (print || dust) {
              const slot = printsRef.current.children[cycle.id++ % 8] as HTMLElement
              const angle = Math.atan2(dx, -dy)
              // left/top yerine composited transform kullanarak her adımda Layout/UpdateLayoutTree tetiklenmesini önle.
              slot.style.transform = `translate3d(${(step.x * 100).toFixed(2)}%, ${(step.y * 100).toFixed(2)}%, 0) rotate(${angle.toFixed(3)}rad)`
              const mark = slot.firstElementChild!
              if (print) mark.animate([{ opacity: .48 }, { opacity: 0 }], { duration: 1450, easing: 'ease-out' })
              if (dust) slot.lastElementChild!.animate([
                { opacity: .65, transform: 'scale(.45)' },
                { opacity: 0, transform: 'translateY(118%) scale(1.8)' },
              ], { duration: 315, easing: 'ease-out' })
            }
          }
        }
      }
      const history = tracks.current
      if (!motion.partner || !history.length) {
        history.length = 0
        trailCursor.current = travelled - .85
        history.push({ x: startRef.current.x, y: startRef.current.y, at: trailCursor.current })
      }
      if (travelled > history[history.length - 1].at) history.push({ x, y, at: travelled })
      const gap = reduced || !travelled ? .85 : motion.moving ? runningNow ? 1.06 : .82 : .61
      const target = travelled - gap
      const behind = Math.max(trailCursor.current, reduced ? target : Math.min(target, trailCursor.current + dt * (runningNow ? 11 : 7)))
      trailCursor.current = behind
      while (history.length > 2 && history[1].at <= behind) history.shift()
      const [a, b] = history
      const t = Math.max(0, Math.min(1, (behind - a.at) / (b.at - a.at)))
      const followPoint = { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) }
      motion.partner = followPoint
      motion.updateCanopy?.()
      if (partner) {
        partner.style.transform = translate(followPoint.x, footY(region, followPoint))
        const partnerZ = String(30 + Math.round(followPoint.y) * 2)
        if (partnerZ !== lastPartnerZ) {
          lastPartnerZ = partnerZ
          partner.style.zIndex = partnerZ
        }
        const walking = motion.moving || target - behind > .01
        const dx = walking ? b.x - a.x : x - followPoint.x
        const dy = walking ? b.y - a.y : y - followPoint.y
        const back = dy < -Math.abs(dx) * .85
        const view = back ? 'back' : 'front'
        if (partner.dataset.view !== view) partner.dataset.view = view
        if (partnerPose) {
          if (Math.abs(dx) > .001) {
            const face = (dx > 0) !== back ? '-1' : '1'
            if (face !== lastFace) {
              lastFace = face
              partnerPose.style.scale = `${face} 1`
            }
          }
          const phase = behind * Math.PI * (gait === 'bound' ? 1.6 : 2.3)
          const beat = walking && !reduced ? Math.sin(phase) : 0
          const jump = gait === 'bound' ? Math.max(0, beat) * (runningNow ? 25 : 17)
            : gait === 'trot' ? Math.abs(beat) * (runningNow ? 9 : 5) : 0
          const hopVal = (-jump).toFixed(1) + '%'
          const driftVal = (gait === 'glide' ? beat * 8 : 0).toFixed(1) + '%'
          if (hopVal !== lastHop || driftVal !== lastDrift) {
            lastHop = hopVal
            lastDrift = driftVal
            partnerPose.style.translate = `${driftVal} ${hopVal}`
          }
          const bank = gait === 'fly' ? Math.max(-8, Math.min(8, -dx * 45)) : beat * (gait === 'glide' ? 7 : 3)
          const bankVal = (walking ? bank : 0).toFixed(1) + 'deg'
          if (bankVal !== lastBank) {
            lastBank = bankVal
            partnerPose.style.rotate = bankVal
          }
        }
        if (!motion.moving && target - behind > .001 && !settling) {
          settling = requestAnimationFrame(() => { settling = 0; draw() })
        }
      }
    }
    motion.draw = draw
    draw()
    return () => {
      motion.draw = undefined
      cancelAnimationFrame(settling)
      if (courier) courier.style.rotate = ''
      figure.style.transform = ''
      figure.style.opacity = ''
    }
  }, [stride, region, overview, leadMon, reduced, gatePos, gate.unlocked, backPortal])

  const stageStyle = useMemo(
    () =>
      ({
        ...(overview ? { transform: 'translate(-50%, -50%)' } : {}),
        '--step-ms': `${stepMs}ms`,
        '--cols': region.width,
        '--rows': region.height,
      }) as React.CSSProperties,
    [overview, stepMs, region.width, region.height],
  )

  const world = (
    <div
      key={region.id}
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setHoverTile(null)}
      onClick={handleStageClick}
      style={stageStyle}
      className="map-field map-world"
    >
      <Landscape key="ground" entrance={entrance} motion={stride} region={region} unlocked={gate.unlocked} />
      <div ref={printsRef} className="footprints" aria-hidden="true">
        {Array.from({ length: 8 }, (_, i) => <span key={i}><i className="field-print" /><i className="map-dust" /></span>)}
      </div>
      <TerrainProps key="canopy" region={region} motion={stride} follower={!!leadMon} visible={visible} />
      <GrassField
        key="grass"
        region={region}
        visible={visible}
        follower={!!leadMon}
        moving={isMoving}
        motion={stride}
        reduced={reduced}
        running={isRunning}
      />

      <MapLighting key="light" region={region} tint={tint} unlocked={gate.unlocked} />
      {waypoint && <span className="quest-waypoint" aria-hidden="true" style={{
        left: (waypoint.x + .5) * 100 / region.width + '%',
        top: (waypoint.y + .65) * 100 / region.height + '%',
      }} />}
      {note && <button type="button" className="field-sign" title={t('map.sign')} aria-label={t('map.readSign')}
        onClick={() => onWalkTo(note.x, note.y)}
        style={{ left: `${100 * note.x / region.width}%`, top: `${100 * note.y / region.height}%` }}>
        <span aria-hidden="true" />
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
        {regionFlash && <span className="warp-arrival" aria-hidden="true" />}
        <TrainerHero facing={facing} walking={isMoving} running={isRunning} />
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
            zIndex: 30 + backPortal.y * 2,
          }}
          onClick={() => onWalkTo(backPortal.x, backPortal.y)}
        >
          <MapGate region={region} open returning />
        </button>
      )}
      {fishingSpot && <MapPier key="pier" region={region} spot={fishingSpot} walk={onWalkTo} />}
      {[...berryBushes, ...lootItems].map(drop => {
        const berry = 'berryId' in drop
        const item = berry ? drop.berryId : drop.item
        const label = berry ? drop.name + ' · ' + gather : drop.label + ' · ' + collect
        const cell = findSprites[item]
        return <button key={drop.id} type="button" className={berry ? 'field-berry' : 'field-loot'}
          data-offscreen={visible(drop) ? undefined : true}
          data-berry={berry ? drop.id : undefined} data-loot={berry ? undefined : drop.id} data-find={item}
          title={label} aria-label={label}
          style={{
            left: `${100 * (drop.x + .5) / region.width}%`, top: `${100 * (drop.y + .71) / region.height}%`,
            zIndex: 29 + drop.y * 2,
          }}
          onClick={event => { event.stopPropagation(); onWalkTo(drop.x, drop.y) }}>
          {berry && <span className="map-scenery map-plant" aria-hidden="true"
            style={{ backgroundPosition: `${[50, 0, 25, 75, 100, 50][cell]}% 66.6667%` }} />}
          <span aria-hidden="true" className="field-find" style={{
            backgroundPosition: `${cell % 4 * 100 / 3}% ${Math.floor(cell / 4) * 100 / 3}%`,
            animationDelay: `${-.23 * (drop.x + drop.y)}s`,
          }} />
        </button>
      })}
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
    >
      {world}
      {/* Geçidin varış katmanlarını ayrı karelerde hazırla. */}
      {buffer && (
        <div key={buffer.id} className="map-field map-buffer" aria-hidden="true" style={{
          '--cols': buffer.width, '--rows': buffer.height, '--step-ms': `${stepMs}ms`, transform: camera(buffer, buffer.spawn),
        } as React.CSSProperties}>
          <Landscape key="ground" region={buffer} motion={inactive} unlocked={false} />
          {phase >= 2 && <TerrainProps key="canopy" region={buffer} motion={inactive} follower={false} visible={spawnVisible} />}
          {phase >= 3 && <GrassField key="grass" region={buffer} motion={inactive} follower={false}
            moving={false} running={false} reduced={reduced} visible={spawnVisible} />}
          {phase >= 2 && <MapLighting key="light" region={buffer} tint={tint} unlocked={buffer.order < region.order} />}
          {pier && <MapPier key="pier" region={buffer} spot={pier} />}
        </div>
      )}
      <MapAmbience covered={covered} stride={stride} overview={overview} region={region} night={tint?.nightAmount ?? 0} />
      <span ref={waveRef} aria-hidden="true" className="warp-wave" />
      <span
        className="map-tint-layer"
        aria-hidden="true"
        data-map-tint={tint?.color ?? '#ffffff'}
        data-map-tint-opacity={tint?.opacity ?? 0}
        data-tint-idle={((tint?.opacity ?? 0) * (tint?.twilight ?? 0)) <= 0 ? 'true' : undefined}
        style={{ backgroundColor: tint?.color, opacity: (tint?.opacity ?? 0) * (tint?.twilight ?? 0) }}
      />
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
})
