import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) {
            // Pokédex ve hamle sözlükleri ana paketten ayrı yüklenir.
            if (id.includes('fullPokedex.json') || id.includes('fullMoves.json')) return 'pokedex-data'
            return undefined
          }
          if (id.includes('react-dom') || id.includes('/react/') || id.includes('scheduler')) return 'react-vendor'
          if (id.includes('lucide-react')) return 'icons'
          if (id.includes('canvas-confetti')) return 'confetti'
          return 'vendor'
        },
      },
    },
  },
})
