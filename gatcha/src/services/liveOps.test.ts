import { describe, expect, it } from 'vitest'
import {
  announcementCategoryLabel,
  announcementScopeLabel,
  eventLabel,
  eventRates,
  formatAnnouncementDelta,
  formatAnnouncementTimingLabel,
  getAnnouncementPhase,
} from './liveOps'

describe('liveOps timed & scheduled announcement helpers', () => {
  const now = Date.UTC(2026, 11, 27, 12, 0, 0)

  it('classifies upcoming, active, and expired phases accurately', () => {
    expect(
      getAnnouncementPhase({
        startsAt: new Date(now + 3600_000).toISOString(),
        endsAt: new Date(now + 7200_000).toISOString(),
      }, now),
    ).toBe('upcoming')

    expect(
      getAnnouncementPhase({
        startsAt: new Date(now - 3600_000).toISOString(),
        endsAt: new Date(now + 3600_000).toISOString(),
      }, now),
    ).toBe('active')

    expect(
      getAnnouncementPhase({
        startsAt: new Date(now - 7200_000).toISOString(),
        endsAt: new Date(now - 1000).toISOString(),
      }, now),
    ).toBe('expired')
  })

  it('formats countdowns and progress ratios in TR and EN', () => {
    expect(formatAnnouncementDelta(2 * 3600_000 + 15 * 60_000, 'tr')).toBe('2s 15dk')
    expect(formatAnnouncementDelta(2 * 3600_000 + 15 * 60_000, 'en')).toBe('2h 15m')
    expect(formatAnnouncementDelta(30_000, 'tr')).toBe('< 1 dk')

    const activeRes = formatAnnouncementTimingLabel(
      {
        startsAt: new Date(now - 3600_000).toISOString(),
        endsAt: new Date(now + 3600_000).toISOString(),
        showCountdown: true,
      },
      now,
      'tr',
    )
    expect(activeRes.phase).toBe('active')
    expect(activeRes.label).toContain('kaldı')
    expect(activeRes.progress).toBeCloseTo(0.5, 2)

    const upcomingRes = formatAnnouncementTimingLabel(
      {
        startsAt: new Date(now + 45 * 60_000).toISOString(),
        endsAt: new Date(now + 5 * 3600_000).toISOString(),
        showCountdown: true,
      },
      now,
      'tr',
    )
    expect(upcomingRes.phase).toBe('upcoming')
    expect(upcomingRes.label).toBe('45 dk sonra başlıyor')
    expect(upcomingRes.progress).toBeNull()
  })

  it('etkinlikleri başlangıçta açar, bitişte kapatır ve aynı türde en yüksek çarpanı uygular', () => {
    const iso = (dt: number) => new Date(now + dt).toISOString()
    const events = [
      { eventKind: 'shiny', multiplier: 2, startsAt: iso(0), endsAt: iso(3000) },
      { eventKind: 'gold', multiplier: 4, startsAt: iso(1000), endsAt: null },
      { eventKind: 'shiny', multiplier: 4, startsAt: iso(1000), endsAt: iso(2000) },
      { eventKind: 'none', multiplier: 4, startsAt: iso(0), endsAt: null },
      { eventKind: 'gold', multiplier: 18, startsAt: iso(0), endsAt: null },
    ] as const
    const ratesAt = (dt: number) => eventRates([...events], now + dt)
    expect(ratesAt(-1)).toEqual({ boosts: {}, wildBoosts: {}, exp: 1, shiny: 1, gold: 1 })
    expect(ratesAt(0)).toEqual({ boosts: {}, wildBoosts: {}, exp: 1, shiny: 2, gold: 1 })
    expect(ratesAt(1000)).toEqual({ boosts: {}, wildBoosts: {}, exp: 1, shiny: 4, gold: 4 })
    expect(ratesAt(2000)).toEqual({ boosts: {}, wildBoosts: {}, exp: 1, shiny: 2, gold: 4 })
    expect(ratesAt(3000)).toEqual({ boosts: {}, wildBoosts: {}, exp: 1, shiny: 1, gold: 4 })
    expect(eventRates([], now + 3000)).toEqual({ boosts: {}, wildBoosts: {}, exp: 1, shiny: 1, gold: 1 })
    expect(eventLabel('gold', 2)).toBe('Altın ×2')
    expect(eventLabel('shiny', 4, 'en')).toBe('Shiny ×4')
  })

  it('returns localized category labels', () => {
    expect(announcementCategoryLabel('event', 'tr')).toBe('Etkinlik')
    expect(announcementCategoryLabel('event', 'en')).toBe('Event')
    expect(announcementCategoryLabel('maintenance', 'tr')).toBe('Bakım')
  })

  it('returns localized announcement scope summaries', () => {
    expect(announcementScopeLabel({ eventKind: 'shiny', category: 'event' }, 'tr')).toContain('Kapsam:')
    expect(announcementScopeLabel({ eventKind: 'gold', category: 'event' }, 'en')).toContain('Scope:')
    expect(announcementScopeLabel({ eventKind: 'none', category: 'maintenance' }, 'tr')).toContain('Sunucu')
  })
})
