# Astral Thunderfall · Faz 3

## Çalıştırma

`npm ci` ve `npm run dev` komutlarından sonra [Astral Thunderfall](http://127.0.0.1:4173/sandbox.html) oynanabilir. `WASD` karakteri hareket ettirir. Sürükleme nişanı, tekerlek kamera uzaklığını ayarlar. `Boşluk` veya bir tıklama büyüyü başlatır. `R` harabeyi onarır. Ayarlardan ses, pozlama, parlama, sarsıntı ve yedi aşamanın her birinin süresi değiştirilebilir. [Yıldırım Mührü laboratuvarı](http://127.0.0.1:4173/) eski girişinde çalışır.

Varsayılan atış 6,16 saniyedir. Hazırlık 0,48 sn, şarj 1,42 sn, uçuş 0,52 sn, temas 0,31 sn, gerilim 0,91 sn, ana darbe 0,84 sn ve artçı evre 1,68 sn sürer. Mızrak ilk temasta taş gövdenin yerel koordinatına tutunur. Fizik impulsu, ana deşarjın başlangıcında uygulanır. Üç atış bağımsız zaman, tohum, hedef, elektrik geometrisi ve dünya ışığı taşır.

## Mimari kararlar

- **Fizik.** MIT lisanslı Three-AVBD büyük bağlı yapılarda WebGPU hesaplamasına elverişli. Referansın WebGL çizimine dinamik pozları almak için GPU geri okuması gerekiyor. Sandbox’ta Apache-2.0 lisanslı Rapier 0.19.3, 60 Hz’de çalışan WASM çözücüsü, kapsül karakter kontrolü, sahne sorguları, uyku ve temas kuvveti olaylarıyla kullanılıyor. Kulenin 283 taş gövdesini 667 sabit eklem bağlıyor. Yerel gerilim eklemleri kırıyor. Gövdeye uygulanan impuls, çarpışma ve uyku çözücüden geliyor. Taşlar sahnede kalıyor. Temas ve kırılma olayları toz ile taş sesini besliyor. [Three-AVBD karşılaştırması](https://github.com/sbobyn/three-avbd/blob/main/docs/USER_GUIDE.md) · [Rapier lisansı](https://github.com/dimforge/rapier.js/blob/master/LICENSE) · [Rapier eklemleri](https://rapier.rs/docs/user_guides/javascript/joints/)
- **Elektrik.** Birincil yolların düşük frekanslı omurgası tohumlu ve süreklidir. İkincil yolların doğum, büyüme, yeniden tutuşma ve sönme saatleri ayrıdır. Kavşaklar omurganın o karedeki gerçek örneklerinden çıkar. Kanal genişliği ve renk enerjisi evreyle değişir. Corona ile çekirdek aynı radyal profile sahip değildir. Zemin dalları arazi yüksekliğini takip eder. Gövdelerin temas verileri ek enerji yollarını tetikler.
- **Hacim.** Laboratuvarın raymarch ve optik sönüm kodu korunuyor. Varsayılan gündüz kadrajında tepe boşluğu düşen yıldırımın okunmasına ayrıldı. `?storm=1` bağımsız tohum ve yoğunluk evrimi olan bölgeleri açar. Hacim dünya ölçeğinde örnekleme, yoğunluk boyunca ışık sönümü ve hareketli iç elektrik ışıkları kullanır. Bu profil varsayılan performans koşusuna dahil edilmedi.
- **Renk ve derinlik.** Dünya geçişi lineer RGBA16F, derinlik, 4× MSAA ve dinamik PCF gölgeler kullanır. Opak yüzeyler elektrik ve tozu derinlik testiyle örter. Toz örnekleri arkadan öne sıralanır, kanal yayımı eklemeli birleşir. Eşik üstü enerji beş ölçekli aşağı ve yukarı filtrelenir. Birleşim, yerel pikselden enerji alır ve normalize filtrelerle çevreye dağıtır. Three.js Neutral ton eşleme, pozlama ve sRGB dönüşümü ekrana çıkışta uygulanır. Ayarlardan aynı sahnede tek ölçek ve kapalı mod seçilebilir.
- **Ses.** Web Audio olay saati şarj, uçuş, temas, gerilim, yıldırım, alçak frekanslı darbe ve artçı katmanları sırayla çalıştırır. Fizik sesleri temas kuvvetine bağlıdır. Ana ses ve kayıt çıkışı aynı miksten beslenir.

## Referans karşılaştırması

Small Magic’in güncel Patch yapısı görsel referans, yerel MIT etiketi teknik referans olarak kullanıldı. MIT etiketi v2.2.1 ve commit `5a8fc4bbdfa75313a2bbb36ab4ffc66a2df4c1a7`. Etiket tarayıcıda açıldı ve yerel Explosion yüklenme karesi alındı. Shader, çözücü bağlantısı ve ses akışı incelendi. MIT paketinde lisans nedeniyle dağıtılmayan büyücü modeli için beklenen `/people/wizard.glb` 404 yanıtı görüldü. Astral Thunderfall özgün sahne, karakter, geometri ve ses kullanır. Dağıtımda referans kaynak kodu, model, ses veya oyun kaydı yer almıyor. [Small Magic v2.2.1](https://github.com/alan313313/small-magic/tree/v2.2.1) · [Patch oyunu](https://patch.gg/play/blendi/small-magic) · [Zeus’s Spear gösterimi ve mekanikleri](https://smallmagic.gg/spells/zeus-spear/)

| Ölçüt | Small Magic Zeus’s Spear | Astral Thunderfall |
|---|---|---|
| Ölçek ve mekân | Geniş çayırlık, birden çok yapı ve daha yüksek dikey hareket | Tek kuzey geçidi, ön ve arka yamaçlar, bir fiziksel kule |
| Birikim ve hareket | Oyuncu tutma süresini seçer, karakter havalanır, mızrak halkalarla oluşur | Ayarlanabilir otomatik profil, karakter yerde ağırlık aktarır, mızrak parçacık ve kanallarla oluşur |
| Elektrik ve ışık | Uzun menzil, büyük deşarj, daha geniş çevresel tepki | Yakında ayrı çekirdek ve corona, ışık darbeleri, kuleden zemine ve temaslara giden ikincil yollar |
| Koreografi ve yıkım | Tutunmanın ardından geciken darbe, daha geniş yapısal ve zemin deformasyonu | Tutunma ve gerilim ayrı evreler, birincil impuls taş eklemlerini yerel olarak kırar |
| Son durum | Taşlar, ağaçlar ve zemin değişebilir | Düşen taşlar yerleşir ve kalır. Arazi geometrisi sabit |

Patch v2.10.4’te Sandbox açıldı, Zeus’s Spear 2 ile seçildi ve fareyle tam şarja yakın bir atış yapıldı. Karakterin şarj sırasında yaklaşık 16 m yükseldiği canlı oyunda gözlendi. Açılış kadrajları 1920 × 1080, üçüncü şahıs, patika, yakın mimari ve uzak dağ sırası üzerinden eşlendi. Canlı referans atışı araziye, Astral Thunderfall mızrağı ön duvara yöneldi. Referansın kamera yükselişi, daha ayrıntılı bitki örtüsü ve daha büyük yıkım alanı özellikle gerilim ve darbe evrelerinde kadraj farkını büyütüyor. Son durumun karşılaştırması için referansın resmi gösterimi de kullanıldı. Görsel eşdeğerlik doğrulanmadı. [Güncel oynanabilir sürüm](https://patch.gg/play/blendi/small-magic) · [Resmi Zeus’s Spear filmi](https://smallmagic.gg/spells/zeus-spear/)

## Doğrulama

Faz 3 kanıtları hem çalışma klasöründe hem inceleme paketinde `artifacts/phase3` altındadır. Önceki laboratuvar kanıtları pakette `evidence` altında korunuyor.

### Oynanış ve kalıcılık

- Öndeki duvara yapılan ilk atıştan sonra 65 taş yer değiştirdi, 116 bağlantı kırıldı ve 62 fizik teması kaydedildi. [Atışın aşamaları](artifacts/phase3/astral-stages.jpg)
- Bir ısınma atışından sonra on ardışık atış tamamlandı. On birinci darbenin sonunda 290 bağlantı kırılmış, 168 taş yerinden çıkmış ve 264 dinamik gövde yeniden uykuya geçmişti.
- Üç örtüşen atışın üç ışığı eşzamanlı olarak etkinleşti ve farklı dünya konumlarında ölçüldü. Dördüncü giriş kapasite doluyken reddedildi. Üç darbe sonunda 194 bağlantı kırıldı ve 104 taş yer değiştirdi. Taşlar daha sonraki kontrolde yerlerinde kaldı. İsabetten sonraki kontrolde 47 geometri ve 15 doku sabit kaldı. Harabeyi onarma, yürüme, kamera sürükleme, daha az sarsıntı ve 800 × 600 yeniden boyutlandırma kontrolleri geçti.
- Yıldırım Mührü laboratuvarının mevcut `npm test` koşusu görünür Chrome’da geçti. Laboratuvar HTML, CSS, sahne ve efekt kaynakları önceki teknik paketteki dosyalarla bayt düzeyinde aynı. [Laboratuvar regresyon ölçümleri](artifacts/phase3/legacy-regression.json)

### RTX 3060 performansı

Windows, görünür Chrome 158, NVIDIA 621.40 sürücüsü, ANGLE D3D11, 1920 × 1080, DPR 1, çok ölçekli HDR ve 4× MSAA. Kayıt ve ekran görüntüsü sırasında ölçüm alınmadı. Kare aralığı `requestAnimationFrame` zaman damgalarından, CPU süresi ana iş parçacığından, GPU süresi geçerli `EXT_disjoint_timer_query_webgl2` sonuçlarından geldi. Fizik satırı kare başına sabit adımların toplamını içerir.

| Ölçüm | 10 ardışık P50 / P95 / P99 | 3 örtüşen P50 / P95 / P99 |
|---|---:|---:|
| Kare aralığı, ms | 6,1 / 6,2 / 6,2 | 6,1 / 6,2 / 6,2 |
| CPU, ms | 1,0 / 3,6 / 4,6 | 1,1 / 4,6 / 5,9 |
| GPU, ms | 3,92 / 5,13 / 5,92 | 3,84 / 5,21 / 6,12 |
| Fizik, ms | 0 / 2,7 / 3,3 | 0 / 3,2 / 4,2 |
| Çizim çağrısı | 113 / 114 / 114 | 113 / 116 / 116 |
| Etkin taş gövdesi | 10 / 255 / 264 | 0 / 264 / 264 |

Kare örnekleri sırasıyla 10.172 ve 1.171, geçerli GPU örnekleri 7.372 ve 830. İki son koşunun P99 kare aralığı 60 FPS için 16,67 ms bütçesinin altında. Bu ölçüm varsayılan gündüz ayarına ve belirtilen donanıma ait. JavaScript veya WebGL hatası kaydedilmedi. Rapier’in WASM başlatıcısı tek bir eski parametre biçimi uyarısı yazıyor. [Ham 1080p ölçümleri](artifacts/phase3/measurements.json)

### HDR ve ses kontrolü

- Aynı darbe anında çok ölçekli, tek ölçekli ve kapalı parlama görüntülendi. Ayrı 640 × 360 sentetik sahnede yayıcı merkezinden 21 ve 33 piksel uzakta mavi kanal çok ölçeklide 71 ve 44, tek ölçek ve kapalıda 16 ve 16 ölçüldü. Opak engel eklendiğinde merkez arka plan değerine döndü. Düz alfa ve önceden çarpılmış alfa ile doğru kurulan eklemeli karışımlar aynı örnek rengi üretti. Dinamik gölgeyi kapatma testi 2.318 pikselde gözle görülür değişim verdi. [Aynı karede parlama karşılaştırması](artifacts/phase3/bloom-comparison.jpg)
- Tam sahne kaydı yaklaşık 8,2 saniye. VP9 görüntü ve Opus ses izlerinin son zaman damgaları 8,19 saniyede. Yedi evrenin ses çıktısı ölçüldü. Ana darbe tepe değeri 0,274, ilk temasın 0,157. Kayıt WebM, 1920 × 1080 ve tek ses izi. [Sesli gerçek zamanlı kayıt](artifacts/phase3/Astral-Thunderfall.webm)
