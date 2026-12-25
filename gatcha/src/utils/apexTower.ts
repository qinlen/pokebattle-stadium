import type { PokemonInstance } from '../types/battle'
import { createPokemonAtLevel, findPokedexTemplate } from '../data/fullPokedexDb'

export type TowerRelicId =
  | 'swift-start'
  | 'iron-aegis'
  | 'power-surge'
  | 'vampiric-edge'
  | 'crit-lens'
  | 'guardian-spirit'

export interface TowerRelicDef {
  id: TowerRelicId
  name: string
  description: string
  badge: string
}

export const TOWER_RELICS: readonly TowerRelicDef[] = [
  { id: 'swift-start', name: 'Rüzgâr Mührü', description: 'Her katta ilk Pokémon +1 Hız kademesiyle başlar.', badge: 'Hız' },
  { id: 'iron-aegis', name: 'Obsidyen Kalkan', description: 'Her katta ilk Pokémon fazladan +1 Kalkan ile başlar.', badge: 'Kalkan' },
  { id: 'power-surge', name: 'Kızıl Kıvılcım', description: 'Her katta +1 Saldırı ve +1 Özel Saldırı ile başlar.', badge: 'Güç' },
  { id: 'vampiric-edge', name: 'Can Çekirdeği', description: 'Kat sonunda takımın %25 HP yeniler.', badge: 'Şifa' },
  { id: 'crit-lens', name: 'Keskin Mercek', description: 'Kule savaşlarında +1 ekstra kalkan kırma potansiyeli verir.', badge: 'Kritik' },
  { id: 'guardian-spirit', name: 'Zirve Aurası', description: 'Her katta tüm takım +1 Savunma ve Özel Savunma ile başlar.', badge: 'Dayanım' },
] as const

export interface ApexTowerState {
  bestFloor: number
  currentFloor: number
  points: number
  relics: TowerRelicId[]
  shinyCharm: boolean
}

export const TOWER_MIN_BADGES = 4

export const EMPTY_TOWER_STATE: ApexTowerState = {
  bestFloor: 0,
  currentFloor: 0,
  points: 0,
  relics: [],
  shinyCharm: false,
}

export interface TowerShopItem {
  id: 'shinyCharm' | 'masterball' | 'evoCrystal' | 'skillShard'
  name: string
  description: string
  cost: number
}

export const TOWER_SHOP_ITEMS: readonly TowerShopItem[] = [
  { id: 'shinyCharm', name: 'Shiny Tılsımı', description: 'Kalıcı olarak tüm vahşi, sürü ve yumurta Shiny şansını ×2 katlar.', cost: 250 },
  { id: 'masterball', name: 'Master Ball', description: 'Herhangi bir vahşi veya efsanevi Pokémon’u %100 yakalar.', cost: 150 },
  { id: 'evoCrystal', name: 'Evrim Kristali', description: 'Nadir evrimler ve Kristal Çağırma için kullanılır.', cost: 80 },
  { id: 'skillShard', name: 'Yetenek Parçası', description: 'Pokémon hamlelerini güçlendirir veya yetenek değiştirir.', cost: 50 },
] as const

export function restoreTowerState(raw: unknown): ApexTowerState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ...EMPTY_TOWER_STATE }
  const t = raw as Partial<ApexTowerState>
  const validRelicIds = new Set<string>(TOWER_RELICS.map(r => r.id))
  const relics = Array.isArray(t.relics)
    ? [...new Set(t.relics.filter((id): id is TowerRelicId => typeof id === 'string' && validRelicIds.has(id)))].slice(0, 4)
    : []
  return {
    bestFloor: Number.isSafeInteger(t.bestFloor) && t.bestFloor! > 0 ? t.bestFloor! : 0,
    currentFloor: Number.isSafeInteger(t.currentFloor) && t.currentFloor! >= 0 ? t.currentFloor! : 0,
    points: Number.isSafeInteger(t.points) && t.points! > 0 ? t.points! : 0,
    relics,
    shinyCharm: t.shinyCharm === true,
  }
}

export function towerRewardForFloor(floor: number): { points: number; gold: number; isBoss: boolean } {
  const isBoss = floor > 0 && floor % 5 === 0
  return {
    points: isBoss ? 60 + floor * 4 : 25 + floor * 2,
    gold: isBoss ? 300 + floor * 25 : 100 + floor * 15,
    isBoss,
  }
}

export function rollRelicChoices(owned: readonly TowerRelicId[], rand = Math.random): TowerRelicDef[] {
  const pool = TOWER_RELICS.filter(r => !owned.includes(r.id))
  const copy = [...pool]
  const out: TowerRelicDef[] = []
  while (out.length < 3 && copy.length > 0) {
    const idx = Math.floor(rand() * copy.length)
    out.push(copy.splice(idx, 1)[0])
  }
  return out
}

const TOWER_SPECIES_TIERS: readonly (readonly string[])[] = [
  ['pikachu', 'growlithe', 'starmie', 'scyther', 'haunter', 'kadabra', 'eevee', 'poliwhirl'],
  ['charizard', 'blastoise', 'venusaur', 'gyarados', 'arcanine', 'gengar', 'alakazam', 'lapras', 'lucario'],
  ['dragonite', 'tyranitar', 'metagross', 'garchomp', 'salamence', 'milotic', 'gardevoir', 'togekiss'],
]

export function buildTowerTeam(floor: number, baseLevel: number, rand = Math.random): { team: PokemonInstance[]; title: string; isBoss: boolean } {
  const isBoss = floor % 5 === 0
  const tierIdx = isBoss ? 2 : floor >= 6 ? 2 : floor >= 3 ? 1 : 0
  const pool = TOWER_SPECIES_TIERS[tierIdx].filter(id => !!findPokedexTemplate(id))
  const count = isBoss ? 3 : floor >= 3 ? 2 : 1
  const level = Math.min(100, Math.max(10, baseLevel + Math.floor(floor / 2) + (isBoss ? 2 : 0)))
  const team: PokemonInstance[] = []
  for (let i = 0; i < count; i++) {
    const speciesId = pool[Math.floor(rand() * pool.length)] ?? 'lucario'
    team.push(createPokemonAtLevel(speciesId, level))
  }
  return {
    team,
    title: isBoss ? `Apex Kulesi · ${floor}. Kat Şampiyonu` : `Apex Kulesi · ${floor}. Kat Meydan Okuyanı`,
    isBoss,
  }
}

export function applyTowerRelicsToParty(party: PokemonInstance[], relics: readonly TowerRelicId[]): PokemonInstance[] {
  return party.map((mon, idx) => {
    const next = { ...mon, stages: { ...mon.stages } }
    if (idx === 0 && relics.includes('swift-start')) next.stages.spe = Math.min(6, next.stages.spe + 1)
    if (idx === 0 && relics.includes('power-surge')) {
      next.stages.atk = Math.min(6, next.stages.atk + 1)
      next.stages.spa = Math.min(6, next.stages.spa + 1)
    }
    if (idx === 0 && relics.includes('iron-aegis')) {
      next.maxShield = (next.maxShield || 2) + 1
      next.shield = (next.shield || 0) + 1
    }
    if (relics.includes('guardian-spirit')) {
      next.stages.def = Math.min(6, next.stages.def + 1)
      next.stages.spd = Math.min(6, next.stages.spd + 1)
    }
    return next
  })
}
