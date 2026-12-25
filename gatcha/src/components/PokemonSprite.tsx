import React, { useEffect, useMemo } from 'react'
import { battleSpritePath, getSpriteUrls } from '../data/pokemonData'
import { markSpriteBroken, spriteKey, useSpriteSource } from '../utils/spriteLoader'
import { AVATAR_FILL_TARGET, useSpriteFillScale } from '../utils/spriteFill'
import { soundEngine } from '../utils/soundEngine'

interface PokemonSpriteProps {
  speciesId: string
  name: string
  side: 'front' | 'back' | 'icon'
  dexNumber?: number
  className?: string
  fainted?: boolean
  shiny?: boolean
  still?: boolean
  measureFoot?: boolean
  battle?: boolean
  /** Simge görünümünde artwork'ü sabit dolgu oranına getirir (avatar ızgarası). */
  fillTarget?: number
}

export const ShinyBadge = () => (
  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 text-amber-900 px-1.5 py-0.5 text-[10px] font-extrabold leading-tight">
    <span aria-hidden="true" className="text-amber-600">✦</span> Shiny
  </span>
)

export const PokemonSprite: React.FC<PokemonSpriteProps> = ({
  speciesId,
  name,
  side,
  dexNumber,
  className = 'w-12 h-12',
  fainted = false,
  shiny = false,
  still = false,
  measureFoot = false,
  battle = false,
  fillTarget,
}) => {

  useEffect(() => {
    if (still || !shiny || side === 'icon') return
    soundEngine.playShiny()
  }, [shiny, side, speciesId, still])

  const battlePath = battle && side !== 'icon' ? battleSpritePath(speciesId, side, dexNumber, shiny) : ''
  const urls = useMemo(() => {
    if (!battlePath) return getSpriteUrls(speciesId, side, dexNumber, shiny)
    const staticFallback = getSpriteUrls(speciesId, side, dexNumber, shiny).primary
    return { primary: battlePath + (still ? '.png' : '.gif'), fallback: still ? '' : battlePath + '.png', tertiary: staticFallback }
  }, [battlePath, dexNumber, side, speciesId, shiny, still])
  const chain = useMemo(
    () => [urls.primary, urls.fallback, urls.tertiary].filter(Boolean),
    [urls],
  )
  const key = battlePath ? 'battle:' + urls.primary : spriteKey(speciesId, side, shiny, dexNumber)
  const { src, status } = useSpriteSource(key, chain)
  const fillScale = useSpriteFillScale(
    side === 'icon' && fillTarget ? src : null,
    fillTarget ?? AVATAR_FILL_TARGET,
  )

  const size = shiny ? 'w-full h-full' : className
  const label = shiny ? `Shiny ${name}` : name

  const body = status === 'failed' ? (
    <span
      className={`flex items-center justify-center rounded-full bg-gradient-to-br from-emerald-200 to-teal-300 border border-teal-400 text-teal-950 font-extrabold text-xs select-none ${size} ${
        fainted ? 'opacity-30 grayscale' : ''
      }`}
      title={label}
      data-sprite-state="failed"
    >
      {name.slice(0, 3).toUpperCase()}
    </span>
  ) : status === 'pending' || !src ? (
    <span
      className={`sprite-skeleton block rounded-2xl ${size} ${fainted ? 'opacity-30' : ''}`}
      title={label}
      aria-label={label}
      role="img"
      data-sprite-state="pending"
    />
  ) : (
    <img
      crossOrigin={measureFoot ? 'anonymous' : undefined}
      src={src}
      alt={label}
      draggable={false}
      decoding="async"
      onError={() => markSpriteBroken(key, src)}
      data-sprite-state="ready"
      className={`object-contain select-none pointer-events-none transition-all duration-300 ${
        side === 'back' && !battlePath ? '-scale-x-100' : ''
      } ${fainted ? 'opacity-25 grayscale translate-y-2' : ''} ${battlePath || still || side === 'icon' ? '' : 'sprite-breathe'} ${size}`}
      style={{
        filter: side !== 'icon' ? 'drop-shadow(0 5px 8px rgba(15, 23, 42, 0.22))' : undefined,
        objectPosition: battlePath ? 'center bottom' : undefined,
        transform: side === 'icon' && fillScale !== 1 ? `scale(${fillScale})` : undefined,
      }}
    />
  )
  if (!shiny) return body
  return (
    <span className={`relative block ${className}`} title={label} data-shiny="true">
      {body}
      {!still && side !== 'icon' && (
        <span className="shiny-burst" aria-hidden="true">
          <i /><i /><i />
        </span>
      )}
      <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute top-0 right-0 w-[26%] min-w-[10px] max-w-6 drop-shadow-sm">
        <path d="M10 2Q11 11 19 13Q11 14 10 23Q9 14 1 13Q9 11 10 2Z" fill="#ffda45" stroke="#a95d0a" strokeWidth="1.5" />
        <path d="M19 0L20.5 3.5 24 5 20.5 6.5 19 10 17.5 6.5 14 5 17.5 3.5Z" fill="#fff3a8" stroke="#e8a113" />
      </svg>
    </span>
  )
}
