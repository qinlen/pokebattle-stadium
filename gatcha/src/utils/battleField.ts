import type { PokemonType, StatusCondition } from '../types/battle'
export type FieldType = PokemonType | null

export interface FieldState {
  type: FieldType
  appliedAtTurn: number
  sourceUid?: string
}

export interface ReactionDef {
  id: string
  name: string
  field: PokemonType[]
  incoming: PokemonType[]
  /** Yalnız belirtilen yönde çalışır. */
  oneWay?: boolean
  bonusMultiplier: number
  extraShieldBreak: number
  statusToApply?: StatusCondition
  drainPercent?: number
  note: string
}

export const REACTIONS: ReactionDef[] = [
  {
    id: 'conductive-shock', name: 'Conductive Shock',
    field: ['Water'], incoming: ['Electric'], bonusMultiplier: 1.28, extraShieldBreak: 1,
    statusToApply: 'PAR', note: 'Su damarlarında çatallanan akım.',
  },
  {
    id: 'skyfire-vortex', name: 'Skyfire Vortex',
    field: ['Fire'], incoming: ['Flying', 'Dragon'], bonusMultiplier: 1.25, extraShieldBreak: 1,
    statusToApply: 'BRN', note: 'Alev şeridi rüzgârın yönünde sarılır.',
  },
  {
    id: 'brittle-shatter', name: 'Brittle Shatter',
    field: ['Ice'], incoming: ['Rock', 'Fighting'], bonusMultiplier: 1.22, extraShieldBreak: 2,
    note: 'İnce buz kabuğu temas noktasından çatlar.',
  },
  {
    id: 'tectonic-crush', name: 'Tectonic Crush',
    field: ['Ground'], incoming: ['Rock', 'Steel'], bonusMultiplier: 1.24, extraShieldBreak: 1,
    note: 'İki yarıktan gelen dalga hedefin altında birleşir.',
  },
  {
    id: 'aether-eclipse', name: 'Aether Eclipse',
    field: ['Psychic', 'Fairy'], incoming: ['Ghost', 'Dark'], oneWay: true, bonusMultiplier: 1.2,
    extraShieldBreak: 1, drainPercent: 18, note: 'Önceki ışık halkası karanlık bir diske kapanır.',
  },
  {
    id: 'draconic-overcharge', name: 'Draconic Overcharge',
    field: ['Dragon'], incoming: ['Dragon'], bonusMultiplier: 1.25, extraShieldBreak: 1,
    note: 'İkinci spiral birincinin boşluğuna oturur.',
  },
  {
    id: 'wildfire-bloom', name: 'Wildfire Bloom',
    field: ['Grass'], incoming: ['Fire'], bonusMultiplier: 1.25, extraShieldBreak: 1,
    statusToApply: 'BRN', note: 'Yaprak damarları sırayla tutuşur.',
  },
]

export const EMPTY_FIELD: FieldState = { type: null, appliedAtTurn: 0 }

/**
 * Zemin ve gelen tür eşleşmesini döndürür. Tek yönlü olmayan tepkimeler ters yönde de geçerlidir;
 * motor ile zemin sistemi aynı tabloyu kullandığı için iki taraf çelişmez.
 */
export function reactionFor(field: FieldType, incoming: PokemonType): ReactionDef | null {
  if (!field) return null
  return REACTIONS.find((r) => {
    if (r.field.includes(field) && r.incoming.includes(incoming)) return true
    return !r.oneWay && r.incoming.includes(field) && r.field.includes(incoming)
  }) ?? null
}

export interface FieldInput {
  field: FieldState
  incoming: PokemonType
  /** Gerçek hasarlı temas mı? Iska, bağışıklık, engel ve destek hamlesi alanı korur. */
  hit: boolean
  turn: number
  sourceUid?: string
}

export interface FieldResult {
  field: FieldState
  reaction: ReactionDef | null
  consumed: boolean
}

/**
 * Geçerli hasarlı temasta yeni yüzey uygulanır. Tepkime varsa alan tüketilir.
 * Tepkime yoksa yeni yüzey öncekinin yerini alır.
 */
export function applyField({ field, incoming, hit, turn, sourceUid }: FieldInput): FieldResult {
  if (!hit) return { field, reaction: null, consumed: false }
  const reaction = reactionFor(field.type, incoming)
  if (reaction) {
    return { field: { type: null, appliedAtTurn: turn, sourceUid }, reaction, consumed: true }
  }
  return { field: { type: incoming, appliedAtTurn: turn, sourceUid }, reaction: null, consumed: false }
}

export const FIELD_LABEL: Record<string, string> = {
  Water: 'Su', Fire: 'Ateş', Ice: 'Buz', Ground: 'Toprak', Psychic: 'Psişik',
  Fairy: 'Peri', Dragon: 'Ejderha', Grass: 'Çim', Electric: 'Elektrik',
  Rock: 'Kaya', Steel: 'Çelik', Fighting: 'Dövüş', Ghost: 'Hayalet', Dark: 'Karanlık',
  Flying: 'Uçan', Bug: 'Böcek', Poison: 'Zehir', Normal: 'Normal',
}

export function fieldLabel(type: FieldType): string {
  return type ? FIELD_LABEL[type] ?? type : 'Nötr zemin'
}

/** Su üstüne buz gelince yüzey donar; ardından kaya veya dövüş mevcut buz tepkimesini çalıştırır. */
export function frozenSurface(field: FieldState, incoming: PokemonType, turn: number): FieldState | null {
  if (field.type === 'Water' && incoming === 'Ice') return { type: 'Ice', appliedAtTurn: turn }
  return null
}

/** Kumda elektrik temasında vitrifiye olmuş ince cam görünür; ek hasar çarpanı vermez. */
export function glassSurface(field: FieldState, incoming: PokemonType): boolean {
  return field.type === 'Ground' && incoming === 'Electric'
}
