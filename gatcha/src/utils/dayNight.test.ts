import { describe, expect, it } from 'vitest'
import { dayPhase, MAP_TINT_INTERVAL_MS, MAP_TINT_MAX_OPACITY, mapTint } from './dayNight'

describe('dayPhase', () => {
  it('saati dört evreye böler', () => {
    expect(dayPhase(6)).toBe('dawn')
    expect(dayPhase(12)).toBe('day')
    expect(dayPhase(19)).toBe('dusk')
    expect(dayPhase(23)).toBe('night')
    expect(dayPhase(2)).toBe('night')
  })

  it('sınır saatlerini doğru evreye yazar', () => {
    expect(dayPhase(5)).toBe('dawn')
    expect(dayPhase(8)).toBe('day')
    expect(dayPhase(18)).toBe('dusk')
    expect(dayPhase(21)).toBe('night')
  })

  it('negatif ve 24 üstü saati sarar', () => {
    expect(dayPhase(-1)).toBe('night')
    expect(dayPhase(25)).toBe('night')
    expect(dayPhase(29)).toBe('dawn')
  })
})

describe('mapTint', () => {
  it('bölgeye ve evreye göre renk ve opaklık verir', () => {
    const night = mapTint('azure-coast', 23)
    expect(night.phase).toBe('night')
    expect(night.color).toBe('#2b6f96')
    expect(night.opacity).toBe(0.22)
    expect(night.label).toBe('Gece')
  })

  it('gündüz tonu saydamdır', () => {
    const day = mapTint('verdant-meadow', 12)
    expect(day.opacity).toBe(0)
    expect(day.color).toBe('#ffffff')
  })

  it('bilinmeyen bölgede yedek palete düşer', () => {
    expect(mapTint('bilinmeyen', 20).color).toBe('#f59e0b')
  })

  it('yenileme aralığı 60 saniye', () => {
    expect(MAP_TINT_INTERVAL_MS).toBe(60_000)
  })
})

describe('mapTint opaklık sınırı', () => {
  it('hiçbir evre haritayı yarıdan fazla karartmaz', () => {
    for (const hour of [2, 6, 12, 19, 23]) {
      expect(mapTint('verdant-meadow', hour).opacity).toBeLessThanOrEqual(MAP_TINT_MAX_OPACITY)
    }
  })

  it('gece tonu gündüzden koyu ama ölçülü kalır', () => {
    const night = mapTint('verdant-meadow', 23)
    const day = mapTint('verdant-meadow', 12)
    expect(night.opacity).toBeGreaterThan(day.opacity)
    expect(night.opacity).toBeLessThanOrEqual(0.22)
  })
})
