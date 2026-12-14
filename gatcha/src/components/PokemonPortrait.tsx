import React from 'react'
import { PokemonSprite } from './PokemonSprite'

interface PokemonPortraitProps {
  speciesId: string
  name: string
  shiny?: boolean
  dexNumber?: number
  size?: number
  fit?: 'crop' | 'contain'
  className?: string
}

export const PokemonPortrait: React.FC<PokemonPortraitProps> = ({
  speciesId,
  name,
  shiny = false,
  dexNumber,
  size = 96,
  fit = 'crop',
  className = '',
}) => (
  <div
    className={`pokemon-portrait relative shrink-0 overflow-hidden rounded-2xl border border-[var(--rule)] bg-[var(--soft)] ${className}`}
    style={{ width: size, height: size }}
    data-portrait={size}
    data-portrait-species={speciesId}
    role="img"
    aria-label={`${name} portresi`}
  >
    <div
      className={fit === 'contain' ? 'absolute inset-[7%]' : 'absolute left-1/2 top-1/2'}
      style={fit === 'crop' ? { width: size * 1.55, height: size * 1.55, transform: 'translate(-50%, -56%)' } : undefined}
    >
      <PokemonSprite
        speciesId={speciesId}
        shiny={shiny}
        name={name}
        dexNumber={dexNumber}
        side="front"
        className="w-full h-full"
      />
    </div>
    <span className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/40" aria-hidden="true" />
  </div>
)
