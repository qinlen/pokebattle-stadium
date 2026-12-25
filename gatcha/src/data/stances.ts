import { Gauge, Shield, Swords } from 'lucide-react'
import type { FC } from 'react'
import type { StanceType } from '../types/battle'

export interface StanceDefinition {
  id: StanceType
  label: string
  hint: string
  icon: FC<{ className?: string }>
  activeClass: string
}

// Duruşların tek kaynağı. MoveDeck ve StanceAndSynergyBar buradan okur;
// etiket veya ipucu değişecekse yalnızca burası düzenlenir.
export const STANCE_DEFS: StanceDefinition[] = [
  {
    id: 'assault',
    label: 'Saldırı',
    hint: 'Fiziksel ve özel saldırı +%20',
    icon: Swords,
    activeClass: 'bg-rose-500 text-white border-rose-600 shadow-xs',
  },
  {
    id: 'guard',
    label: 'Savunma',
    hint: 'Savunma +%30. Tur sonunda +1 kalkan. Kalkanın doluysa ilk uygun yedeğe aktarılır.',
    icon: Shield,
    activeClass: 'bg-teal-600 text-white border-teal-700 shadow-xs',
  },
  {
    id: 'overclock',
    label: 'Hız',
    hint: 'Hız +%25, kritik şansı +12 puan',
    icon: Gauge,
    activeClass: 'bg-violet-600 text-white border-violet-700 shadow-xs',
  },
]

export function stanceById(id: StanceType): StanceDefinition {
  return STANCE_DEFS.find(stance => stance.id === id) ?? STANCE_DEFS[0]
}
