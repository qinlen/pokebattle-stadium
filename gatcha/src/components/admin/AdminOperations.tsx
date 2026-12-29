import { useCallback, useState } from 'react'
import { fetchAdminEvents, fetchAdminSecurityHealth } from '../../services/adminService'
import { ReleaseTranslations } from './ReleaseTranslations'
import { AdminAnnouncementStudio } from './AdminAnnouncementStudio'
import { DecisionDetails, ReviewReason } from './AdminModeration'
import { Card, DataTable, Item, QueryStatus, SearchBox, actionLabels, formatDate, num, useAdminQuery } from './AdminUI'

interface Props {
  announcements: boolean
  events: boolean
  revision: number
  days: number
  onInspect: (id: string) => void
  onToast: (text: string) => void
  onRefresh: () => void
}

export function AdminOperations({ announcements, events, days, revision, onInspect, onToast, onRefresh }: Props) {
  const [search, setSearch] = useState('')
  const [action, setAction] = useState('')
  const request = useCallback(() => fetchAdminSecurityHealth(days), [days])
  const { data, error, loading } = useAdminQuery(request, revision, !events)
  const list = useAdminQuery(fetchAdminEvents, revision, events)
  if (events) return list.data ? <AdminAnnouncementStudio events announcements={list.data}
    onSaved={async () => onRefresh()} onToast={onToast} /> : <QueryStatus error={list.error} loading={list.loading} />
  if (!data) return <QueryStatus error={error} loading={loading} />
  const player = (id?: string | null, name?: string | null) => id ?
    <button className="adm-link-btn" onClick={() => onInspect(id)}>{name || id.slice(0,8)}</button> : '—'
  if (announcements) return <>
    <AdminAnnouncementStudio events={false} announcements={data.announcements.filter(a => (a.event_kind ?? 'none') === 'none')}
      onSaved={async () => onRefresh()} onToast={onToast} />
    <ReleaseTranslations />
    <Card title="Gönderilen hediyeler" hint="Son 30 teslimat · TSİ">
      <DataTable label="Gönderilen hediyeler" rows={data.gifts} rowKey={g => g.id} columns={[
        ['Tarih',g => formatDate(g.created_at),g => g.created_at], ['Oyuncu',g => player(g.user_id,g.username),g => g.username],
        ['Başlık',g => g.title], ['Yuva',g => g.claimed_slot || g.slot || 'Tümü'],
        ['Hediye',g => <div>{Object.entries(g.rewards).map(([key,n]) => <div key={key} className="adm-between"><Item id={key} /> ×{num(n)}</div>)}</div>],
        ['Durum',g => g.claimed_at ? 'Alındı · ' + formatDate(g.claimed_at) : 'Bekliyor'],
      ]} />
    </Card>
  </>
  const needle = search.trim().toLocaleLowerCase('tr')
  const audit = data.audit.filter(a => (!action || a.action === action) &&
    [a.actor,a.actor_email,a.target,a.target_user_id,a.details?.reason].join(' ').toLocaleLowerCase('tr').includes(needle))
  return <>
    <Card title="İnceleme olayları" hint={'Son ' + days + ' gün · En yeni 80 olay · Bayrağı kaldırılan kayıtlar da gösterilir.'}>
      <DataTable label="İnceleme olayları" rows={data.anticheat} rowKey={r => r.id} columns={[
        ['Oyuncu',r => player(r.user_id,r.username),r => r.username],
        ['Yuva',r => r.slot,r => r.slot], ['İşlem',r => <span className="adm-pill adm-pill-warn">{r.severity === 'flag' ? 'Bayraklandı' : r.severity}</span>],
        ['Neden ve tarih',r => <><b>{r.code}</b><ReviewReason code={r.code} event={r} /></>,r => r.created_at,'wide'],
      ]} />
    </Card>
    <Card title="Yetkili işlem günlüğü" hint="En yeni 80 işlem · TSİ">
      <div className="adm-filters">
        <SearchBox label="Yetkili, oyuncu veya gerekçe ara" value={search} onChange={setSearch} />
        <select className="adm-select" aria-label="İşlem türü" value={action} onChange={e => setAction(e.target.value)}>
          <option value="">Tüm işlemler</option>
          {[...new Set(data.audit.map(r => r.action))].map(id => <option key={id} value={id}>{actionLabels[id] || id}</option>)}
        </select>
      </div>
      <DataTable key={action + search} label="Yetkili işlemleri" rows={audit} rowKey={r => r.id} columns={[
        ['Tarih',r => formatDate(r.created_at),r => r.created_at],
        ['Yetkili',r => r.actor || r.actor_email || r.actor_user_id?.slice(0,8)],
        ['İşlem',r => <>{actionLabels[r.action] || r.action}{!r.allowed && <div className="adm-pill adm-pill-danger">Reddedildi</div>}</>,r => r.action],
        ['Oyuncu',r => player(r.target_user_id,r.target)], ['Açıklama',r => <DecisionDetails action={r.action} details={r.details} />,undefined,'wide'],
      ]} />
    </Card>
    <Card title="İstemci hataları" hint={'Son ' + days + ' gün · En yeni 60 hata · TSİ'}>
      <DataTable label="İstemci hataları" rows={data.errors} rowKey={r => r.id} columns={[
        ['Tarih',r => formatDate(r.created_at),r => r.created_at],
        ['Hesap',r => r.is_guest ? 'Misafir · ' + (r.guest_id?.slice(0,8) || '—') : player(r.user_id)],
        ['Yuva',r => r.slot], ['Hata',r => <details><summary>{String(r.payload?.message || 'Ayrıntılar')}</summary>
          <pre>{JSON.stringify(r.payload,null,2)}</pre></details>,undefined,'wide'],
      ]} />
    </Card>
  </>
}
