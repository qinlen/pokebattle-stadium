import type { AppLanguage } from '../services/authService'
import { SHINY_ODDS, SHRINE_SHINY_ODDS } from '../data/encounters'
import { fishingShinyChance, fishingTierForChain, type ReelGrade } from './fishingChain'

export interface GoldBonusPart {
  id: string
  label: string
  amount: number
}

export interface GoldBreakdownInput {
  baseGold: number
  otherBonuses?: readonly GoldBonusPart[]
  eventMultiplier?: number
}

export interface GoldEventBreakdown {
  base: number
  otherBonuses: GoldBonusPart[]
  otherBonusTotal: number
  preEventTotal: number
  eventMultiplier: number
  eventBonus: number
  total: number
  hasEventBonus: boolean
}

export interface ShinyModifier {
  id: string
  label: string
  multiplier: number
}

export interface ShinyOddsInput {
  baseDenominator: number
  modifiers?: readonly ShinyModifier[]
  maxProbability?: number
}

export interface ShinyOddsBreakdown {
  baseDenominator: number
  baseProbability: number
  activeModifiers: ShinyModifier[]
  rawMultiplier: number
  effectiveMultiplier: number
  effectiveProbability: number
  effectiveDenominator: number
  capped: boolean
  isBoosted: boolean
  twoRoll?: boolean
  capDenominator?: number
  eventMultiplier?: number
}

export interface FishingShinyOddsInput {
  nextChain: number
  grade?: ReelGrade
  eventMultiplier?: number
  campShinyMultiplier?: number
  hasShinyCharm?: boolean
  forceShiny?: boolean
  lang?: AppLanguage
}

export interface ResolveWildShinyOddsInput {
  isShrine: boolean
  hasSource: boolean
  hasSavedIndividual: boolean
  forceShiny: boolean
  eventMultiplier?: number
  campShinyMultiplier?: number
  hasShinyCharm?: boolean
  lang?: AppLanguage
}

function safeNonNegInt(value: number | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return 0
  return Math.round(value)
}

function safeMultiplier(value: number | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 1) return 1
  return value
}

function formatInt(value: number, lang: AppLanguage): string {
  return Math.round(value).toLocaleString(lang === 'en' ? 'en-US' : 'tr-TR')
}

function formatMultNumber(value: number, lang: AppLanguage): string {
  const rounded = Number(value.toFixed(2))
  return rounded.toLocaleString(lang === 'en' ? 'en-US' : 'tr-TR', { maximumFractionDigits: 2 })
}

/**
 * Altın kazancını temel kazanç, diğer savaş bonusları, canlı etkinlik ek katkısı ve toplam olarak ayırır.
 * Oyun mekaniğindeki `total = (base + otherBonusTotal) * eventMultiplier` kuralını korur.
 */
export function calculateGoldEventBreakdown(input: GoldBreakdownInput): GoldEventBreakdown {
  const base = safeNonNegInt(input.baseGold)
  const otherBonuses: GoldBonusPart[] = []
  let otherBonusTotal = 0
  for (const part of input.otherBonuses ?? []) {
    const amount = safeNonNegInt(part.amount)
    if (amount <= 0) continue
    otherBonuses.push({ id: part.id, label: part.label, amount })
    otherBonusTotal += amount
  }
  const preEventTotal = base + otherBonusTotal
  const eventMultiplier = safeMultiplier(input.eventMultiplier)
  const total = Math.round(preEventTotal * eventMultiplier)
  const eventBonus = Math.max(0, total - preEventTotal)
  return {
    base,
    otherBonuses,
    otherBonusTotal,
    preEventTotal,
    eventMultiplier,
    eventBonus,
    total,
    hasEventBonus: eventMultiplier > 1 && eventBonus > 0,
  }
}

/**
 * Yalnızca nihai toplam altın ve etkinlik çarpanı bilinen eski çağrılar için geriye dönük ayrım üretir.
 */
export function deriveGoldBreakdownFromTotal(totalGold: number, eventMultiplier = 1): GoldEventBreakdown {
  const total = safeNonNegInt(totalGold)
  const mult = safeMultiplier(eventMultiplier)
  if (total <= 0) {
    return calculateGoldEventBreakdown({ baseGold: 0, eventMultiplier: mult })
  }
  const preEventTotal = mult > 1 ? Math.round(total / mult) : total
  const eventBonus = Math.max(0, total - preEventTotal)
  return {
    base: preEventTotal,
    otherBonuses: [],
    otherBonusTotal: 0,
    preEventTotal,
    eventMultiplier: mult,
    eventBonus,
    total,
    hasEventBonus: mult > 1 && eventBonus > 0,
  }
}

/**
 * Birden fazla altın kaynağını (örn. savaş altını + altın kesesi + nöbet altını) tek tutarlı özette birleştirir.
 */
export function aggregateGoldBreakdowns(
  parts: readonly (GoldEventBreakdown | null | undefined)[],
): GoldEventBreakdown {
  let base = 0
  let otherBonusTotal = 0
  let preEventTotal = 0
  let eventBonus = 0
  let total = 0
  let eventMultiplier = 1
  const merged = new Map<string, GoldBonusPart>()

  for (const part of parts) {
    if (!part) continue
    base += part.base
    otherBonusTotal += part.otherBonusTotal
    preEventTotal += part.preEventTotal
    eventBonus += part.eventBonus
    total += part.total
    if (part.eventMultiplier > eventMultiplier) eventMultiplier = part.eventMultiplier
    for (const bonus of part.otherBonuses) {
      const existing = merged.get(bonus.id)
      if (existing) existing.amount += bonus.amount
      else merged.set(bonus.id, { ...bonus })
    }
  }

  return {
    base,
    otherBonuses: Array.from(merged.values()),
    otherBonusTotal,
    preEventTotal,
    eventMultiplier,
    eventBonus,
    total,
    hasEventBonus: eventMultiplier > 1 && eventBonus > 0,
  }
}

/**
 * Ödül çipi alt satırı için kısa ve anlaşılır altın kırılımı üretir.
 * Örn: `20 temel + 20 etkinlik (×2)` veya `100 temel + 20 bonus + 120 etkinlik (×2)`.
 */
export function formatGoldBreakdownSublabel(breakdown: GoldEventBreakdown, lang: AppLanguage = 'tr'): string {
  if (breakdown.total <= 0) return ''
  if (!breakdown.hasEventBonus && breakdown.otherBonusTotal <= 0) return ''

  const en = lang === 'en'
  const parts: string[] = []

  if (breakdown.base > 0) {
    parts.push(`${formatInt(breakdown.base, lang)} ${en ? 'base' : 'temel'}`)
  }
  if (breakdown.otherBonusTotal > 0) {
    const label = breakdown.otherBonuses.length === 1
      ? breakdown.otherBonuses[0].label
      : (en ? 'bonus' : 'bonus')
    parts.push(`${formatInt(breakdown.otherBonusTotal, lang)} ${label}`)
  }
  if (breakdown.hasEventBonus) {
    parts.push(
      `${formatInt(breakdown.eventBonus, lang)} ${en ? 'event' : 'etkinlik'} (×${formatMultNumber(breakdown.eventMultiplier, lang)})`,
    )
  }
  return parts.join(' + ')
}

/**
 * Savaş özeti veya bilgi şeridi için etkinlik katkısının toplama dahil olduğunu açıkça belirten tam satır.
 * Örn: `Altın etkinliği ×2 toplama dahil: 20 temel + 20 etkinlik = +40 G`
 */
export function formatGoldEventSummaryLine(breakdown: GoldEventBreakdown, lang: AppLanguage = 'tr'): string | null {
  if (!breakdown.hasEventBonus) return null
  const en = lang === 'en'
  const multStr = formatMultNumber(breakdown.eventMultiplier, lang)
  const parts: string[] = []

  if (breakdown.base > 0) {
    parts.push(`${formatInt(breakdown.base, lang)} ${en ? 'base' : 'temel'}`)
  }
  for (const bonus of breakdown.otherBonuses) {
    parts.push(`${formatInt(bonus.amount, lang)} ${bonus.label}`)
  }
  parts.push(`${formatInt(breakdown.eventBonus, lang)} ${en ? 'event' : 'etkinlik'}`)

  const totalText = `+${formatInt(breakdown.total, lang)} G`
  return en
    ? `Gold event ×${multStr} included: ${parts.join(' + ')} = ${totalText}`
    : `Altın etkinliği ×${multStr} toplama dahil: ${parts.join(' + ')} = ${totalText}`
}

/**
 * Temel Shiny oranını ve aktif geçerli çarpanları birleştirerek gerçek karşılaşma olasılığını hesaplar.
 * Üst sınır (örn. balıkçılıkta 1/64) varsa bunu hem olasılıkta hem etkin çarpanda doğru yansıtır.
 */
export function calculateShinyOddsBreakdown(input: ShinyOddsInput): ShinyOddsBreakdown {
  const baseDenominator = Number.isFinite(input.baseDenominator) && input.baseDenominator >= 1
    ? input.baseDenominator
    : 4096
  const baseProbability = 1 / baseDenominator
  const maxProbability = typeof input.maxProbability === 'number' && Number.isFinite(input.maxProbability)
    ? Math.max(baseProbability, Math.min(1, input.maxProbability))
    : 1

  const activeModifiers: ShinyModifier[] = []
  let rawMultiplier = 1
  for (const mod of input.modifiers ?? []) {
    if (typeof mod.multiplier !== 'number' || !Number.isFinite(mod.multiplier) || mod.multiplier <= 1) continue
    activeModifiers.push({ id: mod.id, label: mod.label, multiplier: mod.multiplier })
    rawMultiplier *= mod.multiplier
  }

  const uncappedProbability = rawMultiplier / baseDenominator
  const capped = uncappedProbability > maxProbability + 1e-12
  const effectiveProbability = Math.min(maxProbability, uncappedProbability)
  const effectiveDenominator = 1 / effectiveProbability
  const effectiveMultiplier = effectiveProbability / baseProbability

  return {
    baseDenominator,
    baseProbability,
    activeModifiers,
    rawMultiplier,
    effectiveMultiplier,
    effectiveProbability,
    effectiveDenominator,
    capped,
    isBoosted: effectiveProbability > baseProbability + 1e-12,
    ...(capped ? { capDenominator: 1 / maxProbability } : {}),
  }
}

/**
 * Balıkçılıkta gerçek iki bağımsız zar mekaniğini (`rollWildIndividual` + `rollFishingShiny`) yansıtır:
 * - Baz (`baseProbability`): aynı sonraki zincir, kamp, tılsım ve çekiş kalitesindeki **etkinliksiz** (`eventMultiplier = 1`) iki-zar toplamıdır.
 * - Güncel (`effectiveProbability`): aynı bağlamda etkin `eventMultiplier` uygulanan iki-zar toplamıdır (`pWild + (1 - pWild) * pFish`).
 * - `effectiveMultiplier = effectiveProbability / baseProbability` yalnızca etkinliğin bu bağlamdaki gerçek çarpan etkisini ölçer;
 *   etkinlik yokken `1`, etkinlik ×2 iken (sınıra çarpmadıkça) yaklaşık `2` olur.
 * - QA `forceShiny` garantisi etkinse rastgele oran yerine `null` döner.
 */
export function calculateFishingShinyOddsBreakdown(input: FishingShinyOddsInput): ShinyOddsBreakdown | null {
  if (input.forceShiny) return null
  const en = input.lang === 'en'
  const safeNextChain = Number.isFinite(input.nextChain) ? Math.max(0, Math.floor(input.nextChain)) : 0
  const grade: ReelGrade = input.grade === 'perfect' ? 'perfect' : 'good'
  const eventMult = safeMultiplier(input.eventMultiplier)
  const campMult = safeMultiplier(input.campShinyMultiplier)
  const charmMult = input.hasShinyCharm ? 2 : 1
  const tier = fishingTierForChain(safeNextChain)
  const gradeBoost = grade === 'perfect' ? 1.5 : 1

  const contextFishMult = campMult * charmMult
  const pWildBase = 1 / SHINY_ODDS
  const pFishBase = fishingShinyChance(safeNextChain, grade, contextFishMult)
  const baseProbability = pWildBase + (1 - pWildBase) * pFishBase
  const baseDenominator = 1 / baseProbability

  const pWild = Math.min(1, eventMult / SHINY_ODDS)
  const combinedFishMult = eventMult * contextFishMult
  const pFish = fishingShinyChance(safeNextChain, grade, combinedFishMult)
  const uncappedFish = (tier.shinyMultiplier * gradeBoost * combinedFishMult) / SHINY_ODDS
  const capped = uncappedFish > (1 / 64) + 1e-12

  const effectiveProbability = pWild + (1 - pWild) * pFish
  const effectiveDenominator = 1 / effectiveProbability
  const effectiveMultiplier = effectiveProbability / baseProbability

  const activeModifiers: ShinyModifier[] = []
  if (eventMult > 1) {
    activeModifiers.push({ id: 'event', label: en ? 'Event' : 'Etkinlik', multiplier: eventMult })
  }
  if (tier.shinyMultiplier > 1) {
    activeModifiers.push({
      id: 'fishingChain',
      label: en ? `Chain ×${safeNextChain} (${tier.label})` : `Zincir ×${safeNextChain} (${tier.label})`,
      multiplier: tier.shinyMultiplier,
    })
  }
  if (grade === 'perfect') {
    activeModifiers.push({
      id: 'fishingPerfect',
      label: en ? 'Perfect reel' : 'Mükemmel çekiş',
      multiplier: 1.5,
    })
  }
  if (campMult > 1) {
    activeModifiers.push({ id: 'camp', label: en ? 'Camp' : 'Kamp', multiplier: campMult })
  }
  if (charmMult > 1) {
    activeModifiers.push({ id: 'charm', label: en ? 'Shiny Charm' : 'Shiny Tılsımı', multiplier: 2 })
  }

  return {
    baseDenominator,
    baseProbability,
    activeModifiers,
    rawMultiplier: eventMult,
    effectiveMultiplier,
    effectiveProbability,
    effectiveDenominator,
    capped,
    isBoosted: effectiveProbability > baseProbability + 1e-12,
    twoRoll: true,
    eventMultiplier: eventMult,
    ...(capped ? { capDenominator: 64 } : {}),
  }
}

/**
 * `triggerWildEncounter` dallarıyla birebir eşleşen Shiny olasılık çözümleyici:
 * - QA `forceShiny` garantisinde `null` döner (rastgele oran sunulmaz).
 * - Önceden üretilmiş (`savedIndividual`) bireylerde mevcut çarpanları geçmiş roll gibi sunmaz (`null` döner).
 * - `source` dalında yeni roll her zaman `isShrine = false` (`SHINY_ODDS`) kullanır; yalnız `!source` dalında `isShrine` geçerlidir.
 */
export function resolveWildEncounterShinyOdds(input: ResolveWildShinyOddsInput): ShinyOddsBreakdown | null {
  if (input.forceShiny) return null
  if (input.hasSource && input.hasSavedIndividual) return null
  const en = input.lang === 'en'
  const effectiveIsShrine = !input.hasSource && input.isShrine
  return calculateShinyOddsBreakdown({
    baseDenominator: effectiveIsShrine ? SHRINE_SHINY_ODDS : SHINY_ODDS,
    modifiers: [
      { id: 'event', label: en ? 'Event' : 'Etkinlik', multiplier: safeMultiplier(input.eventMultiplier) },
      { id: 'camp', label: en ? 'Camp' : 'Kamp', multiplier: safeMultiplier(input.campShinyMultiplier) },
      { id: 'charm', label: en ? 'Shiny Charm' : 'Shiny Tılsımı', multiplier: input.hasShinyCharm ? 2 : 1 },
    ],
  })
}

export function formatShinyRatio(denominator: number, lang: AppLanguage = 'tr'): string {
  if (!Number.isFinite(denominator) || denominator <= 1) return '1/1'
  if (denominator < 10 && Math.abs(denominator - Math.round(denominator)) > 0.05) {
    const formatted = Number(denominator.toFixed(1)).toLocaleString(lang === 'en' ? 'en-US' : 'tr-TR', { maximumFractionDigits: 1 })
    return `1/${formatted}`
  }
  return `1/${Math.round(denominator)}`
}

export function formatShinyPercent(probability: number, lang: AppLanguage = 'tr'): string {
  const pct = Math.max(0, Math.min(100, probability * 100))
  const decimals = pct >= 10 ? 1 : pct >= 1 ? 2 : pct >= 0.1 ? 2 : 3
  const formatted = Number(pct.toFixed(decimals)).toLocaleString(lang === 'en' ? 'en-US' : 'tr-TR', {
    maximumFractionDigits: decimals,
  })
  return lang === 'en' ? `${formatted}%` : `%${formatted}`
}

export function formatShinyModifierTags(breakdown: ShinyOddsBreakdown, lang: AppLanguage = 'tr'): string {
  if (!breakdown.activeModifiers.length) return ''
  return breakdown.activeModifiers
    .map(m => `${m.label} ×${formatMultNumber(m.multiplier, lang)}`)
    .join(' · ')
}

export function formatShinyCompactRatio(breakdown: ShinyOddsBreakdown, lang: AppLanguage = 'tr'): string {
  const baseRatio = formatShinyRatio(breakdown.baseDenominator, lang)
  const effRatio = formatShinyRatio(breakdown.effectiveDenominator, lang)
  const effPct = formatShinyPercent(breakdown.effectiveProbability, lang)
  if (!breakdown.isBoosted) return `${baseRatio} (${effPct})`
  return `${baseRatio} → ${effRatio} (${effPct})`
}

/**
 * Shiny karşılaşma olasılığını temel -> güncel şans olarak ve garanti olmadığı vurgusuyla özetler.
 */
export function formatShinyOddsSummary(breakdown: ShinyOddsBreakdown, lang: AppLanguage = 'tr'): string {
  const en = lang === 'en'
  const ratioText = formatShinyCompactRatio(breakdown, lang)
  const mods = formatShinyModifierTags(breakdown, lang)
  const twoRollNote = breakdown.twoRoll
    ? (en ? ' · two-roll (wild + fishing)' : ' · çift zar (vahşi + olta)')
    : ''
  const capTarget = formatShinyRatio(breakdown.capDenominator ?? breakdown.effectiveDenominator, lang)
  const capNote = breakdown.capped
    ? (breakdown.twoRoll
      ? (en ? ` · fishing roll capped at ${capTarget}` : ` · olta zarı üst sınırı ${capTarget}`)
      : (en ? ` · capped at ${capTarget}` : ` · üst sınır ${capTarget}`))
    : ''
  const chanceNote = en ? 'chance-based, not guaranteed' : 'şansa bağlı, garanti değil'

  if (!breakdown.isBoosted && !breakdown.twoRoll && !mods && !breakdown.capped) {
    return en
      ? `Shiny encounter chance: ${ratioText} (${chanceNote})`
      : `Shiny karşılaşma şansı: ${ratioText} (${chanceNote})`
  }
  return en
    ? `Shiny encounter chance: ${ratioText}${twoRollNote}${mods ? ` · ${mods}` : ''}${capNote} (${chanceNote})`
    : `Shiny karşılaşma şansı: ${ratioText}${twoRollNote}${mods ? ` · ${mods}` : ''}${capNote} (${chanceNote})`
}
