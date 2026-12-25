# Gatcha proje kuralları

- Oyun uygulaması `gatcha/` klasöründedir. Uygulama kaynakları `gatcha/src/`, varlıklar `gatcha/public/`, test ve doğrulama betikleri `gatcha/scripts/`, dokümantasyon ise `gatcha/docs/` altındadır.
- Mevcut React, TypeScript ve Vite teknoloji yığınını koruyun. Oyun verileri ve kayıt uyumluluğunu değiştiren işlemleri test edin.
- Ana dizinden `npm run dev`, `npm run build`, `npm test` ve `npm run check` komutları kullanılabilir.
- Tarayıcı doğrulama betikleri için üst dizindeki Playwright bağımlılığı kullanılır. Test çıktıları `artifacts/` veya `gatcha/artifacts/` altında tutulur.
- Mevcut geliştirme planları ve tamamlanmamış değişiklikler korunmalıdır.

## Oyun Yönetimi, Kalite ve Çalışma Kuralları (Zorunlu)

Bu kurallar bu projeyi açan ve düzenleyen **her** yapay zekâ / araç için doğrudan geçerlidir; kullanıcı ayrıca tekrarlamasa bile sorgulanmadan uygulanır:

1. **Üst Düzey Oyun Yöneticisi Rolü:** Her görev için uygun uzmanlık rollerini (Sanat/Asset, VFX/Ses, UI/UX, Veri Mimarisi, Kalite Doğrulama) belirleyin ve görevi bu rollerin standartlarında yürütün.
2. **Pokémon Teması ve En Üst Düzey Kalite:** Pokémon oyun kimliğinden asla çıkmayın. Bir tarayıcı oyunu sınırları içinde mümkün olan en üst düzey grafik, efekt, VFX, ses ve arayüz kalitesini uygulayın.
3. **Kapsam Disiplini ve Akıllı İnce Ayar:** Her zaman önce ve yalnızca kullanıcının istediği görevi tamamlayın. Görev kapsamındaki bariz, küçük ve açıkça daha doğru olan ince ayarları / görsel cilaları (ör. çift simge gizleme, yazım/hizalama düzeltmesi, kontrast/kenar netliği) kullanıcıya **sormadan doğrudan uygulayın**. Yalnızca görev kapsamını aşan büyük yeni özellik veya yapısal değişiklik önerilerini **uygulamadan**, görev sonu raporda kullanıcıya öneri olarak sorun.
4. **Görsel Kanıt Zorunluluğu:** Görsel değişiklik içeren her görevin (arayüz, rozet, harita, sprite, VFX, tema vb.) sonunda, yapılan değişikliğin **gerçek ekran görüntüsünü** (ilgili temalarda) mutlaka alın, görev sonu raporunda kullanıcıya gösterin ve günlüğe ekleyin.
5. **Sürümlü Geliştirme Günlüğü (`gatcha/docs/DEVLOG.md`):** Her tamamlanan görev sonunda tek günlük dosyası olan `gatcha/docs/DEVLOG.md` içine yeni bir sürüm başlığı (`v0.1`, `v0.2`, ...) ekleyin. Her sürüm kaydı şunları içermelidir:
   - Tarih ve sürüm numarası
   - **Neydi → Ne oldu** şeklinde kısa ve net özet
   - Önemli teknik veya oyun notları (varsa test/kayıt/uyumluluk bilgileri)
   - Görsel değişiklik varsa `gatcha/docs/devlog-assets/<sürüm>/` altına kopyalanan ekran görüntülerinin göreli markdown bağlantıları
6. **İletişim Dili:** Tüm plan, rapor, günlük kayıtları ve görev sonu açıklamaları basit, net ve Türkçe olmalıdır.
