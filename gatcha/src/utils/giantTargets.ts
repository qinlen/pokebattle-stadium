import type { MoveInstance } from '../types/battle'

export type GiantPart = 'body' | 'wing' | 'armor'

export interface GiantPartDef {
  id: GiantPart
  label: string
  hint: string
  result: string
}

export const GIANT_PARTS: Record<GiantPart, GiantPartDef> = {
  body: {
    id: 'body',
    label: 'Gövde',
    hint: 'Merkezde sabit odak',
    result: 'Normal hasar ve kalkan hesabı. Özel hareketi kesmez.',
  },
  wing: {
    id: 'wing',
    label: 'Kanat',
    hint: 'Bir sonraki tur için yükselen uzuv ve hava akımı',
    result: 'Hazırlık sırasında tek geçerli hasarlı temas ilan edilen güçlü hamleyi normal bir hamleyle değiştirir.',
  },
  armor: {
    id: 'armor',
    label: 'Zırh',
    hint: 'Plakalar kapanır, bir eklem parıldar',
    result: 'Farklı iki oyuncu eylemiyle eklem açılır; sonraki gövde vuruşu kalkana +1 ekler.',
  },
}

const WINGED = new Set([
  'pidgey', 'pidgeot', 'starly', 'staraptor', 'wingull', 'pelipper', 'zubat', 'golbat', 'crobat',
  'scyther', 'scizor', 'charizard', 'rayquaza', 'salamence', 'dragonair', 'dragonite', 'noibat',
  'noivern', 'aerodactyl', 'skarmory', 'swellow', 'taillow', 'fletchling', 'talonflame', 'hawlucha',
  'braviary', 'mandibuzz', 'honchkrow', 'murkrow', 'butterfree', 'beedrill', 'venomoth', 'scyther',
])

const ARMORED = new Set([
  'geodude', 'graveler', 'golem', 'onix', 'steelix', 'rhyhorn', 'rhydon', 'bastiodon', 'shieldon',
  'drednaw', 'klawf', 'crustle', 'dwebble', 'torkoal', 'metapod', 'kakuna', 'silcoon', 'cascoon',
  'pupitar', 'tyranitar', 'aggron', 'lairon', 'aron', 'beldum', 'metang', 'metagross', 'registeel',
  'heatran', 'carracosta', 'tirtouga', 'avalugg', 'bergmite', 'forretress', 'pineco', 'shuckle',
  'skarmory', 'aerodactyl', 'armaldo', 'kabutops', 'omastar', 'cradily', 'bastiodon',
])

/** Kanatsız türe kanat hedefi, kabuksuz türe zırh hedefi konmaz. */
export function giantPartsFor(speciesId: string): GiantPart[] {
  const parts: GiantPart[] = ['body']
  if (WINGED.has(speciesId)) parts.push('wing')
  if (ARMORED.has(speciesId)) parts.push('armor')
  return parts
}

export function giantEligible(speciesId: string): boolean {
  return giantPartsFor(speciesId).length > 1
}

/** Dev olayı yalnız parça hedefi olan türlerle açılır; uygun tür yoksa olay kurulmaz. */
export function pickGiantSpecies(candidates: string[], regionId?: string): string | null {
  if (regionId === 'obsidian-mines') return candidates.find(id => ARMORED.has(id)) ?? null
  return candidates.find(giantEligible) ?? null
}

export interface GiantState {
  uid: string
  parts: GiantPart[]
  target: GiantPart
  armorHits: number
  armorOpen: boolean
  shieldBonus: number
  preparation: 'none' | 'announced' | 'resolved' | 'interrupted'
  preparationTurn: number
  announcedMoveId: string | null
  wingHits: number
}

export function initialGiantState(uid: string, speciesId: string, shield: number): GiantState {
  return {
    uid,
    parts: giantPartsFor(speciesId),
    target: 'body',
    armorHits: 0,
    armorOpen: false,
    shieldBonus: 0,
    preparation: 'none',
    preparationTurn: 0,
    announcedMoveId: null,
    wingHits: 0,
    ...(shield <= 0 ? { armorOpen: false } : {}),
  }
}

export interface GiantHitInput {
  state: GiantState
  part: GiantPart
  hit: boolean
  damage: number
  turn: number
  canDamageShield?: boolean
}

export interface GiantHitResult {
  state: GiantState
  shieldDelta: number
  interrupted: boolean
}

/**
 * Bir çoklu vuruş, parçacık, tepkime veya ek günlük satırı tek eylemde bir parça ilerlemesi verir.
 * Iska, bağışıklık ve tur sonu hasarı ilerletmez. Kalkan kapalıysa zırh seçeneği gösterilmez.
 */
export function applyGiantHit({ state, part, hit, damage, turn, canDamageShield = true }: GiantHitInput): GiantHitResult {
  if (!hit || damage <= 0) return { state, shieldDelta: 0, interrupted: false }
  if (!state.parts.includes(part)) return { state, shieldDelta: 0, interrupted: false }

  if (part === 'wing') {
    const interrupted = state.preparation === 'announced' && !preparationResolves(state, turn)
    return {
      state: {
        ...state,
        wingHits: state.wingHits + 1,
        preparation: interrupted ? 'interrupted' : state.preparation,
      },
      shieldDelta: 0,
      interrupted,
    }
  }

  if (part === 'armor') {
    if (state.armorOpen || state.shieldBonus) return { state, shieldDelta: 0, interrupted: false }
    const armorHits = state.armorHits + 1
    return {
      state: { ...state, armorHits, armorOpen: armorHits >= 2 },
      shieldDelta: 0,
      interrupted: false,
    }
  }

  // Gövde: açılmış eklem sonraki uygun gövde vuruşunda kalkana bir defa +1 ekler.
  if (canDamageShield && state.armorOpen && state.shieldBonus === 0) {
    return {
      state: { ...state, armorOpen: false, shieldBonus: 1, armorHits: 0 },
      shieldDelta: 1,
      interrupted: false,
    }
  }

  return { state: { ...state, target: 'body' }, shieldDelta: 0, interrupted: false }
}

/** İlk tur sonunda güçlü hamle ve onu kesebilecek uzuv varsa bir tur önceden ilan edilir. */
export function announcePreparation(state: GiantState, moveId: string, turn: number): GiantState {
  if (state.preparation !== 'none') return state
  if (!state.parts.includes('wing')) return state
  return { ...state, preparation: 'announced', preparationTurn: turn, announcedMoveId: moveId }
}

export const PREPARATION_RESOLVE_TURN = 3

/** İlan edilen eylem en erken üçüncü turda gerçekleşir. */
export function preparationResolves(state: GiantState, turn: number): boolean {
  if (state.preparation !== 'announced') return false
  return turn >= Math.max(state.preparationTurn + 1, PREPARATION_RESOLVE_TURN)
}

export function prepareGiantMove(moves: MoveInstance[]) {
  return moves.filter(m => m.pp > 0 && m.category !== 'Status' && m.power && !m.isSelfKO &&
    m.id !== 'fakeout' && m.id !== 'firstimpression').sort((a, b) => (b.power ?? 0) - (a.power ?? 0))[0]
}

export function giantMovePlan(state: GiantState | null, moves: MoveInstance[], turn: number) {
  if (!state?.announcedMoveId || state.preparation === 'resolved') return { moves, forced: null }
  const move = moves.find(m => m.id === state.announcedMoveId && m.pp > 0)
  if (!move) return { moves, forced: null }
  if (preparationResolves(state, turn)) return { moves, forced: move }
  if (turn > Math.max(state.preparationTurn + 1, PREPARATION_RESOLVE_TURN)) return { moves, forced: null }
  return { moves: moves.filter(m => m.id !== move.id), forced: null }
}

export function clearGiantTransient(state: GiantState): GiantState {
  return {
    ...state,
    target: 'body',
    armorHits: 0,
    armorOpen: false,
    shieldBonus: 0,
    preparation: 'none',
    announcedMoveId: null,
    wingHits: 0,
  }
}
