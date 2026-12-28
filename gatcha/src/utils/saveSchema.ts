import type { PokemonInstance } from '../types/battle'
import type { InventoryState, PokedexDiscoveryStatus } from '../types/rpg'
import { planTrail, trailActive, type TrailRoute } from './trail'
import { restoreTraces, type TraceStock } from './traceHunt'
import { WORLD_REGIONS } from '../data/worldMaps'
import { rollWildIndividual } from '../data/encounters'
import { findPokedexTemplate } from '../data/fullPokedexDb'
import { EVENT_STEP_THRESHOLD } from './naturalEvents'
import { restorePartner } from './partner'
import { restoreJournal, type Journal } from './adventure'
import { restoreStories, type StoryLog } from '../data/fieldStories'
import { restoreFieldDrops, type FieldDrops } from './fieldDrops'
import { restoreCollectedLoot } from '../data/fieldLoot'
import type { WorldMark } from './worldMarks'
import type { NaturalEvent } from './naturalEvents'
import type { RememberedWild } from './wildMemory'
import { normalizeGachaState, type GachaState } from './gacha'
import { restoreGachaHistory, type GachaHistoryEntry } from './gachaHistory'
import { isExplorationMap, type ExplorationMap } from './exploration'
import { restoreProgression } from './progression'
import { repairRoster } from './roster'
import { restoreMastery, type MasteryRecord } from './mastery'
import { restoreWatch, type WatchState } from './watch'
import { restoreBerryPouch, restoreCampBuff, type ActiveCampBuff, type BerryPouch } from './campCooking'
import { restoreEggs, type MysteryEgg } from './eggIncubator'
import { restoreOutbreakProgress, restoreRoamingLegend, type OutbreakProgress, type RoamingLegendState } from './worldEvents'
import { restoreTowerState, type ApexTowerState } from './apexTower'
import { restoreClaimedSecretShrines, restoreResearch, type ResearchRecord } from './pokedexResearch'
import { restoreTeamPresets, type TeamPreset } from './teamPresets'
import { restoreClaimedMilestones } from './roadmap'
import { restoreTrainerProfile, type TrainerProfilePrefs } from './trainerProfile'

export const SAVE_KEY = 'pokebattle_rpg_save_v3'
export const SAVE_SCHEMA_VERSION = 3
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
  xpCandyS: 0,
  xpCandyM: 0,
  xpCandyL: 0,
  summonShard: 0,
  summonOrb: 0,
}

export const emptySeason = { shields: 0, copies: 0, parts: 0, trails: 0 }
export type RegionSeasons = Record<string, typeof emptySeason & { closed?: boolean }>

export function recordSeasonEvent(seasons: RegionSeasons, regionId: string, event: keyof typeof emptySeason | 'close') {
  const stats = seasons[regionId] ?? emptySeason
  if (stats.closed) return seasons
  const change = event === 'close' ? { closed: true } : { [event]: stats[event] + 1 }
  return { ...seasons, [regionId]: { ...stats, ...change } }
}

export interface PersistedRpg {
  saveId?: string
  tipsHidden?: boolean
  wildProgress?: 'start' | 'seen' | 'caught'
  seasons?: RegionSeasons
  schemaVersion?: number
  cloudWriteId?: string
  lastCamp?: { regionId: string; x: number; y: number }
  trainerName: string
  avatarSpeciesId?: string
  regionId: string
  playerPos: { x: number; y: number }
  party: PokemonInstance[]
  pcBox: PokemonInstance[]
  badges: string[]
  defeatedNpcIds: string[]
  collectedLoot?: string[]
  fieldDrops?: FieldDrops
  inventory: InventoryState
  pokedex: Record<string, PokedexDiscoveryStatus>
  trail?: TrailRoute | null
  traces?: TraceStock
  worldMarks?: WorldMark[]
  stories?: StoryLog
  journal?: Journal
  naturalEvent?: NaturalEvent | null
  eventSteps?: number
  lastEventClosedAt?: number | null
  specialKind?: 'mirror' | 'giant' | null
  wildMemory?: RememberedWild[]
  playtimeMs?: number
  specialEncounter?: { id: string; uid: string; completed: boolean } | null
  exploration?: ExplorationMap
  gacha?: GachaState
  gachaHistory?: GachaHistoryEntry[]
  endingSeen?: boolean
  mastery?: MasteryRecord
  watch?: WatchState
  berries?: BerryPouch
  campBuff?: ActiveCampBuff | null
  fishingBestChain?: number
  eggs?: MysteryEgg[]
  eggsHatched?: number
  outbreakProgress?: OutbreakProgress | null
  roamingLegend?: RoamingLegendState | null
  tower?: ApexTowerState
  research?: ResearchRecord
  claimedSecretShrines?: string[]
  teamPresets?: TeamPreset[]
  winStreak?: number
  claimedMilestones?: string[]
  trainerProfile?: TrainerProfilePrefs
}

export function baseForm(mon: PokemonInstance): PokemonInstance {
  if (!mon.awakened || !mon.preMega) return mon
  return { ...mon, ...mon.preMega, currentHp: Math.min(mon.currentHp, mon.preMega.maxHp),
    awakened: false, preMega: undefined, megaTurnsLeft: undefined }
}

export function persistentForm(mon: PokemonInstance, party: PokemonInstance[]) {
  const original = party.find(p => p.uid === mon.uid)
  const base = baseForm(mon)
  const restoredMaxShield = original?.maxShield ?? base.maxShield
  const maxHp = original?.maxHp ?? mon.preMega?.maxHp ?? mon.maxHp
  return {
    ...(mon.awakened && original ? original : base),
    currentHp: Math.min(mon.currentHp, maxHp),
    maxShield: restoredMaxShield,
    fainted: mon.fainted, status: mon.status, shieldBreaks: mon.shieldBreaks,
    moves: mon.moves, itemConsumed: mon.itemConsumed, awakened: false, brokenTurns: mon.brokenTurns, seeded: false, flinched: false, hasActed: false,
    shield: Math.min(mon.shield, restoredMaxShield), stages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
  }
}

// Eski kayıtları sırayla güncel şemaya taşır. Tanınmayan yeni sürüm reddedilir.
export function migrateSave(parsed: PersistedRpg): PersistedRpg | null {
  const version = parsed.schemaVersion ?? 1
  if (!Number.isInteger(version) || version < 1 || version > SAVE_SCHEMA_VERSION) return null
  if (parsed.exploration !== undefined && !isExplorationMap(parsed.exploration)) return null
  if (parsed.seasons !== undefined && (!parsed.seasons || typeof parsed.seasons !== 'object' ||
    Array.isArray(parsed.seasons) || Object.values(parsed.seasons).some(row =>
      !row || (row.closed !== undefined && typeof row.closed !== 'boolean') ||
      [row.shields, row.copies, row.parts, row.trails].some(value => !Number.isSafeInteger(value) || value < 0)))) return null
  const inventory = { ...INITIAL_INVENTORY, ...parsed.inventory }
  for (const key of Object.keys(INITIAL_INVENTORY) as (keyof InventoryState)[]) {
    if (!Number.isSafeInteger(inventory[key]) || inventory[key] < 0) return null
  }
  return {
    ...parsed, schemaVersion: SAVE_SCHEMA_VERSION, inventory,
    traces: restoreTraces(parsed.traces),
    stories: restoreStories(parsed.stories),
    journal: restoreJournal(parsed.journal),
    badges: parsed.badges ?? [],
    defeatedNpcIds: parsed.defeatedNpcIds ?? [],
    collectedLoot: restoreCollectedLoot(parsed.collectedLoot),
    fieldDrops: restoreFieldDrops(parsed.fieldDrops),
    pokedex: { ...parsed.pokedex },
    gacha: parsed.gacha ? normalizeGachaState(parsed.gacha) : undefined,
    gachaHistory: parsed.gachaHistory ? restoreGachaHistory(parsed.gachaHistory) : undefined,
    endingSeen: parsed.endingSeen === true ? true : undefined,
    mastery: restoreMastery(parsed.mastery),
    watch: restoreWatch(parsed.watch),
    berries: restoreBerryPouch(parsed.berries),
    campBuff: restoreCampBuff(parsed.campBuff),
    fishingBestChain: Number.isSafeInteger(parsed.fishingBestChain) && parsed.fishingBestChain! > 0 ? parsed.fishingBestChain : 0,
    eggs: restoreEggs(parsed.eggs),
    eggsHatched: Number.isSafeInteger(parsed.eggsHatched) && parsed.eggsHatched! > 0 ? parsed.eggsHatched : 0,
    outbreakProgress: restoreOutbreakProgress(parsed.outbreakProgress),
    roamingLegend: restoreRoamingLegend(parsed.roamingLegend),
    tower: restoreTowerState(parsed.tower),
    research: restoreResearch(parsed.research),
    claimedSecretShrines: restoreClaimedSecretShrines(parsed.claimedSecretShrines),
    teamPresets: restoreTeamPresets(parsed.teamPresets, 4),
    winStreak: Number.isSafeInteger(parsed.winStreak) && parsed.winStreak! > 0 ? Math.min(999, parsed.winStreak!) : 0,
    claimedMilestones: restoreClaimedMilestones(parsed.claimedMilestones),
    trainerProfile: restoreTrainerProfile(parsed.trainerProfile),
  }
}

export function loadSavedRpg(rawInput?: string): { saved: PersistedRpg | null; blocked: boolean } {
  const unreadable = { saved: null, blocked: true }
  try {
    const raw = rawInput ?? localStorage.getItem(SAVE_KEY)
    if (raw === null) return { saved: null, blocked: false }
    const parsed = JSON.parse(raw) as PersistedRpg
    if (!Array.isArray(parsed.party) || !parsed.party.length ||
      [parsed.pcBox, parsed.badges, parsed.defeatedNpcIds, parsed.worldMarks, parsed.wildMemory].some(list => list != null && !Array.isArray(list)) ||
      [parsed.inventory, parsed.pokedex].some(obj => obj != null && (typeof obj !== 'object' || Array.isArray(obj)))) return unreadable
    const migrated = migrateSave(parsed)
    if (!migrated) return unreadable
    // Tek bir bozuk Pokémon kaydı tüm macerayı silmesin: yüklenemeyenler atlanır.
    const owned = new Set<string>()
    const restore = (list: PokemonInstance[] | undefined) => (Array.isArray(list) ? list : []).flatMap(mon => {
      try {
        if (!mon.uid || !mon.speciesId || !mon.ability || !mon.item || !mon.stats ||
          !Array.isArray(mon.types) || !mon.types.length || !Array.isArray(mon.moves) ||
          !Number.isInteger(mon.level) || mon.level < 1 || mon.level > 100 ||
          !Number.isFinite(mon.currentHp) || !Number.isFinite(mon.maxHp) || mon.maxHp <= 0) return []
        let uid = mon.uid
        for (let i = 1; owned.has(uid); i++) uid = mon.uid + '-restored-' + i
        owned.add(uid)
        return [restoreProgression({ ...baseForm(mon), uid })]
      } catch { return [] }
    })
    const party = restore(migrated.party)
    const pcBox = restore(migrated.pcBox)
    if (!party.length) return unreadable
    migrated.journal = restorePartner(migrated.journal!, [...party, ...pcBox], parsed.journal?.partner)
    // Aynı eski yedek farklı cihazlarda da aynı kimliği alır. Sonraki kadro değişiklikleri kimliği değiştirmez.
    if (typeof migrated.saveId !== 'string' || !migrated.saveId) {
      migrated.saveId = migrated.journal.partner?.uid ?? [...party, ...pcBox].map(mon => mon.uid).sort()[0]
    }
    for (const mon of [...party, ...pcBox]) migrated.pokedex[mon.speciesId] = 'caught'
    const wildMemory = migrated.wildMemory?.filter(entry => entry?.uid && !owned.has(entry.uid))
    const naturalEvent = migrated.naturalEvent && owned.has(migrated.naturalEvent.targetUid) ? null : migrated.naturalEvent
    const now = Date.now()
    const region = WORLD_REGIONS.find(r => r.id === migrated.regionId)
    const trail = migrated.trail
    if (region && trailActive(trail, now) && !trail.individual && trail.regionId === region.id) {
      const level = Math.max(1, ...party.filter(m => !m.fainted).map(m => m.level))
      trail.individual = rollWildIndividual(region, level, findPokedexTemplate(trail.speciesId)?.baseStats)
    }
    if (region && naturalEvent && !naturalEvent.route && naturalEvent.regionId === region.id && naturalEvent.endsAt > now) {
      const route = planTrail(region, migrated.playerPos ?? region.spawn, {
        uid: naturalEvent.targetUid, speciesId: naturalEvent.speciesId, now,
      })
      if (route) naturalEvent.route = { ...route, expiresAt: naturalEvent.endsAt }
    }
    const eventSteps = Number.isInteger(migrated.eventSteps)
      ? Math.max(0, Math.min(EVENT_STEP_THRESHOLD, migrated.eventSteps!)) : 0
    return {
      saved: { ...migrated, ...repairRoster(party, pcBox), wildMemory, naturalEvent, eventSteps },
      blocked: party.length !== migrated.party.length || pcBox.length !== (migrated.pcBox?.length ?? 0),
    }
  } catch {
    return unreadable
  }
}

// Eski dış yedeklerde eksik alanlar bu cihazdaki başka bir maceradan alınmaz.
export function prepareReplacement(raw: string, exploration?: unknown) {
  const { saved, blocked } = loadSavedRpg(raw)
  if (blocked || !saved || (exploration !== undefined && !isExplorationMap(exploration))) return null
  return JSON.stringify({
    ...saved, exploration: exploration ?? saved.exploration ?? {},
    gacha: saved.gacha ?? { pulls: 0, pity: 0 },
  })
}
