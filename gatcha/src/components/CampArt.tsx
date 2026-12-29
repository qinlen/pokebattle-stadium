import type { BerryId, CampBuffId } from '../utils/campCooking'
import type { EggVariant } from '../utils/eggIncubator'
import curryImg from '../assets/ui/camp-curry.png'
import kitchenArt from '../assets/ui/camp-kitchen.webp'
import eggMeadow from '../assets/ui/egg-meadow.png'
import eggTidal from '../assets/ui/egg-tidal.png'
import eggEmber from '../assets/ui/egg-ember.png'
import eggAstral from '../assets/ui/egg-astral.png'

const kitchenCells = {
  oran: 0, sitrus: 1, lum: 2, ember: 3, astral: 4, golden: 5,
  'catch-aroma': 6, 'swift-broth': 7, 'starlight-sweet': 8, 'apex-feast': 9,
} satisfies Record<BerryId | Exclude<CampBuffId, 'ember-curry'>, number>

const eggArt = {
  meadow: eggMeadow, tidal: eggTidal, ember: eggEmber, astral: eggAstral,
} satisfies Record<EggVariant, string>

export function CampArt({ id, className }: { id: BerryId | CampBuffId; className: string }) {
  if (id === 'ember-curry') return <img className={className} src={curryImg} alt="" draggable={false} />
  const cell = kitchenCells[id]
  return <i className={className} aria-hidden="true" style={{
    backgroundImage: `url(${kitchenArt})`, backgroundSize: '500% 200%',
    backgroundPosition: `${cell % 5 * 25}% ${cell < 5 ? 0 : 100}%`, backgroundRepeat: 'no-repeat',
  }} />
}

export function EggArt({ variant, className, alt = '' }: { variant: EggVariant; className: string; alt?: string }) {
  return <img src={eggArt[variant]} alt={alt} className={className} draggable={false} />
}
