import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { encountersFor } from '../../data/encounters'
import { WORLD_REGIONS } from '../../data/worldMaps'
import { buildGachaPool } from '../../utils/gachaPool'
import { rarityOdds } from '../../utils/gacha'
import { serverNow, syncServerTime } from '../../services/serverClock'
import { useTranslationProgress } from '../../services/deviceTranslator'
import { useLocalTranslation, emptyTranslation, eventDraft, labels, sourceChanged, translateNotice } from '../../services/translation'
import { AnnouncementText } from '../AnnouncementText'
import { AnnouncementEditor, eventCopy } from './AnnouncementEditor'
import { EventIcon } from '../EventIcon'
import { AdminEventControls } from './AdminEventControls'
import { AdminDialog, errorText, formatDate } from './AdminUI'
import { Calendar, Clock, Edit3, Eye, Megaphone, Pause, Pin, Play, Trash2, X } from 'lucide-react'
import {
  adminDeleteAnnouncement,
  adminUpsertAnnouncement,
  type AdminAnnouncementRow,
} from '../../services/adminService'
import {
  announcementCategoryLabel, eventLabel, isWild, validMultiplier, type EventKind, type Translation,
  formatAnnouncementTimingLabel,
  getAnnouncementPhase,
  type AnnouncementCategory,
  type AnnouncementSeverity,
} from '../../services/liveOps'

const clock = () => serverNow() ?? Date.now()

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
  if (Number.isNaN(d.getTime()) || toLocalInputValue(d.toISOString()) !== val) return null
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
  events: boolean
  announcements: AdminAnnouncementRow[]
  onSaved: () => Promise<void>
  onToast: (msg: string) => void
}

export function AdminAnnouncementStudio({
  events,
  announcements,
  onSaved,
  onToast,
}: AdminAnnouncementStudioProps) {
  useEffect(() => { void syncServerTime(true) }, [])
  const editor = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const [remove, setRemove] = useState<AdminAnnouncementRow | null>(null)
  const [edited, setEdited] = useState<AdminAnnouncementRow | null>(null)
  const editingId = edited?.id ?? null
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

  const [targets, setTargets] = useState<string[]>([])
  const [translation, setTranslation] = useState<Translation>(emptyTranslation)
  const download = useTranslationProgress()
  const [translationError, setTranslationError] = useState('')
  const changeSource = (field: keyof Translation, text: string) => {
    if (text === (field === 'title' ? titleTr : bodyTr)) return
    const stale = sourceChanged(translation[field])
    setTranslation(prev => ({ ...prev, [field]: stale }))
    if (field === 'title') { setTitleTr(text); if (stale === 'missing') setTitleEn('') }
    else { setBodyTr(text); if (stale === 'missing') setBodyEn('') }
    setTranslationError('')
  }
  const manual = (field: keyof Translation, text: string) => {
    if (field === 'title') setTitleEn(text)
    else setBodyEn(text)
    setTranslationError('')
    setTranslation(prev => ({ ...prev, [field]: text.trim() ? 'manual' : 'missing' }))
  }
  const initialKind = events ? 'exp' : 'none'
  const [eventKind, setEventKind] = useState<EventKind>(initialKind)
  const previousDraft = useRef<string[]>(['',''])
  const loadingSavedDraft = useRef(false)
  const lastApplied = useRef<ReturnType<typeof eventDraft> | null>(null)
  const [multiplier, setMultiplier] = useState(2)
  const changeEvent = (kind: EventKind, rate: number) => {
    if (eventKind !== kind) {
      setTargets([])
      if (!validMultiplier(kind, rate)) rate = 2
    }
    if (kind !== 'none') { setCategory('event'); setSeverity('event') }
    setEventKind(kind)
    setMultiplier(rate)
  }

  const resetForm = () => {
    setTargets([])
    setTranslation(emptyTranslation)
    setTranslationError('')
    lastApplied.current = null
    loadingSavedDraft.current = false
    previousDraft.current = ['', '']
    setEventKind(initialKind)
    setMultiplier(2)
    setError('')
    setEdited(null)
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
    editor.current?.closest('[data-admin-announcement-studio]')?.scrollIntoView({block:'start'})
    editor.current?.focus({preventScroll:true})
    setEdited(row)
    const kind = row.event_kind ?? 'none'
    const rate = row.event_multiplier ?? 1
    const ids = row.event_targets ?? []
    const duration = row.ends_at ? Date.parse(row.ends_at) - Date.parse(row.starts_at) : undefined
    const templates = [eventCopy(kind, rate),
      eventDraft(kind, rate, ids, row.starts_at, row.ends_at).tr,
      eventDraft(kind, rate, ids, null, row.ends_at, duration).tr,
      eventDraft(kind, rate, ids, null, row.ends_at).tr]
    loadingSavedDraft.current = true
    previousDraft.current = [row.title_tr, row.body_tr].map((text, i) =>
      templates.some(pair => pair[i] === text) ? text : '')
    setEventKind(row.event_kind ?? 'none')
    setTargets(row.event_targets ?? [])
    setTranslation(row.translation ?? emptyTranslation)
    setTranslationError('')
    setMultiplier(row.event_kind !== 'none' ? row.event_multiplier ?? 2 : 2)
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
  const resolvedWindow = useMemo(() => resolveWindow(clock()), [resolveWindow])

  const draft = useMemo(() => eventDraft(eventKind, multiplier, targets,
    scheduleMode === 'scheduled' ? resolvedWindow.startIso : null, resolvedWindow.endIso,
    scheduleMode === 'now' ? DURATION_PRESET_MS[durationPreset] : undefined),
  [eventKind, multiplier, targets, scheduleMode, resolvedWindow, durationPreset])

  // Yalnız önceki şablonla aynı kalan alanlar ayarları izler.
  const applyDraft = useCallback((reset = false) => {
    if (!events || (!reset && lastApplied.current === draft)) return
    lastApplied.current = draft
    // Var olan metni yalnızca formu açtığımız için değiştirme.
    if (loadingSavedDraft.current && !reset) {
      loadingSavedDraft.current = false
      return
    }
    const previous = previousDraft.current
    previousDraft.current = draft.tr
    const next = { ...translation }
    let changed = false
    const fields = ['title', 'body'] as const
    fields.forEach((key, i) => {
      const old = i ? bodyTr : titleTr
      if (!reset && old !== previous[i]) return
      if (!reset && old === draft.tr[i]) return
      changed = true
      if (i) setBodyTr(draft.tr[i])
      else setTitleTr(draft.tr[i])
      if (sourceChanged(next[key]) === 'stale') {
        if (old !== draft.tr[i]) next[key] = 'stale'
      } else {
        if (i) setBodyEn(draft.en[i])
        else setTitleEn(draft.en[i])
        next[key] = 'auto'
      }
    })
    if (changed) {
      setTranslation(next)
      setTranslationError('')
    }
  }, [events, draft, titleTr, bodyTr, translation])
  useEffect(() => { applyDraft() }, [applyDraft])

  const previewTiming = useMemo(
    () => formatAnnouncementTimingLabel(
      { startsAt: resolvedWindow.startIso, endsAt: resolvedWindow.endIso, showCountdown },
      clock(),
      'tr',
    ),
    [resolvedWindow, showCountdown],
  )

  const translateDraft = async () => {
    setBusy(true)
    try {
      const result = await translateNotice([titleTr.trim(),bodyTr.trim()], [titleEn,bodyEn], translation, eventKind, multiplier)
      setTitleEn(result.values[0])
      setBodyEn(result.values[1])
      setTranslation(result.state)
      setTranslationError(result.error)
      return result
    } finally { setBusy(false) }
  }
  const wild = isWild(eventKind)
  const targeted = wild || eventKind === 'species' || eventKind === 'rarity'
  const choices = useMemo(() => {
    if (!eventKind.endsWith('species')) return rarityOdds().map(m => [m.rarity, m.label])
    const species = eventKind === 'wild_species' ? WORLD_REGIONS.flatMap(region =>
      (['day', 'night'] as const).flatMap(period => encountersFor(region, period).map(row => row.mon))) : buildGachaPool()
    return Array.from(new Map(species.map(m => [m.speciesId, m.name]))).sort((a,b) => a[1].localeCompare(b[1]))
  }, [eventKind])
  const handleSubmit = async () => {
    setError('')
    if (eventKind !== 'none' && !validMultiplier(eventKind,multiplier)) return setError('Çarpan geçersiz. Belirtilen aralığı kullanın.')
    if (targeted && (!targets.length || targets.length > 50)) return setError('1 ile 50 arasında hedef seçin.')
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
    const now = clock()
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
    const translated = await translateDraft()
    setBusy(true)
    try {
      const res = await adminUpsertAnnouncement({
        id: editingId, targets, translation: translated.state, updatedAt: edited?.updated_at,
        titleTr: titleTr.trim(),
        bodyTr: bodyTr.trim(),
        titleEn: translated.values[0].trim(),
        bodyEn: translated.values[1].trim(),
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
      if (translated.error) onToast('Kaydedildi. EN eksik · ' + translated.error)
      else onToast(editingId ? 'Duyuru güncellendi!' : scheduleMode === 'scheduled' ? 'Zamanlı duyuru planlandı!' : 'Canlı duyuru yayınlandı!')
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
        id: row.id, targets: row.event_targets, translation: row.translation ?? emptyTranslation, updatedAt: row.updated_at,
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
      if (row.id === editingId) setError('Durum değişti. Düzenlemeyi kaydetmeden önce duyuruyu yeniden açın.')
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
    setStartsAtLocal(toLocalInputValue(new Date(clock() + minutes * 60_000).toISOString()))
  }

  return <>
    {events && <AdminEventControls rows={announcements} busy={busy} setBusy={setBusy} edit={loadForEdit}
      changed={(row, action, updated) => {
        if (row.id === editingId) {
          if (action === 'cancel' || action === 'delete') resetForm()
          else if (updated) setEdited({ ...row, updated_at:updated, is_active:action === 'resume' })
        }
        onToast(({ pause:'Etkinlik duraklatıldı.', resume:'Etkinlik etkinleştirildi.', cancel:'Etkinlik iptal edildi.',
          restore:'Etkinlik geri alındı. Devam etmeden önce tarihleri kontrol edin.', delete:'Etkinlik kalıcı olarak silindi.' })[action])
        void onSaved()
      }} />}
    <div className="adm-card" data-admin-announcement-studio>
      <div className="adm-card-head">
        <div>
          <h2 className="adm-card-title">
            <Megaphone className="h-4 w-4" />
            {events ? editingId ? 'Etkinliği düzenle' : 'Yeni etkinlik' : editingId ? 'Duyuruyu düzenle' : 'Yeni duyuru'}
          </h2>
          <div className="adm-sub">{edited?.is_active === false ? 'Kaydedildikten sonra da duraklatılmış kalır.' : 'Hemen yayınlayın veya ileri bir tarihe planlayın.'} Tarih girişleri TSİ (UTC+3).</div>
        </div>
        {editingId && (
          <button type="button" className="adm-btn" onClick={resetForm} disabled={busy}>
            <X className="h-3.5 w-3.5" /> Düzenlemeyi İptal Et
          </button>
        )}
      </div>

      <fieldset disabled={busy} className="adm-stack min-w-0">
      {events && <div className="adm-event-settings">
        <div className="adm-controls" role="group" aria-label="Oyun etkisi">
          {(['exp','shiny','gold','wild_species','wild_rarity','species','rarity'] as const).map(kind => (
            <button type="button" className={'adm-chip' + (eventKind === kind ? ' is-active' : '')} key={kind}
              aria-pressed={eventKind === kind} data-ann-event={kind} onClick={() => changeEvent(kind, multiplier)}>
              <EventIcon kind={kind} />
              {{shiny:'Shiny', gold:'Altın', exp:'Savaş EXP’si', species:'Çağırma · Pokémon', rarity:'Çağırma · Nadirlik',
                wild_species:'Harita · Pokémon', wild_rarity:'Harita · Nadirlik'}[kind]}
            </button>
          ))}
        </div>
        {eventKind !== 'none' && <>
          <div className="adm-controls" role="group" aria-label="Etkinlik çarpanı">
            <strong>Çarpan</strong>
            {[2,4].map(rate => <button type="button" key={rate} data-ann-rate={rate}
              aria-pressed={multiplier === rate} className={'adm-chip' + (multiplier === rate ? ' is-active' : '')}
              onClick={() => changeEvent(eventKind, rate)}>×{rate}</button>)}
            <input className="adm-input" style={{width:96}} aria-label="Özel çarpan" type="number"
              step={eventKind === 'gold' || eventKind === 'shiny' ? 1 : 0.01}
              min={eventKind === 'gold' || eventKind === 'shiny' ? 2 : 1.01} max={10}
              value={multiplier || ''} onChange={e => changeEvent(eventKind,Number(e.target.value))} />
            <span className="adm-sub" style={{flexBasis:'auto'}}>{eventKind === 'gold' || eventKind === 'shiny' ? '2–10 · tam sayı' : '1,01–10'}</span>
          </div>
          {targeted && <div className="adm-controls" style={{flexBasis:'100%'}}>
            <select className="adm-select" aria-label="Hedef ekle" value="" style={{maxWidth:260}}
              onChange={e => setTargets([...targets, e.target.value])}>
              <option disabled value="">+ {eventKind.endsWith('species') ? 'Pokémon' : 'Nadirlik'} ekle</option>
              {choices.map(([id,name]) => <option key={id} value={id} disabled={targets.includes(id)}>{name}</option>)}
            </select>
            {targets.map(id => <button key={id} type="button" className="adm-chip is-active"
              onClick={() => setTargets(targets.filter(x => x !== id))}>{choices.find(c => c[0] === id)?.[1] ?? id} <X size={14}/></button>)}
          </div>}
          <div className="adm-sub">
            {wild ? 'Yalnız normal harita aramalarında bölgeye ve vakte uygun hedeflerin ağırlığı artar. Sunak etkilenmez. Toplam %100 kalır.' :
              targeted ? 'Çağırmada her Pokémon için tür ve nadirlik bonuslarının en yükseği kullanılır. Ağırlıklar %100’e dengelenir. Garanti korunur.' :
              eventKind === 'exp' ? 'Zafer ve yakalamalarda, rozet sınırından önce uygulanır.' :
              eventKind === 'shiny' ? 'Shiny şansını artırır.' : 'Altın ödüllerini artırır.'}
            {' '}Aynı etkide yalnız en yüksek çarpan geçerlidir. TSİ · Başlangıç dahil, bitiş hariç.
          </div>
        </>}
        <div className="adm-controls">
          <button type="button" className="adm-btn" onClick={() => applyDraft(true)}>Türkçe taslağı yenile</button>
          <span className="adm-sub" style={{flexBasis:'auto'}}>Elle yazdığınız alanlar korunur. Yenileme Türkçe metni şablona döndürür.</span>
        </div>
      </div>}
      <div className="adm-ann-form-grid">
        <div className="adm-stack">
          <label className="adm-field">Türkçe başlık
            <input ref={editor} className="adm-input" value={titleTr} required maxLength={120}
              onChange={e => changeSource('title',e.target.value)} data-ann-title-tr />
          </label>
          <AnnouncementEditor value={bodyTr} onChange={v => changeSource('body',v)} />
          <div className="adm-controls">
            <button type="button" className="adm-btn" onClick={() => void translateDraft()} disabled={!titleTr.trim() || !bodyTr.trim()}>
              {busy ? 'İşleniyor…' : Object.values(translation).includes('error') ? 'Yeniden dene' : 'İngilizceyi önizle'}
            </button>
            <span className="adm-sub" role="status">{download !== null ? 'Dil paketi indiriliyor · %' + download :
              events && translation.title === 'auto' && translation.body === 'auto' ? 'TR ve EN taslakları hazır. Ayarlar değiştikçe güncellenir.' :
              useLocalTranslation ? 'Bu cihazda otomatik çeviri · İlk kullanımda dil paketi indirilir.' : 'Kayıtta otomatik çevrilir.'}</span>
          </div>
          {translationError && <div className="adm-alert" role="alert">{translationError} Eksik alanlar [TR] ile gösterilir.</div>}
          {(['title','body'] as const).map(key => <div className="adm-controls" key={key}>
            <span className="adm-pill">{key === 'title' ? 'Başlık' : 'Metin'} · {labels[translation[key]]}</span>
            {translation[key] === 'stale' && <button type="button" className="adm-btn"
              onClick={() => manual(key,key === 'title' ? titleEn : bodyEn)}>Mevcut İngilizceyi onayla</button>}
          </div>)}
          <label className="adm-field">İngilizce başlık
            <input className="adm-input" value={titleEn} maxLength={120} onChange={e => manual('title', e.target.value)} />
          </label>
          <AnnouncementEditor value={bodyEn} onChange={v => manual('body',v)} english />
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
                {events ? 'Yayımlanınca başlat' : editingId ? 'Şimdi başlat' : 'Hemen Yayınla'}
              </button>
              <button
                type="button"
                className={`adm-chip ${scheduleMode === 'scheduled' ? 'is-active' : ''}`}
                onClick={() => {
                  setScheduleMode('scheduled')
                  if (!startsAtLocal) setStartsAtLocal(toLocalInputValue(new Date(clock() + 3600_000).toISOString()))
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
                      setEndsAtLocal(toLocalInputValue(new Date(Date.parse(resolvedWindow.startIso) + 24 * 3600_000).toISOString()))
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
            <span className="adm-pill"><EventIcon kind={eventKind} />{eventLabel(eventKind, multiplier, 'tr', targets) || announcementCategoryLabel(category, 'tr')}</span>
            {isPinned && <span className="adm-pill adm-pill-warn"><Pin className="h-3 w-3" /> Sabit</span>}
            <span className="adm-pill" style={{ marginLeft: 'auto' }}>
              <Clock className="h-3 w-3" /> {previewTiming.label}
            </span>
          </div>
          <strong style={{ fontSize: '1rem', display: 'block' }}>{titleTr.trim() || 'Başlık bekleniyor'}</strong>
          <span className="adm-sub" style={{ display: 'block', marginTop: 4 }}>
            <AnnouncementText text={bodyTr.trim() || 'Açıklamayı yazdığınızda burada görünecek.'} />
          </span>
          {events && <div className="mt-3 border-t pt-2" data-event-preview-en>
            <strong>EN · {['auto','manual'].includes(translation.title) ? titleEn : '[TR] ' + titleTr}</strong>
            <div className="adm-sub"><AnnouncementText text={['auto','manual'].includes(translation.body) ? bodyEn : '[TR] ' + bodyTr} /></div>
          </div>}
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
          {editingId ? 'Değişiklikleri Kaydet' : events ? scheduleMode === 'scheduled' ? 'Etkinliği ve duyuruyu planla' : 'Etkinliği ve duyuruyu yayımla' : scheduleMode === 'scheduled' ? 'Zamanlı Duyuruyu Planla' : 'Canlı Duyuruyu Yayınla'}
        </button>
      </div>

      </fieldset>
      {!events && <>
      <h2 className="adm-card-title">Kayıtlı duyurular ({announcements.length})</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: 4 }}>
        {announcements.length === 0 ? (
          <p className="adm-sub">Henüz kayıt yok.</p>
        ) : (
          announcements.map((a) => {
            const phase = getAnnouncementPhase({ startsAt: a.starts_at, endsAt: a.ends_at }, clock())
            const timing = formatAnnouncementTimingLabel(
              { startsAt: a.starts_at, endsAt: a.ends_at, showCountdown: a.show_countdown !== false },
              clock(),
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
                    {a.translation && <span className="adm-sub">EN · {Array.from(new Set(Object.values(a.translation).map(s => labels[s]))).join(' / ')}</span>}
                    {a.event_targets?.length ? <span className="adm-sub">{a.event_targets.map(id =>
                      a.event_kind?.endsWith('rarity') ? rarityOdds().find(o => o.rarity === id)?.label : id).join(', ')}</span> : null}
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
      </>}
    </div>
  </>
}
