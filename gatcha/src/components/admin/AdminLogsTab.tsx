import { useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Download, FileText, Search } from 'lucide-react'
import {
  downloadExportFile,
  rowsToCsv,
  type AdminUserLogsData,
} from '../../services/adminService'

export const EVENT_TYPE_LABELS: Record<string, string> = {
  auth_event: 'Kimlik / Slot',
  region_travel: 'Bölge Warp',
  region_unlocked: 'Bölge Açıldı',
  gacha_pull: 'Gacha Çekilişi',
  orb_craft: 'Küre Birleştirme',
  battle_end: 'Savaş Sonucu',
  ball_throw: 'Top Atışı',
  item_event: 'Eşya / Drop',
  shop_tx: 'Market İşlemi',
  heal_camp: 'Şifa Kampı',
  team_action: 'Takım / PC',
  pokemon_action: 'Pokémon İşlemi',
  starter_picked: 'Başlangıç Seçimi',
  quest_event: 'Görev',
  badge_earned: 'Rozet',
  milestone_claimed: 'Kilometre Taşı',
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

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'medium' })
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
  const [expandedId, setExpandedId] = useState<number | null>(null)

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const sortedTypes = Object.entries(data?.typeCounts ?? {}).sort((a, b) => b[1] - a[1])

  return (
    <div className="adm-card" data-admin-user-logs>
      <div className="adm-card-head">
        <div>
          <h2 className="adm-card-title">
            <FileText className="h-4 w-4" /> Tüm Kullanıcı Logları ({total.toLocaleString()})
          </h2>
          <div className="adm-sub">Son {days} gün · Kimlik, Warp geçişi, savaş, market, takım, kamp, gacha ve hata kayıtları</div>
        </div>
        <div className="adm-controls">
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <Search className="h-3.5 w-3.5" style={{ position: 'absolute', left: 9, opacity: 0.6 }} />
            <input
              value={search}
              onChange={(e) => { onSearchChange(e.target.value); onPageChange(0) }}
              placeholder="Kullanıcı, olay, bölge, tür, JSON ara…"
              className="adm-input"
              style={{ paddingLeft: 28, width: 230 }}
              data-admin-logs-search
            />
          </div>
          <select
            aria-label="Olay türü"
            value={eventType}
            onChange={(e) => { onEventTypeChange(e.target.value); onPageChange(0) }}
            className="adm-select"
            data-admin-logs-type
          >
            <option value="">Tüm Olay Türleri</option>
            {Object.entries(EVENT_TYPE_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label} ({data?.typeCounts?.[key] ?? 0})
              </option>
            ))}
          </select>
          <select
            aria-label="Slot filtresi"
            value={slotFilter}
            onChange={(e) => { onSlotFilterChange(e.target.value); onPageChange(0) }}
            className="adm-select"
          >
            <option value="all">Tüm Slotlar</option>
            <option value="1">Slot 1</option>
            <option value="2">Slot 2</option>
            <option value="3">Slot 3</option>
          </select>
          <button
            type="button"
            className="adm-btn"
            disabled={!data?.logs.length}
            onClick={() => data && downloadExportFile(
              'user-logs.csv',
              rowsToCsv(data.logs as unknown as Array<Record<string, unknown>>),
              'text/csv;charset=utf-8',
            )}
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
          <button
            type="button"
            className="adm-btn"
            disabled={!data?.logs.length}
            onClick={() => data && downloadExportFile(
              'user-logs.json',
              JSON.stringify(data.logs, null, 2),
              'application/json',
            )}
          >
            <Download className="h-3.5 w-3.5" /> JSON
          </button>
        </div>
      </div>

      {/* Quick Type Distribution Chips */}
      {sortedTypes.length > 0 && (
        <div className="adm-chip-row">
          <button
            type="button"
            className={`adm-chip ${eventType === '' ? 'is-active' : ''}`}
            onClick={() => { onEventTypeChange(''); onPageChange(0) }}
          >
            Tümü ({total.toLocaleString()})
          </button>
          {sortedTypes.slice(0, 12).map(([key, cnt]) => (
            <button
              key={key}
              type="button"
              className={`adm-chip ${eventType === key ? 'is-active' : ''}`}
              onClick={() => { onEventTypeChange(eventType === key ? '' : key); onPageChange(0) }}
            >
              {EVENT_TYPE_LABELS[key] ?? key}: <strong>{cnt}</strong>
            </button>
          ))}
        </div>
      )}

      <div className="adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th>Tarih</th>
              <th>Kullanıcı</th>
              <th>Slot</th>
              <th>Olay</th>
              <th>Bölge / Tür</th>
              <th>Özet / Detay</th>
            </tr>
          </thead>
          <tbody>
            {loading && !data?.logs.length ? (
              <tr><td colSpan={6} className="adm-sub" style={{ textAlign: 'center', padding: '1.5rem' }}>Loglar yükleniyor…</td></tr>
            ) : !data?.logs.length ? (
              <tr><td colSpan={6} className="adm-sub" style={{ textAlign: 'center', padding: '1.5rem' }}>Bu filtrelerle eşleşen kullanıcı logu bulunamadı.</td></tr>
            ) : (
              data.logs.map((row) => {
                const isOpen = expandedId === row.id
                const payloadKeys = Object.keys(row.payload ?? {})
                const compactPreview = payloadKeys.length > 0
                  ? payloadKeys.slice(0, 3).map((k) => `${k}: ${String(row.payload[k])}`).join(' · ')
                  : '—'
                return (
                  <tr key={row.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDate(row.created_at)}</td>
                    <td>
                      {row.user_id && onInspectPlayer ? (
                        <button
                          type="button"
                          className="adm-link-btn"
                          onClick={() => onInspectPlayer(row.user_id!)}
                        >
                          {row.username}
                        </button>
                      ) : (
                        <strong>{row.username}</strong>
                      )}
                      <div className="adm-sub">
                        {row.is_guest ? `Misafir (${row.guest_id?.slice(0, 8) ?? '—'})` : (row.email ?? '—')}
                      </div>
                    </td>
                    <td>{row.slot ? `S${row.slot}` : '—'}</td>
                    <td>
                      <span className={`adm-pill ${eventPillTone(row.event_type)}`}>
                        {EVENT_TYPE_LABELS[row.event_type] ?? row.event_type}
                      </span>
                    </td>
                    <td>
                      <div>{row.region_id ?? '—'}</div>
                      {row.species_id && <div className="adm-sub">{row.species_id}</div>}
                    </td>
                    <td style={{ maxWidth: 320 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                        <span className="adm-sub" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 230 }}>
                          {compactPreview}
                        </span>
                        {payloadKeys.length > 0 && (
                          <button
                            type="button"
                            className="adm-btn"
                            style={{ padding: '0.2rem 0.45rem', fontSize: '0.68rem' }}
                            onClick={() => setExpandedId(isOpen ? null : row.id)}
                          >
                            {isOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                            JSON
                          </button>
                        )}
                      </div>
                      {isOpen && (
                        <pre className="adm-json-pre">{JSON.stringify(row.payload, null, 2)}</pre>
                      )}
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="adm-pager">
        <span className="adm-sub">
          Sayfa {page + 1} / {totalPages} · Toplam {total.toLocaleString()} kayıt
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
  )
}
