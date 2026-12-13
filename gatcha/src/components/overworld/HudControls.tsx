import React, { useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Backpack, Footprints, Swords } from 'lucide-react'
import { MapNpc } from '../../types/rpg'
import { GridPoint } from './pathfinding'
import { FacingDir } from './useOverworldMovement'

interface HudControlsProps {
  playerPos: GridPoint
  npcs: MapNpc[]
  defeatedNpcIds: string[]
  runToggle: boolean
  onToggleRun: () => void
  onPressDir: (dir: FacingDir) => void
  onReleaseDir: (dir: FacingDir) => void
  onOpenBag: () => void
  onChallengeNearby: (npc: MapNpc) => void
}

export const InteractHint: React.FC<{ npc: MapNpc | null; defeated: boolean }> = ({ npc, defeated }) => {
  const label = npc ? (defeated ? 'Konuş' : 'Konuş / Savaş') : 'İncele'
  return (
    <div
      className="interact-hint"
      data-interact-hint={npc ? npc.id : 'none'}
      data-interact-label={`E · ${label}`}
      aria-live="polite"
    >
      <kbd>E</kbd>
      <span>{npc ? `${npc.name} · ${npc.title}` : 'Yakında etkileşim yok'}</span>
      <em>{label}</em>
    </div>
  )
}

export const HudControls: React.FC<HudControlsProps> = ({
  playerPos,
  npcs,
  defeatedNpcIds,
  runToggle,
  onToggleRun,
  onPressDir,
  onReleaseDir,
  onOpenBag,
  onChallengeNearby,
}) => {
  const [activeStickDir, setActiveStickDir] = useState<FacingDir | null>(null)

  const nearbyNpc = npcs.find((n) => Math.abs(n.x - playerPos.x) + Math.abs(n.y - playerPos.y) <= 2)
  const nearbyUndefeated = nearbyNpc && !defeatedNpcIds.includes(nearbyNpc.id)

  const fadeLeft = playerPos.y >= 12 && playerPos.x <= 3
  const fadeRight = playerPos.y >= 12 && playerPos.x >= 8

  const handleDirDown = (dir: FacingDir, e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    setActiveStickDir(dir)
    onPressDir(dir)
  }

  const handleDirUp = (dir: FacingDir, e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation()
    setActiveStickDir((cur) => (cur === dir ? null : cur))
    onReleaseDir(dir)
  }

  const knobTransform =
    activeStickDir === 'up'
      ? 'translateY(-11px)'
      : activeStickDir === 'down'
      ? 'translateY(11px)'
      : activeStickDir === 'left'
      ? 'translateX(-11px)'
      : activeStickDir === 'right'
      ? 'translateX(11px)'
      : 'translate(0, 0)'

  return (
    <>
      {/* Bottom-Left Virtual Joystick */}
      <div
        className={`pointer-events-auto absolute bottom-3 left-3 sm:bottom-4 sm:left-4 w-[88px] h-[88px] rounded-full bg-slate-950/35 backdrop-blur-md border border-white/40 shadow-[0_8px_24px_rgba(15,23,42,0.35)] flex items-center justify-center transition-opacity duration-200 ${
          fadeLeft ? 'opacity-35 hover:opacity-100' : 'opacity-95'
        }`}
      >
        {/* Center Knob */}
        <div
          style={{ transform: knobTransform }}
          className="pointer-events-none w-8 h-8 rounded-full bg-gradient-to-b from-white to-slate-200 border border-white/90 shadow-md transition-transform duration-100"
        />

        {/* Directional Hit Zones */}
        <button
          type="button"
          aria-label="Move Up"
          onPointerDown={(e) => handleDirDown('up', e)}
          onPointerUp={(e) => handleDirUp('up', e)}
          onPointerCancel={(e) => handleDirUp('up', e)}
          onLostPointerCapture={(e) => handleDirUp('up', e)}
          className="absolute top-0.5 left-1/2 -translate-x-1/2 w-8 h-7 flex items-center justify-center text-white/80 hover:text-white active:scale-90"
        >
          <ArrowUp className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          aria-label="Move Down"
          onPointerDown={(e) => handleDirDown('down', e)}
          onPointerUp={(e) => handleDirUp('down', e)}
          onPointerCancel={(e) => handleDirUp('down', e)}
          onLostPointerCapture={(e) => handleDirUp('down', e)}
          className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-8 h-7 flex items-center justify-center text-white/80 hover:text-white active:scale-90"
        >
          <ArrowDown className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          aria-label="Move Left"
          onPointerDown={(e) => handleDirDown('left', e)}
          onPointerUp={(e) => handleDirUp('left', e)}
          onPointerCancel={(e) => handleDirUp('left', e)}
          onLostPointerCapture={(e) => handleDirUp('left', e)}
          className="absolute left-0.5 top-1/2 -translate-y-1/2 w-7 h-8 flex items-center justify-center text-white/80 hover:text-white active:scale-90"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          aria-label="Move Right"
          onPointerDown={(e) => handleDirDown('right', e)}
          onPointerUp={(e) => handleDirUp('right', e)}
          onPointerCancel={(e) => handleDirUp('right', e)}
          onLostPointerCapture={(e) => handleDirUp('right', e)}
          className="absolute right-0.5 top-1/2 -translate-y-1/2 w-7 h-8 flex items-center justify-center text-white/80 hover:text-white active:scale-90"
        >
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Bottom-Right Action Buttons */}
      <div
        className={`pointer-events-auto absolute bottom-3 right-3 sm:bottom-4 sm:right-4 flex items-end gap-2.5 transition-opacity duration-200 ${
          fadeRight ? 'opacity-35 hover:opacity-100' : 'opacity-95'
        }`}
      >
        <button
          type="button"
          title="Çantayı Aç [B]"
          onClick={(e) => {
            e.stopPropagation()
            onOpenBag()
          }}
          className="w-11 h-11 rounded-full bg-slate-950/45 hover:bg-slate-900/65 backdrop-blur-md border border-white/45 text-white flex items-center justify-center shadow-lg transition-transform active:scale-95"
        >
          <Backpack className="w-4 h-4" />
        </button>

        <button
          type="button"
          disabled={!nearbyNpc}
          title={nearbyNpc ? `${nearbyNpc.name} ile Savaş` : 'Savaşmak için bir eğitmenin yanına yürü'}
          onClick={(e) => {
            e.stopPropagation()
            if (nearbyNpc) onChallengeNearby(nearbyNpc)
          }}
          className={`w-11 h-11 rounded-full backdrop-blur-md border flex items-center justify-center shadow-lg transition-all ${
            nearbyUndefeated
              ? 'bg-amber-500/90 border-amber-200 text-white animate-pulse shadow-[0_0_16px_rgba(245,158,11,0.75)] active:scale-95'
              : nearbyNpc
              ? 'bg-slate-900/60 border-white/55 text-white hover:bg-slate-800/80 active:scale-95'
              : 'bg-slate-950/30 border-white/25 text-white/40 cursor-not-allowed'
          }`}
        >
          <Swords className="w-4 h-4" />
        </button>

        <button
          type="button"
          title={runToggle ? 'Dash ON (Shift)' : 'Dash OFF (Shift)'}
          onClick={(e) => {
            e.stopPropagation()
            onToggleRun()
          }}
          className={`w-14 h-14 rounded-full backdrop-blur-md border-2 flex items-center justify-center transition-all active:scale-95 ${
            runToggle
              ? 'bg-gradient-to-br from-cyan-400 to-teal-500 border-white text-white shadow-[0_0_22px_rgba(34,211,238,0.85)] scale-105'
              : 'bg-slate-950/45 hover:bg-cyan-500/35 border-cyan-300/75 text-cyan-100 shadow-[0_0_14px_rgba(34,211,238,0.45)]'
          }`}
        >
          <Footprints className="w-6 h-6" />
        </button>
      </div>
    </>
  )
}
