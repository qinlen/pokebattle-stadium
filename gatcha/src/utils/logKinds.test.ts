import { describe, expect, it } from 'vitest'
import { logKindIcon, logKindMeta } from './logKinds'
import type { LogEntry } from '../types/battle'

const kinds: LogEntry['kind'][] = ['narrative', 'sendout', 'ability', 'move', 'damage', 'status', 'win', 'loss']

describe('logKindMeta', () => {
  it('her günlük türü için Türkçe etiket ve ton döner', () => {
    for (const kind of kinds) {
      const meta = logKindMeta(kind)
      expect(meta.label.length).toBeGreaterThan(0)
      expect(meta.tone.length).toBeGreaterThan(0)
    }
  })

  it('hamle, yetenek ve durum ayrı tonlara düşer', () => {
    expect(logKindIcon('move')).toBe('move')
    expect(logKindIcon('ability')).toBe('ability')
    expect(logKindIcon('status')).toBe('status')
    expect(new Set([logKindIcon('move'), logKindIcon('ability'), logKindIcon('status')]).size).toBe(3)
  })

  it('zafer ve yenilgi aynı sonuç tonunu paylaşır', () => {
    expect(logKindMeta('win').tone).toBe('result')
    expect(logKindMeta('loss').tone).toBe('result')
  })
})
