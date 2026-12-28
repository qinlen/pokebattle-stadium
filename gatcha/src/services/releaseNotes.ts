import { CHANGELOG_ENTRIES, type ChangelogEntry } from '../data/changelog'
import { supabase } from './supabaseClient'

export interface NoteTranslation {
  version: string
  source: string[]
  english: string[]
  manual: boolean
  updated_at?: string
}

export const noteSource = (note: ChangelogEntry) => [note.title, note.summary, ...note.highlights]
export const matchesNote = (entry: ChangelogEntry, row?: NoteTranslation) =>
  !!row && JSON.stringify(row.source) === JSON.stringify(noteSource(entry)) &&
  row.english.length === row.source.length && row.english.every(s => s.trim())

export const bundledNotes: Record<string,NoteTranslation> = {
  'v0.77': {
    version:'v0.77', manual:false,
    source:['Duyuru ve güncelleme çevirileri','İngilizce duyurular ve sürüm notları artık yönetici cihazında çevrilebiliyor.'],
    english:['Announcement and update translations','Admins can now translate announcements and release notes into English on their own devices.'],
  },
  'v0.76': {
    version:'v0.76', manual:false,
    source:['Savaş EXP’si ve çağırma etkinlikleri','Etkinlik saatlerini ve hangi Pokémon’ların çağırma şansının arttığını duyurularda görebilirsin.',
      'Çağırma oranları etkinliklere göre güncellenir.', 'Yeni sürüm hazır olduğunda oyun seni güncellemeye yönlendirir.'],
    english:['Battle EXP and summon events','Check announcements for event times and Pokémon with increased summon odds.',
      'Summon odds reflect active events.', 'The game will prompt you to update when a new version is ready.'],
  },
}

export function englishNotes(rows: Record<string, NoteTranslation>) {
  return CHANGELOG_ENTRIES.map(note => {
    const row = rows[note.version]
    if (!matchesNote(note,row)) return { ...note, title: '[TR] ' + note.title }
    const [title,summary,...highlights] = row.english
    return { ...note, title, summary, highlights }
  })
}

export async function fetchNotes() {
  if (!supabase) return bundledNotes
  const { data, error } = await supabase.from('release_translations').select('*')
  if (error) throw Error('Sürüm çevirileri alınamadı.')
  return { ...bundledNotes, ...Object.fromEntries((data as NoteTranslation[]).map(r => [r.version,r])) } as Record<string,NoteTranslation>
}

export async function saveNote(entry: ChangelogEntry, english: string[], manual: boolean, previous?: NoteTranslation) {
  if (!supabase) throw Error('Bağlantı yok.')
  const { data,error } = await supabase.rpc('rpc_admin_release_translation', {
    p_version:entry.version, p_source:noteSource(entry), p_english:english, p_manual:manual, p_updated_at:previous?.updated_at ?? null,
  })
  if (error) throw Error('Kaydedilemedi. Sürüm notunu yeniden açın. ' + error.message)
  return data as NoteTranslation
}
