import { describe, expect, it } from 'vitest'
import { tr } from './tr'
import { en } from './en'
import { interpolate, translate } from './index'

function placeholders(value: string): string[] {
  return Array.from(value.matchAll(/\{([a-zA-Z0-9_]+)\}/g), (m) => m[1]).sort()
}

describe('i18n sözlük tutarlılığı (TR / EN)', () => {
  it('TR ve EN anahtar kümeleri birebir eşleşir ve boş değer yoktur', () => {
    const trKeys = Object.keys(tr).sort()
    const enKeys = Object.keys(en).sort()
    expect(enKeys).toEqual(trKeys)

    for (const key of trKeys as Array<keyof typeof tr>) {
      expect(tr[key].trim().length, `tr.${key}`).toBeGreaterThan(0)
      expect(en[key].trim().length, `en.${key}`).toBeGreaterThan(0)
    }
  })

  it('{var} yer tutucuları TR ve EN arasında birebir aynıdır', () => {
    for (const key of Object.keys(tr) as Array<keyof typeof tr>) {
      expect(placeholders(en[key]), `placeholders(${key})`).toEqual(placeholders(tr[key]))
    }
  })

  it('translate ve interpolate çalışır', () => {
    expect(interpolate('Slot {slot}', { slot: 2 })).toBe('Slot 2')
    expect(translate('tr', 'title.continue')).toBe('Devam Et')
    expect(translate('en', 'title.continue')).toBe('Continue')
    expect(translate('en', 'ftue.title', { done: 2 })).toBe('First Steps (2/3)')
  })
})
