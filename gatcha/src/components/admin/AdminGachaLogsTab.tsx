import { useState } from 'react'
import { ChevronLeft, ChevronRight, Download, Search, Sparkles } from 'lucide-react'
import {
  downloadExportFile,
  rowsToCsv,
  type AdminGachaLogsData,
} from '../../services/adminService'
import { PokemonSprite } from '../PokemonSprite'

const BANNER_LABELS: Record<'daily' | 'gold' | 'crystal' | 'orb', string> = {
  daily: 'Günlük Ücretsiz',
  gold: 'Altın Çağrı',
  crystal: 'Kristal Çağrı',
  orb: 'Özel Küre',
}

function rarityPillClass(rarity: string): string {
  if (rarity === 'Legendary') return 'adm-pill-warn'
  if (rarity === 'Epic') return 'adm-pill-danger'
  if (rarity === 'Rare') return 'adm-pill-ok'
  return ''
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'medium' })
}

interface AdminGachaLogsTabProps {
  data: AdminGachaLogsData | null
  loading: boolean
  days: number
  banner: string
  rarity: string
  shinyOnly: boolean
  search: string
  page: number
  pageSize: number
  onBannerChange: (val: string) => void
  onRarityChange: (val: string) => void
  onShinyOnlyChange: (val: boolean) => void
  onSearchChange: (val: string) => void
  onPageChange: (page: number) => void
  onInspectPlayer?: (userId: string) => void
}

export function AdminGachaLogsTab({
  data,
  loading,
  days,
  banner,
  rarity,
  shinyOnly,
  search,
  page,
  pageSize,
  onBannerChange,
  onRarityChange,
  onShinyOnlyChange,
  onSearchChange,
  onPageChange,
  onInspectPlayer,
}: AdminGachaLogsTabProps) {
  const [expandedId, setExpandedId] = useState<number | null>(null)
  const summary = data?.summary
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }} data-admin-gacha-logs>
      {/* Summary KPIs */}
      {summary && (
        <section className="adm-kpi-grid">
          <div className="adm-kpi">
            <span className="adm-kpi-label">Toplam Gacha Kaydı ({days}g) <Sparkles className="h-3.5 w-3.5" /></span>
            <strong className="adm-kpi-val">{summary.totalPulls.toLocaleString()}</strong>
            <span className="adm-kpi-hint">
              Günlük: {summary.byBanner.daily} · Altın: {summary.byBanner.gold} · Kristal: {summary.byBanner.crystal} · Küre: {summary.byBanner.orb}
            </span>
          </div>
          <div className="adm-kpi">
            <span className="adm-kpi-label">Efsanevi (Legendary)</span>
            <strong className="adm-kpi-val">{summary.legendaryCount}</strong>
            <span className="adm-kpi-hint">
              Oran: %{summary.totalPulls ? ((summary.legendaryCount / summary.totalPulls) * 100).toFixed(2) : '0.00'} · Pity Garanti: {summary.guaranteedCount}
            </span>
          </div>
          <div className="adm-kpi">
            <span className="adm-kpi-label">Destansı (Epic) & Nadir (Rare)</span>
            <strong className="adm-kpi-val">{summary.epicCount} / {summary.rareCount}</strong>
            <span className="adm-kpi-hint">
              Epic oran: %{summary.totalPulls ? ((summary.epicCount / summary.totalPulls) * 100).toFixed(1) : '0.0'}
            </span>
          </div>
          <div className="adm-kpi">
            <span className="adm-kpi-label">✦ Shiny Çıkışı & Ort. IV</span>
            <strong className="adm-kpi-val">✦ {summary.shinyCount} · %{summary.avgIvPct}</strong>
            <span className="adm-kpi-hint">
              Shiny oran: %{summary.totalPulls ? ((summary.shinyCount / summary.totalPulls) * 100).toFixed(2) : '0.00'}
            </span>
          </div>
        </section>
      )}

      {/* Main Table Card */}
      <div className="adm-card">
        <div className="adm-card-head">
          <div>
            <h2 className="adm-card-title">
              <Sparkles className="h-4 w-4" /> Gacha / Çağrı Geçmişi Kayıtları ({total.toLocaleString()})
            </h2>
            <div className="adm-sub">En yeniden eskiye tüm oyuncu çekilişleri, IV kalitesi, banner ve pity ilerlemesi</div>
          </div>

          <div className="adm-controls">
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <Search className="h-3.5 w-3.5" style={{ position: 'absolute', left: 9, opacity: 0.6 }} />
              <input
                value={search}
                onChange={(e) => { onSearchChange(e.target.value); onPageChange(0) }}
                placeholder="Oyuncu, e-posta veya Pokémon…"
                className="adm-input"
                style={{ paddingLeft: 28, width: 215 }}
                data-admin-gacha-search
              />
            </div>

            <select
              aria-label="Banner filtresi"
              value={banner}
              onChange={(e) => { onBannerChange(e.target.value); onPageChange(0) }}
              className="adm-select"
              data-admin-gacha-banner
            >
              <option value="all">Tüm Bannerlar</option>
              <option value="daily">Günlük Ücretsiz</option>
              <option value="gold">Altın Çağrı</option>
              <option value="crystal">Kristal Çağrı</option>
              <option value="orb">Özel Küre</option>
            </select>

            <select
              aria-label="Nadirlik filtresi"
              value={rarity}
              onChange={(e) => { onRarityChange(e.target.value); onPageChange(0) }}
              className="adm-select"
              data-admin-gacha-rarity
            >
              <option value="all">Tüm Nadirlikler</option>
              <option value="Legendary">Legendary</option>
              <option value="Epic">Epic</option>
              <option value="Rare">Rare</option>
              <option value="Uncommon">Uncommon</option>
              <option value="Common">Common</option>
            </select>

            <button
              type="button"
              className={`adm-btn ${shinyOnly ? 'adm-btn-primary' : ''}`}
              onClick={() => { onShinyOnlyChange(!shinyOnly); onPageChange(0) }}
              data-admin-gacha-shiny
            >
              ✦ Sadece Shiny
            </button>

            <button
              type="button"
              className="adm-btn"
              disabled={!data?.logs.length}
              onClick={() => data && downloadExportFile(
                'gacha-logs.csv',
                rowsToCsv(data.logs as unknown as Array<Record<string, unknown>>),
                'text/csv;charset=utf-8',
              )}
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </button>
          </div>
        </div>

        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Tarih</th>
                <th>Oyuncu / Slot</th>
                <th>Banner</th>
                <th>Pokémon</th>
                <th>Nadirlik</th>
                <th>IV %</th>
                <th>Pity</th>
              </tr>
            </thead>
            <tbody>
              {loading && !data?.logs.length ? (
                <tr><td colSpan={8} className="adm-sub" style={{ textAlign: 'center', padding: '1.5rem' }}>Gacha kayıtları yükleniyor…</td></tr>
              ) : !data?.logs.length ? (
                <tr><td colSpan={8} className="adm-sub" style={{ textAlign: 'center', padding: '1.5rem' }}>Bu filtrelerle eşleşen çağrı kaydı bulunamadı.</td></tr>
              ) : (
                data.logs.map((log) => {
                  const isOpen = expandedId === log.id
                  const iv = log.ivs ?? {}
                  return (
                    <tr key={log.id} onClick={() => setExpandedId(isOpen ? null : log.id)} style={{ cursor: 'pointer' }}>
                      <td><strong>#{log.pull_seq}</strong></td>
                      <td style={{ whiteSpace: 'nowrap' }}>{formatDate(log.created_at)}</td>
                      <td>
                        {log.user_id && onInspectPlayer ? (
                          <button
                            type="button"
                            className="adm-link-btn"
                            onClick={(e) => { e.stopPropagation(); onInspectPlayer(log.user_id!) }}
                          >
                            {log.username ?? 'Oyuncu'}
                          </button>
                        ) : (
                          <strong>{log.username ?? 'Oyuncu'}</strong>
                        )}
                        <div className="adm-sub">Slot {log.slot} · {log.batch_size === 10 ? "10'lu" : 'Tekli'}</div>
                      </td>
                      <td>
                        <span className="adm-pill">{BANNER_LABELS[log.banner] ?? log.banner}</span>
                        {log.pinned_type && <div className="adm-sub">Sabit: {log.pinned_type}</div>}
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <PokemonSprite speciesId={log.species_id} name={log.species_id} side="icon" shiny={log.shiny} still className="h-7 w-7 shrink-0" />
                          <div>
                            <strong>{log.shiny ? '✦ ' : ''}{log.species_id}</strong>
                            {log.shiny && <span className="adm-pill adm-pill-warn" style={{ marginLeft: 5 }}>SHINY</span>}
                          </div>
                        </div>
                        {isOpen && (
                          <div className="adm-sub" style={{ marginTop: 4 }}>
                            HP:{iv.hp ?? 0} · ATK:{iv.atk ?? 0} · DEF:{iv.def ?? 0} · SpA:{iv.spa ?? 0} · SpD:{iv.spd ?? 0} · SPE:{iv.spe ?? 0}
                          </div>
                        )}
                      </td>
                      <td>
                        <span className={`adm-pill ${rarityPillClass(log.rarity)}`}>{log.rarity}</span>
                      </td>
                      <td>
                        <strong>%{log.iv_percent}</strong>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <span>{log.pity_before} → {log.pity_after}</span>
                        {log.guaranteed && <span className="adm-pill adm-pill-ok" style={{ marginLeft: 5 }}>Garanti</span>}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="adm-pager">
          <span className="adm-sub">
            Sayfa {page + 1} / {totalPages} · Toplam {total.toLocaleString()} çekiliş
          </span>
          <div className="adm-controls">
            <button
              type="button"
              className="adm-btn"
              disabled={page <= 0 || loading}
              onClick={() => onPageChange(Math.max(0, page - 1))}
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Önceki
            </button>
            <button
              type="button"
              className="adm-btn"
              disabled={page + 1 >= totalPages || loading}
              onClick={() => onPageChange(page + 1)}
            >
              Sonraki <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
