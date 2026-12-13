import { describe, expect, it } from 'vitest'
import { TYPE_PALETTE, TYPE_STYLES } from './typePalette'
import { TYPE_STYLES as CHART_STYLES } from './typeChart'
import { palettes } from '../components/move-effects-core'

const HEX = /^#[0-9a-f]{6}$/i

describe('typePalette', () => {
  it('18 türün her biri için light/base/dark hex tanımlı', () => {
    const types = Object.keys(TYPE_PALETTE)
    expect(types).toHaveLength(18)
    for (const type of types) {
      const { light, base, dark } = TYPE_PALETTE[type as keyof typeof TYPE_PALETTE]
      expect([light, base, dark].every((c) => HEX.test(c))).toBe(true)
    }
  })

  it('VFX paleti ve UI stilleri aynı kaynaktan geliyor', () => {
    expect(Object.keys(TYPE_STYLES).sort()).toEqual(Object.keys(TYPE_PALETTE).sort())
    expect(CHART_STYLES).toBe(TYPE_STYLES)
    for (const [type, { light, base, dark }] of Object.entries(TYPE_PALETTE)) {
      expect(palettes[type as keyof typeof palettes]).toEqual([light, base, dark])
    }
  })
})
