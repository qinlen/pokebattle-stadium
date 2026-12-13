import type { LogEntry } from '../types/battle'

export type LogKind = LogEntry['kind']

export interface LogKindMeta {
  label: string
  tone: 'move' | 'ability' | 'status' | 'damage' | 'sendout' | 'result' | 'narrative'
}

const META: Record<LogKind, LogKindMeta> = {
  move: { label: 'Hamle', tone: 'move' },
  ability: { label: 'Yetenek', tone: 'ability' },
  status: { label: 'Durum', tone: 'status' },
  damage: { label: 'Hasar', tone: 'damage' },
  sendout: { label: 'Sahaya çıkış', tone: 'sendout' },
  win: { label: 'Zafer', tone: 'result' },
  loss: { label: 'Yenilgi', tone: 'result' },
  narrative: { label: 'Anlatım', tone: 'narrative' },
}

export function logKindMeta(kind: LogKind): LogKindMeta {
  return META[kind] ?? META.narrative
}

export function logKindIcon(kind: LogKind): string {
  return logKindMeta(kind).tone
}
