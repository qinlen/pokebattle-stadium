# Yıldırım Mührü · Görsel revizyon

[Nötr taş avluda, Referans kalitesinde aç](http://127.0.0.1:4173/?scene=neutral&quality=reference). **Boşluk** tuşunu tutup bırakın veya **Oynat** düğmesini kullanın. **Laboratuvar** panelinden Harabe sahnesine dönebilir, pozlamayı ve kaliteyi değiştirebilirsiniz.

## Canlı referans ile kaynak kodu

Yayımlanmış Small Magic v2.10.4’te Sandbox’a girip Zeus’s Spear’ı klavye ve fareyle attım. Resmî gösteriyi tarayıcıda oynattım ve 0,35–8,85 saniye aralığından aşama karelerini çıkardım. İzole klasörde MIT aynasının `v2.2.1` etiketini derleyip WebGPU’lu Sandbox’ta Tornado ve Explosion efektlerini çalıştırdım. Zeus’s Spear bu etikette bulunmuyor. Kule vuruşu için güncel oynanış ve resmî gösteri, hacim ve çevre tepkisi için yerel Sandbox çıktısı kullanıldı. [Yayımlanmış oyun](https://patch.gg/play/blendi/small-magic) · [Resmî Zeus’s Spear gösterisi](https://smallmagic.gg/spells/zeus-spear/) · [MIT sürümü](https://github.com/alan313313/small-magic/tree/v2.2.1)

| Kanıt | Çıkarım |
| --- | --- |
| MIT `stroke.js` | Ana yol dünyada üç boyutlu. Dal kökleri ana yolun örneklerine bağlı. Tekrar vuruşlarında büyük dönüşler korunuyor ve ince sapmalar değişiyor. Kamera yönüne açılan şeridin dar üstel çekirdeği ile daha geniş halesi ayrı; temas tırmanması ve zemin kanalları ayrı yollar. |
| Güncel oynanış ve resmî film | Şarj halkaları sırayla birikiyor. Atış, kuleye saplandıktan sonra kısa bir beklemeyle gökten inen ana darbeye dönüyor. Filmde 3,35 s salım, 5,85 s tepe darbesi, 6,85 s çevre tepkisi, 8,85 s ardıl kare için kullanıldı. Beyaz tepe kısa kalıyor. Zemine yayılan geniş kollar, moloz ve mavi ortam ışığı vuruşun ölçeğini taşıyor. |
| Yerel Sandbox | Tornado’nun geniş üst formu, merkezdeki hacim ve çevredeki su/toz farklı hızlarda hareket ediyor. Explosion’da temasın kısa ışığı, parlak vuruş kütlesi ve soğuyup geriye kalan parçalar ayrı ayrı okunuyor. |

Gözlemlenen ışık ritmi, ölçek ve katman sırası görsel bulgulardır. Çizgi kesitinin ve dal geometrisinin çalışma biçimi MIT kaynak incelemesinden gelir. İnceleme için kullanılan kaynak ve görüntüler oyun paketine eklenmedi. [MIT stroke.js](https://github.com/alan313313/small-magic/blob/v2.2.1/src/stroke.js) · [Patch yıkım açıklaması](https://patch.gg/blog/threejs-destructible-buildings)

## Görsel olarak değişenler

- Yassı bulut lobları yerine oyulmuş tek bir 3B yoğunluk alanı kullanılıyor. Büyük biçim, katmanlı gürültü, domain warp ve derinliğe göre kırpılan ışın yürütme birlikte çalışıyor. Ana ışık yoğunluk içinden sönümleniyor. Elektrik atımları hacmin iki farklı bölgesini aydınlatıyor.
- Yıldırımın yeni omurgası tohumlu, üç boyutlu orta nokta bölmeleriyle kuruluyor. Ana kanala yakın iki ince akım, ikinci seviyede dallar ve zemine inen dönüş kolları eklendi. Beyaz HDR çekirdek ile analitik yumuşak corona aynı omurgayı paylaşır. Geri vuruşların ağırlığı yaklaşık 28, 137 ve 284 ms’de tepe yapar.
- Temasta dikilitaş ışığı, yere yakın ayrı ışık, sıcak kırıklar, asimetrik basınç cephesi, derinlikli toz ve taş parçası yörüngeleri ortak zaman penceresini kullanır. Taş yörüngelerinde gecikme, yerçekimi, düşüş ve sekme var. Ölçümlü halo ve ortam pozlaması patlama süresince kısa kalır.
- Nötr avlu, perspektif kadrajını koruyarak işlenmiş PBR döşeme, yerel temas kararması, gölge haritası, atmosferik derinlik ve pozlama sunar. Harabe seçilebilir. İlk nötr karelerin yoğun sisi taşın yüzünü örtüyordu; sis azaltıldı ve ana ışık yana alındı. Sonra omurgaya yakın akımlar, yer teması ve bulut kenarındaki ayrıntı güçlendirildi.

`vfx/discharge.js` yeni plazma geometrisini, `vfx/impact.js` zemin katmanlarını, `vfx/advanced.js` hacim ve tozu, `vfx/lightning.js` ortak atım zamanlarını içerir. `vfx/primitives.js` ve `vfx/pipeline.js` parçacık ve HDR bileşimine bağlanır. `lab/evaluation.js`, `lab/scene.js`, `lab/main.js` ve `index.html` değerlendirme ortamı ve kontrollerini sağlar. `tests/browser.mjs` yeni ortam, pozlama, tekrar ve GPU zamanlama kontrollerini yürütür.

Atış ve tek temas olayı süreleri, hedef sorgulama sözleşmesi, kontrol varsayılanları, EmberGen atlası ve WebGL2 korundu. Nötr avlu yalnızca laboratuvar görünümüdür.

## Kalan görsel farklar

Small Magic’le görsel parite sağlanmadı. Resmî sahnede gökten inen ana vuruş, arazi ve yapıyı kadrajın geniş kısmında değiştiriyor. Bu laboratuvarda çevre tepkisi tek hedef, sekmeli taş parçaları, yerel toz ve geçici zemin izleriyle sınırlı. Zeus’s Spear’ın saplanma ile gök darbesi arasındaki uzun bekleme ve havalanan karakter, korunan atış akışında bulunmuyor. Yakın kadrajda nötr avlunun kayaları da referansın daha ayrıntılı arazisine göre daha basit kalıyor.

## Önce/sonra ve aşama karşılaştırmaları

Resmî gösteri, önceki Harabe ve yeniden işlenen Harabe kareleri aynı anlamdaki yedi aşamaya göre eşlendi. Resmî büyünün süreleri farklı olduğundan eşleştirme ortak bir saniyeye dayanmaz. Nötr avlunun yedi karesi ve üç kaydın tarayıcıda çözülen zaman örnekleri de incelendi.

- [Zeus’s Spear / önce / sonra · yedi aşama](C:/Users/ctnsl/.codex/visualizations/2026/12/07/01a25194-0d02-7352-9395-4cd63189ba1e/yeniden-yildirim/referans-once-sonra.jpg)
- [Önce · Harabe kaydı](C:/Users/ctnsl/.codex/visualizations/2026/12/07/01a25194-0d02-7352-9395-4cd63189ba1e/ileri-vfx/son/yildirim-muhru.webm) · [Sonra · Harabe kaydı](C:/Users/ctnsl/.codex/visualizations/2026/12/07/01a25194-0d02-7352-9395-4cd63189ba1e/yeniden-yildirim/son-harabe/yildirim-harabe.webm) · [Sonra · Nötr avlu kaydı](C:/Users/ctnsl/.codex/visualizations/2026/12/07/01a25194-0d02-7352-9395-4cd63189ba1e/yeniden-yildirim/son/yildirim-muhru.webm)
- [Nötr avlu · yedi aşama](C:/Users/ctnsl/.codex/visualizations/2026/12/07/01a25194-0d02-7352-9395-4cd63189ba1e/yeniden-yildirim/notr-avlu-yedi-asama.jpg) · [WebM kayıtlarından eşik kareleri](C:/Users/ctnsl/.codex/visualizations/2026/12/07/01a25194-0d02-7352-9395-4cd63189ba1e/yeniden-yildirim/kayit-kareleri.jpg)
- [Canlı Zeus’s Spear Sandbox kareleri](C:/Users/ctnsl/.codex/visualizations/2026/12/07/01a25194-0d02-7352-9395-4cd63189ba1e/yeniden-yildirim/referans/oynanan-ozet.jpg) · [Yerel MIT Sandbox kareleri](C:/Users/ctnsl/.codex/visualizations/2026/12/07/01a25194-0d02-7352-9395-4cd63189ba1e/yeniden-yildirim/referans/mit-sandbox.jpg)

## Gerçek performans ve tarayıcı testi

Görünür Chrome 158.0.8127.108, RTX 3060 / Direct3D 11, 1920 × 1080, nötr avlu, sabit Referans kalitesi ve HDR. Bu kademe bulutta 58, temas tozunda 42 ışın adımı kullanıyor. Kare aralıkları üç canlı atıştan, GPU süreleri ise ayrı koşuda aşama başına 84 geçerli sabit kare sorgusundan alınmıştır.

| Aşama | P95 kare aralığı | P99 kare aralığı | P95 CPU hazırlık ve gönderim | P95 GPU |
| --- | ---: | ---: | ---: | ---: |
| Boş | 6,1 ms | 6,2 ms | 0,9 ms | 4,39 ms |
| Şarj | 12,2 ms | 12,3 ms | 1,1 ms | 7,67 ms |
| Salım | 12,2 ms | 18,2 ms | 0,9 ms | 7,93 ms |
| Ana darbe | 12,3 ms | 18,2 ms | 1,8 ms | 8,82 ms |
| Sönüm | 12,2 ms | 18,2 ms | 1,6 ms | 8,73 ms |

1.253 etkin karenin 33’ü 16,67 ms’yi aştı. İlk profilde sabit gölge haritası gereksiz yere yenileniyordu. Hareket etmeyen gölgelerin yeniden kullanımı, şarj tepe çizim çağrısını 60’tan 40’a, boş sahneninkini 53’ten 33’e indirdi. Darbede hareketli taş gölgeleri yenilendiğinden tepe 64 çağrı kaldı. Profilde darbe ve sönüm, yüklenmeye göre daha fazla GPU zamanı aldı. Referans kademesinin bulanıklaştırılmasına veya hacim adımlarının düşürülmesine gerek görülmedi. [Canlı ölçüm](C:/Users/ctnsl/.codex/visualizations/2026/12/07/01a25194-0d02-7352-9395-4cd63189ba1e/yeniden-yildirim/son/performans.json) · [Sabit kare GPU profili](C:/Users/ctnsl/.codex/visualizations/2026/12/07/01a25194-0d02-7352-9395-4cd63189ba1e/yeniden-yildirim/son/gpu-sabit-kare.json)

Playwright koşusu geçti. İki ortam, pozlama, klavye/fare, atlas, PNG çıktısı, zaman çizgisi, isabet ve ardışık atışlar doğrulandı. Sabit tohum ve aşama karşılaştırmasında en büyük fark bir 8 bit renk basamağıydı. Üç atış sonrasında etkin efekt kalmadı ve kaynak sayacı 50 geometri ile 9 dokuda sabit kaldı. Fiziksel mobil cihazda performans ölçülmedi.
