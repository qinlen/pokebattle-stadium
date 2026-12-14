import { describe, expect, it } from 'vitest'
import type { LogEntry } from '../types/battle'
import { damageFromLog, replayDurationMs, replayHighlights } from './replay'

const entry = (over: Partial<LogEntry> & { id: string; turn: number }): LogEntry => ({
  side: 'you',
  kind: 'move',
  text: '',
  ...over,
})

describe('damageFromLog', () => {
  it('hasar miktarını okur', () => {
    expect(damageFromLog('Graveler 24 HP kaybetti. Süper etkili!')).toBe(24)
  })

  it('hasar yoksa sıfır döner', () => {
    expect(damageFromLog('Charmander, Ember kullandı!')).toBe(0)
  })
})

describe('replayHighlights', () => {
  const logs: LogEntry[] = [
    entry({ id: 'a', turn: 1, kind: 'sendout', text: 'Charmander sahaya çıktı.' }),
    entry({ id: 'b', turn: 1, text: 'Charmander, Ember kullandı!' }),
    entry({ id: 'c', turn: 1, kind: 'damage', text: 'Oddish 12 HP kaybetti.' }),
    entry({ id: 'd', turn: 2, kind: 'damage', text: 'Oddish 31 HP kaybetti. Süper etkili!' }),
    entry({ id: 'e', turn: 3, kind: 'damage', text: 'Charmander 9 HP kaybetti.' }),
    entry({ id: 'f', turn: 4, kind: 'win', text: 'Zafer! +32 Altın' }),
  ]

  it('en yüksek hasarlı vuruşları ve sonucu seçer', () => {
    const beats = replayHighlights(logs, 4)
    expect(beats.map(beat => beat.id)).toEqual(['a', 'c', 'd', 'f'])
  })

  it('kronolojik sırayı korur', () => {
    const turns = replayHighlights(logs, 5).map(beat => beat.turn)
    expect(turns).toEqual([...turns].sort((a, b) => a - b))
  })

  it('limiti aşmaz ve tekrar etmez', () => {
    const beats = replayHighlights(logs, 3)
    expect(beats).toHaveLength(3)
    expect(new Set(beats.map(beat => beat.id)).size).toBe(3)
  })

  it('boş günlükte boş dizi döner', () => {
    expect(replayHighlights([], 5)).toEqual([])
    expect(replayHighlights(logs, 0)).toEqual([])
  })

  it('sonuç kaydı yoksa da çalışır', () => {
    const beats = replayHighlights(logs.filter(item => item.kind !== 'win'), 3)
    expect(beats).toHaveLength(3)
    expect(beats.some(beat => beat.kind === 'win')).toBe(false)
  })
})

describe('replayDurationMs', () => {
  it('vuruş sayısıyla süreyi hesaplar', () => {
    expect(replayDurationMs(replayHighlights([], 5))).toBe(0)
    expect(replayDurationMs([{ id: 'x' } as never, { id: 'y' } as never], 1500)).toBe(3000)
  })
})
