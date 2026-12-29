export interface SaveScheduleState {
  criticalDirty: boolean
  dirty: boolean
  dirtySince: number | null
  criticalSince: number | null
  timerId: ReturnType<typeof setTimeout> | null
  deadlineTimerId: ReturnType<typeof setTimeout> | null
  idleId: number | null
}

export interface SaveSchedulerEnv {
  now?: () => number
  setTimeout: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>
  clearTimeout: (id: ReturnType<typeof setTimeout>) => void
  requestIdleCallback?: (fn: () => void, opts?: { timeout: number }) => number
  cancelIdleCallback?: (id: number) => void
}

export const CRITICAL_SAVE_DELAY_MS = 400
export const WALK_SAVE_DELAY_MS = 900
export const WALK_MAX_WAIT_MS = 1800

export function createSaveScheduleState(): SaveScheduleState {
  return {
    criticalDirty: false,
    dirty: false,
    dirtySince: null,
    criticalSince: null,
    timerId: null,
    deadlineTimerId: null,
    idleId: null,
  }
}

export function cancelPendingSave(state: SaveScheduleState, env: SaveSchedulerEnv): void {
  if (state.timerId !== null) {
    env.clearTimeout(state.timerId)
    state.timerId = null
  }
  if (state.deadlineTimerId !== null) {
    env.clearTimeout(state.deadlineTimerId)
    state.deadlineTimerId = null
  }
  if (state.idleId !== null && env.cancelIdleCallback) {
    env.cancelIdleCallback(state.idleId)
    state.idleId = null
  }
}

export function commitScheduledSave(state: SaveScheduleState, env: SaveSchedulerEnv, saveFn: () => boolean): boolean {
  cancelPendingSave(state, env)
  const ok = saveFn()
  if (ok) {
    state.dirty = false
    state.criticalDirty = false
    state.dirtySince = null
    state.criticalSince = null
  }
  return ok
}

/**
 * Sayfa gizlenirken/kapanırken/yenilenirken:
 * 1) Yerel dirty varsa önce senkron yerel kayıt yapar.
 * 2) Yerel dirty zaten temizlenmiş olsa bile bekleyen bulut gönderimi (isCloudDirty)
 *    varsa pushCloudFn çağrısını atlamaz.
 */
export function flushSaveOnLeave(
  state: SaveScheduleState,
  env: SaveSchedulerEnv,
  saveFn: () => boolean,
  isCloudDirty: () => boolean,
  pushCloudFn?: () => void,
): boolean {
  const localOk = state.dirty ? commitScheduledSave(state, env, saveFn) : true
  if (localOk && isCloudDirty() && pushCloudFn) {
    pushCloudFn()
  }
  return localOk
}

/**
 * Kritik değişiklik en geç CRITICAL_SAVE_DELAY_MS (400 ms) içinde senkron yazılır.
 * Salt yürüyüş güncellemeleri 900 ms + idle kullanır; ancak idle callback gecikse veya
 * hiç çalışmasa bile paralel `deadlineTimerId` sayesinde WALK_MAX_WAIT_MS (1800 ms)
 * sınırı kesinlikle aşılmaz.
 */
export function scheduleSave(
  state: SaveScheduleState,
  env: SaveSchedulerEnv,
  criticalChanged: boolean,
  saveFn: () => boolean,
): void {
  const now = env.now ? env.now() : Date.now()
  cancelPendingSave(state, env)
  state.dirty = true
  if (state.dirtySince === null) state.dirtySince = now
  if (criticalChanged) {
    state.criticalDirty = true
    if (state.criticalSince === null) state.criticalSince = now
  }

  const isCritical = state.criticalDirty
  let delay: number
  if (isCritical) {
    const elapsed = now - (state.criticalSince ?? now)
    delay = Math.max(0, CRITICAL_SAVE_DELAY_MS - elapsed)
  } else {
    const elapsed = now - (state.dirtySince ?? now)
    const maxRemaining = Math.max(0, WALK_MAX_WAIT_MS - elapsed)
    delay = Math.min(WALK_SAVE_DELAY_MS, maxRemaining)
  }

  state.timerId = env.setTimeout(() => {
    state.timerId = null
    const nowAtFire = env.now ? env.now() : Date.now()
    const maxRemaining = state.dirtySince !== null
      ? Math.max(0, WALK_MAX_WAIT_MS - (nowAtFire - state.dirtySince))
      : 0
    if (!isCritical && !state.criticalDirty && maxRemaining > 0 && env.requestIdleCallback) {
      state.idleId = env.requestIdleCallback(() => {
        state.idleId = null
        commitScheduledSave(state, env, saveFn)
      }, { timeout: maxRemaining })
      // Idle callback tarayıcı tarafından geciktirilse bile 1800 ms tavanını kesin koru.
      state.deadlineTimerId = env.setTimeout(() => {
        state.deadlineTimerId = null
        commitScheduledSave(state, env, saveFn)
      }, maxRemaining)
    } else {
      commitScheduledSave(state, env, saveFn)
    }
  }, delay)
}
