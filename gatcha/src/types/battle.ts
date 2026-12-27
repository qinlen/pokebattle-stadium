export type PokemonType =
  | 'Normal'
  | 'Fire'
  | 'Water'
  | 'Electric'
  | 'Grass'
  | 'Ice'
  | 'Fighting'
  | 'Poison'
  | 'Ground'
  | 'Flying'
  | 'Psychic'
  | 'Bug'
  | 'Rock'
  | 'Ghost'
  | 'Dragon'
  | 'Dark'
  | 'Steel'
  | 'Fairy'

export type MoveCategory = 'Physical' | 'Special' | 'Status'

export type StatKey = 'atk' | 'def' | 'spa' | 'spd' | 'spe'
export type StageKey = StatKey | 'accuracy' | 'evasion'

export type StatusCondition = 'none' | 'BRN' | 'PAR' | 'PSN' | 'SLP' | 'FRZ'

export type BotDifficulty = 'Easy' | 'Pro' | 'Master'

export type GameMode = 'tactical' | 'classic'
export type ThemeMode = 'pastel' | 'cyber'

export type StanceType = 'assault' | 'guard' | 'overclock'

export type WeatherBiome = 'clear' | 'sun' | 'rain' | 'sand' | 'aether'

export interface ResonanceState {
  lastType: PokemonType | null
  comboCount: number
  lastReaction?: string
  appliedAtTurn?: number
  sourceUid?: string
}

export interface MovePreview {
  accuracy: number
  minDamage: number
  maxDamage: number
  minPercent: number
  maxPercent: number
  effectiveness: number
  shieldDamage: number
  shieldBreak: number
  breaksShield: boolean
  opensSecondShield?: boolean
  isLethal: boolean
  triggeredReaction: string | null
  immuneReason: string | null
}

export interface TimelineSlot {
  shiny?: boolean
  id: string
  side: 'player' | 'foe'
  name: string
  speciesId: string
  label: string
  isHighlighted?: boolean
}

export interface RelicDefinition {
  id: string
  name: string
  description: string
  badge: string
}

export interface MoveDefinition {
  id: string
  name: string
  type: PokemonType
  category: MoveCategory
  power: number
  accuracy: number
  alwaysHits?: boolean
  maxPp: number
  priority?: number
  description: string
  selfStatChange?: Partial<Record<StageKey, number>>
  foeStatChange?: Partial<Record<StageKey, number>>
  statChance?: number
  healPercent?: number
  drainPercent?: number
  recoilPercent?: number
  curesStatus?: boolean
  statusEffect?: { condition: Exclude<StatusCondition, 'none'>; chance: number }
  flinchChance?: number
  setsHazard?: 'Stealth Rock'
  clearsHazards?: boolean
  isSelfKO?: boolean
  isSwitchMove?: boolean
  critBonus?: number
}

export interface MoveInstance extends MoveDefinition {
  pp: number
}

export interface BaseStats {
  hp: number
  atk: number
  def: number
  spa: number
  spd: number
  spe: number
}

export interface ItemDefinition {
  id: string
  name: string
  description: string
  iconKind: 'boots' | 'eviolite' | 'berry' | 'leftovers' | 'orb' | 'band' | 'sash'
}

export interface AbilityDefinition {
  id: string
  name: string
  description: string
}

export interface PokemonTemplate {
  speciesId: string
  name: string
  dexNumber: number
  level: number
  types: [PokemonType] | [PokemonType, PokemonType]
  maxHp: number
  stats: Omit<BaseStats, 'hp'>
  baseStats?: BaseStats
  bst?: number
  gen?: number
  allAbilities?: string[]
  tier?: string
  evos?: string[]
  prevo?: string
  evoLevel?: number
  learnset?: Record<string, number>
  item: ItemDefinition
  ability: AbilityDefinition
  moves: MoveDefinition[]
  isNfe?: boolean
  rarity?: 'Standard' | 'Rare' | 'Legendary'
}

export type EncounterTier = 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Legendary'

export interface PokemonInstance {
  uid: string
  ivs?: BaseStats
  shiny?: boolean
  mirrorMoveId?: string
  encounterTier?: EncounterTier
  encounterChance?: number
  speciesId: string
  name: string
  dexNumber: number
  level: number
  types: [PokemonType] | [PokemonType, PokemonType]
  currentHp: number
  maxHp: number
  stats: Omit<BaseStats, 'hp'>
  baseStats?: BaseStats
  bst?: number
  gen?: number
  allAbilities?: string[]
  evos?: string[]
  prevo?: string
  evoLevel?: number
  learnsetPool?: string[]
  spentPp?: Record<string, number>
  xp?: number
  nextLevelXp?: number
  skillRanks?: Record<string, 1 | 2 | 3>
  caughtBall?: BallType
  caughtBiome?: string
  stages: Record<StatKey, number> & Partial<Record<'accuracy' | 'evasion', number>>
  status: StatusCondition
  seeded?: boolean
  flinched?: boolean
  hasActed?: boolean
  item: ItemDefinition
  ability: AbilityDefinition
  moves: MoveInstance[]
  isNfe?: boolean
  revealed: boolean
  fainted: boolean
  itemConsumed?: boolean
  rarity?: 'Standard' | 'Rare' | 'Legendary'
  shield: number
  maxShield: number
  brokenTurns: number
  shieldBreaks?: number
  masterPhase?: 1 | 2
  awakened: boolean
  megaTurnsLeft?: number
  preMega?: MegaSnapshot
}

export const MEGA_TURNS = 3

export interface MegaSnapshot {
  speciesId: string
  name: string
  dexNumber: number
  types: [PokemonType] | [PokemonType, PokemonType]
  baseStats?: BaseStats
  bst?: number
  stats: Omit<BaseStats, 'hp'>
  ability: AbilityDefinition
  maxHp: number
}

export type BallType = 'pokeball' | 'greatball' | 'ultraball' | 'masterball'

export interface LogEntry {
  id: string
  turn: number
  side: 'system' | 'you' | 'foe'
  kind: 'narrative' | 'sendout' | 'ability' | 'move' | 'damage' | 'status' | 'win' | 'loss'
  rematchHint?: string
  moveName?: string
  targetName?: string
  hpChange?: number
  critical?: boolean
  outcome?: 'miss' | 'blocked' | 'faint'
  actorName?: string
  actorSpeciesId?: string
  actorShiny?: boolean
  text: string
  /** Hasar kaydında kullanılan hamlenin türü (tür etiketi için). */
  moveType?: PokemonType
  /** Hamlenin tür etkinlik çarpanı (2 ve üzeri süper etkili). */
  effectiveness?: number
}

export type BattlePhase =
  | 'IDLE'
  | 'ANIMATING'
  | 'FORCE_SWITCH'
  | 'VICTORY'
  | 'DEFEAT'

export interface FloatingText {
  condition?: { uid: string; kind: 'BRN' | 'PSN' | 'SLP' | 'FRZ' | 'seed' }
  id: string
  side: 'player' | 'foe'
  text: string
  subtext?: string
  tone: 'damage' | 'super' | 'resisted' | 'heal' | 'boost' | 'crit'
}

export type VfxType =
  | 'none'
  | 'earthquake'
  | 'dragon'
  | 'flying'
  | 'electric'
  | 'water'
  | 'psychic'
  | 'rock'
  | 'bug'
  | 'boost'
  | 'normal'
  | 'explosion'

export interface OpponentPreset {
  id: string
  name: string
  title: string
  quote: string
  avatarType: 'rick' | 'brock' | 'cynthia' | 'red'
  defaultDifficulty: BotDifficulty
  team: PokemonTemplate[]
}
