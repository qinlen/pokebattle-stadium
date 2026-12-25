import { findPokedexTemplate } from '../data/fullPokedexDb'
import { PokemonSprite } from './PokemonSprite'

const enamel = {
  'meadow-badge': '#4fce69', 'tidal-badge': '#32baff', 'tectonic-badge': '#d87c3a',
  'inferno-badge': '#ff503c', 'astral-badge': '#ae77ff', 'apex-badge': '#ffc32e',
}

const insignia = {
  'meadow-badge': <><path d="M10 37Q3 14 36 7Q43 37 10 37Z"/><path d="M9 40 32 15M17 32V20m5 7h10" fill="none" stroke="#e2ffb4"/></>,
  'tidal-badge': <><path d="M24 4Q3 26 12 36Q24 49 36 36Q45 26 24 4Z"/><path fill="#c3faff" d="M9 29Q14 21 23 28T39 25Q34 43 19 38Z"/></>,
  'tectonic-badge': <><path d="m4 34 9-21 6 6 7-13 18 28-19 8Z"/><path d="m16 25 10-19 10 16-8-3-4 6-3-4Z" fill="#fff2da"/><path d="m14 34 9-8 8 9-6 7Z" fill="#ffcc78"/></>,
  'inferno-badge': <><path d="M23 43Q2 38 13 16L18 23Q25 14 20 4Q33 8 32 22L37 16Q47 37 23 43Z"/><path d="M24 42Q13 37 26 23Q36 35 24 42Z" fill="#ffdf58"/></>,
  'astral-badge': <><path d="M24 3 30 17 45 20 33 30 36 44 24 36 11 44 15 29 3 19 18 17Z"/><path d="M24 12 29 23 24 33 19 23Z" fill="#fff0ff"/></>,
  'apex-badge': <><path d="M6 13 17 21 24 6 31 21 42 13 37 37H11Z"/><path d="M11 31H37V37H11Z" fill="#fff1a3"/><path d="M24 17 29 24 24 30 19 24Z" fill="#ef415d"/></>,
}

export function RegionBadge({ id, name, earned = true, size = 30 }: { id: string; name: string; earned?: boolean; size?: number }) {
  const color = enamel[id as keyof typeof enamel]
  return <svg width={size} height={size} viewBox="0 0 48 48" role="img" aria-label={name}
    className="shrink-0" style={earned ? undefined : {filter:'grayscale(1)',opacity:.52}}
    stroke="#292643" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" fill={color}>
    <title>{name} · {earned ? 'Kazanıldı' : 'Henüz kazanılmadı'}</title>
    <circle cx="24" cy="24" r="21" fill="#ffcb5d"/>
    <circle cx="24" cy="24" r="17" fill="#404265"/>
    {insignia[id as keyof typeof insignia]}
    <path d="m14 11 5-3" stroke="white" strokeWidth="3"/>
  </svg>
}

export function Altar({ gold = false, size = 32 }: { gold?: boolean; size?: number | string }) {
  const light = gold ? '#fff39c' : '#b2fbff'
  const gem = gold ? '#ffac28' : '#a36bff'
  return <svg aria-hidden="true" className="altar-art" viewBox="0 0 140 132" width={size} height={size}
    fill="#665693" stroke="#211933" strokeWidth="2" strokeLinejoin="round">
    <circle cx="70" cy="62" r="51" fill="#292451" stroke={gem}/>
    <circle cx="70" cy="62" r="46" fill="none" stroke={light} strokeDasharray="2 6"/>
    <path d="M70 10 115 69 70 113 25 69Z" fill="none" stroke={gem}/>
    <ellipse cx="70" cy="113" rx="66" ry="12" fill="#120e34" opacity=".34" stroke="none"/>
    {[false,true].map(right => <g key={String(right)} transform={right ? 'translate(140 0) scale(-1 1)' : ''}>
      <path d="M13 103 18 49H30L35 103Z"/>
      <path d="M19 55H24L22 96H15Z" fill="#bcabe1" stroke="none"/>
      <path d="M12 43H36L32 54H16ZM10 96H37V106H10Z" fill="#f7c277"/>
      <path d="M24 15 32 32 24 43 16 32Z" fill={gem}/>
      <path d="M24 18V39L19 32Z" fill={light} stroke="none"/>
    </g>)}
    <path d="M8 106 70 91 132 106V116L70 130 8 116Z"/>
    <path d="M8 106 70 91 132 106 70 120Z" fill="#b19bdd"/>
    <path d="M30 90 70 107 110 90V104L70 116 30 104Z" fill="#514277"/>
    <ellipse cx="70" cy="91" rx="41" ry="13" fill="#ffc964"/>
    <ellipse cx="70" cy="90" rx="32" ry="9" fill="#423362"/>
    <ellipse cx="70" cy="89" rx="24" ry="5" fill={gem} stroke={light}/>
    <g style={{filter:'drop-shadow(0 0 6px '+gem+')'}}>
      <path d="M70 19 93 53 70 86 47 53Z" fill={gem} stroke={light}/>
      <path d="M70 19 62 53 70 86 78 53Z" fill={light} stroke="white"/>
      <path d="M47 53H93" stroke="white"/>
    </g>
    <path fill="white" stroke="none" d="m45 18 2 8 6 2-6 2-2 8-2-8-6-2 6-2Zm50 44 2 7 6 2-6 2-2 7-2-7-6-2 6-2Z"/>
  </svg>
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
