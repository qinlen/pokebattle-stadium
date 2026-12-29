import { startTransition, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { marginApproach, movementCell, slide, steeringPath } from './fieldMotion'
import { dockAt } from './fieldScenery'
import type { WorldRegion } from '../../types/rpg'
import { explorationPercent, explorationProgress, tileKey, walkableTileKeys, type ExplorationMap } from '../../utils/exploration'
import type { GridPoint } from './pathfinding'
import { DELTA, direction, distance, nearbyTarget, routeTo, withinReach, type FacingDir, type Interaction } from './interactions'
export type { FacingDir } from './interactions'

const WALK_STEP_MS = 200
const RUN_STEP_MS = 120

export interface MapStride {
  position: GridPoint
  partner?: GridPoint
  travelled: number
  moving: boolean
  footfall?: GridPoint & { dx: number; dy: number; running: boolean }
  updateCanopy?: () => void
  updateAtmosphere?: () => void
  pin?: HTMLElement | null
  draw?: () => void
}

interface UseOverworldMovementOptions {
  playerPos: GridPoint
  region: WorldRegion
  iceTiles?: Set<string>
  targets: Interaction[]
  locked: boolean
  onMoveStep: (dx: number, dy: number) => void
  onInteract: (target: Interaction) => void
  onRegionExplored?: (regionId: string) => void
  readExploration: () => ExplorationMap | null
  onSaveExploration: (map: ExplorationMap) => boolean
}

export function useOverworldMovement({
  playerPos,
  region,
  iceTiles,
  targets,
  locked,
  onMoveStep,
  onInteract,
  onRegionExplored,
  readExploration,
  onSaveExploration,
}: UseOverworldMovementOptions) {
  const [facing, setFacing] = useState<FacingDir>('down')
  const [contact, setContact] = useState<GridPoint | null>(null)
  const [shiftHeld, setShiftHeld] = useState(false)
  const [runToggle, setRunToggle] = useState(false)
  const [isMoving, setIsMoving] = useState(false)
  const [pathPreview, setPathPreview] = useState<GridPoint[]>([])
  const visitedRef = useRef<Set<string>>(
    new Set(readExploration()?.[region.id]?.tiles ?? []),
  )
  const visitedRegionRef = useRef(region.id)
  const [exploredPercent, setExploredPercent] = useState(() =>
    explorationPercent(region, visitedRef.current),
  )
  const [visitedCount, setVisitedCount] = useState(() => visitedRef.current.size)

  const stepMs = shiftHeld || runToggle ? RUN_STEP_MS : WALK_STEP_MS

  const playerPosRef = useRef(playerPos)
  playerPosRef.current = playerPos
  const regionRef = useRef(region)
  regionRef.current = region
  const targetsRef = useRef(targets)
  targetsRef.current = targets
  const [nearby, setNearby] = useState<Interaction>()
  const nearbyRef = useRef<Interaction | undefined>(undefined)
  const updateNearby = useCallback((next: Interaction | undefined) => {
    if (nearbyRef.current === next) return
    nearbyRef.current = next
    setNearby(next)
  }, [])
  const iceRef = useRef(iceTiles)
  iceRef.current = iceTiles
  const lockedRef = useRef(locked)
  lockedRef.current = locked
  const stepMsRef = useRef(stepMs)
  stepMsRef.current = stepMs
  const onMoveStepRef = useRef(onMoveStep)
  onMoveStepRef.current = onMoveStep
  const onInteractRef = useRef(onInteract)
  onInteractRef.current = onInteract
  const [routeName, setRouteName] = useState('')
  const [notice, setNotice] = useState('')
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 1800)
    return () => window.clearTimeout(timer)
  }, [notice])
  const onRegionExploredRef = useRef(onRegionExplored)
  onRegionExploredRef.current = onRegionExplored

  const keys = useRef(new Map<string, FacingDir>())
  const input = useRef<GridPoint | null>(null)
  const pathQueueRef = useRef<GridPoint[]>([])
  const routeDots = useRef<(GridPoint & { at: number })[]>([])
  const pendingRef = useRef<Interaction | null>(null)
  const frameRef = useRef<number | null>(null)
  const stride = useRef<MapStride>({ position: playerPos, travelled: 0, moving: false })
  const activeRegion = useRef(region.id)

  const clearRoute = useCallback(() => {
    pathQueueRef.current = []
    routeDots.current = []
    pendingRef.current = null
    setPathPreview([])
  }, [])

  const stop = useCallback(() => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
    frameRef.current = null
    keys.current.clear()
    input.current = null
    stride.current.moving = false
    stride.current.draw?.()
    setIsMoving(false)
    clearRoute()
    setNotice('')
  }, [clearRoute])

  const clearAllInput = useCallback(() => {
    stop()
    setShiftHeld(false)
  }, [stop])

  useLayoutEffect(() => {
    if (locked) clearAllInput()
  }, [locked, clearAllInput])

  // Menus keep the exact position. Only a teleport, a region change or an ice rescue resets it.
  useLayoutEffect(() => {
    const body = stride.current
    if (activeRegion.current === region.id && !distance(movementCell(region, body.position, playerPos), playerPos)) return
    clearAllInput()
    activeRegion.current = region.id
    body.position = playerPos
    body.partner = undefined
    body.travelled = 0
    body.footfall = undefined
    body.draw?.()
  }, [playerPos, region, clearAllInput])

  useLayoutEffect(() => {
    updateNearby(nearbyTarget(targets, playerPos, facing, stride.current.position))
  }, [targets, playerPos, facing, updateNearby])

  useEffect(() => () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
  }, [])

  const explorationDirtyRef = useRef(false)
  const explorationTimerRef = useRef<number | null>(null)
  const readExplorationRef = useRef(readExploration)
  readExplorationRef.current = readExploration
  const onSaveExplorationRef = useRef(onSaveExploration)
  onSaveExplorationRef.current = onSaveExploration

  const flushExploration = useCallback((targetRegion?: WorldRegion) => {
    if (explorationTimerRef.current !== null) {
      window.clearTimeout(explorationTimerRef.current)
      explorationTimerRef.current = null
    }
    const reg = targetRegion ?? regionRef.current
    if (visitedRegionRef.current !== reg.id) return
    if (!explorationDirtyRef.current) return
    const map = readExplorationRef.current()
    if (!map) return
    const set = visitedRef.current
    const entry = map[reg.id] ?? { tiles: [], rewarded: false }
    const tiles = [...set]
    const { complete } = explorationProgress(reg, set)
    const completed = complete && !entry.rewarded
    if (entry.tiles.length !== tiles.length || completed) {
      const next = { ...map, [reg.id]: { tiles, rewarded: entry.rewarded || completed } }
      if (onSaveExplorationRef.current(next)) {
        explorationDirtyRef.current = false
        if (completed) onRegionExploredRef.current?.(reg.id)
      }
    } else {
      explorationDirtyRef.current = false
    }
  }, [])

  // Bölge keşfi: ziyaret edilen karolar kalıcı, %100'de tek seferlik kristal ödülü.
  useEffect(() => {
    const stored = readExplorationRef.current()?.[region.id]
    const next = new Set(stored?.tiles ?? [])
    visitedRegionRef.current = region.id
    visitedRef.current = next
    explorationDirtyRef.current = false
    // Portal/bölge girişindeki başlangıç karosunu hemen keşfe ekle ve kaydet.
    const entryKey = tileKey(playerPosRef.current.x, playerPosRef.current.y)
    if (!next.has(entryKey)) {
      next.add(entryKey)
      explorationDirtyRef.current = true
    }
    setVisitedCount(next.size)
    setExploredPercent(explorationPercent(region, next))
    if (explorationDirtyRef.current) flushExploration(region)
    return () => {
      flushExploration(region)
    }
  }, [region, flushExploration])

  // Sayfa gizlenirken, kapanırken veya yenilenirken bekleyen keşif karolarını App.tsx flush'ından ÖNCE yaz (capture: true).
  useEffect(() => {
    const onLeave = () => flushExploration()
    const onVisibility = () => {
      if (document.hidden) flushExploration()
    }
    window.addEventListener('pagehide', onLeave, true)
    window.addEventListener('beforeunload', onLeave, true)
    document.addEventListener('visibilitychange', onVisibility, true)
    return () => {
      window.removeEventListener('pagehide', onLeave, true)
      window.removeEventListener('beforeunload', onLeave, true)
      document.removeEventListener('visibilitychange', onVisibility, true)
      flushExploration()
    }
  }, [flushExploration])

  useEffect(() => {
    // Bölge değişiminde önceki haritanın karelerini yeni kayda yazma.
    if (visitedRegionRef.current !== region.id) return
    const key = tileKey(playerPos.x, playerPos.y)
    const set = visitedRef.current
    if (set.has(key)) return
    set.add(key)
    explorationDirtyRef.current = true
    const { percent } = explorationProgress(region, set)
    startTransition(() => {
      setVisitedCount(set.size)
      setExploredPercent(percent)
    })
    // Yeni karoyu anında exploration.current'a aktar (diske yazımı App.tsx saveScheduler yönetir).
    // Böylece 450 ms içinde export/import veya geri dönüş/reload yapılsa bile karo kaybolmaz.
    flushExploration(region)
  }, [playerPos.x, playerPos.y, region, flushExploration])

  const wake = useCallback(() => {
    if (lockedRef.current || frameRef.current !== null) return
    const body = stride.current
    let last = performance.now()
    let firstInput = input.current
    let velocity = { x: 0, y: 0 }
    let lastFacing: FacingDir | undefined
    const finish = () => {
      frameRef.current = null
      body.moving = false
      body.draw?.()
      setIsMoving(false)
      const target = pendingRef.current
      pendingRef.current = null
      const pos = playerPosRef.current
      if (target && (target.kind === 'sign' || target.kind === 'npc'
        ? withinReach(body.position, target, target.kind)
        : distance(pos, target) <= 1)) {
        const dock = target.kind === 'fishing' && dockAt(regionRef.current)
        const heading = dock ? dock.side === 1 ? 'right' : 'left'
          : distance(pos, target) ? direction(body.position, target) : lastFacing ?? 'down'
        if (dock || distance(pos, target)) setFacing(heading)
        updateNearby(nearbyTarget(targetsRef.current, pos, heading, body.position))
        onInteractRef.current(target)
      } else {
        updateNearby(nearbyTarget(targetsRef.current, pos, lastFacing ?? 'down', body.position))
      }
    }
    const tick = (now: number) => {
      if (lockedRef.current) return clearAllInput()
      const dt = Math.min(40, Math.max(1, now - last))
      last = now
      const reg = regionRef.current
      const pos = body.position
      const cell = playerPosRef.current
      const goal = pathQueueRef.current[0]
      const tap = !goal && !input.current && firstInput
      const control = input.current ?? firstInput
      firstInput = null
      if (!goal && !control) return finish()

      const dx = goal ? goal.x - pos.x : control!.x
      const dy = goal ? goal.y - pos.y : control!.y
      const length = Math.hypot(dx, dy)
      const speed = 1 / stepMsRef.current
      const gain = 1 - Math.exp(-dt / 36)
      const scale = speed / Math.max(1, length)
      if (goal) {
        const cruise = Math.hypot(velocity.x, velocity.y)
        const brake = pathQueueRef.current.length === 1 ? Math.min(1, Math.sqrt(length / .32)) : 1
        const amount = Math.min(length, dt * (cruise + (speed - cruise) * gain), dt * speed * Math.max(.22, brake))
        const ratio = length > 0 ? amount / (dt * length) : 0
        velocity = { x: dx * ratio, y: dy * ratio }
      } else {
        velocity.x += (dx * scale - velocity.x) * gain
        velocity.y += (dy * scale - velocity.y) * gain
      }
      // Even a tap shorter than one display frame is a small nudge, never a whole tile.
      const delta = tap ? { x: dx * scale * 18, y: dy * scale * 18 } : { x: velocity.x * dt, y: velocity.y * dt }
      const { point, hit } = slide(reg, pos, delta, iceRef.current)
      const mx = point.x - pos.x, my = point.y - pos.y
      const travel = Math.hypot(mx, my)
      // Bias a diagonal toward its profile so tiny rounding changes never flip the sprite.
      const hx = travel > .00001 ? mx : dx
      const hy = travel > .00001 ? my : dy
      const heading = Math.abs(hx) >= Math.abs(hy) * .88
        ? hx < 0 ? 'left' : 'right'
        : hy < 0 ? 'up' : 'down'
      if (heading !== lastFacing) {
        lastFacing = heading
        setFacing(heading)
      }
      if (travel < .000001 && hit) {
        setContact(hit)
        if (goal) {
          stop()
          setNotice('Geçiş kapandı')
          return
        }
        return finish()
      }
      if (!body.moving) {
        body.moving = true
        setIsMoving(true)
      }
      body.position = point
      body.travelled += travel
      body.draw?.()
      if (goal) {
        if (Math.hypot(goal.x - point.x, goal.y - point.y) < .00001) pathQueueRef.current.shift()
        const dots = routeDots.current
        if (!pathQueueRef.current.length || (dots.length && body.travelled >= dots[0].at - .01)) {
          routeDots.current = pathQueueRef.current.length ? dots.filter(p => p.at > body.travelled + .01) : []
          setPathPreview(routeDots.current)
        }
      }

      // Only entering a different cell advances encounters, exploration and the saved position.
      const next = movementCell(reg, point, cell)
      updateNearby(nearbyTarget(targetsRef.current, next, heading, point))
      if (next.x !== cell.x || next.y !== cell.y) {
        const place = targetsRef.current.find(t => t.x === next.x && t.y === next.y)
        if (place?.kind === 'fishing' && (!goal || pendingRef.current?.kind === 'fishing')) {
          const dock = dockAt(reg)
          if (dock && !goal) {
            keys.current.clear()
            input.current = null
            pathQueueRef.current = [dock, dock.landing]
            pendingRef.current = place
          }
        } else if (place && (place.kind === 'shrine' || place.kind === 'portal' ||
            ((place.kind === 'clue' || place.kind === 'loot' || place.kind === 'berry' || place.kind === 'fishing' || place.kind === 'backPortal') &&
              (!goal || place === pendingRef.current || !pathQueueRef.current.length)))) {
          clearRoute()
          keys.current.clear()
          input.current = null
          pendingRef.current = place
        }
        startTransition(() => {
          onMoveStepRef.current(next.x - cell.x, next.y - cell.y)
        })
      }
      frameRef.current = requestAnimationFrame(tick)
    }
    frameRef.current = requestAnimationFrame(tick)
  }, [clearAllInput, clearRoute, stop, updateNearby])

  const steer = useCallback((vector: GridPoint | null) => {
    if (lockedRef.current) return
    if (vector) {
      if (pathQueueRef.current.length || pendingRef.current) clearRoute()
      setNotice('')
    }
    input.current = vector
    if (vector) wake()
  }, [clearRoute, wake])

  const walkTo = useCallback((tx: number, ty: number, aim?: GridPoint) => {
    if (lockedRef.current) return
    const pos = playerPosRef.current
    const reg = regionRef.current
    stop()
    const target = targets.find(t => t.x === tx && t.y === ty)
    const talk = target?.kind === 'npc' || target?.kind === 'sign' ? target.kind : null
    const point = stride.current.position
    const dock = target?.kind === 'fishing' ? dockAt(reg) : undefined
    if (target && (dock ? distance(point, dock.landing) < .01 : talk ? withinReach(point, target, talk) : !distance(pos, target))) {
      if (dock) setFacing(dock.side > 0 ? 'right' : 'left')
      else if (distance(pos, target)) setFacing(direction(point, target))
      onInteractRef.current(target)
      return
    }
    const margin = aim && !target && reg.tiles[ty]?.[tx] === 'wall'
      ? marginApproach(reg, aim, pos, iceRef.current) : undefined
    const path = routeTo(reg, pos, margin ?? { x: tx, y: ty }, iceRef.current)
    if (!path) {
      if (distance(pos, { x: tx, y: ty }) === 1) {
        setFacing(direction(pos, { x: tx, y: ty }))
        setContact({ x: tx, y: ty })
      } else setNotice('Buraya yürüyemezsin')
      return
    }
    let end = target ? undefined : aim
    if (talk) {
      const side = path[path.length - 1] ?? pos
      const gap = talk === 'npc' ? .65 : .46
      end = { x: tx + (side.x - tx) * gap, y: ty + (side.y - ty) * gap }
    }
    const alongDeck = dock && !path.length && Math.abs(point.y - dock.y) <= dock.halfWidth
    const route = alongDeck ? [] : steeringPath(reg, point, path, end, iceRef.current, pos)
    if (dock) route.push(dock.landing)
    if (!route.length) return
    pathQueueRef.current = route
    pendingRef.current = target && (talk || target.kind === 'clue' || target.kind === 'partner' || target.kind === 'loot' || target.kind === 'berry' || target.kind === 'fishing' || target.kind === 'backPortal') ? target : null
    setRouteName(target?.name ?? '')
    let start = stride.current.position
    let at = stride.current.travelled
    routeDots.current = route.flatMap(end => {
      const dx = end.x - start.x, dy = end.y - start.y
      const length = Math.hypot(dx, dy)
      const count = Math.max(1, Math.round(length))
      const dots = Array.from({ length: count }, (_, i) => {
        const t = (i + 1) / count
        return { x: start.x + dx * t, y: start.y + dy * t, at: at + length * t }
      })
      start = end
      at += length
      return dots
    })
    setPathPreview(routeDots.current)
    wake()
  }, [stop, targets, wake])

  const interact = useCallback(() => {
    if (nearby) walkTo(nearby.x, nearby.y)
  }, [nearby, walkTo])

  // Keyboard listeners
  useEffect(() => {
    const keyToDir = (e: KeyboardEvent): FacingDir | null => {
      const k = e.key.toLowerCase()
      if (k === 'w' || e.key === 'ArrowUp') return 'up'
      if (k === 's' || e.key === 'ArrowDown') return 'down'
      if (k === 'a' || e.key === 'ArrowLeft') return 'left'
      if (k === 'd' || e.key === 'ArrowRight') return 'right'
      return null
    }

    const steerKeys = () => {
      const held = new Set(keys.current.values())
      let x = 0, y = 0
      for (const dir of held) {
        x += DELTA[dir].x
        y += DELTA[dir].y
      }
      steer(x || y ? { x, y } : null)
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (lockedRef.current) return
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === 'Shift') {
        setShiftHeld(true)
        return
      }
      const dir = keyToDir(e)
      if (dir) {
        e.preventDefault()
        if (e.repeat) return
        keys.current.set(e.code || e.key, dir)
        steerKeys()
        return
      }
      if (e.key === 'Escape') {
        stop()
        return
      }
      if (e.key.toLowerCase() === 'e') {
        if (!e.repeat) interact()
        return
      }
      if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) {
        // Avoid triggering interact if focused on a button
        const tag = (e.target as HTMLElement)?.tagName
        if (tag === 'BUTTON') return
        e.preventDefault()
        interact()
      }
    }

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        setShiftHeld(false)
        return
      }
      if (keys.current.delete(e.code || e.key)) steerKeys()
    }

    const onBlur = () => clearAllInput()

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [clearAllInput, interact, steer, stop])

  return {
    nearby,
    routeName,
    notice,
    stop,
    contact,
    facing,
    isMoving,
    isRunning: stepMs === RUN_STEP_MS,
    stepMs,
    stride,
    runToggle,
    setRunToggle,
    pathPreview,
    exploredPercent,
    visitedCount,
    walkableCount: walkableTileKeys(region).length,
    steer,
    walkTo,
    interact,
  }
}
