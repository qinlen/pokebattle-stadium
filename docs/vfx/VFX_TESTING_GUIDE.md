# VFX test kılavuzu

`npm ci` ile bağımlılıkları kurun ve `npm run dev` ile [laboratuvarı açın](http://127.0.0.1:4173/). Boşluk, fare veya dokunmatik düğme ile yükleyip bırakın. **Oynat** seçili yükte otomatik salım yapar. **Duraklat**, **+1 kare** ve zaman kaydırıcısı ile ayrıntıya inin. Bir kare adımı 1/120 simülasyon saniyesidir. **Laboratuvar** menüsünde hedef, hız, tekrar, sabit tohum, kalite, kamera, ışık ve görünüm kontrolleri bulunur. **Temel/Gelişmiş** aynı kamera ve fazda efekt katmanlarını karşılaştırır. **PNG al** WebGL tuvalini dışa aktarır.

PowerShell ile görünür Chrome’da test:

```powershell
$env:LAB_HEADED = '1'
npm test
```

`LAB_VISUAL_ONLY=1` yalnızca yedi aşamanın ekran görüntülerini toplar. `LAB_ARTIFACTS` çıktı klasörünü, `LAB_URL` sunucu adresini, `CHROME_PATH` tarayıcı yolunu seçer. Çıktılar beklenti, birikim, tam yük, salım, temas, ikincil etkiler ve sönümü içerir. Tam koşu giriş, hedef, adımlama, karşılaştırma, atlas, 1080p kare zamanı, tekrar ve kaynakların temizlenmesini sınar.

`LAB_SCENE=neutral` taş avluyu, `LAB_QUALITY=3` Referans kademesini seçer. Etkileşimli inceleme için [nötr avluyu Referans kalitesinde açın](http://127.0.0.1:4173/?scene=neutral&quality=reference). Referans kademesi otomatik düşürülmez. Harabe varsayılan kalır. HDR pozlaması iki sahnede ayarlanabilir. GPU süreleri zaman sorgusunun geçerli sonuç verdiği karelerde yazılır.

Önce aynı tohum ve kamerada kareleri inceleyin, sonra hareketi gerçek zamanda kontrol edin. Sert bulut sınırı, kopuk ana kanal, öndeki objenin kırılması, zemini kesen duman ve son karede ani kaybolma ayrı hatalardır. Performans için görsel yakalamayı örnekleme dışında tutun. Tarayıcı hataları, framebuffer eklentisi, arka uç, çözünürlük, güç profili, çizim çağrıları ve kaynak sayaçlarını kaydedin.
