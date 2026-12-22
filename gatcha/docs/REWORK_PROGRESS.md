# Small Magic · Oyun deneyimi

- Dal `codex/oyun-deneyimi`. Çalışma dizini `gatcha/`. Önceden değiştirilmiş kaynaklar ve varlıklar var. Kayıt biçimi `pokebattle_rpg_save_v3` korunuyor.
- İlk ölçümde 1366×768 ekranda harita 1003×554, mini harita 292×365, savaş sahnesi 1003×226, hamle kartı 318×143 piksel. 390×844 ekranda mini harita yoktu. Beş boyutun görüntüleri yerel `artifacts/rework/once-*` dizisinde.
- Ortak renk, yazı, aralık, odak, katman ve dokunma kuralları `src/index.css` içinde. Başlangıç, çanta, Pokédex ve ayarlar ortak başlık dilini kullanıyor. Nesil değişince görünmeyen önceki partnerin seçili kalması düzeltildi.
- Ortak arayüz ve başlangıç seçimi `5b36723` ile kaydedildi.

## Keşif ve görevler

- `OverworldMapView`, `MapStage` ve `SideDrawers` haritayı iki ince şerit arasında gösteriyor. Mini harita kapanabiliyor. M tam haritayı, T takım yönetimini açıyor. Portreler HP, seviye, durum ve öncüyü gösteriyor. Takım sırası mevcut kayda yazılıyor.
- `QuestTracker` üst şeritte hedefi, yönü ve sayacı gösteriyor. Haritada ve mini haritada hedef işaretli. `JournalPanel` aktif görevleri, ödülleri ve arşivi ayırıyor. Görev sabitlenebiliyor veya değiştirilebiliyor.
- 390 piksel genişlikte görev kutusu kamp simgesine dokunmayı engelliyordu. Üst şeride taşındı. Altı bölgede 12 kamp ve market girişi açıldı. İki görevde seçim, kayıt yükleme, teslimi erteleme, 70 altın ve iki top ödülü, sonraki hedefe geçiş doğrulandı. Takım sıralama ve öncü değişimi yeniden yüklemede korundu.
