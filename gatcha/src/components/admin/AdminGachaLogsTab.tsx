import { Sparkles } from 'lucide-react'
import type { AdminGachaLogsData } from '../../services/adminService'
import { statRows } from '../../utils/pokemonStats'
import { ItemIcon } from '../ItemIcon'
import { Card, CsvButton, DataTable, Metrics, Pager, Pokemon, QueryStatus, formatDate, num, pct } from './AdminUI'

export const BANNER_LABELS = { daily: 'Günlük ücretsiz', gold: 'Altın', crystal: 'Kristal', orb: 'Özel küre' }
const rarityLabels: Record<string,string> = {
  Legendary: 'Efsanevi', Epic: 'Destansı', Rare: 'Nadir', Uncommon: 'Sıra dışı', Common: 'Yaygın',
}
export const rarityLabel = (rarity: string) => rarityLabels[rarity] ?? rarity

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
  const summary = data?.summary
  const rows = data?.logs ?? []
  return <div className="adm-stack" data-admin-gacha-logs>
    {summary && <Card title="Çağırma özeti" hint={'Son ' + days + ' gün · Seçili filtreler'}>
      <Metrics rows={[
        ['Toplam',summary.totalPulls,<ItemIcon item="summonOrb" />], ['Efsanevi',num(summary.legendaryCount) + ' · ' + pct(summary.legendaryCount,summary.totalPulls)],
        ['Destansı',summary.epicCount], ['Nadir',summary.rareCount], ['Garantili',summary.guaranteedCount],
        ['Shiny',summary.shinyCount,<ItemIcon item="shiny" />], ['Ortalama IV',summary.totalPulls ? '%' + num(summary.avgIvPct) : '—'],
      ]} />
      <div className="adm-badges">{(Object.keys(BANNER_LABELS) as Array<keyof typeof BANNER_LABELS>).map(key =>
        <span key={key} className="adm-pill">{BANNER_LABELS[key]} · {num(summary.byBanner[key])}</span>)}</div>
    </Card>}
    <Card title={num(data?.total ?? 0) + ' çağırma kaydı'} hint="IV değerleri için yüzdeyi seçin. Saatler TSİ."
      actions={<CsvButton name="cagirma-gecmisi" rows={rows} page />}>
      <div className="adm-filters">
        <input type="search" className="adm-input" aria-label="Çağırma kayıtlarında ara" value={search} placeholder="Oyuncu veya Pokémon ara"
          onChange={e => { onSearchChange(e.target.value); onPageChange(0) }} data-admin-gacha-search />
        <select className="adm-select" aria-label="Çağırma türü" value={banner} onChange={e => { onBannerChange(e.target.value); onPageChange(0) }} data-admin-gacha-banner>
          <option value="all">Tüm türler</option>{Object.entries(BANNER_LABELS).map(([id,label]) => <option value={id} key={id}>{label}</option>)}
        </select>
        <select className="adm-select" aria-label="Nadirlik filtresi" value={rarity} onChange={e => { onRarityChange(e.target.value); onPageChange(0) }} data-admin-gacha-rarity>
          <option value="all">Tüm nadirlikler</option>{Object.entries(rarityLabels).map(([id,label]) => <option value={id} key={id}>{label}</option>)}
        </select>
        <button className="adm-btn" aria-pressed={shinyOnly} onClick={() => { onShinyOnlyChange(!shinyOnly); onPageChange(0) }} data-admin-gacha-shiny>
          <Sparkles size={16} /> Sadece Shiny
        </button>
      </div>
      {loading ? <QueryStatus loading error="" /> : <DataTable label="Çağırma geçmişi" rows={rows} rowKey={r => r.id} pageSize={pageSize} empty="Eşleşen çağırma yok." columns={[
        ['Tarih', r => <>{formatDate(r.created_at)}<div className="adm-sub">#{r.pull_seq} · {r.batch_size === 10 ? '10’lu' : 'Tekli'}</div></>],
        ['Oyuncu', r => <>{r.user_id && onInspectPlayer ? <button className="adm-link-btn" onClick={() => onInspectPlayer(r.user_id!)}>{r.username || 'Oyuncu'}</button> : r.username}
          <div className="adm-sub">Yuva {r.slot}</div></>],
        ['Çağırma', r => <>{BANNER_LABELS[r.banner]}{r.pinned_type && <div className="adm-sub">{r.pinned_type}</div>}</>],
        ['Pokémon', r => <Pokemon id={r.species_id} shiny={r.shiny} />],
        ['Nadirlik', r => <span className="adm-pill" data-rarity={r.rarity}>{rarityLabel(r.rarity)}</span>],
        ['IV', r => <details><summary>%{num(r.iv_percent)}</summary>{statRows.map(({ key,label }) => <div key={key}>{label} · {num(r.ivs?.[key])}</div>)}</details>],
        ['Garanti sayacı', r => <>{r.pity_before} → {r.pity_after} {r.guaranteed && <span className="adm-pill adm-pill-ok">Garantili</span>}</>],
      ]} />}
      <Pager total={data?.total ?? 0} page={page} pageSize={pageSize} onPage={onPageChange} busy={loading} />
    </Card>
  </div>
}
