import { describe, expect, it } from 'vitest'
import { createPokemonAtLevel, xpNeededForLevel } from '../data/fullPokedexDb'
import { bossChallengeGate, WORLD_REGIONS } from '../data/worldMaps'
import { isShopItemUnlocked, SHOP_CATALOG } from '../data/shop'
import { errands, questArchetype } from '../data/errands'
import { accept, decline, emptyJournal, finish, offerFor, victory } from './adventure'
import { TOWER_MIN_BADGES } from './apexTower'
import { getBattleDropTable, REMATCH_DROP_MULTIPLIER } from './battleReceipt'
import { GACHA_GOLD_COST, GACHA_GOLD_TEN_COST, GACHA_PITY_LIMIT, normalizeGachaState } from './gacha'
import { buildGachaPool, resolveSummonLevel } from './gachaPool'
import {
  benchShareFor,
  defeatPenalty,
  difficulty,
  levelAfterBattle,
  recoverAfterDefeat,
  softLevelCapForBadges,
} from './progression'
import { INITIAL_INVENTORY, loadSavedRpg, SAVE_SCHEMA_VERSION } from './saveSchema'
import { canUseXpCandy } from './xpCandy'

describe('İlerleme & ekonomi simülasyonu (v0.36)', () => {
  it('5 saatlik gerçekçi oyun sonunda Lv.16–30 ve ~8–24 çağrı bandında kalır (asla Lv.60 / 90 çağrı değil)', () => {
    let lead = createPokemonAtLevel('charmander', 5, { isPlayerOwned: true })
    let partner = createPokemonAtLevel('pidgey', 5, { isPlayerOwned: true })
    let gold = INITIAL_INVENTORY.gold
    let badges = 0
    let totalPulls = 0

    // ~5 saat = yaklaşık 85–95 savaş:
    // Bölge 1 (25 vahşi + 4 eğitmen + 1 lider) -> Bölge 2 (30 vahşi + 4 eğitmen + 1 lider) -> Bölge 3 (25 vahşi)
    const schedule = [
      { regionIdx: 0, wildCount: 25, trainers: 4, boss: true },
      { regionIdx: 1, wildCount: 30, trainers: 4, boss: true },
      { regionIdx: 2, wildCount: 25, trainers: 2, boss: false },
    ]

    for (const seg of schedule) {
      const region = WORLD_REGIONS[seg.regionIdx]
      const [minLv, maxLv] = region.levelRange
      for (let i = 0; i < seg.wildCount; i++) {
        const foeLv = minLv + (i % (maxLv - minLv + 1))
        const foe = createPokemonAtLevel(region.commonSpecies[i % region.commonSpecies.length], foeLv)
        const cap = softLevelCapForBadges(badges)
        lead = levelAfterBattle(lead, [foe], { kind: 'wild', regionId: region.id, regionName: region.name, rewardGold: 0 }, true, i % 4 === 0, benchShareFor(badges), { softCap: cap }).pokemon
        partner = levelAfterBattle(partner, [foe], { kind: 'wild', regionId: region.id, regionName: region.name, rewardGold: 0 }, false, i % 4 === 0, benchShareFor(badges), { softCap: cap }).pokemon
        if (i % 4 !== 0) gold += Math.round((8 + 1.4 * foeLv) * Math.min(1, difficulty(foeLv, lead.level)))
      }
      const trainers = region.npcs.filter(n => n.role === 'trainer').slice(0, seg.trainers)
      for (const npc of trainers) {
        const foes = npc.teamSpec.map(s => createPokemonAtLevel(s.speciesId, s.level))
        const cap = softLevelCapForBadges(badges)
        lead = levelAfterBattle(lead, foes, { kind: 'npc', regionId: region.id, regionName: region.name, rewardGold: npc.rewardGold }, true, false, benchShareFor(badges), { softCap: cap }).pokemon
        partner = levelAfterBattle(partner, foes, { kind: 'npc', regionId: region.id, regionName: region.name, rewardGold: npc.rewardGold }, false, false, benchShareFor(badges), { softCap: cap }).pokemon
        gold += npc.rewardGold
      }
      if (seg.boss) {
        const boss = region.npcs.find(n => n.role === 'boss')!
        const foes = boss.teamSpec.map(s => createPokemonAtLevel(s.speciesId, s.level))
        const cap = softLevelCapForBadges(badges)
        lead = levelAfterBattle(lead, foes, { kind: 'boss', regionId: region.id, regionName: region.name, rewardGold: boss.rewardGold }, true, false, benchShareFor(badges), { softCap: cap }).pokemon
        partner = levelAfterBattle(partner, foes, { kind: 'boss', regionId: region.id, regionName: region.name, rewardGold: boss.rewardGold }, false, false, benchShareFor(badges), { softCap: cap }).pokemon
        gold += boss.rewardGold
        badges++
      }
      // Ortalama oyuncu kazancının ~%50'sini top/iksir/şekere harcar
      // (kalan %50 ile altın çağrısı yapabilir).
    }

    // 10 günlük ücretsiz çağrı (5 saat / 2.5 gün varsayımı değil, ortalama 2 günlük + kalan altın çağrıları)
    const spendableForGacha = gold * 0.6
    const goldPulls = Math.floor(spendableForGacha / GACHA_GOLD_COST)
    totalPulls = goldPulls + 2 // +2 ücretsiz günlük

    expect(lead.level).toBeGreaterThanOrEqual(16)
    expect(lead.level).toBeLessThanOrEqual(30)
    expect(partner.level).toBeLessThanOrEqual(lead.level)
    expect(goldPulls).toBeGreaterThanOrEqual(1)
    expect(totalPulls).toBeLessThanOrEqual(24)
    expect(badges).toBe(2)
  })

  it('görev tekrar önleme: ardışık arketip seçiminde çeşitlilik korunur', () => {
    const owners = WORLD_REGIONS.flatMap(r => r.npcs.map(n => n.id))
    let j = emptyJournal()
    const pickedArchetypes: string[] = []
    for (let step = 0; step < 18; step++) {
      const owner = owners[step % owners.length]
      j = { ...j, steps: j.steps + 6 }
      const offer = offerFor(j, owner, step % 2 === 0 ? 'day' : 'night', 3, 10)
      if (!offer) continue
      pickedArchetypes.push(questArchetype(offer.goals))
      j = accept(j, offer, 0, false)
      // Görevi tamamlandı say ve recentArchetypes'a işle
      j = {
        ...j,
        entries: {
          ...j.entries,
          [offer.id]: {
            ...j.entries[offer.id],
            credit: offer.goals.map(g => Array.from({ length: typeof g === 'string' ? 1 : g[1] }, (_, k) => String(k))),
          },
        },
      }
      j = finish(j, offer)
    }
    expect(pickedArchetypes.length).toBeGreaterThanOrEqual(6)
    expect(new Set(pickedArchetypes).size).toBeGreaterThanOrEqual(3)
  })

  it('istismar korumaları (anti-exploit) kapalıdır', () => {
    // 1. 0 rozetle üst kademe market eşyaları, salon lideri ve Apex Kulesi kilitlidir
    expect(bossChallengeGate(WORLD_REGIONS[0], [], []).unlocked).toBe(false)
    expect(isShopItemUnlocked('ultraball', 0)).toBe(false)
    expect(isShopItemUnlocked('evoCrystal', 0)).toBe(false)
    expect(isShopItemUnlocked('xpCandyL', 0)).toBe(false)
    expect(isShopItemUnlocked('xpCandyL', 3)).toBe(false)
    expect(isShopItemUnlocked('xpCandyL', 4)).toBe(true)
    expect(TOWER_MIN_BADGES).toBe(4)
    expect(SHOP_CATALOG.every(item => item.cost > 0)).toBe(true)

    // 2. Çağırma havuzunda rozet/seviye kilidi yoktur; 0 rozette tüm nadirlikler açıktır
    const earlyPool = buildGachaPool(0)
    const latePool = buildGachaPool(4)
    expect(earlyPool).toEqual(latePool)
    expect(earlyPool.some(m => m.rarity === 'Epic')).toBe(true)
    expect(earlyPool.some(m => m.rarity === 'Legendary')).toBe(true)

    // 3. Çağrılan Pokémon seviyesi rozet eşiğini aşamaz
    const summonLv = resolveSummonLevel(WORLD_REGIONS[2], [60, 60], 0)
    expect(summonLv).toBeLessThanOrEqual(softLevelCapForBadges(0))

    // 4. Rozet eşiğindeki Pokémon XP şekeri kullanamaz
    const cappedMon = createPokemonAtLevel('charmander', softLevelCapForBadges(0))
    expect(canUseXpCandy(cappedMon, 'xpCandyS', softLevelCapForBadges(0))).toBe(false)

    // 5. Salon lideri rövanşında drop %35'tir, Seviye Şekeri ve Özel Küre düşmez
    const bossRematch = getBattleDropTable('boss', { regionOrder: 6, rematch: true })
    const totalRematch = bossRematch.reduce((sum, e) => sum + e.chance, 0)
    expect(totalRematch).toBeLessThanOrEqual(REMATCH_DROP_MULTIPLIER)
    expect(bossRematch.some(e => e.item === 'xpCandyL')).toBe(false)
    expect(bossRematch.some(e => e.item === 'summonOrb')).toBe(false)

    // 6. Yenilgide kırık kalkan bedavaya dolmaz ve ceza bölgeye göre hissedilir
    const broken = { ...createPokemonAtLevel('charmander', 20), shield: 0, maxShield: 3, fainted: true, currentHp: 0 }
    const afterDefeat = recoverAfterDefeat(broken)
    expect(afterDefeat.fainted).toBe(false)
    expect(afterDefeat.shield).toBe(1)
    expect(afterDefeat.shield).toBeLessThan(afterDefeat.maxShield)
    expect(defeatPenalty(10000, 1)).toBe(250)
    expect(defeatPenalty(30000, 6)).toBe(2000)

    // 7. Reddedilen görev 36 adım boyunca geri gelmez
    let j = emptyJournal()
    const firstErrand = errands[0]
    j = decline(j, firstErrand)
    expect(j.declined[firstErrand.id]).toBe(36)

    // 8. 10'lu altın çağrısı tekli ×10'dan avantajlıdır
    expect(GACHA_GOLD_TEN_COST).toBeLessThan(GACHA_GOLD_COST * 10)
    expect(victory(emptyJournal(), 'verdant-meadow', {
      wild: true, caught: false, boss: false, shrine: false, species: 'caterpie', clean: true, team: false, noItems: true,
    }).steps).toBe(0)
  })

  it('v0.35 eski kayıt migrasyonu seviyeyi düşürmez ve 60+ pity değerini garantiye korur', () => {
    const mon = createPokemonAtLevel('charizard', 60, { isPlayerOwned: true })
    const rawSave = JSON.stringify({
      schemaVersion: SAVE_SCHEMA_VERSION,
      trainerName: 'EskiOyuncu',
      regionId: 'apex-sanctum',
      playerPos: { x: 10, y: 10 },
      party: [{ ...mon, xp: 500, nextLevelXp: 1000 }],
      pcBox: [],
      badges: ['meadow-badge', 'tidal-badge', 'tectonic-badge', 'inferno-badge'],
      defeatedNpcIds: [],
      inventory: INITIAL_INVENTORY,
      pokedex: { charizard: 'caught' },
      gacha: { pulls: 74, pity: 74 },
    })
    const { saved, blocked } = loadSavedRpg(rawSave)
    expect(blocked).toBe(false)
    expect(saved).not.toBeNull()
    expect(saved!.party[0].level).toBe(60)
    expect(saved!.party[0].nextLevelXp).toBe(xpNeededForLevel(60))
    expect(saved!.party[0].xp).toBe(Math.round(0.5 * xpNeededForLevel(60)))
    expect(saved!.gacha!.pity).toBe(GACHA_PITY_LIMIT - 1)
    expect(saved!.winStreak).toBe(0)
    expect(saved!.claimedMilestones).toEqual([])
    expect(normalizeGachaState({ pulls: 79, pity: 79 }).pity).toBe(59)
  })

  it('tam 6 bölge ana oyun akışında softlock olmadan 6 rozet alınır ve final Lv.58–78 bandında olur', () => {
    let lead = createPokemonAtLevel('charmander', 5, { isPlayerOwned: true })
    let partner = createPokemonAtLevel('pidgey', 5, { isPlayerOwned: true })
    const badges: string[] = []
    const defeated: string[] = []

    const wildPerRegion = [28, 34, 42, 46, 52, 60]
    for (let rIdx = 0; rIdx < WORLD_REGIONS.length; rIdx++) {
      const region = WORLD_REGIONS[rIdx]
      const [minLv, maxLv] = region.levelRange
      const cap = softLevelCapForBadges(badges.length)
      const share = benchShareFor(badges.length)

      for (let i = 0; i < wildPerRegion[rIdx]; i++) {
        const foeLv = minLv + (i % (maxLv - minLv + 1))
        const foe = createPokemonAtLevel(region.commonSpecies[i % region.commonSpecies.length], foeLv)
        lead = levelAfterBattle(lead, [foe], { kind: 'wild', regionId: region.id, regionName: region.name, rewardGold: 0 }, true, false, share, { softCap: cap, cleanVictory: true }).pokemon
        partner = levelAfterBattle(partner, [foe], { kind: 'wild', regionId: region.id, regionName: region.name, rewardGold: 0 }, false, false, share, { softCap: cap, cleanVictory: true }).pokemon
      }

      // Bölge eğitmenlerinin tamamını yen ve Salon Kilidinin açıldığını doğrula
      expect(bossChallengeGate(region, defeated, badges).unlocked).toBe(false)
      for (const npc of region.npcs.filter(n => n.role === 'trainer')) {
        const foes = npc.teamSpec.map(s => createPokemonAtLevel(s.speciesId, s.level))
        lead = levelAfterBattle(lead, foes, { kind: 'npc', regionId: region.id, regionName: region.name, rewardGold: npc.rewardGold }, true, false, share, { softCap: cap, cleanVictory: true }).pokemon
        partner = levelAfterBattle(partner, foes, { kind: 'npc', regionId: region.id, regionName: region.name, rewardGold: npc.rewardGold }, false, false, share, { softCap: cap, cleanVictory: true }).pokemon
        defeated.push(npc.id)
      }
      expect(bossChallengeGate(region, defeated, badges).unlocked).toBe(true)

      const boss = region.npcs.find(n => n.role === 'boss')!
      const bossFoes = boss.teamSpec.map(s => createPokemonAtLevel(s.speciesId, s.level))
      lead = levelAfterBattle(lead, bossFoes, { kind: 'boss', regionId: region.id, regionName: region.name, rewardGold: boss.rewardGold }, true, false, share, { softCap: cap }).pokemon
      partner = levelAfterBattle(partner, bossFoes, { kind: 'boss', regionId: region.id, regionName: region.name, rewardGold: boss.rewardGold }, false, false, share, { softCap: cap }).pokemon
      badges.push(region.badgeId)
    }

    expect(badges).toHaveLength(6)
    expect(lead.level).toBeGreaterThanOrEqual(58)
    expect(lead.level).toBeLessThanOrEqual(78)
    expect(partner.level).toBeLessThanOrEqual(lead.level)
  })
})
