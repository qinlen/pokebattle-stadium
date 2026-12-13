import { CloudRain, CloudSun, Sparkles, Sun, Wind } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { WeatherBiome } from '../types/battle'

export interface WeatherDefinition {
  label: string
  effect: string
  icon: LucideIcon
  badge: string
}

// Hava durumu etiketlerinin tek kaynağı. Arena, duruş çubuğu ve rehber buradan okur.
export const WEATHER_DEFS: Record<WeatherBiome, WeatherDefinition> = {
  clear: {
    label: 'Açık',
    effect: 'Hava bonusu yok',
    icon: CloudSun,
    badge: 'bg-slate-100 text-slate-600 border-slate-200',
  },
  sun: {
    label: 'Güneşli',
    effect: 'Ateş +%25 · Su −%25',
    icon: Sun,
    badge: 'bg-amber-100 text-amber-800 border-amber-300',
  },
  rain: {
    label: 'Yağmur',
    effect: 'Su +%25 · Ateş −%25',
    icon: CloudRain,
    badge: 'bg-sky-100 text-sky-800 border-sky-300',
  },
  sand: {
    label: 'Kum fırtınası',
    effect: 'Kaya ve Yer +%15',
    icon: Wind,
    badge: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  },
  aether: {
    label: 'Eter alanı',
    effect: 'Psişik, Ejderha ve Peri +%20',
    icon: Sparkles,
    badge: 'bg-fuchsia-100 text-fuchsia-800 border-fuchsia-300',
  },
}

export const WEATHER_ORDER: WeatherBiome[] = ['clear', 'sun', 'rain', 'sand', 'aether']
