import { describe, expect, it } from 'vitest'
import { dayPhase, gameTimeAt, MAP_TINT_MAX_OPACITY, mapTint } from './dayNight'

describe('oyun saati', () => {
  it.each([
    [0, 'day', 6, 900],
    [450_000, 'day', 12, 450],
    [900_000, 'night', 18, 900],
    [1_350_000, 'night', 0, 450],
    [1_800_000, 'day', 6, 900],
    [6_300_000, 'night', 18, 900],
  ])('%i ms oyun süresinde vakit, saat ve kalan süre', (ms, period, hour, remainingSeconds) => {
    expect(gameTimeAt(ms)).toEqual({ period, hour, remainingSeconds })
  })

  it('karşılaşmalar tam 15 dakikada, ışık geçişinin ortasında değişir', () => {
    expect(gameTimeAt(899_999)).toMatchObject({ period: 'day', remainingSeconds: 1 })
    expect(gameTimeAt(1_799_999)).toMatchObject({ period: 'night', remainingSeconds: 1 })
    for (const ms of [900_000, 1_800_000]) {
      expect(mapTint('verdant-meadow', gameTimeAt(ms).hour).nightAmount).toBe(0.5)
    }
  })

  it('geçersiz kayıt süresini yeni maceranın başlangıcına döndürür', () => {
    for (const ms of [-1, NaN, Infinity]) expect(gameTimeAt(ms)).toEqual(gameTimeAt(0))
  })
})

describe('dayPhase', () => {
  it('saati dört evreye böler', () => {
    expect(dayPhase(6)).toBe('dawn')
    expect(dayPhase(12)).toBe('day')
    expect(dayPhase(18)).toBe('dusk')
    expect(dayPhase(23)).toBe('night')
    expect(dayPhase(2)).toBe('night')
  })

  it('sınır saatlerini doğru evreye yazar', () => {
    expect(dayPhase(5)).toBe('dawn')
    expect(dayPhase(7)).toBe('day')
    expect(dayPhase(17)).toBe('dusk')
    expect(dayPhase(19)).toBe('night')
  })

  it('negatif ve 24 üstü saati sarar', () => {
    expect(dayPhase(-1)).toBe('night')
    expect(dayPhase(25)).toBe('night')
    expect(dayPhase(29)).toBe('dawn')
  })
})

describe('mapTint', () => {
  it.each([
    [5, 1, 0], [6, 0.5, 1], [7, 0, 0],
    [17, 0, 0], [18, 0.5, 1], [19, 1, 0], [24, 1, 0],
  ])('%s saatinde gece ve alacakaranlık paylarını hesaplar', (hour, nightAmount, twilight) => {
    expect(mapTint('verdant-meadow', hour)).toMatchObject({ nightAmount, twilight })
  })

  it('şafak ve akşam geçişleri birbirinin tersidir ve gün sınırında sarar', () => {
    const morning = mapTint('azure-coast', 6.5)
    const evening = mapTint('azure-coast', 17.5)
    expect(morning.nightAmount).toBe(0.15625)
    expect(morning.nightAmount).toBe(evening.nightAmount)
    expect(morning.twilight).toBe(evening.twilight)
    expect(mapTint('azure-coast', -6.5)).toEqual(evening)
  })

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
    expect(mapTint('bilinmeyen', 18).color).toBe('#f59e0b')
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
