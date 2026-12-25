import React, { useRef, useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Footprints, Hand, MessageCircle } from 'lucide-react'
import type { GridPoint } from './pathfinding'
import { DELTA, type FacingDir, type Interaction } from './interactions'

interface HudControlsProps {
  playerPos: GridPoint
  target?: Interaction
  runToggle: boolean
  onToggleRun: () => void
  onSteer: (vector: GridPoint | null) => void
  onInteract: () => void
}

export function InteractHint({ target, onInteract }: { target: Interaction; onInteract: () => void }) {
  return (
    <button type="button" className="interact-hint" onClick={onInteract}
      data-interact-hint={target.kind === 'npc' ? target.npc.id : target.kind}
      data-interact-label={`E · ${target.action}`}>
      <kbd>E</kbd><span>{target.name}</span><em>{target.action}</em>
    </button>
  )
}

const arrows = { up: ArrowUp, down: ArrowDown, left: ArrowLeft, right: ArrowRight }
const labels = { up: 'Yukarı', down: 'Aşağı', left: 'Sola', right: 'Sağa' }

export const HudControls: React.FC<HudControlsProps> = ({
  playerPos, target, runToggle, onToggleRun, onSteer, onInteract,
}) => {
  const [stick, setStick] = useState<GridPoint | null>(null)
  const pointer = useRef<number | null>(null)

  const fadeLeft = playerPos.y >= 12 && playerPos.x <= 3
  const fadeRight = playerPos.y >= 12 && playerPos.x >= 8

  const steer = (vector: GridPoint | null) => {
    setStick(vector)
    onSteer(vector)
  }

  const drag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointer.current !== e.pointerId) return
    const rect = e.currentTarget.getBoundingClientRect()
    const dx = e.clientX - rect.left - rect.width / 2
    const dy = e.clientY - rect.top - rect.height / 2
    const radius = Math.hypot(dx, dy)
    const power = Math.min(1, (radius - 8) / 22)
    steer(power <= 0 ? null : { x: dx * power / radius, y: dy * power / radius })
  }
  const release = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointer.current !== e.pointerId) return
    pointer.current = null
    steer(null)
  }

  const knobTransform = stick ? `translate(${stick.x * 15}px, ${stick.y * 15}px)` : 'translate(0, 0)'

  return (
    <>
      {/* Bottom-Left Virtual Joystick */}
      <div
        data-joystick
        onPointerDown={e => {
          if (pointer.current !== null || e.button !== 0) return
          e.preventDefault()
          pointer.current = e.pointerId
          e.currentTarget.setPointerCapture(e.pointerId)
          drag(e)
        }}
        onPointerMove={drag}
        onLostPointerCapture={release}
        onPointerUp={release}
        onPointerCancel={release}
        className={`pointer-events-auto touch-none select-none absolute bottom-3 left-3 sm:bottom-4 sm:left-4 w-[88px] h-[88px] rounded-full bg-slate-950/35 backdrop-blur-md border border-white/40 shadow-[0_8px_24px_rgba(15,23,42,0.35)] flex items-center justify-center transition-opacity duration-200 ${
          fadeLeft ? 'opacity-35 hover:opacity-100' : 'opacity-95'
        }`}
      >
        {/* Center Knob */}
        <div
          style={{ transform: knobTransform }}
          className="pointer-events-none w-8 h-8 rounded-full bg-gradient-to-b from-white to-slate-200 border border-white/90 shadow-md transition-transform duration-100"
        />

        {(Object.keys(arrows) as FacingDir[]).map(dir => {
          const Arrow = arrows[dir]
          return <button type="button" key={dir} aria-label={labels[dir]} data-dir={dir}
            onClick={e => {
              if (e.detail === 0) { onSteer(DELTA[dir]); onSteer(null) }
            }}>
            <Arrow size={16} />
          </button>
        })}
      </div>

      {/* Bottom-Right Action Buttons */}
      <div
        className={`hud-actions pointer-events-auto absolute right-3 sm:right-4 flex items-end gap-2.5 opacity-95 ${fadeRight ? 'hud-actions-raised top-16' : 'bottom-3 sm:bottom-4'}`}
      >
        <button
          type="button"
          disabled={!target}
          title={target ? `${target.name} · ${target.action}` : 'Etkileşim için yaklaş'}
          onClick={onInteract}
          className="hud-interact w-11 h-11 rounded-full backdrop-blur-md border flex items-center justify-center shadow-lg bg-teal-800/95 border-white/60 text-white disabled:bg-slate-950/35 disabled:text-white/50"
        >
          {target?.kind === 'npc' ? <MessageCircle size={19} /> : <Hand size={19} />}
        </button>

        <button
          type="button"
          aria-pressed={runToggle} title={runToggle ? 'Koşmayı kapat' : 'Koşmayı aç'}
          onClick={(e) => {
            e.stopPropagation()
            onToggleRun()
          }}
          className={`hud-run w-14 h-14 rounded-full backdrop-blur-md border-2 flex items-center justify-center transition-all active:scale-95 ${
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
