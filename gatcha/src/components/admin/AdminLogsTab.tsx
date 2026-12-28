import { Download } from 'lucide-react'
import { downloadExportFile, type AdminUserLogsData } from '../../services/adminService'
import { Card, CsvButton, DataTable, Pager, QueryStatus, formatDate, num, pretty, region } from './AdminUI'

export const EVENT_TYPE_LABELS: Record<string, string> = {
  auth_event: 'Hesap ve yuva',
  region_travel: 'Bölge değişimi',
  region_unlocked: 'Bölge Açıldı',
  gacha_pull: 'Çağırma',
  orb_craft: 'Küre Birleştirme',
  battle_end: 'Savaş Sonucu',
  ball_throw: 'Top Atışı',
  item_event: 'Eşya ve ganimet',
  shop_tx: 'Market İşlemi',
  heal_camp: 'Şifa Kampı',
  team_action: 'Takım / PC',
  pokemon_action: 'Pokémon İşlemi',
  starter_picked: 'Başlangıç Seçimi',
  quest_event: 'Görev',
  badge_earned: 'Rozet',
  milestone_claimed: 'Kilometre taşı',
  tower_event: 'Apex Kulesi',
  watch_event: 'Gece Nöbeti',
  outbreak_event: 'Sürü / Gezgin',
  secret_shrine_claimed: 'Gizli Sunak',
  minigame_event: 'Kamp / Balık / Yumurta',
  gift_claimed: 'Hediye Alındı',
  settings_changed: 'Ayarlar',
  client_error: 'İstemci Hatası',
  move_used: 'Hamle',
  wild_encounter: 'Vahşi Karşılaşma',
}

function eventPillTone(type: string): string {
  if (type === 'client_error') return 'adm-pill-danger'
  if (type === 'gacha_pull' || type === 'badge_earned' || type === 'gift_claimed') return 'adm-pill-warn'
  if (type === 'auth_event' || type === 'region_travel' || type === 'region_unlocked') return 'adm-pill-ok'
  return ''
}

interface AdminLogsTabProps {
  data: AdminUserLogsData | null
  loading: boolean
  days: number
  search: string
  eventType: string
  slotFilter: string
  page: number
  pageSize: number
  onSearchChange: (val: string) => void
  onEventTypeChange: (val: string) => void
  onSlotFilterChange: (val: string) => void
  onPageChange: (page: number) => void
  onInspectPlayer?: (userId: string) => void
}

export function AdminLogsTab({
  data,
  loading,
  days,
  search,
  eventType,
  slotFilter,
  page,
  pageSize,
  onSearchChange,
  onEventTypeChange,
  onSlotFilterChange,
  onPageChange,
  onInspectPlayer,
}: AdminLogsTabProps) {
  const total = data?.total ?? 0
  const types = Object.entries(data?.typeCounts ?? {}).sort((a,b) => b[1]-a[1])
  const filter = (value: string) => { onEventTypeChange(value); onPageChange(0) }
  const rows = data?.logs ?? []
  return <div data-admin-user-logs>
    <Card title={num(total) + ' hareket'} hint={'Son ' + days + ' gün · Saatler TSİ'}
      actions={<div className="adm-controls">
        <CsvButton name="oyuncu-hareketleri" rows={rows} page />
        <button type="button" className="adm-btn" title="Görünen sayfayı JSON olarak indir" disabled={!rows.length}
          onClick={() => downloadExportFile('oyuncu-hareketleri.json',JSON.stringify(rows,null,2),'application/json')}><Download size={16} /> JSON</button>
      </div>}>
      <div className="adm-filters">
        <input type="search" className="adm-input" placeholder="Oyuncu, bölge veya olay ara" aria-label="Hareketlerde ara"
          value={search} onChange={e => { onSearchChange(e.target.value); onPageChange(0) }} data-admin-logs-search />
        <select className="adm-select" value={eventType} aria-label="Olay türü" onChange={e => filter(e.target.value)} data-admin-logs-type>
          <option value="">Tüm olaylar</option>
          {[...new Set([...Object.keys(EVENT_TYPE_LABELS),...types.map(([key]) => key)])].map(key =>
            <option key={key} value={key}>{EVENT_TYPE_LABELS[key] ?? key} ({num(data?.typeCounts[key] ?? 0)})</option>)}
        </select>
        <select className="adm-select" aria-label="Yuva filtresi" value={slotFilter}
          onChange={e => { onSlotFilterChange(e.target.value); onPageChange(0) }}>
          <option value="all">Tüm yuvalar</option>{[1,2,3].map(n => <option key={n} value={n}>Yuva {n}</option>)}
        </select>
      </div>
      {types.length > 0 && <details className="adm-expand"><summary>En sık görülen olaylar</summary>
        <div className="adm-chip-row">{types.slice(0,12).map(([key,n]) =>
          <button key={key} type="button" aria-pressed={eventType === key} className="adm-chip"
            onClick={() => filter(eventType === key ? '' : key)}>{EVENT_TYPE_LABELS[key] ?? key} · {num(n)}</button>)}</div>
      </details>}
      {loading ? <QueryStatus loading error="" /> : <DataTable label="Oyuncu hareketleri" rows={rows} pageSize={pageSize}
        rowKey={r => r.id} empty="Eşleşen hareket yok." columns={[
          ['Tarih', r => formatDate(r.created_at)],
          ['Oyuncu', r => <>{r.user_id && onInspectPlayer ? <button className="adm-link-btn" onClick={() => onInspectPlayer(r.user_id!)}>{r.username}</button> : r.username}
            <div className="adm-sub">{r.is_guest ? r.guest_id?.slice(0,8) : r.email}</div></>],
          ['Yuva',r => r.slot],
          ['Olay', r => <span className={'adm-pill ' + eventPillTone(r.event_type)}>{EVENT_TYPE_LABELS[r.event_type] ?? r.event_type}</span>],
          ['Bölge ve tür', r => <>{region(r.region_id)}{r.species_id && <div className="adm-sub">{pretty(r.species_id)}</div>}</>],
          ['Ayrıntılar', r => <details><summary>{Object.entries(r.payload ?? {}).slice(0,2).map(([key,value]) =>
            typeof value === 'object' ? key : pretty(key) + ' · ' + String(value).slice(0,48)).join(' / ') || 'Göster'}</summary>
            <pre>{JSON.stringify(r.payload,null,2)}</pre></details>,undefined,'wide'],
        ]} />}
      <Pager total={total} page={page} pageSize={pageSize} onPage={onPageChange} busy={loading} />
    </Card>
  </div>
}
