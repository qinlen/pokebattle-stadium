import React from 'react'
import { trainerAvatarFor, type TrainerAccessory } from '../data/worldMaps'
import { PokemonSprite } from './PokemonSprite'
import trainerPortraits from '../assets/ui/trainer-portraits.webp'

const leaderPortrait: Record<TrainerAccessory, number> = {
  leaf: 1, wave: 2, crystal: 3, ember: 4, gear: 5, crown: 6,
}

export type TrainerRole = 'player' | 'rick' | 'cynthia'

interface TrainerAvatarProps {
  role?: TrainerRole
  regionId?: string
  /** Seçilen Pokémon avatarı; verilirse jenerik silüet yerine sprite çizilir. */
  speciesId?: string
  leader?: boolean
  className?: string
  title?: string
}

const ACCESSORY_PATH: Record<TrainerAccessory, string> = {
  leaf: 'M20 4c-7 0-11 4-11 10 0 3 2 5 5 5 6 0 6-9 6-15z',
  wave: 'M4 15c3-4 5-4 8 0s5 4 8 0v4c-3 4-5 4-8 0s-5-4-8 0z',
  ember: 'M20 4c1 5-2 7-4 9 0-2-1-3-2-4-3 3-4 6-2 9 1 2 4 2 5 0 3-4 4-9 3-14z',
  crystal: 'M20 3l7 7-7 7-7-7z',
  gear: 'M20 4l2 4 4 1-3 3 1 4-4-2-4 2 1-4-3-3 4-1z',
  crown: 'M6 18l2-9 5 4 5-4 2 9z',
}

const ROLE_GRADIENT: Record<TrainerRole, { from: string; to: string; accent: string }> = {
  player: { from: '#F43F5E', to: '#F97316', accent: '#FEE2E2' },
  rick: { from: '#FCD34D', to: '#FACC15', accent: '#FEF3C7' },
  cynthia: { from: '#334155', to: '#0F172A', accent: '#FACC15' },
}

export const TrainerAvatar: React.FC<TrainerAvatarProps> = ({
  role = 'player',
  regionId,
  speciesId,
  leader = false,
  className = 'w-10 h-10',
  title,
}) => {
  const variant = trainerAvatarFor(regionId)
  const palette = variant ?? ROLE_GRADIENT[role]
  const accessory = variant?.accessory ?? (role === 'cynthia' ? 'crown' : role === 'rick' ? 'gear' : 'leaf')
  const label = variant?.label ?? (role === 'player' ? 'Eğitmen' : role === 'rick' ? 'Profesör' : 'Şampiyon')

  const portrait = leader && variant ? leaderPortrait[accessory] : 0
  if (role === 'player' && speciesId) {
    return (
      <div
        className={`trainer-avatar relative rounded-full overflow-hidden border-2 flex items-center justify-center shadow-sm ${className}`}
        style={{ background: `linear-gradient(140deg, ${palette.from} 0%, ${palette.to} 100%)`, borderColor: palette.accent }}
        data-avatar-variant={variant?.regionId ?? role}
        data-avatar-species={speciesId}
        data-avatar-leader={leader ? 'true' : 'false'}
        title={title ?? `${label}${leader ? ' · Lider' : ''}`}
        role="img"
        aria-label={`${label} avatarı${leader ? ', lider' : ''}`}
      >
        <PokemonSprite
          speciesId={speciesId}
          name={speciesId}
          side="icon"
          fillTarget={0.82}
          className="w-full h-full"
        />
        {leader && (
          <span className="trainer-crown absolute -top-1 left-1/2 -translate-x-1/2" data-avatar-crown="true" aria-hidden="true">
            <svg viewBox="0 0 24 14" className="w-4 h-2.5">
              <path d="M1 12l2-9 5 4 4-6 4 6 5-4 2 9z" fill="#FBBF24" stroke="#B45309" strokeWidth="1.2" />
            </svg>
          </span>
        )}
      </div>
    )
  }

  return (
    <div
      className={`trainer-avatar relative rounded-full overflow-hidden border-2 flex items-center justify-center shadow-sm ${className}`}
      style={{ background: `linear-gradient(140deg, ${palette.from} 0%, ${palette.to} 100%)`, borderColor: palette.accent }}
      data-avatar-variant={variant?.regionId ?? role}
      data-avatar-accessory={accessory}
      data-avatar-leader={leader ? 'true' : 'false'}
      title={title ?? `${label}${leader ? ' · Lider' : ''}`}
      role="img"
      aria-label={`${label} avatarı${leader ? ', lider' : ''}`}
    >
      <span className="w-full h-full" aria-hidden="true" style={{
        backgroundImage: `url(${trainerPortraits})`, backgroundSize: '700% 100%',
        backgroundPosition: `${portrait * 100 / 6}% 0`, backgroundRepeat: 'no-repeat',
      }} />
      <svg viewBox="0 0 40 40" className="absolute right-0.5 top-0.5 w-3.5 h-3.5" aria-hidden="true" data-avatar-glyph={accessory}>
        <path d={ACCESSORY_PATH[accessory]} fill={palette.accent} stroke="rgba(15,23,42,0.45)" strokeWidth="1.2" />
      </svg>
      {leader && (
        <span className="trainer-crown absolute -top-1 left-1/2 -translate-x-1/2" data-avatar-crown="true" aria-hidden="true">
          <svg viewBox="0 0 24 14" className="w-4 h-2.5">
            <path d="M1 12l2-9 5 4 4-6 4 6 5-4 2 9z" fill="#FBBF24" stroke="#B45309" strokeWidth="1.2" />
          </svg>
        </span>
      )}
    </div>
  )
}
