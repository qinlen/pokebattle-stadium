# Small Magic · Oyun deneyimi

- Dal `codex/oyun-deneyimi`. Çalışma dizini `gatcha/`. Önceden değiştirilmiş kaynaklar ve varlıklar var. Kayıt biçimi `pokebattle_rpg_save_v3` korunuyor.
- İlk ölçümde 1366×768 ekranda harita 1003×554, mini harita 292×365, savaş sahnesi 1003×226, hamle kartı 318×143 piksel. 390×844 ekranda mini harita yoktu. Beş boyutun görüntüleri yerel `artifacts/rework/once-*` dizisinde.
- Ortak renk, yazı, aralık, odak, katman ve dokunma kuralları `src/index.css` içinde. Başlangıç, çanta, Pokédex ve ayarlar ortak başlık dilini kullanıyor. Nesil değişince görünmeyen önceki partnerin seçili kalması düzeltildi.
- Ortak arayüz ve başlangıç seçimi `5b36723` ile kaydedildi.

## Keşif ve görevler

- `OverworldMapView`, `MapStage` ve `SideDrawers` haritayı iki ince şerit arasında gösteriyor. Mini harita kapanabiliyor. M tam haritayı, T takım yönetimini açıyor. Portreler HP, seviye, durum ve öncüyü gösteriyor. Takım sırası mevcut kayda yazılıyor.
- `QuestTracker` üst şeritte hedefi, yönü ve sayacı gösteriyor. Haritada ve mini haritada hedef işaretli. `JournalPanel` aktif görevleri, ödülleri ve arşivi ayırıyor. Görev sabitlenebiliyor veya değiştirilebiliyor.
- 390 piksel genişlikte görev kutusu kamp simgesine dokunmayı engelliyordu. Üst şeride taşındı. Altı bölgede 12 kamp ve market girişi açıldı. İki görevde seçim, kayıt yükleme, teslimi erteleme, 70 altın ve iki top ödülü, sonraki hedefe geçiş doğrulandı. Takım sıralama ve öncü değişimi yeniden yüklemede korundu.

- Keşif ve görevler `d927497` ile kaydedildi. Takımın kayıt bağlantısı `src/App.tsx` içinde `41afbeb` ile tamamlandı.

## Savaş

- `41afbeb` ile `BattleScreen`, `StadiumViewport`, `MoveDeck`, `BattleLogPanel` ve `useBattle` güncellendi. Arena genişledi. HP, durum, sıra ve hamleler görünür. Ayrıntılar ve filtrelenebilir geçmiş açılır. Dar yatay ekranda komutlar sağa geçiyor.
- `battlePace.ts` normal, hızlı ve çok hızlı seçeneklerini kayıt dosyasından ayrı tutuyor. Varsayılan hazırlık 240 ms, okuma süresi 1040 ms. Vuruşun temas anını mevcut efekt belirliyor. Bir normal turda temastan sonraki hazırlığa 1029 ms ölçüldü. Tackle temasında HP 20’den 17’ye indi ve aynı karede günlükte −3 HP göründü.
- Mevcut portre, sahne ve ses dosyaları kullanıldı. Görev işaretleri, yön oku, komut kartları ve hazırlık hareketi arayüzde üretildi. Karakterin yönü ve giriş parlaması düzeltildi. Renk değişimi animasyonu yeniden başlatmıyor.

## Son ölçümler ve doğrulama

| 1366×768 | Önce | Sonra |
| --- | --- | --- |
| Harita | 1003×554 | 1366×666 |
| Mini harita | 292×365 | 125×156 |
| Arena | 1003×226 | 1366×478 |
| Hamle kartı | 318×143 | 370×75 |

- 390×844 ekranda harita 374×630’dan 390×703’e çıktı. Görüntüler ve ölçümler depo kökündeki yerel `artifacts/rework/once-*`, `sonra-*`, `once.json` ve `sonra.json` dosyalarında.
- `npm run check` ile TypeScript ve 41 dosyadaki 661 test geçti. Yakalama efekti testindeki Canvas taklidi tamamlandı. Tek ESLint uyarısı `BattlePresence` içinde giderildi ve dosya yeniden denetlendi. Son üretim derlemesi geçti.
- Chrome’da `scripts/plan10-ui-check.mjs` iki temada 12 boyut ve sekiz ekran için 192 ölçümde sorun bulmadı. `scripts/plan10-quest-check.mjs` ve `scripts/sell-item-check.mjs` geçti. Yerel sunucu için `ARENA_DEV_URL` değeri `http://127.0.0.1:5197/` idi.
- Ayrı tarayıcı kayıtlarıyla başlangıç, Pokédex, takım ve depo, savaşta değişim, baygın üye engeli, üç hız, dört hamle, ses sinyali, yakalama, ödül ve kayıt yükleme denendi. Yakalama başarısı testte sabitlendi. Seviye denemesi 1 XP kala başlatıldı. Savaş sonunda 6. seviye, Withdraw ve yeniden yüklemede 417 altın görüldü.
- Son doğrulama commit’i bu dosyanın `git log -1 -- docs/REWORK_PROGRESS.md` kaydında.

## Açık noktalar

- Vite ana uygulama paketi için 762,45 kB uyarısı verdi. Tüm hikâye, fiziksel telefon performansı ve sesin işitsel değerlendirmesi doğrulanmadı.
- Testler mevcut çalışma dizininde yapıldı. Düzenlenen dosyalardaki önceki değişiklikler korundu. Uygulamanın önceden düzenlenmiş diğer kaynakları ve takip dışı varlıkları bu commit’lere dahil edilmedi. Temiz kurulumda doğrulama için önce bu bağımlılıkların sürüm kontrolüne alınması gerekiyor.
