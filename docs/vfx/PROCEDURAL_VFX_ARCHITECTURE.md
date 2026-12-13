# Prosedürel VFX mimarisi

Bu sözleşme Yıldırım Mührü laboratuvarını kapsar. Bağımsız Astral Thunderfall sahnesinin olay akışı, fiziği ve HDR geçişi [Faz 3 raporunda](../../PHASE_3_RAPOR.md) açıklanır.

## Başlangıç ve teknoloji

Projede Three.js 0.186.1, WebGLRenderer, özel GLSL malzemeleri, node ile yerel statik sunum ve Playwright vardı. Tek yetenek Yıldırım Mührü idi. Perspektif laboratuvar kamerası, şarj süresi, salım/temas zamanları, fare ve Boşluk ile oynatma, EmberGen atlas API’si ve sahne yerleşimi genişletmenin başlangıç noktası oldu. Kamera varsayılanında perspektif ve kadraj eşikleri korunur. Yörünge kontrolü denetim aracıdır. Projenin dışında bir ana oyun ya da ayrı kamera altyapısı bu depoda bulunmadı.

WebGL2/GLSL mevcut `ShaderMaterial`, taşın `onBeforeCompile` malzemesi ve çalışan katman yapısıyla doğrudan uyumludur. WebGPU/WGSL gelecekte büyük, durum saklayan compute parçacıklar ve GPU fizik için değerlendirilebilir. TSL üst düzey düğümler sağlar ancak WebGPURenderer’a geçiş mevcut GLSL malzemelerinin ve kompozisyonun taşınmasını gerektirir. Bu deney için shader ve instancing zaten gereken işi yapıyor. [WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer) · [Three.js WebGPU geçişi](https://threejs.org/manual/pages/webgpurenderer)

## Bileşen sınırları

- `vfx/lightning.js` fazları, temas sözleşmesini, ışık ve kamera geri bildirimini, havuz tutamaçlarını ve görsel kalite seçimini yönetir.
- `vfx/primitives.js` ark tüpü, rün geometrisi, GPU nokta parçacıkları ve gürültü temellerini sağlar. `vfx/advanced.js` hacim, kıvrımlı parçacık şeritleri, 120 Hz saat ve kalite kademelerini sağlar.
- `vfx/composite.js` atışa bağlı zemin halkasını ve dış atlası yönetir. `vfx/pipeline.js` sahne derinliği, renk, kontrollü HDR parlama ve ekran kırılmasını birleştirir.
- `lab/main.js` giriş, yeniden oynatma, test araçları ve sahne saatini yönetir. `lab/scene.js` hedefleri, fizik benzetimini ve perspektif incelemesini sağlar. Sahneye özel koordinatlar oyun tarafına aittir.
- Açılış yerel geliştirme sunucusuyla yapılır. `?qa` denetimleri otomasyon için açar. Harici doku, model, VFX uygulaması veya ücretli servis zorunlu değildir.

## Entegrasyon sözleşmesi

`begin({origin, target, resolveHit, onImpact, seed, groundY, branches, shake, refraction})` bir tutamaç döndürür. Başlangıç vektörlerini dünya koordinatlarında alıp kopyalar. `release()` hedefin son noktasını mevcut fizik/raycast işlevinden alır. `onImpact({point, hit, charge, seed, elapsed})` salım temas aşamasına geçtiğinde tek kez çalışır. Sahne veya oyun bu olayda hasar, fizik impulsu veya ses uygulayabilir. `hit` boşsa fizik için isabet varsayılmaz. `seek()` tek bir önizleme kurar ve temas olayı yayınlamaz. Süre dolduğunda slot havuza döner, kapasite doluysa `begin()` boş değer verir.

Sabit adım kullanan bağlayıcı `advance(1/120)` ile zamanı, karede bir kez `update(0, camera, heightPx)` ile çizim verisini yürütür. Mevcut `update(dtSeconds, camera, heightPx)` tek çağrılık yol olarak çalışmayı sürdürür. `feedback` örtüşen sarsıntıların sınırlanmış vektörüdür. Kamera sistemi kendi konumuna bunu geçici olarak ekleyebilir.

Doğrudan renderer yolunu `render(renderer, scene, camera)` sürdürür. HDR bağlayıcısı ek katmanı `setEffectLayer(1)` ile ayırır, kamera maske ve renderer hedefini çıkışta geri yükler. Sahne derinlik örneklemesi için opak geçişi ayrı tutar. Half-float renk hedefi yoksa 8 bit kompozisyon ve derinlik yolu kullanılabilir. Işık ve kırılma bütçesi için aynı anda en güçlü kaynak ışığı, temas ışığı ve kırılma seçilir. Kalite kademeleri hacim adımını, parçacık/iz limitini ve bloom çözünürlüğünü değiştirir. Zamanlama ve fizik olayının yeri kademeden bağımsızdır.

EmberGen bağı `setAtlas(emberGenAtlas(texture, {columns, rows, frames, fps}))` ile aynı kalır. Doku yükleyenin, havuz mesh’leri ve shader’lar efekt motorunun, çizim hedefleri pipeline’ın sorumluluğundadır. Sahneden ayrılırken `dispose()` çağrıları yapılır.
