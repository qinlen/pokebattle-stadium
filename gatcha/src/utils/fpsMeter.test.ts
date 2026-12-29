import { describe, expect, it, vi, beforeEach } from 'vitest'
import { getFpsCounterEnabled, setFpsCounterEnabled, subscribeFpsCounter } from './fpsMeter'

describe('fpsMeter', () => {
  beforeEach(() => {
    setFpsCounterEnabled(false)
  })

  it('varsayılan olarak kapalı başlar ve açılıp kapatılabilir', () => {
    expect(getFpsCounterEnabled()).toBe(false)
    setFpsCounterEnabled(true)
    expect(getFpsCounterEnabled()).toBe(true)
    setFpsCounterEnabled(false)
    expect(getFpsCounterEnabled()).toBe(false)
  })

  it('abonelere yalnızca durum gerçekten değiştiğinde bildirim gönderir', () => {
    const listener = vi.fn()
    const unsub = subscribeFpsCounter(listener)

    setFpsCounterEnabled(false)
    expect(listener).not.toHaveBeenCalled()

    setFpsCounterEnabled(true)
    expect(listener).toHaveBeenCalledTimes(1)
    expect(listener).toHaveBeenLastCalledWith(true)

    setFpsCounterEnabled(true)
    expect(listener).toHaveBeenCalledTimes(1)

    unsub()
    setFpsCounterEnabled(false)
    expect(listener).toHaveBeenCalledTimes(1)
  })
})
