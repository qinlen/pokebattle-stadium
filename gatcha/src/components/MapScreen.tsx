import React, { type ComponentProps, useEffect, useMemo, useState } from 'react'
import { OverworldMapView } from './OverworldMapView'
import { activeMarks, iceCrossing, type WorldMark } from '../utils/worldMarks'
import { eventPhaseAt, type NaturalEvent } from '../utils/naturalEvents'

type OverworldProps = Omit<ComponentProps<typeof OverworldMapView>, 'now' | 'eventNow' | 'marks' | 'iceTiles' | 'event'>

interface MapScreenProps {
  overworld: OverworldProps
  worldMarks: WorldMark[]
  naturalEvent: NaturalEvent | null
  onEventClosed: (at: number) => void
}

export const MapScreen: React.FC<MapScreenProps> = ({ overworld, worldMarks, naturalEvent, onEventClosed }) => {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  const marks = useMemo(
    () => activeMarks(worldMarks, now, overworld.region.id),
    [worldMarks, now, overworld.region.id],
  )
  const iceTiles = useMemo(
    () => iceCrossing(overworld.region, worldMarks, now),
    [overworld.region, worldMarks, now],
  )

  useEffect(() => {
    if (!naturalEvent) return
    if (eventPhaseAt(naturalEvent, now) !== 'closed') return
    onEventClosed(now)
  }, [naturalEvent, now, onEventClosed])

  return (
    <OverworldMapView
      {...overworld}
      marks={marks}
      iceTiles={iceTiles}
      now={now}
      event={naturalEvent}
      eventNow={now}
    />
  )
}
