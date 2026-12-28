import { useState } from 'react'
import { Ban, Gift, ShieldCheck, StickyNote, UserCog } from 'lucide-react'
import { reviewReasonKey } from '../../i18n/cloudReview'
import { tr } from '../../i18n/tr'
import {
  adminModerate, adminSendGift, adminSetSlotFlag, type AccountRole, type AdminAccessResult, type AdminPlayerDetail,
} from '../../services/adminService'
import { AdminDialog, Card, DataTable, Item, actionLabels, errorText, formatDate, num, roleLabels } from './AdminUI'

type ReviewEvent = AdminPlayerDetail['anticheat'][number]

function reviewTime(event: ReviewEvent) {
  return new Date(event.created_at).toLocaleString('tr-TR', {
    timeZone: 'Europe/Istanbul', dateStyle: 'short', timeStyle: 'medium',
  })
}

export function ReviewReason({ code, event }: { code: string; event?: ReviewEvent }) {
  const key = reviewReasonKey(code)
  const details = event?.details
  return (
    <div className="adm-review-text">
      {key !== 'cloud.reviewOther' && <div>{tr[key]}</div>}
      {code === 'orb_spike' && typeof details?.old_orbs === 'number' && typeof details.new_orbs === 'number' && (
        <strong>Çağırma küresi {details.old_orbs} → {details.new_orbs}</strong>
      )}
      {code === 'invalid_party' && details && 'partySize' in details && (
        <strong>Reddedilen takım {String(details.partySize ?? 'geçersiz')} · PC {String(details.pcSize ?? 'geçersiz')}</strong>
      )}
      {event && <div className="adm-sub">
        {reviewTime(event)} TSİ{typeof details?.revision === 'number' && ` · Rev. ${details.revision}`}
      </div>}
    </div>
  )
}


export type Decision = 'ban' | 'unban' | 'role' | 'note' | 'gift' | 'flag' | 'clear'
const labels = {
  ban: 'Hesabı yasakla', unban: 'Yasağı kaldır', role: 'Yetkiyi değiştir', note: 'Not ekle',
  gift: 'Hediye gönder', flag: 'İncelemeye al', clear: 'Bayrağı kaldır',
}
const messages: Record<string,string> = {
  user_missing: 'Oyuncu bulunamadı.', stale: 'Hesap durumu değişti. Pencereyi kapatıp verileri yenileyin.',
  unverified: 'Yetki vermek için doğrulanmış e-posta gerekir.', invalid_reason: '3–300 karakterlik bir gerekçe girin.',
  empty_rewards: 'Hediye miktarı seçin.', slot_not_found: 'Kayıt yuvası bulunamadı.',
}
const success = {
  ban: 'Hesap yasaklandı.', unban: 'Hesap yasağı kaldırıldı.', role: 'Yetki güncellendi.', note: 'Ekip notu eklendi.',
  gift: 'Hediye gönderildi.', flag: 'Yuva incelemeye alındı.', clear: 'İnceleme bayrağı kaldırıldı.',
}
const banReasons = [
  'Hile veya yetkisiz yazılım kullanımı',
  'Oyun açığını kötüye kullanma',
  'Otomatik oynama veya bot kullanımı',
  'Uygunsuz eğitmen adı',
  'Taciz veya hakaret',
  'Dolandırıcılık girişimi',
]
const rewards = [['gold',100000], ['ultraball',100], ['summonOrb',20], ['evoCrystal',20], ['skillShard',100], ['xpCandyM',100]] as const

interface ActionProps {
  access: AdminAccessResult
  detail: AdminPlayerDetail
}

export function AccountActions({ access, detail, onAction }: ActionProps & { onAction: (action: Decision) => void }) {
  const { user, ban, role } = detail
  const canManage = access.moderation && user?.user_id !== access.userId && role === 'player'
  const restrictedBan = ban && access.role === 'moderator' && (!ban.expires_at || Date.parse(ban.expires_at) - Date.parse(ban.created_at) > 168 * 3600000)
  return <div className="adm-controls adm-decisions">
    {canManage && <button className="adm-btn" onClick={() => onAction('note')}><StickyNote size={16} /> Not ekle</button>}
    {access.role !== 'moderator' && !ban && <button className="adm-btn" onClick={() => onAction('gift')}><Gift size={16} /> Hediye gönder</button>}
    {access.moderation && access.role === 'super_admin' && user?.user_id !== access.userId && role !== 'super_admin' && !ban &&
      <button className="adm-btn" onClick={() => onAction('role')}><UserCog size={16} /> Yetkiyi değiştir</button>}
    {canManage && (restrictedBan ? <span className="adm-sub">Bu yasağı yalnızca yönetici kaldırabilir.</span> :
      <button data-admin-decision={ban ? 'unban' : 'ban'} className={'adm-btn ' + (ban ? 'adm-btn-primary' : 'adm-btn-danger')} onClick={() => onAction(ban ? 'unban' : 'ban')}>
        {ban ? <ShieldCheck size={16} /> : <Ban size={16} />}{ban ? labels.unban : labels.ban}
      </button>)}
  </div>
}

function GiftFields({ detail }: { detail: AdminPlayerDetail }) {
  return <>
    <label className="adm-field">Teslim edilecek yuva
      <select name="slot" className="adm-select">
        <option value="">Herhangi bir yuva</option>
        {detail.slots.map(s => <option key={s.slot} value={s.slot}>Yuva {s.slot} · {String(s.summary.trainerName ?? 'Eğitmen')}</option>)}
      </select>
    </label>
    <label className="adm-field">Başlık<input className="adm-input" name="title" defaultValue="Yönetici hediyesi" maxLength={80} required /></label>
    <label className="adm-field">Mesaj<textarea className="adm-textarea" name="message" maxLength={300} rows={2} /></label>
    <div className="adm-gift-fields">{rewards.map(([id,limit]) => <label key={id} className="adm-field">
      <Item id={id} /><input className="adm-input" name={id} type="number" inputMode="numeric" min={0} max={limit} step={1} defaultValue={0} />
    </label>)}</div>
  </>
}

export function DecisionDialog({ access, detail, action, slot, onClose, onSuccess }: ActionProps & {
  action: Decision; slot?: number; onClose: () => void; onSuccess: (message: string) => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [banReason, setBanReason] = useState('')
  const [preset, setPreset] = useState('')
  const [hours, setHours] = useState('24')
  const [role, setRole] = useState<AccountRole>(detail.role === 'player' ? 'moderator' : 'player')
  const user = detail.user!
  const isFlag = action === 'flag' || action === 'clear'
  const submit = async (form: FormData) => {
    if (busy) return
    const userId = user.user_id
    const reason = String(form.get('reason') || '').trim()
    if (action !== 'gift' && action !== 'clear' && reason.length < 3) {
      setError('En az 3 karakter yazın.')
      return
    }
    setBusy(true)
    setError('')
    try {
      let result: { ok: boolean; error?: string }
      if (action === 'gift') {
        const items = Object.fromEntries(rewards.map(([id]) => [id, Number(form.get(id))]).filter(([,n]) => Number(n) > 0))
        if (!Object.keys(items).length) throw new Error('En az bir eşya için miktar girin.')
        const title = String(form.get('title')).trim()
        if (!title) throw new Error('Bir başlık girin.')
        result = await adminSendGift({ userId, title, message: String(form.get('message')).trim(), slot: Number(form.get('slot')) || null, rewards: items })
      } else if (isFlag) {
        result = await adminSetSlotFlag(userId, slot!, action === 'flag', reason || undefined)
      } else {
        result = await adminModerate({
          userId, action, reason, hours: action === 'ban' && hours ? Number(hours) : null, banId: detail.ban?.id,
          role: action === 'role' ? role : undefined, previousRole: detail.role,
        })
      }
      if (!result.ok) throw new Error(messages[result.error ?? ''] ?? 'İşlem tamamlanamadı.')
      onSuccess(success[action])
    } catch (e) { setError(errorText(e)) }
    finally { setBusy(false) }
  }
  return <AdminDialog title={labels[action]} onClose={onClose} busy={busy}>
    <form className="adm-stack" onSubmit={e => { e.preventDefault(); void submit(new FormData(e.currentTarget)) }}>
      <div className="adm-target"><strong>{user.username}{slot && ' · Yuva ' + slot}</strong><div className="adm-sub">{user.email || user.user_id}</div></div>
      {action === 'ban' && <>
        <label className="adm-field">Yasak süresi
          <select value={hours} onChange={e => setHours(e.target.value)} className="adm-select">
            <option value="1">1 saat</option><option value="24">1 gün</option><option value="72">3 gün</option><option value="168">7 gün</option>
            {access.role !== 'moderator' && <><option value="720">30 gün</option><option value="">Süresiz</option></>}
          </select>
        </label>
        <p className="adm-warning">Hesabın tüm yuvalarında çevrimiçi oyun erişimi {hours ? 'seçilen süre boyunca' : 'yasak kaldırılana kadar'} engellenecek. Kayıtlar korunacak.</p>
      </>}
      {action === 'unban' && <p>Oyuncu tüm yuvalarına yeniden erişebilecek. İnceleme bayrakları korunacak.</p>}
      {action === 'flag' && <p>Bu yuva incelemeye alınacak. Oyuncu inceleme nedenini görebilir.</p>}
      {action === 'clear' && <p>Yuva üzerindeki işaret kaldırılacak. Önceki incelemeler geçmişte kalacak.</p>}
      {action === 'role' && <>
        <label className="adm-field">Yeni yetki
          <select className="adm-select" value={role} onChange={e => setRole(e.target.value as AccountRole)}>
            {(['player','moderator','admin'] as const).filter(r => r !== detail.role).map(r => <option key={r} value={r}>{roleLabels[r]}</option>)}
          </select>
        </label>
        <p className="adm-warning">{role === 'admin' ? 'Kalıcı yasak, duyuru ve hediye yetkileri dahil yönetim erişimi verilecek.' :
          role === 'moderator' ? 'Oyuncu incelemesi, ekip notları ve en fazla 7 günlük yasak yetkisi verilecek.' : 'Panel erişimi ve yönetim yetkileri kaldırılacak.'}</p>
      </>}
      {action === 'ban' && <label className="adm-field">Hazır gerekçe
        <select className="adm-select" value={preset} onChange={e => {
          setPreset(e.target.value)
          setBanReason(e.target.value)
        }}>
          <option value="">Özel gerekçe yaz</option>
          {banReasons.map(reason => <option key={reason}>{reason}</option>)}
        </select>
      </label>}
      {action === 'gift' ? <GiftFields detail={detail} /> : action !== 'clear' && <label className="adm-field">
        {action === 'note' ? 'Ekibe özel not' : action === 'ban' ? 'Oyuncuya gösterilecek gerekçe' : 'İşlem gerekçesi'}
        <textarea name="reason" {...(action === 'ban' ? { value: banReason, onChange: e => setBanReason(e.target.value) } : {})} required minLength={3} maxLength={isFlag ? 120 : 300} className="adm-textarea" rows={3} />
      </label>}
      {error && <div role="alert" className="adm-alert">{error}</div>}
      <div className="adm-actions">
        <button type="button" className="adm-btn" disabled={busy} onClick={onClose}>Vazgeç</button>
        <button type="submit" disabled={busy} className={'adm-btn ' + (action === 'ban' ? 'adm-btn-danger' : 'adm-btn-primary')}>{busy ? 'Kaydediliyor…' : labels[action]}</button>
      </div>
    </form>
  </AdminDialog>
}

export function DecisionDetails({ action, details }: { action: string; details: Record<string, unknown> }) {
  const label = (role: unknown) => roleLabels[role as AccountRole] ?? '—'
  return <div className="adm-wrap">
    {action === 'ban' && <b>{details.expires_at ? formatDate(String(details.expires_at)) + ' tarihine kadar' : 'Süresiz'}</b>}
    {action === 'event_settings' && <b>{details.event_kind === 'gold' ? 'Altın' : 'Shiny'} ×{String(details.multiplier)} · {details.is_active ? 'Açık' : 'Duraklatıldı'}</b>}
    {action === 'role' && <b>{label(details.previous_role)} → {label(details.new_role)}</b>}
    {details.slot != null && <b>Yuva {String(details.slot)}</b>}
    {details.reason ? <p>{String(details.reason)}</p> : ['ban','role'].includes(action) ? null :
      <details><summary>Ayrıntılar</summary><pre>{JSON.stringify(details, null, 2)}</pre></details>}
  </div>
}

export function ModerationHistory({ detail }: { detail: AdminPlayerDetail }) {
  return <>
    {detail.history && <Card title="Yönetim işlemleri ve ekip notları" hint="Son 80 işlem · TSİ">
      <DataTable label="Yönetim işlemleri" rows={detail.history} rowKey={r => r.id} columns={[
        ['Tarih', r => formatDate(r.created_at), r => r.created_at],
        ['Yetkili', r => r.actor || '—'], ['İşlem', r => actionLabels[r.action] || r.action],
        ['Açıklama', r => <DecisionDetails action={r.action} details={r.details} />, undefined, 'wide'],
      ]} />
    </Card>}
    <Card title="İnceleme geçmişi" hint="Bayrak kaldırıldığında geçmiş korunur. Aynı kayıt birden fazla kez gönderilmiş olabilir.">
      <DataTable label="İnceleme geçmişi" rows={detail.anticheat} rowKey={r => r.id} columns={[
        ['Yuva', r => r.slot, r => r.slot],
        ['Neden ve tarih', r => <><b>{r.code}</b><ReviewReason code={r.code} event={r} /></>, undefined, 'wide'],
        ['İşlem', r => r.severity === 'flag' ? 'Bayraklandı' : r.severity],
      ]} />
    </Card>
    <Card title="Gönderilen hediyeler">
      <DataTable label="Gönderilen hediyeler" rows={detail.gifts} rowKey={r => r.id} columns={[
        ['Tarih', r => formatDate(r.created_at), r => r.created_at],
        ['Başlık', r => r.title], ['Yuva', r => r.claimed_slot ?? r.slot ?? 'Tümü'],
        ['İçerik', r => <div>{Object.entries(r.rewards).map(([id,n]) => <div className="adm-between" key={id}><Item id={id} /> ×{num(n)}</div>)}</div>],
        ['Durum', r => r.claimed_at ? 'Alındı · ' + formatDate(r.claimed_at) : 'Bekliyor'],
      ]} />
    </Card>
  </>
}
