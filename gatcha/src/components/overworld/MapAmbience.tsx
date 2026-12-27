import { memo, type RefObject } from 'react'
import type { WorldRegion } from '../../types/rpg'
import type { MapStride } from './useOverworldMovement'
import { Atmosphere } from '../vfx/Atmosphere'

export const MapAmbience = memo(function MapAmbience({ region, stride, night = 0, overview, covered,
  biomeId = region?.id ?? '', weather = region?.biomeWeather ?? 'clear' }: {
  region?: WorldRegion
  biomeId?: string
  weather?: WorldRegion['biomeWeather']
  stride?: RefObject<MapStride>
  night?: number
  overview?: boolean
  covered?: boolean
}) {
  return <Atmosphere map region={region} biomeId={biomeId} weather={weather} stride={stride}
    night={night} overview={overview} covered={covered} />
})
