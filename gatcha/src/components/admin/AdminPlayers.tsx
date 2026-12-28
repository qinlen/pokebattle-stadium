import { useCallback, useEffect, useState } from 'react'
import { Ban, CheckCircle2, ChevronRight, Download, Flag, RefreshCw, ShieldCheck, UserRound } from 'lucide-react'
import {
  downloadExportFile, fetchAdminPlayerDetail, fetchAdminPlayers,
  type AdminAccessResult, type AdminPlayerDetail, type AdminPlayerDetailSlot, type AdminPlayerSummary,
  type AdminPokemon, type PlayerFilter, type PlayerSort,
} from '../../services/adminService'
import { ivQuality, statRows } from '../../utils/pokemonStats'
import { ItemIcon } from '../ItemIcon'
import { BadgeIcon } from '../BadgeIcon'
import { PokemonSprite } from '../PokemonSprite'
import { AccountActions, DecisionDialog, ModerationHistory, ReviewReason, type Decision } from './AdminModeration'
import {
  AdminDialog, Card, CsvButton, DataTable, Empty, Item, Meter, Metrics, Pager, Pokemon, QueryStatus, SearchBox,
  formatDate, formatDuration, num, pretty, region, roleLabels, useAdminQuery, useSearch,
} from './AdminUI'
import { EVENT_TYPE_LABELS } from './AdminLogsTab'
import { BANNER_LABELS, rarityLabel } from './AdminGachaLogsTab'

type InspectProps = { access: AdminAccessResult; revision: number }
const filters: Record<PlayerFilter, string> = {
  all: 'Tüm oyuncular', active7d: 'Son 7 gün aktif', nosave: 'Yuvası olmayanlar', review: 'İncelemede',
  banned: 'Yasaklı hesaplar', staff: 'Yetkililer', flagged: 'İnceleme geçmişi olanlar',
}
const sortOptions: Record<PlayerSort, string> = {
  recent: 'Son etkinlik', newest: 'Yeni kayıtlar', name: 'İsim (A–Z)', level: 'En yüksek seviye', playtime: 'Oyun süresi',
}
const pageSize = 20
const deviceLabel: Record<string, string> = { desktop: 'Masaüstü', mobile: 'Mobil', tablet: 'Tablet' }

function Avatar({ id }: { id?: string | null }) {
  return <span className="adm-avatar" aria-hidden="true">{id ?
    <PokemonSprite speciesId={id} name={id} side="front" still className="w-full h-full" /> : <UserRound size={22} />}</span>
}

function PlayerStatus({ row }: { row: AdminPlayerSummary }) {
  return <div className="adm-badges">
    {row.is_admin && <span className="adm-pill"><ShieldCheck size={14} />{roleLabels[row.role ?? 'super_admin']}</span>}
    {row.is_banned && <span className="adm-pill adm-pill-danger"><Ban size={14} /> Yasaklı</span>}
    {row.is_flagged && <span className="adm-pill adm-pill-warn"><Flag size={14} /> İncelemede</span>}
    {!row.is_admin && !row.is_banned && !row.is_flagged && <span className="adm-pill adm-pill-ok"><CheckCircle2 size={14} /> Açık</span>}
    {row.anticheat_count > 0 && <small className="adm-sub">{num(row.anticheat_count)} inceleme olayı</small>}
  </div>
}

export function AdminDirectory({ access, revision, initialFilter, moderation, onInspect }: InspectProps & {
  initialFilter: PlayerFilter; moderation: boolean; onInspect: (userId: string) => void
}) {
  const [filter, setFilter] = useState(initialFilter)
  const [sort, setSort] = useState<PlayerSort>('recent')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const query = useSearch(search)
  const request = useCallback(() => fetchAdminPlayers(query, filter, pageSize, page * pageSize, access.moderation ? sort : undefined),
    [access.moderation, filter, page, query, sort])
  const { data, loading, error } = useAdminQuery(request, revision, query === search.trim())
  useEffect(() => {
    if (data && page > 0 && page * pageSize >= data.total) {
      setPage(Math.max(0, Math.ceil(data.total / pageSize) - 1))
    }
  }, [data, page])
  const rows = data?.players ?? []
  const busy = loading
  const changeFilter = (f: PlayerFilter) => { setFilter(f); setPage(0) }
  return <>
    {moderation && <div className="adm-segments" role="group" aria-label="Moderasyon filtreleri">
      {(['review','banned','flagged','staff','all'] as const).map(id =>
        <button key={id} aria-pressed={filter === id} onClick={() => changeFilter(id)}>{filters[id]}</button>)}
    </div>}
    <Card title={<>{filters[filter]} <span className="adm-count">{num(data?.total)}</span></>}
      hint={moderation && filter === 'banned' ? 'Süresi dolmamış yasaklar. Yasağı kaldırmak için hesabı inceleyin.' :
        moderation && filter === 'review' ? 'En az bir yuvası işaretlenmiş hesaplar. İnceleme işareti oyun erişimini engellemez.' :
        (access.role === 'moderator' ? 'Oyuncu, eğitmen veya hesap kimliğiyle arayın.' : 'Oyuncu, eğitmen, e-posta veya hesap kimliğiyle arayın.')}
      actions={access.role !== 'moderator' && <CsvButton name="oyuncular" rows={rows} page />}>
      <div className="adm-filters">
        <SearchBox value={search} onChange={s => { setSearch(s); setPage(0) }}
          label="Oyuncu ara" />
        {!moderation && <select className="adm-select" aria-label="Oyuncu durumu" value={filter} onChange={e => changeFilter(e.target.value as PlayerFilter)}>
          {(Object.keys(filters) as PlayerFilter[]).filter(key => access.moderation || !['review','banned','staff'].includes(key)).map(key =>
            <option value={key} key={key}>{filters[key]}</option>)}
        </select>}
        {access.moderation && <select className="adm-select" aria-label="Oyuncuları sırala" value={sort}
          onChange={e => { setSort(e.target.value as PlayerSort); setPage(0) }}>
          {Object.entries(sortOptions).map(([id,label]) => <option key={id} value={id}>{label}</option>)}
        </select>}
      </div>
      <QueryStatus loading={busy && !data} error={error} />
      {data && <div aria-busy={busy}>
        {!rows.length ? <Empty>{query ? 'Aramayla eşleşen oyuncu yok.' : 'Bu filtrede oyuncu yok.'}</Empty> :
          <div className="adm-table-wrap adm-player-list" role="region" aria-label="Oyuncu listesi" tabIndex={0}>
            <table className="adm-table">
              <thead><tr>
                <th scope="col">Oyuncu</th><th scope="col">Durum</th><th scope="col">İlerleme</th>
                <th scope="col">{filter === 'banned' ? 'Yasak bitişi' : 'Oyun süresi'}</th>
                <th scope="col">Son etkinlik · TSİ</th><th scope="col"><span className="sr-only">İşlem</span></th>
              </tr></thead>
              <tbody>{rows.map(p => <tr key={p.user_id}>
                <td><button className="adm-identity" type="button" onClick={() => onInspect(p.user_id)}>
                  <Avatar id={p.avatar} /><span><strong>{p.username}</strong>
                    <span className="adm-sub">{p.trainer_names.filter(n => n && n !== p.username).join(' · ') || (p.last_region ? region(p.last_region) : 'Kimlik · ' + p.user_id.slice(0,8))}</span>
                  </span>
                </button></td>
                <td><PlayerStatus row={p} /></td>
                <td data-label="İlerleme">{p.slot_count ? <><b>Sv. {p.max_trainer_level}</b><div className="adm-sub">{p.slot_count} yuva · {p.max_badges} rozet</div></> : 'Yuva yok'}</td>
                <td data-label={filter === 'banned' ? 'Yasak bitişi' : 'Oyun süresi'}>{filter === 'banned' ?
                  (p.banned_until ? formatDate(p.banned_until) : 'Süresiz') : formatDuration(p.total_playtime_ms / 1000)}</td>
                <td data-label="Son etkinlik">{formatDate(p.recent_at ?? p.last_seen_at ?? p.last_save_at ?? p.last_sign_in_at)}
                  <div className="adm-sub">{p.device_type ? (deviceLabel[p.device_type] ?? pretty(p.device_type)) + ' · ' : ''}{num(p.session_count)} oturum</div>
                </td>
                <td><button className="adm-btn" data-inspect-player={p.user_id} aria-label={p.username + ' hesabını incele'} onClick={() => onInspect(p.user_id)}>İncele <ChevronRight size={16} /></button></td>
              </tr>)}</tbody>
            </table>
          </div>}
        <Pager page={page} total={data.total} pageSize={pageSize} onPage={setPage} busy={busy} />
      </div>}
    </Card>
  </>
}

function MonDetail({ mon }: { mon: AdminPokemon }) {
  const iv = mon.ivs && statRows.every(({ key }) => Number.isFinite(mon.ivs?.[key])) ? ivQuality(mon.ivs) : null
  return <div className="adm-mon-detail">
    <div className="adm-mon-portrait">
      <PokemonSprite speciesId={mon.speciesId} name={mon.name || mon.speciesId} shiny={mon.shiny} side="front" still className="adm-portrait-art" />
      <div>
        <h3>{mon.name || pretty(mon.speciesId)} {mon.shiny && <span className="adm-shiny">✦ Shiny</span>}</h3>
        <p>Sv. {mon.level}{mon.types?.length ? ' · ' + mon.types.join(' / ') : ''}</p>
        {iv && <p className="adm-sub">IV %{iv.percent} · {iv.label}</p>}
        {mon.maxHp != null && <p className="adm-sub">Can {num(mon.hp)} / {num(mon.maxHp)}</p>}
        {mon.xp != null && <p className="adm-sub">Deneyim {num(mon.xp)}{mon.nextLevelXp ? ' / ' + num(mon.nextLevelXp) : ''}</p>}
      </div>
    </div>
    {(mon.stats || iv) && <div className="adm-stat-bars">
      {statRows.map(({ key,label }) => <div key={key}>
        <span>{label}</span><b>{num(key === 'hp' ? mon.maxHp : mon.stats?.[key])}</b>
        {iv && <><Meter value={mon.ivs![key]} total={31} /><small>IV {mon.ivs![key]}</small></>}
      </div>)}
    </div>}
    <div className="adm-mon-moves">
      {mon.moves?.length ? <div className="adm-badges">{mon.moves.filter(Boolean).map((m,i) =>
        <span key={i} className="adm-pill">{pretty(m)}{mon.skillRanks?.[m] && ' · +' + mon.skillRanks[m]}</span>)}</div> : <p className="adm-sub">Hamle bilgisi yok.</p>}
      {mon.ability && <p>Yetenek · {mon.ability}</p>}
      {mon.item && <p>Eşya · {mon.item}</p>}
      {mon.caughtBall && <Item id={mon.caughtBall} />}
      {mon.caughtBiome && <p>{region(mon.caughtBiome)}</p>}
    </div>
  </div>
}

function Roster({ slot }: { slot: AdminPlayerDetailSlot }) {
  const [box, setBox] = useState(false)
  const [selection, setSelection] = useState(0)
  const [query, setQuery] = useState('')
  const [shiny, setShiny] = useState(false)
  const list = box ? (slot.pc ?? slot.topPc) : slot.party
  const shown = list.filter(mon => !box || ((!shiny || mon.shiny) &&
    (mon.name + ' ' + mon.speciesId).toLowerCase().includes(query.toLowerCase().trim())))
  const current = shown[selection] ?? shown[0]
  return <Card title="Pokémon koleksiyonu" actions={<div className="adm-segments" role="group" aria-label="Koleksiyon">
    {[false,true].map(isBox => <button key={String(isBox)} aria-pressed={box === isBox} onClick={() => { setBox(isBox); setSelection(0) }}>
      {isBox ? 'PC (' + slot.pcCount + ')' : 'Takım (' + slot.party.length + ')'}
    </button>)}
  </div>}>
    {box && <>
      <div className="adm-filters">
        <SearchBox value={query} label="PC’de Pokémon ara" onChange={value => { setQuery(value); setSelection(0) }} />
        <label className="adm-check"><input type="checkbox" checked={shiny} onChange={e => { setShiny(e.target.checked); setSelection(0) }} /> Sadece Shiny</label>
      </div>
      {!slot.pc && slot.topPc.length < slot.pcCount && <div className="adm-sub">Sunucudan gelen ilk {slot.topPc.length} Pokémon gösteriliyor.</div>}
    </>}
    {current ? <>
      <div className="adm-roster" role="group" aria-label="Pokémon seçin">
        {shown.map((mon,i) => <button key={i} type="button" aria-pressed={current === mon} onClick={() => setSelection(i)}>
          <Pokemon id={mon.speciesId} name={mon.name} shiny={mon.shiny} />
          <small>Sv. {mon.level}</small>
        </button>)}
      </div>
      <MonDetail mon={current} />
    </> : <Empty>Gösterilecek Pokémon yok.</Empty>}
  </Card>
}

function Characters({ detail, access, decide }: { detail: AdminPlayerDetail; access: AdminAccessResult; decide: (action: Decision, slot: number) => void }) {
  const [slotId, setSlot] = useState(detail.slots.find(s => s.is_flagged)?.slot ?? detail.slots[0]?.slot)
  const slot = detail.slots.find(s => s.slot === slotId) ?? detail.slots[0]
  if (!slot) return <Empty>Bu hesapta henüz kayıtlı karakter yok.</Empty>
  const code = slot.flag_reason || 'admin_review'
  const player = String(slot.summary.trainerName ?? 'Eğitmen')
  return <>
    <div className="adm-between">
      <div className="adm-segments" role="group" aria-label="Karakter yuvaları">{detail.slots.map(s =>
        <button key={s.slot} type="button" aria-pressed={s.slot === slot.slot} onClick={() => setSlot(s.slot)}>
          {s.is_flagged && <Flag size={15} aria-label="İncelemede" />} Yuva {s.slot} · {String(s.summary.trainerName ?? 'Eğitmen')}
        </button>)}
      </div>
      {(access.role === 'super_admin' || detail.role === 'player' || !access.moderation) &&
        <button className="adm-btn" onClick={() => decide(slot.is_flagged ? 'clear' : 'flag',slot.slot)}>
          <Flag size={16} /> {slot.is_flagged ? 'Bayrağı kaldır' : 'İncelemeye al'}
        </button>}
    </div>
    {slot.is_flagged && <div data-admin-review={code} className="adm-warning">
      <strong>İncelemede · {code}</strong>
      <ReviewReason code={code} event={detail.anticheat.find(ac => ac.slot === slot.slot && ac.code === code)} />
      <div>Son başarılı kayıt · Takım {slot.party.length} · PC {slot.pcCount}</div>
    </div>}
    <Card title={<>{player} · Sv. {String(slot.summary.trainerLevel ?? '—')}</>}
      hint={region(slot.regionId) + ' · Son kayıt ' + formatDate(slot.updated_at) + ' TSİ · Rev. ' + slot.revision}
      actions={<div className="adm-badges">{slot.badges.map(id => <BadgeIcon key={id} badgeId={id} alt={pretty(id)} className="adm-earned" />)}
        <b>{slot.badges.length}/6 rozet</b></div>}>
      <Metrics rows={[
        ['Oyun süresi', formatDuration(Number(slot.summary.playtimeMs ?? 0) / 1000)],
        ['Yakalanan / görülen', slot.pokedexCaught + ' / ' + slot.pokedexSeen], ['Galibiyet',slot.totalWins],
        ['Tamamlanan görev',slot.questsCompleted], ['Altın',slot.inventory.gold ?? 0, <ItemIcon item="gold" />],
      ]} />
    </Card>
    <Roster key={slot.slot} slot={slot} />
    <Card title="Çanta ve ilerleme">
      <div className="adm-inventory">{Object.entries(slot.inventory).map(([id,value]) =>
        <div key={id}><Item id={id} /><b>{num(value)}</b></div>)}</div>
      <Metrics rows={[
        ['Mağlup edilen eğitmen',slot.defeatedTrainers], ['Seri',slot.winStreak], ['Kule katı',Number(slot.tower?.bestFloor ?? 0)],
        ['Balık zinciri',slot.fishingBestChain], ['Yumurta',slot.eggsHatched], ['Ustalık',num(slot.masteryCount)],
        ['Kilometre taşı',num(slot.claimedMilestonesCount)], ['Garanti sayacı',String(slot.gacha?.pity ?? '—')],
      ]} />
    </Card>
  </>
}

function PlayerHistory({ detail, section }: { detail: AdminPlayerDetail; section: string }) {
  const [event, setEvent] = useState('')
  const summary = detail.gachaSummary
  if (section === 'sessions') return <Card title="Son oturumlar">
    <DataTable label="Son oturumlar" rows={detail.sessions ?? []} rowKey={s => s.session_id} columns={[
      ['Başlangıç', s => formatDate(s.started_at), s => s.started_at], ['Son etkinlik', s => formatDate(s.last_seen_at), s => s.last_seen_at],
      ['Süre', s => formatDuration(s.duration_sec), s => s.duration_sec,'num'], ['Yuva', s => s.slot],
      ['Sürüm ve cihaz', s => s.app_version + ' · ' + pretty(s.device_type)], ['Dil ve tema', s => s.language.toUpperCase() + ' · ' + pretty(s.theme)],
      ['Ekran süreleri', s => <details><summary>Göster</summary>{Object.entries(s.screen_secs ?? {}).map(([k,v]) => <div key={k}>{pretty(k)} · {formatDuration(v)}</div>)}</details>],
    ]} />
  </Card>
  if (section === 'logs') return <Card title="Son oyuncu hareketleri" actions={
    <select className="adm-select" aria-label="Hareket türü" onChange={e => setEvent(e.target.value)} value={event}>
      <option value="">Tüm olaylar</option>
      {[...new Set(detail.events.map(e => e.event_type))].map(t => <option key={t} value={t}>{EVENT_TYPE_LABELS[t] ?? t}</option>)}
    </select>}>
    <DataTable key={event} label="Hareketler" rows={detail.events.filter(e => !event || e.event_type === event)} rowKey={e => e.id} columns={[
      ['Tarih', e => formatDate(e.created_at), e => e.created_at], ['Yuva', e => e.slot],
      ['Olay', e => EVENT_TYPE_LABELS[e.event_type] ?? e.event_type, e => e.event_type],
      ['Tür ve bölge', e => [e.species_id, e.region_id].filter(Boolean).map(pretty).join(' · ') || '—'],
      ['Ayrıntılar', e => <details><summary>Göster</summary><pre>{JSON.stringify(e.payload,null,2)}</pre></details>],
    ]} />
  </Card>
  if (section === 'ledger') return <Card title="Son ekonomi işlemleri">
    <DataTable label="Ekonomi defteri" rows={detail.ledger} rowKey={r => r.id} columns={[
      ['Tarih', r => formatDate(r.created_at), r => r.created_at], ['Yuva', r => r.slot],
      ['İşlem', r => pretty(r.action), r => r.action], ['Altın', r => (r.delta_gold > 0 ? '+' : '') + num(r.delta_gold), r => r.delta_gold, 'num'],
      ['Ayrıntılar', r => <details><summary>Göster</summary><pre>{JSON.stringify(r.payload,null,2)}</pre></details>],
    ]} />
  </Card>
  if (section === 'gacha') return <Card title="Çağırmalar">
    {summary && <><Metrics rows={[
      ['Toplam',summary.totalPulls], ['Efsanevi',summary.legendaryCount], ['Destansı',summary.epicCount], ['Nadir',summary.rareCount],
      ['Shiny',summary.shinyCount], ['Garantili',summary.guaranteedCount], ['Ortalama IV','%' + num(summary.avgIvPct)],
    ]} /><p className="adm-sub">Günlük {summary.dailyCount} · Altın {summary.goldCount} · Kristal {summary.crystalCount} · Küre {summary.orbCount}</p></>}
    <DataTable label="Son çağırmalar" rows={detail.gachaLogs ?? []} rowKey={r => r.id} columns={[
      ['Sıra', r => r.pull_seq, r => r.pull_seq], ['Tarih', r => formatDate(r.created_at), r => r.created_at], ['Yuva', r => r.slot],
      ['Tür', r => BANNER_LABELS[r.banner]], ['Pokémon', r => <Pokemon id={r.species_id} shiny={r.shiny} />, r => r.species_id],
      ['Nadirlik', r => rarityLabel(r.rarity)], ['IV', r => '%' + num(r.iv_percent), r => r.iv_percent,'num'],
      ['Sayaç', r => r.pity_before + ' → ' + r.pity_after],
    ]} />
  </Card>
  return <ModerationHistory detail={detail} />
}

const detailSections = [
  ['slots','Karakterler'], ['sessions','Oturumlar'], ['logs','Hareketler'],
  ['gacha','Çağırmalar'], ['ledger','Ekonomi'], ['moderation','İnceleme ve hediyeler'],
]

export function PlayerInspector({ userId, access, revision, onClose, onRefresh }: InspectProps & {
  userId: string; onClose: () => void; onRefresh: () => void
}) {
  const [section, setSection] = useState('slots')
  const [decision, setDecision] = useState<{ action: Decision; slot?: number }>()
  const [message, setMessage] = useState('')
  const request = useCallback(() => fetchAdminPlayerDetail(userId), [userId])
  const { data, loading, error } = useAdminQuery(request, revision)
  const user = data?.user
  const decide = (action: Decision, slot?: number) => { setMessage(''); setDecision({ action, slot }) }
  return <AdminDialog title="Oyuncu incelemesi" wide onClose={onClose}>
    {!data && <><QueryStatus error={error} loading={loading} />
      {error && <button className="adm-btn" onClick={onRefresh}><RefreshCw size={16} /> Yenile</button>}</>}
    {data && !user && <Empty>Oyuncu bulunamadı.</Empty>}
    {data && user && <div className="adm-stack" data-player-xray aria-busy={loading}>
      {message && <div className="adm-success" role="status"><CheckCircle2 size={16} /> {message}</div>}
      <div className="adm-between">
        <div className="adm-identity">
          <Avatar id={data.slots[0]?.avatar || data.slots[0]?.party[0]?.speciesId} />
          <div>
            <h2>{user.username} {data.role && <span className="adm-pill">{roleLabels[data.role]}</span>}</h2>
            {user.email && <div>{user.email} · {user.email_confirmed_at ? 'Doğrulanmış' : 'Doğrulanmamış'}</div>}
            <div className="adm-sub adm-selectable">{user.user_id}</div>
          </div>
        </div>
        <div className="adm-controls">
          <button className="adm-btn adm-icon" title="Hesabı yenile" aria-label="Hesabı yenile" disabled={loading} onClick={onRefresh}><RefreshCw /></button>
          {access.role !== 'moderator' && <button className="adm-btn" onClick={() =>
            downloadExportFile('oyuncu-' + user.username + '.json', JSON.stringify(data, null, 2), 'application/json')}><Download size={16} /> JSON</button>}
        </div>
      </div>
      {data.ban && <div className="adm-alert"><strong><Ban size={16} /> Hesap yasaklı · {data.ban.expires_at ? formatDate(data.ban.expires_at) + ' TSİ tarihine kadar' : 'Süresiz'}</strong>
        <p>{data.ban.reason}</p></div>}
      <Metrics rows={[
        ['Kayıt · TSİ',formatDate(user.created_at)], ['Son giriş · TSİ',formatDate(user.last_sign_in_at)],
        ['Oturum',user.sessions_count + ' · ' + formatDuration(user.total_session_sec)],
        ['Hareket',user.total_events ?? data.events.length], ['Çağırma',num(user.total_gacha_pulls ?? data.gachaSummary?.totalPulls)],
      ]} />
      {!loading && <AccountActions access={access} detail={data} onAction={decide} />}
      <label className="adm-detail-select">Bölüm
        <select className="adm-select" value={section} onChange={e => setSection(e.target.value)}>
          {detailSections.map(([id,label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <div className="adm-segments adm-detail-nav" role="group" aria-label="Oyuncu ayrıntıları">
        {detailSections.map(([id,label]) => <button key={id} type="button" data-player-subtab={id} aria-pressed={section === id}
          onClick={() => setSection(id)}>{label}</button>)}
      </div>
      {section === 'slots' ? <Characters detail={data} access={access} decide={decide} /> : <PlayerHistory section={section} detail={data} />}
      {decision && <DecisionDialog {...decision} access={access} detail={data} onClose={() => setDecision(undefined)}
        onSuccess={msg => {
          setMessage(msg)
          if (decision.action === 'gift' || decision.action === 'note') setSection('moderation')
          setDecision(undefined)
          onRefresh()
        }} />}
    </div>}
  </AdminDialog>
}
