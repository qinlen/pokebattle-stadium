import type { PokemonInstance } from '../types/battle'
import type { InventoryState, PokedexDiscoveryStatus } from '../types/rpg'
import type { TrailRoute } from './trail'
import type { WorldMark } from './worldMarks'
import type { NaturalEvent } from './naturalEvents'
import type { RememberedWild } from './wildMemory'
import { normalizeGachaState, type GachaState } from './gacha'
import { restoreProgression } from './progression'

export const SAVE_KEY = 'pokebattle_rpg_save_v3'
export const SAVE_SCHEMA_VERSION = 2
export const LEGACY_BACKUP_KEY = SAVE_KEY + '.before-plan4-fixes'

export const INITIAL_INVENTORY: InventoryState = {
  gold: 400,
  pokeball: 8,
  greatball: 2,
  ultraball: 0,
  masterball: 0,
  potion: 5,
  superPotion: 2,
  hyperPotion: 0,
  revive: 1,
  skillShard: 1,
  evoCrystal: 0,
}

export interface PersistedRpg {
  schemaVersion?: number
  cycleMs?: number
  trainerName: string
  avatarSpeciesId?: string
  regionId: string
  playerPos: { x: number; y: number }
  party: PokemonInstance[]
  pcBox: PokemonInstance[]
  badges: string[]
  defeatedNpcIds: string[]
  inventory: InventoryState
  pokedex: Record<string, PokedexDiscoveryStatus>
  trail?: TrailRoute | null
  worldMarks?: WorldMark[]
  naturalEvent?: NaturalEvent | null
  eventSteps?: number
  lastEventClosedAt?: number | null
  specialKind?: 'mirror' | 'giant' | null
  wildMemory?: RememberedWild[]
  playtimeMs?: number
  specialEncounter?: { id: string; uid: string; completed: boolean } | null
  gacha?: GachaState
}

export function baseForm(mon: PokemonInstance): PokemonInstance {
  if (!mon.awakened || !mon.preMega) return mon
  return { ...mon, ...mon.preMega, currentHp: Math.min(mon.currentHp, mon.preMega.maxHp),
    awakened: false, preMega: undefined, megaTurnsLeft: undefined }
}

export function persistentForm(mon: PokemonInstance, party: PokemonInstance[]) {
  const original = mon.awakened ? party.find(p => p.uid === mon.uid) : undefined
  return {
    ...(original ?? mon), currentHp: mon.currentHp, fainted: mon.fainted, status: mon.status,
    moves: mon.moves, itemConsumed: mon.itemConsumed, awakened: false, brokenTurns: 0, seeded: false, flinched: false, hasActed: false,
    shield: mon.maxShield, stages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
  }
}

// Eski kayıtları sırayla güncel şemaya taşır. Tanınmayan yeni sürüm reddedilir.
export function migrateSave(parsed: PersistedRpg): PersistedRpg | null {
  const version = Number(parsed.schemaVersion) || 1
  if (version > SAVE_SCHEMA_VERSION) return null
  let next: PersistedRpg = { ...parsed }
  if (version < 2) {
    next = {
      ...next,
      inventory: { ...INITIAL_INVENTORY, ...(parsed.inventory ?? {}) },
      gacha: parsed.gacha ? normalizeGachaState(parsed.gacha) : undefined,
    }
  }
  return { ...next, schemaVersion: SAVE_SCHEMA_VERSION }
}

export function loadSavedRpg(rawInput?: string): { saved: PersistedRpg | null; blocked: boolean } {
  const unreadable = { saved: null, blocked: true }
  try {
    const raw = rawInput ?? localStorage.getItem(SAVE_KEY)
    if (raw === null) return { saved: null, blocked: false }
    const parsed = JSON.parse(raw) as PersistedRpg
    if (!Array.isArray(parsed.party) || !parsed.party.length ||
      [parsed.pcBox, parsed.badges, parsed.defeatedNpcIds].some(list => list != null && !Array.isArray(list)) ||
      [parsed.inventory, parsed.pokedex].some(obj => obj != null && (typeof obj !== 'object' || Array.isArray(obj)))) return unreadable
    const migrated = migrateSave(parsed)
    if (!migrated) return unreadable
    // Tek bir bozuk Pokémon kaydı tüm macerayı silmesin: yüklenemeyenler atlanır.
    const owned = new Set<string>()
    const restore = (list: PokemonInstance[] | undefined) => (Array.isArray(list) ? list : []).flatMap(mon => {
      try {
        let uid = mon.uid
        for (let i = 1; owned.has(uid); i++) uid = mon.uid + '-restored-' + i
        owned.add(uid)
        return [restoreProgression({ ...baseForm(mon), uid })]
      } catch { return [] }
    })
    const party = restore(migrated.party)
    const pcBox = restore(migrated.pcBox)
    if (!party.length) return unreadable
    return {
      saved: { ...migrated, party, pcBox, gacha: migrated.gacha ? normalizeGachaState(migrated.gacha) : undefined },
      blocked: party.length !== migrated.party.length || pcBox.length !== (migrated.pcBox?.length ?? 0),
    }
  } catch {
    return unreadable
  }
}
