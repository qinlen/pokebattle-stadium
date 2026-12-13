import { describe, expect, it } from 'vitest'
import { TRAINER_AVATARS, trainerAvatarFor, WORLD_REGIONS } from './worldMaps'

describe('eğitmen avatar varyantları', () => {
  it('altı bölge için altı varyant tanımlı', () => {
    expect(Object.keys(TRAINER_AVATARS)).toHaveLength(6)
    expect(new Set(Object.values(TRAINER_AVATARS).map((v) => v.accessory)).size).toBe(6)
  })

  it('her dünya bölgesinin bir varyantı var', () => {
    for (const region of WORLD_REGIONS) {
      const variant = trainerAvatarFor(region.id)
      expect(variant?.regionId).toBe(region.id)
      expect(variant?.label.length).toBeGreaterThan(0)
      expect(variant?.from).toMatch(/^#[0-9a-f]{6}$/i)
      expect(variant?.to).toMatch(/^#[0-9a-f]{6}$/i)
    }
  })

  it('bilinmeyen bölge için varyant dönmez', () => {
    expect(trainerAvatarFor('yok-boyle-bolge')).toBeUndefined()
    expect(trainerAvatarFor()).toBeUndefined()
  })
})
