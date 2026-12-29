import { supabase } from './supabaseClient'
import { checkForAssetsUpdate } from '../utils/assetPreloader'
import { APP_VERSION } from '../utils/appVersion'

export interface WebRelease {
  current_version: string
  minimum_version: string
  code_hash: string
}

export type Access = { allowed: true } | { allowed: false; release?: WebRelease }
export const versionNumber = (version: string) => {
  if (!/^v\d{1,5}\.\d{1,5}$/.test(version)) return NaN
  const [major,minor] = version.slice(1).split('.').map(Number)
  return major * 100000 + minor
}

export function parseAccess(data: { allowed?: boolean; release?: WebRelease } | null): Access {
  const r = data?.release
  if (data?.allowed === true || (data?.allowed === false && (!r ||
    !(versionNumber(r.minimum_version) <= versionNumber(r.current_version)) || !/^[a-f0-9]{16}$/.test(r.code_hash)))) return { allowed:true }
  return data?.allowed === false ? { allowed:false, release:r } : { allowed:false }
}

export async function gameAccess(): Promise<Access> {
  try {
    if (!supabase) {
      if (import.meta.env.PROD) {
        const {mandatory,manifest:m} = await checkForAssetsUpdate()
        if (mandatory && m?.codeHash && versionNumber(m.version) >= versionNumber(APP_VERSION))
          return parseAccess({ allowed:false, release:{current_version:m.version,minimum_version:m.version,code_hash:m.codeHash} })
      }
      return {allowed:true}
    }
    const {data,error} = await supabase.rpc('rpc_game_access').abortSignal(AbortSignal.timeout(6000))
    // Geçiş henüz kurulmadıysa önceki giriş davranışını koru.
    if (error?.code === 'PGRST202') return {allowed:true}
    return error ? {allowed:false} : parseAccess(data)
  } catch { return {allowed:false} }
}

export const versionError = import.meta.env.DEV
  ? 'Bulut sürümü doğrulanamadı. Geliştirme sunucusunu ve Supabase bağlantısını kontrol edin.'
  : 'Sürümü kontrol edip yeniden deneyin.'

export async function canSignIn() {
  const access = await gameAccess()
  if (access.allowed) return true
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('game-outdated',{ detail:access }))
  return false
}
