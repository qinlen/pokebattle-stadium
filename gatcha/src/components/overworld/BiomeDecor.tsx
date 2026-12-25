import React, { useMemo } from 'react'
import { FIELD_NOTES } from '../../data/fieldNotes'
import { tileCode } from '../../data/worldMaps'
import type { WorldRegion } from '../../types/rpg'
import biomePropsSheet from '../../assets/maps/biome-props.webp'

type DecorKind =
  | 'lantern'
  | 'mine-crystal'
  | 'brazier'
  | 'vent'
  | 'obelisk'
  | 'rune'
  | 'gold-brazier'
  | 'sky-rune'
  | 'flowers'
  | 'shells'

const SPRITE_INDEX: Partial<Record<DecorKind, number>> = {
  lantern: 0,
  'mine-crystal': 1,
  brazier: 2,
  vent: 3,
  obelisk: 4,
  rune: 5,
  'gold-brazier': 6,
  'sky-rune': 7,
}

function sheetPos(index: number) {
  const col = index % 4
  const row = Math.floor(index / 4)
  return `${(col * 100) / 3}% ${row * 100}%`
}

interface DecorItem {
  tileX: number
  tileY: number
  replacesRock?: boolean
  x: number
  y: number
  kind: DecorKind
  width: number
  depth: number
  delay: string
  flip?: boolean
}

function seedHash(x: number, y: number, salt: number) {
  let h = (x * 374761393 + y * 668265263 + salt * 1442695041) | 0
  h = ((h ^ (h >> 13)) * 1274126177) | 0
  return Math.abs(h ^ (h >> 16))
}

function buildDecor(region: WorldRegion): DecorItem[] {
  const sign = FIELD_NOTES[region.id]
  const npcSet = new Set(region.npcs.map(n => `${n.x},${n.y}`))
  const items: DecorItem[] = []

  const nearSpecial = (x: number, y: number) => {
    if (sign && Math.abs(sign.x - x) <= 1 && Math.abs(sign.y - y) <= 1) return true
    if (npcSet.has(`${x},${y}`)) return true
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const t = region.tiles[y + dy]?.[x + dx]
        if (t === 'heal' || t === 'shop' || t === 'portal' || t === 'shrine') return true
        if (dx === 0 && dy === 0) continue
        if (Math.abs(dx) + Math.abs(dy) === 1 && npcSet.has(`${x + dx},${y + dy}`)) return true
      }
    }
    return false
  }

  for (let y = 1; y < region.height - 1; y++) {
    for (let x = 1; x < region.width - 1; x++) {
      if (nearSpecial(x, y)) continue
      const tile = region.tiles[y]?.[x]
      const code = tileCode(region, x, y) ?? ''
      const h = seedHash(x, y, region.order * 17)
      const adjWalkable = [
        region.tiles[y - 1]?.[x],
        region.tiles[y + 1]?.[x],
        region.tiles[y]?.[x - 1],
        region.tiles[y]?.[x + 1],
      ]
      const besideBridge = adjWalkable.includes('bridge')
      const besidePath = adjWalkable.includes('path') || adjWalkable.includes('stairs')
      const besideGround = adjWalkable.includes('ground') || besidePath
      const delay = `-${((h % 32) * 0.17).toFixed(2)}s`

      if (region.id === 'obsidian-mines' && code === 'R' && (besideBridge || besidePath || besideGround)) {
        if (besideBridge || (besidePath && h % 4 === 0)) {
          items.push({ tileX: x, tileY: y, replacesRock: true, x: x + 0.5, y: y + 0.9, kind: 'lantern', width: 1.04, depth: 30 + y * 2, delay })
        } else if (h % 3 === 0) {
          items.push({ tileX: x, tileY: y, replacesRock: true, x: x + 0.5, y: y + 0.88, kind: 'mine-crystal', width: 1.06, depth: 30 + y * 2, delay, flip: h % 2 === 0 })
        }
      } else if (region.id === 'crimson-caldera' && code === 'R' && (besideBridge || besidePath || besideGround)) {
        if (besideBridge || (besidePath && h % 4 === 0)) {
          items.push({ tileX: x, tileY: y, replacesRock: true, x: x + 0.5, y: y + 0.92, kind: 'brazier', width: 0.98, depth: 30 + y * 2, delay })
        } else if (h % 5 === 0) {
          items.push({ tileX: x, tileY: y, replacesRock: true, x: x + 0.5, y: y + 0.86, kind: 'vent', width: 1.12, depth: 30 + y * 2, delay })
        }
      } else if (region.id === 'aether-ruins' && code === 'R' && (besideBridge || besidePath || besideGround)) {
        if (besideBridge || (besidePath && h % 4 === 0)) {
          items.push({ tileX: x, tileY: y, replacesRock: true, x: x + 0.5, y: y + 0.94, kind: 'obelisk', width: 1.06, depth: 30 + y * 2, delay })
        } else if (h % 3 === 0) {
          items.push({ tileX: x, tileY: y, replacesRock: true, x: x + 0.5, y: y + 0.92, kind: 'rune', width: 0.92, depth: 30 + y * 2, delay, flip: h % 2 === 0 })
        }
      } else if (region.id === 'apex-sanctum' && code === 'R' && (besideBridge || besidePath || besideGround)) {
        if (besideBridge || (besidePath && h % 3 === 0)) {
          items.push({ tileX: x, tileY: y, replacesRock: true, x: x + 0.5, y: y + 0.92, kind: 'gold-brazier', width: 1.0, depth: 30 + y * 2, delay })
        } else if (h % 3 === 0) {
          items.push({ tileX: x, tileY: y, replacesRock: true, x: x + 0.5, y: y + 0.92, kind: 'sky-rune', width: 0.92, depth: 30 + y * 2, delay })
        }
      } else if (region.id === 'verdant-meadow' && tile === 'ground' && adjWalkable.includes('grass') && h % 4 === 0) {
        items.push({ tileX: x, tileY: y, x: x + 0.35 + ((h % 30) / 100), y: y + 0.72, kind: 'flowers', width: 0.44, depth: 4, delay })
      } else if (region.id === 'azure-coast' && tile === 'ground' && adjWalkable.includes('water') && h % 3 === 0) {
        items.push({ tileX: x, tileY: y, x: x + 0.35 + ((h % 30) / 100), y: y + 0.72, kind: 'shells', width: 0.42, depth: 4, delay })
      }
    }
  }
  return items
}

const decorKeyCache = new WeakMap<WorldRegion, Set<string>>()

/** TileGround bu karelerde üst üste taş/sütun çizmez; dekor doğrudan zemine oturur. */
export function decorTileKeys(region: WorldRegion): Set<string> {
  const cached = decorKeyCache.get(region)
  if (cached) return cached
  const keys = new Set<string>()
  for (const item of buildDecor(region)) {
    if (item.replacesRock) keys.add(`${item.tileX},${item.tileY}`)
  }
  decorKeyCache.set(region, keys)
  return keys
}

function GroundAccent({ kind }: { kind: 'flowers' | 'shells' }) {
  if (kind === 'flowers') {
    return (
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="15" cy="28" r="5" fill="#fda4af" />
        <circle cx="15" cy="28" r="2" fill="#fef08a" />
        <circle cx="29" cy="22" r="4.5" fill="#fde047" />
        <circle cx="29" cy="22" r="1.8" fill="#f97316" />
        <circle cx="24" cy="34" r="4" fill="#e0f2fe" />
        <circle cx="24" cy="34" r="1.6" fill="#facc15" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path d="M16 32c0-7 5-12 10-12s10 5 10 12z" fill="#fde68a" stroke="#92400e" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M26 20v12M21 22l4 10M31 22l-4 10" stroke="#b45309" strokeWidth="1.2" />
      <path d="M11 21l2.2 4.5 5 .7-3.6 3.5.8 5-4.4-2.3-4.4 2.3.8-5-3.6-3.5 5-.7z" fill="#fb7185" stroke="#881337" strokeWidth="1.2" />
    </svg>
  )
}

function LivingEffects({ kind }: { kind: DecorKind }) {
  if (kind === 'vent') {
    return (
      <span className="biome-fx-layer" aria-hidden="true">
        <i className="biome-smoke s1" />
        <i className="biome-smoke s2" />
        <i className="biome-smoke s3" />
        <i className="biome-ember e1" />
        <i className="biome-ember e2" />
      </span>
    )
  }
  if (kind === 'brazier' || kind === 'gold-brazier') {
    const cool = kind === 'gold-brazier'
    return (
      <span className="biome-fx-layer" aria-hidden="true">
        <i className={`biome-flame-glow ${cool ? 'is-sky' : ''}`} />
        <i className={`biome-ember e1 ${cool ? 'is-sky' : ''}`} />
        <i className={`biome-ember e2 ${cool ? 'is-sky' : ''}`} />
        <i className={`biome-ember e3 ${cool ? 'is-sky' : ''}`} />
      </span>
    )
  }
  if (kind === 'lantern') {
    return (
      <span className="biome-fx-layer" aria-hidden="true">
        <i className="biome-lantern-glow" />
        <i className="biome-ember e1 is-gold" />
      </span>
    )
  }
  if (kind === 'mine-crystal' || kind === 'obelisk' || kind === 'rune' || kind === 'sky-rune') {
    const gold = kind === 'sky-rune'
    return (
      <span className="biome-fx-layer" aria-hidden="true">
        <i className={`biome-glint g1 ${gold ? 'is-gold' : ''}`} />
        <i className={`biome-glint g2 ${gold ? 'is-gold' : ''}`} />
      </span>
    )
  }
  return null
}

export const BiomeDecor = React.memo(({ region }: { region: WorldRegion }) => {
  const items = useMemo(() => buildDecor(region), [region])
  if (!items.length) return null
  return (
    <>
      {items.map((item, i) => {
        const spriteIdx = SPRITE_INDEX[item.kind]
        return (
          <div
            key={`${item.kind}-${i}`}
            data-prop={item.kind}
            className={`biome-prop biome-${item.kind}`}
            style={{
              left: `${(100 * (item.x - item.width / 2)) / region.width}%`,
              top: `${(100 * (item.y - item.width)) / region.height}%`,
              width: `${(100 * item.width) / region.width}%`,
              zIndex: item.depth,
              transform: item.flip ? 'scaleX(-1)' : undefined,
              animationDelay: item.delay,
            }}
          >
            {spriteIdx !== undefined ? (
              <>
                <span
                  aria-hidden="true"
                  className={`biome-sheet-sprite ${item.kind === 'rune' || item.kind === 'sky-rune' ? 'biome-float' : ''}`}
                  style={{
                    backgroundImage: `url(${biomePropsSheet})`,
                    backgroundPosition: sheetPos(spriteIdx),
                    animationDelay: item.delay,
                  }}
                />
                <LivingEffects kind={item.kind} />
              </>
            ) : (
              <GroundAccent kind={item.kind as 'flowers' | 'shells'} />
            )}
          </div>
        )
      })}
    </>
  )
})
