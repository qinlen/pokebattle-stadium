import React, { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Cloud,
  HardDrive,
  History,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react'
import { useI18n } from '../i18n'
import { findPokedexTemplate } from '../data/fullPokedexDb'
import type { EncounterTier } from '../types/battle'
import { GACHA_PITY_LIMIT, rarityStyle, type GachaState } from '../utils/gacha'
import {
  queryLocalGachaHistory,
  type GachaBannerKind,
  type GachaHistoryEntry,
  type GachaHistoryPage,
} from '../utils/gachaHistory'
import { fetchCloudGachaHistory, type SaveSlotNumber } from '../services/cloudSave'
import { ItemIcon } from './ItemIcon'
import { PokemonSprite } from './PokemonSprite'
import './SummonHistoryModal.css'

const PAGE_SIZE = 10

const BANNER_OPTIONS: Array<{ id: GachaBannerKind | 'all'; icon?: 'gift' | 'gold' | 'evoCrystal' | 'summonOrb' }> = [
  { id: 'all' },
  { id: 'daily', icon: 'gift' },
  { id: 'gold', icon: 'gold' },
  { id: 'crystal', icon: 'evoCrystal' },
  { id: 'orb', icon: 'summonOrb' },
]

const RARITY_OPTIONS: Array<EncounterTier | 'all'> = ['all', 'Legendary', 'Epic', 'Rare', 'Uncommon', 'Common']

const RARITY_STARS: Record<EncounterTier, string> = {
  Common: '★',
  Uncommon: '★★',
  Rare: '★★★',
  Epic: '★★★★',
  Legendary: '★★★★★',
}

interface SummonHistoryModalProps {
  open: boolean
  gacha: GachaState
  localHistory: GachaHistoryEntry[]
  cloudSignedIn: boolean
  activeSlot: SaveSlotNumber
  onClose: () => void
}

function formatHistoryDate(iso: string, lang: 'tr' | 'en'): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString(lang === 'en' ? 'en-US' : 'tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export const SummonHistoryModal: React.FC<SummonHistoryModalProps> = ({
  open,
  gacha,
  localHistory,
  cloudSignedIn,
  activeSlot,
  onClose,
}) => {
  const { lang, t, typeName, formatNumber } = useI18n()
  const [banner, setBanner] = useState<GachaBannerKind | 'all'>('all')
  const [rarity, setRarity] = useState<EncounterTier | 'all'>('all')
  const [shinyOnly, setShinyOnly] = useState(false)
  const [page, setPage] = useState(1)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [cloudPage, setCloudPage] = useState<GachaHistoryPage | null>(null)
  const [loading, setLoading] = useState(false)
  const [source, setSource] = useState<'cloud' | 'local'>(cloudSignedIn ? 'cloud' : 'local')

  // Reset page on filter changes
  const changeBanner = (next: GachaBannerKind | 'all') => {
    setBanner(next)
    setPage(1)
    setExpandedId(null)
  }
  const changeRarity = (next: EncounterTier | 'all') => {
    setRarity(next)
    setPage(1)
    setExpandedId(null)
  }
  const toggleShiny = () => {
    setShinyOnly((prev) => !prev)
    setPage(1)
    setExpandedId(null)
  }

  const loadCloud = useCallback(async () => {
    if (!open || !cloudSignedIn) {
      setCloudPage(null)
      setSource('local')
      return
    }
    setLoading(true)
    try {
      const res = await fetchCloudGachaHistory(activeSlot, {
        banner,
        rarity,
        shinyOnly,
        limit: PAGE_SIZE,
        offset: (page - 1) * PAGE_SIZE,
      })
      if (res) {
        setCloudPage(res)
        setSource('cloud')
      } else {
        setCloudPage(null)
        setSource('local')
      }
    } finally {
      setLoading(false)
    }
  }, [open, cloudSignedIn, activeSlot, banner, rarity, shinyOnly, page])

  useEffect(() => {
    void loadCloud()
  }, [loadCloud])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open, onClose])

  const localData = useMemo(
    () => queryLocalGachaHistory(localHistory, { banner, rarity, shinyOnly }, PAGE_SIZE, (page - 1) * PAGE_SIZE),
    [localHistory, banner, rarity, shinyOnly, page],
  )

  const data: GachaHistoryPage = source === 'cloud' && cloudPage ? cloudPage : localData
  const totalPages = Math.max(1, Math.ceil(data.filteredTotal / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const startIdx = data.filteredTotal === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1
  const endIdx = Math.min(data.filteredTotal, safePage * PAGE_SIZE)

  if (!open) return null

  const bannerLabel = (b: GachaBannerKind | 'all') => {
    if (b === 'all') return t('summon.historyAll')
    if (b === 'daily') return t('summon.bannerDaily')
    if (b === 'gold') return t('summon.bannerGold')
    if (b === 'crystal') return t('summon.bannerCrystal')
    return t('summon.bannerOrb')
  }

  const bannerIcon = (b: GachaBannerKind) =>
    b === 'daily' ? 'gift' : b === 'gold' ? 'gold' : b === 'crystal' ? 'evoCrystal' : 'summonOrb'

  const renderDetailBox = (entry: GachaHistoryEntry) => {
    const ivPairs: Array<[string, number]> = [
      ['HP', entry.ivs.hp],
      ['ATK', entry.ivs.atk],
      ['DEF', entry.ivs.def],
      ['SPA', entry.ivs.spa],
      ['SPD', entry.ivs.spd],
      ['SPE', entry.ivs.spe],
    ]
    return (
      <div className="shist-detail" data-history-detail={entry.id}>
        <div className="shist-detail-ivs">
          {ivPairs.map(([label, val]) => (
            <span key={label} className={`shist-iv-chip ${val === 31 ? 'is-max' : ''}`}>
              <small>{label}</small>
              <b>{val}</b>
            </span>
          ))}
        </div>
        <div className="shist-detail-meta">
          <span>
            {t('summon.historyBatch')}:{' '}
            <b>{entry.batchSize === 10 ? t('summon.countTen') : t('summon.countOne')}</b>
          </span>
          {(entry.pityBefore > 0 || entry.pityAfter > 0 || entry.guaranteed) && (
            <span>
              {t('summon.threadTitle')}: <b>{entry.pityBefore} → {entry.pityAfter}/{GACHA_PITY_LIMIT}</b>
            </span>
          )}
          {entry.pinnedType && (
            <span>
              {t('summon.pinnedType')}: <b>{typeName(entry.pinnedType)}</b>
            </span>
          )}
        </div>
      </div>
    )
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('summon.historyTitle')}
      className="shist-overlay"
      data-summon-history-modal
      onClick={(e) => {
        e.stopPropagation()
        onClose()
      }}
    >
      <div className="shist-modal" onClick={(e) => e.stopPropagation()}>
        <header className="shist-head">
          <div className="shist-head-title">
            <span className="shist-head-icon"><History size={18} /></span>
            <div className="shist-head-text">
              <h3>{t('summon.historyTitle')}</h3>
              <p>{t('summon.historySubtitle')}</p>
            </div>
          </div>

          <div className="shist-head-actions">
            <span className="shist-source-pill" data-history-source={source}>
              {source === 'cloud' ? <Cloud size={12} /> : <HardDrive size={12} />}
              <span>{source === 'cloud' ? t('summon.historySourceCloud') : t('summon.historySourceLocal')}</span>
            </span>
            {cloudSignedIn && (
              <button
                type="button"
                className="shist-icon-btn"
                onClick={() => void loadCloud()}
                disabled={loading}
                aria-label={t('summon.historyRefresh')}
                title={t('summon.historyRefresh')}
              >
                <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
              </button>
            )}
            <button
              type="button"
              data-history-close
              className="shist-icon-btn"
              onClick={onClose}
              aria-label={t('common.close')}
            >
              <X size={17} />
            </button>
          </div>
        </header>

        <section className="shist-stats" aria-label={t('summon.historyStatsAria')}>
          <div className="shist-stat">
            <small>{t('summon.historyTotal')}</small>
            <strong data-history-total>{formatNumber(data.stats.totalPulls)}</strong>
          </div>
          <div className="shist-stat is-legendary">
            <small>★ {t('rarity.Legendary')}</small>
            <strong>{formatNumber(data.stats.legendaryCount)}</strong>
          </div>
          <div className="shist-stat is-epic">
            <small>★ {t('rarity.Epic')}</small>
            <strong>{formatNumber(data.stats.epicCount)}</strong>
          </div>
          <div className="shist-stat is-shiny">
            <small>✦ Shiny</small>
            <strong>{formatNumber(data.stats.shinyCount)}</strong>
          </div>
          <div className="shist-stat is-pity">
            <small>{t('summon.threadTitle')}</small>
            <strong>{gacha.pity}/{GACHA_PITY_LIMIT}</strong>
          </div>
        </section>

        <section className="shist-filters">
          <div className="shist-banner-tabs" role="tablist" aria-label={t('summon.historyBannerFilter')}>
            {BANNER_OPTIONS.map((opt) => {
              const count = opt.id === 'all' ? data.stats.totalPulls : (data.stats.byBanner[opt.id] ?? 0)
              const active = banner === opt.id
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-history-banner={opt.id}
                  className="shist-banner-tab"
                  onClick={() => changeBanner(opt.id)}
                >
                  {opt.icon && <ItemIcon item={opt.icon} />}
                  <span>{bannerLabel(opt.id)}</span>
                  <em>{count}</em>
                </button>
              )
            })}
          </div>

          <div className="shist-rarity-row" role="group" aria-label={t('summon.historyRarityFilter')}>
            {RARITY_OPTIONS.map((r) => {
              const active = rarity === r
              const st = r === 'all' ? null : rarityStyle(r)
              return (
                <button
                  key={r}
                  type="button"
                  aria-pressed={active}
                  data-history-rarity={r}
                  className="shist-chip"
                  style={st ? ({ '--chip-color': st.border, '--chip-bg': st.bg, '--chip-ink': st.color } as React.CSSProperties) : undefined}
                  onClick={() => changeRarity(r)}
                >
                  {r === 'all' ? t('summon.historyAllRarities') : t(`rarity.${r}` as const)}
                </button>
              )
            })}
            <button
              type="button"
              aria-pressed={shinyOnly}
              data-history-shiny
              className="shist-chip is-shiny-chip"
              onClick={toggleShiny}
            >
              <Sparkles size={12} /> Shiny
            </button>
          </div>
        </section>

        <div className="shist-body summon-scroll">
          {loading && data.items.length === 0 ? (
            <div className="shist-empty">
              <RefreshCw size={22} className="animate-spin text-[var(--accent)]" />
              <p>{t('common.loading')}</p>
            </div>
          ) : data.items.length === 0 ? (
            <div className="shist-empty" data-history-empty>
              <History size={28} className="opacity-50" />
              <strong>{t('summon.historyEmptyTitle')}</strong>
              <p>{t('summon.historyEmptyBody')}</p>
            </div>
          ) : (
            <>
              {/* Desktop fixed-column Genshin Ledger Table */}
              <table className="shist-table" data-history-table>
                <thead>
                  <tr>
                    <th className="shist-col-seq">#</th>
                    <th className="shist-col-mon">Pokémon</th>
                    <th className="shist-col-rarity">{t('summon.historyColRarity')}</th>
                    <th className="shist-col-banner">{t('summon.historyColBanner')}</th>
                    <th className="shist-col-iv">IV</th>
                    <th className="shist-col-date">{t('summon.historyColDate')}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((entry) => {
                    const tpl = findPokedexTemplate(entry.speciesId)
                    const name = tpl?.name ?? entry.speciesId
                    const st = rarityStyle(entry.rarity)
                    const expanded = expandedId === entry.id
                    return (
                      <Fragment key={entry.id}>
                        <tr
                          className={`shist-row is-${entry.rarity.toLowerCase()} ${expanded ? 'is-expanded' : ''}`}
                          data-history-row={entry.pullSeq}
                          data-history-species={entry.speciesId}
                          onClick={() => setExpandedId(expanded ? null : entry.id)}
                        >
                          <td className="shist-col-seq">#{entry.pullSeq}</td>
                          <td className="shist-col-mon">
                            <div className="shist-mon-cell">
                              <PokemonSprite
                                speciesId={entry.speciesId}
                                name={name}
                                dexNumber={tpl?.dexNumber}
                                shiny={entry.shiny}
                                side="icon"
                                still
                                className="shist-sprite"
                              />
                              <span className="shist-mon-name" title={name}>
                                {entry.shiny && <span className="shist-shiny-star" title="Shiny">✦ </span>}
                                {name}
                              </span>
                              {entry.guaranteed && (
                                <span className="shist-tag-guarantee">{t('summon.guaranteeShort')}</span>
                              )}
                            </div>
                          </td>
                          <td className="shist-col-rarity">
                            <span
                              className="shist-rarity-badge"
                              style={{ background: st.bg, color: st.color, borderColor: st.border }}
                            >
                              <span className="shist-stars" aria-hidden="true">{RARITY_STARS[entry.rarity]}</span>
                              <span>{t(`rarity.${entry.rarity}` as const)}</span>
                            </span>
                          </td>
                          <td className="shist-col-banner">
                            <span className="shist-banner-cell">
                              <ItemIcon item={bannerIcon(entry.banner)} />
                              <span>{bannerLabel(entry.banner)}</span>
                            </span>
                          </td>
                          <td className="shist-col-iv">
                            <span className={`shist-iv-val ${entry.ivPercent >= 90 ? 'is-high' : entry.ivPercent >= 80 ? 'is-good' : ''}`}>
                              {lang === 'en' ? `${entry.ivPercent}%` : `%${entry.ivPercent}`}
                            </span>
                          </td>
                          <td className="shist-col-date">{formatHistoryDate(entry.createdAt, lang)}</td>
                        </tr>
                        {expanded && (
                          <tr className="shist-detail-row">
                            <td colSpan={6}>{renderDetailBox(entry)}</td>
                          </tr>
                        )}
                      </Fragment>
                    )
                  })}
                </tbody>
              </table>

              {/* Mobile adaptive 0-overflow stacked cards */}
              <div className="shist-cards" data-history-cards>
                {data.items.map((entry) => {
                  const tpl = findPokedexTemplate(entry.speciesId)
                  const name = tpl?.name ?? entry.speciesId
                  const st = rarityStyle(entry.rarity)
                  const expanded = expandedId === entry.id
                  return (
                    <article
                      key={entry.id}
                      className={`shist-card is-${entry.rarity.toLowerCase()} ${expanded ? 'is-expanded' : ''}`}
                      data-history-card={entry.pullSeq}
                    >
                      <button
                        type="button"
                        className="shist-card-btn"
                        aria-expanded={expanded}
                        onClick={() => setExpandedId(expanded ? null : entry.id)}
                      >
                        <div className="shist-card-top">
                          <span className="shist-card-seq">#{entry.pullSeq}</span>
                          <PokemonSprite
                            speciesId={entry.speciesId}
                            name={name}
                            dexNumber={tpl?.dexNumber}
                            shiny={entry.shiny}
                            side="icon"
                            still
                            className="shist-sprite"
                          />
                          <span className="shist-card-name">
                            {entry.shiny && <span className="shist-shiny-star">✦ </span>}
                            {name}
                          </span>
                          <span
                            className="shist-rarity-badge"
                            style={{ background: st.bg, color: st.color, borderColor: st.border }}
                          >
                            {t(`rarity.${entry.rarity}` as const)}
                          </span>
                        </div>
                        <div className="shist-card-bot">
                          <span className="shist-banner-cell">
                            <ItemIcon item={bannerIcon(entry.banner)} />
                            <span>{bannerLabel(entry.banner)}</span>
                          </span>
                          <span className={`shist-iv-val ${entry.ivPercent >= 90 ? 'is-high' : entry.ivPercent >= 80 ? 'is-good' : ''}`}>
                            IV {lang === 'en' ? `${entry.ivPercent}%` : `%${entry.ivPercent}`}
                          </span>
                          {entry.guaranteed && (
                            <span className="shist-tag-guarantee">{t('summon.guaranteeShort')}</span>
                          )}
                          <time className="shist-card-date">{formatHistoryDate(entry.createdAt, lang)}</time>
                        </div>
                      </button>
                      {expanded && renderDetailBox(entry)}
                    </article>
                  )
                })}
              </div>
            </>
          )}
        </div>

        <footer className="shist-foot">
          <span className="shist-foot-info" data-history-range>
            {data.filteredTotal > 0
              ? t('summon.historyRange', { start: startIdx, end: endIdx, total: data.filteredTotal })
              : t('summon.historyZero')}
          </span>
          <div className="shist-pager">
            <button
              type="button"
              disabled={safePage <= 1 || loading}
              onClick={() => { setPage(1); setExpandedId(null) }}
              aria-label={t('summon.historyFirst')}
            >
              <ChevronsLeft size={15} />
            </button>
            <button
              type="button"
              data-history-prev
              disabled={safePage <= 1 || loading}
              onClick={() => { setPage((p) => Math.max(1, p - 1)); setExpandedId(null) }}
              aria-label={t('summon.historyPrev')}
            >
              <ChevronLeft size={15} />
            </button>
            <span className="shist-page-num" data-history-page={`${safePage}/${totalPages}`}>
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              data-history-next
              disabled={safePage >= totalPages || loading}
              onClick={() => { setPage((p) => Math.min(totalPages, p + 1)); setExpandedId(null) }}
              aria-label={t('summon.historyNext')}
            >
              <ChevronRight size={15} />
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages || loading}
              onClick={() => { setPage(totalPages); setExpandedId(null) }}
              aria-label={t('summon.historyLast')}
            >
              <ChevronsRight size={15} />
            </button>
          </div>
        </footer>
      </div>
    </div>
  )
}
