import React, { useEffect, useState } from 'react'
import { Gauge, Shield, Sparkles, X } from 'lucide-react'
import type { ThemeMode } from '../types/battle'

const HINT_KEY = 'pokebattle.mechanicHintSeen.v1'

interface MechanicHintProps {
  themeMode: ThemeMode
  tacticalMode: boolean
}

const HINTS = [
  {
    icon: Shield,
    title: 'Kalkan',
    text: 'Her Pokémon 3 kalkanla başlar. Kalkan kırılınca alınan hasar %35 artar, hız %35 düşer.',
  },
  {
    icon: Sparkles,
    title: 'Rezonans',
    text: 'Son hamlenin türüyle uyumlu bir hamle seçersen ek hasar verirsin. Kartta Rezonans yazar.',
  },
  {
    icon: Gauge,
    title: 'Duruş',
    text: 'Saldırı hasarı, Savunma direnci, Hız ise sırayı belirler. Tur içinde değiştirebilirsin.',
  },
]

export const MechanicHint: React.FC<MechanicHintProps> = ({ themeMode, tacticalMode }) => {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!tacticalMode) return
    try {
      if (localStorage.getItem(HINT_KEY) !== '1') setOpen(true)
    } catch {
      // storage kapalıysa ipucu gösterilmez
    }
  }, [tacticalMode])

  if (!open) return null
  const isCyber = themeMode === 'cyber'

  const dismiss = () => {
    setOpen(false)
    try {
      localStorage.setItem(HINT_KEY, '1')
    } catch {
      // yoksay
    }
  }

  return (
    <div
      role="note"
      aria-label="Savaş mekanikleri ipucu"
      className={`mechanic-hint ${isCyber ? 'is-cyber' : ''}`}
    >
      <div className="mechanic-hint-head">
        <strong>İlk savaş ipuçları</strong>
        <button type="button" onClick={dismiss} aria-label="İpucunu kapat" title="Kapat">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <ul>
        {HINTS.map((hint) => {
          const Icon = hint.icon
          return (
            <li key={hint.title}>
              <Icon className="w-3.5 h-3.5" />
              <span>
                <strong>{hint.title}:</strong> {hint.text}
              </span>
            </li>
          )
        })}
      </ul>
      <button type="button" className="mechanic-hint-ok" onClick={dismiss}>
        Anladım
      </button>
    </div>
  )
}
