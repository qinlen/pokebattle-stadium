import { describe, expect, it } from 'vitest'
import {
  announcementCategoryLabel,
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

  it('returns localized category labels', () => {
    expect(announcementCategoryLabel('event', 'tr')).toBe('Etkinlik')
    expect(announcementCategoryLabel('event', 'en')).toBe('Event')
    expect(announcementCategoryLabel('maintenance', 'tr')).toBe('Bakım')
  })
})
