import { useCallback, useMemo, useRef, useState } from 'react'
import { AnnouncementText } from '../AnnouncementText'
import { AnnouncementEditor, eventCopy } from './AnnouncementEditor'
import { ItemIcon } from '../ItemIcon'
import { AdminDialog, errorText, formatDate } from './AdminUI'
import { Calendar, Clock, Edit3, Eye, Megaphone, Pause, Pin, Play, Trash2, X } from 'lucide-react'
import {
  adminDeleteAnnouncement,
  adminUpsertAnnouncement,
  type AdminAnnouncementRow,
} from '../../services/adminService'
import {
  announcementCategoryLabel, eventLabel, type EventKind,
  formatAnnouncementTimingLabel,
  getAnnouncementPhase,
  type AnnouncementCategory,
  type AnnouncementSeverity,
} from '../../services/liveOps'

function toLocalInputValue(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString('sv-SE', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit',
    day: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(' ', 'T')
}

function localInputToIso(val: string): string | null {
  if (!val.trim()) return null
  const d = new Date(val + '+03:00')
  if (Number.isNaN(d.getTime())) return null
  return d.toISOString()
}

type DurationPreset = 'none' | '1h' | '6h' | '24h' | '3d' | '7d' | 'custom'

const DURATION_PRESET_MS: Partial<Record<DurationPreset, number>> = {
  '1h': 3600_000,
  '6h': 6 * 3600_000,
  '24h': 24 * 3600_000,
  '3d': 3 * 86400_000,
  '7d': 7 * 86400_000,
}

interface AdminAnnouncementStudioProps {
  announcements: AdminAnnouncementRow[]
  onSaved: () => Promise<void>
  onToast: (msg: string) => void
}

export function AdminAnnouncementStudio({
  announcements,
  onSaved,
  onToast,
}: AdminAnnouncementStudioProps) {
  const editor = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const [remove, setRemove] = useState<AdminAnnouncementRow | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [titleTr, setTitleTr] = useState('')
  const [bodyTr, setBodyTr] = useState('')
  const [titleEn, setTitleEn] = useState('')
  const [bodyEn, setBodyEn] = useState('')
  const [severity, setSeverity] = useState<AnnouncementSeverity>('event')
  const [category, setCategory] = useState<AnnouncementCategory>('event')

  const [scheduleMode, setScheduleMode] = useState<'now' | 'scheduled'>('now')
  const [startsAtLocal, setStartsAtLocal] = useState('')

  const [durationPreset, setDurationPreset] = useState<DurationPreset>('24h')
  const [endsAtLocal, setEndsAtLocal] = useState('')

  const [isPinned, setIsPinned] = useState(false)
  const [showCountdown, setShowCountdown] = useState(true)
  const [previewBeforeStart, setPreviewBeforeStart] = useState(true)
  const [showOnTitle, setShowOnTitle] = useState(true)
  const [showInGame, setShowInGame] = useState(true)
  const [busy, setBusy] = useState(false)

  const [eventKind, setEventKind] = useState<EventKind>('none')
  const [multiplier, setMultiplier] = useState(2)
  const changeEvent = (kind: EventKind, rate: number) => {
    const [prevTitle, prevBody] = eventCopy(eventKind, multiplier)
    const [title, body] = eventCopy(kind, rate)
    if (!titleTr.trim() || titleTr === prevTitle) setTitleTr(title)
    if (!bodyTr.trim() || bodyTr === prevBody) setBodyTr(body)
    if (kind !== 'none') { setCategory('event'); setSeverity('event') }
    setEventKind(kind)
    setMultiplier(rate)
  }

  const resetForm = () => {
    setEventKind('none')
    setMultiplier(2)
    setError('')
    setEditingId(null)
    setTitleTr('')
    setBodyTr('')
    setTitleEn('')
    setBodyEn('')
    setSeverity('event')
    setCategory('event')
    setScheduleMode('now')
    setStartsAtLocal('')
    setDurationPreset('24h')
    setEndsAtLocal('')
    setIsPinned(false)
    setShowCountdown(true)
    setPreviewBeforeStart(true)
    setShowOnTitle(true)
    setShowInGame(true)
  }

  const loadForEdit = (row: AdminAnnouncementRow) => {
    setError('')
    editor.current?.focus()
    setEditingId(row.id)
    setEventKind(row.event_kind ?? 'none')
    setMultiplier(row.event_multiplier === 4 ? 4 : 2)
    setTitleTr(row.title_tr)
    setBodyTr(row.body_tr)
    setTitleEn(row.title_en)
    setBodyEn(row.body_en)
    setSeverity(row.severity)
    setCategory(row.category ?? 'general')
    setScheduleMode('scheduled')
    setStartsAtLocal(toLocalInputValue(row.starts_at))
    if (row.ends_at) {
      setDurationPreset('custom')
      setEndsAtLocal(toLocalInputValue(row.ends_at))
    } else {
      setDurationPreset('none')
      setEndsAtLocal('')
    }
    setIsPinned(Boolean(row.is_pinned))
    setShowCountdown(row.show_countdown !== false)
    setPreviewBeforeStart(Boolean(row.preview_before_start))
    setShowOnTitle(row.show_on_title !== false)
    setShowInGame(row.show_in_game !== false)
  }

  const edited = announcements.find(row => row.id === editingId)
  const resolveWindow = useCallback((now: number) => {
    const keepStart = scheduleMode === 'scheduled' && edited && startsAtLocal === toLocalInputValue(edited.starts_at)
    const startIso = keepStart ? edited.starts_at : scheduleMode === 'scheduled'
      ? (localInputToIso(startsAtLocal) ?? new Date(now + 3600_000).toISOString())
      : new Date(now).toISOString()
    const startMs = Date.parse(startIso)
    let endIso: string | null = null
    if (durationPreset === 'custom') {
      endIso = edited && endsAtLocal === toLocalInputValue(edited.ends_at) ? edited.ends_at : localInputToIso(endsAtLocal)
    } else if (durationPreset !== 'none') {
      const addMs = DURATION_PRESET_MS[durationPreset] ?? 86400_000
      endIso = new Date(startMs + addMs).toISOString()
    }
    return { startIso, endIso, keepStart }
  }, [edited, scheduleMode, startsAtLocal, durationPreset, endsAtLocal])
  const resolvedWindow = useMemo(() => resolveWindow(Date.now()), [resolveWindow])

  const previewTiming = useMemo(
    () => formatAnnouncementTimingLabel(
      { startsAt: resolvedWindow.startIso, endsAt: resolvedWindow.endIso, showCountdown },
      Date.now(),
      'tr',
    ),
    [resolvedWindow, showCountdown],
  )

  const handleSubmit = async () => {
    setError('')
    if (!showOnTitle && !showInGame) {
      setError('En az bir gösterim yeri seçin.')
      return
    }
    if (!titleTr.trim() || !bodyTr.trim()) {
      setError('Türkçe başlık ve açıklama zorunludur.')
      return
    }
    if (scheduleMode === 'scheduled' && !localInputToIso(startsAtLocal)) {
      setError('Zamanlı yayın için geçerli bir başlangıç tarihi seçin.')
      return
    }
    const now = Date.now()
    const { startIso, endIso, keepStart } = resolveWindow(now)
    if (scheduleMode === 'scheduled' && !keepStart && Date.parse(startIso) <= now) {
      setError('Başlangıç zamanı gelecekte olmalı.')
      return
    }
    if (durationPreset === 'custom' && !localInputToIso(endsAtLocal)) {
      setError('Özel bitiş tarihi geçersiz.')
      return
    }
    if (endIso && Date.parse(endIso) <= Date.parse(startIso)) {
      setError('Bitiş zamanı başlangıç zamanından sonra olmalıdır.')
      return
    }
    setBusy(true)
    try {
      const res = await adminUpsertAnnouncement({
        id: editingId,
        titleTr: titleTr.trim(),
        bodyTr: bodyTr.trim(),
        titleEn: titleEn.trim(),
        bodyEn: bodyEn.trim(),
        severity,
        category,
        eventKind, multiplier,
        isActive: edited?.is_active ?? true,
        isPinned,
        showCountdown,
        previewBeforeStart: scheduleMode === 'scheduled' ? previewBeforeStart : false,
        showOnTitle,
        showInGame,
        startsAt: scheduleMode === 'scheduled' ? startIso : null,
        durationMinutes: scheduleMode === 'now' && DURATION_PRESET_MS[durationPreset]
          ? DURATION_PRESET_MS[durationPreset]! / 60_000 : undefined,
        endsAt: endIso,
      })
      if (!res.ok) {
        setError(`Duyuru kaydedilemedi: ${res.error ?? 'hata'}`)
        return
      }
      onToast(editingId ? 'Duyuru güncellendi!' : scheduleMode === 'scheduled' ? 'Zamanlı duyuru planlandı!' : 'Canlı duyuru yayınlandı!')
      resetForm()
      await onSaved()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  const handleToggleActive = async (row: AdminAnnouncementRow) => {
    setError('')
    setBusy(true)
    try {
      const res = await adminUpsertAnnouncement({
        id: row.id,
        titleTr: row.title_tr,
        bodyTr: row.body_tr,
        titleEn: row.title_en,
        bodyEn: row.body_en,
        severity: row.severity,
        category: row.category ?? 'general',
        eventKind: row.event_kind, multiplier: row.event_multiplier,
        isActive: !row.is_active,
        isPinned: Boolean(row.is_pinned),
        showCountdown: row.show_countdown !== false,
        previewBeforeStart: Boolean(row.preview_before_start),
        showOnTitle: row.show_on_title !== false,
        showInGame: row.show_in_game !== false,
        startsAt: row.starts_at,
        endsAt: row.ends_at,
      })
      if (!res.ok) {
        setError(`Durum değiştirilemedi: ${res.error ?? 'hata'}`)
        return
      }
      onToast(row.is_active ? 'Duyuru duraklatıldı.' : 'Duyuru yeniden aktifleştirildi.')
      await onSaved()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  const quickScheduleOffset = (minutes: number) => {
    setScheduleMode('scheduled')
    setStartsAtLocal(toLocalInputValue(new Date(Date.now() + minutes * 60_000).toISOString()))
  }

  return (
    <div className="adm-card" data-admin-announcement-studio>
      <div className="adm-card-head">
        <div>
          <h2 className="adm-card-title">
            <Megaphone className="h-4 w-4" />
            {editingId ? 'Duyuruyu düzenle' : 'Yeni duyuru'}
          </h2>
          <div className="adm-sub">{edited?.is_active === false ? 'Duyuru kaydettikten sonra da duraklatılmış kalır.' : 'Hemen yayınlayın veya ileri bir tarihe planlayın.'} Tüm saatler TSİ.</div>
        </div>
        {editingId && (
          <button type="button" className="adm-btn" onClick={resetForm}>
            <X className="h-3.5 w-3.5" /> Düzenlemeyi İptal Et
          </button>
        )}
      </div>

      <div className="adm-event-settings">
        <div className="adm-controls" role="group" aria-label="Oyun etkisi">
          {(['none','shiny','gold'] as const).map(kind => (
            <button type="button" className={'adm-chip' + (eventKind === kind ? ' is-active' : '')} key={kind}
              aria-pressed={eventKind === kind} data-ann-event={kind} onClick={() => changeEvent(kind, multiplier)}>
              {kind === 'none' ? <Megaphone size={16} /> : <ItemIcon item={kind} />}
              {kind === 'none' ? 'Sadece duyuru' : kind === 'shiny' ? 'Shiny etkinliği' : 'Altın etkinliği'}
            </button>
          ))}
        </div>
        {eventKind !== 'none' && <>
          <div className="adm-controls" role="group" aria-label="Etkinlik çarpanı">
            <strong>Çarpan</strong>
            {[2,4].map(rate => <button type="button" key={rate} data-ann-rate={rate}
              aria-pressed={multiplier === rate} className={'adm-chip' + (multiplier === rate ? ' is-active' : '')}
              onClick={() => changeEvent(eventKind, rate)}>×{rate}</button>)}
          </div>
          <div className="adm-sub">
            {eventKind === 'shiny' ? 'Yeni karşılaşmalar, balıkçılık, sürüler, yumurtalar ve çağırmalarda Shiny şansı' :
              'Savaş, görev ve yol haritası ödüllerindeki altın'} {multiplier} katına çıkar.
            {' '}Aynı türde en yüksek çarpan geçerlidir. Duraklatma bonusu da durdurur.
          </div>
        </>}
      </div>
      <div className="adm-ann-form-grid">
        <div className="adm-stack">
          <label className="adm-field">Türkçe başlık
            <input ref={editor} className="adm-input" value={titleTr} required maxLength={120}
              onChange={e => setTitleTr(e.target.value)} data-ann-title-tr />
          </label>
          <AnnouncementEditor value={bodyTr} onChange={setBodyTr} />
          <label className="adm-field">İngilizce başlık (isteğe bağlı)
            <input className="adm-input" value={titleEn} maxLength={120} onChange={e => setTitleEn(e.target.value)} />
          </label>
          <AnnouncementEditor value={bodyEn} onChange={setBodyEn} english />
        </div>

        {/* Scheduling & Display Settings */}
        <div className="adm-ann-settings-box">
          <div className="adm-controls" style={{ justifyContent: 'space-between' }}>
            <label className="adm-field-inline">
              <span>Kategori</span>
              <select className="adm-select" value={category} disabled={eventKind !== 'none'} onChange={(e) => setCategory(e.target.value as AnnouncementCategory)} data-ann-category>
                <option value="event">Etkinlik</option>
                <option value="update">Güncelleme</option>
                <option value="reward">Ödül</option>
                <option value="maintenance">Bakım</option>
                <option value="general">Genel Duyuru</option>
              </select>
            </label>
            <label className="adm-field-inline">
              <span>Renk / Önem</span>
              <select className="adm-select" value={severity} onChange={(e) => setSeverity(e.target.value as AnnouncementSeverity)} data-ann-severity>
                <option value="event">Altın (Etkinlik)</option>
                <option value="info">Mavi (Bilgi)</option>
                <option value="warning">Turuncu (Uyarı)</option>
                <option value="maintenance">Kırmızı (Bakım)</option>
              </select>
            </label>
          </div>

          {/* Start Time Mode */}
          <div className="adm-ann-group">
            <span className="adm-sub" >
              <Calendar className="h-3.5 w-3.5" /> Yayın Zamanlaması
            </span>
            <div className="adm-chip-row">
              <button
                type="button"
                className={`adm-chip ${scheduleMode === 'now' ? 'is-active' : ''}`}
                onClick={() => setScheduleMode('now')}
                aria-pressed={scheduleMode === 'now'} data-ann-schedule="now"
              >
                {editingId ? 'Şimdi başlat' : 'Hemen Yayınla'}
              </button>
              <button
                type="button"
                className={`adm-chip ${scheduleMode === 'scheduled' ? 'is-active' : ''}`}
                onClick={() => {
                  setScheduleMode('scheduled')
                  if (!startsAtLocal) setStartsAtLocal(toLocalInputValue(new Date(Date.now() + 3600_000).toISOString()))
                }}
                aria-pressed={scheduleMode === 'scheduled'} data-ann-schedule="scheduled"
              >
                {editingId ? 'Başlangıç tarihi' : 'Zamanlı Başlangıç'}
              </button>
              <button type="button" className="adm-chip" onClick={() => quickScheduleOffset(30)}>+30 dk</button>
              <button type="button" className="adm-chip" onClick={() => quickScheduleOffset(180)}>+3 saat</button>
            </div>
            {scheduleMode === 'scheduled' && (
              <input
                type="datetime-local"
                className="adm-input"
                value={startsAtLocal}
                onChange={(e) => setStartsAtLocal(e.target.value)}
                aria-label="Başlangıç · TSİ" data-ann-starts-at
              />
            )}
          </div>

          {/* End Time / Duration Presets */}
          <div className="adm-ann-group">
            <span className="adm-sub" >
              <Clock className="h-3.5 w-3.5" /> Yayın Süresi (Otomatik Bitiş)
            </span>
            <div className="adm-chip-row">
              {([
                ['none', 'Süresiz'],
                ['1h', '1 Saat'],
                ['6h', '6 Saat'],
                ['24h', '24 Saat'],
                ['3d', '3 Gün'],
                ['7d', '7 Gün'],
                ['custom', 'Özel Tarih'],
              ] as Array<[DurationPreset, string]>).map(([preset, label]) => (
                <button
                  key={preset}
                  type="button"
                  className={`adm-chip ${durationPreset === preset ? 'is-active' : ''}`}
                  onClick={() => {
                    setDurationPreset(preset)
                    if (preset === 'custom' && !endsAtLocal) {
                      setEndsAtLocal(toLocalInputValue(new Date(Date.now() + 24 * 3600_000).toISOString()))
                    }
                  }}
                  aria-pressed={durationPreset === preset} data-ann-duration={preset}
                >
                  {label}
                </button>
              ))}
            </div>
            {durationPreset === 'custom' && (
              <input
                type="datetime-local"
                className="adm-input"
                value={endsAtLocal}
                onChange={(e) => setEndsAtLocal(e.target.value)}
                aria-label="Bitiş · TSİ" data-ann-ends-at
              />
            )}
            <div className="adm-sub">
              Başlangıç: <strong>{formatDate(resolvedWindow.startIso)}</strong> · Bitiş: <strong>{resolvedWindow.endIso ? formatDate(resolvedWindow.endIso) : 'Süresiz'}</strong>
            </div>
          </div>

          {/* Display Toggles */}
          <div className="adm-ann-toggles">
            <label><input type="checkbox" checked={isPinned} onChange={(e) => setIsPinned(e.target.checked)} /> Üste Sabitle</label>
            <label><input type="checkbox" checked={showCountdown} onChange={(e) => setShowCountdown(e.target.checked)} /> Geri Sayım Göster</label>
            <label><input type="checkbox" checked={showOnTitle} onChange={(e) => setShowOnTitle(e.target.checked)} /> Giriş Ekranında</label>
            <label><input type="checkbox" checked={showInGame} onChange={(e) => setShowInGame(e.target.checked)} /> Oyun İçinde</label>
            {scheduleMode === 'scheduled' && (
              <label><input type="checkbox" checked={previewBeforeStart} onChange={(e) => setPreviewBeforeStart(e.target.checked)} /> Başlamadan &quot;Yaklaşan&quot; Göster</label>
            )}
          </div>
        </div>
      </div>

      {error && !remove && <p role="alert" className="adm-alert">{error}</p>}
      <div className="adm-ann-preview-wrap" data-announcement-preview>
        <div className="adm-sub" style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, fontWeight: 800 }}>
          <Eye className="h-3.5 w-3.5" /> Oyuncu önizlemesi
        </div>
        <div className={`adm-ann-preview adm-ann-preview--${severity}`}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <span className="adm-pill">{eventLabel(eventKind, multiplier) || announcementCategoryLabel(category, 'tr')}</span>
            {isPinned && <span className="adm-pill adm-pill-warn"><Pin className="h-3 w-3" /> Sabit</span>}
            <span className="adm-pill" style={{ marginLeft: 'auto' }}>
              <Clock className="h-3 w-3" /> {previewTiming.label}
            </span>
          </div>
          <strong style={{ fontSize: '1rem', display: 'block' }}>{titleTr.trim() || 'Başlık bekleniyor'}</strong>
          <span className="adm-sub" style={{ display: 'block', marginTop: 4 }}>
            <AnnouncementText text={bodyTr.trim() || 'Açıklamayı yazdığınızda burada görünecek.'} />
          </span>
          {previewTiming.progress !== null && (
            <div className="adm-bar-track" style={{ marginTop: 8, height: 4 }}>
              <div className="adm-bar-fill" style={{ width: `${Math.round(previewTiming.progress * 100)}%` }} />
            </div>
          )}
        </div>
      </div>

      <div className="adm-controls">
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleSubmit()}
          className="adm-btn adm-btn-primary"
          data-ann-submit
        >
          <Megaphone className="h-3.5 w-3.5" />
          {editingId ? 'Değişiklikleri Kaydet' : scheduleMode === 'scheduled' ? 'Zamanlı Duyuruyu Planla' : 'Canlı Duyuruyu Yayınla'}
        </button>
      </div>

      <h2 className="adm-card-title">Kayıtlı duyurular ({announcements.length})</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: 4 }}>
        {announcements.length === 0 ? (
          <p className="adm-sub">Henüz duyuru eklenmedi.</p>
        ) : (
          announcements.map((a) => {
            const phase = getAnnouncementPhase({ startsAt: a.starts_at, endsAt: a.ends_at }, Date.now())
            const timing = formatAnnouncementTimingLabel(
              { startsAt: a.starts_at, endsAt: a.ends_at, showCountdown: a.show_countdown !== false },
              Date.now(),
              'tr',
            )
            const statusLabel = !a.is_active
              ? 'Pasif'
              : phase === 'expired'
                ? 'Süresi Doldu'
                : phase === 'upcoming'
                  ? 'Zamanlandı'
                  : 'Canlı'
            const statusClass = !a.is_active
              ? ''
              : phase === 'expired'
                ? 'adm-pill-danger'
                : phase === 'upcoming'
                  ? 'adm-pill-warn'
                  : 'adm-pill-ok'

            return (
              <div key={a.id} className="adm-ann-row">
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                    <strong style={{ fontSize: '0.9375rem' }}>{a.title_tr}</strong>
                    <span className={`adm-pill ${statusClass}`}>{statusLabel}</span>
                    <span className="adm-pill">{eventLabel(a.event_kind, a.event_multiplier) || announcementCategoryLabel(a.category ?? 'general', 'tr')}</span>
                    {a.is_pinned && <span className="adm-pill adm-pill-warn"><Pin className="h-2.5 w-2.5" /> Sabit</span>}
                    <span className="adm-sub">· {timing.label}</span>
                  </div>
                  <div className="adm-sub" style={{ marginTop: 4 }}><AnnouncementText text={a.body_tr} /></div>
                  <div className="adm-sub" style={{ marginTop: 4 }}>
                    Başlangıç: {formatDate(a.starts_at)} · Bitiş: {a.ends_at ? formatDate(a.ends_at) : 'Süresiz'}
                    {' · '}
                    {[
                      a.show_on_title !== false ? 'Giriş' : null,
                      a.show_in_game !== false ? 'Oyun İçi' : null,
                      a.preview_before_start ? 'Yaklaşan Önizleme' : null,
                    ].filter(Boolean).join(' + ')}
                  </div>
                </div>
                <div className="adm-controls">
                  <button
                    type="button"
                    className="adm-btn"
                    disabled={busy}
                    title="Düzenle"
                    onClick={() => loadForEdit(a)}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    className="adm-btn"
                    disabled={busy}
                    title={a.is_active ? 'Duraklat' : 'Aktifleştir'}
                    onClick={() => void handleToggleActive(a)}
                  >
                    {a.is_active ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    className="adm-btn adm-btn-danger"
                    disabled={busy}
                    title="Sil"
                    onClick={() => { setError(''); setRemove(a) }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )
          })
        )}
      </div>
      {remove && <AdminDialog title="Duyuruyu sil" onClose={() => { setRemove(null); setError('') }} busy={busy}>
        <p>“{remove.title_tr}” duyurusu kalıcı olarak silinecek.</p>
        {error && <p role="alert" className="adm-alert">{error}</p>}
        <div className="adm-actions">
          <button className="adm-btn" disabled={busy} onClick={() => { setRemove(null); setError('') }}>Vazgeç</button>
          <button className="adm-btn adm-btn-danger" disabled={busy} onClick={async () => {
            setBusy(true)
            try {
              const result = await adminDeleteAnnouncement(remove.id)
              if (!result.ok) throw new Error('Duyuru silinemedi.')
              if (editingId === remove.id) resetForm()
              setRemove(null)
              setError('')
              onToast('Duyuru silindi.')
              await onSaved()
            } catch (e) { setError(errorText(e)) }
            finally { setBusy(false) }
          }}>Kalıcı olarak sil</button>
        </div>
      </AdminDialog>}
    </div>
  )
}
