# Yıldırım Mührü · Teknik uygulama raporu

[Laboratuvarı aç](http://127.0.0.1:4173/). Boşluk tuşuna veya **Yükle ve bırak** düğmesine basılı tutup bırakın. **Laboratuvar** panelinde hedef, tohum, görüntü modu, kamera ve kaliteyi seçebilirsiniz. **+1 kare** bir 120 Hz simülasyon adımıdır. İsteğe bağlı EmberGen atlası ayrı panelden yüklenir.

## 1. Small Magic’ten çıkarılan teknikler

MIT lisanslı `v2.2.1` aynasında 14 uygulama dosyası ve dört tarayıcı aracı incelendi. Yıldırımın büyük dönüşlerini tohumla sabit tutmak hareketin okunmasını sağlıyor. İnce elektrik dalları o yolun üzerinde değişebiliyor. Dünya koordinatlarından örneklenen yoğunluk, ateş ve tornado hacmini kamerayla tutarlı kılıyor. Rün yazımı, ışıma, kamera vurgusu ve fizik olayları farklı zaman zarflarında çalışıyor. Kırılan bağlantıların toz üretimini tetiklemesi, görselin fizik temasına bağlanmasının önemli bir örneği. Sürüm, lisans ve dosya düzeyindeki ayrıntılar kaynak araştırmasında yer alıyor. [Kaynak araştırması](docs/vfx/SMALL_MAGIC_RESEARCH.md) · [MIT ayna etiketi](https://github.com/alan313313/small-magic/tree/v2.2.1) · [Patch fizik incelemesi](https://patch.gg/blog/threejs-destructible-buildings)

## 2. Uygulanan mimari

Mevcut Three.js/WebGL2 ve GLSL yapısı üzerinde çalıştım. Yıldırım Mührü’nün şarj süresi, salım ve temas zamanları, kontrolleri, varsayılan perspektif kadrajı ve EmberGen API’si genişletmenin temelini oluşturdu. Salım anındaki hedef sorgusu ve bir defalık temas olayı, görsel motoru sahne fiziğinden ayırıyor. Gerçek zaman, sabit 120 Hz adımlarla ilerliyor. Tohum ile faz sabitken görüntü yeniden üretilebiliyor.

Bulut, değişen yoğunluk ve iç elektrik ışığıyla raymarch üzerinden çiziliyor. FBM, domain warp ve XZ curl alanı havaya, toza ve kor izlerine farklı hareketler veriyor. Dünya uzayındaki tüpler, bağlı dallar, yazılan rünler, yerel ışık, sahne derinliğine bağlı yumuşak parçacıklar ve kırılma aynı atış olayını izliyor. Half-float kompozisyon parlak çekirdeği taşır ve yalnızca eşik üstü enerjiye sınırlı bloom uygular. Düşük/orta/yüksek kademeler ışın adımlarını, parçacık sayısını ve bloom hedefini ayarlar. Havuz sönümlenen atışları yeniden kullanır. Sahne kapanınca çizim hedefleri ve GPU kaynakları bırakılır. [Mimari](docs/vfx/PROCEDURAL_VFX_ARCHITECTURE.md) · [Shader teknikleri](docs/vfx/SHADER_TECHNIQUES.md)

## 3. Dosyalar

| Değişiklik | Dosyalar |
| --- | --- |
| Yeni motor parçaları | `vfx/advanced.js`, `vfx/pipeline.js` |
| Mevcut efektlerin genişletilmesi | `vfx/lightning.js`, `vfx/primitives.js`, `vfx/composite.js` |
| Laboratuvar arayüzü ve sahne | `index.html`, `lab.css`, `lab/main.js`, `lab/scene.js` |
| Tarayıcı ve görsel test | `tests/browser.mjs` |
| Kalıcı çalışma kuralları | `AGENTS.md`, `docs/vfx/SMALL_MAGIC_RESEARCH.md`, `docs/vfx/PROCEDURAL_VFX_ARCHITECTURE.md`, `docs/vfx/SHADER_TECHNIQUES.md`, `docs/vfx/VFX_QUALITY_STANDARD.md`, `docs/vfx/VFX_TESTING_GUIDE.md` |
| Uygulama raporu | `RAPOR.md` |

## 4. Görsel iyileştirme turları

1. İlk tarayıcı karesinde bulut tek bir yassı kütle gibi görünüyordu. Yoğunluğu birbirinin önüne geçen hareketli loblarla biçimlendirdim ve iç ışığı ana atışa bağladım.
2. Büyük karede elektrik kabuğunun sert bir sınırı vardı. Tüp kesitini incelttim, corona alfa değerini yüzeye bakış açısına göre yumuşattım, kompozisyona kenar filtresi ekledim ve arka planın keskin ufuk çizgisini düzelttim.
3. Temas kuvvetli, sönüm karesi fazla boştu. Gecikmeli zemin arkları, daha sıcak kor izleri ve kısa temas ışığı atımları ekledim. Böylece ana kanal söndükten sonra enerji ve moloz hareketi bir süre daha görülebiliyor.

## 5. Ölçülen performans

Ölçüm görünür Chrome 158.0.8127.108, RTX 3060, ANGLE/Direct3D 11, 1920 × 1080 çizim tamponu, sabit yüksek kalite ve etkin HDR ile yapıldı. Temel görünüm bir, gelişmiş görünüm üç tam yüklü atış boyunca örneklendi. A/B görünümü aynı sahneyi ve ortak ark geometrisini kullanır. Temel modda hacim, kıvılcım şeritleri ve HDR kompozisyon kapalıdır.

| Gelişmiş görünüm | Kare | Medyan kare aralığı | P95 / P99 kare aralığı | P95 CPU hazırlık ve gönderim | En çok çizim çağrısı |
| --- | ---: | ---: | ---: | ---: | ---: |
| Boş sahne | 215 | 6,1 ms | 6,1 / 6,2 ms | 0,7 ms | 32 |
| Yüklenme | 720 | 6,1 ms | 6,2 / 6,2 ms | 1,1 ms | 38 |
| Salım | 162 | 6,1 ms | 6,1 / 6,2 ms | 1,2 ms | 36 |
| Temas | 231 | 6,1 ms | 6,2 / 6,2 ms | 1,8 ms | 40 |
| Sönüm | 819 | 6,1 ms | 6,2 / 6,2 ms | 1,7 ms | 40 |

Gelişmiş görünümün 1.932 etkin karesinin hiçbirinde 16,67 ms bütçesi aşılmadı. Temel görünümün temas aşamasında P95 kare aralığı 6,2 ms, en yüksek çizim çağrısı 36 idi. Kare aralığı tarayıcının `requestAnimationFrame` çağrıları arasındaki süredir. CPU sütunu çizim komutlarının gönderilmesine kadar ölçülür. Görsel yakalama ve video kaydı performans örneklemesinden ayrı çalıştı. [Ham ölçüm verileri](C:/Users/ctnsl/.codex/visualizations/2026/12/07/01a25194-0d02-7352-9395-4cd63189ba1e/ileri-vfx/son/performans.json)

## 6. Bilinen sınırlar

Ölçüm bu masaüstü düzeneğindeki sıcak oturumu kapsıyor. İlk shader derleme gecikmesi, doğrudan GPU zaman sorgusu, başka fiziksel cihazlar ve diğer tarayıcılar ayrıca ölçülmedi. 420 × 820 görünüm yerel Chrome’da kontrol edildi. Derinlikli yumuşatma perspektif kamerayı ve standart WebGL derinliğini baz alır. Laboratuvarın taş fiziği tek sekmeli analitik hareket kullanır. Karmaşık çarpışma ve yapı yıkımı için oyun fizik motoru temas olayına bağlanabilir. HDR float hedefi olmayan yol 8 bit çalışır ve bloom kapanır. Dışarıdaki bir oyun sistemine entegrasyon ve gerçek bir EmberGen üretim atlası bu çalışma klasöründe mevcut değildi.

## 7. Test sonuçları ve görüntüler

- **Giriş ve oynatma.** Fare ve klavye ile tutma/bırakma, iptal, yeniden başlatma, otomatik tekrar, duraklatma, tek adım, zaman kaydırıcısı, iki hedef, kamera sıfırlama ve PNG indirme geçti.
- **Piksel doğrulaması.** Sabit tohum ve sabit faz aynı tuvali üretti. Yük, ortam ışığı, kırılma, A/B görünümü ve atlas çıktısı WebGL piksellerini değiştirdi. Test için üretilen geçerli RGBA atlası oynatıldı, geçersiz ızgara reddedildi.
- **Zaman ve kaynaklar.** 30, 60 ve 144 Hz giriş örneklerinde bir saniye 120 adım üretti. Kalite yöneticisinin düşürme ve toparlanma eşikleri geçti. Üç atışın ardından etkin slot sayısı sıfırdı. Geometri/doku sayaçları 40/7’de sabit kaldı. İki slotlu bağımsız havuz iki temas olayı üretip 18 geometriyi serbest bıraktı. Ayrı kapanış kontrolünde sahne geometrileri sıfıra indi. Kalan tek sayaç Three.js’in kendi `dfgLUT` dokusuydu.
- **Uyumluluk ve inceleme.** Headless ek kontrolde HDR uzantısı kapatılarak 8 bit geçişte temas görüntüsü üretildi. Tam koşuda tarayıcı, shader ve ağ hatası kaydedilmedi. Gerçek tarayıcıdan alınan yedi aşama, mobil salım ve WebM’den çözülen altı zaman noktası görsel olarak incelendi. [Yedi aşama](C:/Users/ctnsl/.codex/visualizations/2026/12/07/01a25194-0d02-7352-9395-4cd63189ba1e/ileri-vfx/son/yedi-asama.jpg) · [Temel/gelişmiş karşılaştırması](C:/Users/ctnsl/.codex/visualizations/2026/12/07/01a25194-0d02-7352-9395-4cd63189ba1e/ileri-vfx/son/temel-gelismis.jpg) · [WebM kayıt](C:/Users/ctnsl/.codex/visualizations/2026/12/07/01a25194-0d02-7352-9395-4cd63189ba1e/ileri-vfx/son/yildirim-muhru.webm)

Testi yeniden çalıştırmak için [VFX test kılavuzunu](docs/vfx/VFX_TESTING_GUIDE.md) kullanın.

## 8. Sonraki geliştirme aşaması

Ana oyun kodu eklendiğinde Yıldırım Mührü’nün temas sözleşmesini mevcut hedefleme, hasar ve fizik API’lerine bağlayın. İlk üretim kontrolü hareketli hedef, boşa atış, görüşü örten geometri ve birkaç eşzamanlı atış içersin. Aynı testte mevcut oyunun kamera ve oynanış zamanlaması ölçülebilir. Bu bağlantı doğrulandıktan sonra aynı parçacık, hacim ve zemin bileşenlerinin ikinci bir büyüde kullanılabilirliği sınanabilir.
