import { ItemIcon } from './ItemIcon'
import React from 'react'
import { BallType, ItemDefinition, PokemonType } from '../types/battle'
import { PokemonSprite } from './PokemonSprite'
import normalIcon from '../assets/types/normal.png'
import fightingIcon from '../assets/types/fighting.png'
import flyingIcon from '../assets/types/flying.png'
import poisonIcon from '../assets/types/poison.png'
import groundIcon from '../assets/types/ground.png'
import rockIcon from '../assets/types/rock.png'
import bugIcon from '../assets/types/bug.png'
import ghostIcon from '../assets/types/ghost.png'
import steelIcon from '../assets/types/steel.png'
import fireIcon from '../assets/types/fire.png'
import waterIcon from '../assets/types/water.png'
import grassIcon from '../assets/types/grass.png'
import electricIcon from '../assets/types/electric.png'
import psychicIcon from '../assets/types/psychic.png'
import iceIcon from '../assets/types/ice.png'
import dragonIcon from '../assets/types/dragon.png'
import darkIcon from '../assets/types/dark.png'
import fairyIcon from '../assets/types/fairy.png'

const TYPE_ICONS: Record<PokemonType, string> = {
  Normal: normalIcon,
  Fighting: fightingIcon,
  Flying: flyingIcon,
  Poison: poisonIcon,
  Ground: groundIcon,
  Rock: rockIcon,
  Bug: bugIcon,
  Ghost: ghostIcon,
  Steel: steelIcon,
  Fire: fireIcon,
  Water: waterIcon,
  Grass: grassIcon,
  Electric: electricIcon,
  Psychic: psychicIcon,
  Ice: iceIcon,
  Dragon: dragonIcon,
  Dark: darkIcon,
  Fairy: fairyIcon,
}

export const TypeIcon: React.FC<{ type: PokemonType; className?: string; colored?: boolean }> = ({
  type,
  className = 'w-4 h-4',
  colored = false,
}) => (
  <img
    src={TYPE_ICONS[type]}
    alt=""
    aria-hidden="true"
    draggable={false}
    data-type-icon={type}
    data-type-color={colored ? type : undefined}
    className={`type-icon inline-block shrink-0 object-contain align-middle ${className}`}
  />
)

export const PokeballIcon: React.FC<{
  ball?: BallType
  state?: 'healthy' | 'fainted' | 'unknown'
  className?: string
}> = ({ ball = 'pokeball', state = 'healthy', className = 'w-4 h-4' }) => {
  if (state === 'unknown') {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-full bg-slate-100 border border-slate-200 text-slate-400 font-bold text-[10px] leading-none ${className}`}
      >
        ?
      </span>
    )
  }
  return <ItemIcon item={ball} className={state === 'fainted' ? className + ' opacity-35 grayscale' : className} />
}

export const ItemBadgeIcon: React.FC<{
  kind: ItemDefinition['iconKind']
  className?: string
}> = ({ kind, className = 'w-4 h-4' }) => <ItemIcon item={kind} className={className} />

export const TrainerAvatar: React.FC<{
  role: 'player' | 'rick' | 'cynthia'
  speciesId?: string
  className?: string
}> = ({ role, speciesId, className = 'w-10 h-10' }) => {
  if (role === 'player' && speciesId) {
    return (
      <div
        className={`rounded-full overflow-hidden border-2 border-rose-200 bg-gradient-to-br from-rose-100 to-orange-100 flex items-center justify-center shadow-sm ${className}`}
        data-avatar-species={speciesId}
      >
        <PokemonSprite speciesId={speciesId} name={speciesId} side="icon" className="w-full h-full" />
      </div>
    )
  }
  if (role === 'player') {
    return (
      <div
        className={`rounded-full overflow-hidden border-2 border-rose-200 bg-gradient-to-br from-rose-500 to-orange-500 flex items-center justify-center shadow-sm ${className}`}
      >
        <svg viewBox="0 0 40 40" className="w-full h-full">
          <rect width="40" height="40" fill="#FEE2E2" />
          <path d="M10 38c0-6.5 4.5-10 10-10s10 3.5 10 10" fill="#334155" />
          <circle cx="20" cy="18" r="7.5" fill="#FDE68A" />
          <path d="M11 17c1-6 4.5-10 9-10 5 0 8.5 4 9 10-2-2.5-5-3-9-3s-7 .5-9 3z" fill="#DC2626" />
          <path d="M12 13l-2-4 5 2 3-4 2 4 4-3-1 5" fill="#DC2626" />
          <circle cx="17.5" cy="18.5" r="1.1" fill="#1E293B" />
          <circle cx="22.5" cy="18.5" r="1.1" fill="#1E293B" />
        </svg>
      </div>
    )
  }
  if (role === 'cynthia') {
    return (
      <div
        className={`rounded-full overflow-hidden border-2 border-amber-200 bg-gradient-to-br from-slate-700 to-slate-900 flex items-center justify-center shadow-sm ${className}`}
      >
        <svg viewBox="0 0 40 40" className="w-full h-full">
          <rect width="40" height="40" fill="#F1F5F9" />
          <path d="M9 38c0-7 5-11 11-11s11 4 11 11" fill="#1E293B" />
          <path d="M11 15c0-6 4-10 9-10s9 4 9 10v12H11V15z" fill="#FACC15" />
          <circle cx="20" cy="18" r="6.5" fill="#FDE68A" />
          <circle cx="17.8" cy="18.5" r="1" fill="#1E293B" />
          <circle cx="22.2" cy="18.5" r="1" fill="#1E293B" />
        </svg>
      </div>
    )
  }
  return (
    <div
      className={`rounded-full overflow-hidden border-2 border-amber-200 bg-gradient-to-br from-amber-300 to-yellow-400 flex items-center justify-center shadow-sm ${className}`}
    >
      <svg viewBox="0 0 40 40" className="w-full h-full">
        <rect width="40" height="40" fill="#FEF3C7" />
        <path d="M10 38c0-6.5 4.5-10 10-10s10 3.5 10 10" fill="#854D0E" />
        <circle cx="20" cy="19" r="7" fill="#FDE68A" />
        <path d="M10 15c0-4.5 4.5-7 10-7s10 2.5 10 7H10z" fill="#FACC15" />
        <path d="M8 15h24v2.5H8z" fill="#EAB308" />
        <circle cx="17.5" cy="19.5" r="1.1" fill="#1E293B" />
        <circle cx="22.5" cy="19.5" r="1.1" fill="#1E293B" />
      </svg>
    </div>
  )
}
