import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const css = readFileSync(join(root, 'src/index.css'), 'utf8')

function themeBlock(selector) {
  const start = css.indexOf(selector)
  if (start < 0) throw new Error(`Tema bloğu bulunamadı: ${selector}`)
  const open = css.indexOf('{', start)
  const close = css.indexOf('}', open)
  const block = css.slice(open + 1, close)
  const vars = {}
  for (const match of block.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)) vars[match[1]] = match[2]
  return vars
}

function luminance(hex) {
  const channels = hex.replace('#', '').match(/../g).map(part => parseInt(part, 16) / 255)
    .map(value => value <= 0.03928 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4))
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
}

function contrast(a, b) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (high + 0.05) / (low + 0.05)
}

const pairs = [
  ['ink', 'paper'], ['muted', 'paper'], ['accent', 'paper'], ['accent', 'accent-soft'],
  ['warn', 'warn-soft'], ['success', 'success-soft'], ['danger', 'paper'],
  ['paper', 'accent'], ['paper', 'ink'],
]

const themes = {
  pastel: themeBlock(':root {'),
  cyber: themeBlock('[data-theme=cyber] {'),
}

let failed = 0
for (const [name, vars] of Object.entries(themes)) {
  console.log(`\n== ${name}`)
  for (const [fg, bg] of pairs) {
    if (!vars[fg] || !vars[bg]) {
      console.log(`${fg}/${bg}: değişken eksik`)
      failed += 1
      continue
    }
    const ratio = contrast(vars[fg], vars[bg])
    const ok = ratio >= 4.5
    if (!ok) failed += 1
    console.log(`${fg}/${bg}: ${ratio.toFixed(2)}:1 ${ok ? 'GEÇTİ' : 'KALDI'}`)
  }
}

if (failed) {
  console.error(`\n${failed} kontrast çifti 4.5:1 altında.`)
  process.exit(1)
}
console.log('\nTüm metin çiftleri 4.5:1 üstünde.')
