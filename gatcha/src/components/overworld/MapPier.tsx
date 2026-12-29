import { memo } from 'react'
import { dockAt } from './fieldScenery'
import type { WorldRegion } from '../../types/rpg'
import type { FishingSpot } from '../../data/fieldExtras'

// Yerel birim 1/100 karo. Kıyı x=100, ayak çizgisi y=62.
export const MapPier = memo(function MapPier({ region, spot, walk }: {
  region: WorldRegion
  spot: FishingSpot
  walk?: (x: number, y: number) => void
}) {
  const dock = dockAt(region)
  if (!dock) return null
  const { x, y, side } = dock
  const id = spot.id
  const timber = region.order === 3 ? '#946855' : region.order >= 5 ? '#d5aa75' : '#bb7946'
  return (
    <button type="button" className={walk ? 'field-fishing' : 'pier-preview'} data-fishing={walk && id} disabled={!walk} data-side={side}
      title={spot.label + ' · Balık tut'} aria-label={spot.label + ' · Olta at'}
      style={{
        left: 100 * (x + (side > 0 ? .32 : -.88)) / region.width + '%',
        top: 100 * y / region.height + '%', zIndex: 29 + y * 2,
      }}
      onClick={() => walk?.(x, y)}>
      <svg viewBox="32 0 156 100" aria-hidden="true" style={{ scale: side + ' 1' }}>
        <defs>
          {/* İlk çizimde uzun bir GPU derlemesi gerektirmeden aynı beş tonu koru. */}
          <linearGradient id={id + '-light'} x2=".42" y2="0">
            <stop stopColor="#563326"/><stop offset={22 / 42} stopColor="#986141"/><stop offset="1" stopColor="#c58754"/>
          </linearGradient>
          <linearGradient id={id + '-dark'} x2="1" y2="0">
            <stop stopColor="#c58754"/><stop offset={28 / 58} stopColor="#75422b"/><stop offset="1" stopColor="#412735"/>
          </linearGradient>
          <pattern id={id + '-log'} width="1" height="1" patternContentUnits="objectBoundingBox">
            <rect width="1" height="1" fill={`url(#${id}-light)`}/>
            <rect x=".42" width=".58" height="1" fill={`url(#${id}-dark)`}/>
          </pattern>
          <linearGradient id={id + '-wood'} x2="0" y2="1">
            <stop stopColor="#f5c783"/><stop offset=".14" stopColor={timber}/>
            <stop offset=".55" stopColor="#d89a58"/><stop offset="1" stopColor="#985737"/>
          </linearGradient>
        </defs>
        <ellipse cx="97" cy="78" rx="65" ry="20" fill="#28211b42"/>
        <path fill="#13365066" d="M99 40l60 3 6 45-4 10-59-3Z"/>
        {[83, 150].map(u => <g key={u}>
          <path fill={`url(#${id}-log)`} d={`M${u-5} 80h10v17q-5 4-10 0Z`} />
          <path stroke="#c4fbf9" fill="none" strokeWidth="1.35" opacity={u > 100 ? .88 : 0}
            d={`M${u-6} 95q-12 4 2 5t11-5`}/>
        </g>)}
        <path fill="#633628" stroke="#472733" strokeWidth="1.8" d="M44 33h113v57l-5 2H44Z"/>
        <path d="M44 90h110" stroke="#bb7140" strokeWidth="2"/>
        {region.order === 2 && <g>
          <path d="M145 91h10v6q-5 3-10 0Z" fill="#154360aa"/>
          <path d="M132 98q6-4 12-2m10 0q6 2 12-1m-26 5q7 2 14 0" fill="none" stroke="#ddffff" strokeLinecap="round" strokeWidth="1.2"/>
        </g>}
        {Array.from({ length: 10 }, (_, i) => (
          <g key={i} transform={`translate(${44 + i * 11.25} ${i % 3 - 1})`}>
            <rect y="30" width="11.2" height="56" rx="1.4" fill={`url(#${id}-wood)`} stroke="#573529" strokeWidth="1.25"/>
            <path d="M1.8 84V32h8M5 81l.8-12" fill="none" stroke="#ffdb92" opacity=".65"/>
            <path d={`M4 ${37+i%4*3}q-1 7 1 15m3 13-.7 11M8 37l-.6 6`} fill="none" stroke="#8c4d31" opacity=".6"/>
            {region.order === 2 && i >= 5 && <>
              <path d={`M1 85v-${6 + i % 3 * 4}l3 3 3 -6 3 5V85Z`} fill="#4f313a55"/>
              <path d={`M2 ${77 - i % 3 * 4}l2 3m4 -4 1 2`} stroke="#ffe5b3" strokeWidth=".9" opacity=".78"/>
            </>}
            {i % 3 === 1 && <ellipse cx="7" cy={51+i} rx="1.4" ry="3" fill="#975027" stroke="#f7c07a" strokeWidth=".7"/>}
            <path stroke="#543133" strokeWidth="1.9" strokeLinecap="round" d="M5.6 35h.1m0 45h.1"/>
          </g>
        ))}
        {[84, 150].map(u => [33, 86].map(v => (
          <g key={u + '-' + v} transform={`translate(${u} ${v})`}>
            <ellipse cx="2" cy="0" rx="10" ry="3.6" fill="#381f245e"/>
            <path d="M-6 -18H6V0Q0 4-6 0Z" fill={`url(#${id}-log)`} stroke="#512d28"/>
            <ellipse cy="-18" rx="6" ry="3.5" fill="#e4b873" stroke="#613922"/>
            <ellipse cy="-18" rx="3" ry="1.65" fill="none" stroke="#b77343"/>
            <path d="M-6 -11Q0 -8 6 -11M-6 -8Q0 -5 6 -8" stroke="#ffdc8c" strokeWidth="1.8" fill="none"/>
          </g>
        )))}
        <path d="M84 24Q117 43 150 24" fill="none" stroke="#593727" strokeWidth="3.3"/>
        <path d="M84 23Q117 42 150 23" fill="none" stroke="#f6d795" strokeWidth="1.7"/>
        <g transform="translate(108 29) rotate(14)">
          <ellipse rx="10" ry="8" fill="none" stroke="#8c3326" strokeWidth="6"/>
          <ellipse cy="-1.5" rx="10" ry="8" fill="none" stroke="#ff6b3f" strokeWidth="5"/>
          <ellipse cy="-1.5" rx="10" ry="8" fill="none" stroke="#fff4c5" strokeWidth="5.2" strokeDasharray="5 9.2"/>
        </g>
        <path d="M143 43Q159 8 180 13" stroke="#56352c" strokeWidth="2.6" fill="none"/>
        <path d="M143 42Q159 7 180 12" stroke="#f6b761" strokeWidth="1.1" fill="none"/>
        <circle cx="151" cy="32" r="3.6" fill="#536578" stroke="#fae1a8"/>
        <path d="M180 12L177 63" stroke="#fffce5" strokeWidth=".9" opacity=".82"/>
      </svg>
      <span className="pier-float" aria-hidden="true" style={{ left: side > 0 ? '92.95%' : '7.05%' }}>
        <i className="pier-ripple" />
        <i className="pier-bobber" />
      </span>
    </button>
  )
})
