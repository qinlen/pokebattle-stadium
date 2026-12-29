import { useEffect, useState } from 'react'
import { Ban, CalendarDays, Edit3, Pause, Play, RotateCcw, Trash2 } from 'lucide-react'
import { controlEvent, type AdminAnnouncementRow, type EventAction } from '../../services/adminService'
import { eventLabel, getAnnouncementPhase, targetNames } from '../../services/liveOps'
import { serverNow } from '../../services/serverClock'
import { EventIcon } from '../EventIcon'
import { AnnouncementText } from '../AnnouncementText'
import { AdminDialog, errorText, formatDate } from './AdminUI'

type Props = {
  rows: AdminAnnouncementRow[]
  busy: boolean
  setBusy: (busy: boolean) => void
  edit: (row: AdminAnnouncementRow) => void
  changed: (row: AdminAnnouncementRow, action: EventAction, updated: string | null) => void
}
type Confirmation = { row: AdminAnnouncementRow; action: 'cancel' | 'delete' }
const now = () => serverNow() ?? Date.now()

export function AdminEventControls({ rows, busy, setBusy, edit, changed }: Props) {
  const [pending, setPending] = useState<Confirmation | null>(null)
  const [error, setError] = useState('')
  const [time, setTime] = useState(now)
  useEffect(() => {
    let timer = 0
    const tick = () => {
      const current = now()
      setTime(current)
      const boundary = Math.min(...rows.flatMap(row => [Date.parse(row.starts_at), Date.parse(row.ends_at ?? '')])
        .filter(t => t > current))
      timer = window.setTimeout(tick, Math.min(60000, boundary - current + 10))
    }
    tick()
    return () => window.clearTimeout(timer)
  }, [rows])
  const close = () => { setPending(null); setError('') }
  const run = async (row: AdminAnnouncementRow, action: EventAction) => {
    setError('')
    setBusy(true)
    try {
      const result = await controlEvent(row, action)
      if (!result.ok) return setError(result.error ?? 'Etkinlik değiştirilemedi.')
      close()
      changed(row, action, result.updated_at)
    } catch (e) { setError(errorText(e)) }
    finally { setBusy(false) }
  }
  return <section className="adm-card" data-event-management>
    <div className="adm-card-head">
      <h2 className="adm-card-title"><CalendarDays size={19} /> Etkinlik yönetimi <span className="adm-pill">{rows.length}</span></h2>
      <span className="adm-sub">Türkiye saati (UTC+3)</span>
    </div>
    <p className="adm-sub">{rows.length ? 'Duraklatınca bitiş saati değişmez. İptal edilen etkinlikler geri alınabilir. Kalıcı silme geri alınamaz.' :
      'Kayıtlı etkinlik yok. Aşağıdaki formdan yeni bir etkinlik oluşturabilirsiniz.'}</p>
    {error && !pending && <p role="alert" className="adm-alert">{error}</p>}
    {rows.length > 0 && <div className="adm-event-list">
      {rows.map(row => {
        const phase = getAnnouncementPhase({ startsAt:row.starts_at, endsAt:row.ends_at }, time)
        const cancelled = !!row.cancelled_at
        const expired = phase === 'expired'
        const status = cancelled ? 'İptal edildi' : expired ? 'Süresi doldu' :
          !row.is_active ? 'Duraklatıldı' : phase === 'upcoming' ? 'Planlandı' : 'Canlı'
        const tone = cancelled ? 'adm-pill-danger' : expired ? '' :
          !row.is_active || phase === 'upcoming' ? 'adm-pill-warn' : 'adm-pill-ok'
        const action = row.is_active ? 'pause' : 'resume'
        const targets = targetNames(row.event_kind ?? 'none', row.event_targets ?? [], 'tr')
        return <article key={row.id} className="adm-ann-row" data-event-row={row.event_kind}>
          <div className="adm-event-info">
            <div className="adm-badges">
              <span className={'adm-pill ' + tone}>{status}</span>
              <span className="adm-pill"><EventIcon kind={row.event_kind} />{eventLabel(row.event_kind, row.event_multiplier)}</span>
              {row.is_pinned && <span className="adm-pill">Sabit</span>}
            </div>
            <strong>{row.title_tr}</strong>
            {targets.length > 0 && <div className="adm-sub">{targets.join(', ')}</div>}
            <div className="adm-sub">{formatDate(row.starts_at)} – {row.ends_at ? formatDate(row.ends_at) : 'Süresiz'}</div>
            <details className="adm-sub">
              <summary>Duyuru ve gösterim</summary>
              <div>{[row.show_on_title && 'Giriş', row.show_in_game && 'Oyun içi', row.preview_before_start && 'Yaklaşan', row.show_countdown && 'Geri sayım'].filter(Boolean).join(' · ')}</div>
              <AnnouncementText text={row.body_tr} />
              {row.title_en && <p>EN · {row.title_en}</p>}
              {row.body_en && <AnnouncementText text={row.body_en} />}
            </details>
          </div>
          <div className="adm-controls">
            {cancelled ? <button type="button" className="adm-btn" data-event-action="restore" disabled={busy}
              onClick={() => void run(row,'restore')}><RotateCcw size={15}/> Geri al</button> : <>
              <button type="button" className="adm-btn" title="Düzenle" data-event-action="edit" disabled={busy}
                onClick={() => edit(row)}><Edit3 size={15}/> {expired ? 'Yeniden planla' : 'Düzenle'}</button>
              {!expired && <>
                <button type="button" className="adm-btn" data-event-action={action} disabled={busy}
                  title={row.is_active ? 'Duraklat' : 'Aktifleştir'} onClick={() => void run(row,action)}>
                  {row.is_active ? <><Pause size={15}/> Duraklat</> : <><Play size={15}/> {phase === 'upcoming' ? 'Planı etkinleştir' : 'Devam et'}</>}
                </button>
                <button type="button" className="adm-btn" data-event-action="cancel" disabled={busy}
                  onClick={() => { setError(''); setPending({row,action:'cancel'}) }}><Ban size={15}/> İptal et</button>
              </>}
            </>}
            <button type="button" className="adm-btn adm-btn-danger" data-event-action="delete" disabled={busy}
              onClick={() => { setError(''); setPending({row,action:'delete'}) }}><Trash2 size={15}/> Kalıcı sil</button>
          </div>
        </article>
      })}
    </div>}
    {pending && <AdminDialog title={pending.action === 'delete' ? 'Etkinliği kalıcı olarak sil' : 'Etkinliği iptal et'} onClose={close} busy={busy}>
      <strong>{pending.row.title_tr}</strong>
      <p>{pending.action === 'delete' ? 'Etkinlik ve bağlı duyuru silinecek. Bu işlem geri alınamaz.' :
        'Etkinlik ve duyurusu yayından kalkacak. Planlanmışsa başlamayacak. Geri alırsanız duraklatılmış olarak dönecek.'}</p>
      <p className="adm-sub">Bu bonus artık uygulanmaz. Önceden kazanılan ödüller korunur.</p>
      {error && <p role="alert" className="adm-alert">{error}</p>}
      <div className="adm-actions">
        <button type="button" className="adm-btn" disabled={busy} onClick={close}>Vazgeç</button>
        <button type="button" className="adm-btn adm-btn-danger" data-confirm-event={pending.action}
          disabled={busy} onClick={() => void run(pending.row, pending.action)}>
          {pending.action === 'delete' ? 'Kalıcı olarak sil' : 'Etkinliği iptal et'}
        </button>
      </div>
    </AdminDialog>}
  </section>
}
