import { memo } from 'react'
import type { WeatherBiome } from '../types/battle'
import { Atmosphere } from './vfx/Atmosphere'

export const BattleWeather = memo(function BattleWeather({ weather, biomeId = '', night = 0 }: {
  weather: WeatherBiome
  biomeId?: string
  night?: number
}) {
  return weather === 'clear' ? null : (
    <>
      <div className="weather-light" aria-hidden="true" />
      <Atmosphere weather={weather} biomeId={biomeId} night={night} />
    </>
  )
})
