import { describe, expect, it } from 'vitest'
import { CHANGELOG_ENTRIES, LATEST_VISIBLE_UPDATES, findChangelogByVersion } from './changelog'
import { APP_VERSION } from '../utils/appVersion'

describe('changelog archive', () => {
  it('starts with the current APP_VERSION and reaches back to v0.1 with unique versions', () => {
    expect(LATEST_VISIBLE_UPDATES).toBe(5)
    expect(CHANGELOG_ENTRIES.length).toBeGreaterThanOrEqual(60)
    expect(CHANGELOG_ENTRIES[0].version).toBe(APP_VERSION)
    expect(CHANGELOG_ENTRIES[CHANGELOG_ENTRIES.length - 1].version).toBe('v0.1')

    const unique = new Set(CHANGELOG_ENTRIES.map((e) => e.version))
    expect(unique.size).toBe(CHANGELOG_ENTRIES.length)
  })

  it('looks up any historical version cleanly', () => {
    const v01 = findChangelogByVersion('v0.1')
    expect(v01).toBeDefined()
    expect(v01!.title.length).toBeGreaterThan(3)
    expect(findChangelogByVersion('v0.64')?.version).toBe('v0.64')
    expect(findChangelogByVersion('v99.99')).toBeUndefined()
  })
})
