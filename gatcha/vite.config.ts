import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { dailySummonApi } from './server/dailySummon'
import { APP_VERSION } from './src/utils/appVersion'

const LARGE_IMAGE_BYTES = 80 * 1024
const VIDEO_RE = /\.(mp4|webm|ogv)$/i
const IMAGE_RE = /\.(webp|png|jpe?g|avif)$/i
const CORE_CHUNK_RE = /(?:^|\/)(?:MapScreen|BattleScreen)-[^/]+\.(?:js|css)$/
const CODE_SOURCE_RE = /\.(ts|tsx|css|json)$/i

function computeSourceCodeHash(): string {
  const hash = createHash('sha256')
  hash.update(APP_VERSION)
  const srcRoot = resolve('src')
  const walk = (dir: string) => {
    for (const name of readdirSync(dir).sort()) {
      const full = join(dir, name)
      const st = statSync(full)
      if (st.isDirectory()) {
        if (name === 'assets' || name === '__tests__') continue
        walk(full)
      } else if (CODE_SOURCE_RE.test(name) && !name.endsWith('.test.ts') && !name.endsWith('.test.tsx')) {
        hash.update(full.slice(srcRoot.length))
        hash.update(readFileSync(full))
      }
    }
  }
  walk(srcRoot)
  try {
    hash.update(readFileSync(resolve('index.html')))
  } catch {
    // ignore if index.html missing in edge test
  }
  return hash.digest('hex').slice(0, 16)
}

const SOURCE_CODE_HASH = computeSourceCodeHash()

function assetManifestPlugin(): Plugin {
  let base = './'
  return {
    name: 'pokebattle-asset-manifest',
    apply: 'build',
    configResolved(config) {
      base = config.base || './'
    },
    transformIndexHtml() {
      return [{ tag: 'meta', attrs: { name: 'game-build', content: SOURCE_CODE_HASH }, injectTo: 'head' }]
    },
    generateBundle(_options, bundle) {
      const assets: Array<{ url: string; size: number; kind: 'video' | 'image' | 'code' }> = []
      const hash = createHash('sha256')
      hash.update(APP_VERSION)
      hash.update(SOURCE_CODE_HASH)

      const normalizedBase = base.endsWith('/') ? base : `${base}/`

      for (const item of Object.values(bundle).sort((a, b) => a.fileName.localeCompare(b.fileName))) {
        const { fileName } = item
        const size = item.type === 'asset'
          ? (typeof item.source === 'string' ? Buffer.byteLength(item.source, 'utf8') : item.source.byteLength)
          : Buffer.byteLength(item.code, 'utf8')

        let kind: 'video' | 'image' | 'code' | null = null
        if (VIDEO_RE.test(fileName)) kind = 'video'
        else if (IMAGE_RE.test(fileName) && size >= LARGE_IMAGE_BYTES) kind = 'image'
        else if (CORE_CHUNK_RE.test(fileName)) kind = 'code'

        if (!kind) continue
        const url = normalizedBase === './' ? `./${fileName}` : `${normalizedBase}${fileName}`
        assets.push({ url, size, kind })
        hash.update(`${fileName}:${size};`)
      }

      const totalBytes = assets.reduce((sum, entry) => sum + entry.size, 0)
      const manifest = {
        version: APP_VERSION,
        buildId: `${APP_VERSION}-${hash.digest('hex').slice(0, 8)}`,
        codeHash: SOURCE_CODE_HASH,
        mandatory: true,
        generatedAt: new Date().toISOString(),
        totalBytes,
        assets,
      }

      this.emitFile({
        type: 'asset',
        fileName: 'asset-manifest.json',
        source: JSON.stringify(manifest, null, 2),
      })
    },
  }
}

export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? './',
  define: {
    __APP_CODE_HASH__: JSON.stringify(SOURCE_CODE_HASH),
  },
  plugins: [react(), dailySummonApi(), assetManifestPlugin()],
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
