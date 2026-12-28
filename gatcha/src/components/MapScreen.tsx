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
  const needsTick = worldMarks.length > 0 || naturalEvent !== null || overworld.trail != null

  useEffect(() => {
    if (!needsTick) return
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [needsTick])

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
    onEventClosed(naturalEvent.endsAt)
  }, [naturalEvent, now, onEventClosed])

  const localEvent = naturalEvent?.regionId === overworld.region.id ? naturalEvent : null
  const route = localEvent && now >= localEvent.omenUntil ? localEvent.route : overworld.trail
  return (
    <OverworldMapView
      {...overworld}
      marks={marks}
      iceTiles={iceTiles}
      now={now}
      trail={route && route.regionId === overworld.region.id && route.expiresAt > now ? route : null}
      event={localEvent}
      eventNow={now}
    />
  )
}
