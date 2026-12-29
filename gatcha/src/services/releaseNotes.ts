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
  'v0.92': {
    version:'v0.92', manual:false,
    source:[
      'Savaş ekranı ve menülerde sabit yerleşim',
      'Yetenek üstüne gelindiğinde üst can panelinin büyümesi ve savaş alanının daralması giderildi; harita ve menülerdeki kaymalar temizlendi.',
      'Tahmini hasar artık doğrudan can rakamının yanında görünür; hamle üstüne gelindiğinde veya durum/stat rozeti çıktığında savaş sahnesi hiç kaymaz.',
      'Hamle kartları, duruş çubuğu, üst bar ve takım panelindeki istenmeyen zıplama ve boyut değişimleri kaldırıldı.',
      'Çanta/Market, Eğitmen Kartı, Rehber, Apex Kulesi, Kamp Mutfağı, PC Kutusu, giriş ekranı ve mobil görev çubuğundaki sekme/filtre kaymaları sabitlendi.',
    ],
    english:[
      'Rock-solid layout across battles and menus',
      'Fixed the top HP panel expanding and shrinking the battle arena on move hover, and eliminated layout shifts across the map and menus.',
      'Damage estimates now appear directly beside the HP readout, keeping the battle stage completely steady on move hover and when status or stat badges appear.',
      'Removed unwanted hover jumps and size shifts on move cards, the stance bar, top bar controls, and the team panel.',
      'Locked tab, filter, and panel dimensions across Bag/Shop, Trainer Card, Guide, Apex Tower, Camp Kitchen, PC Box, the title screen, and the mobile quest tracker.',
    ],
  },
  'v0.91': {
    version:'v0.91', manual:false,
    source:[
      'Altı bölgede yeni ayrıntılar ve savaş efektleri',
      'Harita geçişleri ve savaş görsellerinin yüklenmesi iyileştirildi. Kamp, rozet ve eğitmen çizimleri yenilendi.',
      'Çayırdan zirveye kadar her bölgeye yeni çevre ayrıntıları eklendi.',
      'Ateş, su ve pençe saldırılarının yanı sıra iyileştirme ve güç değişimleri de farklı izler bırakıyor.',
      'Poké Ball ışığı beyaz düğmeye bağlanıyor. Üç yıldızlı çağırmaların yeni bir açılışı var ve evrim sonucunda Shiny bilgisi görünüyor.',
    ],
    english:[
      'New scenery across six regions and updated battle effects',
      'Improved map transitions and battle sprite loading. Camp items, badges and trainers have new artwork.',
      'Explore new scenery in every region from the meadow to the summit.',
      'Fire, water and claw attacks have distinct trails, as do healing and stat changes.',
      'Poké Ball beams now meet the white button. Three-star summons have a new reveal, and evolution results show Shiny status.',
    ],
  },
  'v0.82': {
    version:'v0.82', manual:false,
    source:[
      'Mobil ve tablette harita ile savaş ekranı düzeni',
      'Telefon ve tabletlerde savaş sahnesi belirgin biçimde büyütüldü, zafer ekranı düzenlendi ve harita katmanlarının sıfırlanma sonrası bozulması giderildi.',
      'Dikey/yatay telefon ve yatay tabletlerde üst çubuk, can paneli ve komut alanı dengelenerek savaş alanına daha geniş yer açıldı.',
      'Zafer ve yakalama özeti dar sahnelerde kesilmeden alt panele yerleşir; masaüstünde alt çubuktaki boş alan kaldırıldı.',
      'Tarayıcı arka plandan döndüğünde veya yön değiştiğinde zemin, su, mini harita ve yağmur katmanı temiz biçimde yenilenir; 4 Pokémonlu takımda kenar taşması önlendi.',
    ],
    english:[
      'Mobile and tablet map and battle layout',
      'Expanded the battle stage on phones and tablets, refined victory summaries, and fixed map layer corruption after canvas resets.',
      'Balanced the top bar, health HUD, and move deck across portrait/landscape phones and landscape tablets to give the arena much more space.',
      'Victory and catch summaries fit cleanly in the lower panel on compact screens, and empty bottom space on desktop victory screens is removed.',
      'Ground, water, minimap, and weather layers cleanly recover after returning from background or rotating; 4-Pokémon team bars no longer clip at screen edges.',
    ],
  },
  'v0.80': {
    version:'v0.80', manual:false,
    source:[
      'Tablet harita akıcılığı, FPS sayacı ve gece aydınlatması',
      'Dokunmatik cihazlarda harita yürüyüşü akıcılaştırıldı, Ayarlar’a isteğe bağlı FPS sayacı eklendi ve mobil gece aydınlatması yenilendi.',
      'Ayarlar’dan açılıp kapatılabilen gerçek zamanlı FPS sayacı eklendi.',
      'Gece aydınlatması mobil GPU uyumlu katman yapısına geçirildi; boosted etkinlik rozetleri sadeleştirildi.',
    ],
    english:[
      'Tablet map smoothness, FPS counter, and night lighting',
      'Made overworld walking smoother on touch devices, added an optional FPS counter in Settings, and reworked mobile night lighting.',
      'Added a real-time FPS counter that can be toggled in Settings.',
      'Switched night lighting to mobile GPU-friendly alpha layers and simplified boosted event badges.',
    ],
  },
  'v0.79': {
    version:'v0.79', manual:false,
    source:['Etkinliklerde anlık güncellemeler','Etkinlikler değiştiğinde duyurular ve bonuslar oyun açıkken yenilenir. Kazandığın ödüller sende kalır.'],
    english:['Live event updates','Announcements and bonuses refresh when events change while you play. You keep the rewards you have earned.'],
  },
  'v0.78': {
    version:'v0.78', manual:false,
    source:['Harita ve çağırma etkinlikleri','Hangi Pokémon’ların normal aramada veya çağırmada daha sık çıkabileceğini bonus simgelerinden görebilirsin.'],
    english:['Map and summon events','Bonus icons show which Pokémon you are more likely to find in normal searches or summons.'],
  },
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
