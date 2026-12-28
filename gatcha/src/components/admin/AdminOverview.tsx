import { useCallback, useEffect, useId, useRef, useState } from 'react'
import {
  Activity, AlertTriangle, Ban, ChartNoAxesCombined, ChevronRight, CircleAlert, Database, Flag, Megaphone,
  Monitor, ShieldCheck, Smartphone, Table2, Trash2, Users,
} from 'lucide-react'
import {
  adminPurgeOldTelemetry, fetchAdminOverview, type AdminAccessResult, type AdminDailyRow,
  type AdminOverviewData, type PlayerFilter,
} from '../../services/adminService'
import { BadgeIcon } from '../BadgeIcon'
import { ItemIcon } from '../ItemIcon'
import { PokemonSprite } from '../PokemonSprite'
import { AdminDialog, Card, CsvButton, DataTable, Empty, Meter, Metrics, QueryStatus, errorText, formatDuration, num, pct, pretty, useAdminQuery } from './AdminUI'

const series = [
  { title: 'Oyun', keys: ['battles_total', 'catches_total'], labels: ['Savaş', 'Yakalama'] },
  { title: 'Oturumlar', keys: ['cloud_sessions', 'guest_sessions'], labels: ['Kayıtlı', 'Misafir'] },
  { title: 'Savaş sonuçları', keys: ['battles_won', 'battles_lost'], labels: ['Galibiyet', 'Yenilgi'] },
  { title: 'Altın', keys: ['gold_earned', 'gold_spent'], labels: ['Kazanılan', 'Harcanan'] },
  { title: 'Etkinlikler', keys: ['gacha_pulls', 'quests_completed'], labels: ['Çağırma', 'Görev'] },
] as const
const dayText = (day: string) => new Date(day).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const axisValue = new Intl.NumberFormat('tr-TR', { notation: 'compact', maximumFractionDigits: 1 })

function Trend({ rows }: { rows: AdminDailyRow[] }) {
  const [index, setIndex] = useState(0)
  const [table, setTable] = useState(false)
  const [hover, setHover] = useState<number | null>(null)
  const name = useId().replace(/:/g, '')
  const wrap = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(560)
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const resize = new ResizeObserver(([entry]) => setWidth(Math.max(192, Math.round(entry.contentRect.width))))
    resize.observe(el)
    return () => resize.disconnect()
  }, [table, rows.length])

  const { keys, labels } = series[index]
  const last = rows.length - 1
  const firstDay = Date.parse(rows[0]?.day)
  const range = Date.parse(rows[last]?.day) - firstDay
  const max = rows.reduce((n, row) => Math.max(n,row[keys[0]],row[keys[1]]), 1)
  const unit = Math.pow(10, Math.floor(Math.log10(max / 4)))
  const step = Math.max(1, Math.ceil(max / (unit * 4)) * unit)
  const left = max >= 10000 ? 56 : 44
  const right = width - 24
  const x = (i: number) => range ? left + (Date.parse(rows[i].day) - firstDay) / range * (right - left) : (left + right) / 2
  const y = (value: number) => 204 - 188 * value / (step * 4)
  const selected = hover == null || !rows[hover] ? null : hover
  const ticks = Math.max(1, Math.min(rows.length, Math.floor((right - left) / 72) + 1))
  const selectedDay = rows[selected ?? last]
  return <Card title="Günlük hareketler" className="adm-trends" actions={<div className="adm-controls">
    <select className="adm-select" aria-label="Grafik verisi" value={index} onChange={e => setIndex(Number(e.target.value))}>
      {series.map((s, i) => <option key={s.title} value={i}>{s.title}</option>)}
    </select>
    <button className="adm-btn adm-icon" title={table ? 'Grafiği göster' : 'Tabloyu göster'} aria-label={table ? 'Grafiği göster' : 'Tabloyu göster'}
      onClick={() => { setTable(!table); setHover(null) }}>{table ? <ChartNoAxesCombined /> : <Table2 />}</button>
  </div>}>
    {!rows.length ? <Empty>Bu dönemde hareket kaydedilmedi.</Empty> : table ?
      <DataTable rows={rows} rowKey={r => r.day} label="Günlük hareketler" pageSize={7} columns={[
        ['Gün (UTC)', r => r.day, r => r.day],
        [labels[0], r => num(r[keys[0]]), r => r[keys[0]], 'num'],
        [labels[1], r => num(r[keys[1]]), r => r[keys[1]], 'num'],
      ]} /> : <>
      <div className="adm-legend">{keys.map((key,i) => <span key={key}>
        <i />{labels[i]} <strong>{num(rows.reduce((n,row) => n + row[key], 0))}</strong>
      </span>)}</div>
      <div className="adm-plot" ref={wrap} tabIndex={0} role="slider" aria-label="Günlük değerler, UTC"
        aria-valuemin={0} aria-valuemax={last} aria-valuenow={selected ?? last}
        aria-valuetext={selectedDay.day + ', ' + keys.map((key,i) => labels[i] + ' ' + num(selectedDay[key])).join(', ')}
        onFocus={() => setHover(h => h ?? last)} onBlur={() => setHover(null)}
        onKeyDown={e => {
          const i = selected ?? last
          const keyToDay: Record<string, number> = { ArrowLeft: i - 1, ArrowDown: i - 1, ArrowRight: i + 1, ArrowUp: i + 1, Home: 0, End: last }
          if (e.key in keyToDay) {
            e.preventDefault()
            setHover(Math.max(0, Math.min(last, keyToDay[e.key])))
          }
        }}
        onPointerMove={e => {
          const px = e.clientX - e.currentTarget.getBoundingClientRect().left
          setHover(rows.reduce((a,_,i) => Math.abs(x(i) - px) < Math.abs(x(a) - px) ? i : a, 0))
        }} onPointerLeave={e => { if (e.pointerType === 'mouse') setHover(null) }}>
        <svg width="100%" height="244" viewBox={'0 0 ' + width + ' 244'} aria-hidden="true">
          <defs>{keys.map((key,i) => <linearGradient key={key} id={name + i} x1="0" y1="0" x2="0" y2="1">
            <stop stopColor={'var(--series-' + i + ')'} stopOpacity=".2" />
            <stop offset="1" stopColor={'var(--series-' + i + ')'} stopOpacity=".01" />
          </linearGradient>)}</defs>
          {[0,1,2,3,4].map(t => <g key={t}>
            <text x={left - 12} y={y(step*t)+4} textAnchor="end">{axisValue.format(step*t)}</text>
            <line x1={left} x2={right} y1={y(step*t)} y2={y(step*t)} stroke="var(--adm-line)" strokeDasharray={t ? '4 4' : ''} />
          </g>)}
          {Array.from({ length: ticks }, (_, i) => {
            const ratio = ticks === 1 ? 0.5 : i / (ticks - 1)
            return <text key={i} x={left + ratio * (right-left)} y="232" textAnchor="middle">
              {dayText(new Date(firstDay + Math.round(range / 86400000 * ratio) * 86400000).toISOString())}
            </text>
          })}
          {keys.map((key, i) => {
            const path = rows.map((r,j) => (j ? 'L' : 'M') + x(j) + ' ' + y(r[key])).join(' ')
            const color = 'var(--series-' + i + ')'
            return <g key={key}>
              <path d={path + ' L' + x(last) + ' 204 L' + x(0) + ' 204Z'} fill={'url(#' + name + i + ')'} />
              <path d={path} fill="none" stroke={color} strokeWidth="3" strokeDasharray={i ? '8 6' : undefined} strokeLinejoin="round" strokeLinecap="round" />
              {rows.map((r,j) => rows.length <= 14 || j === selected || j === last ?
                <circle key={r.day} cx={x(j)} cy={y(r[key])} r={selected === j ? 5 : 3.5} fill={color} stroke="var(--adm-surface)" strokeWidth="2" /> : null)}
            </g>
          })}
          {selected !== null && <line x1={x(selected)} x2={x(selected)} y1={12} y2={204} stroke="var(--adm-muted)" strokeDasharray="3 5" />}
        </svg>
        {selected !== null && <div className="adm-tooltip" aria-hidden="true" style={{ left: Math.max(0, Math.min(width - 164, x(selected) + (x(selected) > width / 2 ? -176 : 12))) }}>
          <strong>{dayText(selectedDay.day)} · UTC</strong>
          {keys.map((key,i) => <div key={key}>{labels[i]} <b>{num(selectedDay[key])}</b></div>)}
        </div>}
      </div>
    </>}
    <div className="adm-between adm-sub"><span>{rows.length ? 'Kayıt olan günler · UTC' : 'Günlük veriler · UTC'}</span><CsvButton name="gunluk-hareketler" rows={rows} /></div>
  </Card>
}

type Destination = PlayerFilter | 'security' | 'announcements'
interface OverviewProps {
  days: number
  revision: number
  access: AdminAccessResult
  onOpen: (target: Destination) => void
  onToast: (text: string) => void
  onRefresh: () => void
}

function Splits({ data }: { data: AdminOverviewData }) {
  const [by, setBy] = useState('account')
  const choices = [
    ['account','Hesap'], ['devices','Cihaz'], ['languages','Dil'], ['themes','Tema'], ['versions','Sürüm'],
  ]
  const source = by === 'account' ? { Kayıtlı: data.kpis.cloudSessions, Misafir: data.kpis.guestSessions } :
    data.splits[by as keyof typeof data.splits]
  const entries = Object.entries(source ?? {}).sort((a,b) => b[1] - a[1])
  const total = entries.reduce((n,[,v]) => n + v, 0)
  const labels: Record<string,string> = { mobile: 'Mobil', desktop: 'Masaüstü', tablet: 'Tablet', tr: 'Türkçe', en: 'İngilizce', unknown: 'Bilinmiyor' }
  const colors = ['var(--series-0)', 'var(--series-1)', '#f6ae38', '#9874ec', '#f76c83', '#38a5d6', '#ac8741', '#8995ac']
  let start = 0
  const gradient = entries.map(([,n],i) => {
    const from = start
    start += total ? n / total * 100 : 0
    return colors[i % colors.length] + ' ' + from + '% ' + start + '%'
  }).join(',')
  return <Card title="Oturum dağılımı" actions={<select aria-label="Oturum kırılımı" className="adm-select" value={by} onChange={e => setBy(e.target.value)}>
    {choices.map(([id,title]) => <option key={id} value={id}>{title}</option>)}
  </select>}>
    {!total ? <Empty>Bu dönemde oturum yok.</Empty> : <div className="adm-distribution">
      <div className="adm-ring" style={{ background: 'conic-gradient(' + gradient + ')' }}>
        <div><strong>{num(total)}</strong><span>Oturum</span></div>
      </div>
      <div className="adm-ring-labels">{entries.map(([key,n],i) =>
        <div key={key}><i style={{ background: colors[i % colors.length] }} />
          <span>{key === 'desktop' ? <Monitor size={16} /> : key === 'mobile' ? <Smartphone size={16} /> : null}{labels[key] ?? pretty(key)}</span>
          <b>{num(n)}</b><small>{pct(n,total)}</small>
        </div>)}</div>
    </div>}
    <div className="adm-between adm-sub">Ortalama oturum <strong>{formatDuration(data.kpis.avgSessionSec)}</strong></div>
  </Card>
}

function Storage({ data, access, onToast, onRefresh }: Pick<OverviewProps,'access' | 'onToast' | 'onRefresh'> & { data: AdminOverviewData }) {
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return <Card title={<><Database size={18} /> Veri saklama</>} actions={access.role === 'super_admin' &&
    <button className="adm-btn" onClick={() => { setError(''); setConfirm(true) }}><Trash2 size={16} /> Eski kayıtları temizle</button>}>
    <Metrics rows={[
      ['Veritabanı', num(data.storage.dbSizeMb) + ' MB'], ['Ham olay', data.storage.rawEvents], ['Oturum', data.storage.sessions],
      ['Ekonomi işlemi', data.storage.economyLedger], ['Çağırma kaydı', num(data.storage.gachaLogs ?? data.kpis.totalGachaLogs)],
    ]} />
    {confirm && <AdminDialog title="Eski kayıtları temizle" onClose={() => setConfirm(false)} busy={busy}>
      <p>60 günden eski ham olaylar ve oturumlar kalıcı olarak silinecek. Oyuncu kayıtları, çağırmalar ve özet veriler korunacak.</p>
      {error && <div role="alert" className="adm-alert">{error}</div>}
      <div className="adm-actions">
        <button type="button" disabled={busy} className="adm-btn" onClick={() => setConfirm(false)}>Vazgeç</button>
        <button type="button" disabled={busy} className="adm-btn adm-btn-danger" onClick={async () => {
          setBusy(true)
          try {
            const res = await adminPurgeOldTelemetry(60)
            if (!res.ok) throw new Error('Temizleme tamamlanamadı.')
            setConfirm(false)
            onToast(num(res.deleted_events) + ' olay ve ' + num(res.deleted_sessions) + ' oturum silindi.')
            onRefresh()
          } catch (e) { setError(errorText(e)) }
          finally { setBusy(false) }
        }}>Kalıcı olarak sil</button>
      </div>
    </AdminDialog>}
  </Card>
}

export function AdminOverview({ days, revision, access, onOpen, onToast, onRefresh }: OverviewProps) {
  const request = useCallback(() => fetchAdminOverview(days), [days])
  const { data, error, loading } = useAdminQuery(request, revision)
  if (!data) return <QueryStatus loading={loading} error={error} />
  const { kpis: k, funnel: f } = data
  const period = days === 365 ? 'Son 1 yıl' : 'Son ' + days + ' gün'
  const stats = [
    ['Kayıtlı oyuncu', k.totalUsers, 'Tüm hesaplar', 'pikachu'],
    ['Aktif oyuncu', k.livePlayers15m, 'Son 15 dakika', 'bulbasaur'],
    ['Savaş', k.battlesTotal, period, 'charizard'],
    ['Yakalama', k.catchesTotal, period, 'squirtle'],
  ] as const
  const stages = [
    ['Karakter oluşturan', f.createdSlot, <ItemIcon item="bag" key="bag" />],
    ['3+ Pokémon yakalayan', f.caught3Plus, <ItemIcon item="pokeball" key="ball" />],
    ['İlk rozetini alan', f.badge1, <BadgeIcon key="one" badgeId="meadow-badge" />],
    ['3+ rozet kazanan', f.badge3, <BadgeIcon key="three" badgeId="tectonic-badge" />],
    ['6 rozeti tamamlayan', f.badge6, <BadgeIcon key="six" badgeId="apex-badge" />],
    ['Apex Kulesi’ne giren', f.apexTower, <BadgeIcon key="apex" badgeId="astral-badge" />],
  ] as const
  const links = [
    { title: 'İncelenen yuva', count: k.flaggedSlots, icon: Flag, to: access.moderation ? 'review' : 'flagged', color: 'amber' },
    ...(access.moderation ? [{ title: 'Yasaklı hesap', count: k.bannedUsers, icon: Ban, to: 'banned', color: 'red' }] : []),
    { title: 'Güvenlik olayı · 24 sa', count: k.anticheat24h, icon: AlertTriangle, to: 'security', color: 'blue' },
    ...(access.role === 'moderator' ? [] : [{ title: 'Yayındaki duyuru', count: k.activeAnnouncements, icon: Megaphone, to: 'announcements', color: 'purple' }]),
  ] as const
  return <div className="adm-stack" aria-busy={loading}>
    <section className="adm-highlights" aria-label="Öne çıkan veriler">
      {stats.map(([label,n,hint,id]) => <div className="adm-highlight" key={id} data-species={id}>
        <div><h2>{label}</h2><strong data-large={num(n).length > 6}>{num(n)}</strong><p>{id === 'bulbasaur' && <i />}{hint}</p></div>
        <div className="adm-highlight-art" aria-hidden="true">
          <PokemonSprite speciesId={id} name={id} side="front" still className="adm-highlight-mon" />
        </div>
      </div>)}
    </section>
    <div className="adm-overview-grid">
      <Trend rows={data.daily} />
      <section className="adm-card adm-shortcuts">
        <div className="adm-landscape">
          <h2><ShieldCheck size={21} /> Yönetim özeti</h2>
          <PokemonSprite speciesId="dragonite" name="Dragonite" side="front" still className="adm-summary-mon" />
        </div>
        <div>{links.map(({ title, count, icon: Icon, to, color }) =>
          <button key={title} type="button" onClick={() => onOpen(to as Destination)}>
            <span data-tone={color}><Icon size={18} /></span>{title}<strong>{num(count)}</strong><ChevronRight size={16} />
          </button>)}</div>
      </section>
    </div>
    <div className="adm-grid-2">
      <Card title="Eğitmen ilerlemesi" hint={'Kayıtlı ' + num(f.registered) + ' hesap içinde · Tüm zamanlar'} actions={<button className="adm-link-btn" onClick={() => onOpen('all')}>Oyuncular<ChevronRight size={16} /></button>}>
        <div className="adm-stages">{stages.map(([title,n,icon]) =>
          <div key={title}><span>{icon}</span><div><div className="adm-between">{title}<b>{num(n)}</b></div>
            <Meter value={n} total={f.registered} /></div><small>{pct(n,f.registered)}</small></div>)}</div>
      </Card>
      <Splits data={data} />
    </div>
    <Card title={<><Activity size={18} /> Oyun etkinliği</>} hint={period + ' · Aktif oyuncu sayılarına misafirler de dahildir.'}>
      <Metrics rows={[
        ['Çağırma', k.gachaPulls, <ItemIcon item="summonOrb" />], ['Tamamlanan görev', k.questsCompleted],
        ['Bölge geçişi', num(k.totalRegionTravels)], ['24 sa aktif', k.dau], ['7 gün aktif', k.wau], ['30 gün aktif', k.mau],
      ]} />
    </Card>
    <Card title={<><Users size={18} /> Hesap ve sistem özeti</>}>
      <Metrics rows={[
        ['Profil', k.totalProfiles], ['Kayıt yuvası', k.totalSlots], ['Toplam oyun', formatDuration(k.totalPlaytimeMs / 1000)],
        ['Planlı duyuru', num(k.scheduledAnnouncements)], ['İstemci hatası · 24 sa', k.errors24h, <CircleAlert size={16} />],
      ]} />
    </Card>
    <Storage data={data} access={access} onToast={onToast} onRefresh={onRefresh} />
  </div>
}
