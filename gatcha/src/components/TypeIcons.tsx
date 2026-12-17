import React from 'react'
import { ItemDefinition, PokemonType } from '../types/battle'
import { TYPE_STYLES } from '../data/typePalette'
import { PokemonSprite } from './PokemonSprite'

export const TypeIcon: React.FC<{ type: PokemonType; className?: string; colored?: boolean }> = ({
  type,
  className = 'w-4 h-4',
  colored = false,
}) => {
  const glyph = typeGlyph(type, className)
  return colored ? React.cloneElement(glyph, { style: { color: TYPE_STYLES[type].iconColor }, 'data-type-color': type }) : glyph
}

function typeGlyph(type: PokemonType, className: string) {
  switch (type) {
    case 'Ground':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M12 4L4 19h16L12 4zm0 4.5l4.2 8H7.8L12 8.5z" />
          <path d="M3 19h18v2H3z" opacity="0.85" />
        </svg>
      )
    case 'Dragon':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M19 4c-2.5 0-4.5 1.5-5.5 3.2C12 5.5 10 4 7 4 4.5 4 3 6.2 3 8.5c0 2.6 2 4.3 4.5 4.8L5 19l5.5-2.5L12 20l1.5-3.5L19 19l-2.5-5.7C19 12.8 21 11.1 21 8.5 21 6.2 19.5 4 19 4z" />
        </svg>
      )
    case 'Flying':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M21 5c-5 0-9.5 2.5-12 6.5C7.2 10 5 9.5 3 10.5c2 1.2 3.5 3 4 5.5 2.5-1.2 5.5-1.5 8.5-.8-1.2 1.5-2.8 2.6-4.5 3.3 4.8-.2 9-3.7 10-8.5.3-1.7.3-3.4 0-5z" />
        </svg>
      )
    case 'Electric':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M13 2L4 14h6l-1 8 11-12h-6l-1-8z" />
        </svg>
      )
    case 'Water':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M12 2.5S6 9.6 6 14a6 6 0 0012 0c0-4.4-6-11.5-6-11.5zm-2 13a2.5 2.5 0 01-1.5-2.3c0-.5.4-.9.9-.9s.9.4.9.9c0 .4.2.7.5.9.4.3.5.8.2 1.2-.2.3-.7.4-1 .2z" />
        </svg>
      )
    case 'Fire':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M13.5 2.5c.3 3.2-1.2 5.2-2.7 6.8-1-1.2-1.3-2.6-1-3.8C6.6 7.5 5 11 5 14a7 7 0 0014 0c0-4.7-2.8-8.6-5.5-11.5z" />
        </svg>
      )
    case 'Psychic':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M12 4.5C6.5 4.5 2.5 9.2 2 12c.5 2.8 4.5 7.5 10 7.5s9.5-4.7 10-7.5c-.5-2.8-4.5-7.5-10-7.5zm0 11a3.5 3.5 0 110-7 3.5 3.5 0 010 7z" />
        </svg>
      )
    case 'Ice':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M12 2l2.5 4.5L19 5l-1.5 4.5L22 12l-4.5 2.5L19 19l-4.5-1.5L12 22l-2.5-4.5L5 19l1.5-4.5L2 12l4.5-2.5L5 5l4.5 1.5L12 2z" />
        </svg>
      )
    case 'Poison':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M12 3a7 7 0 00-7 7c0 2.5 1.3 4.7 3.3 5.9V19a2 2 0 002 2h3.4a2 2 0 002-2v-3.1A7 7 0 0012 3zm-2.5 8.5a1.5 1.5 0 110-3 1.5 1.5 0 010 3zm5 0a1.5 1.5 0 110-3 1.5 1.5 0 010 3z" />
        </svg>
      )
    case 'Rock':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M8 4l8-1 5 6-2 9-8 3-7-4-1-8 5-5z" />
        </svg>
      )
    case 'Bug':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M15 7V5.5l1.5-1.5-1-1L13.5 5h-3L8.5 3l-1 1L9 5.5V7a5 5 0 00-3 4.5V16a6 6 0 0012 0v-4.5A5 5 0 0015 7z" />
        </svg>
      )
    case 'Fighting':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M6 10V6a2 2 0 014 0v3h1V5a2 2 0 014 0v4h1V7a2 2 0 014 0v7a6 6 0 01-6 6h-3a5 5 0 01-5-5v-5z" />
        </svg>
      )
    case 'Ghost':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M12 3a7 7 0 00-7 7v10l3-2 2 2 2-2 2 2 2-2 3 2V10a7 7 0 00-7-7zm-2.5 8a1.3 1.3 0 110-2.6 1.3 1.3 0 010 2.6zm5 0a1.3 1.3 0 110-2.6 1.3 1.3 0 010 2.6z" />
        </svg>
      )
    case 'Dark':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M15.5 4.2A8.5 8.5 0 1019.8 17a7 7 0 01-4.3-12.8z" />
        </svg>
      )
    case 'Steel':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3zm0 5a4 4 0 100 8 4 4 0 000-8z" />
        </svg>
      )
    case 'Fairy':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2z" />
        </svg>
      )
    case 'Grass':
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <path d="M19 4C11 4 5 9 5 16c0 1.5.4 3 1 4 1-3 3.5-5.5 6.5-7C10 15.5 8.5 18 8 20c5.5-.5 11-5 11-16z" />
        </svg>
      )
    default:
      return (
        <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
          <circle cx="12" cy="12" r="7" />
        </svg>
      )
  }
}

export const PokeballIcon: React.FC<{
  state?: 'healthy' | 'fainted' | 'unknown'
  className?: string
}> = ({ state = 'healthy', className = 'w-4 h-4' }) => {
  if (state === 'unknown') {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-full bg-slate-100 border border-slate-200 text-slate-400 font-bold text-[10px] leading-none ${className}`}
      >
        ?
      </span>
    )
  }
  if (state === 'fainted') {
    return (
      <svg viewBox="0 0 24 24" className={`${className} opacity-35 grayscale`}>
        <circle cx="12" cy="12" r="10" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1.8" />
        <path d="M2 12h20" stroke="#94A3B8" strokeWidth="1.8" />
        <circle cx="12" cy="12" r="3.2" fill="#F8FAFC" stroke="#94A3B8" strokeWidth="1.8" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 24 24" className={className}>
      <circle cx="12" cy="12" r="10" fill="#FFFFFF" stroke="#334155" strokeWidth="1.6" />
      <path d="M2.2 12a9.8 9.8 0 0119.6 0H2.2z" fill="#EF4444" stroke="#334155" strokeWidth="1.4" />
      <path d="M2 12h20" stroke="#334155" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="3.2" fill="#FFFFFF" stroke="#334155" strokeWidth="1.8" />
    </svg>
  )
}

export const ItemBadgeIcon: React.FC<{
  kind: ItemDefinition['iconKind']
  className?: string
}> = ({ kind, className = 'w-4 h-4' }) => {
  switch (kind) {
    case 'boots':
      return (
        <svg viewBox="0 0 24 24" className={className}>
          <path
            d="M5 5h6v7l5 2v4H4v-3l1-10z"
            fill="#475569"
            stroke="#1E293B"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path d="M4 17h12v2H4z" fill="#EF4444" />
        </svg>
      )
    case 'eviolite':
      return (
        <svg viewBox="0 0 24 24" className={className}>
          <circle cx="12" cy="12" r="8" fill="#C084FC" stroke="#7E22CE" strokeWidth="1.6" />
          <ellipse cx="9.5" cy="9.5" rx="2.5" ry="1.8" fill="#F3E8FF" />
        </svg>
      )
    case 'leftovers':
      return (
        <svg viewBox="0 0 24 24" className={className}>
          <path d="M12 4c4 0 7 3.2 7 7.5 0 4-3 8.5-7 8.5s-7-4.5-7-8.5C5 7.2 8 4 12 4z" fill="#EF4444" />
          <path d="M12 4v16c-4 0-7-4.5-7-8.5C5 7.2 8 4 12 4z" fill="#FCA5A5" />
        </svg>
      )
    case 'orb':
      return (
        <svg viewBox="0 0 24 24" className={className}>
          <circle cx="12" cy="12" r="8" fill="#F43F5E" stroke="#9F1239" strokeWidth="1.5" />
          <circle cx="10" cy="9.5" r="2.2" fill="#FFE4E6" />
        </svg>
      )
    case 'sash':
      return (
        <svg viewBox="0 0 24 24" className={className}>
          <path d="M5 17L17 5l2 2L7 19l-2-2z" fill="#F59E0B" stroke="#B45309" strokeWidth="1.3" />
        </svg>
      )
    default:
      return (
        <svg viewBox="0 0 24 24" className={className}>
          <circle cx="12" cy="12" r="7.5" fill="#34D399" stroke="#065F46" strokeWidth="1.5" />
        </svg>
      )
  }
}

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
