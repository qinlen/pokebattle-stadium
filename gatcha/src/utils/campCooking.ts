export type BerryId = 'oran' | 'sitrus' | 'lum' | 'ember' | 'astral' | 'golden'

export type BerryPouch = Record<BerryId, number>

export interface BerryDefinition {
  id: BerryId
  name: string
  flavor: string
  color: string
  regionHint: string
}

export const BERRY_DEFS: readonly BerryDefinition[] = [
  { id: 'oran', name: 'Oran Meyvesi', flavor: 'Tatlı-ekşi orman meyvesi', color: '#3b82f6', regionHint: 'Verdant Meadow · Azure Coast' },
  { id: 'sitrus', name: 'Sitrus Meyvesi', flavor: 'Ferahlatıcı altın narenciye', color: '#eab308', regionHint: 'Meadow · Coast · Caldera' },
  { id: 'lum', name: 'Lum Meyvesi', flavor: 'Zihin açan zümrüt meyve', color: '#22c55e', regionHint: 'Mines · Caldera · Aether' },
  { id: 'ember', name: 'Volkan Biberi', flavor: 'Köz aromalı acı meyve', color: '#ef4444', regionHint: 'Crimson Magma Caldera' },
  { id: 'astral', name: 'Astral Dut', flavor: 'Yıldız ışıklı gece meyvesi', color: '#a855f7', regionHint: 'Aether Astral Ruins' },
  { id: 'golden', name: 'Altın Meyve', flavor: 'Zirve bulutlarının nadir meyvesi', color: '#f59e0b', regionHint: 'Apex Sky Sanctum' },
] as const

export type CampBuffId = 'catch-aroma' | 'swift-broth' | 'ember-curry' | 'starlight-sweet' | 'apex-feast'

export interface CampRecipe {
  id: CampBuffId
  name: string
  subtitle: string
  description: string
  ingredients: Partial<Record<BerryId, number>>
  charges: number
  catchBonus: number
  speedStage: number
  offenseStage: number
  bonusShield: number
  shinyMultiplier: number
}

export const CAMP_RECIPES: readonly CampRecipe[] = [
  {
    id: 'catch-aroma',
    name: 'Sıcak Oran Yahnisi',
    subtitle: 'Yakalama Kokusu',
    description: 'Sonraki 2 vahşi savaşta Poké Ball yakalama şansı +%18 artar.',
    ingredients: { oran: 1, sitrus: 1 },
    charges: 2,
    catchBonus: 0.18,
    speedStage: 0,
    offenseStage: 0,
    bonusShield: 0,
    shinyMultiplier: 1,
  },
  {
    id: 'swift-broth',
    name: 'Narenciye Çeviklik Çorbası',
    subtitle: 'Çevik Başlangıç',
    description: 'Sonraki 2 savaşta ilk Pokémon +1 Hız kademesiyle sahaya çıkar.',
    ingredients: { sitrus: 1, lum: 1 },
    charges: 2,
    catchBonus: 0,
    speedStage: 1,
    offenseStage: 0,
    bonusShield: 0,
    shinyMultiplier: 1,
  },
  {
    id: 'ember-curry',
    name: 'Köz Biberli Volkan Körisi',
    subtitle: 'Ateşli Duruş',
    description: 'Sonraki savaşta ilk Pokémon +1 Saldırı ve +1 Özel Saldırı ile başlar.',
    ingredients: { ember: 1, sitrus: 1 },
    charges: 1,
    catchBonus: 0,
    speedStage: 0,
    offenseStage: 1,
    bonusShield: 0,
    shinyMultiplier: 1,
  },
  {
    id: 'starlight-sweet',
    name: 'Yıldız Işığı Tatlısı',
    subtitle: 'Parıltı Cazibesi',
    description: 'Sonraki 3 vahşi karşılaşmada Shiny şansı ×3 katına çıkar.',
    ingredients: { astral: 1, lum: 1 },
    charges: 3,
    catchBonus: 0.08,
    speedStage: 0,
    offenseStage: 0,
    bonusShield: 0,
    shinyMultiplier: 3,
  },
  {
    id: 'apex-feast',
    name: 'Zirve Altın Ziyafeti',
    subtitle: 'Şampiyon Morali',
    description: 'Sonraki 2 savaşta +1 Kalkan, +1 Hız ve +%15 yakalama şansı verir.',
    ingredients: { golden: 1, lum: 1 },
    charges: 2,
    catchBonus: 0.15,
    speedStage: 1,
    offenseStage: 0,
    bonusShield: 1,
    shinyMultiplier: 2,
  },
] as const

export interface ActiveCampBuff {
  recipeId: CampBuffId
  remainingBattles: number
}

export const EMPTY_BERRY_POUCH: BerryPouch = {
  oran: 0,
  sitrus: 0,
  lum: 0,
  ember: 0,
  astral: 0,
  golden: 0,
}

export function restoreBerryPouch(raw: unknown): BerryPouch {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ...EMPTY_BERRY_POUCH }
  const source = raw as Partial<Record<BerryId, unknown>>
  const out: BerryPouch = { ...EMPTY_BERRY_POUCH }
  for (const def of BERRY_DEFS) {
    const val = source[def.id]
    if (typeof val === 'number' && Number.isSafeInteger(val) && val > 0) {
      out[def.id] = Math.min(99, val)
    }
  }
  return out
}

export function addBerry(pouch: BerryPouch, id: BerryId, amount = 1): BerryPouch {
  return { ...pouch, [id]: Math.min(99, (pouch[id] ?? 0) + Math.max(0, amount)) }
}

export function totalBerries(pouch: BerryPouch): number {
  return BERRY_DEFS.reduce((sum, def) => sum + (pouch[def.id] ?? 0), 0)
}

export function recipeById(id: CampBuffId): CampRecipe | undefined {
  return CAMP_RECIPES.find(r => r.id === id)
}

export function canCookRecipe(pouch: BerryPouch, recipe: CampRecipe): boolean {
  for (const [id, need] of Object.entries(recipe.ingredients) as [BerryId, number][]) {
    if ((pouch[id] ?? 0) < need) return false
  }
  return true
}

export function cookRecipe(
  pouch: BerryPouch,
  recipeId: CampBuffId,
): { pouch: BerryPouch; buff: ActiveCampBuff; recipe: CampRecipe } | null {
  const recipe = recipeById(recipeId)
  if (!recipe || !canCookRecipe(pouch, recipe)) return null
  const next = { ...pouch }
  for (const [id, need] of Object.entries(recipe.ingredients) as [BerryId, number][]) {
    next[id] = Math.max(0, (next[id] ?? 0) - need)
  }
  return {
    pouch: next,
    buff: { recipeId: recipe.id, remainingBattles: recipe.charges },
    recipe,
  }
}

export function restoreCampBuff(raw: unknown): ActiveCampBuff | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const candidate = raw as Partial<ActiveCampBuff>
  if (!candidate.recipeId || !recipeById(candidate.recipeId)) return null
  if (!Number.isSafeInteger(candidate.remainingBattles) || candidate.remainingBattles! <= 0) return null
  return {
    recipeId: candidate.recipeId,
    remainingBattles: Math.min(5, candidate.remainingBattles!),
  }
}

export function consumeCampBuff(buff: ActiveCampBuff | null): ActiveCampBuff | null {
  if (!buff || buff.remainingBattles <= 1) return null
  return { ...buff, remainingBattles: buff.remainingBattles - 1 }
}

export function berryDefById(id: BerryId): BerryDefinition {
  return BERRY_DEFS.find(b => b.id === id) ?? BERRY_DEFS[0]
}
