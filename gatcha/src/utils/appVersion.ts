export const APP_VERSION = 'v0.72'

declare const __APP_CODE_HASH__: string | undefined

export const RUNNING_CODE_HASH: string =
  typeof __APP_CODE_HASH__ === 'string' && __APP_CODE_HASH__.length > 0
    ? __APP_CODE_HASH__
    : 'dev'
