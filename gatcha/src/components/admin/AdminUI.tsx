import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Download, Inbox, LoaderCircle, Search, X } from 'lucide-react'
import { downloadExportFile, rowsToCsv, type AccountRole } from '../../services/adminService'
import { WORLD_REGIONS } from '../../data/worldMaps'
import { PokemonSprite } from '../PokemonSprite'
import { ItemIcon, itemArt } from '../ItemIcon'

export const roleLabels: Record<AccountRole, string> = {
  player: 'Oyuncu', moderator: 'Moderatör', admin: 'Yönetici', super_admin: 'Üst yönetici',
}
export const actionLabels: Record<string, string> = {
  event_cancel: 'Etkinlik iptal edildi', event_restore: 'Etkinlik geri alındı', event_delete: 'Etkinlik silindi',
  event_pause: 'Etkinlik duraklatıldı', event_resume: 'Etkinlik etkinleştirildi',
  event_settings: 'Etkinlik ayarları', ban: 'Hesap yasaklandı', unban: 'Yasak kaldırıldı', role: 'Yetki değişti', note: 'Ekip notu',
  flag_slot: 'İncelemeye alındı', unflag_slot: 'İnceleme kapatıldı', send_gift: 'Hediye gönderildi',
  access_granted: 'Panel girişi', access_denied: 'Giriş reddedildi', purge_telemetry: 'Eski veriler temizlendi',
  create_announcement: 'Duyuru oluşturuldu', update_announcement: 'Duyuru güncellendi',
  delete_announcement: 'Duyuru silindi', upsert_announcement: 'Duyuru kaydedildi',
}
const itemLabels: Record<string, string> = {
  gold: 'Altın', pokeball: 'Poké Topu', greatball: 'Süper Top', ultraball: 'Ultra Top', masterball: 'Usta Top',
  potion: 'İksir', superPotion: 'Süper İksir', hyperPotion: 'Hiper İksir', revive: 'Canlandırıcı',
  evoCrystal: 'Evrim kristali', skillShard: 'Hamle parçası', summonOrb: 'Çağırma küresi',
  summonShard: 'Küre parçası', xpCandyS: 'Deneyim şekeri S', xpCandyM: 'Deneyim şekeri M', xpCandyL: 'Deneyim şekeri L',
}
export const num = (value?: number | null) => value == null ? '—' : value.toLocaleString('tr-TR', { maximumFractionDigits: 2 })
export const pct = (n: number, total: number) => total ? '%' + num(Math.round(n * 1000 / total) / 10) : '—'
export const pretty = (id?: string | null) => id ? id.replace(/[-_]/g, ' ').replace(/^./, c => c.toUpperCase()) : '—'
export const region = (id?: string | null) => WORLD_REGIONS.find(r => r.id === id)?.name ?? pretty(id)
export const errorText = (e: unknown) => e instanceof Error ? e.message : 'İşlem tamamlanamadı.'
export function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  return minutes >= 60 ? Math.floor(minutes / 60) + ' sa ' + minutes % 60 + ' dk' : minutes ? minutes + ' dk' : Math.max(0, Math.floor(seconds)) + ' sn'
}
export function formatDate(iso?: string | null) {
  if (!iso || !Number.isFinite(Date.parse(iso))) return '—'
  return new Date(iso).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', dateStyle: 'short', timeStyle: 'short' })
}

export function useSearch(value: string) {
  const [search, setSearch] = useState(value)
  useEffect(() => {
    const id = window.setTimeout(() => setSearch(value.trim()), value ? 300 : 0)
    return () => window.clearTimeout(id)
  }, [value])
  return search
}

export function useAdminQuery<T>(request: () => Promise<T>, revision: number, enabled = true) {
  const [result, setResult] = useState<{ request: () => Promise<T>; data: T } | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    if (!enabled) return
    void request().then(value => {
      if (active) setResult({ request, data: value })
    }).catch(err => {
      if (active) {
        setResult(null)
        setError(errorText(err))
      }
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [request, revision, enabled])
  const data = enabled && result?.request === request ? result.data : null
  return { data, loading: !enabled || loading || (!data && !error), error }
}

export function QueryStatus({ loading, error }: { loading: boolean; error: string }) {
  if (error) return <div className="adm-alert" role="alert">{error} Yeniden denemek için Yenile düğmesini kullanın.</div>
  return loading ? <div className="adm-loading" role="status"><LoaderCircle className="adm-spin" /> Veriler yükleniyor…</div> : null
}

export function Empty({ children = 'Henüz kayıt yok.' }: { children?: ReactNode }) {
  return <div className="adm-empty"><Inbox aria-hidden="true" />{children}</div>
}

export function Pokemon({ id, shiny, name, size = 40 }: { id: string; shiny?: boolean; name?: string; size?: number }) {
  return <span className="adm-mon">
    <span style={{ width: size, height: size }} aria-hidden="true">
      <PokemonSprite speciesId={id} name={name || id} side="front" shiny={shiny} still className="w-full h-full" />
    </span>
    <strong>{name || pretty(id)}{shiny && <small className="adm-shiny"> ✦ Shiny</small>}</strong>
  </span>
}

export function Item({ id }: { id: string }) {
  return <span className="adm-item">
    {Object.hasOwnProperty.call(itemArt, id) && <ItemIcon item={id as keyof typeof itemArt} className="adm-item-img" />}
    {itemLabels[id] ?? pretty(id)}
  </span>
}

export function SearchBox({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return <label className="adm-search">
    <Search size={18} aria-hidden="true" />
    <input className="adm-input" type="search" aria-label={label} placeholder={label} value={value} onChange={e => onChange(e.target.value)} />
  </label>
}

export function CsvButton({ rows, name, page }: { rows: object[]; name: string; page?: boolean }) {
  const title = page ? 'Görünen sayfayı CSV olarak indir' : 'CSV olarak indir'
  return <button className="adm-btn" type="button" title={title} aria-label={title} disabled={!rows.length}
    onClick={() => downloadExportFile(name + '.csv', '\uFEFF' + rowsToCsv(rows as Record<string, unknown>[]), 'text/csv;charset=utf-8')}>
    <Download size={16} /> CSV
  </button>
}

export function Card({ title, hint, actions, children, className = '' }: {
  title?: ReactNode; hint?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string
}) {
  return <section className={'adm-card ' + className}>
    {(title || actions) && <div className="adm-card-head">
      <div><h2 className="adm-card-title">{title}</h2>{hint && <div className="adm-sub">{hint}</div>}</div>
      {actions}
    </div>}
    {children}
  </section>
}

export function Metrics({ rows }: { rows: [string, ReactNode, ReactNode?][] }) {
  return <dl className="adm-metrics">{rows.map(([label,value,icon]) =>
    <div key={label}><dt>{icon}{label}</dt><dd>{typeof value === 'number' ? num(value) : value}</dd></div>,
  )}</dl>
}

export function Meter({ value, total }: { value: number; total: number }) {
  return <div className="adm-meter" aria-hidden="true"><i style={{ width: Math.max(0, Math.min(100, total ? value / total * 100 : 0)) + '%' }} /></div>
}

export function Pager({ total, page, pageSize, onPage, busy }: {
  total: number; page: number; pageSize: number; onPage: (index: number) => void; busy?: boolean
}) {
  if (total <= pageSize && !page) return null
  return <div className="adm-pager">
    <span aria-live="polite">{num(Math.min(total, page * pageSize + 1))}–{num(Math.min(total, (page + 1) * pageSize))} / {num(total)} kayıt</span>
    <div className="adm-controls">
      <button className="adm-btn adm-icon" type="button" aria-label="Önceki sayfa" disabled={busy || page === 0} onClick={() => onPage(page - 1)}><ChevronLeft /></button>
      <strong>{page + 1} / {Math.max(1, Math.ceil(total / pageSize))}</strong>
      <button className="adm-btn adm-icon" type="button" aria-label="Sonraki sayfa" disabled={busy || (page + 1) * pageSize >= total} onClick={() => onPage(page + 1)}><ChevronRight /></button>
    </div>
  </div>
}

type Column<T> = [string, (row: T) => ReactNode, ((row: T) => number | string)?, ('num' | 'wide')?]

export function DataTable<T>({ label, rows, columns, rowKey, pageSize = 12, empty }: {
  label: string; rows: T[]; columns: Column<T>[]; rowKey: (row: T) => string | number; pageSize?: number; empty?: string
}) {
  const [sort, setSort] = useState<{ index: number; desc: boolean }>()
  const [page, setPage] = useState(0)
  const get = sort && columns[sort.index]?.[2]
  const ordered = get ? rows.slice().sort((a, b) => {
    const av = get(a), bv = get(b)
    return (typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av).localeCompare(String(bv),'tr',{ numeric: true })) * (sort.desc ? -1 : 1)
  }) : rows
  if (!rows.length) return <Empty>{empty}</Empty>
  const current = Math.min(page, Math.ceil(rows.length / pageSize) - 1)
  return <>
    <div className="adm-table-wrap" role="region" aria-label={label} tabIndex={0}>
      <table className="adm-table" aria-label={label}>
        <thead><tr>{columns.map(([title,, getter, kind], index) => {
          const active = sort?.index === index
          const Icon = active ? (sort.desc ? ArrowDown : ArrowUp) : ArrowUpDown
          return <th key={title} data-cell={kind} scope="col" aria-sort={active ? (sort.desc ? 'descending' : 'ascending') : undefined}>
            {getter ? <button type="button" onClick={() => {
              setPage(0)
              setSort({ index, desc: active ? !sort.desc : kind === 'num' })
            }}>{title}<Icon size={14} /></button> : title}
          </th>
        })}</tr></thead>
        <tbody>{ordered.slice(current * pageSize, (current + 1) * pageSize).map(row =>
          <tr key={rowKey(row)}>{columns.map(([title, render,, kind]) =>
            <td key={title} data-cell={kind}>{render(row) ?? '—'}</td>)}</tr>,
        )}</tbody>
      </table>
    </div>
    <Pager page={current} total={rows.length} pageSize={pageSize} onPage={setPage} />
  </>
}

export function AdminDialog({ title, children, onClose, busy = false, wide = false }: {
  title: string; children: ReactNode; onClose: () => void; busy?: boolean; wide?: boolean
}) {
  const el = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const dialog = el.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={el} className={'adm-dialog' + (wide ? ' adm-dialog-wide' : '')} aria-labelledby={titleId}
    onCancel={e => { e.stopPropagation(); e.preventDefault(); if (!busy) onClose() }}>
    <div className="adm-card-head">
      <h2 id={titleId} className="adm-card-title">{title}</h2>
      <button className="adm-btn adm-icon" type="button" aria-label="Kapat" onClick={onClose} disabled={busy}><X /></button>
    </div>
    {children}
  </dialog>
}
