import { useCallback, useEffect, useRef, useState } from 'react'
import { Loader2, RefreshCw, ShieldAlert } from 'lucide-react'
import { useI18n } from '../i18n'
import { applyPendingUpdate, checkForAssetsUpdate, downloadMissingAssets } from '../utils/assetPreloader'
import { registerBeforeChunkReload } from '../utils/lazyWithRetry'
import { gameAccess, type Access } from '../services/gameAccess'
import { supabase } from '../services/supabaseClient'

interface Props {
  inBattle: boolean
  onBeforeReload: () => boolean
}

export function LiveUpdateGuard({ inBattle, onBeforeReload }: Props) {
  const { t, lang } = useI18n()
  const [access,setAccess] = useState<Access | null>(null)
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const save = useRef(onBeforeReload)
  save.current = onBeforeReload
  const seq = useRef(0)
  const check = useCallback(async (forced?: Access) => {
    const id = ++seq.current
    const next = forced ?? await gameAccess()
    if (id !== seq.current) return
    // Ağ hatası bilinen bir sürüm engelini kaldıramaz.
    setAccess(prev => !next.allowed && !next.release && prev && !prev.allowed && prev.release ? prev : next)
  }, [])

  useEffect(() => {
    registerBeforeChunkReload(() => { save.current() })
    const refresh = () => { if (!document.hidden) void check() }
    const denied = (e: Event) => { void check((e as CustomEvent<Access>).detail) }
    const channel = supabase?.channel('web-releases').on('postgres_changes',
      {event:'*',schema:'public',table:'game_releases'},refresh).subscribe()
    const timer = window.setInterval(refresh, supabase ? 15000 : 60000)
    window.addEventListener('game-outdated',denied)
    window.addEventListener('online',refresh)
    document.addEventListener('visibilitychange',refresh)
    void check()
    return () => {
      registerBeforeChunkReload(null)
      window.removeEventListener('game-outdated',denied)
      window.removeEventListener('online',refresh)
      document.removeEventListener('visibilitychange',refresh)
      window.clearInterval(timer)
      if (channel && supabase) void supabase.removeChannel(channel)
    }
  },[check])

  const blocked = !access?.allowed
  useEffect(() => {
    if (!blocked) { setError(''); return }
    const el = dialog.current
    el?.showModal()
    const stop = (e: KeyboardEvent) => {
      if (!el?.contains(e.target as Node) || !['Enter','Tab',' '].includes(e.key)) {
        e.stopImmediatePropagation()
        e.preventDefault()
      }
    }
    window.addEventListener('keydown',stop,true)
    return () => { el?.close(); window.removeEventListener('keydown',stop,true) }
  },[blocked])

  if (access?.allowed) return null
  const release = access?.release
  const version = release?.current_version ?? ''
  const en = lang === 'en'
  const network = en ? 'Cannot verify the game files. Check your connection and retry.' :
    'Oyun dosyaları doğrulanamadı. Bağlantını kontrol edip yeniden dene.'
  const apply = async () => {
    setBusy(true)
    setError('')
    try {
      const fresh = await gameAccess()
      if (fresh.allowed) { setAccess(fresh); return }
      if (!fresh.release) throw Error()
      setAccess(fresh)
      const {manifest,missingAssets} = await checkForAssetsUpdate({manifestUrl:'./asset-manifest.json?t=' + Date.now()})
      if (!manifest || manifest.version !== fresh.release.current_version || manifest.codeHash !== fresh.release.code_hash) throw Error()
      const code = missingAssets.filter(a => a.kind === 'code')
      if (code.length && !(await downloadMissingAssets(manifest,code,() => {},AbortSignal.timeout(15000))).ok) throw Error()
      const page = await fetch('./index.html?v=' + encodeURIComponent(manifest.buildId),{cache:'no-store',signal:AbortSignal.timeout(6000)})
      if (!page.ok || !page.headers.get('content-type')?.includes('text/html') ||
          !(await page.text()).includes('game-build" content="' + manifest.codeHash + '"')) throw Error()
      if (!save.current()) {
        setError(en ? 'Progress could not be saved yet. Retry before reloading.' : 'İlerleme henüz kaydedilemedi. Yenilemeden önce tekrar dene.')
        return
      }
      await applyPendingUpdate({buildId:manifest.buildId})
    } catch { setError(network) } finally { setBusy(false) }
  }
  return <dialog ref={dialog} onCancel={e => e.preventDefault()} role="alertdialog" aria-labelledby="mandatory-update-title"
    data-mandatory-update data-update-version={version}
    className="m-auto w-[min(92vw,440px)] rounded-3xl border-2 border-[var(--accent)] bg-[var(--paper)] p-6 text-[var(--ink)] shadow-2xl backdrop:bg-slate-950/80 backdrop:backdrop-blur-md">
    <div className="flex items-center gap-3">
      {!access || busy ? <Loader2 className="animate-spin"/> : <ShieldAlert className="shrink-0 text-[var(--accent)]"/>}
      <h2 id="mandatory-update-title" className="text-base font-black">{release ? t('updater.mandatoryManualTitle',{version}) :
        en ? 'Checking game version' : 'Oyun sürümü kontrol ediliyor'}</h2>
    </div>
    {access && <>
      <p className="mt-3 text-sm font-semibold">{error || (!release ? network : t('updater.mandatoryManualBody'))}</p>
      {release && inBattle && <p className="mt-2 text-xs">{en ? 'Your last saved progress will be kept. An unfinished battle may restart.' :
        'Son kaydın korunur. Tamamlanmamış savaş yeniden başlayabilir.'}</p>}
      <button type="button" data-mandatory-reload disabled={busy} onClick={() => release ? void apply() : void check()}
        className="mt-5 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-black text-[var(--paper)]">
        <RefreshCw size={16}/>{error || !release ? t('updater.retry') : t('updater.updateNowShort')}
      </button>
    </>}
  </dialog>
}
