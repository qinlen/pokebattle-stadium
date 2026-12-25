import { MapNpc, MapTileType, WorldRegion } from '../types/rpg'
import rawLayouts from './mapLayouts.json'

interface LayoutEntry {
  spawn: number[]
  npcs: Record<string, number[]>
  rows: string[]
}

const LAYOUTS = rawLayouts as Record<string, LayoutEntry>

// Legend for concise map layout strings:
// # = dense wall/trees, R = rock/cliff/log, ~ = chasm/lava/sky void
// h = heal roof (wall), H = heal door, m = shop roof (wall), M = shop door
// , = open ground, . = path, = = bridge, ^ = stairs
// g = grass, w = water, c = crystal, s = rare shrine, P = next region portal
const CHAR_MAP: Record<string, MapTileType> = {
  '#': 'wall',
  R: 'wall',
  X: 'wall', // Formerly open squares still count toward a saved shrine charge.
  '~': 'wall',
  h: 'wall',
  H: 'heal',
  m: 'wall',
  M: 'shop',
  ',': 'ground',
  '.': 'path',
  '=': 'bridge',
  '^': 'stairs',
  g: 'grass',
  w: 'water',
  c: 'crystal',
  s: 'shrine',
  P: 'portal',
}

function parseGrid(rows: string[]): MapTileType[][] {
  return rows.map((row) =>
    row.split('').map((ch) => {
      const mapped = CHAR_MAP[ch]
      if (!mapped) {
        if (import.meta.env?.DEV) {
          console.error(`[worldMaps] Unknown tile char '${ch}' in mapLayouts.json`)
        }
        return 'wall'
      }
      return mapped
    }),
  )
}

function layoutOf(regionId: string): LayoutEntry {
  const entry = LAYOUTS[regionId]
  if (!entry) {
    throw new Error(`[worldMaps] Missing layout entry for region '${regionId}'`)
  }
  return entry
}

function dimsOf(regionId: string): { width: number; height: number } {
  const rows = layoutOf(regionId).rows
  return { width: rows[0]?.length ?? 0, height: rows.length }
}

// Preserve the visual distinctions between solid tiles (rock, forest, roof and void).
export function tileCode(region: WorldRegion, x: number, y: number): string | undefined {
  return LAYOUTS[region.id]?.rows[y]?.[x]
}

function spawnOf(regionId: string): { x: number; y: number } {
  const [x, y] = layoutOf(regionId).spawn
  return { x, y }
}

function placeNpc(regionId: string, def: Omit<MapNpc, 'x' | 'y'>): MapNpc {
  const pos = layoutOf(regionId).npcs[def.id]
  if (!pos || pos.length < 2) {
    throw new Error(`[worldMaps] Missing NPC coordinates for '${def.id}' in '${regionId}'`)
  }
  return { ...def, x: pos[0], y: pos[1] }
}

export function isWalkableTile(tile: MapTileType | undefined): boolean {
  return !!tile && tile !== 'wall' && tile !== 'water'
}

export function wasOpenSquare(regionId: string, x: number, y: number): boolean {
  return LAYOUTS[regionId]?.rows[y]?.[x] === 'X'
}

export function sanitizePlayerPos(
  region: WorldRegion,
  pos: { x: number; y: number } | null | undefined,
): { x: number; y: number } {
  if (!pos) return region.spawn
  const { x, y } = pos
  if (x < 0 || y < 0 || x >= region.width || y >= region.height) {
    return region.spawn
  }
  const tile = region.tiles[y]?.[x]
  if (!tile || !isWalkableTile(tile)) {
    return region.spawn
  }
  if (region.npcs.some((n) => n.x === x && n.y === y)) {
    return region.spawn
  }
  return { x, y }
}

export const WORLD_REGIONS: WorldRegion[] = [
  {
    id: 'verdant-meadow',
    order: 1,
    name: 'Verdant Meadow',
    subtitle: 'Çimen, Böcek ve Uçan Pokémon’ların yaşadığı güneşli başlangıç çayırları',
    badgeId: 'meadow-badge',
    badgeName: 'Meadow Badge',
    badgeColor: '#22C55E',
    biomeWeather: 'sun',
    themeBg: 'linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 50%, #FEF9C3 100%)',
    pathColor: '#E7E0C9',
    grassColor: '#4ADE80',
    wallColor: '#166534',
    levelRange: [3, 9],
    preferredTypes: ['Grass', 'Bug', 'Normal', 'Flying'],
    commonSpecies: ['pidgey', 'caterpie', 'oddish', 'rattata', 'weedle', 'bellsprout', 'hoppip', 'wurmple', 'bidoof', 'starly'],
    featuredRare: ['bulbasaur', 'scyther', 'eevee', 'pikachu'],
    featuredLegendary: ['virizion', 'shaymin'],
    ...dimsOf('verdant-meadow'),
    spawn: spawnOf('verdant-meadow'),
    tiles: parseGrid(layoutOf('verdant-meadow').rows),
    ambientSpecies: ['pidgey', 'caterpie', 'oddish'],
    npcs: [
      placeNpc('verdant-meadow', {
        id: 'meadow-scout-1',
        name: 'Scout Leo',
        title: 'Böcek Uzmanı',
        role: 'trainer',
        quote: 'Caterpie ve Pidgey sabah boyu antrenman yaptı!',
        teamSpec: [
          { speciesId: 'caterpie', level: 4 },
          { speciesId: 'pidgey', level: 5 },
        ],
        rewardGold: 150,
      }),
      placeNpc('verdant-meadow', {
        id: 'meadow-scout-2',
        name: 'Lass Maya',
        title: 'Çiçek Eğitmeni',
        role: 'trainer',
        quote: 'Başlangıç Pokémon’un Oddish ve Eevee’me karşı durabilecek mi?',
        teamSpec: [
          { speciesId: 'oddish', level: 6 },
          { speciesId: 'eevee', level: 7 },
        ],
        rewardGold: 200,
      }),
      placeNpc('verdant-meadow', {
        id: 'meadow-ranger-3',
        name: 'Ranger Iris',
        title: 'Koruluk İzci',
        role: 'trainer',
        quote: 'Doğu koruluğunda yaşayan Pokémon’lar daha hızlı ve çeviktir!',
        teamSpec: [
          { speciesId: 'bellsprout', level: 7 },
          { speciesId: 'starly', level: 8 },
        ],
        rewardGold: 240,
      }),
      placeNpc('verdant-meadow', {
        id: 'meadow-ace-4',
        name: 'Ace Trainer Kora',
        title: 'Orman Uzmanı',
        role: 'trainer',
        quote: 'Salon liderine çıkmadan önce gerçek bir üçlü sınava hazır mısın?',
        teamSpec: [
          { speciesId: 'scyther', level: 8 },
          { speciesId: 'bulbasaur', level: 8 },
          { speciesId: 'eevee', level: 9 },
        ],
        rewardGold: 320,
      }),
      placeNpc('verdant-meadow', {
        id: 'meadow-boss',
        name: 'Leader Sylvan',
        title: 'Çayır Salonu Lideri',
        role: 'boss',
        quote: 'Verdant Gym’e hoş geldin! Meadow Badge için orman muhafızlarımı yenmelisin!',
        teamSpec: [
          { speciesId: 'ivysaur', level: 9 },
          { speciesId: 'scyther', level: 10 },
          { speciesId: 'heracross', level: 11 },
        ],
        rewardGold: 520,
        rewardBadge: {
          id: 'meadow-badge',
          name: 'Meadow Badge',
          regionName: 'Verdant Meadow',
          color: '#22C55E',
        },
      }),
    ],
  },
  {
    id: 'azure-coast',
    order: 2,
    name: 'Azure Coral Coast',
    subtitle: 'Su, Elektrik ve Buz Pokémon’larla dolu gelgit lagünü',
    badgeId: 'tidal-badge',
    badgeName: 'Tidal Badge',
    badgeColor: '#0EA5E9',
    biomeWeather: 'rain',
    themeBg: 'linear-gradient(135deg, #E0F2FE 0%, #BAE6FD 50%, #ECFEFF 100%)',
    pathColor: '#FDE68A',
    grassColor: '#38BDF8',
    wallColor: '#0369A1',
    levelRange: [10, 18],
    preferredTypes: ['Water', 'Electric', 'Ice', 'Flying'],
    commonSpecies: ['psyduck', 'krabby', 'wingull', 'tentacool', 'magikarp', 'poliwag', 'chinchou', 'marill', 'shellder', 'buizel'],
    featuredRare: ['lapras', 'gyarados', 'dratini', 'starmie'],
    featuredLegendary: ['suicune', 'kyogre'],
    ...dimsOf('azure-coast'),
    spawn: spawnOf('azure-coast'),
    tiles: parseGrid(layoutOf('azure-coast').rows),
    ambientSpecies: ['psyduck', 'krabby', 'wingull'],
    npcs: [
      placeNpc('azure-coast', {
        id: 'coast-sailor-1',
        name: 'Sailor Kai',
        title: 'Dalga Sürücüsü',
        role: 'trainer',
        quote: 'Gelgit kıyıya güçlü Water türü Pokémon’lar getirdi!',
        teamSpec: [
          { speciesId: 'tentacool', level: 12 },
          { speciesId: 'poliwhirl', level: 13 },
        ],
        rewardGold: 260,
      }),
      placeNpc('azure-coast', {
        id: 'coast-ace-2',
        name: 'Diver Serena',
        title: 'Fırtına Çağırıcı',
        role: 'trainer',
        quote: 'Electric ve Water birlikte müthiş bir Conductive Shock kombosu yapar!',
        teamSpec: [
          { speciesId: 'chinchou', level: 14 },
          { speciesId: 'starmie', level: 15 },
        ],
        rewardGold: 320,
      }),
      placeNpc('azure-coast', {
        id: 'coast-fisher-3',
        name: 'Fisher Jonah',
        title: 'Derin Su Avcısı',
        role: 'trainer',
        quote: 'Doğu kıyısından az önce büyük bir dalga çıktı!',
        teamSpec: [
          { speciesId: 'krabby', level: 14 },
          { speciesId: 'buizel', level: 15 },
        ],
        rewardGold: 360,
      }),
      placeNpc('azure-coast', {
        id: 'coast-ace-4',
        name: 'Ace Trainer Coral',
        title: 'Mercan Ustası',
        role: 'trainer',
        quote: 'Buz ve Su sinerjimi kırabileceksen Captain Marina’yı hak ediyorsun.',
        teamSpec: [
          { speciesId: 'shellder', level: 15 },
          { speciesId: 'poliwhirl', level: 16 },
          { speciesId: 'dratini', level: 16 },
        ],
        rewardGold: 480,
      }),
      placeNpc('azure-coast', {
        id: 'coast-boss',
        name: 'Captain Marina',
        title: 'Gelgit Salonu Lideri',
        role: 'boss',
        quote: 'Azure Coast’un ezici dalgalarına karşı kendini hazırla!',
        teamSpec: [
          { speciesId: 'gyarados', level: 17 },
          { speciesId: 'lapras', level: 18 },
          { speciesId: 'lanturn', level: 18 },
        ],
        rewardGold: 750,
        rewardBadge: {
          id: 'tidal-badge',
          name: 'Tidal Badge',
          regionName: 'Azure Coral Coast',
          color: '#0EA5E9',
        },
      }),
    ],
  },
  {
    id: 'obsidian-mines',
    order: 3,
    name: 'Obsidian Crystal Mines',
    subtitle: 'Kaya, Yer, Çelik ve Karanlık Pokémon’ların yaşadığı yeraltı mağaraları',
    badgeId: 'tectonic-badge',
    badgeName: 'Tectonic Badge',
    badgeColor: '#D97706',
    biomeWeather: 'sand',
    themeBg: 'linear-gradient(135deg, #FEF3C7 0%, #E7E5E4 50%, #D6D3D1 100%)',
    pathColor: '#D6D3D1',
    grassColor: '#A8A29E',
    wallColor: '#44403C',
    levelRange: [19, 28],
    preferredTypes: ['Rock', 'Ground', 'Steel', 'Dark'],
    commonSpecies: ['geodude', 'diglett', 'zubat', 'onix', 'aron', 'drilbur', 'roggenrola', 'sandshrew', 'woobat', 'nosepass'],
    featuredRare: ['larvitar', 'beldum', 'lucario', 'excadrill'],
    featuredLegendary: ['registeel', 'terrakion'],
    ...dimsOf('obsidian-mines'),
    spawn: spawnOf('obsidian-mines'),
    tiles: parseGrid(layoutOf('obsidian-mines').rows),
    ambientSpecies: ['geodude', 'diglett', 'zubat'],
    npcs: [
      placeNpc('obsidian-mines', {
        id: 'mines-miner-1',
        name: 'Excavator Cole',
        title: 'Kaya Kıran',
        role: 'trainer',
        quote: 'Graveler’ımın Sturdy yeteneği tek vuruşta düşmez!',
        teamSpec: [
          { speciesId: 'graveler', level: 21 },
          { speciesId: 'onix', level: 22 },
        ],
        rewardGold: 380,
      }),
      placeNpc('obsidian-mines', {
        id: 'mines-ace-2',
        name: 'Shadow Hunter Zane',
        title: 'Cevher Taktisyeni',
        role: 'trainer',
        quote: 'Steel savunmaları ve Dark pusuları seni bekliyor!',
        teamSpec: [
          { speciesId: 'lairon', level: 24 },
          { speciesId: 'absol', level: 25 },
        ],
        rewardGold: 440,
      }),
      placeNpc('obsidian-mines', {
        id: 'mines-geologist-3',
        name: 'Geologist Bram',
        title: 'Kristal Araştırmacısı',
        role: 'trainer',
        quote: 'Bu köprünün ötesinde saf cevherden doğan Pokémon’lar dolaşıyor.',
        teamSpec: [
          { speciesId: 'graveler', level: 24 },
          { speciesId: 'magneton', level: 25 },
        ],
        rewardGold: 500,
      }),
      placeNpc('obsidian-mines', {
        id: 'mines-ace-4',
        name: 'Ace Trainer Onyx',
        title: 'Derin Maden Muhafızı',
        role: 'trainer',
        quote: 'Steel ve Rock duvarımı aşacak gücün var mı?',
        teamSpec: [
          { speciesId: 'aggron', level: 26 },
          { speciesId: 'rhydon', level: 26 },
          { speciesId: 'scizor', level: 27 },
        ],
        rewardGold: 660,
      }),
      placeNpc('obsidian-mines', {
        id: 'mines-boss',
        name: 'Warden Vance',
        title: 'Tektonik Salon Lideri',
        role: 'boss',
        quote: 'Taktiklerin sert ana kayayı kırabilecek mi görelim!',
        teamSpec: [
          { speciesId: 'steelix', level: 27 },
          { speciesId: 'excadrill', level: 28 },
          { speciesId: 'tyranitar', level: 29 },
        ],
        rewardGold: 1050,
        rewardBadge: {
          id: 'tectonic-badge',
          name: 'Tectonic Badge',
          regionName: 'Obsidian Crystal Mines',
          color: '#D97706',
        },
      }),
    ],
  },
  {
    id: 'crimson-caldera',
    order: 4,
    name: 'Crimson Magma Caldera',
    subtitle: 'Ateş, Ejderha ve Dövüş Pokémon’ların hüküm sürdüğü volkanik sırt',
    badgeId: 'inferno-badge',
    badgeName: 'Inferno Badge',
    badgeColor: '#EF4444',
    biomeWeather: 'sun',
    themeBg: 'linear-gradient(135deg, #FEE2E2 0%, #FFEDD5 50%, #FEF3C7 100%)',
    pathColor: '#FCA5A5',
    grassColor: '#FB923C',
    wallColor: '#7F1D1D',
    levelRange: [29, 40],
    preferredTypes: ['Fire', 'Dragon', 'Fighting', 'Poison'],
    commonSpecies: ['ponyta', 'growlithe', 'slugma', 'numel', 'magmar', 'vulpix', 'machoke', 'graveler', 'houndour', 'torkoal'],
    featuredRare: ['charizard', 'garchomp', 'volcarona', 'blaziken'],
    featuredLegendary: ['entei', 'heatran', 'reshiram'],
    ...dimsOf('crimson-caldera'),
    spawn: spawnOf('crimson-caldera'),
    tiles: parseGrid(layoutOf('crimson-caldera').rows),
    ambientSpecies: ['ponyta', 'growlithe', 'slugma'],
    npcs: [
      placeNpc('crimson-caldera', {
        id: 'caldera-ace-1',
        name: 'Pyromancer Ash',
        title: 'Alev Öncüsü',
        role: 'trainer',
        quote: 'Solar Flare buradaki tüm Fire saldırılarını güçlendirir!',
        teamSpec: [
          { speciesId: 'arcanine', level: 32 },
          { speciesId: 'houndoom', level: 33 },
        ],
        rewardGold: 520,
      }),
      placeNpc('crimson-caldera', {
        id: 'caldera-ace-2',
        name: 'Dragon Tamer Drake',
        title: 'Kaldera Şövalyesi',
        role: 'trainer',
        quote: 'Ejderhalar kavurucu sıcakta güçlenir!',
        teamSpec: [
          { speciesId: 'gabite', level: 35 },
          { speciesId: 'salamence', level: 37 },
        ],
        rewardGold: 600,
      }),
      placeNpc('crimson-caldera', {
        id: 'caldera-blacksmith-3',
        name: 'Blacksmith Torin',
        title: 'Volkan Demircisi',
        role: 'trainer',
        quote: 'Bu sıcağın ortasında çelik de irade de dövülür!',
        teamSpec: [
          { speciesId: 'torkoal', level: 35 },
          { speciesId: 'magmar', level: 36 },
        ],
        rewardGold: 660,
      }),
      placeNpc('crimson-caldera', {
        id: 'caldera-ace-4',
        name: 'Ace Trainer Ember',
        title: 'Kül Komutanı',
        role: 'trainer',
        quote: 'Üçlü saldırı düzenimden sağ çıkarsan Ignis Kael seni bekliyor.',
        teamSpec: [
          { speciesId: 'blaziken', level: 36 },
          { speciesId: 'houndoom', level: 37 },
          { speciesId: 'garchomp', level: 38 },
        ],
        rewardGold: 860,
      }),
      placeNpc('crimson-caldera', {
        id: 'caldera-boss',
        name: 'Ignis Kael',
        title: 'Cehennem Salonu Lideri',
        role: 'boss',
        quote: 'Yalnızca volkanik ateşte dövülen takımlar Inferno Badge kazanabilir!',
        teamSpec: [
          { speciesId: 'volcarona', level: 39 },
          { speciesId: 'charizard', level: 40 },
          { speciesId: 'garchomp', level: 41 },
        ],
        rewardGold: 1380,
        rewardBadge: {
          id: 'inferno-badge',
          name: 'Inferno Badge',
          regionName: 'Crimson Magma Caldera',
          color: '#EF4444',
        },
      }),
    ],
  },
  {
    id: 'aether-ruins',
    order: 5,
    name: 'Aether Astral Ruins',
    subtitle: 'Psişik, Peri, Hayalet ve Çelik efsanelerinin uçan tapınağı',
    badgeId: 'astral-badge',
    badgeName: 'Astral Badge',
    badgeColor: '#A855F7',
    biomeWeather: 'aether',
    themeBg: 'linear-gradient(135deg, #F3E8FF 0%, #E0E7FF 50%, #FCE7F3 100%)',
    pathColor: '#DDD6FE',
    grassColor: '#C084FC',
    wallColor: '#4C1D95',
    levelRange: [41, 54],
    preferredTypes: ['Psychic', 'Fairy', 'Ghost', 'Steel'],
    commonSpecies: ['natu', 'clefairy', 'gastly', 'haunter', 'kadabra', 'bronzong', 'duskull', 'kirlia', 'hypno', 'sigilyph'],
    featuredRare: ['gardevoir', 'gengar', 'metagross', 'dragapult'],
    featuredLegendary: ['lugia', 'mew', 'zacian', 'lunala'],
    ...dimsOf('aether-ruins'),
    spawn: spawnOf('aether-ruins'),
    tiles: parseGrid(layoutOf('aether-ruins').rows),
    ambientSpecies: ['natu', 'clefairy', 'gastly'],
    npcs: [
      placeNpc('aether-ruins', {
        id: 'aether-oracle-1',
        name: 'Mystic Evelyn',
        title: 'Astral Kahin',
        role: 'trainer',
        quote: 'Aether Field, Psychic ve Fairy enerjisini katlar!',
        teamSpec: [
          { speciesId: 'alakazam', level: 44 },
          { speciesId: 'togekiss', level: 45 },
        ],
        rewardGold: 700,
      }),
      placeNpc('aether-ruins', {
        id: 'aether-ace-2',
        name: 'Phantom Knight',
        title: 'Harabe Muhafızı',
        role: 'trainer',
        quote: 'Kadim harabelerin hayalet rezonansıyla yüzleş!',
        teamSpec: [
          { speciesId: 'gengar', level: 48 },
          { speciesId: 'dragapult', level: 49 },
        ],
        rewardGold: 840,
      }),
      placeNpc('aether-ruins', {
        id: 'aether-scholar-3',
        name: 'Scholar Vesper',
        title: 'Rün Bilgesi',
        role: 'trainer',
        quote: 'Süzülen taşların enerjisini doğru okuyan her zaman bir adım öndedir.',
        teamSpec: [
          { speciesId: 'bronzong', level: 48 },
          { speciesId: 'sigilyph', level: 49 },
        ],
        rewardGold: 920,
      }),
      placeNpc('aether-ruins', {
        id: 'aether-ace-4',
        name: 'Ace Trainer Nova',
        title: 'Astral Düellocu',
        role: 'trainer',
        quote: 'Oracle Lyra’ya ulaşmak için önce ışık ve gölge dengemi aş!',
        teamSpec: [
          { speciesId: 'gardevoir', level: 50 },
          { speciesId: 'gengar', level: 50 },
          { speciesId: 'metagross', level: 51 },
        ],
        rewardGold: 1180,
      }),
      placeNpc('aether-ruins', {
        id: 'aether-boss',
        name: 'Oracle Lyra',
        title: 'Astral Salon Lideri',
        role: 'boss',
        quote: 'Zaman, kalkanlar ve rezonans üzerindeki ustalığını kanıtla!',
        teamSpec: [
          { speciesId: 'gardevoir', level: 52 },
          { speciesId: 'metagross', level: 53 },
          { speciesId: 'aegislash', level: 54 },
        ],
        rewardGold: 1900,
        rewardBadge: {
          id: 'astral-badge',
          name: 'Astral Badge',
          regionName: 'Aether Astral Ruins',
          color: '#A855F7',
        },
      }),
    ],
  },
  {
    id: 'apex-sanctum',
    order: 6,
    name: 'Apex Sky Sanctum',
    subtitle: 'Şampiyonların ve Efsanevi Pokémon’ların zirvesi',
    badgeId: 'apex-badge',
    badgeName: 'Apex Crown Badge',
    badgeColor: '#F59E0B',
    biomeWeather: 'clear',
    themeBg: 'linear-gradient(135deg, #FEF9C3 0%, #E0F2FE 50%, #F3E8FF 100%)',
    pathColor: '#FDE68A',
    grassColor: '#34D399',
    wallColor: '#1E293B',
    levelRange: [55, 75],
    preferredTypes: ['Dragon', 'Psychic', 'Flying', 'Steel', 'Dark'],
    commonSpecies: ['swablu', 'altaria', 'togetic', 'skarmory', 'dragonair', 'noivern', 'flygon', 'salamence', 'braviary', 'staraptor'],
    featuredRare: ['dragonite', 'hydreigon', 'volcarona', 'baxcalibur'],
    featuredLegendary: ['rayquaza', 'mewtwo', 'dialga', 'palkia', 'giratina', 'arceus'],
    ...dimsOf('apex-sanctum'),
    spawn: spawnOf('apex-sanctum'),
    tiles: parseGrid(layoutOf('apex-sanctum').rows),
    ambientSpecies: ['swablu', 'altaria', 'togetic'],
    npcs: [
      placeNpc('apex-sanctum', {
        id: 'apex-elite-1',
        name: 'Elite Ace Red',
        title: 'Yaşayan Efsane',
        role: 'trainer',
        quote: '...',
        teamSpec: [
          { speciesId: 'pikachu', level: 64 },
          { speciesId: 'charizard', level: 65 },
          { speciesId: 'snorlax', level: 65 },
        ],
        rewardGold: 1250,
      }),
      placeNpc('apex-sanctum', {
        id: 'apex-veteran-2',
        name: 'Veteran Lance',
        title: 'Ejderha Ustası',
        role: 'trainer',
        quote: 'Zirve rüzgârı yalnızca gerçek ejderha terbiyecilerini taşır!',
        teamSpec: [
          { speciesId: 'dragonite', level: 65 },
          { speciesId: 'salamence', level: 66 },
          { speciesId: 'flygon', level: 66 },
        ],
        rewardGold: 1500,
      }),
      placeNpc('apex-sanctum', {
        id: 'apex-ace-3',
        name: 'Ace Trainer Steven',
        title: 'Çelik Stratejist',
        role: 'trainer',
        quote: 'Cynthia’nın merdiveninden geçmeden önce son taktik sınavın benim!',
        teamSpec: [
          { speciesId: 'skarmory', level: 66 },
          { speciesId: 'metagross', level: 67 },
          { speciesId: 'aggron', level: 67 },
        ],
        rewardGold: 1750,
      }),
      placeNpc('apex-sanctum', {
        id: 'apex-boss',
        name: 'Grand Champion Cynthia',
        title: 'Apex Ligi Lideri',
        role: 'boss',
        quote: 'Altı bölgenin tamamını geçtin. Şimdi bana en büyük bağını göster!',
        teamSpec: [
          { speciesId: 'spiritomb', level: 68 },
          { speciesId: 'milotic', level: 69 },
          { speciesId: 'lucario', level: 70 },
          { speciesId: 'garchomp', level: 72 },
        ],
        rewardGold: 3500,
        rewardBadge: {
          id: 'apex-badge',
          name: 'Apex Crown Badge',
          regionName: 'Apex Sky Sanctum',
          color: '#F59E0B',
        },
      }),
    ],
  },
]

export type TrainerAccessory = 'leaf' | 'wave' | 'ember' | 'crystal' | 'gear' | 'crown'

export interface TrainerAvatarVariant {
  regionId: string
  label: string
  from: string
  to: string
  accent: string
  accessory: TrainerAccessory
}

export const TRAINER_AVATARS: Record<string, TrainerAvatarVariant> = {
  'verdant-meadow': { regionId: 'verdant-meadow', label: 'Çayır Kaşifi', from: '#34D399', to: '#0F766E', accent: '#A7F3D0', accessory: 'leaf' },
  'azure-coast': { regionId: 'azure-coast', label: 'Kıyı Denizcisi', from: '#38BDF8', to: '#1D4ED8', accent: '#BAE6FD', accessory: 'wave' },
  'crimson-caldera': { regionId: 'crimson-caldera', label: 'Kaldera Ustası', from: '#FB7185', to: '#B91C1C', accent: '#FECDD3', accessory: 'ember' },
  'obsidian-mines': { regionId: 'obsidian-mines', label: 'Maden Bekçisi', from: '#A78BFA', to: '#4C1D95', accent: '#DDD6FE', accessory: 'crystal' },
  'aether-ruins': { regionId: 'aether-ruins', label: 'Harabe Bilgesi', from: '#FBBF24', to: '#B45309', accent: '#FDE68A', accessory: 'gear' },
  'apex-sanctum': { regionId: 'apex-sanctum', label: 'Apex Şampiyonu', from: '#F472B6', to: '#7E22CE', accent: '#FBCFE8', accessory: 'crown' },
}

export function trainerAvatarFor(regionId?: string): TrainerAvatarVariant | undefined {
  return regionId ? TRAINER_AVATARS[regionId] : undefined
}

export function regionGate(region: WorldRegion, badges: string[]) {
  const leader = region.npcs.find(npc => npc.role === 'boss')?.name.replace(/^Leader /, '') ?? 'Bölge lideri'
  const unlocked = badges.includes(region.badgeId) ||
    (import.meta.env.DEV && typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('mapdebug'))
  const next = WORLD_REGIONS[region.order]
  const requirement = leader + ' · ' + region.badgeName
  const goal = !unlocked ? 'Lideri yen · ' + requirement
    : next ? 'Geçit açıldı · ' + next.name : 'Tüm rozetleri topladın · Yolculuk tamamlandı'
  return { unlocked, next, requirement, goal }
}

/**
 * Salon liderine meydan okumadan önce bölgedeki normal eğitmenlerin belirli bir kısmını
 * (Bölge 1–5'te en az 3, Apex Sanctum'da tamamı) yenmeyi zorunlu kılar.
 */
export function bossChallengeGate(
  region: WorldRegion,
  defeatedNpcIds: readonly string[],
  badges: readonly string[],
) {
  const trainers = region.npcs.filter(npc => npc.role === 'trainer')
  const total = trainers.length
  const required = region.order === 6 ? total : Math.min(total, 3)
  const remainingNpcs = trainers.filter(npc => !defeatedNpcIds.includes(npc.id))
  const defeated = total - remainingNpcs.length
  const devBypass = import.meta.env.DEV && typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('mapdebug')
  const unlocked = badges.includes(region.badgeId) || defeated >= required || devBypass
  const remaining = Math.max(0, required - defeated)
  const reason = unlocked
    ? ''
    : `Salon kilitli: Önce ${remaining} bölge eğitmenini daha yen (${defeated}/${required}).`
  return { unlocked, defeated, required, total, remaining, remainingNpcs, reason }
}
