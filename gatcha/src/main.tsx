import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

// Oyun kabuğu ilk boyamadan sonra yüklenir; Pokédex verisi ana paketten ayrı kalır.
const App = lazy(() => import('./App.tsx'))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={<div className="boot-splash">PokéBattle Stadium yükleniyor…</div>}>
      <App />
    </Suspense>
  </StrictMode>,
)
