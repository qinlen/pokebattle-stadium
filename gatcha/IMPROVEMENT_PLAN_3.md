# PokéBattle Stadium — Genel iyileştirme planı

13 Aralık 2026 · [Önceki planın](IMPROVEMENT_PLAN_2.md) devamı · **18–23 tamamlandı · 21/21 madde**

Oyuncu **haritada sıradaki hedefini, savaşta hamlesinin beklenen sonucunu, menülerde hangi takımı düzenlediğini** ilk bakışta anlayabilsin. Mevcut haritalar, görseller, Pastel ve Cyber temaları, savaş dengesi ve eski kayıtlar korunsun.

| Sıra | Öncelik | Oyuncuya etkisi |
| --- | --- | --- |
| 18 · Kayıt ve geçişler | Kritik | Çıkış ve geri dönüşlerde ilerleme tutarlı kalır. |
| 19 · Tema | Yüksek | İki temada da eylemler, tehlikeler ve ödüller aynı şekilde okunur. |
| 20 · Menüler | Yüksek | Macera, arena ve genel ayarlar birbirinden kolayca ayırt edilir. |
| 21 · Harita HUD’u | Yüksek | Sıradaki rozet, geçit koşulu ve bölge bilgisi birlikte görünür. |
| 22 · Savaş HUD’u | Yüksek | Oyuncu sahayı kapatmadan hamleleri karşılaştırabilir. |
| 23 · İlerleme ve koleksiyon | Orta | Ödül ve yakalama sonrası kararlar daha az menü geçişi gerektirir. |

## 18 · Kayıt ve oyun modları

- [x] **Savaştan çıkış.** Üstteki “Harita” doğrudan ekran değiştiriyor. Alttaki “Haritaya Kaç” önce takım durumunu aktarıyor. Aktif savaşta ikisini aynı geri çekilme işlemine bağla. Biten savaşta sonucu ikinci kez uygulamadan haritaya dön.
- [x] **Serbest Arena’dan dönüş.** Haritadan giren oyuncuya “Maceraya dön”, ilk partner ekranından girene “Partner seçimine dön” göster. Arena takımı macera takımının üzerine yazılmasın.
- [x] **Yeni oyun.** Macera ve keşif ayrı saklanıyor. Onayda hangi ilerlemenin silineceğini belirt. Onaylanırsa keşif ve alınmış bölge ödüllerini de yeni macera için sıfırla. Ses ve tema tercihlerini koru.
- [x] **Kayıt güveni.** Otomatik kayıt hatası şu an sessiz geçiliyor. Yazma başarısızsa kalıcı ve kısa bir uyarı göster. Bozuk kayıtla boş başlangıcı ayır, okunamayan kaydın üzerine otomatik yazma.

#### Kabul ölçütü

Aynı savaş anından iki çıkış yolu da aynı can, PP, çanta ve konumla sonuçlanır. Yeniden yükleme ödülü çoğaltmaz. Yeni oyun iptal edilince keşif dahil hiçbir ilerleme değişmez. Bu senaryolar kopya kayıtla denenir.

## 19 · Görsel kimlik ve tema

Mevcut resimli harita ve arena ön planda kalsın. İlk uygulama örneği olarak bölge başlığı, takım kartı ve bir hamle kartını iki temada yan yana değerlendir. Ardından aynı kuralları diğer panellere taşı.

| Öğe | Pastel | Cyber | Ortak kural |
| --- | --- | --- | --- |
| Panel | Kırık beyaz, ince mavi-gri sınır | Koyu lacivert, açık mavi-gri sınır | İç içe kartlar yerine boşluk ve ayırıcı kullan. |
| Ana eylem | Koyu turkuaz | Açık turkuaz | Her bölümde bir eyleme öncelik ver. |
| Ödül ve rozet | Koyu kehribar | Altın | Ödülü simge ve miktarla göster. |
| Riskli işlem | Koyu kırmızı | Açık mercan | Etiketi açık yaz, yalnızca renge güvenme. |

- [x] Harita yan panelleri, PC kutusu ve açılır listelerde sabit renkleri mevcut tema değişkenlerine bağla. Tür renklerini tür ve hamle bilgisinde tut.
- [x] Küçük yazıyla verilen PP, süre ve ödül miktarını büyüt. Başlık, karar bilgisi ve açıklama için üç belirgin metin düzeyi kullan. Uzun adlar için ikinci satıra yer ayır.
- [x] Tema seçimini yeniden açılışta hatırla. Oyundaki gündüz/gece döngüsü ile arayüz temasını ayrı tut.

#### Kabul ölçütü

İki temada da seçili, pasif, odaklanmış ve tehlikeli işlemler ayırt edilir. Cyber açıkken gündüz ve gece önizlemeleri okunur. Tema değişikliği oyun saatini veya karşılaşma oranlarını etkilemez.

## 20 · Menü düzeni ve gezinme

Kayıtlı oyuncunun doğrudan haritaya, yeni oyuncunun partner seçimine geçişini koru. Mevcut menüleri oyuncunun yapmak istediği işe göre grupla.

| Giriş | İçerik |
| --- | --- |
| Macera üst çubuğu | Eğitmen ve altın, Pokédex, Çanta, PC Kutusu, Menü |
| Menü | Serbest Arena, Rehber, Ayarlar ve ayrı bir bölümde “Yeni oyun” |
| Ayarlar | Tema, ses, efekt kalitesi ve mevcut erişilebilirlik tercihleri |
| Arena hazırlığı | Rakip, zorluk, klasik veya taktik savaş, takım seçimi, Gacha ve Gauntlet |

- [x] Dişli simgesi haritada ve savaşta aynı ayarları açsın. Arena takım seçimini “Arena hazırlığı” etiketiyle ayır. Savaşta sesi tek dokunuşla kapatma imkânını koru.
- [x] Küçük ekranda sık kullanılan işlemlerin kısa Türkçe etiketlerini koru. “Bot · Easy”, “Skill Shard” ve “Evo Crystal” gibi metinleri rehberde, çantada ve ödüllerde tutarlı Türkçe karşılıklarla göster. Özel adları koru.
- [x] Geri veya Esc yalnızca en üstteki pencereyi kapatsın. Önceki seçim, kaydırma konumu ve klavye odağı geri gelsin. Menü açıkken harita ve savaş kısayolları çalışmasın.

#### Kabul ölçütü

Harita ve savaştan ayarlara en fazla iki seçimle ulaşılır. Pokédex’te ayrıntıdan geri dönünce arama ve filtreler korunur. Dokunmatik ekranda hiçbir temel bilgi fareyle üzerine gelmeyi gerektirmez.

## 21 · Harita HUD’u ve bölge akışı

- [x] **Üst şeritte** bölge adı, vahşi seviye aralığı, oyun saati ve rozet ilerlemesini koru. Kilitli bölgenin yanında gereken rozeti ve lideri göster. Geçitteki açıklama ile bölge listesi aynı koşulu kullansın.
- [x] **Yan panelde** takım özeti görünür kalsın. Eğitmenler, görülme oranları ve keşfi “Bölge” altında grupla. Dar ekranda “Takım” çekmecesini koru, “Eğitmenler” çekmecesini “Bölge” olarak yeniden adlandır.
- [x] **Sıradaki hedefi** mevcut alt şeritte, geçici bildirimler kapandığında göster. Verdant Meadow’da önce “Sylvan’ı yen · Meadow Badge”, rozet kazanıldığında “Geçit açıldı” yaz. Son rozetten sonra yolun tamamlandığını belirt.
- [x] **Haritada** boşta duran “Yakında etkileşim yok · İncele” etiketini gizle. Etkileşim mümkün olduğunda ilgili eylemi göster. Gündüz/gece listesinde şu anki dönem ile incelenen dönemi açıkça ayır.

#### Kabul ölçütü

Oyuncu kilitli geçide yürümeden koşulu öğrenir. Keşif sırasında karakterin önü açık kalır. Gece listesini incelemek saati değiştirmez. Yeni hedef satırı haritanın kullanılabilir alanını küçültmez.

## 22 · Savaş HUD’u ve hamle seçimi

| Konum | Her tur görünür | Gerektiğinde açılır |
| --- | --- | --- |
| Üst | İki tarafın adı, seviye, can, kalkan, tur ve süre | Eşya, ayrıntılı statlar, durum açıklamaları |
| Saha | İki Pokémon ve aktif etkiler | Kısa olay bildirimleri |
| Alt | Duruş, tahmini sıra, dört hamle ve geçerli savaş eylemleri | Hamle ayrıntısı ve uyanış önizlemesi |
| Yan | Takım özeti, son önemli olay | Tam günlük ve filtreler |

- [x] İlk savaş ipuçlarını oyuncunun Pokémon’unu örten kutudan çıkar. İlgili kontrolün yanında tek kısa ipucu göster. Tüm açıklamalar rehberden tekrar açılabilsin.
- [x] Kartlarda ad, tür, PP ve tahmini hasar veya durum etkisini aynı hizaya getir. Uzun hamle adlarında sonuç satırı yer değiştirmesin. Mevcut dar ekran düzeninde açıklama gizlendiğinde durum hamlesinin etkisi görünür kalsın.
- [x] Kalkan kırılması, rezonans ve Mega süresini ilgili tarafın yanında göster. Aynı bilgiyi birden fazla yerde tekrarlama. “Maçı sıfırla” işlemini sık kullanılan savaş eylemlerinden ayır.

#### Kabul ölçütü

İlk turda iki Pokémon da görünür. Telefonda dört hamle, kalan PP ve beklenen sonuç kaydırmadan okunur. Klasik ve taktik modlarda yalnızca o modda kullanılabilen kontroller görünür.

## 23 · Ödüller, keşif ve koleksiyon

- [x] **Lider kartında** ilk zaferin rozet, altın, iki beceri parçası ve bir evrim kristali ödülünü birlikte göster. Rövanşta yalnızca tekrar kazanılabilenleri göster. Önizleme ve sonuç aynı ödül hesabını kullansın.
- [x] **Yakalama sonucunda** IV, Shiny ve takım veya PC bilgisini öne çıkar. Aynı türden başka birey varsa “Karşılaştır” kısayolu sun. Mevcut karşılaştırma ekranında yeni yakalanan birey seçili gelsin. Geri dönüşte harita konumunu koru.
- [x] **Keşif ödülünü** ziyaret edilen karelerin gerçek sayısına bağla. Şu an yuvarlanan yüzde ödülü de tetikliyor. Son yürünebilir kareye kadar en çok %99 göster, kristali yalnızca bir kez ver.
- [x] **Gelişim ekranında** mevcut evrim ve beceri bilgilerini koru. Pasif düğmenin yanında eksik seviye veya kaynak miktarını yaz. Oyuncu neyin eksik olduğunu çantayı açmadan görebilsin.

#### Kabul ölçütü

İlk zafer ve rövanşta önizleme gerçek kazançla eşleşir. Dolu takımla yakalanan birey PC’den karşılaştırılabilir. Son kareden önce keşif ödülü verilmez, bölgeye dönünce tekrar verilmez.

## Uygulama ve kontrol sırası

Kayıt ve geçişlerden başlayarak 18–23 sırasıyla uygulandı. Chrome kontrollerinde ayrı bir tarayıcı profili ve test kayıtları kullanıldı.

- **Masaüstü 1366×768** — Harita → lider savaşı → sonuç → geçit. Fare ve klavyeyle geri dönüşü kontrol et.
- **Tablet 1024×768** — Takım → inceleme → geri, gündüz/gece listeleri ve uzun hamle adlarını kontrol et.
- **Telefon 390×844 ve 320×568** — Çanta → yakalama → PC → karşılaştırma. Dar ekranda taşma, dokunma hedefleri ve savaş alanını kontrol et.

## Doğrulama sonuçları

- **18** — Aynı savaş turunun ardından her iki çıkışta can 17, ilk hamle 39 PP kaldı. Çanta ve konum eşleşti. İki arena dönüşü, iptal, onaylı sıfırlama, okunamayan kayıt ve depolama hatası denendi.
- **19–20** — Pastel ve Cyber ekranları karşılaştırıldı. Yenileme ve yeni oyun sonrasında tema korundu. Esc önce ayarları kapattı, odak açan düğmeye döndü. Tarayıcının geri tuşu menüyü kapattı. Pokédex araması ayrıntıdan dönüşte korundu.
- **21** — Rozet öncesi kilit, rozet sonrası geçiş, son bölge hedefi ve oyun saatinden bağımsız gece önizlemesi doğrulandı.
- **22** — 1366×768, 1024×768, 390×844 ve 320×568 Chrome görünümlerinde hamlelerin konumları ölçüldü. İki Pokémon ile dört hamle aynı ekrana sığdı. Klasik mod, taktik tur, günlük filtreleri ve maç sıfırlama denendi.
- **23** — Sylvan ilk zaferde 650 altın, rozet, 2 Beceri Parçası ve 1 Evrim Kristali verdi. Rövanşta 130 altın ve XP alındı. Dolu takımla yakalanan birey PC’den karşılaştırıldı. Eksik seviye ve kaynaklar gösterildi. Keşif %99’dan %100’e geçti, yeniden yüklemede ikinci kristal verilmedi.

Keşif hesabı başlangıçtan yürüyerek erişilen kareleri sayar. Eğitmenlerin durduğu kareler, bölge değiştiren geçitler ve yalnızca kapalı bir geçidin üzerinden ulaşılabilen kareler dışarıda bırakıldı. Aynı türden birden fazla birey varsa yakalama kısayolu yeni bireyi ve diğerleri arasından en yüksek IV toplamına sahip olanı seçer.

TypeScript ve ESLint geçti. Vitest 16 dosyada 213 testi geçti. Üretim derlemesi tamamlandı. Vite, Pokédex veri paketinin 700 kB uyarı sınırını aştığını bildirdi. Telefon ve tablet kontrolleri Chrome pencere boyutlarıyla yapıldı.
