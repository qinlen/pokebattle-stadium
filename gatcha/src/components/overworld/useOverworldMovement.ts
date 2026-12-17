import { useCallback, useEffect, useRef, useState } from 'react'
import { isWalkableTile } from '../../data/worldMaps'
import { MapNpc, WorldRegion } from '../../types/rpg'
import { explorationPercent, explorationProgress, loadExploration, tileKey, walkableTileKeys, type ExplorationMap } from '../../utils/exploration'
import { findPath, GridPoint } from './pathfinding'

export type FacingDir = 'down' | 'up' | 'left' | 'right'

const DIR_DELTA: Record<FacingDir, GridPoint> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
}

const WALK_STEP_MS = 200
const RUN_STEP_MS = 120

interface UseOverworldMovementOptions {
  playerPos: GridPoint
  region: WorldRegion
  npcs: MapNpc[]
  defeatedNpcIds?: string[]
  locked: boolean
  onMoveStep: (dx: number, dy: number) => void
  onChallengeNpc: (npc: MapNpc) => void
  onRegionExplored?: (regionId: string) => void
  onSaveExploration: (map: ExplorationMap) => boolean
}

export function useOverworldMovement({
  playerPos,
  region,
  npcs,
  defeatedNpcIds = [],
  locked,
  onMoveStep,
  onChallengeNpc,
  onRegionExplored,
  onSaveExploration,
}: UseOverworldMovementOptions) {
  const [facing, setFacing] = useState<FacingDir>('down')
  const [shiftHeld, setShiftHeld] = useState(false)
  const [runToggle, setRunToggle] = useState(false)
  const [activeStepMs, setActiveStepMs] = useState<number | null>(null)
  const [pathPreview, setPathPreview] = useState<GridPoint[]>([])
  const [visited, setVisited] = useState<Set<string>>(
    () => new Set(loadExploration()?.[region.id]?.tiles ?? []),
  )
  const [visitedRegion, setVisitedRegion] = useState(region.id)
  const [exploredPercent, setExploredPercent] = useState(() =>
    explorationPercent(region, visited),
  )

  const requestedStepMs = shiftHeld || runToggle ? RUN_STEP_MS : WALK_STEP_MS
  const stepMs = activeStepMs ?? requestedStepMs

  // An active step keeps its duration even if Shift changes before landing.
  const playerPosRef = useRef(playerPos)
  playerPosRef.current = playerPos
  const regionRef = useRef(region)
  regionRef.current = region
  const npcsRef = useRef(npcs)
  npcsRef.current = npcs
  const defeatedRef = useRef(defeatedNpcIds)
  defeatedRef.current = defeatedNpcIds
  const lockedRef = useRef(locked)
  lockedRef.current = locked
  const stepMsRef = useRef(requestedStepMs)
  stepMsRef.current = requestedStepMs
  const onMoveStepRef = useRef(onMoveStep)
  onMoveStepRef.current = onMoveStep
  const onChallengeNpcRef = useRef(onChallengeNpc)
  onChallengeNpcRef.current = onChallengeNpc
  const onRegionExploredRef = useRef(onRegionExplored)
  onRegionExploredRef.current = onRegionExplored

  const heldDirsRef = useRef<FacingDir[]>([])
  const pathQueueRef = useRef<GridPoint[]>([])
  const pendingNpcRef = useRef<MapNpc | null>(null)
  const expectedPosRef = useRef<GridPoint | null>(null)
  const bufferedDirRef = useRef<FacingDir | null>(null)
  const stepTimerRef = useRef<number | null>(null)

  const clearAllInput = useCallback(() => {
    if (stepTimerRef.current !== null) window.clearTimeout(stepTimerRef.current)
    stepTimerRef.current = null
    bufferedDirRef.current = null
    heldDirsRef.current = []
    pathQueueRef.current = []
    pendingNpcRef.current = null
    expectedPosRef.current = null
    setShiftHeld(false)
    setPathPreview([])
    setActiveStepMs(null)
  }, [])

  // Reset on lock or region transition
  useEffect(() => {
    if (locked) {
      clearAllInput()
    }
  }, [locked, clearAllInput])

  useEffect(() => {
    clearAllInput()
    return () => {
      if (stepTimerRef.current !== null) window.clearTimeout(stepTimerRef.current)
    }
  }, [region.id, clearAllInput])

  // Bölge keşfi: ziyaret edilen karolar kalıcı, %100'de tek seferlik kristal ödülü.
  useEffect(() => {
    const stored = loadExploration()?.[region.id]
    const next = new Set(stored?.tiles ?? [])
    setVisitedRegion(region.id)
    setVisited(next)
    setExploredPercent(explorationPercent(region, next))
  }, [region])

  useEffect(() => {
    const key = tileKey(playerPos.x, playerPos.y)
    setVisited((prev) => (prev.has(key) ? prev : new Set(prev).add(key)))
  }, [playerPos.x, playerPos.y, region.id])

  useEffect(() => {
    // Bölge değişiminde önceki haritanın karelerini yeni kayda yazma.
    if (visitedRegion !== region.id) return
    const { percent, complete } = explorationProgress(region, visited)
    setExploredPercent(percent)
    const map = loadExploration()
    if (!map) return
    const entry = map[region.id] ?? { tiles: [], rewarded: false }
    const tiles = [...visited]
    const completed = complete && !entry.rewarded
    if (entry.tiles.length !== tiles.length || completed) {
      map[region.id] = { tiles, rewarded: entry.rewarded || completed }
      if (onSaveExploration(map) && completed) onRegionExploredRef.current?.(region.id)
    }
  }, [visited, visitedRegion, region, onSaveExploration])

  const advance = useCallback(function advance() {
    if (lockedRef.current || stepTimerRef.current !== null) return
    const pos = playerPosRef.current
    const stack = heldDirsRef.current
    let dir: FacingDir | undefined = bufferedDirRef.current ?? stack[stack.length - 1]
    bufferedDirRef.current = null

    if (!dir) {
      const expected = expectedPosRef.current
      if (expected && (pos.x !== expected.x || pos.y !== expected.y)) {
        clearAllInput()
        return
      }
      const [next, ...remaining] = pathQueueRef.current
      if (!next) {
        setActiveStepMs(null)
        const npc = pendingNpcRef.current
        pendingNpcRef.current = null
        expectedPosRef.current = null
        if (npc && Math.abs(npc.x - pos.x) + Math.abs(npc.y - pos.y) <= 2) {
          onChallengeNpcRef.current(npc)
        }
        return
      }
      dir = next.x > pos.x ? 'right' : next.x < pos.x ? 'left' : next.y < pos.y ? 'up' : 'down'
      pathQueueRef.current = remaining
      expectedPosRef.current = next
      setPathPreview(remaining)
    }

    setFacing(dir)
    const { x, y } = DIR_DELTA[dir]
    const tile = regionRef.current.tiles[pos.y + y]?.[pos.x + x]
    if (!tile || !isWalkableTile(tile)) {
      setActiveStepMs(null)
      return
    }
    const blockingNpc = npcsRef.current.find((n) => n.x === pos.x + x && n.y === pos.y + y)
    if (blockingNpc) {
      setActiveStepMs(null)
      onChallengeNpcRef.current(blockingNpc)
      return
    }

    const duration = stepMsRef.current
    setActiveStepMs(duration)
    stepTimerRef.current = window.setTimeout(() => {
      stepTimerRef.current = null
      advance()
    }, duration)
    onMoveStepRef.current(x, y)
  }, [clearAllInput])

  const interact = useCallback(() => {
    if (lockedRef.current) return
    const pos = playerPosRef.current
    const fDelta = DIR_DELTA[facing]
    const frontNpc = npcsRef.current.find(
      (n) => n.x === pos.x + fDelta.x && n.y === pos.y + fDelta.y,
    )
    if (frontNpc) {
      onChallengeNpcRef.current(frontNpc)
      return
    }
    const adjNpc = npcsRef.current.find(
      (n) => Math.abs(n.x - pos.x) + Math.abs(n.y - pos.y) === 1,
    )
    if (adjNpc) {
      onChallengeNpcRef.current(adjNpc)
    }
  }, [facing])

  const pressDir = useCallback((dir: FacingDir) => {
    if (lockedRef.current) return
    // Cancel any click-to-move queue on manual input
    if (pathQueueRef.current.length > 0 || pendingNpcRef.current || expectedPosRef.current) {
      pathQueueRef.current = []
      pendingNpcRef.current = null
      expectedPosRef.current = null
      setPathPreview([])
    }
    const stack = heldDirsRef.current
    if (!stack.includes(dir)) {
      heldDirsRef.current = [...stack, dir]
      // A quick tap during a step turns at the next tile, never mid-transition.
      bufferedDirRef.current = dir
      advance()
    }
  }, [advance])

  const releaseDir = useCallback((dir: FacingDir) => {
    heldDirsRef.current = heldDirsRef.current.filter((d) => d !== dir)
    if (heldDirsRef.current.length) advance()
  }, [advance])

  const walkTo = useCallback((tx: number, ty: number) => {
    if (lockedRef.current) return
    const pos = playerPosRef.current
    const reg = regionRef.current
    const currentNpcs = npcsRef.current
    const clickedNpc = currentNpcs.find((n) => n.x === tx && n.y === ty)
    const dist = Math.abs(tx - pos.x) + Math.abs(ty - pos.y)

    if (clickedNpc && dist <= 2) {
      const dx = clickedNpc.x - pos.x
      const dy = clickedNpc.y - pos.y
      if (Math.abs(dx) >= Math.abs(dy)) setFacing(dx > 0 ? 'right' : 'left')
      else setFacing(dy > 0 ? 'down' : 'up')
      onChallengeNpcRef.current(clickedNpc)
      return
    }

    const blocked = new Set<string>(currentNpcs.map((n) => `${n.x},${n.y}`))
    const queuePath = (path: GridPoint[], npc: MapNpc | null) => {
      if (!path.length) return
      heldDirsRef.current = []
      bufferedDirRef.current = null
      pathQueueRef.current = path
      pendingNpcRef.current = npc
      expectedPosRef.current = null
      setPathPreview(path)
      advance()
    }

    if (clickedNpc) {
      // Find shortest path to any walkable adjacent tile of the NPC
      const adjCandidates = [
        { x: tx, y: ty + 1 },
        { x: tx - 1, y: ty },
        { x: tx + 1, y: ty },
        { x: tx, y: ty - 1 },
      ]
      let bestPath: GridPoint[] = []
      for (const cand of adjCandidates) {
        const candidatePath = findPath(reg.tiles, pos, cand, blocked)
        if (
          candidatePath.length > 0 &&
          (bestPath.length === 0 || candidatePath.length < bestPath.length)
        ) {
          bestPath = candidatePath
        }
      }
      queuePath(bestPath, clickedNpc)
      return
    }

    if (tx === pos.x && ty === pos.y) return
    queuePath(findPath(reg.tiles, pos, { x: tx, y: ty }, blocked), null)
  }, [advance])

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

    const onKeyDown = (e: KeyboardEvent) => {
      if (lockedRef.current) return
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return
      if (e.key === 'Shift') {
        setShiftHeld(true)
        return
      }
      const dir = keyToDir(e)
      if (dir) {
        e.preventDefault()
        if (e.repeat) return
        pressDir(dir)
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
      const dir = keyToDir(e)
      if (dir) releaseDir(dir)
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
  }, [clearAllInput, interact, pressDir, releaseDir])

  // Unused ref check silence for defeatedRef (kept for future interaction filters)
  void defeatedRef

  return {
    facing,
    isMoving: activeStepMs !== null,
    isRunning: stepMs === RUN_STEP_MS,
    stepMs,
    runToggle,
    setRunToggle,
    pathPreview,
    exploredPercent,
    visitedCount: visited.size,
    walkableCount: walkableTileKeys(region).length,
    pressDir,
    releaseDir,
    walkTo,
    interact,
  }
}
