import React from 'react'
import { typeNames, TYPE_STYLES } from '../data/typeChart'
import { STANCE_DEFS } from '../data/stances'
import type { EncounterPeriod } from '../utils/dayNight'
import { WEATHER_DEFS } from '../data/weather'
import { ResonanceState, StanceType, ThemeMode, WeatherBiome } from '../types/battle'

interface StanceAndSynergyBarProps {
  disabled: boolean
  transferred?: boolean
  period: EncounterPeriod
  tacticalMode: boolean
  themeMode: ThemeMode
  stance: StanceType
  weather: WeatherBiome
  resonance: ResonanceState
  onChangeStance: (s: StanceType) => void
}

const STANCES = STANCE_DEFS

const WEATHER_META = WEATHER_DEFS

export const StanceAndSynergyBar: React.FC<StanceAndSynergyBarProps> = ({
  disabled,
  transferred,
  tacticalMode,
  period,
  themeMode,
  stance,
  weather,
  resonance,
  onChangeStance,
}) => {
  if (!tacticalMode) return null
  const isCyber = themeMode === 'cyber'
  const wMeta = WEATHER_META[weather]
  const WeatherIcon = wMeta.icon

  return (
    <div
      className={`stance-slot w-full rounded-2xl px-3.5 py-2 border flex flex-wrap items-center justify-between gap-2 ${
        isCyber
          ? 'bg-slate-900/85 border-indigo-500/30 text-slate-100'
          : 'bg-white/95 border-slate-200/80 text-slate-800 shadow-2xs'
      }`}
    >
      {/* Tactical Stance Selector */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <span className="text-[10px] font-extrabold uppercase tracking-wider opacity-60 mr-0.5 stance-label">
          Duruş [Q]
        </span>
        {STANCES.map((st) => {
          const Icon = st.icon
          const active = stance === st.id
          return (
            <button
              key={st.id}
              disabled={disabled}
              type="button"
              onClick={() => onChangeStance(st.id)}
              aria-pressed={active}
              data-stance-btn={st.id}
              title={`${st.hint} [Q]`}
              aria-label={`${st.label} · ${st.hint}`}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-[11px] font-extrabold transition-all ${
                active
                  ? st.activeClass
                  : isCyber
                  ? 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3 h-3" />
              <span>{st.label}{st.id === 'guard' && transferred && <span role="status" className="block text-[10px]">Kalkan aktarıldı</span>}</span>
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
          data-active={!!resonance.lastType}
          title="Alan, son hamlenin türünü gösterir. Uyumlu bir sonraki hamle rezonans oluşturur."
        >
          <span className="opacity-65">Alan:</span>
          {resonance.lastType ? (
            <span
              className="px-1.5 py-0.2 rounded text-[10px] font-extrabold"
              style={{
                background: TYPE_STYLES[resonance.lastType].cardBg,
                color: TYPE_STYLES[resonance.lastType].text,
              }}
            >
              {typeNames[resonance.lastType]}
            </span>
          ) : (
            <span className="opacity-50">Nötr</span>
          )}
        </div>

        <div
          title="Hava durumu bölge biyomuna göre başlar; hamle ve yeteneklerle değişebilir."
          className={`stage-weather inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-[11px] font-extrabold ${wMeta.badge}`}
        >
          <WeatherIcon className="w-3 h-3" />
          <span>{weather === 'sun' && period === 'night' ? 'Güneş etkisi' : wMeta.label}</span>
        </div>
      </div>
    </div>
  )
}
