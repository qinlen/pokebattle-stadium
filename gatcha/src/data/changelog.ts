export type ChangelogCategory = 'feature' | 'world' | 'combat' | 'fix'

export interface ChangelogEntry {
  version: string
  date: string
  title: string
  summary: string
  highlights: string[]
  category: ChangelogCategory
}

/** Giriş ekranındaki Güncellemeler sekmesinde ilk açılışta gösterilecek sürüm sayısı. */
export const LATEST_VISIBLE_UPDATES = 5

/** Tüm geçmiş sürümler (en yeniden eskiye doğru). */
export const CHANGELOG_ENTRIES: readonly ChangelogEntry[] = [
  {
    version: 'v0.92', date: '29.12.2026', category: 'fix',
    title: 'Savaş ekranı ve menülerde sabit yerleşim',
    summary: 'Yetenek üstüne gelindiğinde üst can panelinin büyümesi ve savaş alanının daralması giderildi; harita ve menülerdeki kaymalar temizlendi.',
    highlights: [
      'Tahmini hasar artık doğrudan can rakamının yanında görünür; hamle üstüne gelindiğinde veya durum/stat rozeti çıktığında savaş sahnesi hiç kaymaz.',
      'Hamle kartları, duruş çubuğu, üst bar ve takım panelindeki istenmeyen zıplama ve boyut değişimleri kaldırıldı.',
      'Çanta/Market, Eğitmen Kartı, Rehber, Apex Kulesi, Kamp Mutfağı, PC Kutusu, giriş ekranı ve mobil görev çubuğundaki sekme/filtre kaymaları sabitlendi.',
    ],
  },
  {
    version: 'v0.91', date: '29.12.2026', category: 'world',
    title: 'Altı bölgede yeni ayrıntılar ve savaş efektleri',
    summary: 'Harita geçişleri ve savaş görsellerinin yüklenmesi iyileştirildi. Kamp, rozet ve eğitmen çizimleri yenilendi.',
    highlights: [
      'Çayırdan zirveye kadar her bölgeye yeni çevre ayrıntıları eklendi.',
      'Ateş, su ve pençe saldırılarının yanı sıra iyileştirme ve güç değişimleri de farklı izler bırakıyor.',
      'Poké Ball ışığı beyaz düğmeye bağlanıyor. Üç yıldızlı çağırmaların yeni bir açılışı var ve evrim sonucunda Shiny bilgisi görünüyor.',
    ],
  },
  {
    version: 'v0.82', date: '29.12.2026', category: 'fix',
    title: 'Mobil ve tablette harita ile savaş ekranı düzeni',
    summary: 'Telefon ve tabletlerde savaş sahnesi belirgin biçimde büyütüldü, zafer ekranı düzenlendi ve harita katmanlarının sıfırlanma sonrası bozulması giderildi.',
    highlights: [
      'Dikey/yatay telefon ve yatay tabletlerde üst çubuk, can paneli ve komut alanı dengelenerek savaş alanına daha geniş yer açıldı.',
      'Zafer ve yakalama özeti dar sahnelerde kesilmeden alt panele yerleşir; masaüstünde alt çubuktaki boş alan kaldırıldı.',
      'Tarayıcı arka plandan döndüğünde veya yön değiştiğinde zemin, su, mini harita ve yağmur katmanı temiz biçimde yenilenir; 4 Pokémonlu takımda kenar taşması önlendi.',
    ],
  },
  {
    version: 'v0.80', date: '29.12.2026', category: 'fix',
    title: 'Tablet harita akıcılığı, FPS sayacı ve gece aydınlatması',
    summary: 'Dokunmatik cihazlarda harita yürüyüşü akıcılaştırıldı, Ayarlar’a isteğe bağlı FPS sayacı eklendi ve mobil gece aydınlatması yenilendi.',
    highlights: [
      'Ayarlar’dan açılıp kapatılabilen gerçek zamanlı FPS sayacı eklendi.',
      'Gece aydınlatması mobil GPU uyumlu katman yapısına geçirildi; boosted etkinlik rozetleri sadeleştirildi.',
    ],
  },
  {
    version: 'v0.79', date: '29.12.2026', category: 'feature',
    title: 'Etkinliklerde anlık güncellemeler',
    summary: 'Etkinlikler değiştiğinde duyurular ve bonuslar oyun açıkken yenilenir. Kazandığın ödüller sende kalır.',
    highlights: [],
  },
  {
    version: 'v0.78', date: '29.12.2026', category: 'feature',
    title: 'Harita ve çağırma etkinlikleri',
    summary: 'Hangi Pokémon’ların normal aramada veya çağırmada daha sık çıkabileceğini bonus simgelerinden görebilirsin.',
    highlights: [],
  },
  {
    version: 'v0.77', date: '29.12.2026', category: 'feature',
    title: 'Duyuru ve güncelleme çevirileri',
    summary: 'İngilizce duyurular ve sürüm notları artık yönetici cihazında çevrilebiliyor.',
    highlights: [],
  },
  {
    version: 'v0.76', date: '29.12.2026', category: 'feature',
    title: 'Savaş EXP’si ve çağırma etkinlikleri',
    summary: 'Etkinlik saatlerini ve hangi Pokémon’ların çağırma şansının arttığını duyurularda görebilirsin.',
    highlights: ['Çağırma oranları etkinliklere göre güncellenir.', 'Yeni sürüm hazır olduğunda oyun seni güncellemeye yönlendirir.'],
  },
  {
    "version": "v0.75",
    "date": "28.12.2026",
    "title": "Tam ekran ve haritada akıcılık",
    "summary": "Destekleyen tarayıcılarda Ayarlar üzerinden tam ekrana geçebilirsin.",
    "highlights": [
      "Tam ekran harita ve savaş arasında geçiş yaparken de açık kalır.",
      "Yürürken ekran dışındaki su ve bitki efektlerinin çizim yükü azaltıldı."
    ],
    "category": "fix"
  },
  {
    "version": "v0.74",
    "date": "28.12.2026",
    "title": "Tablette harita ve savaş sonucu",
    "summary": "Tarayıcı çizim yüzeyini yenilediğinde harita yeniden çiziliyor. Yatay tablette savaş ödülleri alt panelde gösteriliyor.",
    "highlights": [
      "Zemin, su, ışık ve mini harita geri yükleniyor. Yağmur ekranın kenarlarında iz bırakmıyor.",
      "Kısa ekranlarda zafer, yakalama ve yenilgi ayrıntıları için komut paneli kullanılıyor."
    ],
    "category": "fix"
  },
  {
    "version": "v0.73",
    "date": "28.12.2026",
    "title": "Savaş ekranında sabit yerleşim",
    "summary": "Alan ve durum rozetleri belirdiğinde, Pokémon değiştiğinde ve sonuç açıldığında arena ile can çubukları yerinde kalıyor.",
    "highlights": [
      "Can ve kalkan değerleri aynı satırda kalıyor. Sığmayan rozetlere ok düğmesiyle veya kaydırarak ulaşabilirsin.",
      "Tahmini sıranın beş adımı dar ekranlarda da görünüyor. Savaş mesajları değiştiğinde komutlar yer değiştirmiyor.",
      "Zafer ve yakalama ayrıntılarını küçük ekranlarda komut panelinde kaydırarak okuyabilirsin."
    ],
    "category": "fix"
  },
  {
    "version": "v0.72",
    "date": "28.12.2026",
    "title": "Etkinlik geçişleri, sade zafer ekranı, sakin kaçış ve Obsidian Mines görsel cilası",
    "summary": "Zafer ekranında altın ve Shiny etkinlik gösterimi sadeleştirildi, ana sayfa ve haritada canlı etkinlik geçişi ile Boosted üst menü girişi eklendi, kaçış geçişi ile bildirim yerleşimi iyileştirildi ve Obsidian Crystal Mines atmosferi ile gölgeleri düzeltildi.",
    "highlights": [
      "Zafer ekranında toplam altın coin simgesi ve hareketli Boosted oku ile tek kez gösteriliyor; Shiny ×2 ayrıntılı oran karmaşası olmadan netleştirildi.",
      "Ana sayfada aktif Altın ve Shiny etkinlikleri gerçek kalan süreleriyle hafifçe geçiş yapıyor; hedef kartları sıkıştırılarak duyuru önceliği yükseltildi.",
      "Haritadaki etkinlik bilgi ekranı yenilendi ve özeti kapatanlar için üst menüye güncel Boosted simge girişi eklendi.",
      "Savaştan kaçış geçişi daha sakin ve okunaklı hâle getirildi; harita bildirimleri yukarı-aşağı kaymadan sabit yerleşimde ve daha özlü gösteriliyor.",
      "Obsidian Crystal Mines’ta gece rüzgârı doğal mağara atmosferine uyarlandı, taş ve kristaller çevresindeki köşeli gölge izleri giderildi."
    ],
    "category": "fix"
  },
  {
    "version": "v0.71",
    "date": "28.12.2026",
    "title": "UX netliği, duyuru kapsamı ve okunurluk iyileştirmeleri",
    "summary": "Savaşta hızlı top etiketi, hamle kategorisi, misafir kayıt uyarısı, menü açıklamaları ve Büyük Yazı uyumluluğu geliştirildi.",
    "highlights": [
      "Hızlı top düğmesi yakalama şansı ve kalan adetle netleştirildi; hamle kartlarında kategori ve PP okunurluğu artırıldı.",
      "İlk Adımlar etkileşimli hâle getirildi, Görev takipçisine Hikâye/Görev rozeti ve duyurulara kapsam bilgisi eklendi.",
      "Misafir kaydının yerel ve sıralama dışı olduğu giriş ve harita ekranlarında belirginleştirildi."
    ],
    "category": "fix"
  },
  {
    "version": "v0.70",
    "date": "28.12.2026",
    "title": "Harita performansı ve katman optimizasyonu",
    "summary": "Tablet ve mobil cihazlarda daha akıcı keşif için harita su yüzeyi, ışık, NPC bakışı ve zemin çizimleri optimize edildi.",
    "highlights": [
      "Harita iskele şamandırası, gece parıltıları ve ekran dışı dekor animasyonları GPU dostu katmanlara alındı.",
      "Su ve zemin çizimi artımlı ve kirli dikdörtgen tabanlı çalışacak şekilde hızlandırıldı."
    ],
    "category": "world"
  },
  {
    "version": "v0.69",
    "date": "28.12.2026",
    "title": "Yeni ana sayfa ve canlı etkinlikler",
    "summary": "Duyuruları ana sayfada ve haritada okuyabilir, Shiny ve altın etkinliklerinin kalan süresini görebilirsin.",
    "highlights": [
      "Başlangıç, harita, savaş, çanta ve çağırma ekranları Pastel ve Cyber temalarında yenilendi.",
      "Etkinlik süresince Shiny şansı veya maceradan kazanılan altın iki ya da dört katına çıkıyor.",
      "Aynı türden etkinlikler çakışırsa en yüksek çarpan geçerli. Shiny ve altın bonusları aynı anda çalışabilir.",
      "Erişimi kısıtlanan hesaplarda gerekçe ve varsa bitiş saati gösteriliyor."
    ],
    "category": "feature"
  },
  {
    "version": "v0.68",
    "date": "28.12.2026",
    "title": "Oyuncu yönetimi ve hesap incelemesi",
    "summary": "Yetkililer oyuncuların kayıt yuvalarını, takımlarını ve hesap geçmişini aynı panelden inceleyebiliyor.",
    "highlights": [
      "Hesap yasaklama ve yasak kaldırma işlemleri eklendi.",
      "Oyun istatistikleri, etkinlik raporları ve oyuncu araması yenilendi."
    ],
    "category": "feature"
  },
  {
    "version": "v0.67",
    "date": "28.12.2026",
    "title": "Kayıt çakışmaları ve inceleme düzeltmesi",
    "summary": "Bağlantı koptuğunda bekleyen ilerleme hesabına ve kayıt yuvasına göre korunuyor.",
    "highlights": [
      "Başka cihazda güncellenen bir kaydın üzerine yanlışlıkla yazılması önlendi.",
      "Sunucuya ulaşıp yanıtı kaybolan kayıtlar yeniden açıldığında tanınıyor.",
      "Aynı reddedilen kayıt tekrar gönderildiğinde yeni inceleme açılmıyor."
    ],
    "category": "fix"
  },
  {
    "version": "v0.66",
    "date": "28.12.2026",
    "title": "Yumurta ve takım kaydı düzeltmesi",
    "summary": "Takım doluyken yumurtadan çıkan Pokémon artık PC’ye gidiyor. İnceleme nedenini kayıt ekranında ve oyunda görebilirsin.",
    "highlights": [
      "Eski yerel kayıtlarda dört kişiyi aşan takım üyeleri PC’ye taşınıyor.",
      "Bulut hesabında yer kalmadığında yumurta, top ve çağırma hakkı korunuyor.",
      "Yönetim panelinde aktif bayrak ve geçmiş kayıt denemeleri ayrı gösteriliyor."
    ],
    "category": "fix"
  },
  {
    "version": "v0.65",
    "date": "28.12.2026",
    "title": "Ortak oyun saati ve bulut kaydı",
    "summary": "Gece ve gündüz tüm oyuncularda aynı anda değişiyor. Haritada İstanbul saati de görünüyor.",
    "highlights": [
      "Gündüz ve gece 15'er dakika sürüyor. Oyunu yeniden açmak veya cihaz saatini değiştirmek döngüyü sıfırlamıyor.",
      "Hesapla başlanan maceralar önce buluta kaydediliyor. Bağlantı geri geldiğinde bekleyen ilerleme yeniden gönderiliyor."
    ],
    "category": "fix"
  },
  {
    "version": "v0.64",
    "date": "27.12.2026",
    "title": "Giriş Menüsü Rework, Genshin Tarzı Çağrı Geçmişi, Warp Geçişi & Admin v2",
    "summary": "Giriş ekranı oyuna özgü akıcı tema, canlı duyuru paneli ve sürüm arşiviyle yenilendi; çağrı ekranına en yeniden eskiye Genshin tarzı çağrı geçmişi eklendi; bölgeler arası geçiş yalnız harita Warp geçitlerine alındı ve Admin Paneli tüm kullanıcı/gacha logları ile zamanlı duyuru stüdyosuyla güçlendirildi.",
    "highlights": [
      "Giriş Menüsü Rework: Canlı geri sayımlı Duyuru Paneli, ilk 5 güncelleme vitrini ve v0.1–v0.64 tam sürüm arşivi.",
      "Genshin Tarzı Çağrı Geçmişi: Çağırma ekranından tek tıkla banner/nadirlik/Shiny filtreli, sayfalama ve IV detaylı kayıt tablosu.",
      "Yalnız Warp Geçişi: Harita bölge menüsü ve Pokédex ışınlanma kısayolları kapatılarak gerçek harita geçitlerinden seyahat zorunlu kılındı.",
      "Admin Paneli v2: Kullanıcı Logları ve Gacha Logları sekmeleri, derin Oyuncu Röntgeni ve zamanlı/süreli Duyuru Stüdyosu."
    ],
    "category": "feature"
  },
  {
    "version": "v0.63",
    "date": "27.12.2026",
    "title": "Su yüzeyindeki kare izleri",
    "summary": "Su derinliği karenin ortasında aniden başka bir kıyı köşesine göre hesaplanıyordu. Tüm yakın kıyılar birlikte hesaba katıldı. Renk, gölge ve kıyı çizgisi artık köşelerde kesintisiz devam ediyor.",
    "highlights": [],
    "category": "fix"
  },
  {
    "version": "v0.62",
    "date": "27.12.2026",
    "title": "Harita havası, su ve savaş efektleri",
    "summary": "İlk kıyı geçişinde yaklaşık 200 ms süren bir duraklama vardı. Geçit açılınca kıyının çizim katmanları ve şimşek dokusu önceden hazırlanıyor. Varışta aynı katmanlar kullanılıyor.",
    "highlights": [
      "Yürürken oyuncuyu izleyen ışık, sis ve parçacıklar artık araziyle aynı kamera konumunu kullanıyor. Aether’de sis ve parıltılar seyrekleşti, aurora adalar arasındaki boşluklara k…",
      "Suda kırılan ışık, kıyı köpüğü, iskele dalgaları, adım izleri ve su saldırıları yenilendi. Topun açılışı, çekişi, yakalama, kurtulma ve savaştan kaçış ayrı efektlere sahip. Bayı…"
    ],
    "category": "world"
  },
  {
    "version": "v0.61",
    "date": "27.12.2026",
    "title": "Bölge mimarisi ve hareketli geçitler",
    "summary": "Geçitte sabit bir girdabın üzerinde çizgiler dönüyordu. Şimdi kemerin arkasında ışık ve sis merkeze akıyor. Oyuncu yaklaşınca akış hızlanıyor, sütunlar ve basamaklar aydınlanıyor. Dönüş kapılarının rengi ayrıldı. Kilitli kapılar mühürlü…",
    "highlights": [
      "Altı bölgeye özgü altı şifa evi, altı dükkân, altı kemer ve altı sunak oyuna eklendi. Duvar sınırları, kapı eşikleri, taş döşeme ve pencere ışıkları yeni çizimlere uyarlandı. Ka…"
    ],
    "category": "world"
  },
  {
    "version": "v0.60",
    "date": "27.12.2026",
    "title": "Canlı bitki örtüsü, iskeleler ve bölge geçitleri",
    "summary": "Ağaçlar ve çalılar tekrarlanıyor, nesneler zeminden kopuk görünüyordu. 20 bitki çizimi, kök ve yapı gölgeleri, kıyı köpüğü ve farklı gövde konumları eklendi. Otlar, çalılar ve dallar karakter ile yol arkadaşının temasına tepki veriyor.",
    "highlights": [
      "12 yeni eğitmen çizimiyle 29 eğitmenin her birine ayrı görünüm verildi. Boylar ve ayak hizası düzeltildi.",
      "Altı iskele suyun yönüne göre yerleşiyor. Karakter güverteye yürüyüp suya dönüyor. Yanlar ve uç çarpışmayı sınırlıyor. Kayıt konumu kıyıda kalıyor.",
      "Açık, kilitli ve dönüş geçitleri farklı ışıklar kullanıyor. Geçiş halkası varışta karakterin üzerinde devam ediyor. Yakın bölgenin zemini önceden hazırlanıyor, kamera dışındaki…"
    ],
    "category": "world"
  },
  {
    "version": "v0.59",
    "date": "27.12.2026",
    "title": "Çağırma sunağı ve nadirlik gösterimi",
    "summary": "Üç sekmede aynı yıldızın renkleri kullanılıyordu. Günlük çağırmaya yapraklı zümrüt, Altın'a kanat kabartmalı sikke, Kristal'e altın kuşaklı ametist eklendi. Bu görseller açılışta da kullanılıyor.",
    "highlights": [
      "Kristal ve Özel Küre'nin mor açılışı korundu. Sonuç anında Destansı için pembe kristal kemer ve mücevher rozeti, Efsanevi için altın hale ve taç rozeti beliriyor. Parçacıklar Po…"
    ],
    "category": "combat"
  },
  {
    "version": "v0.58",
    "date": "27.12.2026",
    "title": "Çağırma, savaş efektleri ve haritada kalıcı toplama",
    "summary": "Savaştan dönünce tekrar alınabilen meyve ve ganimetler artık konumları ve yenilenme süreleriyle kaydediliyor. Altı meyve ve on ganimet türü için ayrı görseller kullanılıyor. Yeni konumlar yürünebilir, boş karelerden rastgele seçiliyor.",
    "highlights": [
      "Yenilenme süresi aktif oyun süresine bağlı. Meyveler 6–12, temel eşyalar 12–24, altın, Ultra Ball ve Revive 25–45, evrim kristali ve beceri parçası 45–90 dakika sonra yeniden be…",
      "10'lu çağırmada Epik, Efsanevi ve Shiny sonuçlar özel gösterim alıyor. Gösterim atlandığında tüm sonuçlar özgün sırasıyla özette kalıyor. Çantaya can ve deneyim önizlemesi, eğit…",
      "Yürüyüş, koşu, çimen, su ve geçit hareketleri güncellendi. Savaşta zehir, yanık, felç, uyku, donma ve tohum etkileri ayrı simge ve animasyonlarla gösteriliyor. Dar ekranda bilgi…"
    ],
    "category": "world"
  },
  {
    "version": "v0.57",
    "date": "26.12.2026",
    "title": "Eski Chunk (Dynamic Import) Otomatik Kurtarma & Güvenli Yenileme",
    "summary": "lazyWithRetry (lazyWithRetry.ts, lazyWithRetry.test.ts): main.tsx, App.tsx, GlobalModals.tsx ve OverworldMapView.tsx içindeki tüm 21 React.lazy çağrısı lazyWithRetry ile değiştirildi. Dinamik modül yükleme hatasında (Failed to…",
    "highlights": [
      "Akıllı GameErrorBoundary (main.tsx): Bir chunk hatası yine de hata sınırına ulaşırsa otomatik kurtarmayı tetikler (yanlış pozitif JS hata telemetrisi atmaz) ve döngü korumas…",
      "LiveUpdateGuard (LiveUpdateGuard.tsx): unhandledrejection chunk hatalarını da yakalayarak kayıt + otomatik yenileme başlatır."
    ],
    "category": "fix"
  },
  {
    "version": "v0.56",
    "date": "26.12.2026",
    "title": "Otomatik & Zorunlu Canlı Güncelleme Sistemi (Kod / Oyun Matematiği Kilidi)",
    "summary": "Build-Time Kod İmzası (vite.config.ts, appVersion.ts): Derleme sırasında src/ içindeki tüm oyun kodu/matematiği/arayüz dosyalarından 16 karakterlik deterministik codeHash üretilir; hem istemci paketine (__APP_CODE_HASH__) gömül…",
    "highlights": [
      "Zorunlu Güncelleme Motoru & Önbellek Temizleme (assetPreloader.ts, public/sw.js, main.tsx): isCodeUpdateRequired çalışan kod imzası veya sürüm numarasını canlı man…",
      "Global Otomatik Güncelleme Koruyucusu (LiveUpdateGuard.tsx, App.tsx, AssetUpdaterCard.tsx, tr.ts, en.ts): Uygulama açılışında, sekmeye dönüşte,…"
    ],
    "category": "feature"
  },
  {
    "version": "v0.55",
    "date": "26.12.2026",
    "title": "Çağırma Sunağı Özel Küre Sekme Hizalama & Taşma Düzeltmesi",
    "summary": ".summon-banners masaüstünde içeriğe duyarlı display: flex + white-space: nowrap düzenine alındı; hazır göstergesi (i) metni itmemesi için sekmenin sağ üst köşesine (position: absolute) yerleştirildi ve aktif Özel Küre sekmesinde yüksek k…",
    "highlights": [],
    "category": "fix"
  },
  {
    "version": "v0.54",
    "date": "26.12.2026",
    "title": "Kilitsiz Çağırma Havuzu, Açılır-Kapanır Nadirlik Olasılıkları & Güçlendirilmiş Özel Küre Oranları",
    "summary": "Çağırma Kilitleri Tamamen Kaldırıldı (gachaPool.ts, SummonModal.tsx, App.tsx, supabase/migrations/0006_gacha_unlock_and_orb_rates.sql): Rozet, BST veya seviye kaynaklı tüm çağırma havuzu kilitleri ve kademe r…",
    "highlights": [
      "Açılır-Kapanır Nadirlik Listesi (SummonOdds.tsx, SummonModal.css, tr.ts, en.ts): Olasılıklar panelinin Pokémon listesi sekmesi Ef…",
      "Güçlendirilmiş Özel Küre Oranları (gacha.ts, encounters.ts, pokemonStats.ts, gachaPool.ts, summonShards.ts):",
      "Nadirlik dağılımı Kristal (%0 / %35 / %45 / %15 / %5) yerine Özel Küre'ye özel %0 Yaygın / %20 Seyrek / %48 Nadir / %24 Destansı / %8 Efsanevi olarak yükseltildi.",
      "Özel Küre Shiny oranı 1/1024 → 1/512 (10'luda en az 1 Shiny %1,936) yapıldı."
    ],
    "category": "combat"
  },
  {
    "version": "v0.53",
    "date": "26.12.2026",
    "title": "Güvenli Admin Komuta Merkezi, Oyun Telemetri Altyapısı & Canlı Operasyonlar",
    "summary": "Sunucu-Korumalı Veritabanı & Güvenlik Çekirdeği (supabase/migrations/0005_admin_and_telemetry.sql):",
    "highlights": [
      "PostgREST API'ye tamamen kapalı private şemasında admin_users (yalnızca doğrulanmış salihcetin.gozeker@gmail.com UUID kilidi), admin_audit_log, telemetry_sessions, telemetry_eve…",
      "private.is_admin() fonksiyonu auth.uid(), private.admin_users, doğrulanmış e-posta ve aktif auth.sessions kontrolünü sunucu tarafında yapar. Tüm 14 public.rpc_admin_* fonksiyonu…",
      "Hem kayıtlı hem misafir oyuncular için dakikada hız sınırlı ve şema doğrulamalı public.rpc_ingest_telemetry + 60 günlük ham olay temizleme RPC'si (rpc_admin_purge_old_telemetry)…",
      "Live-Ops için sıkı RLS'li public.game_announcements ve public.player_gifts tabloları ile anti-cheat uyumlu atomik public.rpc_claim_player_gift fonksiyonu canlı Supabase projesin…"
    ],
    "category": "fix"
  },
  {
    "version": "v0.52",
    "date": "26.12.2026",
    "title": "Sürü Akını Kotası, Zincir Bonusu & Kaçma Cezası",
    "summary": "10 Bireylik Sürü Kotası (worldEvents.ts): Her 30 dakikalık sürü penceresi (slot) için OUTBREAK_MAX_ENCOUNTERS = 10 kotası getirildi. OutbreakProgress (slot, remaining, chain, fled) savaşa girildiği anda consumeOutbreakEncounter…",
    "highlights": [
      "Zincir Bonusu & Kaçma Cezası (worldEvents.ts, App.tsx): Sürüden Pokémon yenmek veya yakalamak zinciri büyütür; Shiny çarpanı ×3 → ×6, Alfa şansı %22 → %42 bandına…",
      "Kayıt Uyumluluğu (saveSchema.ts): İsteğe bağlı outbreakProgress alanı migrateSave üzerinden doğrulanarak kaydedilir/yüklenir; SAVE_SCHEMA_VERSION değişmedi.",
      "Harita Arayüzü, Canlı Geri Sayım, Rehber & Sürüm (OverworldMapView.tsx, App.tsx, GameGuideModal.tsx, appVersion.ts): Bölge menüsü ve [data-outbreak-banner] butonu kalan kota, gü…"
    ],
    "category": "world"
  },
  {
    "version": "v0.51",
    "date": "26.12.2026",
    "title": "Oyun İçi Güncelleme & Büyük Kaynak Ön-Yükleyici",
    "summary": "Build-Time Manifest (vite.config.ts, appVersion.ts): Her üretim derlemesinde APP_VERSION (v0.51), deterministik buildId (v0.51-20ec60b5), tüm videolar (.mp4/.webm/.ogv), ≥ 80 KB büyük görseller ve MapScreen / BattleScreen kod p…",
    "highlights": [
      "Ön-Yükleyici Motoru (assetPreloader.ts, assetPreloader.test.ts): pokebattle-assets-v1 önbelleğinde eksik varlıkları tespit eder, en fazla 4 eşzamanlı indirmeyle önbell…",
      "Service Worker (public/sw.js): pokebattle-shell-v3 sürümüne yükseltildi; asset-manifest.json asla önbelleklenmiyor ve pokebattle-assets-v1 önbelleği kabuk güncellemesinde korunu…",
      "Kapak Ekranı Kartı (AssetUpdaterCard.tsx, TitleScreen.tsx, tr.ts, en.ts): Giriş/slot panelinin üstünde Pastel & Cyber uyumlu \"Hızlı Açılış İçin Kaynakları Ön-Yükle (7.0 MB)\" ve…"
    ],
    "category": "feature"
  },
  {
    "version": "v0.50",
    "date": "26.12.2026",
    "title": "Benzersiz Eğitmen Adı Kontrolü & Slot Yükleme/Silme Geri Dönme Hatası",
    "summary": "Ortak Benzersizlik Doğrulayıcısı (trainerName.ts, trainerName.test.ts): Büyük/küçük harf ve Türkçe İ/i birleşik nokta farklarını normalize eden trainerNameKey, isTrainerNameTaken ve validateTrainerName içinde duplicate hatası e…",
    "highlights": [
      "Canlı Supabase Kuralı (supabase/migrations/0004_unique_trainer_name.sql): private.trainer_name_key, public.game_saves üzerinde benzersiz indeks (game_saves_trainer_name_unique_i…",
      "İstemci & Arayüz (cloudSave.ts, StarterLabModal.tsx, TrainerCardModal.tsx, tr.ts, en.ts): Debounced sunucu uygunluk kontrolü, anlık kırmızı çift ad uyarısı (giriş odak kenarlığı…",
      "Slot Geçişi & Silme Düzeltmesi (App.tsx, TitleScreen.tsx): App / AppInner ayrımıyla window.location.reload() yerine bellek içi temiz oturum sıfırlaması (onResetSession) kullanıl…"
    ],
    "category": "fix"
  },
  {
    "version": "v0.49",
    "date": "25.12.2026",
    "title": "\"Devam Et\" Sonrası Kapak Ekranına Geri Düşme Hatası Düzeltildi",
    "summary": "App.tsx: Başlatıcı artık işareti yalnızca okuyor; silme işi ilk useEffect'e taşındı. Devam Et → harita, Yeni Macera → başlangıç ekranı her seferinde doğru açılıyor. İşaret kullanıldıktan sonra temizlendiği için sonraki normal yenilemeler…",
    "highlights": [
      "App.tsx: react importu dosyanın en üstüne alındı (geliştirme sunucusu çökmesi giderildi).",
      "Yeni tarayıcı testi: scripts/continue-reload-check.mjs."
    ],
    "category": "fix"
  },
  {
    "version": "v0.48",
    "date": "25.12.2026",
    "title": "Zorunlu & Doğrulanmış Eğitmen Adı (3–16 Karakter, Özel Karakter Yasak)",
    "summary": "Ortak Doğrulayıcı (trainerName.ts, trainerName.test.ts): 3–16 karakter, yalnızca harf (Türkçe ÇçĞğİıÖöŞşÜü dahil) ve rakam (0–9); özel karakter, boşluk ve emoji reddedilir.",
    "highlights": [
      "Sunucu Doğrulaması (0003_trainer_name_validation.sql): private.validate_save_structure içinde trainerName için ^[A-Za-z0-9ÇçĞğİıÖöŞşÜü]{3,16}$ kontrolü eklendi (invalid_trainer_…",
      "Arayüz & Zorunluluk (StarterLabModal.tsx, TrainerCardModal.tsx, App.tsx, i18n):",
      "Eğitmen adı girişi <details> dışına çıkarılarak doğrudan görünür, Zorunlu etiketli, canlı X/16 sayaçlı ve yeşil onaylı karta taşındı.",
      "Boş, 1–2 karakter veya özel karakterli adlarda Başla düğmesi ilerlemiyor, karta kaydırıp anlık kırmızı hata mesajı (role=\"alert\") gösteriyor ve alt önizleme satırında geçersiz a…"
    ],
    "category": "feature"
  },
  {
    "version": "v0.47",
    "date": "25.12.2026",
    "title": "Seviye 1 + Seviye 2 Anti-Cheat & Sunucu-Otoriteli Sıralama Ekonomisi",
    "summary": "Veritabanı Sertleştirme (0002_server_authority_and_anticheat.sql):",
    "highlights": [
      "Özel private şemasında istemciye kapalı kataloglar oluşturuldu (shop_catalog: 12 ürün, valid_regions: 6, valid_badges: 6, valid_starters: 29, valid_trainers: 23, gacha_species:…",
      "public.game_saves üzerinde authenticated rolünün doğrudan INSERT ve UPDATE yetkisi tamamen kaldırıldı (42501 permission denied). Yalnızca SELECT ve DELETE kaldı.",
      "Salt-eklenir public.economy_ledger (işlem defteri) ve yalnızca doğrulanmış (is_verified = true) kayıtları gösteren public.leaderboard_entries tabloları eklendi.",
      "7 Sunucu RPC Fonksiyonu (set search_path = '', açık auth.uid() kontrolü): rpc_create_cloud_slot (temiz başlangıç zorlaması, başlangıç envanterini sunucuda sıfırdan yazar), rpc_s…"
    ],
    "category": "fix"
  },
  {
    "version": "v0.46",
    "date": "25.12.2026",
    "title": "Çağırma Sunağı & Olasılıklar Paneli Tam TR/EN Çevirisi ve Yayın Temizliği",
    "summary": "tr.ts, en.ts, SummonModal.tsx ve SummonOdds.tsx güncellenerek Çağırma Sunağı ve Olasılıklar panelinin tüm metinleri, nadirlik etiketleri (Common / Uncommon / Rare / Epic / Legendary), tür adları ve sayı/yüzde biçimleri…",
    "highlights": [
      "Boş qinlen/pokebattle-stadium-init deposu arşivlendi (archived: true).",
      "Güncellenen kaynak kodu qinlen/pokebattle-stadium deposuna, canlı üretim derlemesi ise qinlen/qinlen.github.io (https://qinlen.github.io/) deposuna resmi GitHub Git Data API ile…"
    ],
    "category": "combat"
  },
  {
    "version": "v0.45",
    "date": "25.12.2026",
    "title": "Canlı Supabase Uçtan Uca (E2E) Doğrulaması, Biyom/Boss Müziği & Yayın Hazırlığı",
    "summary": "İngilizce Harita & Kontrast Cilası (OverworldMapView.tsx, FirstStepsGuide.tsx): Kalan tüm üst bar / sürü etiketleri useI18n() ile TR/EN yapıldı; FirstStepsGuide opak bg-[var(--paper)] + altın çerçeveye alındı.",
    "highlights": [
      "Biyom & Boss Müziği (soundEngine.ts, App.tsx): 6 biyoma göre armonik transpozisyon ve 148 BPM Salon Lideri / Apex / Fener Nöbeti boss parçası eklendi (sıfır ek dosya yükü).",
      "Canlı Supabase E2E Doğrulaması (scripts/supabase-auth-e2e-check.mjs, scripts/supabase-session-verify.mjs): Gerçek pnviwvtxjaywboyfodxl projesinde baştan sona doğrulandı:",
      "Kayıt Ol → E-posta doğrulama bildirimi (consoleErrors: []).",
      "Giriş Yap (☑ Beni Hatırla) → Token yalnızca localStorage'da; page.reload() sonrası şifre sormadan oturum korundu."
    ],
    "category": "world"
  },
  {
    "version": "v0.44",
    "date": "25.12.2026",
    "title": "Faz 5: SEO, PWA, Paket Bölme & 4 Çözünürlük Mobil Matris",
    "summary": "public/og-cover.webp (1200×630, 81,3 KB), public/icon-192.png, public/icon-512.png, public/manifest.webmanifest, public/robots.txt, public/sw.js (PROD'da kayıtlı; Supabase/API istekleri hariç) ve index.html SEO/sosyal kart etiketleri ekl…",
    "highlights": [
      "MapScreen ve BattleScreen bileşenleri React.lazy() ile ayrıldı (App-.js: 1.001,96 kB → 487,59 kB (-%51,3); App-.css: 140,19 kB → 15,31 kB (-%89,1); sıfır chunk uyarısı!).",
      "main.tsx içine markalı animasyonlu Poké Ball splash ekranı (BrandedSplash) eklendi; dar mobil hamburger menüsüne Kapak ekranı & slotlar düğmesi eklendi."
    ],
    "category": "feature"
  },
  {
    "version": "v0.43",
    "date": "25.12.2026",
    "title": "Faz 4: Çift Dil Sistemi (TR / EN — i18n)",
    "summary": "Tip güvenli src/i18n/ altyapısı (tr.ts, en.ts, enContent.ts, index.tsx, i18n.test.ts) kuruldu; localStorage('pokebattle.lang') ve Supabase profiles.language ile senkronlanır.",
    "highlights": [
      "TitleScreen, AboutDisclaimerModal, CloudConflictModal, FirstStepsGuide, GameSettings (Türkçe/English seçici), StarterLabModal, OverworldMapView (üst bar, menü, alt dock), SideDr…"
    ],
    "category": "feature"
  },
  {
    "version": "v0.42",
    "date": "25.12.2026",
    "title": "Faz 3: Kapak Ekranı, Hesap Arayüzü, Onboarding & Hata Kurtarma",
    "summary": "Kapak Ekranı (TitleScreen.tsx, TitleScreen.css): Giriş Yap / Kayıt Ol, Beni Hatırla, Şifremi Unuttum, Misafir Olarak Oyna, .json yedek yükleme, giriş sonrası 3 Kayıt Slotu (takım portreleri, rozet, süre, yerel kaydı slota aktarma, silme)…",
    "highlights": [
      "Oyun içi hesap & kurtarma: Üst barda bulut/misafir rozeti, Ayarlar ve mobil hamburger menüde Hesap & Bulut / Kapak ekranı & slotlar, CloudConflictModal.tsx, AboutDisclaimerModal…",
      "Görsel inceleme düzeltmeleri: TitleScreen alt başlığındaki backtick temizlendi; FirstStepsGuide masaüstü dock çakışması giderildi (sm:bottom-[82px] sm:left-4) ve CSS değişkenli…"
    ],
    "category": "fix"
  },
  {
    "version": "v0.41",
    "date": "25.12.2026",
    "title": "Faz 2: Yeni Supabase Projesi, RLS Şeması, \"Beni Hatırla\" Auth & 3 Slot Bulut Kayıt",
    "summary": "Yeni Supabase projesi pokebattle-stadium (pnviwvtxjaywboyfodxl, eu-central-1, ACTIVE_HEALTHY) oluşturuldu.",
    "highlights": [
      "0001_init_pokebattle_schema.sql migrasyonu uygulandı: profiles, game_saves (3 slot, iyimser eşzamanlılık revision), daily_summon_claims, touch_updated_at(), get_daily_summon_sta…",
      "supabaseClient.ts (authStorage ile Beni Hatırla: açıkken localStorage, kapalıyken sessionStorage), authService.ts, cloudSave.ts ve testler…",
      "useDailySummon.ts 3 katmanlı hibrit moda geçirildi: Supabase UTC RPC → dev /api/summon/daily → statik yerel UTC pencere fallback'i."
    ],
    "category": "feature"
  },
  {
    "version": "v0.40",
    "date": "25.12.2026",
    "title": "Faz 1: Varlık Optimizasyonu, Dinamik assetUrl, Alt Yol & GitHub Temeli",
    "summary": "assetUrl.ts (resolveSpriteUrl, spriteUrl, hasPartnerGifs) ve assetUrl.test.ts oluşturuldu; pokemonData.ts, MoveIcon.tsx, Companion.tsx, index.html ve vite.config.ts (base: process.env.VITE_BASE_PATH ?? './') dinamik yola geçiri…",
    "highlights": [
      "src/assets/forms/ içindeki 324 PNG → WebP dönüştürüldü (44,42 MB → 9,52 MB, %78,6 tasarruf); biome-props.png (390,7 KB → 80,3 KB) ve field-interactions.png (310,7 KB → 54,4 KB)…",
      "public/favicon.webp, public/sprites/_headers, gatcha/.env.example, kök LICENSE (MIT + Pokémon IP bildirimi), yenilenmiş README.md ve .github/workflows/ci.yml eklendi."
    ],
    "category": "feature"
  },
  {
    "version": "v0.39",
    "date": "25.12.2026",
    "title": "Eski Plan, Taslak ve Geçici Doğrulama Dosyalarının Temizlenmesi",
    "summary": "Tüm gereksiz/geçici dosya ve klasörler temizlendi (~412 MB disk alanı açıldı). Yalnızca yaşayan dokümanlar (DEVLOG.md, devlog-assets/, REWARD_DROP_RATES.md), kaynak kodu (src/, public/, scripts/, server/) ve yapılandırma dosyaları bırakı…",
    "highlights": [],
    "category": "feature"
  },
  {
    "version": "v0.38",
    "date": "25.12.2026",
    "title": "Kapsamlı Profesyonel Denetim Düzeltmeleri, Pokédex Araştırma Arayüzü & Varlık Optimizasyonu",
    "summary": "Savaş & Veri Bütünlüğü (useBattle.ts, App.tsx, saveSchema.ts, encounters.ts):",
    "highlights": [
      "onPlayerHit artık { shieldBonus, extraDamage } döndürür; Can Dostu Yankısı ekstra hasarı doğrudan newDefHp hesabına işlenir, ayrı uçan hasar yazısı (Can Dostu Yankısı) gösterir…",
      "persistentForm artık her durumda orijinal takım üyesinin maxShield değerini korur ve shield değerini buna göre sınırlar (geçici kamp/kule kalkanları kalıcı şişmez).",
      "rollWildIndividual ve rollWildPokemonForRegion artık shinyMultiplier parametresi alır; Shiny Tılsımı (×2) ve kamp Shiny buff’ı tüm vahşi/sunak/iz karşılaşmalarında çalışır.",
      "Kamp yemeği battleMealRef üzerinden yalnızca savaş sonuçlandığında (awardBattle, finishDefeat, erken leaveBattle) tüketilir; son hakta bile savaş içi yakalama bonusu ve etiketi…"
    ],
    "category": "fix"
  },
  {
    "version": "v0.37",
    "date": "25.12.2026",
    "title": "Eğitmen Seviyesi, Dengeli Eğitmen Pasifleri & Yenilenmiş Eğitmen Profili",
    "summary": "Eğitmen Seviyesi (Lv.1 → Lv.50) ve 8 Dengeli Pasif (trainerProfile.ts): Geniş oynamayı (rozet, eğitmen, görev, Pokédex, altın araştırma, keşif, ustalık, kule, yumurta, balık zinciri; salt vahşi zafer katkısı 2.000 XP ile tavanl…",
    "highlights": [
      "3 Sekmeli Eğitmen Profili (TrainerCardModal.tsx, TrainerCardModal.css):",
      "Genel Bakış: Tıklanabilir avatar, düzenlenebilir eğitmen adı, aktif unvan, Lv.X XP çubuğu, 6 özet metrik, kalıcı rozet parlatma (badgePolish), düzeltilmiş Aktif Takım (X/4) ve C…",
      "Kariyer & Pasifler: 8 kariyer istatistiği (Görev X/110, Ustalık X/18, %100 Bölge X/6, Apex Kulesi, Balık, Altın Dex, Yumurta, Toplam XP), 8 pasifin canlı kilit durumu, 10 açılab…",
      "Düello & Paylaşım: Hayalet Takım Düellosu + seçili tema, seviye, unvan, rozetler ve 4’lü takımı çizen gelişmiş PNG kart çıktısı."
    ],
    "category": "combat"
  },
  {
    "version": "v0.36",
    "date": "25.12.2026",
    "title": "Baştan Sona İlerleme, Ekonomi, Görev & Yol Haritası Rework’ü",
    "summary": "EXP Eğrisi, Yumuşak Tavan & Şekerler (fullPokedexDb.ts, progression.ts, xpCandy.ts): XP_CURVE = round(55 + 14L + 0.65L² + 0.012L³) (Lv.5=143, Lv.20=691, Lv.50=3880, Lv.60=5827, Lv.90=15328). Yedek payı %45 (3+ rozette %65), rövanş XP %35…",
    "highlights": [
      "Ekonomi, Ganimet & Gacha (gacha.ts, gachaPool.ts, summonShards.ts, battleReceipt.ts, releaseReward.ts, pokedexResearch.ts): Altın çağrısı 1.800 G (10’lu paket 16.500 G), Kader İ…",
      "Salon, Market & Kule Kilitleri (worldMaps.ts, shop.ts, apexTower.ts, App.tsx): bossChallengeGate ile salon liderine çıkmadan önce bölgede en az 3 normal eğitmen (Apex Sanctum’da…",
      "Görev Rework & Yol Haritası (errands.ts, adventure.ts, roadmap.ts, JournalPanel.tsx): 12 yeni eğitmen göreviyle toplam 110 benzersiz görev. Görevler Keşif / Savaş / Av / Saha ar…",
      "Ödül & Ceza Dengesi (progression.ts, App.tsx): İlk kez yakalanan türde tam %100 XP + keşif altını, temiz zaferde +%15 XP / +%10 Altın, galibiyet serisinde (3+/5+/8+) artan bonus…"
    ],
    "category": "world"
  },
  {
    "version": "v0.35",
    "date": "25.12.2026",
    "title": "Bölge Paneli Sekmeli RPG Yenilemesi ve Türkçe Bölge Alt Başlıkları",
    "summary": "Üst Bölge Kartı + Keşif (.region-hero): Rozet ikonu, bölge adı, Bölge X/6 ve Vahşi Lv.A–B rozetleri ile hemen altında tek satırda Evrim Kristali ödüllü keşif çubuğu eklendi.",
    "highlights": [
      "3 Sekmeli Yapı (Eğitmenler, Vahşi Türler, Ganimet): Her sekmede canlı sayaç/uyarı rozeti bulunur (0/5, 117, Bölge 1 veya ceza varsa amber %10).",
      "Eğitmenler: Salon lideri altın çerçeveli öne çıkan karta (hazırlık/uyarı bandı, yatay rozet/parça/kristal/Master Ball ödül çipleri, yenildiyse ustalık sınavları) alındı; bölge e…",
      "Vahşi Türler: Gündüz/Gece geçişi ve Shiny bilgi bandı doğrudan görünür hâle getirildi; karşılaşma tablosuna 24×24 mini Pokémon sprite'ları ve renkli vakit etiketleri eklendi.",
      "Ganimet: Bölge havuzu ve canlı seviye çarpanı kartı (%100 / %10 uyarı), 2×2 savaş türü seçici (Vahşi, Sunak, Eğitmen, Salon Lideri), <ItemIcon /> ikonlu ve oransal mini çubuklu…"
    ],
    "category": "world"
  },
  {
    "version": "v0.34",
    "date": "25.12.2026",
    "title": "İlerleme Tabanlı ve Seviye Farkı Duyarlı Ganimet (Drop) Sistemi",
    "summary": "Bölge ilerlemesine göre kademeli açılma (battleReceipt.ts): getBattleDropTable(context, { regionOrder, attackerLevel, foeLevel }) eklendi. BATTLE_DROP_TABLE geriye dönük uyumluluk için Bölge 6 (tam / son oyun) referans tablosu…",
    "highlights": [
      "Bölge 1: Yalnızca Poké Ball, Potion, Küçük XP Şekeri (×0,4), Çağırma Parçası (×0,7) ve Altın Kesesi (+75 G). Üst kademe eşyalar kilitli (payın bir kısmı bölgeye uygun alt kademe…",
      "Bölge 2: Great Ball, Super Potion, Revive, Orta XP Şekeri (×0,35) ve Büyük Altın Kesesi açılır.",
      "Bölge 3–5: Seviye Şekeri, Ultra Ball, Hyper Potion, Özel Çağırma Küresi ve Altın Hazinesi açılır; çarpanlar Bölge 6'ya kadar kademeli yükselir.",
      "Salon liderleri (boss) kendi bölge havuzunda normalize edilerek uygun seviyede her bölgede %100 bölgeye uygun ganimet verir. Apex Kulesi son oyun içeriği olarak Bölge 6 havuzunu…"
    ],
    "category": "world"
  },
  {
    "version": "v0.33",
    "date": "25.12.2026",
    "title": "Faz 5: Oyuncu Deneyimi (UX), QoL, Takım Reçeteleri & .json Dosya Yedeği",
    "summary": "Hızlı Top Atma & Savaş Kısayolları (MoveDeck.tsx, BattleScreen.tsx, App.tsx): Vahşi savaşta tek tık [C] Hızlı Top At düğmesi (Master Ball hariç son kullanılan/uygun top, canlı %XX olasılık ve ×N stok); ayrıca F (savaş hızı), L (günlük),…",
    "highlights": [
      "Market & Çanta QoL (BagAndShopModal.tsx, xpCandy.ts): Market kartlarına ×5 ve ×10 hızlı alım düğmeleri; çanta açılışında akıllı iksir seçimi (baygın + Revive varsa Revive); XP ş…",
      "PC Doğrudan Ekle/Bırak & Takım Reçeteleri (teamPresets.ts, saveSchema.ts, OverworldMapView.tsx, SideDrawers.tsx): Takım < 4 iken Takıma Ekle, takım > 1 iken PC'ye Bırak düğmeler…",
      ".json Dosya Yedeği (saveHistory.ts, GameSettings.tsx, App.tsx): Boyut (2 MB) ve JSON doğrulamalı Dosyaya indir (.json) ve Dosyadan yükle özellikleri eklendi.",
      "Cyber Kontrast Düzeltmesi (game-skin.css): Ayarlar penceresindeki section button ve Dosyadan yükle etiketinin sabit krem arka planı tema değişkenlerine (var(--parchment-hi),…"
    ],
    "category": "combat"
  },
  {
    "version": "v0.32",
    "date": "25.12.2026",
    "title": "Faz 4: Güncel Rehber & Tam Türkçe Terminoloji Temizliği",
    "summary": "Rehber yenilemesi (GameGuideModal.tsx): Kapalı Arena/Gauntlet/Relic bloğu kaldırıldı. ±4 kademe, \"Bayıltır\" ve WORLD_REGIONS üzerinden canlı rozet/seviye şeridi güncellendi. Can Dostu Yankısı, Dinamik Arena Zemini, Ritmik Balıkçılık Zinc…",
    "highlights": [
      "Türkçe tutarlılık (PokemonInspectorModal.tsx, battleEngine.ts, App.tsx): Hamle/havuz türleri typeNames[t] ile Türkçeleştirildi, BST tooltip'i ve \"Savaş dışı pasif\" etiketi eklen…"
    ],
    "category": "feature"
  },
  {
    "version": "v0.31",
    "date": "25.12.2026",
    "title": "Faz 3: Harita HUD, Gruplu Macera Menüsü & İlk Oyuncu Akışı",
    "summary": "Bağımsız durum çipleri (OverworldMapView.tsx, Exploration.css): Geçici mapBanner ile kalıcı durum hapları (campBuff, fishingChain, hazır yumurta/kuluçka, Sürü Akını, Gezgin Gölge, %100 Antik Sunak, onarım) birbirini ezmeden kompakt hapla…",
    "highlights": [
      "Gruplu Macera Menüsü & akıllı ipucu: Menü 3 net başlık altında düzenlendi (Koleksiyon & Takım, Meydan Okumalar, Yardım & Ayarlar). field-tip artık QuestTracker aktifken yalnızca…",
      "Mini harita & Bölge paneli (SideDrawers.tsx): collectedLoot / harvestedBerries mini haritaya bağlandı; balık iskelesi ve meyve çalıları için tıklanabilir iğneler eklendi. Bölge…",
      "P11-01 / P11-02 / P11-03 düzeltmeleri: Düşük seviye/tek Pokémon ile salon liderine giderken hazırlık uyarısı (DialogueBox.tsx + SideDrawers.tsx), Günlük'te yan görev yokken ilk…"
    ],
    "category": "world"
  },
  {
    "version": "v0.30",
    "date": "25.12.2026",
    "title": "Faz 2: Savaş HUD Sadeleştirme, Stat Kademeleri & Tür Uyumu",
    "summary": "Temiz sahne üst bandı (StadiumViewport.tsx, BattleScreen.tsx): DaylightClock, taktik modda tekrar eden stage-condition ve stage-order kaldırıldı. Dinamik zemin etkisi tek çip olarak stage-info içine taşındı (data-arena-terrain).",
    "highlights": [
      "Üst çubuk & aktif stat kademeleri (TopBattleHeader.tsx, BattleScreen.css): RPG savaşlarında eski puan gizlenip savaş türü (Vahşi, Eğitmen, Salon Lideri, Apex Kulesi, Fener Nöbet…",
      "Kategori & değişim eşleşme rozetleri (MoveDeck.tsx, TeamRosterPanel.tsx): Hamle kartlarına Fiz / Özl / Drm ikon rozetleri, Can Dostu Yankısı kuruluysa kenar vurgusu ve değişim p…"
    ],
    "category": "combat"
  },
  {
    "version": "v0.29",
    "date": "25.12.2026",
    "title": "Faz 1: Akıllı Savaş Yapay Zekası & Dinamik Arena Zemini Hasar Entegrasyonu",
    "summary": "Dinamik Arena Zemini tam entegrasyonu (battleEngine.ts, arenaTerrain.ts, useBattle.ts, App.tsx): steam (+%10 Su/Ateş), charged (+%12 Elektrik/Çelik) ve frozen + Elektrik (+1 kalkan kırma) doğrudan computeRawDamageBounds içine bağlandı; h…",
    "highlights": [
      "Akıllı yedek seçimi (pickBotReplacement): Pro ve Master rakipler yedekleri kaya tuzağı ölüm riski, tür direnci, beklenen hasar/KO, kalkan kırma ve hız avantajına göre puanlayıp…",
      "Taktik değişim (shouldBotSwitch): Pro/Master rakipler tam bağışıklık veya ağır dezavantajda (döngü korumalı, en az 2 tur arayla) sağlıklı ve dirençli yedeğe geçer.",
      "Geliştirilmiş hamle puanlaması (pickBotMove): Bitirici hamle varken gereksiz setup/debuff puanını kırar; yavaş ve düşük candayken öncelikli bitiriş hamlesine öncelik verir; Defo…",
      "Akıllı Mega X/Y seçimi (awakenFoe) ve yetenek hafızası: Hamle seti fiziksel ağırlıklıysa X, özel ağırlıklıysa Y formunu seçer (dışarıdan özel RNG verilirse mevcut sözleşmeye say…"
    ],
    "category": "combat"
  },
  {
    "version": "v0.28",
    "date": "25.12.2026",
    "title": "Poké Ball Düşme Oranlarının Artırılması",
    "summary": "BATTLE_DROP_TABLE (battleReceipt.ts) içinde tüm top çeşitlerinin oranları yükseltildi (salon liderinde artık %100 garanti ganimet):",
    "highlights": [
      "Vahşi zafer/yakalama (toplam %47 — toplar %13): Poké Ball %8 · Great Ball %3,5 · Ultra Ball %1,5",
      "Sunak vahşi (toplam %67 — toplar %14): Poké Ball %3 · Great Ball %7 · Ultra Ball %4",
      "Eğitmen savaşı (toplam %83 — toplar %16): Poké Ball %3 · Great Ball %8 · Ultra Ball %5",
      "Salon lideri / Fener Nöbeti (toplam %100 — toplar %12): Great Ball %4 · Ultra Ball %8 (Küçük ve Orta XP şekeri %20 → %18)"
    ],
    "category": "feature"
  },
  {
    "version": "v0.27",
    "date": "25.12.2026",
    "title": "Kademeli Altın Düşüşü (Gold Drop) Eklentisi",
    "summary": "BATTLE_DROP_TABLE içine kendi içinde kademeli oranlanan 3 altın ganimeti eklendi (battleReceipt.ts, summonShards.ts, battleOutcome.ts, seasonReport.ts, App.tsx):",
    "highlights": [
      "Kademeler: Altın Kesesi (+75 G), Büyük Altın Kesesi (+250 G), Altın Hazinesi (+750 G).",
      "Vahşi zafer/yakalama (toplam %40): + Kesesi %5 · Büyük %2 · Hazine %0,6 (altın %7,6)",
      "Sunak vahşi (toplam %60): + Kesesi %5,5 · Büyük %3,5 · Hazine %1,5 (altın %10,5)",
      "Eğitmen savaşı (toplam %75): + Kesesi %6 · Büyük %4,5 · Hazine %2,5 (altın %13)"
    ],
    "category": "feature"
  },
  {
    "version": "v0.26",
    "date": "25.12.2026",
    "title": "Özel Çağırma Küresi Drop İhtimali & Oyuna Uyumlu Yeni İkonlar",
    "summary": "Doğrudan Küre Drop İhtimali (battleReceipt.ts): WildDrop ve Supply içine summonOrb eklendi:",
    "highlights": [
      "Vahşi zafer/yakalama (toplam %32,4): Özel Çağırma Küresi %0,4",
      "Sunak vahşi (toplam %49,5): Özel Çağırma Küresi %1,5",
      "Eğitmen savaşı (toplam %62): Özel Çağırma Küresi %2",
      "Salon lideri / Fener Nöbeti (toplam %90): Özel Çağırma Küresi %5"
    ],
    "category": "combat"
  },
  {
    "version": "v0.25",
    "date": "25.12.2026",
    "title": "Harita Alt Bildirim Butonlarında Şeffaf Arka Plan Düzeltmesi",
    "summary": "Exploration.css içinde .field-status > button.field-repair için tam opak, yüksek kontrastlı RPG yüzeyi ve tematik vurgular eklendi ([data-outbreak-banner] koyu kor-lacivert + turuncu/altın kenarlık, [data-roaming…",
    "highlights": [],
    "category": "fix"
  },
  {
    "version": "v0.24",
    "date": "25.12.2026",
    "title": "Zenginleştirilmiş Drop Listesi & Özel Çağırma Parçası Birleştirme Sistemi",
    "summary": "Çeşitli ve artırılmış drop tablosu (battleReceipt.ts, SideDrawers.tsx):",
    "highlights": [
      "Vahşi zafer/yakalama (toplam %32): Poké Ball %4 · Great Ball %1,5 · Ultra Ball %0,5 · Potion %3 · Super Potion %1,5 · Revive %0,5 · Küçük XP Şekeri %11 · Orta XP Şekeri %4 · Sev…",
      "Sunak vahşi (toplam %48): Great Ball %4,5 · Ultra Ball %2,5 · Super Potion %3,5 · Hyper Potion %1,5 · Revive %1 · Küçük XP Şekeri %14 · Orta XP Şekeri %8 · Seviye Şekeri %3 · Ça…",
      "Eğitmen savaşı (toplam %60): Great Ball %5 · Ultra Ball %3 · Super Potion %4 · Hyper Potion %2,5 · Revive %1,5 · Küçük XP Şekeri %18 · Orta XP Şekeri %10 · Seviye Şekeri %4 · Ça…",
      "Salon lideri / Fener Nöbeti (toplam %85): Ultra Ball %6 · Hyper Potion %4 · Revive %3 · Küçük XP Şekeri %20 · Orta XP Şekeri %20 · Seviye Şekeri %12 · Çağırma Parçası %20"
    ],
    "category": "world"
  },
  {
    "version": "v0.23",
    "date": "25.12.2026",
    "title": "Arena İçi Buzlu Cam Zafer Kartı & Sade Alt Bar",
    "summary": "Arena içi zafer kartı (BattleResult.tsx, BattleOutcomeSummary.tsx/.css): Masaüstünde (> 740px) ZAFER / YAKALANDI ambleminin hemen altında (yenilgide sol yarıda) koyu buzlu cam (backdrop-filter: blur(12px)) görünümlü kompakt bilgi kartı a…",
    "highlights": [
      "Veri & prop hattı (App.tsx, BattleScreen.tsx, StadiumViewport.tsx): Vahşi zaferlere Vahşi ${foes[0].name} yenildi alt başlığı eklendi; battleOutcome ve catchMon prop'ları Battle…",
      "Sade masaüstü alt çubuğu (MoveDeck.tsx): Masaüstünde alt şerit tek satıra indi (Zafer! · Vahşi Hoppip yenildi + Savaşı tekrar izle / Haritaya Dön), bu sayede arena yüksekliği 45…",
      "Mobil uyum (≤ 740px): Dar ekranda Pokémon sprite'ını kapatmamak için arena içi kart gizlenip mevcut alt panel düzeni otomatik korunuyor."
    ],
    "category": "feature"
  },
  {
    "version": "v0.22",
    "date": "25.12.2026",
    "title": "XP Şekeri Düşme Oranları & Savaş Sonrası Bilgi Ekranı Yenilemesi",
    "summary": "Tüm savaş türleri için tek kaynak düşme tablosu (battleReceipt.ts): BATTLE_DROP_TABLE ve battleDrop eklendi (wildDrop geriye dönük uyumlu korundu):",
    "highlights": [
      "Vahşi zafer/yakalama: Poké Ball %1,5 · Potion %1 · Küçük %8 · Orta %2,5 · Seviye %0,5 (XP şekeri %11 / toplam %13,5)",
      "Sunak vahşi: Poké Ball %1,5 · Potion %1 · Küçük %12 · Orta %6 · Seviye %1,5 (XP şekeri %19,5 / toplam %22)",
      "Eğitmen savaşı (ilk zafer ve rövanş): Küçük %22 · Orta %10 · Seviye %2 (toplam %34)",
      "Salon lideri / Fener Nöbeti: Küçük %30 · Orta %25 · Seviye %10 (toplam %65)"
    ],
    "category": "world"
  },
  {
    "version": "v0.21",
    "date": "25.12.2026",
    "title": "Harita Güney Kenarında .interact-hint Dikey Uzama Hatasının Düzeltilmesi",
    "summary": "index.css: .interact-hint için savunma amaçlı height: fit-content; eklendi; .map-event-banner ~ .interact-hint kurallarına bottom: auto; eklendi.",
    "highlights": [
      "Exploration.css: .world-main .map-window[data-south=true] .interact-hint, .map-event-banner ~ .interact-hint ve :has([data-joystick]) konumlandırmaları…"
    ],
    "category": "fix"
  },
  {
    "version": "v0.20",
    "date": "25.12.2026",
    "title": "Harita Biyom Dekorlarında Taş Üstüne Binme Düzeltmesi & Canlı Duman / Kıvılcım / Işıma Efektleri",
    "summary": "Temiz Zemin Entegrasyonu (decorTileKeys): BiomeDecor.tsx dekorların oturduğu R karelerini WeakMap önbellekli decorTileKeys(region) ile paylaşıyor; TileGround.tsx bu karelerde gevşek kaya/sütun çizmek yerine yalnızca hafif bir zemin taban…",
    "highlights": [
      "Donuk Duman Temizliği (biome-props.png): Buhar bacası kraterinin üzerindeki sabit gri duman bulutu ve mangal alev tepesindeki krem kalıntılar tamamen silindi.",
      "Canlı GPU Dostu Efektler (LivingEffects & index.css): Yalnız transform ve opacity kullanan gerçek animasyonlar eklendi:",
      "Buhar bacası (vent): krater ağzından yükselen 3 kademeli yumuşak duman (ventSmokeRise) + 2 yükselen kor kıvılcımı (emberRise).",
      "Mangal (brazier / gold-brazier): sabit katı gövde üzerinde titreyen alev ışığı (flameFlicker) + 3 yükselen kıvılcım (altın mangalda gök mavisi ton)."
    ],
    "category": "fix"
  },
  {
    "version": "v0.19",
    "date": "24.12.2026",
    "title": "Harita Biyom Dekorları 3D Zemin Gölgesi, Işık Halesi & Kesim Temizliği",
    "summary": "biome-props.png Temizliği & Kontrast Zenginleştirme: Mangal bacakları arasındaki beyaz boşluk ve alev/fener çevresindeki krem hare tamamen temizlendi; taş ve alev kontrastı çevre kayalarla uyumlu hâle getirildi.",
    "highlights": [
      "3D Zemin Temas Gölgesi & Işık Havuzu (index.css): Tüm biyom dekorlarına (::before) koyu eliptik temas gölgesi ve ateş/magma/kristal/fener dekorlarına (::after) zemine yayıla…",
      "Tam Opaklık & Canlı Gece Işıması: brazierPulse içindeki opacity: 0.9 kaldırıldı (katı nesneler artık %100 opak); ateş ve kristal dekorları gece kararmak yerine sıcak/soğuk ışıma…"
    ],
    "category": "world"
  },
  {
    "version": "v0.18",
    "date": "24.12.2026",
    "title": "EXP Şekeri Yüksek Kalite Mağaza Assetleri & Drop Oranı Dengesi",
    "summary": "Mağaza Stiline Birebir Uyan 256×256 Şeffaf WebP İkonlar: Parlak anime-RPG kristal stilinde, koyu lacivert dış çizgili ve yıldız parıltılı 3 yeni ikon üretildi: Zümrüt üçgen Küçük XP Şekeri (xpCandyS.webp), Safir altıgen Orta XP Şekeri (x…",
    "highlights": [
      "Dengeli Vahşi Drop Oranları (battleReceipt.ts, SideDrawers.tsx, battleReceipt.test.ts):",
      "Küçük XP Şekeri: %5 → %2,5 (~40 vahşi savaşta 1)",
      "Orta XP Şekeri: %1,5 → %0,8 (~125 vahşi savaşta 1)",
      "Seviye Şekeri: %0,3 → %0,15 (~667 vahşi savaşta 1 — gerçek nadir ödül hissi)"
    ],
    "category": "feature"
  },
  {
    "version": "v0.17a",
    "date": "24.12.2026",
    "title": "XP Şekerleri: Market, Çanta Kullanımı ve Vahşi Düşüşü",
    "summary": "3 tip XP şekeri eklendi (xpCandy.ts): Küçük XP Şekeri (+300 XP, 250 altın), Orta XP Şekeri (+1.200 XP, 800 altın) ve Seviye Şekeri (+1 seviye, 2200 altın). Şeker kullanınca seviye, istatistikler, maksimum HP ve seviye hamleleri…",
    "highlights": [
      "Market ve Çanta (shop.ts, BagAndShopModal.tsx): Şekerler marketin \"Gelişim\" bölümünde satın alınabilir ve %50 fiyatla satılabilir. Çantada yeni XP Şekerleri bölümünde ş…",
      "Vahşi düşüşü (battleReceipt.ts, App.tsx, SideDrawers.tsx): Vahşi zafer veya yakalamada tek zar atılır: Küçük XP Şekeri %5, Orta XP Şekeri %1,5, Seviye Şekeri %0,3, Poké Ball %1,…"
    ],
    "category": "feature"
  },
  {
    "version": "v0.17",
    "date": "24.12.2026",
    "title": "PC Kutusu Filtreleme, Stat/Seviye Sıralaması & Nadirlik Rozetleri",
    "summary": "Sıralama & Filtreleme Motoru (pcBoxFilter.ts, pcBoxFilter.test.ts): İsimle anında arama, 10 sıralama ölçütü (Kutu Sırası, Seviye, Nadirlik, IV Kalitesi, Toplam Stat, HP, ATK, SPA, SPE, İsim), Azalan / Artan yön tuşu, Tür seçici…",
    "highlights": [
      "Kart İçi Nadirlik & Aktif Stat Göstergesi (OverworldMapView.tsx, index.css): Hem Takım hem PC Kutusu kartlarında renkli RarityBadge nadirlik etiketi görünür hâle getirildi;…",
      "Takas (onSwapPartyWithPc) ve serbest bırakma işlemleri sıralama/filtreleme sırasında da orijinal pcBox indeksini koruyarak hatasız çalışır."
    ],
    "category": "world"
  },
  {
    "version": "v0.16",
    "date": "24.12.2026",
    "title": "Faz 2–8 Tam Paket: Yumurta Kuluçkası, Can Dostu Yankısı, Sürü & Gezgin Efsanevi, Apex Kulesi, Araştırma, Eğitmen Kartı & Dinamik Arena Zemini",
    "summary": "7 fazın tamamı sıfırdan, el boyaması asset'ler ve tam kayıt uyumluluğuyla oyuna eklendi:",
    "highlights": [
      "Faz 2 — Gizemli Yumurta Kuluçkası (eggIncubator.ts, EggHatchModal.tsx, CampKitchen.tsx): 4 el boyaması şeffaf yumurta sprite'ı (egg-meadow, egg-tidal, egg-ember, egg-astral) üre…",
      "Faz 3 — Can Dostu Yankısı (bondCombo.ts, BondCameoOverlay.tsx): Savaşta Rezonans ≥ 2, kritik HP (≤%35) veya bağ seviyesi koşulu sağlandığında açılan Can Dostu Yankısı düğmesi ek…",
      "Faz 4 — Bölge Sürüsü & Gezgin Efsanevi (worldEvents.ts): Her 30 dakikada bir açık bölgelerde Sürü Akını (×3 Shiny, Alfa Lider şansı) dönüyor ve bölge menüsünde/haritada bildiril…",
      "Faz 5 — Apex Kulesi / Battle Frontier (apexTower.ts, ApexTowerModal.tsx): Sonsuz katlı roguelike savaş kulesi, her galibiyet sonrası 3 yadigârdan 1'ini seçme (Rüzgâr Mührü, Obsi…"
    ],
    "category": "combat"
  },
  {
    "version": "v0.15",
    "date": "24.12.2026",
    "title": "Balıkçılık Denge & Beceri İyileştirmesi (Gerçek Shiny Oranı, Daralan Dinamik Hedef, Değişken Bekleme)",
    "summary": "Gerçek Pokémon Shiny Dengesi (fishingChain.ts): Hesaplama oyunun gerçek SHINY_ODDS (1/4096) tabanına bağlandı (×1 = 1/4096, ×2 = 1/2048, ×4 = 1/1024, ×8 = 1/512; Mükemmel çekişle ×1.5, en üst sınır 1/64). Güncel olasılık (1/4096) kartta…",
    "highlights": [
      "Seriyle Daralan & Yer Değiştiren Hedef Bölgesi (generateReelZone, evaluateReelPosition): Hem Mavi İyi Bölge (%52 → %24) hem Altın Mükemmel Bölge (%22 → %8.5) seri (chain) arttık…",
      "Değişken Olta Bekleme & Sahte Dokunuşlar (rollWaitSchedule): Bekleme süresi 0.9 sn – 4.7 sn aralığında genişçe değişiyor, her atışta farklı dalga ritmi ve 0–3 adet düzensiz saht…"
    ],
    "category": "feature"
  },
  {
    "version": "v0.14",
    "date": "24.12.2026",
    "title": "Faz 1: Ritmik Balıkçılık Zinciri (Chain Fishing) & Kamp Ateşi Meyve Harmanı",
    "summary": "El Boyaması RPG Asset Seti (src/assets/ui/): Mevcut field-interactions.png suluboya-mürekkep estetiğine birebir uyan 5 şeffaf PNG sprite üretildi: Poké-Şamandıra (fishing-bobber.png), ahşap-pirinç olta makarası (fishing-reel.png), kamp a…",
    "highlights": [
      "Ritmik Balıkçılık & Av Zinciri (FishingModal.tsx, fishingChain.ts): İskelede etkileşime girildiğinde bölge su paletine uygun, 60 FPS sinüzoidal su fiziğine sahip şamandıra mini-…",
      "Bölge Meyveleri & Kamp Ateşi Mutfağı (CampKitchen.tsx, campCooking.ts): 6 bölgedeki meyve çalıları artık mevcut iyileştirme + iksir ödülüne ek olarak bölgeye özgü 6 meyveyi (Ora…"
    ],
    "category": "feature"
  },
  {
    "version": "v0.13",
    "date": "24.12.2026",
    "title": "Eğitmen Sohbet Arayüzü Yeniden Tasarımı",
    "summary": "Eğitmen diyaloğu 3 net bölüme (Üst Konuşmacı Başlığı + Orta Kaydırılabilir Konuşma Balonu ve Konular Izgarası + Alt İşlem Çubuğu) ayrıldı:",
    "highlights": [
      "Başlık çubuğunda portre, ad/unvan, Yenildi etiketi ve kolay erişilen Kapat (X) butonu sabitlendi; ayrıca pencere dışındaki karartılmış alana tıklayınca da diyalog kapanıyor.",
      "Konuşma metni belirgin bir diyalog balonu içine alındı; tüm konu ve işlem butonlarına yeterli iç boşluk (padding) ve satır kırma verildi (sıfır taşma).",
      "Diğer konular (N) tam genişlikte, dönen oklu aç/kapa düğmesine çevrildi; tek kalan son konu butonu tam satıra yayılıyor; mobilde konular tek sütuna düşüyor.",
      "Alt işlem çubuğunda [E] Tamamla / Devam / Kapat, ← Başa dön ve belirgin kırmızı-altın birincil Savaş / Rövanş butonu netçe ayrıldı; pencere alt dock'un üzerinde temiz konumlandı…"
    ],
    "category": "feature"
  },
  {
    "version": "v0.12",
    "date": "24.12.2026",
    "title": "Eğitmen Otomatik Durdurma / Görüş Hattı Kesintisinin Kaldırılması",
    "summary": "Eğitmenlerin etrafından geçerken oyuncuyu otomatik durdurup soru sorması tamamen kaldırıldı (OverworldMapView.tsx, MapStage.tsx, index.css, kullanılmayan trainerSight.ts silindi). Eğitmenlerle konuşmak ve düello başlatmak a…",
    "highlights": [],
    "category": "feature"
  },
  {
    "version": "v0.11",
    "date": "24.12.2026",
    "title": "Harita Akıcılık ve Kare Hızı (FPS) Optimizasyonu",
    "summary": "Görsel kaliteden tek bir piksel ödün vermeden tüm darboğazlar giderildi:",
    "highlights": [
      "TileGround.tsx: Geniş haritalarda tuval ölçeği 2× (2112×2112, ~17 MB) ile sınırlandı ve parça çizim bütçesi 3.5 ms yapıldı.",
      "MapSprites.tsx (TerrainProps): JSX bölge bazında memoize edildi; oyuncuya yakın 0–4 ağacın gölge/eğilme (data-behind, --sway) güncellemesi doğrudan DOM'a uygulandı.",
      "MapStage.tsx: stepCount state'i useRef ile değiştirildi (adım başına çift render bitti), start konumu ref ile sabitlendi (motion.draw yeniden kurulumu kalktı), IntersectionObser…",
      "useOverworldMovement.ts: nearby güncellemesi yalnızca hedef gerçekten değiştiğinde tetiklenecek şekilde filtrelendi; keşif localStorage kaydı 350 ms birleştirmeli (debounce) yap…"
    ],
    "category": "world"
  },
  {
    "version": "v0.10",
    "date": "24.12.2026",
    "title": "Meyve Çalıları Açık Alan Konumlandırması & Görünürlük Testi",
    "summary": "5 çalının tamamı güneyi açık, güneşli karelere taşındı; .field-berry boyutu 0.92× kareye ayarlandı; fieldExtras.test.ts içine hiçbir meyve çalısının güneyinde ağaç/kaya/bina olmamasını garanti eden otomatik test eklendi.",
    "highlights": [],
    "category": "feature"
  },
  {
    "version": "v0.9",
    "date": "24.12.2026",
    "title": "Balık Tutma İskelesi, Meyve Çalısı ve Dönüş Geçidi El Boyaması RPG Sprite'ları",
    "summary": "landmarks.webp ve biome-props.png stiline birebir uyan şeffaf 3×1 field-interactions.png sprite sheet'i üretildi: ahşap balıkçı iskelesi (olta + kova + halat), doğal yapraklı küçük kırmızı/altın meyveli çalı ve yosunlu an…",
    "highlights": [],
    "category": "world"
  },
  {
    "version": "v0.8",
    "date": "24.12.2026",
    "title": "Tek ! Görüş Hattı İnce Ayarı & AGENTS.md Kural Güncellemesi",
    "summary": "index.css içinde [data-spotted=\"true\"] .map-badge { opacity: 0; pointer-events: none; } eklendi; uyarı anında yalnızca tek büyük ! balonu görünüyor. AGENTS.md Kural 3 güncellenerek bariz/küçük ince ayarların sorulmadan doğrudan uygul…",
    "highlights": [],
    "category": "feature"
  },
  {
    "version": "v0.7",
    "date": "24.12.2026",
    "title": "Önceki Bölge Geçidi, Eğitmen Görüş Hattı (!), Balık Tutma & Meyve Çalıları",
    "summary": "Önceki Bölgeye Dönüş Geçidi (backPortal): 2.–6. bölgelerin giriş yakınına açık yürünür karelerde parlayan mavi dönüş geçidi eklendi (E veya tıklama ile bir önceki bölgeye ışınlanır, mini haritada mavi dönüş okuyla görünür).",
    "highlights": [
      "Klasik Eğitmen Görüş Hattı (!): trainerSight.ts ile yenilmemiş, boss olmayan eğitmenlerin baktığı yönde 3 kare içine (engelsiz) girilince karakter durur, eğitmenin üze…",
      "Balık Tutma İskelesi (fishing): Her bölgede su kenarına 1 olta noktası (toplam 6) eklendi; bölgeye özel su/nadir Pokémon havuzundan anında vahşi karşılaşma başlatır.",
      "Meyve Çalıları (berry): Her bölgeye 2 meyve çalısı (toplam 12) eklendi; toplanınca takımdaki bilinçli Pokémon'ları +%30 iyileştirir ve çantaya +1 Potion / +1 Super Potion ekler…"
    ],
    "category": "world"
  },
  {
    "version": "v0.6",
    "date": "24.12.2026",
    "title": "Harita Faz 4: Boyama Stili Dekorlar, +12 Güçlü Eğitmen & Yerdeki Ganimetler",
    "summary": "landmarks.webp stiline birebir uyan el boyaması, şeffaf 4×2 biome-props.png sprite sheet'i üretildi ve BiomeDecor.tsx bu görsellere geçirildi (maden feneri, kristal kümesi, volkan mangalı, buhar bacası, astral dikilitaş, süzülen rünler,…",
    "highlights": [
      "6 bölgenin doğu/güney rotalarına bölge başına 2 yeni güçlü eğitmen / 3'lü Ace Mini-Boss (toplam +12 eğitmen, özgün Türkçe diyaloglar ve yan ipuçlarıyla) eklendi.",
      "Her bölgeye 3 toplanabilir yerdeki Poké Ball ganimeti (toplam 18 hazine) eklendi; tıklama veya E tuşuyla otomatik yürüyüp toplanıyor ve collectedLoot alanında kayda işleniyor. M…"
    ],
    "category": "world"
  },
  {
    "version": "v0.5",
    "date": "24.12.2026",
    "title": "Harita Faz 3: Biyom Dekorları, Dinamik Işık & Canlı Çevre",
    "summary": "BiomeDecor.tsx ile tüm 6 biyoma özel dekorlar (maden fenerleri, kristal kümeleri, titreyen volkan mangalları, buhar bacaları, astral dikilitaşlar ve süzülen rün taşları, altın zirve meşaleleri, çiçek/deniz kabuğu kümeleri) eklendi. MapLi…",
    "highlights": [],
    "category": "world"
  },
  {
    "version": "v0.4",
    "date": "24.12.2026",
    "title": "Harita Faz 2: Büyük Haritalar (20 × 22), Dinamik Kamera & Aktör Hizalama",
    "summary": "Tüm 6 bölge 20 × 22 ölçeğine büyütülerek doğu/güney rotaları, yeni köprüler, av alanları, gizli sunaklar ve daha derinlere taşınmış salon lideri + geçit arenaları eklendi. Kamera, mini harita ve MapStage aktör boyutları dinamik --cols /…",
    "highlights": [],
    "category": "world"
  },
  {
    "version": "v0.3",
    "date": "24.12.2026",
    "title": "Harita Faz 1: Magma / Boşluk Çarpışma Düzeltmesi & Sınır Netliği",
    "summary": "Tüm ~ kareleri (buz izi olsa bile) ve diğer tanımsız duvar kareleri tamamen geçirmez hâle getirildi; lav kenarına koyu bazalt kabuk + kor vurgusu, gökyüzü adası kenarlarına derinlik gölgesi ve ekstra lav kor parçacıkları eklendi.",
    "highlights": [],
    "category": "fix"
  },
  {
    "version": "v0.2",
    "date": "24.12.2026",
    "title": "Sezon Özeti Bölge Adı Yazım Düzeltmesi",
    "summary": ".season-region-kicker stilinden text-transform: uppercase kaldırılarak letter-spacing: 0.02em uygulandı; bölge adları artık Obsidian Crystal Mines gibi doğal yazımıyla görünüyor.",
    "highlights": [],
    "category": "fix"
  },
  {
    "version": "v0.1",
    "date": "24.12.2026",
    "title": "Harita Bossu Zaferi & Sezon Özeti Ekranı Yenilemesi",
    "summary": "Ekran, Pokémon RPG kimliğine uygun Bölge Zaferi & Rozet Töreni arayüzüne dönüştürüldü.",
    "highlights": [
      "6 resmi Gym Badge görseli (meadow-badge, tidal-badge, tectonic-badge, inferno-badge, astral-badge, apex-badge) oyuna eklendi.",
      "Ödüller, takım XP/seviye/evrim/hamle/PP değişimleri, yeni açılan bölge, ustalıklar ve kullanılan eşyaları yapılandıran seasonReport.ts ve birim testleri (seasonReport.…",
      "SeasonSummary.tsx ve SeasonSummary.css yenilenerek parlayan rozet madalyonu, X/6 rozet sayacı, yenilen lider etiketi, ganimet kartları, sprite/hamle ikonlu takım kartları, yeni…",
      "App.tsx içine seasonReport bağlantısı yapıldı."
    ],
    "category": "world"
  }
] as const

export function findChangelogByVersion(version: string): ChangelogEntry | undefined {
  return CHANGELOG_ENTRIES.find((entry) => entry.version === version)
}
