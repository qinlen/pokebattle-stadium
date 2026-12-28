import { useEffect, useState } from 'react'
import { CHANGELOG_ENTRIES } from '../../data/changelog'
import { bundledNotes, fetchNotes, matchesNote, noteSource, saveNote } from '../../services/releaseNotes'
import { translateTexts } from '../../services/translation'

export function ReleaseTranslations() {
  const [rows,setRows] = useState(bundledNotes)
  const [index,select] = useState(0)
  const [draft,edit] = useState<string[] | null>(null)
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  const [attempt,retry] = useState(0)
  const entry = CHANGELOG_ENTRIES[index]
  const record = rows[entry.version]
  const source = noteSource(entry)
  const values = draft ?? record?.english ?? []
  const missing = CHANGELOG_ENTRIES.filter(note => !matchesNote(note,rows[note.version])).length
  useEffect(() => {
    let stopped = false
    async function refresh() {
      setError('')
      setBusy(true)
      const saved = await fetchNotes()
      if (stopped) return
      setRows(saved)
      for (const note of CHANGELOG_ENTRIES) {
        const row = saved[note.version]
        if (row?.manual || matchesNote(note,row)) continue
        const english = await translateTexts(noteSource(note))
        if (stopped) return
        const result = await saveNote(note,english,false,row)
        if (stopped) return
        setRows(prev => ({...prev,[note.version]:result}))
      }
    }
    void refresh().catch(e => { if (!stopped) setError(e.message) }).finally(() => { if (!stopped) setBusy(false) })
    return () => { stopped = true }
  }, [attempt])
  return <details className="adm-card">
    <summary className="adm-card-title cursor-pointer">Sürüm arşivi · EN · {busy ? missing + ' çeviri bekliyor…' : missing + ' eksik veya eski'}{error && ' · Yeniden dene'}</summary>
    <div className="adm-stack mt-3">
      {error && <div className="adm-alert" role="alert">{error}</div>}
      <div className="adm-controls">
        <select className="adm-select" aria-label="Sürüm notu" value={index} onChange={e => { select(Number(e.target.value)); edit(null) }}>
          {CHANGELOG_ENTRIES.map((n,i) => <option key={n.version} value={i}>{n.version} · {matchesNote(n,rows[n.version]) ?
            rows[n.version].manual ? 'Elle düzenlendi' : rows[n.version].updated_at ? 'Otomatik' : 'Hazır' :
            rows[n.version]?.manual ? 'Kaynak değişti · inceleyin' : '[TR] Eksik'}</option>)}
        </select>
        <button className="adm-btn" disabled={busy} onClick={() => retry(x => x+1)}>Eksikleri yeniden dene</button>
      </div>
      {source.map((text,i) => <label className="adm-field" key={i}>{text}
        <textarea className="adm-textarea" rows={2} value={values[i] ?? ''} onChange={e => {
          const next = [...values]; next[i] = e.target.value; edit(next)
        }} />
      </label>)}
      <button className="adm-btn adm-btn-primary" disabled={busy || source.some((_,i) => !values[i]?.trim())}
        onClick={async () => {
          setBusy(true)
          try {
            const result = await saveNote(entry,values.slice(0,source.length),true,record)
            setRows(prev => ({...prev,[entry.version]:result}))
            edit(null)
            setError('')
          } catch (e) { setError(String(e)) } finally { setBusy(false) }
        }}>İngilizceyi onayla ve koru</button>
    </div>
  </details>
}
