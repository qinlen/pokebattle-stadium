# PokéBattle Stadium — Görsel varlık, VFX ve performans planı

29.12.2026 · Planlama aşaması · İncelenen son günlük kaydı v0.84

**İlk hedef**, kıyıdan çayıra dönerken oyuncunun kontrolü ne zaman geri aldığını ölçmek ve geçişteki en uzun duraklamayı azaltmak. **İlk görsel hedef**, Ember ile Flamethrower’ı isimleri gizliyken bile hareketlerinden ayırt edilebilir hâle getirmek.

## Kararları etkileyen bulgular

| İncelenen alan | Yerel sonuç | Plana etkisi |
| --- | --- | --- |
| Savaş görselleri | `public/sprites/partner` içinde 4.748 GIF toplam 353,98 MiB, 4.748 PNG toplam 4,74 MiB | Bunlar disk boyutları. Bir savaşta gerçekten istenen dosyaları ve ilk görüntünün süresini ölç. |
| Harita ve efekt dokuları | `src/assets/maps` altında 36 dosya 13,86 MiB, `src/assets/vfx` altında 7 dosya 3,02 MiB | `wayfarer.webp` tek başına 4000 × 960 piksel. Dört bayt/piksel hesabıyla açılmış tek kopyası yaklaşık 14,65 MiB. Gerçek bellek kullanımını tarayıcıda ayrıca ölç. |
| Savaş efektleri | `fullMoves.json` içindeki 762 hamlenin 761’i 57 grupta açıkça eşleşiyor. Struggle genel fiziksel saldırı çizimini kullanıyor. Bazı hamlelerin özel çizim yolu da var. | Önce benzer görünen hamleleri farklılaştır. Grup sayısı benzersiz animasyon sayısını göstermiyor. |
| Önceki performans kaydı | [v0.80 ölçümünde](DEVLOG.md#v080--tabletharita-akıcılığı-fps-sayacı-ve-boosted-arayüz-düzeltmeleri-29122026) yürüyüşte p95 30,3 ms, geçişte 84,8 ms. Geçiş 1.533 ms, soğuk açılış 3.009 ms. | Tarihsel Chrome emülasyonu. v0.82–v0.84 değişikliklerinden sonra aynı koşullarda yeniden ölç. |

## 1 · Öncelikli — Güncel ölçüm ve bölge geçişi

1. Yerel üretim paketinde ayrı misafir kaydı kullan. Chrome’da 1334 × 670, piksel oranı 1,75, dokunmatik giriş ve 3 kat CPU yavaşlatma ile eski koşulu tekrarla. Masaüstünü 1440 × 900’de yavaşlatmadan ayrı ölç. Fiziksel tablet sonucu varsa ayrı satırda göster.
2. **Açılışta** boş ve dolu önbelleği ayır. Sayfa başlangıcından ilk yürüyüş girdisinin işlendiği ana kadar geçen süreyi, indirilen baytı, görsel çözme süresini ve en uzun ana iş parçacığı görevini kaydet. Sunucu beklemesini ayrı göster.
3. **Yürüyüşte** Azure Coast (6,3) noktasından 6 × 850 ms dokunmatik rota kullan. En az dört farklı karoya girildiğini doğrula. **Geçişte** (3,2) noktasından Verdant Meadow’a dön. Geçide girişten ilk hareket ve eksiksiz zemin çizimine kadar iki ayrı süre tut. İlk geçişi ve dönüşü ayır. Rastgele savaş açılan koşuyu geçiş hesabına katma.
4. `MapStage.tsx` içindeki geçit hazırlığını, `MapWater.tsx` içindeki `warmLandscape` çağrısını ve `TileGround.tsx` çizimini aynı zaman çizelgesinde karşılaştır. Hedef bölge önceden hazırlanıyor. Geçitte kalan iş zemin veya su ise mevcut hazırlığın başlama anını ayarla. Yük tarayıcı yerleşimindeyse aynı karede eklenen dekorları incele. Her denemede tek nedeni ele al.

**Önerilen kabul hedefi** — Aynı cihazda önce ve sonra dönüşümlü üçer koşunun ortanca sonuçlarını karşılaştır. p95, karelerin %95’inin altında kaldığı süredir. Geçiş p95’i 50 ms üzerindeyse en az %20 düşür, altındaysa 50 ms sınırını koru. Kontrolün geri gelme süresi uzamasın. Yürüyüşte p95 ≤ 33,3 ms ve 50 ms’yi aşan kare oranı ≤ %2 hedefle. Kapıda bekleme, boş zemin, su dikişi veya geciken ilk adım kabul edilmez.

## 2 · Öncelikli — İlk açılış ve savaşa girişte görsel yükü

- **Harita atlasları.** `wayfarer.webp`, `landmarks.webp`, `botany.webp` ve `atmosphere.webp` için ilk kullanım anını, aktarılan baytı ve çözme süresini karşılaştır. İlk ekranda kullanılmayan bir atlas açılışı yavaşlatıyorsa yüklemeyi ilgili sahnenin hazırlığına taşı. Atlası bölmeyi ancak tek parçada ölçülmüş bir bellek veya çözme maliyeti varsa dene.
- **Takım görselleri.** `App.tsx` içindeki iki takımı önceden yükleyen akışta ve vahşi karşılaşmada ilk iki aktif görseli ayrı izle. Yedekler ilk çifti geciktiriyorsa aktif çifte öncelik ver. Hemen takım değiştirerek yedeklerin de zamanında hazır olduğunu doğrula. `PokemonSprite.tsx` ve `spriteLoader.ts` içindeki GIF → PNG → sabit görsel sırasını, Shiny ve ön/arka yön ayrımını koru.
- **İlk efekt.** `vfx/materials.ts` içinde beş atlas oluşturuluyor, `particlesReady` iki atlası bekliyor. İlk kullanımda eksik kare görülürse yalnızca o efektin ihtiyaç duyduğu dokuyu sahne hazırlanırken çöz. İlk ve ikinci kullanımın görüntüsünü karşılaştır.

**Kabul** — Ölçümde yavaş çıkan açılış veya ilk savaş süresinde en az %15 iyileşme hedefle. Sıcak açılış ve ilk değişim gerilemesin. Normal, Shiny, farklı form, azaltılmış hareket ve başarısız GIF isteğinde doğru görsel açılsın. Kurulu önbellekten güncellemede eski dosya yolları ve kayıtlar çalışsın. Kazanç yoksa dosya dönüşümü veya yükleme değişikliğini tutma.

## 3 · Yüksek — Savaşta hamle kimliği ve temas

İlk denemeyi `move-ranged-effects.ts` içindeki aynı `inferno` çizimini paylaşan iki hamleyle sınırla. `MoveEffect.tsx` içindeki mevcut parçacık havuzunu ve `contactAt` olayını kullan. İlk çift görsel ve performans kontrolünü geçince sıradaki aileye ilerle.

| Sıra | Hamleler | Oyuncunun göreceği fark |
| --- | --- | --- |
| 1 | Ember / Flamethrower | Ember kısa bir kor kümesi olarak ayrılsın ve hedefte küçük kıvılcımlar bıraksın. Flamethrower kesintisiz, dar çekirdekli bir alev akışı oluştursun ve hedefin kenarlarında iki yana açılsın. |
| 2 | Water Gun / Hydro Pump | İlki ince bir su çizgisi ve küçük sıçrama, ikincisi basınçlı gövde ve hedefin iki yanına dağılan köpük oluştursun. |
| 3 | Scratch / Dragon Claw | Kısa paralel çizikler ile hedefin çevresini izleyen geniş kavisler ayrışsın. İzler hedefin boyuna ve saldırı yönüne uysun. |
| 4 | İyileştirme, güçlendirme, zayıflatma | Toparlanan ışık, yükselen çizgiler ve aşağı çöken izlerle sonucu anlat. Etki doğru tarafın üzerinde kalsın. |

**Kabul** — Hazırlık, temas ve sönme karelerini iki yönde, 1–3. hamle seviyelerinde ve evrim sonrası karşılaştır. İsabetsiz veya bağışıklıkla engellenen saldırı hedefte hasar parlaması üretmesin. Standart temas 420 ms, Overheat teması 575 ms ve artçı efekt penceresi 1.500 ms olarak korunsun. Temastan sonraki eyleme kadar geçen süreyi de ölç. Rakibin saldırısı gecikmesin. Focus Blast, Dragon Pulse ve Dragon Dance’in özel akışlarını koru.

## 4 · Yüksek — Altı bölgenin çizimleri ve çevre efektleri

[Mevcut altı bölge](devlog-assets/v0.83/haritalar.webp) ve [savaş sahnesi](devlog-assets/v0.84/savas-pastel.png) görsel referans olsun. İlk denemeyi kıyıda yap. Yeni çizimleri aynı kamera ölçeğinde mevcut renk, kenar, ışık ve gölgeyle karşılaştır. Tekrar eden desenleri mevcut atlas hücrelerinde çeşitlendir.

| Bölge | Görsel varlık çalışması | Hareket ve temas |
| --- | --- | --- |
| Çayır | Yol ve çim birleşiminde seyrek ot kümeleri, çiçeklerde yön çeşitliliği | Oyuncu veya yoldaş geçince yakındaki otlar geçiş yönüne yatıp toparlansın. |
| Kıyı | İskele ayaklarında su çizgisi, ıslak ahşap ve kum geçişi | Köpük iskeleye otursun, şamandıra halkası ısırma işaretini örtmesin. |
| Maden | Kristallerde farklı kırık yüzeyler, ray altında temas gölgesi | Işık yalnızca kristal yüzeyinde gezinsin, yürünebilir yol net kalsın. |
| Kaldera | Lav ile koyu kaya arasında soğumuş kabuk, köprü ucunda is izi | Korlar çatlaklardan yükselsin, köprüye taşan ışık karakteri örtmesin. |
| Harabeler | Kırık sütun dipleri ve döşeme kenarlarında aşınma | Sis adalar arasındaki boşlukta kalsın, rünlerin ışığı taş yüzeye otursun. |
| Zirve | Açık renk basamakların kenarları ve portal kaidesi belirginleşsin | Mavi alev ile portalın dönüşü ayrı ritimlerde okunsun. |

**Kabul** — `BiomeDecor.tsx`, `TileGround.tsx`, `MapWater.tsx` ve `Atmosphere.tsx` üzerinde yalnızca ilgili katmanı değiştir. Gündüz ve gece, yürüyüş ve genel görünümde altı bölgeyi kontrol et. Ekran dışındaki dekor sürekli çizilmesin. Çarpışma, yol, geçit, toplama alanları ve kamera konumu değişmesin.

## 5 · Orta — Yakalama, çağırma ve evrim

- **Poké Ball.** Savaşa giriş, takım değişimi ve bayılmada ışık topun beyaz merkezine bağlansın. Yakalamada kapanan ışık ve kaçışta dışa açılan iz, renk kapalıyken de ayrı okunabilsin.
- **Çağırma.** 1–5 yıldızı yan yana kontrol et. Üç yıldızın kendine özgü açılış izi olsun. Dört ve beş yıldızda ışık çemberi karakterin arkasında kalsın. Shiny işareti nadirlik ışığıyla karışmasın. Tekli, toplu ve atlanan çağrıda aynı sonuç sırası korunsun.
- **Evrim.** Önceki ve sonraki silueti aynı ayak noktasına hizala. Parlama çekildiğinde yeni form, Shiny durumu ve sonuç metni birlikte okunabilsin.

**Kabul** — `BattlePresence.tsx`, `vfx/capture.ts`, `SummonReveal.tsx` ve `evolutionEffect.ts` için normal ve azaltılmış hareketi karşılaştır. Atla, kapat ve yeniden aç akışlarında eski efekt veya çalışan çizim döngüsü kalmasın. Olasılıklar, ödüller, süreler ve oyun kayıtları korunur.

## Her aşamada doğrulama

- **Kalite** — Mevcut Düşük, Orta ve Yüksek ayarlarını kullan. Düşük ayarda ikincil parçacıklar seyrekleşebilir. Temas, hedef, durum ve sonuç işaretleri her ayarda görünür kalsın. Azaltılmış harekette hızlı flaş ve sarsıntı olmasın.
- **Performans** — Aynı sahne, kalite, rota ve cihazda p50, p95, en uzun kare ve 50 ms üzeri kare oranını kaydet. Yeni görselin p95 maliyeti %5’ten fazla artarsa yaygınlaştırmadan önce kaynağını bul. On harita–savaş dönüşünde açık canvas ve çalışan animasyon sayısının sürekli artmadığını kontrol et.
- **Görsel kanıt** — Pastel ve Cyber temalarında masaüstü, 360 × 740 telefon ve yatay tablet görüntülerini karşılaştır. Arka plandan dönüş ve ekran yönü değişiminde kaybolan katman olmasın. Değişen sahnenin gerçek önce/sonra görüntülerini ve ölçümlerini ilgili günlük kaydına ekle.
- **Kapsam** — React, TypeScript, Vite ve mevcut çizim altyapısı korunur. İlgili değişiklik için önce dar kapsamlı testleri çalıştır. Görsel yüklemede `sprite-fallback-check.mjs` ve `sprite-retry-check.mjs`, efektlerde `vfx-check.mjs` ve `vfx-gallery.mjs` başlangıç noktalarıdır. Gerçek oyun akışıyla son kontrolü yap.
