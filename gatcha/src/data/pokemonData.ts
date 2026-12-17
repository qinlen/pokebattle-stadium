import {
  AbilityDefinition,
  ItemDefinition,
  MoveDefinition,
  OpponentPreset,
  PokemonInstance,
  PokemonTemplate,
} from '../types/battle'
import { balanceMove } from '../utils/moveRules'
import spriteManifest from './spriteManifest.json'
import spriteShinyManifest from './spriteShinyManifest.json'

const LOCAL_SPRITES = new Set<number>(spriteManifest as number[])
const LOCAL_SHINY = new Set<number>(spriteShinyManifest as number[])

export const ITEMS: Record<string, ItemDefinition> = {
  boots: {
    id: 'boots',
    name: 'Heavy-Duty Boots',
    description: 'Sahaya girerken Stealth Rock gibi tuzak hasarlarından korur.',
    iconKind: 'boots',
  },
  eviolite: {
    id: 'eviolite',
    name: 'Eviolite',
    description: 'Hâlâ evrimleşebilen Pokémon’ların Defense ve Sp. Def değerini %50 artırır.',
    iconKind: 'eviolite',
  },
  berry: {
    id: 'berry',
    name: 'Custap Berry',
    description: 'HP %25’in altına düştüğünde kullanıcının bir kez önce saldırmasını sağlar.',
    iconKind: 'berry',
  },
  leftovers: {
    id: 'leftovers',
    name: 'Leftovers',
    description: 'Her tur sonunda maksimum HP’nin 1/16’sını yeniler.',
    iconKind: 'leftovers',
  },
  orb: {
    id: 'orb',
    name: 'Life Orb',
    description: 'Saldırıların verdiği hasarı %30 artırır.',
    iconKind: 'orb',
  },
  band: {
    id: 'band',
    name: 'Choice Band',
    description: 'Yıkıcı fiziksel saldırılar için Attack gücünü %50 artırır.',
    iconKind: 'band',
  },
  sash: {
    id: 'sash',
    name: 'Focus Sash',
    description: 'Tam HP’deyken ölümcül bir darbeyi 1 HP ile atlatır.',
    iconKind: 'sash',
  },
}

export const ABILITIES: Record<string, AbilityDefinition> = {
  airLock: {
    id: 'airLock',
    name: 'Air Lock',
    description: 'Sahaya girdiğinde tüm hava durumu etkilerini ortadan kaldırır.',
  },
  sturdy: {
    id: 'sturdy',
    name: 'Sturdy',
    description: 'Tam HP’deyken tek vuruşta nakavt olmaz; 1 HP ile hayatta kalır.',
  },
  innerFocus: {
    id: 'innerFocus',
    name: 'Inner Focus',
    description: 'Ürkme ve korkutma etkilerinden korur.',
  },
  clearBody: {
    id: 'clearBody',
    name: 'Clear Body',
    description: 'Rakiplerin bu Pokémon’un statlarını düşürmesini engeller.',
  },
  download: {
    id: 'download',
    name: 'Download',
    description: 'Rakip savunmasını analiz edip girişte Attack veya Sp. Atk artırır.',
  },
  technician: {
    id: 'technician',
    name: 'Technician',
    description: '60 ve altı güce sahip hamleleri %50 güçlendirir.',
  },
  guts: {
    id: 'guts',
    name: 'Guts',
    description: 'Durum etkisindeyken Attack gücünü %50 artırır.',
  },
  levitate: {
    id: 'levitate',
    name: 'Levitate',
    description: 'Tüm Ground türü hamlelere karşı tam bağışıklık sağlar.',
  },
  intimidate: {
    id: 'intimidate',
    name: 'Intimidate',
    description: 'Savaşa girerken rakibin Attack değerini 1 aşama düşürür.',
  },
  pressure: {
    id: 'pressure',
    name: 'Pressure',
    description: 'Korkutucu aurasıyla rakibin PP tüketimini artırır.',
  },
  blaze: {
    id: 'blaze',
    name: 'Blaze',
    description: 'HP 1/3’ün altına düştüğünde Fire hamlelerini %50 güçlendirir.',
  },
}

const presetMoves: Record<string, MoveDefinition> = {
  earthquake: {
    id: 'earthquake',
    name: 'Earthquake',
    type: 'Ground',
    category: 'Physical',
    power: 100,
    accuracy: 100,
    maxPp: 16,
    description: 'Shakes the entire stadium floor to strike grounded foes with massive force.',
  },
  outrage: {
    id: 'outrage',
    name: 'Outrage',
    type: 'Dragon',
    category: 'Physical',
    power: 120,
    accuracy: 100,
    maxPp: 16,
    description: 'Unleashes a furious draconic rampage for ferocious Dragon-type damage.',
  },
  dragonDance: {
    id: 'dragonDance',
    name: 'Dragon Dance',
    type: 'Dragon',
    category: 'Status',
    power: 0,
    accuracy: 100,
    maxPp: 32,
    selfStatChange: { atk: 1, spe: 1 },
    description: 'A mystic, fierce dance that raises Attack and Speed by 1 stage each.',
  },
  dragonAscent: {
    id: 'dragonAscent',
    name: 'Dragon Ascent',
    type: 'Flying',
    category: 'Physical',
    power: 120,
    accuracy: 100,
    maxPp: 8,
    selfStatChange: { def: -1, spd: -1 },
    description: 'Soars skyward and plunges at supersonic speed. Lowers user Def and Sp. Def.',
  },
  psychic: {
    id: 'psychic',
    name: 'Psychic',
    type: 'Psychic',
    category: 'Special',
    power: 90,
    accuracy: 100,
    maxPp: 16,
    foeStatChange: { spd: -1 },
    description: 'Hits the foe with a strong telekinetic force. May lower Sp. Def.',
  },
  hyperVoice: {
    id: 'hyperVoice',
    name: 'Hyper Voice',
    type: 'Normal',
    category: 'Special',
    power: 90,
    accuracy: 100,
    maxPp: 16,
    description: 'Lets loose a horribly echoing shout with destructive resonance.',
  },
  thunderbolt: {
    id: 'thunderbolt',
    name: 'Thunderbolt',
    type: 'Electric',
    category: 'Special',
    power: 90,
    accuracy: 100,
    maxPp: 24,
    statusEffect: { condition: 'PAR', chance: 0.1 },
    description: 'A strong electric blast crashes down on the target. 10% chance to paralyze.',
  },
  calmMind: {
    id: 'calmMind',
    name: 'Calm Mind',
    type: 'Psychic',
    category: 'Status',
    power: 0,
    accuracy: 100,
    maxPp: 32,
    selfStatChange: { spa: 1, spd: 1 },
    description: 'Focuses the mind to raise Sp. Atk and Sp. Def by 1 stage each.',
  },
  scald: {
    id: 'scald',
    name: 'Scald',
    type: 'Water',
    category: 'Special',
    power: 80,
    accuracy: 100,
    maxPp: 24,
    statusEffect: { condition: 'BRN', chance: 0.3 },
    description: 'Shoots boiling water at the foe. 30% chance to inflict Burn.',
  },
  sludgeBomb: {
    id: 'sludgeBomb',
    name: 'Sludge Bomb',
    type: 'Poison',
    category: 'Special',
    power: 90,
    accuracy: 100,
    maxPp: 16,
    statusEffect: { condition: 'PSN', chance: 0.3 },
    description: 'Hurls unsanitary sludge at the target. 30% chance to poison.',
  },
  iceBeam: {
    id: 'iceBeam',
    name: 'Ice Beam',
    type: 'Ice',
    category: 'Special',
    power: 90,
    accuracy: 100,
    maxPp: 16,
    description: 'Fires an icy cold beam that deals crisp Ice-type damage.',
  },
  rapidSpin: {
    id: 'rapidSpin',
    name: 'Rapid Spin',
    type: 'Normal',
    category: 'Physical',
    power: 50,
    accuracy: 100,
    maxPp: 40,
    clearsHazards: true,
    selfStatChange: { spe: 1 },
    description: 'Spins rapidly to clear entry hazards and raise Speed by 1 stage.',
  },
  triAttack: {
    id: 'triAttack',
    name: 'Tri Attack',
    type: 'Normal',
    category: 'Special',
    power: 80,
    accuracy: 100,
    maxPp: 16,
    statusEffect: { condition: 'PAR', chance: 0.2 },
    description: 'Fires a simultaneous three-beam strike of fire, ice, and lightning.',
  },
  recover: {
    id: 'recover',
    name: 'Recover',
    type: 'Normal',
    category: 'Status',
    power: 0,
    accuracy: 100,
    maxPp: 16,
    healPercent: 50,
    description: 'Restores up to 50% of the user’s maximum HP.',
  },
  stoneEdge: {
    id: 'stoneEdge',
    name: 'Stone Edge',
    type: 'Rock',
    category: 'Physical',
    power: 100,
    accuracy: 80,
    maxPp: 8,
    critBonus: 1,
    description: 'Stabs the target with sharpened stones from below. High critical-hit ratio.',
  },
  stealthRock: {
    id: 'stealthRock',
    name: 'Stealth Rock',
    type: 'Rock',
    category: 'Status',
    power: 0,
    accuracy: 100,
    maxPp: 32,
    setsHazard: 'Stealth Rock',
    description: 'Lays a trap of levitating stones that hurts incoming foes (blocked by Heavy-Duty Boots).',
  },
  explosion: {
    id: 'explosion',
    name: 'Self-Destruct',
    type: 'Normal',
    category: 'Physical',
    power: 160,
    accuracy: 100,
    maxPp: 8,
    isSelfKO: true,
    description: 'Unleashes an all-out blast that deals huge damage but faints the user.',
  },
  dualWingbeat: {
    id: 'dualWingbeat',
    name: 'Dual Wingbeat',
    type: 'Flying',
    category: 'Physical',
    power: 80,
    accuracy: 90,
    maxPp: 16,
    description: 'Strikes twice with hardened wings. Boosted by Technician.',
  },
  uTurn: {
    id: 'uTurn',
    name: 'Bug Buzz',
    type: 'Bug',
    category: 'Special',
    power: 90,
    accuracy: 100,
    maxPp: 16,
    description: 'Generates a damaging sound wave by vibrating wings rapidly.',
  },
  swordsDance: {
    id: 'swordsDance',
    name: 'Swords Dance',
    type: 'Normal',
    category: 'Status',
    power: 0,
    accuracy: 100,
    maxPp: 32,
    selfStatChange: { atk: 2 },
    description: 'A frenetic war dance that sharply raises Attack by 2 stages.',
  },
  closeCombat: {
    id: 'closeCombat',
    name: 'Close Combat',
    type: 'Fighting',
    category: 'Physical',
    power: 120,
    accuracy: 100,
    maxPp: 8,
    selfStatChange: { def: -1, spd: -1 },
    description: 'Fights the foe up close without guarding. Lowers user Def and Sp. Def.',
  },
  megahorn: {
    id: 'megahorn',
    name: 'Megahorn',
    type: 'Bug',
    category: 'Physical',
    power: 120,
    accuracy: 85,
    maxPp: 16,
    description: 'Rams the target at full speed using a tough, impressive horn.',
  },
  facade: {
    id: 'facade',
    name: 'Facade',
    type: 'Normal',
    category: 'Physical',
    power: 70,
    accuracy: 100,
    maxPp: 32,
    description: 'Doubles in power if the user is burned, poisoned, or paralyzed.',
  },
  energyBall: {
    id: 'energyBall',
    name: 'Energy Ball',
    type: 'Grass',
    category: 'Special',
    power: 90,
    accuracy: 100,
    maxPp: 16,
    description: 'Draws power from nature and fires it at the target.',
  },
  roost: {
    id: 'roost',
    name: 'Roost',
    type: 'Flying',
    category: 'Status',
    power: 0,
    accuracy: 100,
    maxPp: 16,
    healPercent: 50,
    description: 'Lands and rests its body, restoring 50% of max HP.',
  },
  flamethrower: {
    id: 'flamethrower',
    name: 'Flamethrower',
    type: 'Fire',
    category: 'Special',
    power: 90,
    accuracy: 100,
    maxPp: 24,
    statusEffect: { condition: 'BRN', chance: 0.1 },
    description: 'Scorches the target with an intense stream of fire.',
  },
  shadowBall: {
    id: 'shadowBall',
    name: 'Shadow Ball',
    type: 'Ghost',
    category: 'Special',
    power: 80,
    accuracy: 100,
    maxPp: 24,
    foeStatChange: { spd: -1 },
    description: 'Hurls a shadowy blob at the foe. May lower Sp. Def.',
  },
  meteorMash: {
    id: 'meteorMash',
    name: 'Meteor Mash',
    type: 'Steel',
    category: 'Physical',
    power: 90,
    accuracy: 90,
    maxPp: 16,
    description: 'Fires a comet-like punch with stellar impact.',
  },
  moonblast: {
    id: 'moonblast',
    name: 'Moonblast',
    type: 'Fairy',
    category: 'Special',
    power: 95,
    accuracy: 100,
    maxPp: 24,
    foeStatChange: { spa: -1 },
    description: 'Borrows the power of the moon to attack with blinding light.',
  },
}

export const MOVES = Object.fromEntries(Object.entries(presetMoves).map(([id, move]) => [id, balanceMove(move)]))

export const DEFAULT_PLAYER_TEAM: PokemonTemplate[] = [
  {
    speciesId: 'rayquaza',
    name: 'Rayquaza',
    dexNumber: 384,
    level: 78,
    types: ['Dragon', 'Flying'],
    maxHp: 270,
    stats: { atk: 240, def: 160, spa: 230, spd: 160, spe: 185 },
    item: ITEMS.boots,
    ability: ABILITIES.airLock,
    moves: [MOVES.earthquake, MOVES.outrage, MOVES.dragonDance, MOVES.dragonAscent],
    rarity: 'Legendary',
  },
  {
    speciesId: 'girafarig',
    name: 'Girafarig',
    dexNumber: 203,
    level: 82,
    types: ['Normal', 'Psychic'],
    maxHp: 269,
    stats: { atk: 145, def: 135, spa: 180, spd: 135, spe: 170 },
    item: ITEMS.eviolite,
    ability: ABILITIES.innerFocus,
    moves: [MOVES.psychic, MOVES.hyperVoice, MOVES.thunderbolt, MOVES.calmMind],
    isNfe: true,
    rarity: 'Standard',
  },
  {
    speciesId: 'tentacool',
    name: 'Tentacool',
    dexNumber: 72,
    level: 84,
    types: ['Water', 'Poison'],
    maxHp: 230,
    stats: { atk: 100, def: 110, spa: 135, spd: 195, spe: 155 },
    item: ITEMS.eviolite,
    ability: ABILITIES.clearBody,
    moves: [MOVES.scald, MOVES.sludgeBomb, MOVES.iceBeam, MOVES.rapidSpin],
    isNfe: true,
    rarity: 'Standard',
  },
  {
    speciesId: 'porygon',
    name: 'Porygon',
    dexNumber: 137,
    level: 82,
    types: ['Normal'],
    maxHp: 269,
    stats: { atk: 115, def: 145, spa: 175, spd: 155, spe: 110 },
    item: ITEMS.eviolite,
    ability: ABILITIES.download,
    moves: [MOVES.triAttack, MOVES.iceBeam, MOVES.thunderbolt, MOVES.recover],
    isNfe: true,
    rarity: 'Rare',
  },
]

// Extra Gacha Pool Pokémon players can pull in the Gacha Summon modal
export const GACHA_POOL: PokemonTemplate[] = [
  {
    speciesId: 'charizard',
    name: 'Charizard',
    dexNumber: 6,
    level: 80,
    types: ['Fire', 'Flying'],
    maxHp: 260,
    stats: { atk: 165, def: 155, spa: 215, spd: 165, spe: 195 },
    item: ITEMS.boots,
    ability: ABILITIES.blaze,
    moves: [MOVES.flamethrower, MOVES.dragonAscent, MOVES.earthquake, MOVES.roost],
    rarity: 'Rare',
  },
  {
    speciesId: 'gengar',
    name: 'Gengar',
    dexNumber: 94,
    level: 80,
    types: ['Ghost', 'Poison'],
    maxHp: 235,
    stats: { atk: 120, def: 130, spa: 245, spd: 150, spe: 210 },
    item: ITEMS.sash,
    ability: ABILITIES.levitate,
    moves: [MOVES.shadowBall, MOVES.sludgeBomb, MOVES.thunderbolt, MOVES.iceBeam],
    rarity: 'Rare',
  },
  {
    speciesId: 'metagross',
    name: 'Metagross',
    dexNumber: 376,
    level: 79,
    types: ['Steel', 'Psychic'],
    maxHp: 275,
    stats: { atk: 240, def: 230, spa: 170, spd: 175, spe: 145 },
    item: ITEMS.leftovers,
    ability: ABILITIES.clearBody,
    moves: [MOVES.meteorMash, MOVES.earthquake, MOVES.psychic, MOVES.iceBeam],
    rarity: 'Legendary',
  },
  {
    speciesId: 'gardevoir',
    name: 'Gardevoir',
    dexNumber: 282,
    level: 80,
    types: ['Psychic', 'Fairy'],
    maxHp: 250,
    stats: { atk: 120, def: 140, spa: 235, spd: 210, spe: 165 },
    item: ITEMS.leftovers,
    ability: ABILITIES.innerFocus,
    moves: [MOVES.moonblast, MOVES.psychic, MOVES.thunderbolt, MOVES.calmMind],
    rarity: 'Rare',
  },
  {
    speciesId: 'garchomp',
    name: 'Garchomp',
    dexNumber: 445,
    level: 78,
    types: ['Dragon', 'Ground'],
    maxHp: 295,
    stats: { atk: 240, def: 185, spa: 145, spd: 165, spe: 198 },
    item: ITEMS.orb,
    ability: ABILITIES.intimidate,
    moves: [MOVES.earthquake, MOVES.outrage, MOVES.stoneEdge, MOVES.swordsDance],
    rarity: 'Legendary',
  },
  {
    speciesId: 'gyarados',
    name: 'Gyarados',
    dexNumber: 130,
    level: 80,
    types: ['Water', 'Flying'],
    maxHp: 285,
    stats: { atk: 225, def: 165, spa: 120, spd: 190, spe: 162 },
    item: ITEMS.boots,
    ability: ABILITIES.intimidate,
    moves: [MOVES.scald, MOVES.earthquake, MOVES.dragonDance, MOVES.iceBeam],
    rarity: 'Rare',
  },
]

export const OPPONENT_PRESETS: OpponentPreset[] = [
  {
    id: 'rick',
    name: 'Bug Catcher Rick',
    title: '3. Rota Uzmanı',
    quote: 'Rick: "Bunların hepsini kendim yakaladım!"',
    avatarType: 'rick',
    defaultDifficulty: 'Easy',
    team: [
      {
        speciesId: 'graveler',
        name: 'Graveler',
        dexNumber: 75,
        level: 78,
        types: ['Rock', 'Ground'],
        maxHp: 240,
        stats: { atk: 180, def: 205, spa: 95, spd: 110, spe: 85 },
        item: ITEMS.berry,
        ability: ABILITIES.sturdy,
        moves: [MOVES.stoneEdge, MOVES.earthquake, MOVES.stealthRock, MOVES.explosion],
        isNfe: true,
      },
      {
        speciesId: 'scyther',
        name: 'Scyther',
        dexNumber: 123,
        level: 80,
        types: ['Bug', 'Flying'],
        maxHp: 248,
        stats: { atk: 205, def: 155, spa: 110, spd: 155, spe: 195 },
        item: ITEMS.boots,
        ability: ABILITIES.technician,
        moves: [MOVES.dualWingbeat, MOVES.uTurn, MOVES.swordsDance, MOVES.closeCombat],
        isNfe: true,
      },
      {
        speciesId: 'heracross',
        name: 'Heracross',
        dexNumber: 214,
        level: 80,
        types: ['Bug', 'Fighting'],
        maxHp: 264,
        stats: { atk: 225, def: 145, spa: 90, spd: 175, spe: 165 },
        item: ITEMS.orb,
        ability: ABILITIES.guts,
        moves: [MOVES.megahorn, MOVES.closeCombat, MOVES.facade, MOVES.stoneEdge],
      },
      {
        speciesId: 'vikavolt',
        name: 'Vikavolt',
        dexNumber: 738,
        level: 80,
        types: ['Bug', 'Electric'],
        maxHp: 260,
        stats: { atk: 130, def: 165, spa: 245, spd: 145, spe: 95 },
        item: ITEMS.leftovers,
        ability: ABILITIES.levitate,
        moves: [MOVES.uTurn, MOVES.thunderbolt, MOVES.energyBall, MOVES.roost],
      },
    ],
  },
  {
    id: 'cynthia',
    name: 'Champion Cynthia',
    title: 'Sinnoh Şampiyonu',
    quote: 'Cynthia: "Bakalım Pokémon’larınla arandaki bağ ne kadar güçlü!"',
    avatarType: 'cynthia',
    defaultDifficulty: 'Master',
    team: [
      {
        speciesId: 'spiritomb',
        name: 'Spiritomb',
        dexNumber: 442,
        level: 82,
        types: ['Ghost', 'Rock'],
        maxHp: 240,
        stats: { atk: 175, def: 200, spa: 175, spd: 200, spe: 85 },
        item: ITEMS.leftovers,
        ability: ABILITIES.pressure,
        moves: [MOVES.shadowBall, MOVES.psychic, MOVES.calmMind, MOVES.stoneEdge],
      },
      {
        speciesId: 'milotic',
        name: 'Milotic',
        dexNumber: 350,
        level: 82,
        types: ['Water'],
        maxHp: 295,
        stats: { atk: 125, def: 165, spa: 195, spd: 225, spe: 160 },
        item: ITEMS.leftovers,
        ability: ABILITIES.clearBody,
        moves: [MOVES.scald, MOVES.iceBeam, MOVES.recover, MOVES.calmMind],
      },
      {
        speciesId: 'lucario',
        name: 'Lucario',
        dexNumber: 448,
        level: 82,
        types: ['Fighting', 'Steel'],
        maxHp: 245,
        stats: { atk: 215, def: 145, spa: 215, spd: 145, spe: 180 },
        item: ITEMS.sash,
        ability: ABILITIES.innerFocus,
        moves: [MOVES.closeCombat, MOVES.meteorMash, MOVES.earthquake, MOVES.swordsDance],
      },
      {
        speciesId: 'garchomp',
        name: 'Garchomp',
        dexNumber: 445,
        level: 84,
        types: ['Dragon', 'Ground'],
        maxHp: 312,
        stats: { atk: 250, def: 190, spa: 155, spd: 170, spe: 205 },
        item: ITEMS.orb,
        ability: ABILITIES.intimidate,
        moves: [MOVES.earthquake, MOVES.outrage, MOVES.stoneEdge, MOVES.swordsDance],
      },
    ],
  },
]

export function instantiateTeam(templates: PokemonTemplate[], revealedFirst = true): PokemonInstance[] {
  return templates.map((tpl, index) => ({
    uid: `${tpl.speciesId}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    speciesId: tpl.speciesId,
    name: tpl.name,
    dexNumber: tpl.dexNumber,
    level: tpl.level,
    types: tpl.types,
    currentHp: tpl.maxHp,
    maxHp: tpl.maxHp,
    stats: { ...tpl.stats },
    baseStats: tpl.baseStats,
    bst: tpl.bst,
    gen: tpl.gen,
    allAbilities: tpl.allAbilities,
    stages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    status: 'none',
    item: tpl.item,
    ability: tpl.ability,
    moves: tpl.moves.map((m) => ({ ...m, pp: m.maxPp })),
    isNfe: tpl.isNfe,
    revealed: revealedFirst ? index === 0 : true,
    fainted: false,
    itemConsumed: false,
    rarity: tpl.rarity,
    shield: 3,
    maxShield: 3,
    brokenTurns: 0,
    awakened: false,
  }))
}

const FORME_SUFFIXES = [
  'megax',
  'megay',
  'mega',
  'alola',
  'galar',
  'hisui',
  'paldea',
  'origin',
  'therian',
  'sky',
  'black',
  'white',
  'resolute',
  'blade',
  'unbound',
  'duskmane',
  'dawnwings',
  'crowned',
  'rapidstrike',
]

export function isAlternateFormId(speciesId: string): boolean {
  const id = speciesId.toLowerCase()
  return FORME_SUFFIXES.some((suffix) => id.endsWith(suffix) && id.length > suffix.length)
}

function toSpriteSlug(speciesId: string): string {
  const id = speciesId.toLowerCase()
  for (const suffix of FORME_SUFFIXES) {
    if (id.endsWith(suffix) && id.length > suffix.length) {
      return `${id.slice(0, -suffix.length)}-${suffix}`
    }
  }
  return id
}

export function getSpriteUrls(speciesId: string, side: 'front' | 'back' | 'icon', dexNumber?: number, shiny = false) {
  const slug = toSpriteSlug(speciesId)
  const isAlternateForm = slug.includes('-')
  // Alternatif formlar (Mega, bölgesel) için de yerel temel tür sprite'ı kullanılır; dış sunucuya istek atılmaz.
  const local = dexNumber
    ? shiny
      ? LOCAL_SHINY.has(dexNumber) && side !== 'icon'
        ? `/sprites/shiny/${dexNumber}.webp`
        : LOCAL_SPRITES.has(dexNumber)
          ? side === 'icon'
            ? `/sprites/icon/${dexNumber}.webp`
            : `/sprites/front/${dexNumber}.webp`
          : null
      : LOCAL_SPRITES.has(dexNumber)
        ? side === 'icon'
          ? `/sprites/icon/${dexNumber}.webp`
          : `/sprites/front/${dexNumber}.webp`
        : null
    : null

  if (shiny) {
    const dex = `https://play.pokemonshowdown.com/sprites/dex-shiny/${slug}.png`
    const animated = `https://play.pokemonshowdown.com/sprites/ani-shiny/${slug}.gif`
    const artwork = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/shiny/${dexNumber}.png`
    if (local) {
      return { primary: local, fallback: artwork, tertiary: dex }
    }
    if (isAlternateForm || !dexNumber) {
      return { primary: dex, fallback: animated, tertiary: dexNumber ? artwork : `https://play.pokemonshowdown.com/sprites/gen5-shiny/${slug}.png` }
    }
    return {
      primary: artwork,
      fallback: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/shiny/${dexNumber}.png`,
      tertiary: dex,
    }
  }

  if (dexNumber && dexNumber > 0) {
    return {
      primary: local ?? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${dexNumber}.png`,
      fallback: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/home/${dexNumber}.png`,
      tertiary: `https://play.pokemonshowdown.com/sprites/dex/${slug}.png`,
    }
  }

  if (side === 'back') {
    return {
      primary: `https://play.pokemonshowdown.com/sprites/dex/${slug}.png`,
      fallback: dexNumber
        ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${dexNumber}.png`
        : `https://play.pokemonshowdown.com/sprites/ani-back/${slug}.gif`,
      tertiary: `https://play.pokemonshowdown.com/sprites/ani/${slug}.gif`,
    }
  }

  return {
    primary: `https://play.pokemonshowdown.com/sprites/dex/${slug}.png`,
    fallback: dexNumber
      ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${dexNumber}.png`
      : `https://play.pokemonshowdown.com/sprites/ani/${slug}.gif`,
    tertiary: `https://play.pokemonshowdown.com/sprites/ani/${slug}.gif`,
  }
}
