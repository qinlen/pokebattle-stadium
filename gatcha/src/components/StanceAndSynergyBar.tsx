import React from 'react'
import { useI18n } from '../i18n'
import { STANCE_LABELS_EN } from '../i18n/enContent'
import { TYPE_STYLES } from '../data/typeChart'
import { TypeIcon } from './TypeIcons'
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
  const { lang, t, typeName } = useI18n()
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
          {t('battle.stanceKey')}
        </span>
        {STANCES.map((st) => {
          const Icon = st.icon
          const active = stance === st.id
          const stLabel = lang === 'en' ? STANCE_LABELS_EN[st.id].label : st.label
          const stHint = lang === 'en' ? STANCE_LABELS_EN[st.id].hint : st.hint
          return (
            <button
              key={st.id}
              disabled={disabled}
              type="button"
              onClick={() => onChangeStance(st.id)}
              aria-pressed={active}
              data-stance-btn={st.id}
              title={`${stHint} [Q]`}
              aria-label={`${stLabel} · ${stHint}`}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-[11px] font-extrabold transition-all ${
                active
                  ? st.activeClass
                  : isCyber
                  ? 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3 h-3" />
              <span>{stLabel}{st.id === 'guard' && transferred && <span role="status" className="inline-flex items-center ml-1 px-1 py-0.5 rounded bg-black/15 text-[9px] leading-none">{t('battle.shieldTransferred')}</span>}</span>
            </button>
          )
        })}
      </div>

      {/* Elemental Resonance & Weather Biome */}
      <div className="flex items-center gap-2 flex-wrap">
        <div
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] font-bold whitespace-nowrap ${
            isCyber ? 'bg-slate-800/90 border-slate-700' : 'bg-slate-50 border-slate-200'
          }`}
          data-active={!!resonance.lastType}
          title="Alan, son hamlenin türünü gösterir. Uyumlu bir sonraki hamle rezonans oluşturur."
        >
          <span className="opacity-65">{t('battle.field')}</span>
          {resonance.lastType ? (
            <span
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] leading-none font-extrabold"
              style={{
                background: TYPE_STYLES[resonance.lastType].cardBg,
                color: TYPE_STYLES[resonance.lastType].text,
              }}
            >
              <TypeIcon type={resonance.lastType} className="w-3 h-3" />
              {typeName(resonance.lastType)}
            </span>
          ) : (
            <span className="opacity-50">Nötr</span>
          )}
        </div>

        <div
          title="Hava durumu bölge biyomuna göre başlar; hamle ve yeteneklerle değişebilir."
          className={`stage-weather inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-[11px] font-extrabold whitespace-nowrap ${wMeta.badge}`}
        >
          <WeatherIcon className="w-3 h-3" />
          <span>{weather === 'sun' && period === 'night' ? 'Güneş etkisi' : wMeta.label}</span>
        </div>
      </div>
    </div>
  )
}
