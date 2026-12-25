import React from 'react'
import { Sparkles } from 'lucide-react'
import type { BondComboPlan } from '../utils/bondCombo'
import { PokemonSprite } from './PokemonSprite'
import './BondCameoOverlay.css'

interface BondCameoOverlayProps {
  plan: BondComboPlan
}

export const BondCameoOverlay: React.FC<BondCameoOverlayProps> = ({ plan }) => (
  <div className="bond-cameo-overlay" role="status" aria-live="polite" data-bond-cameo>
    <div className="bond-cameo-ribbon">
      <div className="bond-cameo-sprite">
        <PokemonSprite
          speciesId={plan.partnerSpeciesId}
          name={plan.partnerName}
          shiny={plan.partnerShiny}
          side="front"
          className="w-20 h-20"
        />
      </div>
      <div className="bond-cameo-copy">
        <span className="bond-cameo-kicker"><Sparkles size={13} /> CAN DOSTU YANKISI · +1 KALKAN KIRMA</span>
        <strong>{plan.name}!</strong>
        <small>{plan.partnerName} saldırıya eşlik ediyor (+%{Math.round(plan.bonusDamageRatio * 100)} güç)</small>
      </div>
    </div>
  </div>
)
