import { useState } from 'react'
import { getSpriteUrls } from '../../data/pokemonData'
import { hasPartnerGifs, spriteUrl } from '../../utils/assetUrl'
import type { PokemonInstance } from '../../types/battle'
import { PokemonSprite } from '../PokemonSprite'

const gliders = new Set([12, 15, 41, 42, 49, 81, 82, 92, 93, 109, 110, 120, 121, 151, 201, 251, 292, 337, 338, 343, 344, 374, 375, 380, 381, 385, 433, 436, 437, 462, 479, 480, 481, 482, 488, 491, 577, 578, 579, 602, 603, 604, 607, 608, 609, 615, 703, 720, 774, 785, 786, 787, 788, 789, 790, 795, 885])
const swimmers = new Set([23, 24, 50, 51, 72, 73, 88, 89, 95, 118, 119, 129, 130, 131, 147, 148, 170, 171, 208, 218, 219, 223, 318, 319, 339, 340, 349, 350, 366, 367, 368, 369, 370, 456, 457, 550, 594, 746, 779, 846, 847, 902, 960, 961])
const hoppers = new Set([25, 26, 29, 32, 35, 39, 43, 60, 61, 102, 133, 172, 173, 174, 175, 183, 184, 186, 194, 298, 300, 325, 360, 393, 427, 428, 535, 659, 656, 657, 702, 728, 816, 921, 924])

export function gaitOf(mon: PokemonInstance) {
  const id = mon.dexNumber
  if (swimmers.has(id)) return 'glide'
  if (gliders.has(id) || (mon.types.some(t => t === 'Flying') && ![83, 84, 85, 225, 566, 567, 701].includes(id))) return 'fly'
  if (hoppers.has(id)) return 'bound'
  return 'trot'
}

export function Companion({ mon, moving, reduced }: { mon: PokemonInstance; moving: boolean; reduced: boolean }) {
  const { speciesId, shiny, dexNumber, name } = mon
  const [failed, setFailed] = useState(false)
  const [size, setSize] = useState(48)
  const path = (shiny ? 'shiny/' : '') + dexNumber
  // Alternate forms share a number. Keep their own artwork when there is no matching pair.
  const animated = hasPartnerGifs && !reduced && !failed && getSpriteUrls(speciesId, 'front', dexNumber, shiny).primary === spriteUrl(`sprites/${shiny ? 'shiny/' : 'front/'}${dexNumber}.webp`)
  return <div className="map-creature partner" data-gait={gaitOf(mon)} data-moving={moving} style={{ width: size + '%' }}>
    <div className="partner-pose">
      {animated ? <>
        <img className="partner-front" alt={name} draggable={false} src={spriteUrl(`sprites/partner/${path}.gif`)}
          onLoad={e => setSize(Math.min(57, Math.max(39, 31 + Math.max(e.currentTarget.naturalWidth, e.currentTarget.naturalHeight) * .28)))}
          onError={() => setFailed(true)} />
        <img className="partner-back" alt="" draggable={false} src={spriteUrl(`sprites/partner/back/${path}.gif`)} onError={() => setFailed(true)} />
      </> : <PokemonSprite {...{speciesId, shiny, name, dexNumber}} side="front" still className="w-full h-full" />}
    </div>
  </div>
}
