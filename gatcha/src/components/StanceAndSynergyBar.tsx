import React from 'react'
import { CloudRain, Flame, Gauge, Shield, Sparkles, Sun, Swords, Wind } from 'lucide-react'
import { TYPE_STYLES } from '../data/typeChart'
import { ResonanceState, StanceType, ThemeMode, WeatherBiome } from '../types/battle'

interface StanceAndSynergyBarProps {
  tacticalMode: boolean
  themeMode: ThemeMode
  stance: StanceType
  weather: WeatherBiome
  resonance: ResonanceState
  onChangeStance: (s: StanceType) => void
  onCycleWeather: () => void
}

const STANCES: {
  id: StanceType
  label: string
  hint: string
  icon: React.FC<{ className?: string }>
  activeClass: string
}[] = [
  {
    id: 'assault',
    label: 'Assault',
    hint: '+20% Atk & SpA',
    icon: Swords,
    activeClass: 'bg-rose-500 text-white border-rose-600 shadow-xs',
  },
  {
    id: 'guard',
    label: 'Guard',
    hint: '+30% Def/SpD & +1 Shield',
    icon: Shield,
    activeClass: 'bg-teal-600 text-white border-teal-700 shadow-xs',
  },
  {
    id: 'overclock',
    label: 'Overclock',
    hint: '+25% Speed & +12% Crit',
    icon: Gauge,
    activeClass: 'bg-violet-600 text-white border-violet-700 shadow-xs',
  },
]

const WEATHER_META: Record<WeatherBiome, { label: string; icon: React.FC<{ className?: string }>; badge: string }> = {
  clear: { label: 'Clear Sky', icon: Wind, badge: 'bg-slate-100 text-slate-600 border-slate-200' },
  sun: { label: 'Solar Flare', icon: Sun, badge: 'bg-amber-100 text-amber-800 border-amber-300' },
  rain: { label: 'Tempest Rain', icon: CloudRain, badge: 'bg-sky-100 text-sky-800 border-sky-300' },
  sand: { label: 'Sandstorm', icon: Flame, badge: 'bg-yellow-100 text-yellow-800 border-yellow-300' },
  aether: { label: 'Aether Field', icon: Sparkles, badge: 'bg-fuchsia-100 text-fuchsia-800 border-fuchsia-300' },
}

export const StanceAndSynergyBar: React.FC<StanceAndSynergyBarProps> = ({
  tacticalMode,
  themeMode,
  stance,
  weather,
  resonance,
  onChangeStance,
  onCycleWeather,
}) => {
  if (!tacticalMode) return null
  const isCyber = themeMode === 'cyber'
  const wMeta = WEATHER_META[weather]
  const WeatherIcon = wMeta.icon

  return (
    <div
      className={`w-full rounded-2xl px-3.5 py-2 border flex flex-wrap items-center justify-between gap-2 ${
        isCyber
          ? 'bg-slate-900/85 border-indigo-500/30 text-slate-100'
          : 'bg-white/95 border-slate-200/80 text-slate-800 shadow-2xs'
      }`}
    >
      {/* Tactical Stance Selector */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-[10px] font-extrabold uppercase tracking-wider opacity-60 mr-0.5">
          Stance [Q]
        </span>
        {STANCES.map((st) => {
          const Icon = st.icon
          const active = stance === st.id
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => onChangeStance(st.id)}
              title={st.hint}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-[11px] font-extrabold transition-all ${
                active
                  ? st.activeClass
                  : isCyber
                  ? 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3 h-3" />
              <span>{st.label}</span>
            </button>
          )
        })}
      </div>

      {/* Elemental Resonance & Weather Biome */}
      <div className="flex items-center gap-2 flex-wrap">
        <div
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] font-bold ${
            isCyber ? 'bg-slate-800/90 border-slate-700' : 'bg-slate-50 border-slate-200'
          }`}
          title="Elemental Resonance: Follow up with matching types for combo reactions!"
        >
          <span className="opacity-65">Field:</span>
          {resonance.lastType ? (
            <span
              className="px-1.5 py-0.2 rounded text-[10px] font-extrabold"
              style={{
                background: TYPE_STYLES[resonance.lastType].cardBg,
                color: TYPE_STYLES[resonance.lastType].text,
              }}
            >
              {resonance.lastType}
            </span>
          ) : (
            <span className="opacity-50">Neutral</span>
          )}
          {resonance.comboCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-amber-400/20 text-amber-600 font-extrabold text-[10px]">
              Combo ×{resonance.comboCount}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onCycleWeather}
          title="Click (or press W) to shift Arena Biome / Weather"
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-[11px] font-extrabold transition-transform hover:scale-[1.02] ${wMeta.badge}`}
        >
          <WeatherIcon className="w-3 h-3" />
          <span>{wMeta.label}</span>
        </button>
      </div>
    </div>
  )
}
