import { Component, StrictMode, Suspense, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './game-skin.css'
import { SAVE_KEY } from './utils/saveSchema'
import { loadSnapshots, restoreSnapshot } from './utils/saveHistory'
import { I18nProvider, readStoredLanguage, translate } from './i18n'
import { telemetry } from './services/telemetry'
import { applyPendingUpdate, canAutoReloadForBuild, markAutoReloadAttempt } from './utils/assetPreloader'
import { isChunkLoadError, lazyWithRetry, recoverFromChunkError } from './utils/lazyWithRetry'
import { FpsCounter } from './components/FpsCounter'

// Zorunlu güncelleme sonrası eklenen geçici ?v= önbellek kırma parametresini adres çubuğundan temizle.
if (typeof window !== 'undefined' && window.location.search.includes('v=')) {
  try {
    const cleanUrl = new URL(window.location.href)
    if (cleanUrl.searchParams.has('v')) {
      cleanUrl.searchParams.delete('v')
      window.history.replaceState(null, '', cleanUrl.pathname + cleanUrl.search + cleanUrl.hash)
    }
  } catch {
    // ignore
  }
}

// Yeni sürüm yayınlandığında eski lazy chunk yüklenemezse kullanıcıyı bekletmeden yeni sürüme yenile.
if (import.meta.env.PROD && typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault()
    if (canAutoReloadForBuild('preload-error')) {
      markAutoReloadAttempt('preload-error')
      void applyPendingUpdate()
    }
  })
}

// Oyun kabuğu ilk boyamadan sonra yüklenir; Pokédex verisi ana paketten ayrı kalır.
const App = lazyWithRetry(() => import('./App.tsx'))

class GameErrorBoundary extends Component<{ children: ReactNode }, { error: string; isChunkError: boolean; copied: boolean }> {
  state = { error: '', isChunkError: false, copied: false }

  static getDerivedStateFromError(error: unknown) {
    return {
      error: String(error) || 'Bilinmeyen hata',
      isChunkError: isChunkLoadError(error),
      copied: false,
    }
  }

  componentDidCatch(error: unknown) {
    if (isChunkLoadError(error)) {
      recoverFromChunkError('boundary-chunk')
      return
    }
    telemetry.trackError(String(error), 'GameErrorBoundary')
  }

  private handleDownloadSave = () => {
    try {
      const raw = localStorage.getItem(SAVE_KEY)
      if (!raw) return
      const blob = new Blob([raw], { type: 'application/json;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `pokebattle-kurtarma-${new Date().toISOString().slice(0, 10)}.json`
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      // Depolama erişilemiyorsa sessiz geç.
    }
  }

  private handleRestoreSnapshot = () => {
    const latest = loadSnapshots()[0]
    if (!latest) return
    if (restoreSnapshot(latest.id, SAVE_KEY)) {
      window.location.reload()
    }
  }

  private handleCopyError = async () => {
    try {
      await navigator.clipboard.writeText(this.state.error)
      this.setState({ copied: true })
    } catch {
      this.setState({ copied: false })
    }
  }

  render() {
    if (!this.state.error) return this.props.children
    const lang = readStoredLanguage()
    if (this.state.isChunkError) {
      return (
        <div className="boot-splash p-4" role="alert">
          <div className="w-full max-w-md rounded-2xl border-2 border-teal-500/50 bg-white/95 p-5 text-center text-slate-900 shadow-xl">
            <h1 className="text-lg font-extrabold">
              {lang === 'en' ? 'New Game Version Live' : 'Yeni Oyun Sürümü Yayınlandı'}
            </h1>
            <p className="mt-1.5 text-xs font-medium text-slate-600">
              {lang === 'en'
                ? 'Your progress is saved. Refresh now to load the latest files.'
                : 'İlerlemen güvenle kaydedildi. Güncel oyun dosyalarını yüklemek için sayfayı yenile.'}
            </p>
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                onClick={() => { void applyPendingUpdate({ buildId: `sync-${Date.now()}` }) }}
                className="rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-extrabold text-white shadow hover:bg-teal-800"
              >
                {translate(lang, 'updater.mandatoryReloadBtn')}
              </button>
            </div>
          </div>
        </div>
      )
    }
    const hasSnapshot = loadSnapshots().length > 0
    return (
      <div className="boot-splash p-4" role="alert">
        <div className="w-full max-w-xl rounded-2xl border border-amber-500/40 bg-white/90 p-5 text-center text-slate-900 shadow-xl">
          <h1 className="text-lg font-extrabold">{translate(lang, 'error.boundaryTitle')}</h1>
          <p className="mt-1 text-xs font-medium text-slate-600">
            {translate(lang, 'error.boundaryBody')}
          </p>
          <code className="my-3 block max-h-32 overflow-auto break-words rounded-lg bg-slate-100 p-2 text-left text-xs text-rose-700">
            {this.state.error}
          </code>
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-bold">
            <button type="button" onClick={this.handleDownloadSave} className="rounded-lg bg-teal-700 px-3 py-2 text-white">
              {translate(lang, 'error.downloadSave')}
            </button>
            {hasSnapshot && (
              <button type="button" onClick={this.handleRestoreSnapshot} className="rounded-lg bg-amber-500 px-3 py-2 text-slate-950">
                {translate(lang, 'error.restoreSnapshot')}
              </button>
            )}
            <button type="button" onClick={() => { void this.handleCopyError() }} className="rounded-lg border border-slate-300 px-3 py-2">
              {this.state.copied ? translate(lang, 'error.copied') : translate(lang, 'error.copyError')}
            </button>
            <button type="button" onClick={() => window.location.reload()} className="rounded-lg border border-slate-300 px-3 py-2">
              {translate(lang, 'error.reload')}
            </button>
          </div>
        </div>
      </div>
    )
  }
}

function BrandedSplash() {
  const lang = readStoredLanguage()
  return (
    <div className="boot-splash" role="status" aria-live="polite">
      <div className="splash-card">
        <div className="splash-ball" aria-hidden="true" />
        <strong className="splash-title">PokéBattle Stadium</strong>
        <span className="splash-sub">{translate(lang, 'splash.tagline')}</span>
      </div>
    </div>
  )
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {})
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GameErrorBoundary>
      <I18nProvider>
        <Suspense fallback={<BrandedSplash />}>
          <App />
        </Suspense>
        <FpsCounter />
      </I18nProvider>
    </GameErrorBoundary>
  </StrictMode>,
)
