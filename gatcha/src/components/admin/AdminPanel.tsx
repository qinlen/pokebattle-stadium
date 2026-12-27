import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  Compass,
  Download,
  FileText,
  Flag,
  Gift,
  Lock,
  Moon,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  Sun,
  Swords,
  Trash2,
  Users,
  Zap,
} from 'lucide-react'
import type { ThemeMode } from '../../types/battle'
import type { InventoryState } from '../../types/rpg'
import {
  adminPurgeOldTelemetry,
  adminSendGift,
  adminSetSlotFlag,
  checkAdminAccess,
  downloadExportFile,
  fetchAdminBattlesDropsBalls,
  fetchAdminEconomyGacha,
  fetchAdminGachaLogs,
  fetchAdminOverview,
  fetchAdminPlayerDetail,
  fetchAdminPlayers,
  fetchAdminPokemonAndSkills,
  fetchAdminQuestsWorld,
  fetchAdminSecurityHealth,
  fetchAdminUserLogs,
  rowsToCsv,
  type AdminAccessResult,
  type AdminBattlesDropsData,
  type AdminEconomyGachaData,
  type AdminGachaLogsData,
  type AdminOverviewData,
  type AdminPlayerDetail,
  type AdminPlayerSummary,
  type AdminPokemonSkillsData,
  type AdminQuestsWorldData,
  type AdminSecurityHealthData,
  type AdminUserLogsData,
} from '../../services/adminService'
import { PokemonSprite } from '../PokemonSprite'
import { AdminLogsTab, EVENT_TYPE_LABELS } from './AdminLogsTab'
import { AdminGachaLogsTab } from './AdminGachaLogsTab'
import { AdminAnnouncementStudio } from './AdminAnnouncementStudio'
import './AdminPanel.css'

type AdminTab =
  | 'overview'
  | 'players'
  | 'logs'
  | 'gacha'
  | 'pokemon'
  | 'skills'
  | 'battles'
  | 'economy'
  | 'quests'
  | 'liveops'

type PlayerDetailSubTab = 'slots' | 'sessions' | 'logs' | 'gacha' | 'moderation'

export interface AdminPanelProps {
  themeMode: ThemeMode
  userEmail: string | null
  onToggleTheme: () => void
  onSignIn: (email: string, password: string, remember: boolean) => Promise<string | null>
  onExit: () => void
}

function formatDuration(sec: number): string {
  if (!sec || sec <= 0) return '0 dk'
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  if (h > 0) return `${h}s ${m}dk`
  return `${m} dk`
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })
}

function pct(part: number, total: number): string {
  if (!total || total <= 0) return '%0'
  return `%${Math.round((part / total) * 100)}`
}

const TAB_ITEMS: Array<{ id: AdminTab; label: string; icon: typeof Activity }> = [
  { id: 'overview', label: 'Genel Bakış', icon: Activity },
  { id: 'players', label: 'Oyuncular', icon: Users },
  { id: 'logs', label: 'Kullanıcı Logları', icon: FileText },
  { id: 'gacha', label: 'Gacha Logları', icon: Sparkles },
  { id: 'pokemon', label: 'Pokémon', icon: Sparkles },
  { id: 'skills', label: 'Skiller', icon: Zap },
  { id: 'battles', label: 'Savaş & Top & Drop', icon: Swords },
  { id: 'economy', label: 'Ekonomi', icon: Coins },
  { id: 'quests', label: 'Görev & Dünya', icon: Compass },
  { id: 'liveops', label: 'Güvenlik & Duyuru', icon: Shield },
]

const PAGE_SIZE = 50

export function AdminPanel({ themeMode, userEmail, onToggleTheme, onSignIn, onExit }: AdminPanelProps) {
  const [access, setAccess] = useState<AdminAccessResult | null>(null)
  const [checking, setChecking] = useState(true)
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPass, setLoginPass] = useState('')
  const [loginError, setLoginError] = useState<string | null>(null)
  const [loginBusy, setLoginBusy] = useState(false)

  const [tab, setTab] = useState<AdminTab>('overview')
  const [days, setDays] = useState<number>(30)
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  const [overview, setOverview] = useState<AdminOverviewData | null>(null)
  const [players, setPlayers] = useState<AdminPlayerSummary[]>([])
  const [playersTotal, setPlayersTotal] = useState(0)
  const [playerSearch, setPlayerSearch] = useState('')
  const [playerFilter, setPlayerFilter] = useState<'all' | 'active7d' | 'flagged' | 'nosave'>('all')
  const [selectedPlayer, setSelectedPlayer] = useState<AdminPlayerDetail | null>(null)
  const [playerSubTab, setPlayerSubTab] = useState<PlayerDetailSubTab>('slots')
  const [playerLogFilter, setPlayerLogFilter] = useState('')
  const [expandedPlayerEventId, setExpandedPlayerEventId] = useState<number | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  // User Logs Tab state
  const [userLogsData, setUserLogsData] = useState<AdminUserLogsData | null>(null)
  const [logsSearch, setLogsSearch] = useState('')
  const [logsEventType, setLogsEventType] = useState('')
  const [logsSlot, setLogsSlot] = useState('all')
  const [logsPage, setLogsPage] = useState(0)

  // Gacha Logs Tab state
  const [gachaLogsData, setGachaLogsData] = useState<AdminGachaLogsData | null>(null)
  const [gachaBanner, setGachaBanner] = useState('all')
  const [gachaRarity, setGachaRarity] = useState('all')
  const [gachaShinyOnly, setGachaShinyOnly] = useState(false)
  const [gachaSearch, setGachaSearch] = useState('')
  const [gachaPage, setGachaPage] = useState(0)

  const [pokeSkills, setPokeSkills] = useState<AdminPokemonSkillsData | null>(null)
  const [speciesFilter, setSpeciesFilter] = useState('')
  const [battlesData, setBattlesData] = useState<AdminBattlesDropsData | null>(null)
  const [econData, setEconData] = useState<AdminEconomyGachaData | null>(null)
  const [questsData, setQuestsData] = useState<AdminQuestsWorldData | null>(null)
  const [securityData, setSecurityData] = useState<AdminSecurityHealthData | null>(null)

  // Gift composer state
  const [giftSlot, setGiftSlot] = useState<string>('any')
  const [giftTitle, setGiftTitle] = useState('Yönetici Hediyesi')
  const [giftMsg, setGiftMsg] = useState('')
  const [giftGold, setGiftGold] = useState(1000)
  const [giftUltra, setGiftUltra] = useState(0)
  const [giftOrb, setGiftOrb] = useState(0)
  const [giftCrystal, setGiftCrystal] = useState(0)
  const [giftShard, setGiftShard] = useState(0)
  const [giftCandyM, setGiftCandyM] = useState(0)

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3800)
  }, [])

  const verifyAccess = useCallback(async () => {
    setChecking(true)
    const res = await checkAdminAccess()
    setAccess(res)
    setChecking(false)
    if (userEmail && !res.isAdmin) {
      onExit()
    }
  }, [userEmail, onExit])

  useEffect(() => {
    void verifyAccess()
  }, [verifyAccess])

  const loadActiveTab = useCallback(async () => {
    if (!access?.isAdmin) return
    setLoading(true)
    setErrorMsg(null)
    try {
      if (tab === 'overview') {
        setOverview(await fetchAdminOverview(days))
      } else if (tab === 'players') {
        const res = await fetchAdminPlayers(playerSearch, playerFilter, 50, 0)
        setPlayers(res.players)
        setPlayersTotal(res.total)
      } else if (tab === 'logs') {
        setUserLogsData(await fetchAdminUserLogs({
          eventType: logsEventType,
          search: logsSearch,
          slot: logsSlot === 'all' ? null : Number(logsSlot),
          days,
          limit: PAGE_SIZE,
          offset: logsPage * PAGE_SIZE,
        }))
      } else if (tab === 'gacha') {
        setGachaLogsData(await fetchAdminGachaLogs({
          banner: gachaBanner,
          rarity: gachaRarity,
          shinyOnly: gachaShinyOnly,
          search: gachaSearch,
          days,
          limit: PAGE_SIZE,
          offset: gachaPage * PAGE_SIZE,
        }))
      } else if (tab === 'pokemon' || tab === 'skills') {
        setPokeSkills(await fetchAdminPokemonAndSkills(speciesFilter))
      } else if (tab === 'battles') {
        setBattlesData(await fetchAdminBattlesDropsBalls(days))
      } else if (tab === 'economy') {
        setEconData(await fetchAdminEconomyGacha(days))
      } else if (tab === 'quests') {
        setQuestsData(await fetchAdminQuestsWorld())
      } else if (tab === 'liveops') {
        setSecurityData(await fetchAdminSecurityHealth(days))
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
    }
  }, [
    access?.isAdmin,
    tab,
    days,
    playerSearch,
    playerFilter,
    logsEventType,
    logsSearch,
    logsSlot,
    logsPage,
    gachaBanner,
    gachaRarity,
    gachaShinyOnly,
    gachaSearch,
    gachaPage,
    speciesFilter,
  ])

  useEffect(() => {
    void loadActiveTab()
  }, [loadActiveTab])

  const openPlayerDetail = async (userId: string) => {
    setDetailLoading(true)
    setPlayerLogFilter('')
    setExpandedPlayerEventId(null)
    try {
      const detail = await fetchAdminPlayerDetail(userId)
      setSelectedPlayer(detail)
      setPlayerSubTab('slots')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err))
    } finally {
      setDetailLoading(false)
    }
  }

  const jumpToPlayer = (userId: string) => {
    setTab('players')
    void openPlayerDetail(userId)
  }

  const handleToggleSlotFlag = async (userId: string, slot: number, nextFlagged: boolean) => {
    const reason = nextFlagged ? window.prompt('İnceleme / bayrak nedeni:', 'admin_review') ?? 'admin_review' : undefined
    const res = await adminSetSlotFlag(userId, slot, nextFlagged, reason)
    if (!res.ok) {
      showToast(`İşlem başarısız: ${res.error ?? 'hata'}`)
      return
    }
    showToast(nextFlagged ? `Slot ${slot} incelemeye alındı.` : `Slot ${slot} bayrağı temizlendi.`)
    await openPlayerDetail(userId)
    void loadActiveTab()
  }

  const handleSendGift = async (userId: string) => {
    const rewards: Partial<InventoryState> = {}
    if (giftGold > 0) rewards.gold = giftGold
    if (giftUltra > 0) rewards.ultraball = giftUltra
    if (giftOrb > 0) rewards.summonOrb = giftOrb
    if (giftCrystal > 0) rewards.evoCrystal = giftCrystal
    if (giftShard > 0) rewards.skillShard = giftShard
    if (giftCandyM > 0) rewards.xpCandyM = giftCandyM
    if (Object.keys(rewards).length === 0) {
      showToast('En az bir ödül miktarı girmelisin.')
      return
    }
    const res = await adminSendGift({
      userId,
      slot: giftSlot === 'any' ? null : Number(giftSlot),
      title: giftTitle.trim() || 'Yönetici Hediyesi',
      message: giftMsg.trim(),
      rewards,
    })
    if (!res.ok) {
      showToast(`Hediye gönderilemedi: ${res.error ?? 'hata'}`)
      return
    }
    showToast('Hediye oyuncunun kutusuna gönderildi!')
    setGiftMsg('')
    await openPlayerDetail(userId)
  }

  const handlePurgeOld = async () => {
    if (!window.confirm('60 günden eski ham telemetri olayları ve oturumları silinsin mi? (Ömür boyu özet istatistikler ve Gacha kayıtları korunur.)')) {
      return
    }
    const res = await adminPurgeOldTelemetry(60)
    showToast(`Temizlendi: ${res.deleted_events} olay, ${res.deleted_sessions} oturum.`)
    await loadActiveTab()
  }

  const maxDailyBattles = useMemo(() => {
    if (!overview?.daily.length) return 1
    return Math.max(1, ...overview.daily.map((d) => d.battles_total + d.cloud_sessions + d.guest_sessions))
  }, [overview?.daily])

  const filteredPlayerEvents = useMemo(() => {
    if (!selectedPlayer?.events) return []
    if (!playerLogFilter) return selectedPlayer.events
    return selectedPlayer.events.filter((e) => e.event_type === playerLogFilter)
  }, [selectedPlayer?.events, playerLogFilter])

  // 1. Checking state
  if (checking) {
    return (
      <div className="adm-root adm-gate" data-theme={themeMode}>
        <div className="adm-gate-card" style={{ alignItems: 'center', textAlign: 'center' }}>
          <div className="adm-shield"><Shield className="h-5 w-5" /></div>
          <strong className="adm-title">Yetki Doğrulanıyor…</strong>
          <span className="adm-sub">Sunucu oturumu kontrol ediliyor.</span>
        </div>
      </div>
    )
  }

  // 2. Unauthenticated stealth login gate
  if (!access?.isAdmin) {
    return (
      <div className="adm-root adm-gate" data-theme={themeMode}>
        <div className="adm-gate-card">
          <div className="adm-brand">
            <div className="adm-shield"><Lock className="h-5 w-5" /></div>
            <div>
              <div className="adm-title">Yetkili Girişi</div>
              <div className="adm-sub">Yalnız doğrulanmış yönetici hesabı erişebilir.</div>
            </div>
          </div>

          {loginError && <div className="adm-pill adm-pill-danger" style={{ padding: '0.5rem 0.7rem', borderRadius: '0.6rem' }}>{loginError}</div>}

          <form
            onSubmit={async (e) => {
              e.preventDefault()
              setLoginBusy(true)
              setLoginError(null)
              const err = await onSignIn(loginEmail, loginPass, true)
              setLoginBusy(false)
              if (err) {
                setLoginError(err)
                return
              }
              await verifyAccess()
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}
          >
            <input
              type="email"
              required
              placeholder="Yönetici e-posta"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              className="adm-input"
            />
            <input
              type="password"
              required
              placeholder="Şifre"
              value={loginPass}
              onChange={(e) => setLoginPass(e.target.value)}
              className="adm-input"
            />
            <button type="submit" disabled={loginBusy} className="adm-btn adm-btn-primary" style={{ justifyContent: 'center', padding: '0.55rem' }}>
              {loginBusy ? 'Doğrulanıyor…' : 'Giriş Yap'}
            </button>
          </form>

          <button type="button" onClick={onExit} className="adm-btn" style={{ justifyContent: 'center' }}>
            <ArrowLeft className="h-3.5 w-3.5" /> Oyuna Dön
          </button>
        </div>
      </div>
    )
  }

  // 3. Verified Super-Admin Command Center
  return (
    <div className="adm-root" data-theme={themeMode} data-admin-panel="ready">
      <header className="adm-header">
        <div className="adm-header-inner">
          <div className="adm-brand">
            <div className="adm-shield"><ShieldCheck className="h-5 w-5" /></div>
            <div>
              <div className="adm-title">PokéBattle Komuta Merkezi v2</div>
              <div className="adm-sub">{access.username} · {access.email} · Sunucu Korumalı</div>
            </div>
          </div>

          <div className="adm-controls">
            <select
              aria-label="Tarih aralığı"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="adm-select"
            >
              <option value={7}>Son 7 Gün</option>
              <option value={30}>Son 30 Gün</option>
              <option value={90}>Son 90 Gün</option>
              <option value={365}>Son 1 Yıl</option>
            </select>
            <button type="button" onClick={() => void loadActiveTab()} disabled={loading} className="adm-btn">
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Yenile
            </button>
            <button type="button" onClick={onToggleTheme} className="adm-btn" title="Tema değiştir">
              {themeMode === 'cyber' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
            <button type="button" onClick={onExit} className="adm-btn adm-btn-primary">
              <ArrowLeft className="h-3.5 w-3.5" /> Oyuna Dön
            </button>
          </div>
        </div>

        <nav className="adm-tabs" aria-label="Admin sekmeleri">
          {TAB_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                className="adm-tab"
                data-active={tab === item.id}
                data-admin-tab={item.id}
                onClick={() => setTab(item.id)}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>
      </header>

      <main className="adm-main">
        {toast && (
          <div className="adm-pill adm-pill-ok" style={{ padding: '0.55rem 0.9rem', borderRadius: '0.7rem', alignSelf: 'flex-start' }}>
            {toast}
          </div>
        )}
        {errorMsg && (
          <div className="adm-pill adm-pill-danger" style={{ padding: '0.55rem 0.9rem', borderRadius: '0.7rem' }}>
            Hata: {errorMsg}
          </div>
        )}

        {/* TAB 1: OVERVIEW */}
        {tab === 'overview' && overview && (
          <>
            <section className="adm-kpi-grid">
              <div className="adm-kpi">
                <span className="adm-kpi-label">Kayıtlı Kullanıcı <Users className="h-3.5 w-3.5" /></span>
                <strong className="adm-kpi-val">{overview.kpis.totalUsers}</strong>
                <span className="adm-kpi-hint">
                  {overview.kpis.totalSlots} slot · {overview.kpis.flaggedSlots} bayraklı · Canlı (15dk): <strong>{overview.kpis.livePlayers15m ?? 0}</strong>
                </span>
              </div>
              <div className="adm-kpi">
                <span className="adm-kpi-label">DAU / WAU / MAU <Activity className="h-3.5 w-3.5" /></span>
                <strong className="adm-kpi-val">{overview.kpis.dau} / {overview.kpis.wau} / {overview.kpis.mau}</strong>
                <span className="adm-kpi-hint">Bulut: {overview.kpis.cloudSessions} · Misafir: {overview.kpis.guestSessions}</span>
              </div>
              <div className="adm-kpi">
                <span className="adm-kpi-label">Ort. Oturum / Toplam Süre <Clock className="h-3.5 w-3.5" /></span>
                <strong className="adm-kpi-val">{formatDuration(overview.kpis.avgSessionSec)}</strong>
                <span className="adm-kpi-hint">Kayıtlı toplam: {formatDuration(Math.round(overview.kpis.totalPlaytimeMs / 1000))}</span>
              </div>
              <div className="adm-kpi">
                <span className="adm-kpi-label">Savaş & Yakalama ({days}g) <Swords className="h-3.5 w-3.5" /></span>
                <strong className="adm-kpi-val">{overview.kpis.battlesTotal.toLocaleString()}</strong>
                <span className="adm-kpi-hint">{overview.kpis.catchesTotal.toLocaleString()} yakalama · {overview.kpis.questsCompleted} görev</span>
              </div>
              <div className="adm-kpi">
                <span className="adm-kpi-label">Gacha Kayıtları <Sparkles className="h-3.5 w-3.5" /></span>
                <strong className="adm-kpi-val">{(overview.kpis.totalGachaLogs ?? overview.kpis.gachaPulls).toLocaleString()}</strong>
                <span className="adm-kpi-hint">
                  Efsanevi: {overview.kpis.gachaLegendaryTotal ?? 0} · ✦ Shiny: {overview.kpis.gachaShinyTotal ?? 0}
                </span>
              </div>
              <div className="adm-kpi">
                <span className="adm-kpi-label">Loglar & Bölge Warp <FileText className="h-3.5 w-3.5" /></span>
                <strong className="adm-kpi-val">{(overview.kpis.totalEventsAllTime ?? overview.storage.rawEvents).toLocaleString()}</strong>
                <span className="adm-kpi-hint">
                  Warp: {overview.kpis.totalRegionTravels ?? 0} · Duyuru: {overview.kpis.activeAnnouncements} canlı / {overview.kpis.scheduledAnnouncements ?? 0} zamanlı
                </span>
              </div>
              <div className="adm-kpi">
                <span className="adm-kpi-label">Sistem & Güvenlik (24s) <AlertTriangle className="h-3.5 w-3.5" /></span>
                <strong className="adm-kpi-val">{overview.kpis.errors24h} / {overview.kpis.anticheat24h}</strong>
                <span className="adm-kpi-hint">JS Hata / Anti-Cheat · DB {overview.storage.dbSizeMb} MB</span>
              </div>
            </section>

            <section className="adm-grid-2">
              <div className="adm-card">
                <div className="adm-card-head">
                  <h2 className="adm-card-title"><Activity className="h-4 w-4" /> Günlük Aktivite Trendi</h2>
                  <button
                    type="button"
                    className="adm-btn"
                    onClick={() => downloadExportFile('daily-metrics.csv', rowsToCsv(overview.daily as unknown as Array<Record<string, unknown>>), 'text/csv;charset=utf-8')}
                  >
                    <Download className="h-3.5 w-3.5" /> CSV
                  </button>
                </div>
                {overview.daily.length === 0 ? (
                  <p className="adm-sub">Seçilen aralıkta henüz günlük aktivite verisi oluşmadı. Oyuncular oynadıkça grafik dolacaktır.</p>
                ) : (
                  <div className="adm-chart-row">
                    {overview.daily.slice(-14).map((d) => {
                      const score = d.battles_total + d.cloud_sessions + d.guest_sessions
                      const hPct = Math.max(4, Math.round((score / maxDailyBattles) * 100))
                      return (
                        <div key={d.day} className="adm-chart-col" title={`${d.day}: ${d.battles_total} savaş, ${d.catches_total} yakalama, ${d.cloud_sessions + d.guest_sessions} oturum`}>
                          <div className="adm-chart-bar" style={{ height: `${hPct}%` }} />
                          <span className="adm-chart-lbl">{d.day.slice(5)}</span>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              <div className="adm-card">
                <div className="adm-card-head">
                  <h2 className="adm-card-title"><Compass className="h-4 w-4" /> Oyuncu İlerleme Hunisi</h2>
                  <span className="adm-sub">Kayıtlı kullanıcı bazlı</span>
                </div>
                {[
                  ['Kayıtlı Hesap', overview.funnel.registered],
                  ['Slot Oluşturan', overview.funnel.createdSlot],
                  ['3+ Pokémon Yakalayan', overview.funnel.caught3Plus],
                  ['1. Rozeti Alan', overview.funnel.badge1],
                  ['3+ Rozet', overview.funnel.badge3],
                  ['6 Rozet (Şampiyon)', overview.funnel.badge6],
                  ['Apex Kulesi Giren', overview.funnel.apexTower],
                ].map(([label, val]) => {
                  const num = Number(val)
                  const base = Math.max(1, overview.funnel.registered)
                  return (
                    <div key={String(label)} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', fontWeight: 700 }}>
                        <span>{label}</span>
                        <span>{num} ({pct(num, base)})</span>
                      </div>
                      <div className="adm-bar-track">
                        <div className="adm-bar-fill" style={{ width: `${Math.min(100, Math.round((num / base) * 100))}%` }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>

            <section className="adm-grid-2">
              <div className="adm-card">
                <div className="adm-card-head">
                  <h2 className="adm-card-title">Cihaz / Dil / Tema / Sürüm Dağılımı</h2>
                </div>
                <div className="adm-split-grid">
                  <div>
                    <div className="adm-sub" style={{ marginBottom: 4 }}>Cihaz</div>
                    {Object.entries(overview.splits.devices).length === 0 ? <span className="adm-sub">—</span> : Object.entries(overview.splits.devices).map(([k, v]) => <div key={k}><strong>{k}:</strong> {v}</div>)}
                  </div>
                  <div>
                    <div className="adm-sub" style={{ marginBottom: 4 }}>Dil</div>
                    {Object.entries(overview.splits.languages).length === 0 ? <span className="adm-sub">—</span> : Object.entries(overview.splits.languages).map(([k, v]) => <div key={k}><strong>{k.toUpperCase()}:</strong> {v}</div>)}
                  </div>
                  <div>
                    <div className="adm-sub" style={{ marginBottom: 4 }}>Tema</div>
                    {Object.entries(overview.splits.themes).length === 0 ? <span className="adm-sub">—</span> : Object.entries(overview.splits.themes).map(([k, v]) => <div key={k}><strong>{k}:</strong> {v}</div>)}
                  </div>
                  <div>
                    <div className="adm-sub" style={{ marginBottom: 4 }}>Sürüm</div>
                    {Object.entries(overview.splits.versions ?? {}).length === 0 ? <span className="adm-sub">—</span> : Object.entries(overview.splits.versions ?? {}).slice(0, 6).map(([k, v]) => <div key={k}><strong>{k}:</strong> {v}</div>)}
                  </div>
                </div>
              </div>

              <div className="adm-card">
                <div className="adm-card-head">
                  <h2 className="adm-card-title">Veritabanı & 60 Günlük Saklama</h2>
                  <button type="button" onClick={() => void handlePurgeOld()} className="adm-btn adm-btn-danger">
                    <Trash2 className="h-3.5 w-3.5" /> 60+ Günlük Ham Logları Temizle
                  </button>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', fontSize: '0.78rem' }}>
                  <span className="adm-pill">DB: {overview.storage.dbSizeMb} / 500 MB</span>
                  <span className="adm-pill">Ham Olay: {overview.storage.rawEvents.toLocaleString()}</span>
                  <span className="adm-pill">Gacha Kaydı: {(overview.storage.gachaLogs ?? 0).toLocaleString()}</span>
                  <span className="adm-pill">Oturum: {overview.storage.sessions.toLocaleString()}</span>
                  <span className="adm-pill">Ekonomi Defteri: {overview.storage.economyLedger.toLocaleString()}</span>
                </div>
                <div className="adm-bar-track">
                  <div className="adm-bar-fill" style={{ width: `${Math.min(100, Math.round((overview.storage.dbSizeMb / 500) * 100))}%` }} />
                </div>
              </div>
            </section>
          </>
        )}

        {/* TAB 2: PLAYERS & DEEP INSPECTOR */}
        {tab === 'players' && (
          <>
            <div className="adm-card">
              <div className="adm-card-head">
                <h2 className="adm-card-title"><Users className="h-4 w-4" /> Oyuncular ({playersTotal})</h2>
                <div className="adm-controls">
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <Search className="h-3.5 w-3.5" style={{ position: 'absolute', left: 9, opacity: 0.6 }} />
                    <input
                      value={playerSearch}
                      onChange={(e) => setPlayerSearch(e.target.value)}
                      placeholder="E-posta, kullanıcı veya eğitmen ara…"
                      className="adm-input"
                      style={{ paddingLeft: 28, width: 230 }}
                    />
                  </div>
                  <select
                    value={playerFilter}
                    onChange={(e) => setPlayerFilter(e.target.value as typeof playerFilter)}
                    className="adm-select"
                  >
                    <option value="all">Tümü</option>
                    <option value="active7d">Son 7 Gün Aktif</option>
                    <option value="flagged">Bayraklı / Anti-Cheat</option>
                    <option value="nosave">Slotsuz</option>
                  </select>
                  <button
                    type="button"
                    className="adm-btn"
                    onClick={() => downloadExportFile('players.csv', rowsToCsv(players as unknown as Array<Record<string, unknown>>), 'text/csv;charset=utf-8')}
                  >
                    <Download className="h-3.5 w-3.5" /> CSV
                  </button>
                </div>
              </div>

              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>Kullanıcı</th>
                      <th>Eğitmen / Bölge</th>
                      <th>Lv / Rozet</th>
                      <th>Altın / Dex</th>
                      <th>Gacha / Log</th>
                      <th>Oynama Süresi</th>
                      <th>Son Görülme</th>
                      <th>Durum</th>
                      <th>İşlem</th>
                    </tr>
                  </thead>
                  <tbody>
                    {players.map((p) => (
                      <tr key={p.user_id}>
                        <td>
                          <strong>{p.username}</strong> {p.is_admin && <span className="adm-pill adm-pill-warn">ADMIN</span>}
                          <div className="adm-sub">{p.email}</div>
                          {p.app_version && <div className="adm-sub">{p.app_version} · {p.device_type ?? '—'}</div>}
                        </td>
                        <td>
                          <div>{p.trainer_names.length ? p.trainer_names.join(', ') : '—'}</div>
                          <div className="adm-sub">{p.slot_count} slot · {p.last_region ?? '—'}</div>
                        </td>
                        <td>Lv.{p.max_trainer_level} · {p.max_badges}/6</td>
                        <td>
                          <div>{(p.total_gold ?? 0).toLocaleString()} G</div>
                          <div className="adm-sub">Dex: {p.caught_count ?? 0}</div>
                        </td>
                        <td>
                          <div>{p.gacha_pull_count ?? 0} çağrı {(p.gacha_shiny_count ?? 0) > 0 ? `(✦ ${p.gacha_shiny_count})` : ''}</div>
                          <div className="adm-sub">{p.event_count ?? 0} log</div>
                        </td>
                        <td>{formatDuration(Math.round(p.total_playtime_ms / 1000))}</td>
                        <td>{formatDate(p.last_seen_at ?? p.last_save_at ?? p.last_sign_in_at)}</td>
                        <td>
                          {p.is_flagged ? (
                            <span className="adm-pill adm-pill-danger">Bayraklı</span>
                          ) : p.anticheat_count > 0 ? (
                            <span className="adm-pill adm-pill-warn">AC ({p.anticheat_count})</span>
                          ) : (
                            <span className="adm-pill adm-pill-ok">Temiz</span>
                          )}
                        </td>
                        <td>
                          <button type="button" className="adm-btn" data-inspect-player={p.user_id} onClick={() => void openPlayerDetail(p.user_id)}>
                            İncele
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {detailLoading && <div className="adm-card"><span className="adm-sub">Oyuncu röntgeni yükleniyor…</span></div>}

            {selectedPlayer?.found && selectedPlayer.user && (
              <div className="adm-card" data-player-xray>
                <div className="adm-card-head">
                  <div>
                    <h3 className="adm-card-title">
                      <ShieldCheck className="h-4 w-4" /> Oyuncu Röntgeni: {selectedPlayer.user.username} ({selectedPlayer.user.email})
                    </h3>
                    <div className="adm-sub">
                      Kayıt: {formatDate(selectedPlayer.user.created_at)} · Son Giriş: {formatDate(selectedPlayer.user.last_sign_in_at)} · Oturum: {selectedPlayer.user.sessions_count} ({formatDuration(selectedPlayer.user.total_session_sec)}) · Toplam Log: {selectedPlayer.user.total_events ?? selectedPlayer.events.length} · Gacha: {selectedPlayer.user.total_gacha_pulls ?? selectedPlayer.gachaSummary?.totalPulls ?? 0}
                    </div>
                  </div>
                  <div className="adm-controls">
                    <button
                      type="button"
                      className="adm-btn"
                      onClick={() => downloadExportFile(`player-${selectedPlayer.user?.username}.json`, JSON.stringify(selectedPlayer, null, 2), 'application/json')}
                    >
                      <Download className="h-3.5 w-3.5" /> JSON
                    </button>
                    <button type="button" className="adm-btn" onClick={() => setSelectedPlayer(null)}>Kapat</button>
                  </div>
                </div>

                {/* Player Röntgen Sub-Tabs */}
                <div className="adm-chip-row" role="tablist">
                  {([
                    ['slots', `Slotlar & Takım (${selectedPlayer.slots.length})`],
                    ['sessions', `Oturumlar (${selectedPlayer.sessions?.length ?? 0})`],
                    ['logs', `Tüm Logları (${selectedPlayer.events.length})`],
                    ['gacha', `Gacha Geçmişi (${selectedPlayer.gachaSummary?.totalPulls ?? selectedPlayer.gachaLogs?.length ?? 0})`],
                    ['moderation', `Hediye & Defter & AC`],
                  ] as Array<[PlayerDetailSubTab, string]>).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={playerSubTab === id}
                      data-player-subtab={id}
                      className={`adm-chip ${playerSubTab === id ? 'is-active' : ''}`}
                      onClick={() => setPlayerSubTab(id)}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Subtab 1: Slots & Party */}
                {playerSubTab === 'slots' && (
                  <div className="adm-grid-2">
                    {selectedPlayer.slots.map((s) => (
                      <div key={s.slot} className="adm-card" style={{ background: 'var(--adm-surface-2)' }}>
                        <div className="adm-card-head">
                          <strong>
                            Slot {s.slot} · {String(s.summary?.trainerName ?? 'Eğitmen')} (Rev.{s.revision})
                          </strong>
                          <div className="adm-controls">
                            {s.is_flagged ? (
                              <button
                                type="button"
                                className="adm-btn"
                                onClick={() => void handleToggleSlotFlag(selectedPlayer.user!.user_id, s.slot, false)}
                              >
                                Bayrağı Kaldır
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="adm-btn adm-btn-danger"
                                onClick={() => void handleToggleSlotFlag(selectedPlayer.user!.user_id, s.slot, true)}
                              >
                                <Flag className="h-3 w-3" /> Bayrakla
                              </button>
                            )}
                          </div>
                        </div>
                        {s.is_flagged && <span className="adm-pill adm-pill-danger">Bayrak: {s.flag_reason ?? 'review'}</span>}
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', fontSize: '0.73rem' }}>
                          <span className="adm-pill">Bölge: {s.regionId}</span>
                          <span className="adm-pill">Rozet: {s.badges.length}/6</span>
                          <span className="adm-pill">Dex: {s.pokedexCaught}/{s.pokedexSeen}</span>
                          <span className="adm-pill">Görev: {s.questsCompleted}</span>
                          <span className="adm-pill">Eğitmen: {s.defeatedTrainers}</span>
                          <span className="adm-pill">PC: {s.pcCount}</span>
                          <span className="adm-pill">Altın: {(s.inventory.gold ?? 0).toLocaleString()} G</span>
                          <span className="adm-pill">Küre: {s.inventory.summonOrb ?? 0}</span>
                          <span className="adm-pill">Kristal: {s.inventory.evoCrystal ?? 0}</span>
                          <span className="adm-pill">Ustalık: {s.masteryCount ?? 0}</span>
                          <span className="adm-pill">Kilometre: {s.claimedMilestonesCount ?? 0}</span>
                          <span className="adm-pill">Kule: Kat {Number(s.tower?.bestFloor ?? 0)}</span>
                          <span className="adm-pill">Balık: ×{s.fishingBestChain}</span>
                          <span className="adm-pill">Yumurta: {s.eggsHatched}</span>
                        </div>

                        <div>
                          <div className="adm-sub" style={{ marginBottom: 4 }}>Aktif Takım</div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                            {s.party.map((mon, idx) => (
                              <div key={`${mon.speciesId}-${idx}`} className="adm-pill" style={{ padding: '0.28rem 0.55rem' }}>
                                <PokemonSprite speciesId={mon.speciesId} name={mon.name} side="icon" shiny={mon.shiny} still className="h-7 w-7 shrink-0" />
                                <span>{mon.shiny ? '✦ ' : ''}{mon.name} Lv.{mon.level}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Subtab 2: Sessions */}
                {playerSubTab === 'sessions' && (
                  <div className="adm-table-wrap" style={{ maxHeight: 340, overflowY: 'auto' }}>
                    <table className="adm-table">
                      <thead>
                        <tr><th>Başlangıç</th><th>Son Görülme</th><th>Süre</th><th>Slot</th><th>Sürüm / Cihaz</th><th>Dil / Tema</th></tr>
                      </thead>
                      <tbody>
                        {!(selectedPlayer.sessions?.length) ? (
                          <tr><td colSpan={6} className="adm-sub" style={{ textAlign: 'center', padding: '1rem' }}>Kayıtlı oturum yok.</td></tr>
                        ) : (
                          selectedPlayer.sessions.map((ses) => (
                            <tr key={ses.session_id}>
                              <td>{formatDate(ses.started_at)}</td>
                              <td>{formatDate(ses.last_seen_at)}</td>
                              <td><strong>{formatDuration(ses.duration_sec)}</strong></td>
                              <td>{ses.slot ? `S${ses.slot}` : '—'}</td>
                              <td>{ses.app_version} · {ses.device_type}</td>
                              <td>{ses.language.toUpperCase()} · {ses.theme}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Subtab 3: Player All Logs */}
                {playerSubTab === 'logs' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                    <div className="adm-controls">
                      <select
                        className="adm-select"
                        value={playerLogFilter}
                        onChange={(e) => setPlayerLogFilter(e.target.value)}
                      >
                        <option value="">Tüm Olay Türleri ({selectedPlayer.events.length})</option>
                        {Array.from(new Set(selectedPlayer.events.map((e) => e.event_type))).map((et) => (
                          <option key={et} value={et}>
                            {EVENT_TYPE_LABELS[et] ?? et}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="adm-table-wrap" style={{ maxHeight: 360, overflowY: 'auto' }}>
                      <table className="adm-table">
                        <thead><tr><th>Tarih</th><th>Slot</th><th>Olay</th><th>Tür / Bölge</th><th>Detay</th></tr></thead>
                        <tbody>
                          {filteredPlayerEvents.map((e) => {
                            const isOpen = expandedPlayerEventId === e.id
                            return (
                              <tr key={e.id}>
                                <td style={{ whiteSpace: 'nowrap' }}>{formatDate(e.created_at)}</td>
                                <td>{e.slot ? `S${e.slot}` : '—'}</td>
                                <td><span className="adm-pill">{EVENT_TYPE_LABELS[e.event_type] ?? e.event_type}</span></td>
                                <td>{e.species_id ?? '—'} {e.region_id ? `· ${e.region_id}` : ''}</td>
                                <td>
                                  <button
                                    type="button"
                                    className="adm-btn"
                                    style={{ padding: '0.18rem 0.45rem', fontSize: '0.68rem' }}
                                    onClick={() => setExpandedPlayerEventId(isOpen ? null : e.id)}
                                  >
                                    {isOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />} JSON
                                  </button>
                                  {isOpen && <pre className="adm-json-pre">{JSON.stringify(e.payload, null, 2)}</pre>}
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Subtab 4: Player Gacha History */}
                {playerSubTab === 'gacha' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {selectedPlayer.gachaSummary && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                        <span className="adm-pill">Toplam: <strong>{selectedPlayer.gachaSummary.totalPulls}</strong></span>
                        <span className="adm-pill adm-pill-warn">Efsanevi: {selectedPlayer.gachaSummary.legendaryCount}</span>
                        <span className="adm-pill adm-pill-danger">Destansı: {selectedPlayer.gachaSummary.epicCount}</span>
                        <span className="adm-pill adm-pill-ok">✦ Shiny: {selectedPlayer.gachaSummary.shinyCount}</span>
                        <span className="adm-pill">Ort. IV: %{selectedPlayer.gachaSummary.avgIvPct}</span>
                        <span className="adm-pill">
                          Günlük {selectedPlayer.gachaSummary.dailyCount} · Altın {selectedPlayer.gachaSummary.goldCount} · Kristal {selectedPlayer.gachaSummary.crystalCount} · Küre {selectedPlayer.gachaSummary.orbCount}
                        </span>
                      </div>
                    )}
                    <div className="adm-table-wrap" style={{ maxHeight: 360, overflowY: 'auto' }}>
                      <table className="adm-table">
                        <thead><tr><th>#</th><th>Tarih</th><th>Slot</th><th>Banner</th><th>Pokémon</th><th>Nadirlik</th><th>IV</th><th>Pity</th></tr></thead>
                        <tbody>
                          {!(selectedPlayer.gachaLogs?.length) ? (
                            <tr><td colSpan={8} className="adm-sub" style={{ textAlign: 'center', padding: '1rem' }}>Bu oyuncunun henüz çağrı geçmişi yok.</td></tr>
                          ) : (
                            selectedPlayer.gachaLogs.map((gl) => (
                              <tr key={gl.id}>
                                <td><strong>#{gl.pull_seq}</strong></td>
                                <td style={{ whiteSpace: 'nowrap' }}>{formatDate(gl.created_at)}</td>
                                <td>S{gl.slot}</td>
                                <td><span className="adm-pill">{gl.banner}</span></td>
                                <td style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                  <PokemonSprite speciesId={gl.species_id} name={gl.species_id} side="icon" shiny={gl.shiny} still className="h-6 w-6 shrink-0" />
                                  <span>{gl.shiny ? '✦ ' : ''}{gl.species_id}</span>
                                </td>
                                <td><span className="adm-pill">{gl.rarity}</span></td>
                                <td>%{gl.iv_percent}</td>
                                <td>{gl.pity_before}→{gl.pity_after}{gl.guaranteed ? ' ✓' : ''}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Subtab 5: Gift, Ledger & Anti-Cheat */}
                {playerSubTab === 'moderation' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                    <div className="adm-card" style={{ background: 'var(--adm-surface-2)' }}>
                      <h4 className="adm-card-title"><Gift className="h-4 w-4" /> Bu Oyuncuya Hediye / Telafi Gönder</h4>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.5rem' }}>
                        <input className="adm-input" value={giftTitle} onChange={(e) => setGiftTitle(e.target.value)} placeholder="Başlık" />
                        <input className="adm-input" value={giftMsg} onChange={(e) => setGiftMsg(e.target.value)} placeholder="Mesaj (opsiyonel)" />
                        <select className="adm-select" value={giftSlot} onChange={(e) => setGiftSlot(e.target.value)}>
                          <option value="any">Herhangi bir Slot</option>
                          <option value="1">Yalnız Slot 1</option>
                          <option value="2">Yalnız Slot 2</option>
                          <option value="3">Yalnız Slot 3</option>
                        </select>
                        <label className="adm-sub">Altın <input type="number" min={0} max={100000} className="adm-input" style={{ width: '100%' }} value={giftGold} onChange={(e) => setGiftGold(Number(e.target.value))} /></label>
                        <label className="adm-sub">Ultra Ball <input type="number" min={0} max={100} className="adm-input" style={{ width: '100%' }} value={giftUltra} onChange={(e) => setGiftUltra(Number(e.target.value))} /></label>
                        <label className="adm-sub">Özel Küre <input type="number" min={0} max={20} className="adm-input" style={{ width: '100%' }} value={giftOrb} onChange={(e) => setGiftOrb(Number(e.target.value))} /></label>
                        <label className="adm-sub">Evrim Kristali <input type="number" min={0} max={20} className="adm-input" style={{ width: '100%' }} value={giftCrystal} onChange={(e) => setGiftCrystal(Number(e.target.value))} /></label>
                        <label className="adm-sub">Beceri Parçası <input type="number" min={0} max={100} className="adm-input" style={{ width: '100%' }} value={giftShard} onChange={(e) => setGiftShard(Number(e.target.value))} /></label>
                        <label className="adm-sub">Orta XP Şekeri <input type="number" min={0} max={100} className="adm-input" style={{ width: '100%' }} value={giftCandyM} onChange={(e) => setGiftCandyM(Number(e.target.value))} /></label>
                      </div>
                      <div>
                        <button type="button" className="adm-btn adm-btn-primary" onClick={() => void handleSendGift(selectedPlayer.user!.user_id)}>
                          <Gift className="h-3.5 w-3.5" /> Hediyeyi Gönder
                        </button>
                      </div>
                    </div>

                    <div className="adm-grid-2">
                      <div>
                        <h4 className="adm-card-title" style={{ marginBottom: 6 }}>Sunucu Ekonomi Defteri ({selectedPlayer.ledger.length})</h4>
                        <div className="adm-table-wrap" style={{ maxHeight: 240, overflowY: 'auto' }}>
                          <table className="adm-table">
                            <thead><tr><th>Tarih</th><th>Slot</th><th>İşlem</th><th>Altın</th></tr></thead>
                            <tbody>
                              {selectedPlayer.ledger.map((l) => (
                                <tr key={l.id}>
                                  <td>{formatDate(l.created_at)}</td>
                                  <td>S{l.slot}</td>
                                  <td><span className="adm-pill">{l.action}</span></td>
                                  <td>{l.delta_gold >= 0 ? `+${l.delta_gold}` : l.delta_gold} G</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                      <div>
                        <h4 className="adm-card-title" style={{ marginBottom: 6 }}>Anti-Cheat & Hediyeler ({selectedPlayer.anticheat.length} AC / {selectedPlayer.gifts.length} Hediye)</h4>
                        <div className="adm-table-wrap" style={{ maxHeight: 240, overflowY: 'auto' }}>
                          <table className="adm-table">
                            <thead><tr><th>Tarih</th><th>Kod / Başlık</th><th>Durum</th></tr></thead>
                            <tbody>
                              {selectedPlayer.anticheat.map((ac) => (
                                <tr key={`ac-${ac.id}`}>
                                  <td>{formatDate(ac.created_at)}</td>
                                  <td><strong>{ac.code}</strong> (S{ac.slot})</td>
                                  <td><span className="adm-pill adm-pill-danger">{ac.severity}</span></td>
                                </tr>
                              ))}
                              {selectedPlayer.gifts.map((g) => (
                                <tr key={`gf-${g.id}`}>
                                  <td>{formatDate(g.created_at)}</td>
                                  <td>🎁 {g.title}</td>
                                  <td>{g.claimed_at ? <span className="adm-pill adm-pill-ok">Alındı</span> : <span className="adm-pill adm-pill-warn">Bekliyor</span>}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* TAB 3: GLOBAL USER LOGS */}
        {tab === 'logs' && (
          <AdminLogsTab
            data={userLogsData}
            loading={loading}
            days={days}
            search={logsSearch}
            eventType={logsEventType}
            slotFilter={logsSlot}
            page={logsPage}
            pageSize={PAGE_SIZE}
            onSearchChange={setLogsSearch}
            onEventTypeChange={setLogsEventType}
            onSlotFilterChange={setLogsSlot}
            onPageChange={setLogsPage}
            onInspectPlayer={jumpToPlayer}
          />
        )}

        {/* TAB 4: GLOBAL GACHA LOGS */}
        {tab === 'gacha' && (
          <AdminGachaLogsTab
            data={gachaLogsData}
            loading={loading}
            days={days}
            banner={gachaBanner}
            rarity={gachaRarity}
            shinyOnly={gachaShinyOnly}
            search={gachaSearch}
            page={gachaPage}
            pageSize={PAGE_SIZE}
            onBannerChange={setGachaBanner}
            onRarityChange={setGachaRarity}
            onShinyOnlyChange={setGachaShinyOnly}
            onSearchChange={setGachaSearch}
            onPageChange={setGachaPage}
            onInspectPlayer={jumpToPlayer}
          />
        )}

        {/* TAB 5: POKEMON ANALYTICS */}
        {tab === 'pokemon' && pokeSkills && (
          <>
            <section className="adm-grid-2">
              <div className="adm-card">
                <h2 className="adm-card-title"><Sparkles className="h-4 w-4" /> En Çok Seçilen Başlangıç (Starter)</h2>
                {pokeSkills.starters.length === 0 ? (
                  <p className="adm-sub">Henüz başlangıç seçimi telemetrisi kaydedilmedi.</p>
                ) : (
                  pokeSkills.starters.slice(0, 12).map((s) => {
                    const maxP = Math.max(1, pokeSkills.starters[0]?.starter_picks ?? 1)
                    return (
                      <div key={s.species_id} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <PokemonSprite speciesId={s.species_id} name={s.species_id} side="icon" still className="h-7 w-7 shrink-0" />
                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', fontWeight: 700 }}>
                            <span>{s.species_id}</span><span>{s.starter_picks}</span>
                          </div>
                          <div className="adm-bar-track"><div className="adm-bar-fill" style={{ width: `${Math.round((s.starter_picks / maxP) * 100)}%` }} /></div>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>

              <div className="adm-card">
                <h2 className="adm-card-title">Canlı Aktif Takımlardaki Popüler Pokémon&apos;lar</h2>
                <div className="adm-table-wrap">
                  <table className="adm-table">
                    <thead><tr><th>Pokémon</th><th>Takım Sayısı</th><th>Ort. Seviye</th><th>Shiny</th></tr></thead>
                    <tbody>
                      {pokeSkills.livePartyMeta.map((pm) => (
                        <tr key={pm.species_id}>
                          <td style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <PokemonSprite speciesId={pm.species_id} name={pm.species_id} side="icon" still className="h-7 w-7 shrink-0" />
                            <strong>{pm.species_id}</strong>
                          </td>
                          <td>{pm.in_parties}</td>
                          <td>Lv.{pm.avg_level}</td>
                          <td>{pm.shiny_count > 0 ? `✦ ${pm.shiny_count}` : '0'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>

            <div className="adm-card">
              <div className="adm-card-head">
                <h2 className="adm-card-title">Pokémon Karşılaşma, Yakalama & Kullanım Tablosu</h2>
                <div className="adm-controls">
                  <input
                    className="adm-input"
                    value={speciesFilter}
                    onChange={(e) => setSpeciesFilter(e.target.value)}
                    placeholder="Tür filtrele (ör. charizard)…"
                  />
                  <button
                    type="button"
                    className="adm-btn"
                    onClick={() => downloadExportFile('pokemon-stats.csv', rowsToCsv(pokeSkills.pokemon as unknown as Array<Record<string, unknown>>), 'text/csv;charset=utf-8')}
                  >
                    <Download className="h-3.5 w-3.5" /> CSV
                  </button>
                </div>
              </div>
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>Tür</th>
                      <th>Starter</th>
                      <th>Karşılaşma</th>
                      <th>Yakalanan (%)</th>
                      <th>Shiny</th>
                      <th>Savaşta Kullanım (Lider)</th>
                      <th>Galibiyet</th>
                      <th>Gacha</th>
                      <th>Evrim / Salma / Yumurta</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pokeSkills.pokemon.map((p) => (
                      <tr key={p.species_id}>
                        <td style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <PokemonSprite speciesId={p.species_id} name={p.species_id} side="icon" still className="h-7 w-7 shrink-0" />
                          <strong>{p.species_id}</strong>
                        </td>
                        <td>{p.starter_picks}</td>
                        <td>{p.encountered}</td>
                        <td>{p.caught} ({pct(p.caught, p.encountered)})</td>
                        <td>{p.shiny_caught}/{p.shiny_seen}</td>
                        <td>{p.battle_deployed} ({p.battle_lead})</td>
                        <td>{p.battle_wins}</td>
                        <td>{p.gacha_pulled}</td>
                        <td>{p.evolved_into} / {p.released} / {p.egg_hatched}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {/* TAB 6: SKILL / MOVE ANALYTICS */}
        {tab === 'skills' && pokeSkills && (
          <section className="adm-grid-2">
            <div className="adm-card">
              <div className="adm-card-head">
                <h2 className="adm-card-title"><Zap className="h-4 w-4" /> En Sevilen Hamleler (Genel)</h2>
                <button
                  type="button"
                  className="adm-btn"
                  onClick={() => downloadExportFile('top-skills.csv', rowsToCsv(pokeSkills.topSkills as unknown as Array<Record<string, unknown>>), 'text/csv;charset=utf-8')}
                >
                  <Download className="h-3.5 w-3.5" /> CSV
                </button>
              </div>
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead><tr><th>Hamle</th><th>Kullanım</th><th>Süper Etkili</th><th>Kritik</th><th>Shard +</th><th>Tür</th></tr></thead>
                  <tbody>
                    {pokeSkills.topSkills.map((sk) => (
                      <tr key={sk.move_id}>
                        <td><strong>{sk.move_id}</strong></td>
                        <td>{sk.times_used}</td>
                        <td>{sk.super_effective}</td>
                        <td>{sk.crits}</td>
                        <td>{sk.shard_upgrades}</td>
                        <td>{sk.species_count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="adm-card">
              <div className="adm-card-head">
                <h2 className="adm-card-title">Pokémon → Skill Kırılımı</h2>
                <input
                  className="adm-input"
                  value={speciesFilter}
                  onChange={(e) => setSpeciesFilter(e.target.value)}
                  placeholder="Pokémon veya skill ara…"
                />
              </div>
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead><tr><th>Pokémon</th><th>Hamle</th><th>Kullanım</th><th>Süper / Krit</th><th>Shard</th></tr></thead>
                  <tbody>
                    {pokeSkills.speciesSkills.map((sk) => (
                      <tr key={`${sk.species_id}-${sk.move_id}`}>
                        <td style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <PokemonSprite speciesId={sk.species_id} name={sk.species_id} side="icon" still className="h-7 w-7 shrink-0" />
                          <span>{sk.species_id}</span>
                        </td>
                        <td><strong>{sk.move_id}</strong></td>
                        <td>{sk.times_used}</td>
                        <td>{sk.super_effective} / {sk.crits}</td>
                        <td>{sk.shard_upgrades}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* TAB 7: BATTLES, POKEBALLS & DROPS */}
        {tab === 'battles' && battlesData && (
          <>
            <section className="adm-kpi-grid">
              {(['pokeball', 'greatball', 'ultraball', 'masterball'] as const).map((ballKey) => {
                const row = battlesData.balls.find((b) => b.item_key === ballKey)
                const thrown = row?.thrown ?? 0
                const caught = row?.catch_success ?? 0
                return (
                  <div key={ballKey} className="adm-kpi">
                    <span className="adm-kpi-label">{ballKey}</span>
                    <strong className="adm-kpi-val">{thrown} atış</strong>
                    <span className="adm-kpi-hint">Yakalama: {caught} ({pct(caught, thrown)}) · Market: {row?.bought ?? 0}</span>
                  </div>
                )
              })}
            </section>

            <section className="adm-grid-2">
              <div className="adm-card">
                <h2 className="adm-card-title"><Swords className="h-4 w-4" /> Savaş Türü & Bölge Analizi</h2>
                <div className="adm-table-wrap">
                  <table className="adm-table">
                    <thead><tr><th>Tür / Bölge</th><th>Toplam</th><th>Zafer</th><th>Yenilgi</th><th>Kaçış</th><th>Mega / Yankı / Zemin</th></tr></thead>
                    <tbody>
                      {battlesData.battles.map((b) => (
                        <tr key={`${b.battle_kind}-${b.region_id}`}>
                          <td><strong>{b.battle_kind}</strong> · <span className="adm-sub">{b.region_id}</span></td>
                          <td>{b.total}</td>
                          <td>{b.wins} ({pct(b.wins, b.total)})</td>
                          <td>{b.losses}</td>
                          <td>{b.flees}</td>
                          <td>{b.mega_uses} / {b.bond_uses} / {b.terrain_triggers}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="adm-card">
                <h2 className="adm-card-title">Salon Lideri & Eğitmen Zorluk Duvarı</h2>
                <div className="adm-table-wrap">
                  <table className="adm-table">
                    <thead><tr><th>Rakip</th><th>Tür</th><th>Savaş</th><th>Zafer %</th><th>Yenilgi</th></tr></thead>
                    <tbody>
                      {battlesData.opponents.map((o) => (
                        <tr key={`${o.battle_kind}-${o.region_id}-${o.opponent_id}`}>
                          <td><strong>{o.opponent_id}</strong></td>
                          <td>{o.battle_kind}</td>
                          <td>{o.total}</td>
                          <td>{pct(o.wins, o.total)}</td>
                          <td>{o.losses}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>

            <div className="adm-card">
              <div className="adm-card-head">
                <h2 className="adm-card-title">Drop, Saha Ganimeti & Eşya Akışı</h2>
                <div className="adm-controls">
                  <span className="adm-pill">Yumurta ({days}g): {battlesData.minigames.eggsHatched}</span>
                  <button
                    type="button"
                    className="adm-btn"
                    onClick={() => downloadExportFile('item-flow.csv', rowsToCsv(battlesData.items as unknown as Array<Record<string, unknown>>), 'text/csv;charset=utf-8')}
                  >
                    <Download className="h-3.5 w-3.5" /> CSV
                  </button>
                </div>
              </div>
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead><tr><th>Eşya</th><th>Vahşi Drop</th><th>Eğitmen/Boss</th><th>Ceza (%10)</th><th>Saha</th><th>Alınan / Satılan</th><th>Kullanılan</th></tr></thead>
                  <tbody>
                    {battlesData.items.map((it) => (
                      <tr key={it.item_key}>
                        <td><strong>{it.item_key}</strong></td>
                        <td>{it.dropped_wild}</td>
                        <td>{it.dropped_trainer} / {it.dropped_boss}</td>
                        <td>{it.dropped_penalty}</td>
                        <td>{it.field_looted}</td>
                        <td>{it.bought} / {it.sold}</td>
                        <td>{it.used_in_battle + it.used_in_bag}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {/* TAB 8: ECONOMY & GACHA SUMMARY */}
        {tab === 'economy' && econData && (
          <>
            <section className="adm-kpi-grid">
              <div className="adm-kpi">
                <span className="adm-kpi-label">Gacha Toplam Çekiliş</span>
                <strong className="adm-kpi-val">{econData.gachaSummary.totalPulls}</strong>
                <span className="adm-kpi-hint">Günlük: {econData.gachaSummary.dailyPulls} · 10&apos;lu: {econData.gachaSummary.tenPullPacks} · Ort. IV: %{econData.gachaSummary.avgIvPct ?? 0}</span>
              </div>
              <div className="adm-kpi">
                <span className="adm-kpi-label">Ödeme Kırılımı</span>
                <strong className="adm-kpi-val">{econData.gachaSummary.goldPulls} G / {econData.gachaSummary.orbPulls} Küre</strong>
                <span className="adm-kpi-hint">Kristal: {econData.gachaSummary.crystalPulls} · Harcanan: {econData.gachaSummary.goldSpent.toLocaleString()} G</span>
              </div>
              <div className="adm-kpi">
                <span className="adm-kpi-label">Dolaşımdaki Altın</span>
                <strong className="adm-kpi-val">{econData.wealth.totalGoldCirculating.toLocaleString()} G</strong>
                <span className="adm-kpi-hint">Ort: {econData.wealth.avgGold.toLocaleString()} G · Maks: {econData.wealth.maxGold.toLocaleString()} G</span>
              </div>
              <div className="adm-kpi">
                <span className="adm-kpi-label">Nadir Stok (Tüm Slotlar)</span>
                <strong className="adm-kpi-val">{econData.wealth.totalSummonOrbs} Küre · {econData.wealth.totalEvoCrystals} Kristal</strong>
                <span className="adm-kpi-hint">Master Ball: {econData.wealth.totalMasterballs} · ✦ Shiny: {econData.gachaSummary.shinyPulls ?? 0}</span>
              </div>
            </section>

            <section className="adm-grid-2">
              <div className="adm-card">
                <h2 className="adm-card-title">Gacha Nadirlik & En Çok Çıkanlar</h2>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {Object.entries(econData.rarityDist).map(([rar, val]) => (
                    <span key={rar} className="adm-pill">
                      <strong>{rar}:</strong> {val.count} {val.shiny > 0 ? `(✦ ${val.shiny})` : ''}
                    </span>
                  ))}
                  {Object.keys(econData.rarityDist).length === 0 && <span className="adm-sub">Henüz sunucu gacha çekilişi yok.</span>}
                </div>
                <div className="adm-sub" style={{ marginTop: 6 }}>Sabitlenen Tür (Pinned Type)</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                  {econData.pinnedDist.map((pt) => (
                    <span key={pt.pinned_type} className="adm-pill">{pt.pinned_type}: {pt.cnt}</span>
                  ))}
                </div>
                {econData.topPulled && econData.topPulled.length > 0 && (
                  <div className="adm-table-wrap" style={{ marginTop: 6, maxHeight: 220, overflowY: 'auto' }}>
                    <table className="adm-table">
                      <thead><tr><th>Pokémon</th><th>Nadirlik</th><th>Adet</th><th>Shiny</th></tr></thead>
                      <tbody>
                        {econData.topPulled.map((tp) => (
                          <tr key={`${tp.species_id}-${tp.rarity}`}>
                            <td style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <PokemonSprite speciesId={tp.species_id} name={tp.species_id} side="icon" still className="h-6 w-6 shrink-0" />
                              <strong>{tp.species_id}</strong>
                            </td>
                            <td>{tp.rarity}</td>
                            <td>{tp.cnt}</td>
                            <td>{tp.shiny_cnt > 0 ? `✦ ${tp.shiny_cnt}` : '0'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="adm-card">
                <h2 className="adm-card-title">Sunucu Ekonomi Defteri (Market / Küre / Hediye)</h2>
                <div className="adm-table-wrap">
                  <table className="adm-table">
                    <thead><tr><th>İşlem</th><th>Eşya</th><th>Adet</th><th>Net Altın</th></tr></thead>
                    <tbody>
                      {econData.shopLedger.map((sl, i) => (
                        <tr key={`${sl.action}-${sl.item_key}-${i}`}>
                          <td><span className="adm-pill">{sl.action}</span></td>
                          <td>{sl.item_key}</td>
                          <td>{sl.qty_total} ({sl.tx_count} işl.)</td>
                          <td>{sl.net_gold >= 0 ? `+${sl.net_gold}` : sl.net_gold} G</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          </>
        )}

        {/* TAB 9: QUESTS & WORLD */}
        {tab === 'quests' && questsData && (
          <>
            <section className="adm-kpi-grid">
              <div className="adm-kpi">
                <span className="adm-kpi-label">Görev Katılımı</span>
                <strong className="adm-kpi-val">{pct(questsData.participation.slotsWithCompletedQuests, questsData.participation.totalSlots)}</strong>
                <span className="adm-kpi-hint">{questsData.participation.slotsWithCompletedQuests}/{questsData.participation.totalSlots} slot en az 1 görev bitirdi</span>
              </div>
              <div className="adm-kpi">
                <span className="adm-kpi-label">Slot Başı Ort. Görev</span>
                <strong className="adm-kpi-val">{questsData.participation.avgCompletedPerSlot}</strong>
                <span className="adm-kpi-hint">Toplam tamamlanan: {questsData.participation.totalCompletedAcrossSaves}</span>
              </div>
            </section>

            <section className="adm-grid-2">
              <div className="adm-card">
                <h2 className="adm-card-title">Görev Arketipleri (Keşif / Savaş / Av / Saha)</h2>
                <div className="adm-table-wrap">
                  <table className="adm-table">
                    <thead><tr><th>Arketip</th><th>Kabul</th><th>Tamamlanan</th><th>Reddedilen</th></tr></thead>
                    <tbody>
                      {questsData.archetypes.map((a) => (
                        <tr key={a.archetype}>
                          <td><strong>{a.archetype}</strong></td>
                          <td>{a.accepted}</td>
                          <td>{a.completed} ({pct(a.completed, a.accepted)})</td>
                          <td>{a.declined}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="adm-card">
                <h2 className="adm-card-title">Aktif Bölge Dağılımı</h2>
                {questsData.regions.map((rg) => (
                  <div key={rg.region_id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                    <strong>{rg.region_id}</strong>
                    <span className="adm-pill">{rg.active_slots} slot</span>
                  </div>
                ))}
              </div>
            </section>

            <div className="adm-card">
              <h2 className="adm-card-title">Görev Bazlı Detaylar</h2>
              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead><tr><th>Görev ID</th><th>Arketip</th><th>Kabul</th><th>Tamamlanan</th><th>Red</th></tr></thead>
                  <tbody>
                    {questsData.quests.map((q) => (
                      <tr key={q.quest_id}>
                        <td><strong>{q.quest_id}</strong></td>
                        <td>{q.archetype}</td>
                        <td>{q.accepted}</td>
                        <td>{q.completed}</td>
                        <td>{q.declined}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {/* TAB 10: SECURITY, SCHEDULED ANNOUNCEMENT STUDIO & AUDIT */}
        {tab === 'liveops' && securityData && (
          <>
            <AdminAnnouncementStudio
              announcements={securityData.announcements}
              onSaved={loadActiveTab}
              onToast={showToast}
            />

            <section className="adm-grid-2">
              <div className="adm-card">
                <h2 className="adm-card-title"><Gift className="h-4 w-4" /> Gönderilen Hediyeler</h2>
                <div className="adm-table-wrap" style={{ maxHeight: 310, overflowY: 'auto' }}>
                  <table className="adm-table">
                    <thead><tr><th>Oyuncu</th><th>Başlık</th><th>Ödüller</th><th>Durum</th></tr></thead>
                    <tbody>
                      {securityData.gifts.map((g) => (
                        <tr key={g.id}>
                          <td><strong>{g.username}</strong></td>
                          <td>{g.title}</td>
                          <td className="adm-sub">{JSON.stringify(g.rewards)}</td>
                          <td>{g.claimed_at ? <span className="adm-pill adm-pill-ok">Alındı (S{g.claimed_slot})</span> : <span className="adm-pill adm-pill-warn">Bekliyor</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="adm-card">
                <h2 className="adm-card-title"><AlertTriangle className="h-4 w-4" /> Anti-Cheat Olayları ({securityData.anticheat.length})</h2>
                <div className="adm-table-wrap" style={{ maxHeight: 310, overflowY: 'auto' }}>
                  <table className="adm-table">
                    <thead><tr><th>Tarih</th><th>Oyuncu</th><th>Şiddet</th><th>Kod</th></tr></thead>
                    <tbody>
                      {securityData.anticheat.map((ac) => (
                        <tr key={ac.id}>
                          <td>{formatDate(ac.created_at)}</td>
                          <td>{ac.username} (S{ac.slot})</td>
                          <td><span className={`adm-pill ${ac.severity === 'flag' ? 'adm-pill-danger' : 'adm-pill-warn'}`}>{ac.severity}</span></td>
                          <td><strong>{ac.code}</strong></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>

            <section className="adm-grid-2">
              <div className="adm-card">
                <h2 className="adm-card-title"><Shield className="h-4 w-4" /> Admin Erişim & Denetim Günlüğü</h2>
                <div className="adm-table-wrap" style={{ maxHeight: 280, overflowY: 'auto' }}>
                  <table className="adm-table">
                    <thead><tr><th>Tarih</th><th>Aktör</th><th>İşlem</th><th>Durum</th></tr></thead>
                    <tbody>
                      {securityData.audit.map((au) => (
                        <tr key={au.id}>
                          <td>{formatDate(au.created_at)}</td>
                          <td>{au.actor_email ?? 'anon'}</td>
                          <td><strong>{au.action}</strong></td>
                          <td><span className={`adm-pill ${au.allowed ? 'adm-pill-ok' : 'adm-pill-danger'}`}>{au.allowed ? 'İzinli' : 'Engellendi'}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="adm-card">
                <h2 className="adm-card-title">İstemci JS Hataları ({securityData.errors.length})</h2>
                <div className="adm-table-wrap" style={{ maxHeight: 280, overflowY: 'auto' }}>
                  <table className="adm-table">
                    <thead><tr><th>Tarih</th><th>Kaynak</th><th>Ekran</th><th>Mesaj</th></tr></thead>
                    <tbody>
                      {securityData.errors.map((er) => (
                        <tr key={er.id}>
                          <td>{formatDate(er.created_at)}</td>
                          <td>{String(er.payload?.source ?? '—')}</td>
                          <td>{String(er.payload?.screen ?? '—')}</td>
                          <td style={{ maxWidth: 320, wordBreak: 'break-word' }}>{String(er.payload?.message ?? '')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  )
}
