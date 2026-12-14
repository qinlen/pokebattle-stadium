import type { LogEntry } from '../types/battle'
import { logKindMeta } from './logKinds'

export interface ReplayBeat {
  id: string
  index: number
  turn: number
  kind: LogEntry['kind']
  side: LogEntry['side']
  text: string
  label: string
  damage: number
  actorName?: string
  actorSpeciesId?: string
  actorShiny?: boolean
}

const DAMAGE_PATTERN = /(\d+)\s*HP kaybetti/

export function damageFromLog(text: string): number {
  const match = DAMAGE_PATTERN.exec(text)
  return match ? Number(match[1]) : 0
}

function toBeat(entry: LogEntry, index: number): ReplayBeat {
  return {
    id: entry.id,
    index,
    turn: entry.turn,
    kind: entry.kind,
    side: entry.side,
    text: entry.text,
    label: logKindMeta(entry.kind).label,
    damage: damageFromLog(entry.text),
    actorName: entry.actorName,
    actorSpeciesId: entry.actorSpeciesId,
    actorShiny: entry.actorShiny,
  }
}

// Özet, günlükteki en yüksek hasarlı vuruşları ve sonucu kronolojik sırayla verir.
export function replayHighlights(logs: LogEntry[], limit = 5): ReplayBeat[] {
  if (!logs.length || limit <= 0) return []
  const beats = logs.map(toBeat)
  const picks: ReplayBeat[] = []
  const seen = new Set<string>()
  const add = (beat: ReplayBeat | undefined) => {
    if (!beat || seen.has(beat.id)) return
    seen.add(beat.id)
    picks.push(beat)
  }

  const final = [...beats].reverse().find(beat => beat.kind === 'win' || beat.kind === 'loss')
  add(beats.find(beat => beat.kind === 'sendout'))

  const room = Math.max(0, limit - (final ? 1 : 0) - picks.length)
  const hits = beats
    .filter(beat => beat.damage > 0)
    .sort((a, b) => b.damage - a.damage || a.index - b.index)
  hits.slice(0, room).forEach(add)
  add(final)

  return picks
    .sort((a, b) => a.turn - b.turn || a.index - b.index)
    .slice(0, limit)
}

export function replayDurationMs(beats: ReplayBeat[], beatMs = 1500): number {
  return beats.length * beatMs
}
