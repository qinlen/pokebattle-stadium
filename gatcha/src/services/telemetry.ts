import { APP_VERSION } from '../utils/appVersion'
import { isCloudConfigured, supabase } from './supabaseClient'

export type TelemetryEventType =
  | 'session_start'
  | 'session_end'
  | 'auth_event'
  | 'starter_picked'
  | 'region_travel'
  | 'region_unlocked'
  | 'badge_earned'
  | 'milestone_claimed'
  | 'battle_end'
  | 'catch_result'
  | 'quest_event'
  | 'pokemon_action'
  | 'team_action'
  | 'heal_camp'
  | 'minigame_event'
  | 'shop_action'
  | 'gacha_pull'
  | 'orb_craft'
  | 'item_use'
  | 'tower_event'
  | 'watch_event'
  | 'outbreak_event'
  | 'secret_shrine_claimed'
  | 'gift_claimed'
  | 'settings_changed'
  | 'client_error'

export interface TelemetryEvent {
  type: TelemetryEventType
  regionId?: string | null
  speciesId?: string | null
  payload?: Record<string, unknown>
}

export interface BattleStartInfo {
  kind: 'wild' | 'trainer' | 'boss' | 'tower' | 'shrine' | 'watch' | 'ghost'
  regionId: string
  enemySpeciesId?: string | null
  enemyShiny?: boolean
  opponentId?: string | null
  leadSpecies?: string | null
}

export interface BattleDropLog {
  item: string
  qty: number
  penalty?: boolean
}

interface MoveCounter {
  speciesId: string
  moveId: string
  count: number
  superEff: number
  crits: number
}

interface BallCounter {
  ball: string
  thrown: number
  caught: number
}

interface ActiveBattleTracker {
  kind: BattleStartInfo['kind']
  regionId: string
  enemySpeciesId: string | null
  enemyShiny: boolean
  opponentId: string
  leadSpecies: string | null
  deployed: Set<string>
  moves: Map<string, MoveCounter>
  balls: Map<string, BallCounter>
  megaUsed: boolean
  bondUsed: boolean
  terrainTriggers: number
}

const GUEST_ID_KEY = 'pokebattle.telemetry.guestId'
const FLUSH_INTERVAL_MS = 30_000
const FLUSH_BATCH_SIZE = 20
const MAX_QUEUE_SIZE = 100

function makeUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  const hex = () => Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0')
  return `${hex()}${hex()}-${hex()}-4${hex().slice(1)}-a${hex().slice(1)}-${hex()}${hex()}${hex()}`
}

export function getOrCreateGuestId(): string {
  try {
    if (typeof localStorage !== 'undefined') {
      const existing = localStorage.getItem(GUEST_ID_KEY)
      if (existing && existing.length >= 8) return existing
      const created = makeUuid()
      localStorage.setItem(GUEST_ID_KEY, created)
      return created
    }
  } catch {
    // Storage unavailable
  }
  return makeUuid()
}

function detectDeviceType(): 'desktop' | 'mobile' | 'tablet' {
  if (typeof window === 'undefined') return 'desktop'
  const w = window.innerWidth
  if (w < 640) return 'mobile'
  if (w < 1024) return 'tablet'
  return 'desktop'
}

export class TelemetryClient {
  private sessionId = makeUuid()
  private guestId = ''
  private queue: TelemetryEvent[] = []
  private startedAt = Date.now()
  private lastFlushedAt = Date.now()
  private lastScreenAt = Date.now()
  private currentScreen = 'title'
  private screenSecs: Record<string, number> = {}
  private slot: number | null = null
  private language: 'tr' | 'en' = 'tr'
  private theme: 'pastel' | 'cyber' = 'pastel'
  private disabled = false
  private flushing = false
  private boundLifecycle = false
  private battle: ActiveBattleTracker | null = null

  private isEnabled(): boolean {
    if (this.disabled) return false
    if (import.meta.env.MODE === 'test') return false
    if (!isCloudConfigured || !supabase) return false
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search)
      if (params.has('qa')) return false
    }
    return true
  }

  public setDisabled(disabled: boolean): void {
    this.disabled = disabled
  }

  public setContext(ctx: {
    slot?: number | null
    language?: 'tr' | 'en'
    theme?: 'pastel' | 'cyber'
    screen?: string
  }): void {
    if (ctx.slot !== undefined) this.slot = ctx.slot
    if (ctx.language) this.language = ctx.language
    if (ctx.theme) this.theme = ctx.theme
    if (ctx.screen && ctx.screen !== this.currentScreen) {
      this.commitScreenTime()
      this.currentScreen = ctx.screen
    }
  }

  private commitScreenTime(): void {
    const now = Date.now()
    const elapsed = Math.floor((now - this.lastScreenAt) / 1000)
    if (elapsed > 0 && elapsed < 3600) {
      this.screenSecs[this.currentScreen] = (this.screenSecs[this.currentScreen] ?? 0) + elapsed
    }
    this.lastScreenAt = now
  }

  public init(): void {
    if (this.boundLifecycle || typeof window === 'undefined') return
    this.boundLifecycle = true
    this.guestId = getOrCreateGuestId()
    this.startedAt = Date.now()
    this.lastFlushedAt = this.startedAt
    this.lastScreenAt = this.startedAt

    if (this.isEnabled()) {
      this.track({ type: 'session_start', payload: { device: detectDeviceType() } })
      window.setInterval(() => {
        void this.flush()
      }, FLUSH_INTERVAL_MS)

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
          void this.flush(true)
        }
      })
      window.addEventListener('pagehide', () => {
        void this.flush(true)
      })
      window.addEventListener('error', (event) => {
        this.trackError(event.message || 'Unhandled window error', 'window.error')
      })
      window.addEventListener('unhandledrejection', (event) => {
        this.trackError(String(event.reason ?? 'Unhandled promise rejection'), 'unhandledrejection')
      })
    }
  }

  public track(event: TelemetryEvent): void {
    if (this.disabled) return
    if (this.queue.length >= MAX_QUEUE_SIZE) {
      this.queue.shift()
    }
    this.queue.push(event)
    if (this.queue.length >= FLUSH_BATCH_SIZE) {
      void this.flush()
    }
  }

  public trackError(message: string, source = 'boundary'): void {
    const clean = String(message || 'unknown').slice(0, 320)
    this.track({
      type: 'client_error',
      payload: {
        message: clean,
        source,
        screen: this.currentScreen,
        appVersion: APP_VERSION,
      },
    })
    void this.flush()
  }

  public startBattle(info: BattleStartInfo): void {
    const deployed = new Set<string>()
    if (info.leadSpecies) deployed.add(info.leadSpecies)
    this.battle = {
      kind: info.kind,
      regionId: info.regionId,
      enemySpeciesId: info.enemySpeciesId ?? null,
      enemyShiny: Boolean(info.enemyShiny),
      opponentId: info.opponentId ?? '',
      leadSpecies: info.leadSpecies ?? null,
      deployed,
      moves: new Map(),
      balls: new Map(),
      megaUsed: false,
      bondUsed: false,
      terrainTriggers: 0,
    }
  }

  public recordBattleDeploy(speciesId: string | null | undefined): void {
    if (!this.battle || !speciesId) return
    this.battle.deployed.add(speciesId)
  }

  public recordBattleMove(params: {
    speciesId: string
    moveId: string
    effectiveness?: number
    isCrit?: boolean
  }): void {
    if (!this.battle || !params.speciesId || !params.moveId) return
    this.battle.deployed.add(params.speciesId)
    const key = `${params.speciesId}:${params.moveId}`
    const prev = this.battle.moves.get(key) ?? {
      speciesId: params.speciesId,
      moveId: params.moveId,
      count: 0,
      superEff: 0,
      crits: 0,
    }
    prev.count += 1
    if ((params.effectiveness ?? 1) >= 2) prev.superEff += 1
    if (params.isCrit) prev.crits += 1
    this.battle.moves.set(key, prev)
  }

  public recordBattleBall(ball: string, caught: boolean): void {
    if (!this.battle || !ball) return
    const prev = this.battle.balls.get(ball) ?? { ball, thrown: 0, caught: 0 }
    prev.thrown += 1
    if (caught) prev.caught += 1
    this.battle.balls.set(ball, prev)
  }

  public recordBattleSpecial(kind: 'mega' | 'bond' | 'terrain'): void {
    if (!this.battle) return
    if (kind === 'mega') this.battle.megaUsed = true
    else if (kind === 'bond') this.battle.bondUsed = true
    else if (kind === 'terrain') this.battle.terrainTriggers += 1
  }

  public finishBattle(result: {
    outcome: 'win' | 'loss' | 'flee' | 'caught'
    turns?: number
    goldEarned?: number
    drops?: BattleDropLog[]
    enemySpeciesId?: string | null
  }): TelemetryEvent | null {
    const b = this.battle
    this.battle = null
    if (!b) return null
    const evt: TelemetryEvent = {
      type: 'battle_end',
      regionId: b.regionId,
      speciesId: result.enemySpeciesId ?? b.enemySpeciesId,
      payload: {
        kind: b.kind,
        outcome: result.outcome,
        opponentId: b.opponentId,
        enemyShiny: b.enemyShiny,
        turns: Math.max(0, Math.round(result.turns ?? 0)),
        goldEarned: Math.max(0, Math.round(result.goldEarned ?? 0)),
        leadSpecies: b.leadSpecies,
        deployed: Array.from(b.deployed).slice(0, 6),
        movesUsed: Array.from(b.moves.values()).slice(0, 24),
        ballsThrown: Array.from(b.balls.values()).slice(0, 8),
        drops: (result.drops ?? []).slice(0, 8),
        megaUsed: b.megaUsed,
        bondUsed: b.bondUsed,
        terrainTriggers: b.terrainTriggers,
      },
    }
    this.track(evt)
    void this.flush()
    return evt
  }

  public getQueueSnapshot(): TelemetryEvent[] {
    return [...this.queue]
  }

  public async flush(forceHeartbeat = false): Promise<boolean> {
    if (!this.isEnabled() || !supabase || this.flushing) return false
    this.commitScreenTime()
    const now = Date.now()
    const deltaSec = Math.min(600, Math.max(0, Math.floor((now - this.lastFlushedAt) / 1000)))
    const durationSec = Math.min(86400, Math.max(0, Math.floor((now - this.startedAt) / 1000)))

    if (this.queue.length === 0 && !forceHeartbeat && deltaSec < 20) {
      return true
    }

    this.flushing = true
    const batch = this.queue.splice(0, 50)
    this.lastFlushedAt = now

    try {
      if (!this.guestId) this.guestId = getOrCreateGuestId()
      const { error } = await supabase.rpc('rpc_ingest_telemetry', {
        p_session_id: this.sessionId,
        p_guest_id: this.guestId,
        p_slot: this.slot,
        p_meta: {
          appVersion: APP_VERSION,
          deviceType: detectDeviceType(),
          language: this.language,
          theme: this.theme,
          durationSec,
          deltaSec,
          screenSecs: this.screenSecs,
        },
        p_events: batch,
      })
      if (error) {
        // Put critical events back if offline (up to max cap), never throw
        if (batch.length > 0 && this.queue.length + batch.length <= MAX_QUEUE_SIZE) {
          this.queue.unshift(...batch)
        }
        return false
      }
      return true
    } catch {
      return false
    } finally {
      this.flushing = false
    }
  }
}

export const telemetry = new TelemetryClient()
