import { useId, useRef } from 'react'
import { Bold, List } from 'lucide-react'
import type { EventKind } from '../../services/liveOps'

export function eventCopy(kind: EventKind, rate: number) {
  if (kind === 'none') return ['', '']
  if (kind === 'shiny') return ['Shiny etkinliği ×' + rate,
    'Shiny Pokémon bulma şansı **' + rate + ' katına** çıkıyor!\nVahşi karşılaşmalar, balıkçılık, sürüler, yumurtalar ve çağırmalarda geçerli.']
  return ['Altın etkinliği ×' + rate,
    'Macera ödüllerinden **' + rate + ' kat** altın kazan!\nSavaşlar, görevler ve yol haritası ödüllerinde geçerli.']
}

export function AnnouncementEditor({ value, onChange, english = false }: {
  value: string; onChange: (v: string) => void; english?: boolean
}) {
  const id = useId()
  const field = useRef<HTMLTextAreaElement>(null)
  const format = (mode: 'list' | 'bold') => {
    const el = field.current!
    let from = el.selectionStart
    const to = el.selectionEnd
    if (mode === 'list') from = value.lastIndexOf('\n', from - 1) + 1
    const selected = value.slice(from, to)
    const bold = selected.startsWith('**') && selected.endsWith('**') && selected.length >= 4
    const lines = selected.split('\n')
    const list = lines.every(l => l.startsWith('• '))
    const replacement = mode === 'list'
      ? lines.map(l => list ? l.slice(2) : '• ' + l).join('\n')
      : bold ? selected.slice(2, -2) : selected.split('\n').map(l => '**' + l + '**').join('\n')
    const next = value.slice(0, from) + replacement + value.slice(to)
    if (next.length > 500) return
    onChange(next)
    requestAnimationFrame(() => {
      el.focus()
      if (mode === 'bold' && !selected) el.setSelectionRange(from + 2, from + 2)
      else if (mode === 'list' && from === to) el.setSelectionRange(from + replacement.length, from + replacement.length)
      else el.setSelectionRange(from, from + replacement.length)
    })
  }
  return <div className="adm-field">
    <label htmlFor={id}>{english ? 'İngilizce açıklama (isteğe bağlı)' : 'Türkçe açıklama'}</label>
    <div className="adm-editor">
      <div className="adm-controls">
        <button className="adm-btn" type="button" onClick={() => format('bold')}><Bold size={15} /> Kalın</button>
        <button className="adm-btn" type="button" onClick={() => format('list')}><List size={16} /> Liste</button>
        <small>{value.length}/500</small>
      </div>
      <textarea id={id} ref={field} className="adm-textarea" rows={english ? 4 : 6} maxLength={500}
        required={!english} value={value} onChange={e => onChange(e.target.value)}
        onKeyDown={e => {
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
            e.preventDefault()
            format('bold')
          }
        }} data-ann-body-tr={english ? undefined : ''} />
    </div>
  </div>
}
