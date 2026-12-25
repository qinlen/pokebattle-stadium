import fs from 'node:fs'
import path from 'node:path'

const OUT_DIR = path.resolve('src/data')

const VALID_TYPES = new Set([
  'Normal',
  'Fire',
  'Water',
  'Electric',
  'Grass',
  'Ice',
  'Fighting',
  'Poison',
  'Ground',
  'Flying',
  'Psychic',
  'Bug',
  'Rock',
  'Ghost',
  'Dragon',
  'Dark',
  'Steel',
  'Fairy',
])

const ABILITY_DESCRIPTIONS = {
  'Inner Focus': 'Rakibin hamlesiyle irkilmez.',
  'Rock Head': 'Struggle dışında geri tepme hasarı almaz.',
  'Insomnia': 'Uyku durumuna karşı bağışıktır.',
  'Vital Spirit': 'Uyku durumuna karşı bağışıktır.',
  'Swift Swim': 'Yağmurda hız %50 artar. Air Lock bu bonusu engeller.',
  'Chlorophyll': 'Güneşte hız %50 artar. Air Lock bu bonusu engeller.',
  'Air Lock': 'Sahadayken hava koşullarının hasar ve hız üzerindeki etkilerini kaldırır.',
  'Sturdy': 'Canı tamken tek vuruşla bayılacağı durumda 1 canla hayatta kalır.',
  'Clear Body': 'Rakibin hamleleri bu Pokémon’un özellik kademelerini düşüremez.',
  'Technician': 'Taban gücü 60 veya altında olan saldırıların gücünü %50 artırır. Rütbe bonusu bu sınırı etkilemez.',
  'Guts': 'Yanık, zehir veya felç durumunda fiziksel saldırıyı %50 artırır. Yanığın saldırı cezasını önler.',
  'Levitate': 'Yer türündeki saldırılardan hasar almaz.',
  'Earth Eater': 'Yer türündeki saldırılardan hasar almaz.',
  'Blaze': 'Canı üçte bire veya altına indiğinde Ateş saldırılarının gücü %50 artar.',
  'Torrent': 'Canı üçte bire veya altına indiğinde Su saldırılarının gücü %50 artar.',
  'Overgrow': 'Canı üçte bire veya altına indiğinde Çimen saldırılarının gücü %50 artar.',
  'Swarm': 'Canı üçte bire veya altına indiğinde Böcek saldırılarının gücü %50 artar.',
  'Adaptability': 'Kendi türüyle eşleşen saldırıların hasar çarpanını 1,5’ten 2’ye çıkarır.',
  'Huge Power': 'Fiziksel saldırı değerini ikiye katlar.',
  'Pure Power': 'Fiziksel saldırı değerini ikiye katlar.',
  'Thick Fat': 'Ateş ve Buz saldırılarından yarı hasar alır.',
  'Multiscale': 'Canı tamken gelen saldırının hasarını yarıya indirir.',
  'Shadow Shield': 'Canı tamken gelen saldırının hasarını yarıya indirir.',
  'Flash Fire': 'Ateş türündeki saldırılardan hasar almaz.',
  'Water Absorb': 'Su türündeki saldırılardan hasar almaz.',
  'Storm Drain': 'Su türündeki saldırılardan hasar almaz.',
  'Dry Skin': 'Su türündeki saldırılardan hasar almaz.',
  'Volt Absorb': 'Elektrik türündeki saldırılardan hasar almaz.',
  'Lightning Rod': 'Elektrik türündeki saldırılardan hasar almaz.',
  'Motor Drive': 'Elektrik türündeki saldırılardan hasar almaz.',
  'Sap Sipper': 'Çimen türündeki saldırılardan hasar almaz.',
  'Wonder Guard': 'Yalnızca süper etkili saldırılardan doğrudan hasar alır.',
  'Speed Boost': 'Tur sonunda hızı 1 kademe artar. En fazla +4 kademeye ulaşır.',
  'Regenerator': 'Sahadan geri çağrılınca azami canının üçte birini yeniler.',
  'Mold Breaker': 'Rakibin hasarı ve özellik düşüşlerini önleyen pasif yeteneklerini yok sayar. Tür bağışıklıkları geçerlidir.',
  'Tough Claws': 'Fiziksel hamlelerin gücünü %30 artırır.',
  'Sniper': 'Kritik vuruşların hasar çarpanını 1,5’ten 2,25’e çıkarır.',
  'White Smoke': 'Rakibin hamleleri bu Pokémon’un özellik kademelerini düşüremez.',
  'Full Metal Body': 'Rakibin hamleleri bu Pokémon’un özellik kademelerini düşüremez.',
}

const STAT_BOOST_MAP = {
  dragondance: { atk: 1, spe: 1 },
  swordsdance: { atk: 2 },
  calmmind: { spa: 1, spd: 1 },
  nastyplot: { spa: 2 },
  bulkup: { atk: 1, def: 1 },
  quiverdance: { spa: 1, spd: 1, spe: 1 },
  shellsmash: { atk: 2, spa: 2, spe: 2, def: -1, spd: -1 },
  irondefense: { def: 2 },
  amnesia: { spd: 2 },
  agility: { spe: 2 },
  tailglow: { spa: 3 },
  coil: { atk: 1, def: 1 },
  shiftgear: { atk: 1, spe: 2 },
  victorydance: { atk: 1, def: 1, spe: 1 },
  tidyup: { atk: 1, spe: 1 },
  growth: { atk: 1, spa: 1 },
  workup: { atk: 1, spa: 1 },
  honeclaws: { atk: 1 },
  cosmicpower: { def: 1, spd: 1 },
}

const HEAL_MOVES = new Set([
  'recover',
  'roost',
  'softboiled',
  'milkdrink',
  'slackoff',
  'moonlight',
  'synthesis',
  'morningsun',
  'shoreup',
  'strengthsap',
  'wish',
  'rest',
])

const PREFERRED_SETUP_MOVES = [
  'dragondance',
  'quiverdance',
  'shellsmash',
  'shiftgear',
  'victorydance',
  'swordsdance',
  'nastyplot',
  'calmmind',
  'bulkup',
  'coil',
  'agility',
  'recover',
  'roost',
  'slackoff',
  'softboiled',
  'moonlight',
  'synthesis',
  'shoreup',
  'stealthrock',
  'thunderwave',
  'willowisp',
  'toxic',
]

function getGenFromDex(num, forme) {
  if (forme && forme.includes('Alola')) return 7
  if (forme && forme.includes('Galar')) return 8
  if (forme && forme.includes('Hisui')) return 8
  if (forme && forme.includes('Paldea')) return 9
  if (forme && forme.includes('Mega')) return 6
  if (num <= 151) return 1
  if (num <= 251) return 2
  if (num <= 386) return 3
  if (num <= 493) return 4
  if (num <= 649) return 5
  if (num <= 721) return 6
  if (num <= 809) return 7
  if (num <= 905) return 8
  return 9
}

function calcStat(base, level, isHp) {
  const iv = 31
  const ev = 84
  const core = Math.floor(((2 * base + iv + Math.floor(ev / 4)) * level) / 100)
  return isHp ? core + level + 10 : core + 5
}

function toId(str) {
  return str.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function inferStatusEffect(moveRaw) {
  const sec = moveRaw.secondary ?? moveRaw.secondaries?.find(s => s.status)
  const status = moveRaw.status ?? sec?.status
  if (!status) return undefined
  return { condition: status === 'tox' ? 'PSN' : status.toUpperCase(), chance: moveRaw.status ? 1 : (sec.chance ?? 100) / 100 }
}

async function main() {
  console.log('Fetching official Showdown pokedex, moves, and learnsets...')
  const [pokedexRes, movesRes, learnsetsRes] = await Promise.all([
    fetch('https://play.pokemonshowdown.com/data/pokedex.json'),
    fetch('https://play.pokemonshowdown.com/data/moves.json'),
    fetch('https://play.pokemonshowdown.com/data/learnsets.json'),
  ])

  const pokedex = await pokedexRes.json()
  const rawMoves = await movesRes.json()
  const learnsets = await learnsetsRes.json()

  // Showdown sources: 9L4 = Gen 9, level 4. L0 is learned on evolution.
  function levelMoves(sp) {
    for (const id of [sp.id, sp.baseSpecies && toId(sp.baseSpecies)]) {
      const levels = new Map()
      let gen = 0
      for (const [mid, sources] of Object.entries(learnsets[id]?.learnset ?? {})) {
        for (const source of sources) {
          const match = /^(\d+)L(\d+)$/.exec(source)
          if (!match || +match[1] < gen) continue
          if (+match[1] > gen) {
            gen = +match[1]
            levels.clear()
          }
          levels.set(mid, Math.min(levels.get(mid) ?? Infinity, +match[2]))
        }
      }
      if (levels.size) return Object.fromEntries([...levels].sort((a, b) => a[1] - b[1]))
    }
    throw new Error(`Missing level moves: ${sp.id}`)
  }

  // Filter playable species: #1..1025 base forms + notable Mega / Regional forms
  const ALLOWED_FORMES = new Set([
    'Alola',
    'Galar',
    'Hisui',
    'Paldea',
    'Mega',
    'Mega-X',
    'Mega-Y',
    'Origin',
    'Therian',
    'Sky',
    'Black',
    'White',
    'Resolute',
    'Blade',
    'Unbound',
    'Dusk-Mane',
    'Dawn-Wings',
    'Crowned',
    'Rapid-Strike',
  ])

  const selectedSpecies = []
  for (const [id, entry] of Object.entries(pokedex)) {
    if (!entry || typeof entry.num !== 'number' || entry.num < 1 || entry.num > 1025) continue
    if (entry.forme && !ALLOWED_FORMES.has(entry.forme)) continue
    if (!entry.types || !entry.baseStats) continue
    const validTypes = entry.types.filter((t) => VALID_TYPES.has(t))
    if (validTypes.length === 0) continue

    selectedSpecies.push({ id, ...entry, types: validTypes })
  }

  // Sort by dexNumber, then base form before alternate formes
  selectedSpecies.sort((a, b) => {
    if (a.num !== b.num) return a.num - b.num
    if (!a.forme && b.forme) return -1
    if (a.forme && !b.forme) return 1
    return a.name.localeCompare(b.name)
  })

  // Collect all learnset move IDs for a species (falling back to baseSpecies if needed)
  function getLearnsetIds(sp) {
    const own = learnsets[sp.id]?.learnset
    if (own) return Object.keys(own)
    if (sp.baseSpecies) {
      const baseId = toId(sp.baseSpecies)
      const baseLearn = learnsets[baseId]?.learnset
      if (baseLearn) return Object.keys(baseLearn)
    }
    if (sp.prevo) {
      const preId = toId(sp.prevo)
      const preLearn = learnsets[preId]?.learnset
      if (preLearn) return Object.keys(preLearn)
    }
    return []
  }

  // Keep a fallback move pool per type in case a species has sparse learnset data
  const fallbackMoveByType = {
    Normal: ['bodyslam', 'hypervoice', 'return', 'tackle'],
    Fire: ['flamethrower', 'flareblitz', 'fireblast', 'ember'],
    Water: ['scald', 'surf', 'waterfall', 'watergun'],
    Electric: ['thunderbolt', 'wildcharge', 'discharge', 'thundershock'],
    Grass: ['energyball', 'leafblade', 'gigadrain', 'razorleaf'],
    Ice: ['icebeam', 'iciclecrash', 'blizzard', 'iceshard'],
    Fighting: ['closecombat', 'aurasphere', 'brickbreak', 'machpunch'],
    Poison: ['sludgebomb', 'poisonjab', 'gunkshot', 'sludgewave'],
    Ground: ['earthquake', 'earthpower', 'bulldoze', 'mudshot'],
    Flying: ['bravebird', 'hurricane', 'airslash', 'aerialace'],
    Psychic: ['psychic', 'psyshock', 'zenheadbutt', 'confusion'],
    Bug: ['bugbuzz', 'xscissor', 'uturn', 'leechlife'],
    Rock: ['stoneedge', 'rockslide', 'powergem', 'rockthrow'],
    Ghost: ['shadowball', 'shadowclaw', 'phantomforce', 'hex'],
    Dragon: ['dragonclaw', 'dracometeor', 'outrage', 'dragonpulse'],
    Dark: ['crunch', 'darkpulse', 'knockoff', 'suckerpunch'],
    Steel: ['ironhead', 'flashcannon', 'meteormash', 'bulletpunch'],
    Fairy: ['moonblast', 'playrough', 'dazzlinggleam', 'drainingkiss'],
  }

  const usedMoveIds = new Set([
    'struggle',
    // Keep previously equipped moves readable in older adventure saves.
    'bestow', 'chipaway', 'burningjealousy', 'bubble', 'barrier', 'boneclub',
    'celebrate', 'happyhour', 'chillingwater', 'holdback', 'coaching', 'dragoncheer',
    'earthquake',
    'outrage',
    'dragondance',
    'dragonascent',
    'psychic',
    'hypervoice',
    'thunderbolt',
    'calmmind',
    'scald',
    'sludgebomb',
    'icebeam',
    'rapidspin',
    'triattack',
    'recover',
    'stoneedge',
    'stealthrock',
    'selfdestruct',
    'dualwingbeat',
    'bugbuzz',
    'swordsdance',
    'closecombat',
    'megahorn',
    'facade',
    'energyball',
    'roost',
    'flamethrower',
    'shadowball',
    'meteormash',
    'moonblast',
  ])

  const builtPokedex = []
  const builtLore = {}

  // Reference overrides to preserve exact stats/moves for the 4 signature reference Pokémon
  const REFERENCE_OVERRIDES = {
    rayquaza: {
      level: 78,
      maxHp: 270,
      stats: { atk: 240, def: 160, spa: 230, spd: 160, spe: 185 },
      itemId: 'boots',
      ability: 'Air Lock',
      moveIds: ['earthquake', 'outrage', 'dragondance', 'dragonascent'],
    },
    girafarig: {
      level: 82,
      maxHp: 269,
      stats: { atk: 145, def: 135, spa: 180, spd: 135, spe: 170 },
      itemId: 'eviolite',
      ability: 'Inner Focus',
      moveIds: ['psychic', 'hypervoice', 'thunderbolt', 'calmmind'],
    },
    tentacool: {
      level: 84,
      maxHp: 230,
      stats: { atk: 100, def: 110, spa: 135, spd: 195, spe: 155 },
      itemId: 'eviolite',
      ability: 'Clear Body',
      moveIds: ['scald', 'sludgebomb', 'icebeam', 'rapidspin'],
    },
    porygon: {
      level: 82,
      maxHp: 269,
      stats: { atk: 115, def: 145, spa: 175, spd: 155, spe: 110 },
      itemId: 'eviolite',
      ability: 'Download',
      moveIds: ['triattack', 'icebeam', 'thunderbolt', 'recover'],
    },
  }

  for (const sp of selectedSpecies) {
    const bs = sp.baseStats
    const bst = bs.hp + bs.atk + bs.def + bs.spa + bs.spd + bs.spe
    const isNfe = Array.isArray(sp.evos) && sp.evos.length > 0
    const isLegendary =
      Boolean(sp.tags?.some((t) => t.includes('Legendary') || t === 'Mythical')) || bst >= 580
    const rarity = isLegendary ? 'Legendary' : bst >= 490 ? 'Rare' : 'Standard'

    const level = bst >= 640 ? 76 : bst >= 570 ? 78 : isNfe ? 84 : 80
    const gen = getGenFromDex(sp.num, sp.forme)

    const allAbilities = Object.values(sp.abilities || {}).filter((a) => typeof a === 'string')
    const primaryAbility = allAbilities[0] || 'Pressure'

    let itemId = 'leftovers'
    if (isNfe) {
      itemId = 'eviolite'
    } else if (sp.types.includes('Flying') || sp.types.includes('Fire') || sp.types.includes('Bug')) {
      itemId = 'boots'
    } else if (bs.spe >= 100 && Math.max(bs.atk, bs.spa) >= 105) {
      itemId = bs.hp < 75 ? 'sash' : 'orb'
    } else if (bs.atk >= 115 && bs.spa < 80) {
      itemId = 'band'
    }

    let moveIds = []
    const override = REFERENCE_OVERRIDES[sp.id]

    if (override) {
      moveIds = override.moveIds
      for (const m of moveIds) usedMoveIds.add(m)
    } else {
      const pool = getLearnsetIds(sp)
      const preferPhysical = bs.atk >= bs.spa

      const candidates = pool
        .map((mid) => ({ id: mid, data: rawMoves[mid] }))
        .filter(({ data }) => {
          if (!data || !VALID_TYPES.has(data.type)) return false
          if (data.isZ || data.isMax) return false
          if (data.category !== 'Status' && (!data.basePower || data.basePower < 40)) return false
          // Exclude super awkward multi-turn recharge/charge moves if better options exist
          if (data.flags?.recharge || data.flags?.charge) return false
          return true
        })

      // Score offensive moves for this Pokémon
      const scoredAttacks = candidates
        .filter(({ data }) => data.category !== 'Status')
        .map(({ id, data }) => {
          const isStab = sp.types.includes(data.type)
          const matchesOffense =
            (preferPhysical && data.category === 'Physical') ||
            (!preferPhysical && data.category === 'Special')
          let score = data.basePower * (isStab ? 1.55 : 1) * (matchesOffense ? 1.35 : 0.72)
          if (data.accuracy && data.accuracy !== true) {
            score *= data.accuracy / 100
          }
          if (data.priority > 0) score += 18
          if (data.selfdestruct) score -= 60
          return { id, type: data.type, score }
        })
        .sort((a, b) => b.score - a.score)

      const pickedTypes = new Set()
      // Pick top STAB per type first
      for (const t of sp.types) {
        const stabHit = scoredAttacks.find((m) => m.type === t && !moveIds.includes(m.id))
        if (stabHit) {
          moveIds.push(stabHit.id)
          pickedTypes.add(stabHit.type)
        }
      }

      // Check for a useful signature setup/status move
      const setupHit = PREFERRED_SETUP_MOVES.find((sm) => pool.includes(sm) && rawMoves[sm])
      if (setupHit && moveIds.length < 3) {
        moveIds.push(setupHit)
      }

      // Fill remaining slots with best diverse coverage attacks
      for (const atkMove of scoredAttacks) {
        if (moveIds.length >= 4) break
        if (moveIds.includes(atkMove.id)) continue
        if (pickedTypes.has(atkMove.type) && scoredAttacks.length > 6) continue
        moveIds.push(atkMove.id)
        pickedTypes.add(atkMove.type)
      }

      // Fill any leftover slots from same pool without type restriction
      for (const atkMove of scoredAttacks) {
        if (moveIds.length >= 4) break
        if (!moveIds.includes(atkMove.id)) moveIds.push(atkMove.id)
      }

      // Emergency fallback for edge species (e.g. Smeargle/Ditto/Unown/Magikarp)
      for (const t of sp.types) {
        for (const fm of fallbackMoveByType[t] || []) {
          if (moveIds.length >= 4) break
          if (!moveIds.includes(fm) && rawMoves[fm]) moveIds.push(fm)
        }
      }
      for (const fm of fallbackMoveByType.Normal) {
        if (moveIds.length >= 4) break
        if (!moveIds.includes(fm) && rawMoves[fm]) moveIds.push(fm)
      }

      for (const m of moveIds) usedMoveIds.add(m)
    }

    const maxHp = override ? override.maxHp : calcStat(bs.hp, level, true)
    const stats = override
      ? override.stats
      : {
          atk: calcStat(bs.atk, level, false),
          def: calcStat(bs.def, level, false),
          spa: calcStat(bs.spa, level, false),
          spd: calcStat(bs.spd, level, false),
          spe: calcStat(bs.spe, level, false),
        }

    const learnset = levelMoves(sp)
    for (const mid of Object.keys(learnset)) {
      if (!rawMoves[mid] || !VALID_TYPES.has(rawMoves[mid].type)) throw new Error(`Invalid move: ${mid}`)
      usedMoveIds.add(mid)
    }

    const evoIds = Array.isArray(sp.evos) ? sp.evos.map((e) => toId(e)) : []
    const evoLevel =
      typeof sp.evoLevel === 'number'
        ? sp.evoLevel
        : evoIds.length > 0
        ? sp.prevo
          ? 32
          : 16
        : undefined

    builtLore[sp.id] = allAbilities

    builtPokedex.push({
      speciesId: sp.id,
      name: sp.name,
      dexNumber: sp.num,
      weightkg: sp.weightkg,
      heightm: sp.heightm,
      gen,
      types: sp.types,
      level: override ? override.level : level,
      maxHp,
      stats,
      baseStats: bs,
      bst,
      isNfe,
      rarity,
      itemId: override ? override.itemId : itemId,
      abilityName: override ? override.ability : primaryAbility,
      moveIds: moveIds.slice(0, 4),
      learnset,
      evos: evoIds,
      prevo: sp.prevo ? toId(sp.prevo) : undefined,
      evoLevel,
    })
  }

  // Build compact moves dictionary for every referenced move
  const builtMoves = {}
  for (const mid of usedMoveIds) {
    const m = rawMoves[mid]
    if (!m) continue
    const type = VALID_TYPES.has(m.type) ? m.type : 'Normal'
    const category =
      m.category === 'Physical' || m.category === 'Special' ? m.category : 'Status'
    const accuracy = m.accuracy === true || !m.accuracy ? 100 : m.accuracy
    const maxPp = Math.min(40, Math.max(5, Math.round((m.pp || 10) * 1.6)))

    const entry = {
      id: mid,
      name: m.name,
      type,
      category,
      power: category === 'Status' ? 0 : m.basePower || 50,
      accuracy,
      maxPp,
    }

    if (m.priority && m.priority !== 0) entry.priority = m.priority
    if (m.accuracy === true) entry.alwaysHits = true
    if (m.multihit) {
      // One damage event in this battle engine. Use the expected hit count for 2–5 hits.
      const hits = Array.isArray(m.multihit) ? 3 : m.multihit
      entry.power *= mid === 'triplekick' ? 6 : hits
    }
    if (m.drain) entry.drainPercent = Math.round(100 * m.drain[0] / m.drain[1])
    if (m.recoil) entry.recoilPercent = Math.round(100 * m.recoil[0] / m.recoil[1])
    if (m.boosts && category === 'Status') {
      if (['self', 'allies', 'allySide', 'adjacentAlly', 'adjacentAllyOrSelf'].includes(m.target)) entry.selfStatChange = m.boosts
      else entry.foeStatChange = m.boosts
    } else if (STAT_BOOST_MAP[mid]) {
      entry.selfStatChange = STAT_BOOST_MAP[mid]
    } else if (m.self?.boosts) {
      entry.selfStatChange = m.self.boosts
    } else {
      const secondary = m.secondary ?? m.secondaries?.find(s => s.boosts || s.self?.boosts)
      if (secondary?.boosts) entry.foeStatChange = secondary.boosts
      if (secondary?.self?.boosts) entry.selfStatChange = secondary.self.boosts
      if (entry.foeStatChange || entry.selfStatChange) entry.statChance = (secondary.chance ?? 100) / 100
    }

    if (HEAL_MOVES.has(mid) || m.heal) {
      entry.healPercent = m.heal ? Math.round(100 * m.heal[0] / m.heal[1]) : 50
    }
    if (mid === 'stealthrock') entry.setsHazard = 'Stealth Rock'
    if (mid === 'rapidspin' || mid === 'defog' || mid === 'tidyup') entry.clearsHazards = true
    if (m.selfdestruct && category !== 'Status') entry.isSelfKO = true
    if (m.critRatio && m.critRatio >= 2) entry.critBonus = 1
    const statusEffect = inferStatusEffect(m)
    if (statusEffect) entry.statusEffect = statusEffect
    const flinch = (m.secondaries ?? [m.secondary]).find(s => s?.volatileStatus === 'flinch')
    if (flinch) entry.flinchChance = (flinch.chance ?? 100) / 100

    builtMoves[mid] = entry
  }

  // Override Dragon Ascent description/stat drop cleanly
  if (builtMoves.dragonascent) {
    builtMoves.dragonascent.selfStatChange = { def: -1, spd: -1 }
  }

  fs.writeFileSync(
    path.join(OUT_DIR, 'fullPokedex.json'),
    JSON.stringify(builtPokedex),
    'utf8',
  )
  fs.writeFileSync(
    path.join(OUT_DIR, 'fullMoves.json'),
    JSON.stringify(builtMoves),
    'utf8',
  )
  fs.writeFileSync(
    path.join(OUT_DIR, 'abilitiesDict.json'),
    JSON.stringify(ABILITY_DESCRIPTIONS, null, 2),
    'utf8',
  )
  fs.writeFileSync(
    path.join(OUT_DIR, 'pokedexLore.json'),
    JSON.stringify({ abilities: builtLore }),
    'utf8',
  )

  // Evrim sırasında tam Pokédex açıklamalarını yüklemeden çalışan alternatifleri bul.
  const battleAbilities = Object.fromEntries(builtPokedex.flatMap(({ speciesId, abilityName }) => {
    const extra = builtLore[speciesId].filter(name => name !== abilityName && Object.hasOwn(ABILITY_DESCRIPTIONS, name))
    return extra.length ? [[speciesId, extra]] : []
  }))
  fs.writeFileSync(path.join(OUT_DIR, 'battleAbilities.json'), JSON.stringify(battleAbilities), 'utf8')

  const uniqueDex = new Set(builtPokedex.map((p) => p.dexNumber)).size
  console.log(
    `Generated ${builtPokedex.length} playable Pokémon entries (${uniqueDex} unique National Dex #1-1025) and ${Object.keys(builtMoves).length} moves!`,
  )
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
