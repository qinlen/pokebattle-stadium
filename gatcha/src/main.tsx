import { Component, StrictMode, Suspense, lazy, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

// Oyun kabuğu ilk boyamadan sonra yüklenir; Pokédex verisi ana paketten ayrı kalır.
const App = lazy(() => import('./App.tsx'))

class GameErrorBoundary extends Component<{ children: ReactNode }> {
  state = { error: '' }

  static getDerivedStateFromError(error: unknown) {
    return { error: String(error) || 'Bilinmeyen hata' }
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="boot-splash" role="alert">
        <div className="max-w-xl break-words p-5 text-center">
          <p>Oyun görüntülenemedi.</p>
          <code className="block my-3 text-sm">{this.state.error}</code>
          <button className="underline" onClick={() => window.location.reload()}>Oyunu yeniden yükle</button>
        </div>
      </div>
    )
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GameErrorBoundary>
      <Suspense fallback={<div className="boot-splash">PokéBattle Stadium yükleniyor…</div>}>
        <App />
      </Suspense>
    </GameErrorBoundary>
  </StrictMode>,
)
