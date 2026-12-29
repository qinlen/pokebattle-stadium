import { findPokedexTemplate } from '../data/fullPokedexDb'
import { PokemonSprite } from './PokemonSprite'
import { badgeArt } from './BadgeIcon'
import goldAltar from '../assets/summon/altar-gold.png'
import violetAltar from '../assets/summon/altar-violet.png'

export function RegionBadge({ id, name, earned = true, size = 30 }: { id: string; name: string; earned?: boolean; size?: number }) {
  return <img src={badgeArt[id]} width={size} height={size} alt={name} draggable={false}
    title={name + ' · ' + (earned ? 'Kazanıldı' : 'Henüz kazanılmadı')}
    className="shrink-0" style={earned ? undefined : { filter: 'grayscale(1)', opacity: .52 }} />
}

export function Altar({ gold = false, size = 32 }: { gold?: boolean; size?: number | string }) {
  return <img aria-hidden="true" alt="" draggable={false} className="altar-art"
    src={gold ? goldAltar : violetAltar} style={{ width: size, height: size, objectFit: 'contain' }} />
}

export function EvolutionArt({ ids, shiny = false, showLine = false }: { ids?: string[]; shiny?: boolean; showLine?: boolean }) {
  return <span className="evolution-art">{ids?.map(id => {
    const target = findPokedexTemplate(id)
    if (!target) return null
    const final = showLine && ids.length === 1 && target.evos?.length === 1
      ? findPokedexTemplate(target.evos[0]) : undefined
    return <span key={id}>
      <PokemonSprite speciesId={id} dexNumber={target.dexNumber} shiny={shiny} name={target.name} side="front" className="size-14 shrink-0" />
      {target.name}
      {final && <>
        <b>→ {target.evoLevel && `Lv.${target.evoLevel}`}</b>
        <PokemonSprite speciesId={final.speciesId} dexNumber={final.dexNumber} shiny={shiny} name={final.name} side="front" className="size-14 shrink-0" />
        {final.name}
      </>}
    </span>
  })}</span>
}
