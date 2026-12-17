import { useEffect, useState } from 'react'

export interface PokedexLore {
  abilities: Record<string, string[]>
}

let cached: PokedexLore | null = null
let pending: Promise<PokedexLore> | null = null

export function loadPokedexLore(): Promise<PokedexLore> {
  if (cached) return Promise.resolve(cached)
  pending ??= import('./pokedexLore.json').then((mod) => {
    cached = mod.default as PokedexLore
    return cached
  })
  return pending
}

export function getPokedexLore(): PokedexLore | null {
  return cached
}

export function usePokedexLore(): PokedexLore | null {
  const [lore, setLore] = useState<PokedexLore | null>(() => getPokedexLore())
  useEffect(() => {
    if (lore) return
    let alive = true
    loadPokedexLore().then((loaded) => {
      if (alive) setLore(loaded)
    })
    return () => { alive = false }
  }, [lore])
  return lore
}
