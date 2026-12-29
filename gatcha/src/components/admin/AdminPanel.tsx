import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft, BookOpen, CalendarDays, CheckCircle2, Coins, Compass, FileClock,
  LayoutDashboard, LoaderCircle, LockKeyhole, Megaphone, Menu, Moon, RefreshCw, ShieldAlert,
  ShieldCheck, Sparkles, Sun, Swords, Users, X, Zap, type LucideIcon,
} from 'lucide-react'
import type { ThemeMode } from '../../types/battle'
import { checkAdminAccess, fetchAdminGachaLogs, fetchAdminUserLogs, type AdminAccessResult, type PlayerFilter } from '../../services/adminService'
import { ItemIcon } from '../ItemIcon'
import { PokemonSprite } from '../PokemonSprite'
import { BadgeIcon } from '../BadgeIcon'
import { AdminLogsTab } from './AdminLogsTab'
import { AdminGachaLogsTab } from './AdminGachaLogsTab'
import { AdminOverview } from './AdminOverview'
import { AdminDirectory, PlayerInspector } from './AdminPlayers'
import { AdminReports } from './AdminReports'
import { AdminOperations } from './AdminOperations'
import { AdminDialog, QueryStatus, errorText, formatDate, roleLabels, useAdminQuery, useSearch } from './AdminUI'
import './AdminPanel.css'

type AdminTab = 'overview' | 'players' | 'moderation' | 'logs' | 'gacha' | 'pokemon' | 'skills' | 'battles' | 'economy' | 'quests' | 'liveops' | 'announcements' | 'events'
type Page = { id: AdminTab; label: string; icon: LucideIcon; period?: boolean }
const groups: { label: string; pages: Page[] }[] = [
  { label: 'Yönetim', pages: [
    { id: 'overview', label: 'Genel bakış', icon: LayoutDashboard, period: true },
    { id: 'players', label: 'Oyuncular', icon: Users },
    { id: 'moderation', label: 'Moderasyon', icon: ShieldCheck },
    { id: 'events', label: 'Etkinlikler', icon: CalendarDays },
    { id: 'announcements', label: 'Duyurular', icon: Megaphone },
  ] },
  { label: 'Oyun verileri', pages: [
    { id: 'pokemon', label: 'Pokémon', icon: BookOpen },
    { id: 'skills', label: 'Hamleler', icon: Zap },
    { id: 'battles', label: 'Savaşlar ve eşyalar', icon: Swords, period: true },
    { id: 'economy', label: 'Ekonomi', icon: Coins, period: true },
    { id: 'quests', label: 'Görevler ve dünya', icon: Compass },
  ] },
  { label: 'Kayıtlar', pages: [
    { id: 'logs', label: 'Oyuncu hareketleri', icon: FileClock, period: true },
    { id: 'gacha', label: 'Çağırma geçmişi', icon: Sparkles, period: true },
    { id: 'liveops', label: 'Güvenlik günlüğü', icon: ShieldAlert, period: true },
  ] },
]

export interface AdminPanelProps {
  themeMode: ThemeMode
  banned?: boolean
  onBanned: () => void
  onRestored: () => void
  userEmail: string | null
  onToggleTheme: () => void
  onSignIn: (email: string, password: string, remember: boolean) => Promise<string | null>
  onExit: () => void
}


function Brand() {
  return <div className="adm-brand">
    <ItemIcon item="pokeball" className="adm-brand-ball" />
    <div>PokéBattle<span>Yönetim paneli</span></div>
  </div>
}

export function AdminPanel(props: AdminPanelProps) {
  const { themeMode, userEmail, onToggleTheme, onSignIn, onExit, banned, onBanned, onRestored } = props
  const [checking, setChecking] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [access, setAccess] = useState<AdminAccessResult | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!banned || !userEmail) return
    let alive = true
    setChecking(true)
    void checkAdminAccess().then(result => {
      if (!alive) return
      setChecking(false)
      setAccess(result)
      if (!result.unavailable && !result.banned) onRestored()
    })
    return () => { alive = false }
  }, [banned, userEmail, attempt, onRestored])
  useEffect(() => {
    let alive = true
    if (banned) return
    setAccess(null)
    if (userEmail) {
      void checkAdminAccess().then(result => {
        if (!alive) return
        if (result.banned) onBanned()
        else if (result.isAdmin || result.unavailable) setAccess(result)
        else onExit()
      })
    }
    return () => { alive = false }
  }, [userEmail, onExit, banned, onBanned, attempt])
  if (!banned && userEmail && access?.isAdmin && access.email?.toLowerCase() === userEmail.toLowerCase()) {
    return <Dashboard key={access.userId} access={access} themeMode={themeMode} onExit={onExit} onToggleTheme={onToggleTheme} />
  }
  return <main className="adm-root adm-gate" data-theme={themeMode}>
    <section className="adm-gate-card">
      <div className="adm-landscape"><PokemonSprite speciesId="pikachu" name="Pikachu" side="front" still className="adm-gate-mon" /></div>
      <div className="adm-gate-body">
        <Brand />
        {banned ? <>
          <h1>Hesap erişimi askıda</h1>
          {access?.ban && <div className="adm-ban-details" role="status">
            <strong>Yasak gerekçesi</strong><p>{access.ban.reason}</p>
            <strong>{access.ban.expires_at ? 'Bitiş · ' + formatDate(access.ban.expires_at) + ' TSİ' : 'Süresiz yasak'}</strong>
          </div>}
          <p>{access?.unavailable ? 'Gerekçe alınamadı. Bağlantınızı kontrol edin.' : 'Bu hesabın çevrimiçi oyun erişimi kısıtlandı. Kayıtlarınız korunuyor.'}</p>
          <button type="button" className="adm-btn" disabled={checking} onClick={() => setAttempt(n => n + 1)}>
            <RefreshCw size={16} />{checking ? 'Kontrol ediliyor…' : 'Erişimi tekrar kontrol et'}
          </button>
        </> : userEmail && access?.unavailable ? <>
          <p role="alert" className="adm-alert">Yetkiniz doğrulanamadı. Bağlantınızı kontrol edip tekrar deneyin.</p>
          <button type="button" className="adm-btn adm-btn-primary" onClick={() => setAttempt(n => n + 1)}>
            <RefreshCw size={16} /> Tekrar dene
          </button>
        </> : userEmail ? <div className="adm-loading" role="status"><LoaderCircle className="adm-spin" /> Yetkiniz kontrol ediliyor…</div> :
          <form className="adm-stack" onSubmit={async e => {
            e.preventDefault()
            if (busy) return
            const values = new FormData(e.currentTarget)
            setBusy(true)
            setError('')
            try {
              const err = await onSignIn(String(values.get('email')), String(values.get('password')), values.has('remember'))
              if (err) setError(err)
            } catch (err) { setError(errorText(err)) }
            finally { setBusy(false) }
          }}>
            <div><h1>Yetkili girişi</h1><p className="adm-sub">Yönetici veya moderatör hesabınızla giriş yapın.</p></div>
            <label className="adm-field">E-posta<input type="email" name="email" autoComplete="email" required className="adm-input" /></label>
            <label className="adm-field">Şifre<input type="password" name="password" autoComplete="current-password" required className="adm-input" /></label>
            <label className="adm-check"><input name="remember" type="checkbox" /> Beni hatırla</label>
            {error && <div className="adm-alert" role="alert">{error}</div>}
            <button type="submit" className="adm-btn adm-btn-primary" disabled={busy}><LockKeyhole size={16} />{busy ? 'Doğrulanıyor…' : 'Giriş yap'}</button>
          </form>}
        <button className="adm-btn" type="button" onClick={onExit}><ArrowLeft size={16} /> {banned ? 'Oturumu kapat' : 'Oyuna dön'}</button>
      </div>
    </section>
  </main>
}

function Dashboard({ access, themeMode, onExit, onToggleTheme }: Pick<AdminPanelProps, 'themeMode' | 'onExit' | 'onToggleTheme'> & { access: AdminAccessResult }) {
  const [tab, setTab] = useState<AdminTab>('overview')
  const [filter, setFilter] = useState<PlayerFilter>('all')
  const [days, setDays] = useState(30)
  const [revision, setRevision] = useState(0)
  const [player, setPlayer] = useState<string | null>(null)
  const [drawer, setDrawer] = useState(false)
  const [toast, setToast] = useState('')
  const main = useRef<HTMLElement>(null)
  const page = groups.flatMap(g => g.pages).find(p => p.id === tab)!
  const refresh = useCallback(() => setRevision(r => r + 1), [])
  const navigate = (next: AdminTab, target?: PlayerFilter) => {
    setTab(next)
    setFilter(target ?? (next === 'moderation' ? 'review' : 'all'))
    setDrawer(false)
    requestAnimationFrame(() => {
      window.scrollTo(0, 0)
      main.current?.focus({ preventScroll: true })
    })
  }

  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(''), 4500)
    return () => window.clearTimeout(id)
  }, [toast])

  const navigation = <nav className="adm-nav" aria-label="Yönetim sayfaları">
    {groups.map(group => <div key={group.label}>
      <h2>{group.label}</h2>
      {group.pages.map(({ id, icon: Icon, label }) => {
        if (((id === 'announcements' || id === 'events') && access.role === 'moderator') || (id === 'moderation' && !access.moderation)) return null
        return <button key={id} type="button" aria-current={id === tab ? 'page' : undefined} data-admin-tab={id}
          onClick={() => navigate(id)}><Icon size={19} /><span>{label}</span></button>
      })}
    </div>)}
  </nav>
  const profile = <div className="adm-account">
    <BadgeIcon badgeId="apex-badge" className="adm-account-badge" />
    <div><strong>{access.username}</strong><span>{roleLabels[access.role!]}</span></div>
  </div>
  const common = { revision, days }
  return <div className="adm-root adm-shell" data-theme={themeMode} data-admin-panel="ready">
    <a href="#adm-content" className="adm-skip" onClick={e => { e.preventDefault(); main.current?.focus() }}>İçeriğe geç</a>
    <aside className="adm-sidebar"><Brand />{navigation}{profile}</aside>
    {drawer && <AdminDialog title="Yönetim menüsü" onClose={() => setDrawer(false)}>{navigation}{profile}</AdminDialog>}
    <main className="adm-main" id="adm-content" ref={main} tabIndex={-1}>
      <header className="adm-header">
        <div className="adm-heading">
          <button className="adm-btn adm-icon adm-menu" aria-label="Menüyü aç" aria-haspopup="dialog" onClick={() => setDrawer(true)}><Menu /></button>
          <h1>{page.label}</h1>
        </div>
        <div className="adm-controls">
          {page.period && <label className="adm-period">
            <CalendarDays size={17} />
            <select aria-label="Tarih aralığı" value={days} onChange={e => setDays(Number(e.target.value))} className="adm-select">
              {[7,30,90,365].map(n => <option key={n} value={n}>Son {n === 365 ? '1 yıl' : n + ' gün'}</option>)}
            </select>
          </label>}
          <button type="button" className="adm-btn adm-icon" onClick={refresh} title="Yenile" aria-label="Yenile">
            <RefreshCw key={revision} className={revision ? 'adm-refresh' : ''} />
          </button>
          <button type="button" className="adm-btn adm-icon" onClick={onToggleTheme} title="Tema değiştir" aria-label={themeMode === 'cyber' ? 'Pastel temaya geç' : 'Cyber temaya geç'}>
            {themeMode === 'cyber' ? <Sun /> : <Moon />}
          </button>
          <button type="button" className="adm-btn adm-return" onClick={onExit} aria-label="Oyuna dön"><ArrowLeft size={18} /><span>Oyuna dön</span></button>
        </div>
      </header>
      {toast && !player && <div className="adm-toast" role="status"><CheckCircle2 size={18} />{toast}<button aria-label="Bildirimi kapat" onClick={() => setToast('')}><X size={16} /></button></div>}
      {!access.moderation && <p className="adm-warning">Hesap yasakları ve rol yönetimi için sunucu güncellemesi gerekiyor (0010).</p>}
      {tab === 'overview' && <AdminOverview {...common} access={access} onOpen={(target) => navigate(
        target === 'security' ? 'liveops' : target === 'announcements' ? 'announcements' : target === 'all' || !access.moderation ? 'players' : 'moderation',
        target === 'security' || target === 'announcements' ? undefined : target,
      )} onToast={setToast} onRefresh={refresh} />}
      {(tab === 'players' || tab === 'moderation') && <AdminDirectory key={tab + filter} revision={revision} access={access}
        initialFilter={filter} moderation={tab === 'moderation'} onInspect={setPlayer} />}
      {tab === 'logs' && <ActivityLogs key={days} {...common} onInspectPlayer={setPlayer} />}
      {tab === 'gacha' && <SummonLogs key={days} {...common} onInspectPlayer={setPlayer} />}
      {(tab === 'pokemon' || tab === 'skills' || tab === 'battles' || tab === 'economy' || tab === 'quests') &&
        <AdminReports key={tab} tab={tab} {...common} />}
      {(tab === 'liveops' || tab === 'announcements' || tab === 'events') && <AdminOperations key={tab} {...common} events={tab === 'events'} announcements={tab === 'announcements'}
        onInspect={setPlayer} onToast={setToast} onRefresh={refresh} />}
    </main>
    {player && <PlayerInspector key={player} userId={player} revision={revision} access={access}
      onClose={() => setPlayer(null)} onRefresh={refresh} />}
  </div>
}

interface LogProps { revision: number; days: number; onInspectPlayer: (id: string) => void }
const pageSize = 50

function ActivityLogs({ days, revision, onInspectPlayer }: LogProps) {
  const [search, setSearch] = useState('')
  const [eventType, setEventType] = useState('')
  const [slot, setSlot] = useState('all')
  const [page, setPage] = useState(0)
  const query = useSearch(search)
  const request = useCallback(() => fetchAdminUserLogs({
    eventType, search: query, slot: slot === 'all' ? null : Number(slot), days, limit: pageSize, offset: page * pageSize,
  }), [days, eventType, page, query, slot])
  const state = useAdminQuery(request, revision, query === search.trim())
  return <>
    <QueryStatus loading={false} error={state.error} />
    <AdminLogsTab data={state.data} loading={state.loading} days={days} search={search} eventType={eventType} slotFilter={slot}
      page={page} pageSize={pageSize} onSearchChange={setSearch} onEventTypeChange={setEventType}
      onSlotFilterChange={setSlot} onPageChange={setPage} onInspectPlayer={onInspectPlayer} />
  </>
}

function SummonLogs({ days, revision, onInspectPlayer }: LogProps) {
  const [search, setSearch] = useState('')
  const [banner, setBanner] = useState('all')
  const [rarity, setRarity] = useState('all')
  const [shinyOnly, setShiny] = useState(false)
  const [page, setPage] = useState(0)
  const query = useSearch(search)
  const request = useCallback(() => fetchAdminGachaLogs({
    banner, rarity, shinyOnly, search: query, days, limit: pageSize, offset: page * pageSize,
  }), [banner, days, page, query, rarity, shinyOnly])
  const state = useAdminQuery(request, revision, query === search.trim())
  return <>
    <QueryStatus loading={false} error={state.error} />
    <AdminGachaLogsTab data={state.data} loading={state.loading} days={days} search={search} banner={banner} rarity={rarity}
      shinyOnly={shinyOnly} page={page} pageSize={pageSize} onBannerChange={setBanner} onRarityChange={setRarity}
      onShinyOnlyChange={setShiny} onSearchChange={setSearch} onPageChange={setPage} onInspectPlayer={onInspectPlayer} />
  </>
}
