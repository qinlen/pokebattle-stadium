import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { dailySummonApi } from './server/dailySummon'

export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? './',
  plugins: [react(), dailySummonApi()],
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) {
            // Pokédex, hamle ve lore verileri ayrı parçalarda tutulur; lore yalnız modal açılınca yüklenir.
            if (id.includes('fullPokedex.json') || id.includes('abilitiesDict.json')) return 'pokedex-species'
            if (id.includes('fullMoves.json')) return 'pokedex-moves'
            if (id.includes('pokedexLore.json')) return 'pokedex-lore'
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
