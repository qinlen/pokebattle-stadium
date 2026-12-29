import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  cancelPendingSave,
  commitScheduledSave,
  createSaveScheduleState,
  CRITICAL_SAVE_DELAY_MS,
  flushSaveOnLeave,
  scheduleSave,
  WALK_MAX_WAIT_MS,
  WALK_SAVE_DELAY_MS,
  type SaveSchedulerEnv,
} from './saveScheduler'

describe('saveScheduler (kritik dirty, 1800ms tavan, bulut flush ve starvation koruması)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  function makeEnv() {
    const idleCallbacks = new Map<number, () => void>()
    let nextIdleId = 1
    const env: SaveSchedulerEnv = {
      now: () => Date.now(),
      setTimeout: (fn, ms) => setTimeout(fn, ms),
      clearTimeout: (id) => clearTimeout(id),
      requestIdleCallback: (fn) => {
        const id = nextIdleId++
        idleCallbacks.set(id, fn)
        return id
      },
      cancelIdleCallback: (id) => {
        idleCallbacks.delete(id)
      },
    }
    return {
      env,
      runIdle: () => {
        const fns = [...idleCallbacks.values()]
        idleCallbacks.clear()
        for (const fn of fns) fn()
      },
      pendingIdleCount: () => idleCallbacks.size,
    }
  }

  it('kritik değişiklik sonrası kesintisiz yürüyüş adımları gelse bile tam 400 ms içinde yazar', () => {
    const { env, pendingIdleCount } = makeEnv()
    const state = createSaveScheduleState()
    const save = vi.fn(() => true)

    scheduleSave(state, env, true, save)
    for (let step = 1; step <= 3; step++) {
      vi.advanceTimersByTime(100)
      scheduleSave(state, env, false, save)
    }
    expect(save).not.toHaveBeenCalled()

    vi.advanceTimersByTime(100)
    expect(save).toHaveBeenCalledTimes(1)
    expect(pendingIdleCount()).toBe(0)
    expect(state.criticalDirty).toBe(false)
    expect(state.dirty).toBe(false)
  })

  it('idle callback hiç ateşlenmese bile tam 1800 ms (WALK_MAX_WAIT_MS) dolduğunda senkron yazar', () => {
    const { env, pendingIdleCount, runIdle } = makeEnv()
    const state = createSaveScheduleState()
    const save = vi.fn(() => true)

    scheduleSave(state, env, false, save)
    vi.advanceTimersByTime(WALK_SAVE_DELAY_MS)
    expect(save).not.toHaveBeenCalled()
    expect(pendingIdleCount()).toBe(1)

    // 1799 ms'de henüz yazılmadı, 1800 ms'de idle ateşlenmese bile kesin yazılır
    vi.advanceTimersByTime(WALK_MAX_WAIT_MS - WALK_SAVE_DELAY_MS - 1)
    expect(save).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(save).toHaveBeenCalledTimes(1)
    expect(pendingIdleCount()).toBe(0)
    expect(state.dirty).toBe(false)

    // Eski idle artık iptal edildiği için ikinci kez yazmaz
    runIdle()
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('salt yürüyüşte 16 kesintisiz adım (3200 ms) boyunca en fazla 1-2 kez yazar, starvation olmaz', () => {
    const { env } = makeEnv()
    const state = createSaveScheduleState()
    const save = vi.fn(() => true)

    for (let step = 0; step < 16; step++) {
      scheduleSave(state, env, false, save)
      vi.advanceTimersByTime(200)
    }
    expect(save.mock.calls.length).toBeGreaterThanOrEqual(1)
    expect(save.mock.calls.length).toBeLessThanOrEqual(2)
  })

  it('yerel dirty temizlenmiş olsa bile bekleyen bulut gönderimini pagehide/leave anında atlamaz', () => {
    const { env } = makeEnv()
    const state = createSaveScheduleState()
    const order: string[] = []
    let cloudDirty = false

    const save = vi.fn(() => {
      order.push('localSave')
      cloudDirty = true
      return true
    })
    const pushCloud = vi.fn(() => {
      order.push('pushCloud')
      cloudDirty = false
    })

    // 1. Önce zamanlayıcıyla yerel kayıt tamamlanır -> state.dirty = false, ama cloudDirty = true kalır
    scheduleSave(state, env, true, save)
    vi.advanceTimersByTime(CRITICAL_SAVE_DELAY_MS)
    expect(state.dirty).toBe(false)
    expect(cloudDirty).toBe(true)

    // 2. pagehide gelir -> yerel tekrar yazılmaz ama bekleyen bulut gönderimi kesinlikle çağrılır!
    flushSaveOnLeave(state, env, save, () => cloudDirty, pushCloud)
    expect(save).toHaveBeenCalledTimes(1)
    expect(pushCloud).toHaveBeenCalledTimes(1)
    expect(order).toEqual(['localSave', 'pushCloud'])

    // 3. Yerel kayıt hâlâ dirty iken pagehide gelirse ÖNCE yerel kayıt, SONRA bulut gönderimi yapılır
    order.length = 0
    scheduleSave(state, env, true, save)
    flushSaveOnLeave(state, env, save, () => cloudDirty, pushCloud)
    expect(order).toEqual(['localSave', 'pushCloud'])
  })

  it('kayıt başarısız olursa criticalDirty bayrağını korur ve bulut gönderimini çağırmaz', () => {
    const { env } = makeEnv()
    const state = createSaveScheduleState()
    const save = vi.fn<() => boolean>().mockReturnValueOnce(false).mockReturnValueOnce(true)
    const pushCloud = vi.fn()

    scheduleSave(state, env, true, save)
    flushSaveOnLeave(state, env, save, () => true, pushCloud)
    expect(pushCloud).not.toHaveBeenCalled()
    expect(state.criticalDirty).toBe(true)

    // Kurtarma: sonraki deneme başarılı olunca hem yerel hem bulut tamamlanır
    flushSaveOnLeave(state, env, save, () => true, pushCloud)
    expect(pushCloud).toHaveBeenCalledTimes(1)
    expect(state.criticalDirty).toBe(false)
  })

  it('cleanup iptal edildiğinde criticalDirty ve criticalSince durumunu korur', () => {
    const { env } = makeEnv()
    const state = createSaveScheduleState()
    const save = vi.fn(() => true)

    scheduleSave(state, env, true, save)
    cancelPendingSave(state, env)
    expect(state.criticalDirty).toBe(true)
    expect(state.criticalSince).not.toBeNull()
    expect(commitScheduledSave(state, env, save)).toBe(true)
  })
})
