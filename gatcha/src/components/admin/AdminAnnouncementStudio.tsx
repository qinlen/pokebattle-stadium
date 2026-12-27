import { useMemo, useState } from 'react'
import { Calendar, Clock, Edit3, Eye, Megaphone, Pause, Pin, Play, Trash2, X } from 'lucide-react'
import {
  adminDeleteAnnouncement,
  adminUpsertAnnouncement,
  type AdminAnnouncementRow,
} from '../../services/adminService'
import {
  announcementCategoryLabel,
  formatAnnouncementTimingLabel,
  getAnnouncementPhase,
  type AnnouncementCategory,
  type AnnouncementSeverity,
} from '../../services/liveOps'

function toLocalInputValue(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function localInputToIso(val: string): string | null {
  if (!val.trim()) return null
  const d = new Date(val)
  if (Number.isNaN(d.getTime())) return null
  return d.toISOString()
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })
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

  const resetForm = () => {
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
    setEditingId(row.id)
    setTitleTr(row.title_tr)
    setBodyTr(row.body_tr)
    setTitleEn(row.title_en)
    setBodyEn(row.body_en)
    setSeverity(row.severity)
    setCategory(row.category ?? 'general')
    const startMs = Date.parse(row.starts_at)
    if (Number.isFinite(startMs) && startMs > Date.now() + 60_000) {
      setScheduleMode('scheduled')
      setStartsAtLocal(toLocalInputValue(row.starts_at))
    } else {
      setScheduleMode('now')
      setStartsAtLocal(toLocalInputValue(row.starts_at))
    }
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

  const resolvedWindow = useMemo(() => {
    const now = Date.now()
    const startIso = scheduleMode === 'scheduled'
      ? (localInputToIso(startsAtLocal) ?? new Date(now + 3600_000).toISOString())
      : new Date(now).toISOString()
    const startMs = Date.parse(startIso)
    let endIso: string | null = null
    if (durationPreset === 'custom') {
      endIso = localInputToIso(endsAtLocal)
    } else if (durationPreset !== 'none') {
      const addMs = DURATION_PRESET_MS[durationPreset] ?? 86400_000
      endIso = new Date(startMs + addMs).toISOString()
    }
    return { startIso, endIso }
  }, [scheduleMode, startsAtLocal, durationPreset, endsAtLocal])

  const previewTiming = useMemo(
    () => formatAnnouncementTimingLabel(
      { startsAt: resolvedWindow.startIso, endsAt: resolvedWindow.endIso, showCountdown },
      Date.now(),
      'tr',
    ),
    [resolvedWindow, showCountdown],
  )

  const handleSubmit = async () => {
    if (!titleTr.trim() || !bodyTr.trim()) {
      onToast('Türkçe başlık ve açıklama zorunludur.')
      return
    }
    if (scheduleMode === 'scheduled' && !localInputToIso(startsAtLocal)) {
      onToast('Zamanlı yayın için geçerli bir başlangıç tarihi seçmelisin.')
      return
    }
    if (durationPreset === 'custom' && !localInputToIso(endsAtLocal)) {
      onToast('Özel bitiş tarihi geçersiz.')
      return
    }
    if (resolvedWindow.endIso && Date.parse(resolvedWindow.endIso) <= Date.parse(resolvedWindow.startIso)) {
      onToast('Bitiş zamanı başlangıç zamanından sonra olmalıdır.')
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
        isActive: true,
        isPinned,
        showCountdown,
        previewBeforeStart: scheduleMode === 'scheduled' ? previewBeforeStart : false,
        showOnTitle,
        showInGame,
        startsAt: scheduleMode === 'scheduled' ? resolvedWindow.startIso : (editingId ? resolvedWindow.startIso : null),
        endsAt: resolvedWindow.endIso,
      })
      if (!res.ok) {
        onToast(`Duyuru kaydedilemedi: ${res.error ?? 'hata'}`)
        return
      }
      onToast(editingId ? 'Duyuru güncellendi!' : scheduleMode === 'scheduled' ? 'Zamanlı duyuru planlandı!' : 'Canlı duyuru yayınlandı!')
      resetForm()
      await onSaved()
    } finally {
      setBusy(false)
    }
  }

  const handleToggleActive = async (row: AdminAnnouncementRow) => {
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
        onToast(`Durum değiştirilemedi: ${res.error ?? 'hata'}`)
        return
      }
      onToast(row.is_active ? 'Duyuru duraklatıldı.' : 'Duyuru yeniden aktifleştirildi.')
      await onSaved()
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
            {editingId ? 'Duyuru Düzenle' : 'Zamanlı & Süreli Duyuru Stüdyosu'}
          </h2>
          <div className="adm-sub">Hemen yayınla veya ileri bir tarihe zamanla; süre dolunca otomatik kalkar</div>
        </div>
        {editingId && (
          <button type="button" className="adm-btn" onClick={resetForm}>
            <X className="h-3.5 w-3.5" /> Düzenlemeyi İptal Et
          </button>
        )}
      </div>

      {/* Content Fields */}
      <div className="adm-ann-form-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <input
            className="adm-input"
            placeholder="Başlık (TR) *"
            value={titleTr}
            onChange={(e) => setTitleTr(e.target.value)}
            data-ann-title-tr
          />
          <textarea
            className="adm-textarea"
            rows={2}
            placeholder="Duyuru açıklaması (TR) *"
            value={bodyTr}
            onChange={(e) => setBodyTr(e.target.value)}
            data-ann-body-tr
          />
          <input
            className="adm-input"
            placeholder="Title (EN - opsiyonel)"
            value={titleEn}
            onChange={(e) => setTitleEn(e.target.value)}
          />
          <textarea
            className="adm-textarea"
            rows={2}
            placeholder="Description (EN - opsiyonel)"
            value={bodyEn}
            onChange={(e) => setBodyEn(e.target.value)}
          />
        </div>

        {/* Scheduling & Display Settings */}
        <div className="adm-ann-settings-box">
          <div className="adm-controls" style={{ justifyContent: 'space-between' }}>
            <label className="adm-field-inline">
              <span>Kategori</span>
              <select className="adm-select" value={category} onChange={(e) => setCategory(e.target.value as AnnouncementCategory)} data-ann-category>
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
            <span className="adm-sub" style={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 5 }}>
              <Calendar className="h-3.5 w-3.5" /> Yayın Zamanlaması
            </span>
            <div className="adm-chip-row">
              <button
                type="button"
                className={`adm-chip ${scheduleMode === 'now' ? 'is-active' : ''}`}
                onClick={() => setScheduleMode('now')}
                data-ann-schedule="now"
              >
                Hemen Yayınla
              </button>
              <button
                type="button"
                className={`adm-chip ${scheduleMode === 'scheduled' ? 'is-active' : ''}`}
                onClick={() => {
                  setScheduleMode('scheduled')
                  if (!startsAtLocal) setStartsAtLocal(toLocalInputValue(new Date(Date.now() + 3600_000).toISOString()))
                }}
                data-ann-schedule="scheduled"
              >
                Zamanlı Başlangıç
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
                data-ann-starts-at
              />
            )}
          </div>

          {/* End Time / Duration Presets */}
          <div className="adm-ann-group">
            <span className="adm-sub" style={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 5 }}>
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
                  data-ann-duration={preset}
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
                data-ann-ends-at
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

      {/* Live Player Preview Card */}
      <div className="adm-ann-preview-wrap" data-announcement-preview>
        <div className="adm-sub" style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 6, fontWeight: 800 }}>
          <Eye className="h-3.5 w-3.5" /> Oyuncu Görünümü Canlı Önizleme
        </div>
        <div className={`adm-ann-preview adm-ann-preview--${severity}`}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            <span className="adm-pill">{announcementCategoryLabel(category, 'tr')}</span>
            {isPinned && <span className="adm-pill adm-pill-warn"><Pin className="h-3 w-3" /> Sabit</span>}
            <span className="adm-pill" style={{ marginLeft: 'auto' }}>
              <Clock className="h-3 w-3" /> {previewTiming.label}
            </span>
          </div>
          <strong style={{ fontSize: '0.84rem', display: 'block' }}>{titleTr.trim() || 'Örnek Duyuru Başlığı'}</strong>
          <span className="adm-sub" style={{ display: 'block', marginTop: 2 }}>
            {bodyTr.trim() || 'Oyuncular giriş ekranında ve oyun içi duyuru çubuğunda bu metni canlı geri sayımla birlikte görecek.'}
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

      {/* Existing Announcements List */}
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
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 5 }}>
                    <strong style={{ fontSize: '0.8rem' }}>{a.title_tr}</strong>
                    <span className={`adm-pill ${statusClass}`}>{statusLabel}</span>
                    <span className="adm-pill">{announcementCategoryLabel(a.category ?? 'general', 'tr')}</span>
                    {a.is_pinned && <span className="adm-pill adm-pill-warn"><Pin className="h-2.5 w-2.5" /> Sabit</span>}
                    <span className="adm-sub">· {timing.label}</span>
                  </div>
                  <div className="adm-sub" style={{ marginTop: 2 }}>{a.body_tr}</div>
                  <div className="adm-sub" style={{ marginTop: 3 }}>
                    Başlangıç: {formatDate(a.starts_at)} · Bitiş: {a.ends_at ? formatDate(a.ends_at) : 'Süresiz'}
                    {' · '}
                    {[
                      a.show_on_title !== false ? 'Giriş' : null,
                      a.show_in_game !== false ? 'Oyun İçi' : null,
                      a.preview_before_start ? 'Yaklaşan Önizleme' : null,
                    ].filter(Boolean).join(' + ')}
                  </div>
                </div>
                <div className="adm-controls" style={{ flexShrink: 0 }}>
                  <button
                    type="button"
                    className="adm-btn"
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
                    onClick={async () => {
                      await adminDeleteAnnouncement(a.id)
                      onToast('Duyuru silindi.')
                      await onSaved()
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
