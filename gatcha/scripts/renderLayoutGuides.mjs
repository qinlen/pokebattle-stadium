import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

const outDir = path.resolve(process.cwd(), process.argv[2] || 'scratch/layout_guides')
fs.mkdirSync(outDir, { recursive: true })

const layouts = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'src/data/mapLayouts.json'), 'utf8'),
)

const TILE_PX = 64
const COLS = 12
const ROWS = 15
const WIDTH = COLS * TILE_PX // 768
const HEIGHT = ROWS * TILE_PX // 960

const BASE_COLORS = {
  '#': [0x1f, 0x5f, 0x3a],
  R: [0x7a, 0x6a, 0x58],
  h: [0xe0, 0x48, 0x3e],
  H: [0xff, 0x8a, 0x80],
  m: [0x2f, 0x6f, 0xd6],
  M: [0x82, 0xb1, 0xff],
  ',': [0xb9, 0xde, 0x7a],
  '.': [0xd9, 0xb9, 0x8a],
  '=': [0x8d, 0x5a, 0x2b],
  '^': [0xc9, 0xc2, 0xb5],
  g: [0x3f, 0xae, 0x3f],
  w: [0x3f, 0xa9, 0xe0],
  c: [0xb0, 0x5c, 0xe0],
  s: [0xff, 0xc8, 0x3d],
  P: [0x7b, 0x4d, 0xff],
}

const HAZARD_COLORS = {
  'crimson-caldera': [0xff, 0x5a, 0x1f],
  'obsidian-mines': [0x1a, 0x1a, 0x24],
  'aether-ruins': [0xc9, 0xd7, 0xff],
  'apex-sanctum': [0xea, 0xf4, 0xff],
}

// Precompute CRC32 table
const crcTable = new Uint32Array(256)
for (let i = 0; i < 256; i++) {
  let c = i
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1)
  }
  crcTable[i] = c >>> 0
}

function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii')
  const lenBuf = Buffer.alloc(4)
  lenBuf.writeUInt32BE(data.length, 0)
  const crcInput = Buffer.concat([typeBuf, data])
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(crcInput), 0)
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf])
}

function encodePngRgba(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // color type RGBA
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  const rowStride = width * 4 + 1
  const raw = Buffer.alloc(rowStride * height)
  for (let y = 0; y < height; y++) {
    const rowStart = y * rowStride
    raw[rowStart] = 0 // filter byte 0
    rgba.copy(raw, rowStart + 1, y * width * 4, (y + 1) * width * 4)
  }

  const compressed = zlib.deflateSync(raw, { level: 6 })
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ])
}

for (const [regionId, data] of Object.entries(layouts)) {
  const rgba = Buffer.alloc(WIDTH * HEIGHT * 4)
  const hazardRgb = HAZARD_COLORS[regionId] || [0x1a, 0x1a, 0x24]

  for (let ty = 0; ty < ROWS; ty++) {
    const row = data.rows[ty]
    for (let tx = 0; tx < COLS; tx++) {
      const ch = row[tx]
      const [r, g, b] = ch === '~' ? hazardRgb : (BASE_COLORS[ch] || [0x00, 0x00, 0x00])
      for (let py = 0; py < TILE_PX; py++) {
        const imgY = ty * TILE_PX + py
        for (let px = 0; px < TILE_PX; px++) {
          const imgX = tx * TILE_PX + px
          const idx = (imgY * WIDTH + imgX) * 4
          rgba[idx] = r
          rgba[idx + 1] = g
          rgba[idx + 2] = b
          rgba[idx + 3] = 255
        }
      }
    }
  }

  const png = encodePngRgba(WIDTH, HEIGHT, rgba)
  const outPath = path.join(outDir, `${regionId}.png`)
  fs.writeFileSync(outPath, png)
  console.log(`Rendered ${outPath}`)
}
