import { describe, expect, it } from 'vitest'
import { canReceive, validRoster } from './roster'
import { accept, emptyJournal } from './adventure'
import { campaign } from '../data/campaign'
import { createPokemonAtLevel, evolvePokemonInstance } from '../data/fullPokedexDb'
import { addGift, farewellGift, restoreTraces, spendTrace } from './traceHunt'
import { loadSavedRpg, persistentForm, prepareReplacement, INITIAL_INVENTORY, SAVE_SCHEMA_VERSION, migrateSave, recordSeasonEvent, type PersistedRpg } from './saveSchema'

it.each([[0, false, 0], [44, true, 0], [-1, false, 0], [999, false, 999]] as const)('HP ve baygınlık tutarlı yüklenir (%i)', (currentHp, fainted, expected) => {
  const save = baseSave()
  const m = { ...save.party[0], currentHp, fainted }
  save.party = [m]
  save.pcBox = [{ ...m, uid: 'pc' }]
  const raw = JSON.stringify(save)
  for (const data of [raw, prepareReplacement(raw)!]) {
    const restored = loadSavedRpg(data).saved!
    for (const mon of [...restored.party, ...restored.pcBox]) {
      expect(mon.currentHp).toBe(Math.min(m.maxHp, expected))
      expect(mon.fainted).toBe(expected === 0)
    }
  }
})

it('görev tercihi olmayan eski kayıtları ve takip tercihi içeren yedekleri açar', () => {
  const save = baseSave()
  expect(loadSavedRpg(JSON.stringify(save)).saved!.journal?.tracked).toBeUndefined()
  const q = campaign[0]
  for (const tracked of [null, q.id]) {
    save.journal = { ...accept(emptyJournal(), q, 0, false), tracked }
    const raw = JSON.stringify(save)
    for (const text of [raw, prepareReplacement(raw)!]) {
      const restored = loadSavedRpg(text).saved!
      expect(restored.journal?.tracked).toBe(tracked)
      expect(restored.journal?.entries[q.id].path).toBe(0)
      expect(restored.inventory).toEqual(save.inventory)
    }
  }
})

it.each([[5, 2, 3], [6, 298, 300], [5, 300, 301], [3, 301, 300]])(
  'eski takım (%i) ve PC (%i) kaydını üye kaybetmeden onarır', (team, box, expectedBox) => {
    const save = baseSave()
    const all = Array.from({ length: team + box }, (_, i) => ({ ...save.party[0], uid: 'mon-' + i }))
    const raw = JSON.stringify({ ...save, party: all.slice(0, team), pcBox: all.slice(team), eggsHatched: 1 })
    const restored = loadSavedRpg(prepareReplacement(raw)!).saved!
    expect(restored.party).toHaveLength(4)
    expect(restored.pcBox).toHaveLength(expectedBox)
    expect(restored.eggsHatched).toBe(1)
    expect([...restored.party, ...restored.pcBox].map(m => m.uid).sort()).toEqual(all.map(m => m.uid).sort())
    expect(validRoster(restored.party, restored.pcBox)).toBe(expectedBox <= 300)
  },
)

it('boş takım, dolu PC ve tekli/çoklu çağrı sınırlarını korur', () => {
  expect(validRoster([], [])).toBe(false)
  expect(validRoster([1, 2, 3, 4, 5], [])).toBe(false)
  expect(canReceive(4, 300)).toBe(false)
  expect(canReceive(3, 300)).toBe(true)
  expect(canReceive(4, 290, 10)).toBe(true)
  expect(canReceive(3, 292, 10)).toBe(false)
})

function baseSave(): PersistedRpg {
  return {
    trainerName: 'Eğitmen',
    regionId: 'verdant-meadow',
    playerPos: { x: 1, y: 1 },
    party: [createPokemonAtLevel('charmander', 5, { isPlayerOwned: true })],
    pcBox: [],
    badges: [],
    defeatedNpcIds: [],
    inventory: { ...INITIAL_INVENTORY },
    pokedex: {},
  }
}

it('eski kayıtta izler boş başlar, yedekte yalnız geçerli izler ve satış bakiyesi korunur', () => {
  const save = baseSave()
  expect(loadSavedRpg(JSON.stringify(save)).saved?.traces).toEqual({ sales: 0, trips: 0, gifts: [] })
  const gift = { speciesId: 'pidgey', stat: 'spe', count: 2 } as const
  save.traces = { sales: 610, trips: 3, gifts: [gift, { ...gift, count: -1 }, { ...gift, speciesId: 'unknown' }] }
  const restored = loadSavedRpg(prepareReplacement(JSON.stringify(save))!).saved!
  expect(restored.traces).toEqual({ sales: 610, trips: 3, gifts: [gift] })
  expect(spendTrace(restored.traces!, { gift, supported: false })?.gifts[0].count).toBe(1)
  expect(restored.inventory).toEqual(save.inventory)
})

it('aynı tür ve özellikte farklı IV kalitelerini ayrı kaydeder, yalnız seçilen izi harcar', () => {
  const mon = { uid: 'a', speciesId: 'pidgey', ivs: { hp: 12, atk: 12, def: 12, spa: 12, spd: 12, spe: 26 } }
  const low = farewellGift(mon)
  const high = farewellGift({ ...mon, ivs: { ...mon.ivs, spe: 31 } })
  expect([low.ivPercent, high.ivPercent]).toEqual([46, 49])
  const traces = addGift(addGift(restoreTraces(), low), high)
  const saved = loadSavedRpg(JSON.stringify({ ...baseSave(), traces })).saved!
  expect(spendTrace(saved.traces!, { gift: low, supported: false })?.gifts).toEqual([{ ...high, count: 1 }])
  expect(farewellGift({ ...mon, ivs: undefined }).ivPercent).toBe(0)
  const invalid = { ...low, ivPercent: 101 }
  expect(restoreTraces(addGift(restoreTraces(), invalid)).gifts[0].ivPercent).toBe(0)
})

it('kimliksiz yedek aynı maceraya bağlanır, takım sırası ve PC değişiklikleri kimliği değiştirmez', () => {
  const save = baseSave()
  const partner = { ...save.party[0], caughtBiome: "Professor's Lab" }
  const other = createPokemonAtLevel('eevee', 6)
  const first = JSON.stringify({ ...save, party: [partner, other] })
  const swapped = JSON.stringify({ ...save, party: [other], pcBox: [partner] })
  for (const raw of [first, swapped, prepareReplacement(first)!, prepareReplacement(swapped)!]) {
    expect(loadSavedRpg(raw).saved!.saveId).toBe(partner.uid)
  }
  const restored = JSON.parse(prepareReplacement(swapped)!)
  restored.pcBox = []
  expect(loadSavedRpg(JSON.stringify(restored)).saved!.saveId).toBe(partner.uid)
  expect(loadSavedRpg(JSON.stringify({ ...save, party: [other] })).saved!.saveId).not.toBe(partner.uid)
})

it('eski kayıt ve hikâye aşamaları yedek geri yüklemesinde korunur', () => {
  const save = baseSave()
  expect(loadSavedRpg(JSON.stringify(save)).saved?.stories).toEqual({})
  save.stories = { 'meadow-scout-1': 'found', 'coast-boss': 'done', 'apex-boss': 'tracking' }
  expect(loadSavedRpg(prepareReplacement(JSON.stringify(save))!).saved?.stories).toEqual(save.stories)
})

it('günlüksüz kayıtlar açılır, yedek dönüşünde hak ve görev aşaması korunur', () => {
  const save = baseSave()
  expect(loadSavedRpg(JSON.stringify(save)).saved?.journal?.entries).toEqual({})
  save.journal = {
    entries: { 'story-meadow-scout-1': { path: 1, won: false, credit: [['5,3'], ['weedle']], finished: false, claimed: false } },
    steps: 42, declined: {}, charges: { [save.regionId]: { wins: 1, squares: ['3,3'] } }, recentArchetypes: [],
  }
  expect(loadSavedRpg(prepareReplacement(JSON.stringify(save))!).saved?.journal).toEqual(save.journal)
  const broken = { ...save, journal: { entries: { bad: 1 }, charges: { [save.regionId]: { squares: [null, '99,1'], wins: -3 } } } }
  expect(loadSavedRpg(JSON.stringify(broken)).saved?.journal).toMatchObject({
    entries: {}, charges: { [save.regionId]: { squares: [], wins: 0 } },
  })
})

describe('migrateSave', () => {
  it.each([['pokedex'], ['defeatedNpcIds'], ['pokedex', 'defeatedNpcIds', 'badges']])(
    'eski kayıt alanları eksikken takım ve PC korunur (%s)', (...missing) => {
      const save = baseSave()
      save.pcBox.push(createPokemonAtLevel('squirtle', 5))
      save.party[0].moves[0].pp--
      const raw = JSON.stringify(save, (key, value) => missing.includes(key) ? undefined : value)
      const restored = loadSavedRpg(prepareReplacement(raw)!)
      expect(restored.blocked).toBe(false)
      expect(restored.saved).toMatchObject({
        badges: [], defeatedNpcIds: [], inventory: save.inventory,
        pokedex: { charmander: 'caught', squirtle: 'caught' },
        party: [{ uid: save.party[0].uid, ivs: save.party[0].ivs }],
        pcBox: [{ uid: save.pcBox[0].uid }],
      })
      expect(restored.saved?.party[0].moves[0].pp).toBe(save.party[0].moves[0].pp)
    },
  )

  it('sürüm alanı olmayan eski kaydı güncel şemaya taşır', () => {
    const legacy = baseSave()
    const migrated = migrateSave(legacy)
    expect(migrated?.schemaVersion).toBe(SAVE_SCHEMA_VERSION)
  })

  it('eksik çanta alanlarını varsayılanlarla tamamlar', () => {
    const legacy = { ...baseSave(), inventory: { gold: 12 } as PersistedRpg['inventory'] }
    const migrated = migrateSave(legacy)
    expect(migrated?.inventory.gold).toBe(12)
    expect(migrated?.inventory.masterball).toBe(0)
    expect(migrated?.inventory.evoCrystal).toBe(INITIAL_INVENTORY.evoCrystal)
  })

  it('gacha durumunu normalize eder', () => {
    const legacy = { ...baseSave(), gacha: { pulls: -3, pity: 99 } as PersistedRpg['gacha'] }
    const migrated = migrateSave(legacy)
    expect(migrated?.gacha).toEqual({ pulls: 0, pity: 59 })
  })

  it('daha yeni şema sürümünü reddeder', () => {
    expect(migrateSave({ ...baseSave(), schemaVersion: SAVE_SCHEMA_VERSION + 1 })).toBeNull()
  })

  it('trainerProfile ve 4 slotlu teamPresets alanlarını korur', () => {
    const save = {
      ...baseSave(),
      teamPresets: [
        { id: 'p1', name: 'A', uids: ['u1'] },
        { id: 'p2', name: 'B', uids: ['u2'] },
        { id: 'p3', name: 'C', uids: ['u3'] },
        { id: 'p4', name: 'D', uids: ['u4'] },
      ],
      trainerProfile: {
        selectedTitleId: 'cayir-ustasi',
        cardThemeId: 'emerald' as const,
        badgePolish: { 'meadow-badge': 3 },
        totalWins: 42,
        bestWinStreak: 7,
      },
    }
    const migrated = migrateSave(save)
    expect(migrated?.teamPresets).toHaveLength(4)
    expect(migrated?.trainerProfile).toEqual(save.trainerProfile)
  })
})

it('eski izi bölge sınırlarında bir kez tamamlar ve tekrar yüklerken korur', () => {
  const save = baseSave()
  save.party = [createPokemonAtLevel('charmander', 100)]
  save.trail = { id: 't', regionId: save.regionId, sourceId: 'wild', uid: 'e', speciesId: 'eevee',
    kind: 'shy', steps: [{ x: 2, y: 3 }], stepIndex: 0, createdAt: Date.now(), expiresAt: Date.now() + 45000, period: 'day' }
  const first = loadSavedRpg(JSON.stringify(save)).saved!
  expect(first.trail!.individual!.level).toBe(9)
  first.trail!.individual!.shiny = true
  const next = loadSavedRpg(JSON.stringify(first)).saved!
  expect(next.trail).toEqual(first.trail)
})

describe('Savaş sonrası kayıt', () => {
  it('bölge sayaçları ilk ustalıkta kapanır, yedek ve rövanş sonrasında değişmez', () => {
    const a = recordSeasonEvent({}, 'mines', 'parts')
    const b = recordSeasonEvent(a, 'mines', 'copies')
    const c = recordSeasonEvent(b, 'meadow', 'trails')
    const done = recordSeasonEvent(c, 'mines', 'close')
    expect(recordSeasonEvent(done, 'mines', 'shields')).toBe(done)
    expect(done.mines).toEqual({ shields: 0, parts: 1, copies: 1, trails: 0, closed: true })
    expect(done.meadow.trails).toBe(1)
    const raw = JSON.stringify({ ...baseSave(), seasons: done })
    expect(loadSavedRpg(prepareReplacement(raw)!).saved?.seasons).toEqual(done)
    expect(prepareReplacement(JSON.stringify({ ...baseSave(), seasons: { mines: { parts: -1 } } }))).toBeNull()
  })

  it('PP, kalkan ve kırılma geçmişini ayrı bireylerde korur, hatalı kalkanı yerel düzeltir', () => {
    const data = baseSave()
    const member = data.party[0]
    member.moves[0].pp -= 2
    data.party = [persistentForm({ ...member, itemConsumed: true, shield: 0, brokenTurns: 1, shieldBreaks: 2 }, data.party),
      { ...member, shield: -1 }, { ...member, shield: 4 }, { ...member, shield: 1 }]
    const restored = loadSavedRpg(JSON.stringify(data)).saved!
    expect(restored.party.map(m => m.shield)).toEqual([0, 3, 3, 1])
    expect(restored.party[0]).toMatchObject({ itemConsumed: true, brokenTurns: 1, shieldBreaks: 2 })
    expect(restored.party[0].moves[0].pp).toBe(member.moves[0].pp)
  })

  it('evrim ve yeniden yükleme kırılma sayısını ve PP harcamasını korur', () => {
    const member = { ...createPokemonAtLevel('charmander', 16), shield: 1, shieldBreaks: 2 }
    member.moves[0].pp--
    const evolved = evolvePokemonInstance(member)!
    const raw = JSON.stringify({ ...baseSave(), party: [evolved] })
    const restored = loadSavedRpg(raw).saved!.party[0]
    expect(restored).toMatchObject({ speciesId: 'charmeleon', shieldBreaks: 2, shield: 1 })
    expect(restored.moves[0].pp).toBe(member.moves[0].pp)
  })

  it('takım ve PC bireylerini tekrar vahşi karşılaşmaya çıkarmaz', () => {
    const data = baseSave()
    data.pcBox = [createPokemonAtLevel('eevee', 8)]
    const wildMemory = [...data.party, ...data.pcBox].map(m => ({ uid: m.uid, speciesId: m.speciesId }))
    const { saved } = loadSavedRpg(JSON.stringify({ ...data, wildMemory }))
    expect(saved?.wildMemory).toEqual([])
  })

  it('eski yedekleri mevcut dünyadan yalıtır ve geçersiz içe aktarmayı engeller', () => {
    const data = baseSave()
    const raw = JSON.stringify(data)
    expect(prepareReplacement(JSON.stringify({ ...data, party: [{ moves: [] }] }))).toBeNull()
    expect(JSON.parse(prepareReplacement(raw)!)).toMatchObject({ exploration: {}, gacha: { pulls: 0, pity: 0 } })
    const exploration = { region: { tiles: ['1,1'], rewarded: true } }
    const current = { ...data, exploration, gacha: { pulls: 19, pity: 9 } }
    expect(JSON.parse(prepareReplacement(JSON.stringify(current))!)).toMatchObject({ exploration, gacha: current.gacha })
    expect(JSON.parse(prepareReplacement(raw, exploration)!)).toMatchObject({ exploration })
    expect(prepareReplacement(raw, { region: { tiles: 7 } })).toBeNull()
    data.inventory.gold = -1
    expect(prepareReplacement(JSON.stringify(data))).toBeNull()
  })

  it('kapanış, ustalık ve Fener Nöbeti alanlarını doğrular', () => {
    const data = baseSave()
    expect(loadSavedRpg(JSON.stringify(data)).saved).toMatchObject({ endingSeen: undefined, mastery: {}, watch: { best: 0, round: 0 } })
    const raw = JSON.stringify({
      ...data,
      endingSeen: true,
      mastery: { 'verdant-meadow': ['no-bag', 'uydurma'], 'bilinmeyen': ['no-bag'] },
      watch: { best: 2, round: 3 },
    })
    const saved = loadSavedRpg(raw).saved!
    expect(saved.endingSeen).toBe(true)
    expect(saved.mastery).toEqual({ 'verdant-meadow': ['no-bag'] })
    expect(saved.watch).toEqual({ best: 3, round: 3 })
    const invalid = loadSavedRpg(JSON.stringify({ ...data, endingSeen: 'evet', mastery: 'x', watch: { best: 99, round: -4 } })).saved!
    expect(invalid.endingSeen).toBeUndefined()
    expect(invalid.mastery).toEqual({})
    expect(invalid.watch).toEqual({ best: 0, round: 0 })
  })

  it('savaş içi geçici kalkan bonusları (kamp/kule) persistentForm sonrası kalıcı olarak şişmez', () => {
    const mon = createPokemonAtLevel('charmander', 10, { isPlayerOwned: true })
    const originalMax = mon.maxShield
    const buffedInBattle = { ...mon, maxShield: originalMax + 3, shield: originalMax + 3 }
    const saved = persistentForm(buffedInBattle, [mon])
    expect(saved.maxShield).toBe(originalMax)
    expect(saved.shield).toBe(originalMax)

    // Hasar almışsa daha düşük mevcut kalkan korunur.
    const damagedInBattle = { ...mon, maxShield: originalMax + 2, shield: Math.max(0, originalMax - 1) }
    const savedDamaged = persistentForm(damagedInBattle, [mon])
    expect(savedDamaged.maxShield).toBe(originalMax)
    expect(savedDamaged.shield).toBe(Math.max(0, originalMax - 1))
  })
})
