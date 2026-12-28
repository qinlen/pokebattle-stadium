import { useEventRates } from '../services/useLiveBulletin'
import { useI18n } from '../i18n'
import shrineScene from '../assets/maps/summon-shrine.webp'
import { Altar } from './AdventureArt'
import { ItemIcon } from './ItemIcon'
import React, { useState } from 'react'
import type { DailySummonStatus } from '../hooks/useDailySummon'
import { Check, Clock3, Combine, History, Sparkles, X } from 'lucide-react'
import { typeNames } from '../data/typeChart'
import type { PokemonInstance, PokemonType } from '../types/battle'
import {
  GACHA_PITY_LIMIT,
  GACHA_CRYSTAL_COST,
  GACHA_ORB_COST,
  gachaCost,
  gachaGoldPrice,
  adjustedPool, rarityOdds,
  rarityStyle,
  threadFill,
  type GachaState,
} from '../utils/gacha'
import { CRYSTAL_SHINY_ODDS, ORB_SHINY_ODDS, SHINY_ODDS } from '../data/encounters'
import { buildGachaPool, speciesTier, type SummonPull, type SummonResult } from '../utils/gachaPool'
import { canReceive, PARTY_LIMIT } from '../utils/roster'
import { SUMMON_SHARDS_PER_ORB, canCraftSummonOrb, maxCraftableOrbs } from '../utils/summonShards'
import { SummonReveal, SummonSummary } from './SummonReveal'
import { SummonOdds } from './SummonOdds'
import { SummonHistoryModal } from './SummonHistoryModal'
import type { GachaHistoryEntry } from '../utils/gachaHistory'
import type { SaveSlotNumber } from '../services/cloudSave'
import { IndividualOdds } from './RarityBadge'
import { IndividualSummary } from './IndividualSummary'
import { SummonFocus } from './SummonFocus'
import './SummonModal.css'
import { PokemonSprite } from './PokemonSprite'

interface SummonModalProps {
  open: boolean
  dailySummon: DailySummonStatus
  crystals: number
  gold: number
  summonShards?: number
  summonOrbs?: number
  gacha: GachaState
  gachaHistory?: GachaHistoryEntry[]
  cloudSignedIn?: boolean
  activeSlot?: SaveSlotNumber
  poolSize: number
  lastResult: SummonResult | null
  party: PokemonInstance[]
  pcBox: PokemonInstance[]
  onInspect: (uid: string) => void
  onPull: SummonPull
  onCraftOrb?: (amount?: number) => void
  onPinType: (type: PokemonType | null) => void
  onClose: () => void
}

export const SummonModal: React.FC<SummonModalProps> = ({
  open,
  dailySummon,
  crystals,
  gold,
  summonShards = 0,
  summonOrbs = 0,
  gacha,
  gachaHistory = [],
  cloudSignedIn = false,
  activeSlot = 1,
  poolSize,
  lastResult,
  party,
  pcBox,
  onInspect,
  onPull,
  onCraftOrb,
  onPinType,
  onClose,
}) => {
  const { shiny, boosts } = useEventRates()
  const { lang, t, typeName, formatNumber } = useI18n()
  const { available, pending, next, failed } = dailySummon
  const [banner, setBanner] = useState<'daily' | 'gold' | 'crystal' | 'orb'>(() => available || !next ? 'daily' : 'gold')
  const [count, setCount] = useState<1 | 10>(1)
  const [batch, setBatch] = useState<{ results: SummonResult[]; trial: boolean }>()
  const [index, setIndex] = useState(-1)
  const [showResult, setShowResult] = useState(false)
  const [showOdds, setShowOdds] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [claimError, setClaimError] = useState(false)
  const pulling = React.useRef(false)
  const content = React.useRef<HTMLDivElement>(null)
  React.useLayoutEffect(() => {
    if (index === -1) content.current?.scrollTo(0, 0)
  }, [index, showOdds, banner])
  if (!open) return null

  const daily = banner === 'daily'
  const orb = banner === 'orb'
  const payment = orb ? 'orb' : banner === 'crystal' ? 'crystal' : 'gold'
  const revealSource: 'gold' | 'crystal' = payment === 'gold' ? 'gold' : 'crystal'
  const special = payment !== 'gold'
  const amount = daily ? 1 : count
  const revealing = index >= 0
  const current = batch?.results[index]
  const trialPity = gacha.trialPity ?? 0
  const guarantee = gacha.pity + 1 >= GACHA_PITY_LIMIT
  const preview = batch?.trial ? batch.results[batch.results.length - 1] : undefined
  const inParty = party.find(m => m.uid === lastResult?.mon.uid)
  const pcIndex = !inParty && lastResult ? pcBox.findIndex(m => m.uid === lastResult.mon.uid) : -1
  const individual = preview?.mon ?? inParty ?? pcBox[pcIndex]
  const style = rarityStyle(individual && speciesTier(individual.speciesId))
  const cost = gachaCost({ evoCrystal: crystals, gold, summonOrb: summonOrbs }, payment, amount)
  const price = orb
    ? `${amount * GACHA_ORB_COST} ${t('summon.unitOrb')}`
    : payment === 'crystal'
      ? `${amount * GACHA_CRYSTAL_COST} ${t('summon.unitCrystal')}`
      : `${formatNumber(gachaGoldPrice(amount))} ${t('summon.unitGold')}`
  const odds = rarityOdds(payment, adjustedPool(buildGachaPool(), boosts))
  const legendaryChance = odds.find(row => row.rarity === 'Legendary')?.percent.toFixed(2).replace(/\.00$/, '') ?? 0
  const epicChance = odds.find(row => row.rarity === 'Epic')?.percent.toFixed(2).replace(/\.00$/, '') ?? 0
  const shinyOdds = (orb ? ORB_SHINY_ODDS : payment === 'crystal' ? CRYSTAL_SHINY_ODDS : SHINY_ODDS) / shiny
  const craftable = maxCraftableOrbs(summonShards)
  const shardFill = Math.min(100, Math.round((summonShards / SUMMON_SHARDS_PER_ORB) * 100))
  const orbReady = canCraftSummonOrb(summonShards) || summonOrbs > 0
  const noSpace = cloudSignedIn && !canReceive(party.length, pcBox.length, amount)

  const pull = async (trial: boolean) => {
    if (pulling.current || pending || revealing || (!trial && (daily ? !available : !cost))) return
    pulling.current = true
    let results
    try {
      results = await onPull(payment, trial, amount, daily && !trial)
    } finally {
      pulling.current = false
    }
    if (!results) { setClaimError(daily && !trial); return }
    setClaimError(false)
    setShowResult(true)
    setBatch({ results, trial })
    setIndex(0)
  }

  return <div role="dialog" aria-modal="true" aria-label={t('summon.ariaDialog')} className="summon-overlay" onClick={onClose}>
    <div className="summon-hall" data-mode={banner} data-odds={showOdds} onClick={e => e.stopPropagation()}>
      <header className="summon-header">
        <h3><Altar gold={!special} size={38} />{t('summon.title')}</h3>
        <div className="summon-wallet">
          <span title={t('summon.walletGold')}><ItemIcon item="gold" />{formatNumber(gold)}<span className="sr-only"> {t('summon.unitGold')}</span></span>
          <span title={t('summon.walletCrystal')}><ItemIcon item="evoCrystal" />{crystals}<span className="sr-only"> {t('summon.unitCrystal')}</span></span>
          <span title={t('summon.walletShard')} data-wallet-shard={summonShards}><ItemIcon item="summonShard" />{summonShards}<span className="sr-only"> {t('summon.unitShard')}</span></span>
          <span title={t('summon.walletOrb')} data-wallet-orb={summonOrbs}><ItemIcon item="summonOrb" />{summonOrbs}<span className="sr-only"> {t('summon.unitOrb')}</span></span>
        </div>
        <button
          type="button"
          data-summon-history-btn
          className="summon-history-btn"
          disabled={pending}
          onClick={() => setHistoryOpen(true)}
          title={t('summon.historyTitle')}
        >
          <History size={15} aria-hidden="true" />
          <span>{t('summon.historyBtn')}</span>
          {(gacha.pulls > 0 || gachaHistory.length > 0) && (
            <b>{Math.max(gacha.pulls, gachaHistory.length)}</b>
          )}
        </button>
        <button data-back type="button" aria-label={t('common.close')} className="summon-close" disabled={pending} onClick={onClose}><X size={18}/></button>
      </header>
      {batch && current && <SummonReveal key={index} source={revealSource} variant={banner === 'daily' ? 'emerald' : orb ? 'orb' : undefined} mon={current.mon} trial={batch.trial} position={index + 1}
        onSkip={batch.results.length > 1 ? () => setIndex(batch.results.length) : undefined}
        onDone={() => setIndex(active => active !== index ? active : batch.results.length === 1 ? -1 : index + 1)} />}
      {batch && index === batch.results.length &&
        <SummonSummary results={batch.results} trial={batch.trial} onInspect={onInspect} onDone={() => setIndex(-1)} />}
      <div className="summon-pages">
        {[t('summon.tabSummon'), t('summon.tabOdds')].map((label, i) => <button key={i} type="button" aria-pressed={showOdds === !!i}
          onClick={() => setShowOdds(!!i)}>{label}</button>)}
      </div>
      <div ref={content} className="summon-content summon-scroll">
        <section className="summon-main">
          <div className="summon-banners">
            {(['daily', 'gold', 'crystal', 'orb'] as const).map(kind =>
              <button key={kind} data-banner={kind} aria-pressed={banner === kind} type="button" disabled={pending}
                onClick={() => { setBanner(kind); setShowResult(false); setClaimError(false) }}>
                <ItemIcon item={kind === 'daily' ? 'gift' : kind === 'gold' ? 'gold' : kind === 'crystal' ? 'evoCrystal' : 'summonOrb'} />
                <span>{kind === 'daily' ? t('summon.bannerDaily') : kind === 'gold' ? t('summon.bannerGold') : kind === 'crystal' ? t('summon.bannerCrystal') : t('summon.bannerOrb')}</span>
                {kind === 'crystal' && <em className="banner-tag">{t('summon.tagSpecial')}</em>}
                {kind === 'orb' && <em className="banner-tag">{t('summon.tagBest')}</em>}
                {kind === 'daily' && next && (available ? <i aria-label={t('summon.freeReady')} /> : <Check size={14}/>)}
                {kind === 'orb' && orbReady && <i aria-label={t('summon.orbReady')} />}
              </button>)}
          </div>
          <div className="summon-scene">
            <img alt="" className="summon-landscape" src={shrineScene} />
            {individual && showResult ? (
              <div data-summon-result={individual.speciesId} className="summon-outcome">
                <button type="button" aria-label={t('summon.hideResult')} className="summon-close" onClick={() => setShowResult(false)}><X size={16} /></button>
                <div className="summon-portrait">
                  <PokemonSprite speciesId={individual.speciesId} name={individual.name} shiny={individual.shiny}
                    side="front" dexNumber={individual.dexNumber} still className="w-full h-full" />
                  <span style={{ background: style.bg, color: style.color }}>
                    {t(`rarity.${speciesTier(individual.speciesId)}` as const)}{(preview ?? lastResult)?.guaranteed && ` ${t('summon.guaranteedTag')}`}
                  </span>
                </div>
                <div className="summon-details">
                  <small>{preview ? t('summon.resultTrial') : inParty ? t('summon.resultParty') : t('summon.resultPc', { index: pcIndex + 1 })}</small>
                  <h4>{individual.shiny && <ItemIcon item="shiny" />}{individual.name}</h4>
                  <IndividualSummary mon={individual} />
                  <IndividualOdds mon={individual} payment={payment} />
                  <div>
                    {!preview && <button type="button" data-inspect-summon onClick={() => onInspect(individual.uid)}>{inParty ? t('summon.inspect') : t('summon.inspectPc')}</button>}
                    {batch?.results.length === 10 && <button type="button" onClick={() => setIndex(batch.results.length)}>{t('summon.seeTen')}</button>}
                  </div>
                </div>
              </div>
            ) : <>
              <SummonFocus variant={daily ? 'emerald' : orb ? 'orb' : special ? 'violet' : 'gold'} paused={revealing} />
              <span className="summon-mode-badge" data-mode-badge={banner}>
                {guarantee ? t('summon.guaranteeReady') : daily ? t('summon.twiceDaily') : special ? t('summon.highIV') : t('summon.allTiers')}
              </span>
              <div className="summon-title">
                <h4>{daily ? t('summon.titleDaily') : orb ? t('summon.titleOrb') : special ? t('summon.titleCrystal') : t('summon.titleGold')}</h4>
                <p>{guarantee ? t('summon.descGuarantee') :
                  daily ? (party.length < PARTY_LIMIT ? t('summon.descDailyParty') : t('summon.descDailyPc')) :
                    special ? t('summon.descSpecial', { leg: legendaryChance, epic: epicChance, shiny: shinyOdds })
                      : t('summon.descGold', { count: poolSize, epic: epicChance, leg: legendaryChance })}</p>
              </div>
            </>}
          </div>
          <div className="summon-controls">
            {orb && (
              <div className="shard-forge" data-shard-forge>
                <div className="shard-forge-head">
                  <span className="shard-forge-title">
                    <ItemIcon item="summonShard" />
                    <b>{t('summon.forgeTitle')}</b>
                  </span>
                  <span className="shard-forge-count" data-shard-progress>
                    {t('summon.forgeProgress', { have: summonShards, need: SUMMON_SHARDS_PER_ORB })}
                  </span>
                </div>
                <div className="shard-forge-bar">
                  <i style={{ width: `${shardFill}%` }} />
                </div>
                <div className="shard-forge-actions">
                  <button
                    type="button"
                    data-craft-orb
                    disabled={!canCraftSummonOrb(summonShards) || pending || revealing}
                    onClick={() => onCraftOrb?.(1)}
                  >
                    <Combine size={14} /> {t('summon.fusion')}
                  </button>
                  {craftable >= 2 && (
                    <button
                      type="button"
                      data-craft-orb-all
                      disabled={pending || revealing}
                      onClick={() => onCraftOrb?.(craftable)}
                    >
                      {t('summon.forgeAll', { count: craftable })}
                    </button>
                  )}
                </div>
                {!craftable && <small className="shard-forge-hint">{t('summon.forgeHint')}</small>}
              </div>
            )}
            <div className="summon-thread">
              <div><b data-gacha-pity={gacha.pity}>{t('summon.threadTitle')} <em>{gacha.pity}/{GACHA_PITY_LIMIT}</em></b>
                <span>{guarantee ? t('summon.threadReady') : t('summon.threadLeft', { left: GACHA_PITY_LIMIT - gacha.pity })}</span></div>
              <div data-gacha-thread={gacha.pity}><i style={{width: threadFill(gacha.pity) * 100 + '%'}} /></div>
            </div>
            <div className="summon-options">
              <label>{t('summon.pinnedType')}
                <select data-summon-pin={gacha.pinnedType ?? 'none'} value={gacha.pinnedType ?? ''} disabled={pending}
                  onChange={event => onPinType((event.target.value || null) as PokemonType | null)}>
                  <option value="">{t('summon.all')}</option>
                  {(Object.keys(typeNames) as PokemonType[]).map(type => <option key={type} value={type}>{typeName(type)}</option>)}
                </select>
              </label>
              {daily ? <span><Clock3 size={14}/> {t('summon.resetHours')}</span> :
                <div className="summon-count">
                  {([1,10] as const).map(n => <button key={n} data-summon-count={n} aria-pressed={count === n}
                    type="button" onClick={() => setCount(n)}>{n === 1 ? t('summon.countOne') : t('summon.countTen')}</button>)}
                </div>}
            </div>
            {daily && failed ? <button type="button" className="summon-action" onClick={() => { setClaimError(false); void dailySummon.refresh() }}>
              {t('summon.reverifyServer')}
            </button> : daily ? <button type="button" className="summon-action" data-summon-daily disabled={noSpace || !available || pending || revealing} onClick={() => pull(false)}>
              {pending || !next ? t('summon.verifyingServer') : available ? <><ItemIcon item="gift" /> {t('summon.freeCall')}</> : <><Check size={20}/> {t('summon.nextResetAt', { time: next.getUTCHours() === 12 ? (lang === 'en' ? '12:00' : '12.00') : (lang === 'en' ? '00:00' : '00.00') })}</>}
            </button> :
              <button type="button" className="summon-action" data-summon-pull data-summon-cost={cost ? cost.amount + ' ' + cost.kind : 'none'}
                disabled={noSpace || !cost || revealing} onClick={() => pull(false)}>
                <Sparkles size={18}/>{cost ? (amount === 10 ? t('summon.pullTen') : t('summon.pullOne')) : orb ? t('summon.notEnoughOrb') : payment === 'crystal' ? t('summon.notEnoughCrystal') : t('summon.notEnoughGold')}
                <span><ItemIcon item={orb ? 'summonOrb' : payment === 'crystal' ? 'evoCrystal' : 'gold'} />{price}</span>
              </button>}
            {noSpace && <p role="alert">{t('cloud.summonSpace', { count: amount })}</p>}
            {!noSpace && daily && claimError && available && <p role="alert">{t('summon.claimRefreshed')}</p>}
            <div className="summon-trial">
              {daily ? <span>{failed ? t('summon.connRequired') : available || !next ? t('summon.countsTowardPity') : t('summon.usedDaily')}</span> :
                <span data-after-payment>
                  {cost && t('summon.remainingBalance', {
                        amount: orb
                          ? `${summonOrbs - cost.amount} ${t('summon.unitOrb')}`
                          : payment === 'crystal'
                            ? `${crystals - cost.amount} ${t('summon.unitCrystal')}`
                            : `${formatNumber(gold - cost.amount)} ${t('summon.unitGold')}`,
                      })}
                </span>}
              <button type="button" data-summon-trial disabled={revealing || pending} onClick={() => pull(true)}>
                {amount === 10 ? t('summon.trialTen') : t('summon.trialOne')} <span>{t('summon.notSaved')}</span>
                <b data-trial-pity={trialPity}>{trialPity + 1 >= GACHA_PITY_LIMIT ? t('summon.guaranteeShort') : trialPity + '/' + GACHA_PITY_LIMIT}</b>
              </button>
            </div>
          </div>
        </section>
        <SummonOdds gacha={gacha} payment={payment} />
      </div>
    </div>
    <SummonHistoryModal
      open={historyOpen}
      gacha={gacha}
      localHistory={gachaHistory}
      cloudSignedIn={cloudSignedIn}
      activeSlot={activeSlot}
      onClose={() => setHistoryOpen(false)}
    />
  </div>
}
