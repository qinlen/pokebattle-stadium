# Geliştirme Günlüğü (DEVLOG)

Bu dosya projede tamamlanan her görevin sürüm sürüm kısa kaydını tutar.
Her görev sonunda `AGENTS.md` kuralları gereği yeni bir sürüm (`v0.2`, `v0.3`, ...) eklenir.

## Sürüm Kayıt Şablonu

```markdown
## vX.Y — Kısa Görev Başlığı (GG.AA.YYYY)
- **Neydi → Ne oldu:** ...
- **Önemli notlar:** ...
- **Görseller:** (yalnızca görsel değişiklik varsa `devlog-assets/vX.Y/` içinden eklenir)
```

---

## v0.1 — Harita Bossu Zaferi & Sezon Özeti Ekranı Yenilemesi (24.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Harita bossu (salon lideri) yenildiğinde açılan Sezon Özeti ekranı sade bir kutu içinde tek parça metin yığını olarak gösteriliyordu.
  - *Ne oldu:* Ekran, Pokémon RPG kimliğine uygun **Bölge Zaferi & Rozet Töreni** arayüzüne dönüştürüldü.
- **Kısa özet:**
  - `C:\Users\ctnsl\Downloads\sprites-master.zip` içinden 6 resmi Gym Badge görseli (`meadow-badge`, `tidal-badge`, `tectonic-badge`, `inferno-badge`, `astral-badge`, `apex-badge`) `src/assets/badges/` altına eklendi ve `BadgeIcon.tsx` oluşturuldu.
  - Ödüller, takım XP/seviye/evrim/hamle/PP değişimleri, yeni açılan bölge, ustalıklar ve kullanılan eşyaları yapılandıran `src/utils/seasonReport.ts` ve birim testleri (`seasonReport.test.ts`) yazıldı.
  - `SeasonSummary.tsx` ve `SeasonSummary.css` yenilenerek parlayan rozet madalyonu, `X/6` rozet sayacı, yenilen lider etiketi, ganimet kartları, sprite/hamle ikonlu takım kartları, yeni bölge portal kartı, 2×2 bölge kayıtları ızgarası ve altın RPG **"Haritaya dön"** butonu eklendi.
  - `App.tsx` içine `seasonReport` bağlantısı yapıldı.
- **Önemli notlar:**
  - Pastel (parşömen) ve Cyber (koyu) temalara tam uyumludur; `prefers-reduced-motion` desteklenir.
  - Mevcut kayıt formatı (`saveSchema.ts`), `mapBanner`, `promptText`, `battleReceipt` ve test seçicileri (`[data-season-summary]`, `[data-season-stat]`, `[data-back]`, `#season-title`) korundu.
  - Doğrulama: `tsc --noEmit`, `eslint .`, `vitest run` (693/693) ve `npm run build` hatasız geçti.
  - Küçük gözlem (uygulanmadı): İngilizce bölge adında Türkçe büyük harf kuralıyla `OBSİDİAN CRYSTAL MİNES` görünüyor; istenirse normal yazıma çevrilebilir.
- **Görseller:**

![Sezon Özeti — Pastel (parşömen) tema](devlog-assets/v0.1/season-summary-pastel.png)

![Sezon Özeti — Cyber (koyu) tema](devlog-assets/v0.1/season-summary-cyber.png)

---

## v0.2 — Sezon Özeti Bölge Adı Yazım Düzeltmesi (24.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Üst tören bandındaki İngilizce bölge adı Türkçe büyük harf kuralı nedeniyle `OBSİDİAN CRYSTAL MİNES` şeklinde görünüyordu.
  - *Ne oldu:* `.season-region-kicker` stilinden `text-transform: uppercase` kaldırılarak `letter-spacing: 0.02em` uygulandı; bölge adları artık `Obsidian Crystal Mines` gibi doğal yazımıyla görünüyor.
- **Önemli notlar:**
  - Sadece `src/components/SeasonSummary.css` güncellendi; başka bir davranış veya kayıt yapısı değişmedi.
  - Doğrulama: `npm run build` hatasız geçti; Pastel ve Cyber ekran görüntülerinde doğrulandı.
- **Görseller:**

![Sezon Özeti v0.2 — Pastel (parşömen) tema](devlog-assets/v0.2/season-summary-pastel.png)

![Sezon Özeti v0.2 — Cyber (koyu) tema](devlog-assets/v0.2/season-summary-cyber.png)

---

## v0.3 — Harita Faz 1: Magma / Boşluk Çarpışma Düzeltmesi & Sınır Netliği (24.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* `fieldMotion.ts` içinde `~` (lav/magma, uçurum, gökyüzü boşluğu) ve bazı duvar kodları için çarpışma kutusu üretilmediği için oyuncu magma ve boşluk üzerinde yürüyebiliyordu.
  - *Ne oldu:* Tüm `~` kareleri (buz izi olsa bile) ve diğer tanımsız duvar kareleri tamamen geçirmez hâle getirildi; lav kenarına koyu bazalt kabuk + kor vurgusu, gökyüzü adası kenarlarına derinlik gölgesi ve ekstra lav kor parçacıkları eklendi.
- **Önemli notlar:**
  - Değişen dosyalar: `src/components/overworld/fieldMotion.ts`, `src/components/overworld/MapWater.tsx`, `src/components/overworld/fieldMotion.test.ts`.
  - Doğrulama: `tsc --noEmit`, `eslint .`, `vitest run` (48 dosya / 700 test), `node scripts/validateLayouts.mjs` (6 bölge OK) ve `npm run build` hatasız geçti.
  - Gerçek tarayıcı testi: Crimson Magma Caldera köprüsünde (`3,6`) sol/sağ ok tuşlarıyla magmaya girmeye çalışıldığında karakter sınırda durdu.
  - Kayıt uyumluluğu korunmuştur.
  - Sonraki adım gözlemi (Faz 2'de ele alınacak): `crimson-caldera`'da lav ile mavi suyun yan yana durduğu köşe ve harita kenarlarındaki aynalanmış doku şeridi.
- **Görseller:**

![Crimson Magma Caldera — Magma sınırı ve köprü (v0.3)](devlog-assets/v0.3/map-phase1-caldera.png)

![Aether Astral Ruins — Gökyüzü boşluğu sınırı (v0.3)](devlog-assets/v0.3/map-phase1-aether.png)

---

## v0.4 — Harita Faz 2: Büyük Haritalar (`20 × 22`), Dinamik Kamera & Aktör Hizalama (24.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* 6 bölgenin tamamı yalnızca `12 × 15` boyutundaydı, kamera/aktör CSS hesapları sabit `12` ve `15`'e bağlıydı, yan kenarlarda aynalanmış doku görünüyordu ve `crimson-caldera`'da lav ile mavi su doğrudan temas ediyordu.
  - *Ne oldu:* Tüm 6 bölge **`20 × 22`** ölçeğine büyütülerek doğu/güney rotaları, yeni köprüler, av alanları, gizli sunaklar ve daha derinlere taşınmış salon lideri + geçit arenaları eklendi. Kamera, mini harita ve `MapStage` aktör boyutları dinamik `--cols` / `--rows` değerlerine bağlandı; lav ile su kaya şeridiyle ayrıldı.
- **Önemli notlar:**
  - Değişen dosyalar: `src/data/mapLayouts.json`, `src/data/worldMaps.ts`, `src/components/overworld/MapStage.tsx`, `src/components/OverworldMapView.tsx`, `src/index.css`, `scripts/validateLayouts.mjs`, `src/utils/worldMarks.test.ts`.
  - Doğrulama sırasında görsel kontrolde yakalanan sabit `w-[calc(100%/12)] h-[calc(100%/15)]` aktör kayması 7 katmanda `var(--cols)` / `var(--rows)` ile düzeltildi.
  - Doğrulama: `node scripts/validateLayouts.mjs` (6/6 OK), `tsc --noEmit`, `eslint .`, `vitest run` (48 dosya / 700 test) ve `npm run build` hatasız geçti.
  - Mevcut tüm köy/tabela/ipucu/yoldaş rotası koordinatları korundu; eski kayıtlarla tam uyumludur.
  - Not: `crimson-caldera` haritasındaki 2 küçük lav parçası `overview`'da izole görünüyor; **Faz 3**'te (bölgeye özel zengin assetler & VFX) çevre dekorları ve duman/köz/kristal efektleriyle daha da canlı hâle getirilecek.
- **Görseller:**

![Verdant Meadow — Yakın takip kamerası (v0.4)](devlog-assets/v0.4/map-phase2-meadow-follow.png)

![Verdant Meadow — Tam 20×22 harita (v0.4)](devlog-assets/v0.4/map-phase2-meadow-overview.png)

![Crimson Magma Caldera — Yakın takip & lav-su ayrımı (v0.4)](devlog-assets/v0.4/map-phase2-caldera-follow.png)

![Crimson Magma Caldera — Tam 20×22 harita (v0.4)](devlog-assets/v0.4/map-phase2-caldera-overview.png)

---

## v0.5 — Harita Faz 3: Biyom Dekorları, Dinamik Işık & Canlı Çevre (24.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* 3.–6. bölgelerde (`obsidian-mines`, `crimson-caldera`, `aether-ruins`, `apex-sanctum`) özel sahne dekoru üretilmiyordu; `MapLighting` sabit `560 × 600` tuvalde çiziliyordu; gece parıltıları sadece ilk 2 bölgedeydi; büyük haritada en fazla 3 vahşi Pokémon dolaşıyordu.
  - *Ne oldu:* `BiomeDecor.tsx` ile tüm 6 biyoma özel dekorlar (maden fenerleri, kristal kümeleri, titreyen volkan mangalları, buhar bacaları, astral dikilitaşlar ve süzülen rün taşları, altın zirve meşaleleri, çiçek/deniz kabuğu kümeleri) eklendi. `MapLighting` `(width+2)*32 × height*32` dinamik ölçeğe alındı ve gece parıltıları biyom renkleriyle 6 bölgeye yayıldı. Canlı vahşi Pokémon sayısı `7`'ye, ortam parçacığı `22`'ye çıkarıldı.
- **Önemli notlar:**
  - Değişen dosyalar: `src/components/overworld/BiomeDecor.tsx` (yeni), `src/components/overworld/MapSprites.tsx`, `src/components/overworld/MapLighting.tsx`, `src/components/overworld/MapStage.tsx`, `src/components/overworld/MapAmbience.tsx`, `src/index.css`.
  - Doğrulama: `tsc --noEmit`, `eslint .`, `vitest run` (48 dosya / 700 test), `validateLayouts.mjs` (6/6 OK) ve `npm run build` hatasız geçti.
  - Dekorlar çarpışma karelerine dokunmaz; kayıt uyumluluğu korunmuştur; `prefers-reduced-motion` desteklenir.
  - Görsel öneri (uygulanmadı): SVG dekorların mevcut `landmarks.webp` boyama/piksel sanat stiline birebir uyan görsel sprite'larla değiştirilmesi istenirse ayrıca yapılabilir.
- **Görseller:**

![Obsidian Crystal Mines — Fenerler ve kristaller (v0.5)](devlog-assets/v0.5/map-phase3-mines.png)

![Crimson Magma Caldera — Mangallar ve buhar bacası (v0.5)](devlog-assets/v0.5/map-phase3-caldera.png)

![Aether Astral Ruins — Dikilitaşlar ve rünler (v0.5)](devlog-assets/v0.5/map-phase3-aether.png)

![Apex Sky Sanctum — Zirve görünümü (v0.5)](devlog-assets/v0.5/map-phase3-apex.png)

---

## v0.6 — Harita Faz 4: Boyama Stili Dekorlar, +12 Güçlü Eğitmen & Yerdeki Ganimetler (24.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Biyom dekorları basit vektör SVG idi; her bölgede yalnızca 2–3 eğitmen vardı; haritada toplanabilir yerdeki eşya/Poké Ball yoktu.
  - *Ne oldu:*
    - `landmarks.webp` stiline birebir uyan el boyaması, şeffaf **4×2 `biome-props.png`** sprite sheet'i üretildi ve `BiomeDecor.tsx` bu görsellere geçirildi (maden feneri, kristal kümesi, volkan mangalı, buhar bacası, astral dikilitaş, süzülen rünler, altın zirve mangalı ve gök rünü).
    - 6 bölgenin doğu/güney rotalarına bölge başına **2 yeni güçlü eğitmen / 3'lü Ace Mini-Boss** (toplam **+12 eğitmen**, özgün Türkçe diyaloglar ve yan ipuçlarıyla) eklendi.
    - Her bölgeye **3 toplanabilir yerdeki Poké Ball ganimeti** (toplam **18 hazine**) eklendi; tıklama veya `E` tuşuyla otomatik yürüyüp toplanıyor ve `collectedLoot` alanında kayda işleniyor. Mini haritada turuncu hediye iğnesiyle gösteriliyor.
- **Önemli notlar:**
  - Yeni dosyalar: `src/assets/maps/biome-props.png`, `src/data/fieldLoot.ts`, `src/data/fieldLoot.test.ts`.
  - Güncellenenler: `BiomeDecor.tsx`, `MapSprites.tsx`, `MapStage.tsx`, `OverworldMapView.tsx`, `interactions.ts`, `useOverworldMovement.ts`, `saveSchema.ts`, `mapLayouts.json`, `worldMaps.ts`, `trainerDialogue.ts`, `fieldStories.ts`, `App.tsx`, `index.css`, `interactions.test.ts`, `adventure.test.ts`.
  - Doğrulama: `node scripts/validateLayouts.mjs` (6/6 OK), `tsc --noEmit`, `eslint .`, `vitest run` (49 dosya / 726 test) ve `npm run build` hatasız geçti.
  - Canlı tarayıcı testi: `loot-meadow-2` tıklandığında karakter otomatik yürüyüp aldı (`greatball: 2 → 4`, `localStorage.collectedLoot` güncellendi).
  - Eski kayıtlarla %100 uyumludur (`collectedLoot` opsiyonel ve güvenli normalize edilir).
- **Görseller:**

![Obsidian Crystal Mines — El boyaması kristaller (v0.6)](devlog-assets/v0.6/map-phase4-mines.png)

![Crimson Magma Caldera — Mangallar ve buhar bacası (v0.6)](devlog-assets/v0.6/map-phase4-caldera.png)

![Aether Astral Ruins — Dikilitaş, rün ve Ultra Ball'lar (v0.6)](devlog-assets/v0.6/map-phase4-aether.png)

![Verdant Meadow — Ranger Iris ve Great Ball (v0.6)](devlog-assets/v0.6/map-phase4-meadow-loot.png)

---

## v0.7 — Önceki Bölge Geçidi, Eğitmen Görüş Hattı (`!`), Balık Tutma & Meyve Çalıları (24.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Haritalarda yalnızca bir sonraki bölgeye giden geçit vardı; eğitmenler sadece üzerine tıklayınca konuşuyordu; su kenarında balık tutma veya toplanabilir meyve çalısı yoktu.
  - *Ne oldu:*
    - **Önceki Bölgeye Dönüş Geçidi (`backPortal`):** 2.–6. bölgelerin giriş yakınına açık yürünür karelerde parlayan mavi dönüş geçidi eklendi (`E` veya tıklama ile bir önceki bölgeye ışınlanır, mini haritada mavi dönüş okuyla görünür).
    - **Klasik Eğitmen Görüş Hattı (`!`):** `src/utils/trainerSight.ts` ile yenilmemiş, boss olmayan eğitmenlerin baktığı yönde 3 kare içine (engelsiz) girilince karakter durur, eğitmenin üzerinde zıplayan **`!`** balonu ve karşılaşma sesi (`playEncounter`) çıkar, ardından konuşma penceresi açılır. Bölgeden çıkılana kadar aynı eğitmen tekrar kilitlemez.
    - **Balık Tutma İskelesi (`fishing`):** Her bölgede su kenarına 1 olta noktası (toplam 6) eklendi; bölgeye özel su/nadir Pokémon havuzundan anında vahşi karşılaşma başlatır.
    - **Meyve Çalıları (`berry`):** Her bölgeye 2 meyve çalısı (toplam 12) eklendi; toplanınca takımdaki bilinçli Pokémon'ları +%30 iyileştirir ve çantaya `+1 Potion` / `+1 Super Potion` ekler (bölgeye dönünce yenilenir).
- **Önemli notlar:**
  - Yeni dosyalar: `src/data/fieldExtras.ts`, `src/data/fieldExtras.test.ts`, `src/utils/trainerSight.ts`.
  - Güncellenenler: `interactions.ts`, `useOverworldMovement.ts`, `MapStage.tsx`, `OverworldMapView.tsx`, `App.tsx`, `index.css`.
  - Doğrulama: `node scripts/validateLayouts.mjs` (6/6 OK), `tsc --noEmit`, `eslint .`, `vitest run` (50 dosya / 730 test) ve `npm run build` hatasız geçti.
  - Canlı tarayıcı testi: Geri dönüş geçidi (`azure-coast` → `verdant-meadow`), balık noktası görünürlüğü, meyve çalısı (`potion: 5 → 6`) ve `!` görüş hattı (`spotted: 1`) doğrulandı.
  - Eski kayıtlarla %100 uyumludur (`saveSchema.ts` değişmedi).
  - Küçük gözlem (uygulanmadı): `!` görüş hattı balonu çıktığında eğitmenin mevcut sarı `!` rozetini gizleyip tek büyük `!` göstermek daha temiz durabilir.
- **Görseller:**

![Azure Coral Coast — Önceki bölgeye dönüş geçidi (v0.7)](devlog-assets/v0.7/map-phase5-backportal.png)

![Verdant Meadow — Dere İskelesi (v0.7)](devlog-assets/v0.7/map-phase5-fishing.png)

![Verdant Meadow — Oran Çalısı (v0.7)](devlog-assets/v0.7/map-phase5-berry.png)

![Verdant Meadow — Eğitmen görüş hattı (!) (v0.7)](devlog-assets/v0.7/map-phase5-sight.png)

---

## v0.8 — Tek `!` Görüş Hattı İnce Ayarı & `AGENTS.md` Kural Güncellemesi (24.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Eğitmen görüş hattı `!` balonu açıldığında yanında eğitmenin küçük sarı `!` rozeti de görünerek çift ünlem oluşturuyordu. Ayrıca küçük ve açıkça daha doğru ince ayarlar için de kullanıcıya onay soruluyordu.
  - *Ne oldu:* `src/index.css` içinde `[data-spotted="true"] .map-badge { opacity: 0; pointer-events: none; }` eklendi; uyarı anında yalnızca tek büyük **`!`** balonu görünüyor. `AGENTS.md` Kural 3 güncellenerek bariz/küçük ince ayarların sorulmadan doğrudan uygulanması zorunlu hâle getirildi.
- **Önemli notlar:**
  - Doğrulama: `npm run build` hatasız geçti; `http://localhost:5174/` üzerinde canlı tarayıcı kontrolünde `{"spotted":true,"badgeOpacity":"0","alertCount":1}` doğrulandı.
  - Geliştirme sunucusu (`npm run dev`) `http://localhost:5174/` adresinde açık bırakıldı.
- **Görseller:**

![Verdant Meadow — Tek ! görüş hattı uyarısı (v0.8)](devlog-assets/v0.8/map-sight-single.png)

---

## v0.9 — Balık Tutma İskelesi, Meyve Çalısı ve Dönüş Geçidi El Boyaması RPG Sprite'ları (24.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Balık tutma noktası ve önceki bölge dönüş geçidi düz mavi yuvarlak çember ikonuyla, meyve çalısı ise yeşil çember içinde kocaman envanter ikonuyla çiziliyordu; oyunun el boyaması RPG estetiğiyle uyumsuzdu.
  - *Ne oldu:* `landmarks.webp` ve `biome-props.png` stiline birebir uyan şeffaf 3×1 `src/assets/maps/field-interactions.png` sprite sheet'i üretildi: ahşap balıkçı iskelesi (olta + kova + halat), doğal yapraklı küçük kırmızı/altın meyveli çalı ve yosunlu antik taş turkuaz dönüş geçidi. Tüm yuvarlak UI çemberleri kaldırıldı; ölçekler araziye doğal oturtuldu.
- **Önemli notlar:**
  - Yeni dosya: `src/assets/maps/field-interactions.png`.
  - Güncellenenler: `src/components/overworld/MapStage.tsx`, `src/index.css`.
  - Doğrulama: `tsc --noEmit`, `eslint .`, `vitest run` (50 dosya / 730 test), `npm run build` ve 4/4 canlı tarayıcı testi hatasız geçti.
- **Görseller:**

![Azure Coral Coast — Antik taş dönüş geçidi (v0.9)](devlog-assets/v0.9/map-v09-backportal.png)

![Verdant Meadow — Ahşap balıkçı iskelesi (v0.9)](devlog-assets/v0.9/map-v09-fishing.png)

![Verdant Meadow — Doğal meyve çalısı (v0.9)](devlog-assets/v0.9/map-v09-berry.png)

---

## v0.10 — Meyve Çalıları Açık Alan Konumlandırması & Görünürlük Testi (24.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* 5 meyve çalısının (`berry-meadow-1`, `berry-meadow-2`, `berry-coast-2`, `berry-mines-2`, `berry-caldera-2`) hemen güneyinde (`y+1`) ağaç/duvar bulunduğu için yaprak gölgesi çalıyı kapatıyordu.
  - *Ne oldu:* 5 çalının tamamı güneyi açık, güneşli karelere taşındı; `.field-berry` boyutu `0.92×` kareye ayarlandı; `fieldExtras.test.ts` içine hiçbir meyve çalısının güneyinde ağaç/kaya/bina olmamasını garanti eden otomatik test eklendi.
- **Önemli notlar:**
  - Değişen dosyalar: `src/data/fieldExtras.ts`, `src/data/fieldExtras.test.ts`, `src/index.css`.
  - Doğrulama: `tsc --noEmit`, `eslint .`, `vitest run` (50 dosya / 730 test), `npm run build` ve canlı toplama testi (`potion: 5 → 6`) hatasız geçti.
- **Görseller:**

![Verdant Meadow — Açık alanda Oran Çalısı (v0.10)](devlog-assets/v0.10/map-v010-berry-clear.png)

---

## v0.11 — Harita Akıcılık ve Kare Hızı (FPS) Optimizasyonu (24.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Haritalar `20×22` boyutuna büyüdükten sonra yürürken oyun kare kare takılıyordu. Canlı profilde 5 temel darboğaz tespit edildi: (1) `TileGround.tsx` `3168×3168`–`4224×4224` piksel (38–71 MB) dev tuval çizip GPU'ya tek karede yükleyerek 133 ms donma yaratıyordu; (2) `.map-world` üzerinde GPU katman hızlandırması (`will-change: transform`) yoktu ve ekran dışındaki ~400 ağaç/çim DOM düğümü boyanmaya devam ediyordu; (3) ~160 sallanan ağaç/çalının tamamında çift iç içe CSS `filter` + `drop-shadow` ve `@keyframes brazierPulse` içinde her karede yeniden çizim zorlayan animasyonlu `filter` çalışıyordu; (4) her karo adımında `MapStage` içinde `setStepCount` ikinci bir tam React render'ı tetikliyor, `TerrainProps` ~180 prop'u baştan çiziyor ve `motion.draw` efekti sökülüp yeniden kuruluyordu; (5) her yeni karo adımında keşif kaydı senkron `localStorage` okuma/yazma yapıyordu.
  - *Ne oldu:* Görsel kaliteden tek bir piksel ödün vermeden tüm darboğazlar giderildi:
    - `TileGround.tsx`: Geniş haritalarda tuval ölçeği `2×` (`2112×2112`, ~17 MB) ile sınırlandı ve parça çizim bütçesi `3.5 ms` yapıldı.
    - `MapSprites.tsx` (`TerrainProps`): JSX bölge bazında memoize edildi; oyuncuya yakın 0–4 ağacın gölge/eğilme (`data-behind`, `--sway`) güncellemesi doğrudan DOM'a uygulandı.
    - `MapStage.tsx`: `stepCount` state'i `useRef` ile değiştirildi (adım başına çift render bitti), `start` konumu ref ile sabitlendi (`motion.draw` yeniden kurulumu kalktı), `IntersectionObserver` kenar payı `120px` yapıldı.
    - `useOverworldMovement.ts`: `nearby` güncellemesi yalnızca hedef gerçekten değiştiğinde tetiklenecek şekilde filtrelendi; keşif `localStorage` kaydı `350 ms` birleştirmeli (debounce) yapıldı (bölge %100 tamamlandığında anında yazar).
    - `src/index.css`: Takip kamerasında `.map-world` için `will-change: transform; contain: layout style;` eklendi; ekran dışındaki `[data-offscreen]` prop'lar `visibility: hidden` ile boyamadan çıkarıldı; ağaçlardaki çift `drop-shadow` kaldırıldı (zemin gölgesi `::before` korundu); `brazierPulse` GPU dostu `opacity + transform` animasyonuna çevrildi.
- **Ölçülen Performans (Canlı Tarayıcı — Önce → Sonra):**
  - Verdant Meadow (sağa yürüyüş): **47.6 FPS → 76.4 FPS (+%60)** · p95 kare süresi **30.3 ms → 18.2 ms**
  - Verdant Meadow (aşağı yürüyüş): **63.7 FPS → 78.3 FPS (+%23)** · p95 kare süresi **36.4 ms → 18.3 ms (-%50)**
  - Crimson Caldera (yukarı yürüyüş): **53.0 FPS → 106.5 FPS (+%101)** · p95 kare süresi **30.4 ms → 12.2 ms (-%60)**
- **Önemli notlar:**
  - Değişen dosyalar: `src/components/overworld/TileGround.tsx`, `src/components/overworld/MapSprites.tsx`, `src/components/overworld/MapStage.tsx`, `src/components/overworld/useOverworldMovement.ts`, `src/index.css`.
  - Doğrulama: `tsc --noEmit`, `eslint .`, `vitest run` (50 dosya / 730 test) ve `npm run build` hatasız geçti. Kayıt şeması %100 korundu.
- **Görseller:**

![Verdant Meadow — v0.11 optimizasyon sonrası görsel kalite doğrulaması](devlog-assets/v0.11/map-v011-meadow.png)

---

## v0.12 — Eğitmen Otomatik Durdurma / Görüş Hattı Kesintisinin Kaldırılması (24.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Haritada yürürken yenilmemiş bir eğitmenin görüş hattından geçildiğinde hareket otomatik durduruluyor, `!` uyarısı çıkıyor ve zorunlu diyalog kutusu açılıyordu.
  - *Ne oldu:* Eğitmenlerin etrafından geçerken oyuncuyu otomatik durdurup soru sorması tamamen kaldırıldı (`OverworldMapView.tsx`, `MapStage.tsx`, `src/index.css`, kullanılmayan `src/utils/trainerSight.ts` silindi). Eğitmenlerle konuşmak ve düello başlatmak artık yalnızca oyuncu kendisi tıkladığında veya yanında `Space / Enter` bastığında açılıyor.
- **Önemli notlar:**
  - Değişenler: `src/components/OverworldMapView.tsx`, `src/components/overworld/MapStage.tsx`, `src/index.css`; kaldırılan: `src/utils/trainerSight.ts`.
  - Doğrulama: `tsc --noEmit`, `eslint .` ve `vitest run` (50 dosya / 729 test) hatasız geçti.

---

## v0.13 — Eğitmen Sohbet Arayüzü Yeniden Tasarımı (24.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Eğitmen sohbet penceresinde `[E] Tamamla` butonunun yazısı kenardan taşıyordu; portre sol sütunda tek başına kalarak altını boş bırakıyordu; `Diğer konular` açılır alanı ızgarada kayık duruyordu; `Savaş` butonu ikincil butonlarla aynı renkte olduğundan ayırt edilemiyordu; pencere alt araç çubuğunun üzerine biniyordu ve koyu (`cyber`) temada arka plan parşömen kalıyordu.
  - *Ne oldu:* Eğitmen diyaloğu 3 net bölüme (Üst Konuşmacı Başlığı + Orta Kaydırılabilir Konuşma Balonu ve Konular Izgarası + Alt İşlem Çubuğu) ayrıldı:
    - Başlık çubuğunda portre, ad/unvan, `Yenildi` etiketi ve kolay erişilen **Kapat (`X`)** butonu sabitlendi; ayrıca pencere dışındaki karartılmış alana tıklayınca da diyalog kapanıyor.
    - Konuşma metni belirgin bir diyalog balonu içine alındı; tüm konu ve işlem butonlarına yeterli iç boşluk (`padding`) ve satır kırma verildi (**sıfır taşma**).
    - `Diğer konular (N)` tam genişlikte, dönen oklu aç/kapa düğmesine çevrildi; tek kalan son konu butonu tam satıra yayılıyor; mobilde konular tek sütuna düşüyor.
    - Alt işlem çubuğunda `[E] Tamamla / Devam / Kapat`, `← Başa dön` ve belirgin kırmızı-altın birincil **`Savaş / Rövanş`** butonu netçe ayrıldı; pencere alt dock'un üzerinde temiz konumlandı ve koyu (`cyber`) tema arka planı düzeltildi.
- **Önemli notlar:**
  - Değişen dosyalar: `src/components/overworld/DialogueBox.tsx`, `src/index.css`, `src/game-skin.css`.
  - Doğrulama: `tsc --noEmit`, `eslint .`, `vitest run` (50 dosya / 729 test), `npm run build` ve masaüstü/koyu tema/mobil (390×844) taşma kontrolü (0 görünür taşma, `overlapsDock: false`) hatasız geçti.
- **Görseller:**

![Eğitmen diyaloğu — Masaüstü açık konular (v0.13)](devlog-assets/v0.13/dialogue-v013-expanded.png)

![Eğitmen diyaloğu — Koyu (Cyber) tema (v0.13)](devlog-assets/v0.13/dialogue-v013-dark.png)

![Eğitmen diyaloğu — Mobil görünüm (v0.13)](devlog-assets/v0.13/dialogue-v013-mobile.png)

---

## v0.14 — Faz 1: Ritmik Balıkçılık Zinciri (Chain Fishing) & Kamp Ateşi Meyve Harmanı (24.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Balık tutma iskeleleri tek tıkla sıradan bir vahşi karşılaşma başlatıyordu; meyve çalıları yalnızca anlık iyileştirme + iksir veriyor, Şifa Kampı ise sadece iyileştirme ekranı gösteriyordu.
  - *Ne oldu:*
    - **El Boyaması RPG Asset Seti (`src/assets/ui/`):** Mevcut `field-interactions.png` suluboya-mürekkep estetiğine birebir uyan 5 şeffaf PNG sprite üretildi: Poké-Şamandıra (`fishing-bobber.png`), ahşap-pirinç olta makarası (`fishing-reel.png`), kamp ateşi bakır tenceresi (`camp-pot.png`), sıcak Poké-Körisi kasesi (`camp-curry.png`) ve bölge meyveleri sepeti (`camp-basket.png`).
    - **Ritmik Balıkçılık & Av Zinciri (`FishingModal.tsx`, `fishingChain.ts`):** İskelede etkileşime girildiğinde bölge su paletine uygun, 60 FPS sinüzoidal su fiziğine sahip şamandıra mini-oyunu açılıyor. Şamandıra suya batıp `!` uyarısı çıktığında doğru anda çekilerek **Mükemmel / İyi** dereceyle **Av Zinciri (`×N`)** kuruluyor (`Sakin → Gümüş → Altın → Efsanevi Gölge`). Zincir büyüdükçe yüksek IV tabanı, bölge nadir su havuzu ve ×8'e kadar Shiny şansı artıyor; en iyi zincir kayda (`fishingBestChain`) işleniyor.
    - **Bölge Meyveleri & Kamp Ateşi Mutfağı (`CampKitchen.tsx`, `campCooking.ts`):** 6 bölgedeki meyve çalıları artık mevcut iyileştirme + iksir ödülüne ek olarak bölgeye özgü 6 meyveyi (`Oran`, `Sitrus`, `Lum`, `Volkan Biberi`, `Astral Dut`, `Altın Meyve`) oyuncunun **Meyve Sepeti**ne ekliyor. Şifa Kampı'nda bu meyvelerle 5 farklı Poké-Kamp tarifi pişirilerek sonraki savaşlar için **yakalama şansı (+%18)**, **+1 Hız**, **+1 Saldırı/Özel Saldırı**, **×3 Shiny şansı** ve **+1 Kalkan** buff'ları kazanılıyor.
- **Önemli notlar:**
  - Yeni dosyalar: `src/utils/fishingChain.ts`, `src/utils/fishingChain.test.ts`, `src/utils/campCooking.ts`, `src/utils/campCooking.test.ts`, `src/components/FishingModal.tsx`, `src/components/FishingModal.css`, `src/components/overworld/CampKitchen.tsx`, `src/components/overworld/CampKitchen.css`, `src/assets/ui/{camp-pot,camp-curry,camp-basket,fishing-bobber,fishing-reel}.png`.
  - Güncellenenler: `src/data/fieldExtras.ts`, `src/utils/saveSchema.ts`, `src/components/overworld/FieldPanel.tsx`, `src/components/OverworldMapView.tsx`, `src/App.tsx`.
  - Doğrulama: `tsc --noEmit`, `eslint .` (0 hata, 0 uyarı), `vitest run` (52 dosya / 737 test), `node scripts/validateLayouts.mjs` (6/6 OK), `npm run build` ve canlı Playwright tarayıcı testi (`errors: []`) hatasız geçti.
  - Eski kayıtlarla %100 uyumludur (`berries`, `campBuff`, `fishingBestChain` opsiyonel ve güvenli normalize edilir).
- **Görseller:**

![Ritmik Balıkçılık — Pastel (parşömen) tema (v0.14)](devlog-assets/v0.14/fishing-modal-pastel.png)

![Ritmik Balıkçılık — Cyber (koyu) tema (v0.14)](devlog-assets/v0.14/fishing-modal-cyber.png)

![Şifa Kampı & Mutfak — Pastel (parşömen) tema (v0.14)](devlog-assets/v0.14/camp-kitchen-pastel.png)

![Şifa Kampı & Mutfak — Cyber (koyu) tema (v0.14)](devlog-assets/v0.14/camp-kitchen-cyber.png)

---

## v0.15 — Balıkçılık Denge & Beceri İyileştirmesi (Gerçek Shiny Oranı, Daralan Dinamik Hedef, Değişken Bekleme) (24.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Balıkçılık Shiny hesabı yanlışlıkla `1/64` tabanından yapılıyordu (4. denemede bile Shiny düşebiliyordu); Mükemmel Bölge hep çubuğun en solunda sabit `%38` genişlikteydi; olta bekleme süresi ve şamandıra salınımı neredeyse her atışta aynı ritimdeydi.
  - *Ne oldu:*
    - **Gerçek Pokémon Shiny Dengesi (`fishingChain.ts`):** Hesaplama oyunun gerçek `SHINY_ODDS` (`1/4096`) tabanına bağlandı (`×1 = 1/4096`, `×2 = 1/2048`, `×4 = 1/1024`, `×8 = 1/512`; Mükemmel çekişle `×1.5`, en üst sınır `1/64`). Güncel olasılık (`1/4096`) kartta açıkça gösteriliyor.
    - **Seriyle Daralan & Yer Değiştiren Hedef Bölgesi (`generateReelZone`, `evaluateReelPosition`):** Hem Mavi **İyi Bölge** (`%52 → %24`) hem Altın **Mükemmel Bölge** (`%22 → %8.5`) seri (`chain`) arttıkça daralıyor ve **her atışta çubuk üzerinde rastgele farklı bir konuma** yerleşiyor. İbre işaretli alana girmeden veya geçtikten sonra basılırsa balık kaçıyor.
    - **Değişken Olta Bekleme & Sahte Dokunuşlar (`rollWaitSchedule`):** Bekleme süresi `0.9 sn – 4.7 sn` aralığında genişçe değişiyor, her atışta farklı dalga ritmi ve `0–3` adet düzensiz sahte dokunuş (hafif batış + su halkası, `!` çıkmadan) üretilerek gerçekçi balıkçılık gerilimi sağlandı.
- **Önemli notlar:**
  - Değişen dosyalar: `src/utils/fishingChain.ts`, `src/utils/fishingChain.test.ts`, `src/components/FishingModal.tsx`, `src/components/FishingModal.css`.
  - Doğrulama: `eslint` (0 hata, 0 uyarı), `vitest run src/utils/fishingChain.test.ts` (7/7), `vite build` ve canlı Playwright doğrulaması (`errors: []`) hatasız geçti.
- **Görseller:**

![Dinamik Hedefli Balıkçılık — Pastel tema (v0.15)](devlog-assets/v0.15/fishing-dynamic-pastel.png)

![Dinamik Hedefli Balıkçılık — Cyber tema (v0.15)](devlog-assets/v0.15/fishing-dynamic-cyber.png)

---

## v0.16 — Faz 2–8 Tam Paket: Yumurta Kuluçkası, Can Dostu Yankısı, Sürü & Gezgin Efsanevi, Apex Kulesi, Araştırma, Eğitmen Kartı & Dinamik Arena Zemini (24.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Faz 1 sonrasında kalan 7 büyük Pokémon RPG özelliği (Yumurta Kuluçkası, Yoldaş Kombo, Sürü & Gezgin Efsanevi, Battle Frontier Kulesi, Pokédex Araştırması & Gizli Sunak, Eğitmen Kartı & Hayalet Takım, Dinamik Arena Zemini) henüz oyunda yoktu.
  - *Ne oldu:* 7 fazın tamamı sıfırdan, el boyaması asset'ler ve tam kayıt uyumluluğuyla oyuna eklendi:
    - **Faz 2 — Gizemli Yumurta Kuluçkası (`eggIncubator.ts`, `EggHatchModal.tsx`, `CampKitchen.tsx`):** 4 el boyaması şeffaf yumurta sprite'ı (`egg-meadow`, `egg-tidal`, `egg-ember`, `egg-astral`) üretildi. Kampta 3 yuvalı kuluçka sekmesi eklendi; haritada yürünerek çatlayan yumurtalar **çatladığı bölge ve saate göre Doğum Damgası + 1 özel Yumurta Hamlesi (Egg Move)** ve en az 3 yüksek IV ile doğuyor.
    - **Faz 3 — Can Dostu Yankısı (`bondCombo.ts`, `BondCameoOverlay.tsx`):** Savaşta Rezonans ≥ 2, kritik HP (`≤%35`) veya bağ seviyesi koşulu sağlandığında açılan **`Can Dostu Yankısı`** düğmesi eklendi. Tetiklenince yoldaş Pokémon sahaya animasyonlu cameo ile girip elemente özel isimli kombo (*Fırtına Çarpışması*, *Köz Kasırgası* vb.), bağ derecesine göre +%22–%46 ekstra hasar ve +1 kalkan kırma uyguluyor.
    - **Faz 4 — Bölge Sürüsü & Gezgin Efsanevi (`worldEvents.ts`):** Her 30 dakikada bir açık bölgelerde **Sürü Akını** (×3 Shiny, Alfa Lider şansı) dönüyor ve bölge menüsünde/haritada bildiriliyor. 4+ rozette açılan **Gezgin Efsanevi** 6 bölge arasında dolaşıyor; yakalanana kadar kalan HP ve durum etkisi karşılaşmalar arasında kalıcı olarak taşınıyor.
    - **Faz 5 — Apex Kulesi / Battle Frontier (`apexTower.ts`, `ApexTowerModal.tsx`):** Sonsuz katlı roguelike savaş kulesi, her galibiyet sonrası 3 yadigârdan 1'ini seçme (`Rüzgâr Mührü`, `Obsidyen Kalkan`, `Kızıl Kıvılcım`, `Can Çekirdeği`, `Keskin Mercek`, `Zirve Aurası`), her 5. katta Şampiyon bossu ve **Shiny Tılsımı / Master Ball / Evo Crystal / Skill Shard** alınabilen BP Mağazası eklendi.
    - **Faz 6 — Pokédex Araştırması & %100 Bölge Gizli Sunakları (`pokedexResearch.ts`):** Tür başına 3 araştırma hedefi (yakalama, 3 hamle, yenme/evrim) ve %100 keşfedilen her bölge için tek seferlik **Antik Sunak Hazinesi** ödülü eklendi.
    - **Faz 7 — Parlatılabilir Rozetli Eğitmen Kartı & Hayalet Takım Düellosu (`trainerCard.ts`, `TrainerCardModal.tsx`):** Tıklayınca parlayıp çınlayan 6 rozet, 6'lı takım vitrini, tüm rekorlar, tek tıkla **PNG indirme** ve `POKE-TEAM-...` koduyla arkadaş takımına karşı Pro AI düellosu eklendi.
    - **Faz 8 — Dinamik Arena Zemin Dönüşümü (`arenaTerrain.ts`, `BattleScreen.tsx`):** Savaşta art arda 2 element hamlesiyle arena zemini 3 turluğuna dönüşüyor (*Kavrulmuş Zemin*, *Donmuş Zemin*, *Yüklü Zemin*, *Yeşil Örtü*); Kavrulmuş Zemin + Su hamlesi **Buhar Perdesi** açıyor.
- **Önemli notlar:**
  - Yeni testler: `eggIncubator.test.ts` (4), `bondCombo.test.ts` (3), `worldEvents.test.ts` (3), `apexTower.test.ts` (4), `pokedexResearch.test.ts` (2), `trainerCard.test.ts` (3), `arenaTerrain.test.ts` (3) — tüm yeni + çekirdek şema testleri (**10/10 dosya, 56/56 test**) hatasız geçti.
  - `eslint` (0 hata, 0 uyarı), `vite build` ve canlı Playwright tarayıcı testi (`errors: []`) doğrulandı.
  - Eski kayıtlarla %100 uyumludur (`eggs`, `eggsHatched`, `roamingLegend`, `tower`, `research`, `claimedSecretShrines` opsiyonel ve güvenli normalize edilir).
- **Görseller:**

![Yumurta Kuluçkası — Pastel tema (v0.16)](devlog-assets/v0.16/egg-incubator-pastel.png)

![Yumurta Çatlama Töreni & Doğum Damgası (v0.16)](devlog-assets/v0.16/egg-hatch-ceremony.png)

![Apex Kulesi — Pastel tema (v0.16)](devlog-assets/v0.16/apex-tower-pastel.png)

![Apex Kulesi — Cyber tema (v0.16)](devlog-assets/v0.16/apex-tower-cyber.png)

![Eğitmen Kartı & Hayalet Takım — Pastel tema (v0.16)](devlog-assets/v0.16/trainer-card-pastel.png)

![Eğitmen Kartı & Parlatılan Rozetler — Cyber tema (v0.16)](devlog-assets/v0.16/trainer-card-cyber.png)

---

## v0.17 — PC Kutusu Filtreleme, Stat/Seviye Sıralaması & Nadirlik Rozetleri (24.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* PC Kutusu Pokémon'ları yalnızca yakalanma/eklenme sırasıyla listeliyordu; arama, tür/nadirlik/Shiny filtresi, seviye veya stat sıralaması yoktu ve kartların üzerinde nadirlik rozeti görünmüyordu.
  - *Ne oldu:*
    - **Sıralama & Filtreleme Motoru (`src/utils/pcBoxFilter.ts`, `pcBoxFilter.test.ts`):** İsimle anında arama, **10 sıralama ölçütü** (*Kutu Sırası, Seviye, Nadirlik, IV Kalitesi, Toplam Stat, HP, ATK, SPA, SPE, İsim*), **Azalan / Artan** yön tuşu, **Tür** seçici, **Nadirlik çipleri** (*Yaygın, Nadir, Ender, Destansı, Efsanevi*) ve **★ Shiny** filtresi eklendi.
    - **Kart İçi Nadirlik & Aktif Stat Göstergesi (`OverworldMapView.tsx`, `src/index.css`):** Hem Takım hem PC Kutusu kartlarında renkli `RarityBadge` nadirlik etiketi görünür hâle getirildi; stat bazlı sıralama seçildiğinde her kartta ilgili stat değeri (ör. `Stat 835`, `ATK 152`) vurgulanıyor.
    - Takas (`onSwapPartyWithPc`) ve serbest bırakma işlemleri sıralama/filtreleme sırasında da orijinal `pcBox` indeksini koruyarak hatasız çalışır.
- **Önemli notlar:**
  - Yeni dosyalar: `src/utils/pcBoxFilter.ts`, `src/utils/pcBoxFilter.test.ts`.
  - Güncellenenler: `src/components/OverworldMapView.tsx`, `src/index.css`.
  - Doğrulama: `tsc --noEmit`, `eslint .` (0 hata, 0 uyarı), `vitest run` (61 dosya / 768 test), `npm run build` ve canlı Playwright testi (`errors: []`) hatasız geçti.
- **Görseller:**

![PC Kutusu Filtre & Stat Sıralaması — Pastel tema (v0.17)](devlog-assets/v0.17/pc-filter-pastel.png)

![PC Kutusu Filtre & Stat Sıralaması — Cyber tema (v0.17)](devlog-assets/v0.17/pc-filter-cyber.png)

---

## v0.17a — XP Şekerleri: Market, Çanta Kullanımı ve Vahşi Düşüşü (24.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Pokémon'ları yalnızca savaşarak seviye atlatmak mümkündü; markette seviye/XP ilerletme eşyası yoktu ve vahşi Pokémon yenince eşya düşüşü yalnızca `?qa&drops` test modunda çalışıyordu.
  - *Ne oldu:*
    - **3 tip XP şekeri eklendi (`src/utils/xpCandy.ts`):** `Küçük XP Şekeri` (+300 XP, 250 altın), `Orta XP Şekeri` (+1.200 XP, 800 altın) ve `Seviye Şekeri` (+1 seviye, 2200 altın). Şeker kullanınca seviye, istatistikler, maksimum HP ve seviye hamleleri savaştaki seviye atlama mantığıyla güncellenir; Lv.100 Pokémon'da kullanılamaz, baygın Pokémon baygın kalır.
    - **Market ve Çanta (`src/data/shop.ts`, `BagAndShopModal.tsx`):** Şekerler marketin "Gelişim" bölümünde satın alınabilir ve %50 fiyatla satılabilir. Çantada yeni **XP Şekerleri** bölümünde şeker seçilip takımdaki hedef Pokémon'a tıklanarak kullanılır; hedef kartında XP çubuğu ve `+XP · Lv.X → Lv.Y` önizlemesi görünür.
    - **Vahşi düşüşü (`battleReceipt.ts`, `App.tsx`, `SideDrawers.tsx`):** Vahşi zafer veya yakalamada tek zar atılır: Küçük XP Şekeri %5, Orta XP Şekeri %1,5, Seviye Şekeri %0,3, Poké Ball %1, Potion %0,5 (toplam %8,3 düşüş). Düşen eşya savaş sonucu satırında ve harita bildiriminde görünür; bölge panelindeki "Görülme oranları" satırı güncel oranları her zaman gösterir.
    - **Görseller (`src/assets/items/`):** `sprites-master.zip` içindeki `exp-candy-s/m/l` ikonları 256×256 webp olarak `xpCandyS/M/L.webp` adıyla eklendi. İlk sürümde ikonlar tuvalin ortasında küçük kalıyor ve üçü de aynı mavi görünüyordu; ikonlar içerik sınırına kırpılıp büyütüldü ve kademeye göre renklendirildi: Küçük yeşil, Orta mavi, Seviye mor.
- **Önemli notlar:**
  - Eski kayıtlarla uyumludur: `INITIAL_INVENTORY` yeni alanları 0 ile tamamlar (`saveSchema.ts`), kayıt şeması sürümü değişmedi.
  - Değişen dosyalar: `src/types/rpg.ts`, `src/utils/saveSchema.ts`, `src/data/shop.ts`, `src/utils/xpCandy.ts`, `src/utils/xpCandy.test.ts`, `src/utils/battleReceipt.ts`, `src/utils/battleReceipt.test.ts`, `src/components/ItemIcon.tsx`, `src/components/BagAndShopModal.tsx`, `src/components/GlobalModals.tsx`, `src/components/overworld/SideDrawers.tsx`, `src/App.tsx`, `src/utils/seasonReport.test.ts`, `scripts/xp-candy-check.mjs`.
  - Doğrulama: `tsc --noEmit`, `eslint .`, `vitest run` (53 dosya / 744 test) ve `npm run build` hatasız geçti. Playwright (`scripts/xp-candy-check.mjs`): satın alma (400 → 150 altın, stok 0 → 1), çantada kullanma (Charmander Lv.5 → Lv.8, +300 XP, yeni hamle Smokescreen), Seviye Şekeri (Lv.8 → Lv.9), kayıt sonrası kalıcılık ve Pastel/Cyber temaları doğrulandı (`errors: []`).
- **Görseller:**

![XP Şekerleri — Çanta, Pastel tema (v0.17)](devlog-assets/v0.17/pastel-bag-stocked.png)

![XP Şekerleri — Market, Pastel tema (v0.17)](devlog-assets/v0.17/pastel-shop-stocked.png)

![XP Şekerleri — Çanta, Cyber tema (v0.17)](devlog-assets/v0.17/cyber-bag-stocked.png)

![XP Şekerleri — Market, Cyber tema (v0.17)](devlog-assets/v0.17/cyber-shop-stocked.png)

![Şeker kullanımı sonrası harita bildirimi (v0.17)](devlog-assets/v0.17/pastel-banner.png)

---

## v0.18 — EXP Şekeri Yüksek Kalite Mağaza Assetleri & Drop Oranı Dengesi (24.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* `xpCandyS.webp`, `xpCandyM.webp` ve `xpCandyL.webp` düşük çözünürlüklü piksel sanat olduğu için mağazadaki parlak, koyu dış çizgili `potion.webp` / `skillShard.webp` ikonlarının yanında bulanık ve uyumsuz duruyordu. Ayrıca vahşi drop oranları (`%5 / %1,5 / %0,3`) yüksek değer üretip (`33,5 G/savaş`) seviye gelişimini fazla kolaylaştırıyordu.
  - *Ne oldu:*
    - **Mağaza Stiline Birebir Uyan 256×256 Şeffaf WebP İkonlar:** Parlak anime-RPG kristal stilinde, koyu lacivert dış çizgili ve yıldız parıltılı 3 yeni ikon üretildi: Zümrüt üçgen **Küçük XP Şekeri** (`xpCandyS.webp`), Safir altıgen **Orta XP Şekeri** (`xpCandyM.webp`) ve Ametist-Altın yıldız **Seviye Şekeri** (`xpCandyL.webp`).
    - **Dengeli Vahşi Drop Oranları (`battleReceipt.ts`, `SideDrawers.tsx`, `battleReceipt.test.ts`):**
      - `Küçük XP Şekeri`: **%5 → %2,5** (~40 vahşi savaşta 1)
      - `Orta XP Şekeri`: **%1,5 → %0,8** (~125 vahşi savaşta 1)
      - `Seviye Şekeri`: **%0,3 → %0,15** (~667 vahşi savaşta 1 — gerçek nadir ödül hissi)
      - `Poké Ball` (%1) ve `Potion` (%0,5) korundu; savaş başı ortalama drop değeri `33,5 G → 18,35 G` seviyesine dengelendi.
- **Önemli notlar:**
  - Güncellenen dosyalar: `src/assets/items/{xpCandyS,xpCandyM,xpCandyL}.webp`, `src/utils/battleReceipt.ts`, `src/utils/battleReceipt.test.ts`, `src/components/overworld/SideDrawers.tsx`.
  - Doğrulama: `tsc --noEmit`, `eslint .` (0 hata, 0 uyarı), `vitest run` (61 dosya / 768 test), `npm run build` ve canlı Playwright doğrulaması (`errors: []`) hatasız geçti.
- **Görseller:**

![PokéMart & EXP Şekerleri — Pastel tema (v0.18)](devlog-assets/v0.18/shop-candy-pastel.png)

![PokéMart & EXP Şekerleri — Cyber tema (v0.18)](devlog-assets/v0.18/shop-candy-cyber.png)

---

## v0.19 — Harita Biyom Dekorları 3D Zemin Gölgesi, Işık Halesi & Kesim Temizliği (24.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Haritadaki biyom dekorlarının (`biome-props.png` — mangal, buhar bacası, kristal, fener, dikilitaş) zemin gölgesi `display: none` ile kapalıydı; `brazierPulse` animasyonu `opacity: 0.9` ile nesneleri yarı saydam (gölge gibi) gösteriyordu; gece filtresi ateş/kristal dekorlarını da %38 karartıyordu; mangalın alev arkasında ve bacakları arasında kesilmemiş beyaz/krem boşluklar kalmıştı.
  - *Ne oldu:*
    - **`biome-props.png` Temizliği & Kontrast Zenginleştirme:** Mangal bacakları arasındaki beyaz boşluk ve alev/fener çevresindeki krem hare tamamen temizlendi; taş ve alev kontrastı çevre kayalarla uyumlu hâle getirildi.
    - **3D Zemin Temas Gölgesi & Işık Havuzu (`src/index.css`):** Tüm biyom dekorlarına (`::before`) koyu eliptik temas gölgesi ve ateş/magma/kristal/fener dekorlarına (`::after`) zemine yayılan sıcak turuncu / mor-mavi ışık havuzu eklendi. Balıkçı iskelesi, meyve çalısı ve dönüş geçidine de zemin temas gölgesi verildi.
    - **Tam Opaklık & Canlı Gece Işıması:** `brazierPulse` içindeki `opacity: 0.9` kaldırıldı (katı nesneler artık %100 opak); ateş ve kristal dekorları gece kararmak yerine sıcak/soğuk ışımasını koruyor.
- **Önemli notlar:**
  - Güncellenen dosyalar: `src/assets/maps/biome-props.png`, `src/index.css`.
  - Doğrulama: `npm run build` ve Crimson Magma Caldera + Obsidian Crystal Mines canlı tarayıcı görsel kontrolü (`errors: []`) hatasız geçti.
- **Görseller:**

![Crimson Magma Caldera — Zemin gölgeli ve canlı ışımalı mangal/buhar bacaları (v0.19)](devlog-assets/v0.19/caldera-props-grounded.png)

![Obsidian Crystal Mines — Zemin gölgeli ve ışık havuzlu kristaller (v0.19)](devlog-assets/v0.19/mines-props-grounded.png)

---

## v0.20 — Harita Biyom Dekorlarında Taş Üstüne Binme Düzeltmesi & Canlı Duman / Kıvılcım / Işıma Efektleri (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* `TileGround.tsx`, `obsidian-mines` ve `crimson-caldera` bölgelerindeki her `R` karesine gevşek kaya (`outcrop`), gökyüzü bölgelerinde ise sütun (`column`) çiziyordu; `BiomeDecor.tsx` aynı karelere mangal, buhar bacası, kristal ve dikilitaş koyduğu için dekorlar taşların üstüne yapıştırılmış gibi görünüyordu. Ayrıca `biome-props.png` içindeki buhar bacasının üstünde sabit/donuk boyalı bir duman bulutu vardı ve `brazierPulse` animasyonu katı demir mangalı `scale` ile lastik gibi büyütüp küçültüyordu.
  - *Ne oldu:*
    - **Temiz Zemin Entegrasyonu (`decorTileKeys`):** `BiomeDecor.tsx` dekorların oturduğu `R` karelerini `WeakMap` önbellekli `decorTileKeys(region)` ile paylaşıyor; `TileGround.tsx` bu karelerde gevşek kaya/sütun çizmek yerine yalnızca hafif bir zemin tabanı bırakıyor. Dekorlar artık taşların üstüne binmeden doğrudan zemine oturuyor.
    - **Donuk Duman Temizliği (`biome-props.png`):** Buhar bacası kraterinin üzerindeki sabit gri duman bulutu ve mangal alev tepesindeki krem kalıntılar tamamen silindi.
    - **Canlı GPU Dostu Efektler (`LivingEffects` & `src/index.css`):** Yalnız `transform` ve `opacity` kullanan gerçek animasyonlar eklendi:
      - Buhar bacası (`vent`): krater ağzından yükselen 3 kademeli yumuşak duman (`ventSmokeRise`) + 2 yükselen kor kıvılcımı (`emberRise`).
      - Mangal (`brazier` / `gold-brazier`): sabit katı gövde üzerinde titreyen alev ışığı (`flameFlicker`) + 3 yükselen kıvılcım (altın mangalda gök mavisi ton).
      - Maden feneri (`lantern`): fener camında sıcak nabız ışığı (`lanternPulse`) + altın kıvılcım.
      - Kristaller & rünler (`mine-crystal`, `obelisk`, `rune`, `sky-rune`): 4 köşeli yanıp sönen parıltılar (`crystalTwinkle`).
    - Katı nesneleri esneten `brazierPulse` kaldırıldı (`rune`/`sky-rune` süzülme animasyonu korundu). `prefers-reduced-motion` desteği korunmuştur.
- **Önemli notlar:**
  - Değişen dosyalar: `src/assets/maps/biome-props.png`, `src/components/overworld/BiomeDecor.tsx`, `src/components/overworld/TileGround.tsx`, `src/index.css`.
  - Doğrulama: `npm run check` (`tsc --noEmit`, `eslint .`, `vitest run` — **61 dosya / 768 test**) ve `npm run build` hatasız geçti.
  - Canlı Playwright doğrulaması: `errors: []`, 24 `.biome-smoke` ve 55 `.biome-ember` öğesi aktif (`ventSmokeRise`, `emberRise`, `running`, `visibility: visible`, örnek opaklıklar `0.52–0.67`).
  - Kayıt uyumluluğu ve harita çarpışma kareleri %100 korunmuştur.
- **Görseller:**

![Crimson Magma Caldera — Taşsız düz zeminde mangal ve canlı dumanlı buhar bacaları (v0.20)](devlog-assets/v0.20/caldera-living-props.png)

![Obsidian Crystal Mines — Taşsız zeminde parlayan kristaller (v0.20)](devlog-assets/v0.20/mines-living-props.png)

---

## v0.21 — Harita Güney Kenarında `.interact-hint` Dikey Uzama Hatasının Düzeltilmesi (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Oyuncu haritanın en güneyine indiğinde (`data-south="true"`) ve aktif bir doğa olayı bandı (`.map-event-banner`) varken, `"Buraya yürüyemezsin"` gibi `.interact-hint` uyarıları tüm ekran boyunca dev bir dikey sütun gibi uzuyordu (`src/index.css` `top: 52px` verirken `bottom: auto` eksikti ve `Exploration.css` içindeki `.world-main .map-window .interact-hint { bottom: 12px; }` kuralı bunu ezerek aynı anda hem `top` hem `bottom` uyguluyordu).
  - *Ne oldu:*
    - `src/index.css`: `.interact-hint` için savunma amaçlı `height: fit-content;` eklendi; `.map-event-banner ~ .interact-hint` kurallarına `bottom: auto;` eklendi.
    - `src/components/overworld/Exploration.css`: `.world-main .map-window[data-south=true] .interact-hint`, `.map-event-banner ~ .interact-hint` ve `:has([data-joystick])` konumlandırmaları aynı özgüllükte netleştirildi.
- **Önemli notlar:**
  - Değişen dosyalar: `src/index.css`, `src/components/overworld/Exploration.css`.
  - Doğrulama: `npm run build` hatasız geçti.
  - Canlı Playwright testi (`crimson-caldera`, `playerPos: {x: 11, y: 19}`, aktif `giant` doğa olayı + yürünmez kaya tıklaması): `dataSouth: "true"`, `hasBanner: true`, `hintHeight: 36px`, `hintTop: 105`, `bannerBottom: 94`, `overlapsBanner: false`, `errors: []`.
- **Görseller:**

![Crimson Magma Caldera — Güney kenar uyarısı düzeltilmiş (v0.21)](devlog-assets/v0.21/south-interact-hint-fixed.png)

---

## v0.22 — XP Şekeri Düşme Oranları & Savaş Sonrası Bilgi Ekranı Yenilemesi (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* XP şekeri düşüşü yalnızca normal vahşi savaşlarda (%2,5 / %0,8 / %0,15) çalışıyordu; eğitmen ve salon lideri savaşları şeker düşürmüyordu. Savaş sonrası bilgi alanı ise tüm altın, XP, seviye atlama ve PP harcamalarını tek satırlık düz bir metin yığını olarak gösteriyordu; ayrıca aktif zemin etkisi hapı (`Yeşil Örtü · 3 tur`) savaş bittikten sonra da koyu zeminde silik biçimde görünmeye devam ediyordu.
  - *Ne oldu:*
    - **Tüm savaş türleri için tek kaynak düşme tablosu (`src/utils/battleReceipt.ts`):** `BATTLE_DROP_TABLE` ve `battleDrop` eklendi (`wildDrop` geriye dönük uyumlu korundu):
      - Vahşi zafer/yakalama: Poké Ball %1,5 · Potion %1 · Küçük %8 · Orta %2,5 · Seviye %0,5 (**XP şekeri %11 / toplam %13,5**)
      - Sunak vahşi: Poké Ball %1,5 · Potion %1 · Küçük %12 · Orta %6 · Seviye %1,5 (**XP şekeri %19,5 / toplam %22**)
      - Eğitmen savaşı (ilk zafer ve rövanş): Küçük %22 · Orta %10 · Seviye %2 (**toplam %34**)
      - Salon lideri / Fener Nöbeti: Küçük %30 · Orta %25 · Seviye %10 (**toplam %65**)
      - Ondalık toplama kaymasını önlemek için birikimli olasılık 6 basamağa yuvarlanarak düzeltildi.
    - **Salon lideri özeti & Bölge paneli (`src/utils/seasonReport.ts`, `SideDrawers.tsx`):** Boss ilk zaferinde düşen XP şekeri `SeasonSummary` ganimetlerine eklendi; bölge panelindeki `Görülme oranları` bölümü sabit metin yerine `BATTLE_DROP_TABLE` verisinden beslenen güncel listeyi gösteriyor.
    - **Savaş sonrası yapılandırılmış bilgi ekranı (`src/utils/battleOutcome.ts`, `src/components/BattleOutcomeSummary.tsx/.css`):**
      - Üst şerit: `ZAFER` / `YAKALANDI` / `YENİLGİ` rozeti, başlık/alt başlık ve aksiyon butonları.
      - Ödüller ve ganimet şeridi: `ItemIcon` ile Altın, öne çıkarılmış parlak çerçeveli **drop çipi** (`+1 Küçük XP Şekeri · Çantada X`), rozet/parça/kristal/Master Ball ve Fener Nöbeti ödülleri.
      - Takım gelişimi ızgarası: Önce evrim/seviye atlama/yeni hamle öğrenenler, sonra `xpGained` azalan, sonra `ppUsed` azalan sırayla kartlar. Her kartta sprite, shiny işareti, `Lv.X → Lv.Y` vurgusu, `+XP`, ince XP çubuğu ve doğrudan o Pokémon'a ait `−N PP` etiketi yer alıyor.
      - Alt şerit: Yalnızca varsa harcanan eşyalar ve ekstra notlar (ustalık, kapı hedefi, Fener Nöbeti seri bilgisi).
    - **İnce ayar (`src/components/BattleScreen.tsx`):** `arenaTerrain` hapı savaş bittiğinde gizlendi ve savaş sırasındaki koyu arka planda daha okunaklı olacak şekilde kontrastı artırıldı.
- **Önemli notlar:**
  - Değişen/eklenen dosyalar: `src/utils/battleReceipt.ts`, `src/utils/battleReceipt.test.ts`, `src/utils/battleOutcome.ts`, `src/utils/battleOutcome.test.ts`, `src/utils/seasonReport.ts`, `src/components/BattleOutcomeSummary.tsx`, `src/components/BattleOutcomeSummary.css`, `src/components/MoveDeck.tsx`, `src/components/BattleScreen.tsx`, `src/components/overworld/SideDrawers.tsx`, `src/App.tsx`, `scripts/battle-outcome-check.mjs`.
  - Kayıt uyumluluğu korunmuştur; mevcut `mapBanner`, `promptText`, `catchSummary` ve `appendLog` akışları bozulmadı.
  - Doğrulama: `npm run check` (`tsc --noEmit`, `eslint .`, `vitest run` — **62 dosya / 772 test**) ve `npm run build` hatasız geçti.
  - Playwright (`scripts/battle-outcome-check.mjs`): Pastel ve Cyber (`1366×768`) + Pastel dar ekran (`390×844`) ve bölge paneli ganimet oranları doğrulandı (`errors: []`, `overflowX: 0`, `narrowOverflowX: 0`, `outcomeHeight: 126px`, `stageHeight: 458px`, `terrainVisibleOnEnd: false`).
- **Görseller:**

![Savaş Sonrası Bilgi Ekranı — Pastel tema, 1366×768 (v0.22)](devlog-assets/v0.22/pastel-victory-1366.png)

![Savaş Sonrası Bilgi Ekranı — Cyber tema, 1366×768 (v0.22)](devlog-assets/v0.22/cyber-victory-1366.png)

![Savaş Sonrası Bilgi Ekranı — Pastel tema, 390×844 dar ekran (v0.22)](devlog-assets/v0.22/pastel-victory-390.png)

![Bölge Paneli — Güncel ganimet oranları (v0.22)](devlog-assets/v0.22/pastel-drop-rates.png)

---

## v0.23 — Arena İçi Buzlu Cam Zafer Kartı & Sade Alt Bar (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Savaş sonrası ödül, drop ve takım gelişimi kartları alt şeritte (`MoveDeck`) yer alıyordu; arena sağ yarısı (yenilgide sol yarısı) ise büyük `ZAFER` amblemi dışında boş kalıyordu.
  - *Ne oldu:*
    - **Arena içi zafer kartı (`BattleResult.tsx`, `BattleOutcomeSummary.tsx/.css`):** Masaüstünde (`> 740px`) `ZAFER` / `YAKALANDI` ambleminin hemen altında (yenilgide sol yarıda) koyu buzlu cam (`backdrop-filter: blur(12px)`) görünümlü kompakt bilgi kartı açılıyor. Üstte `Vahşi <isim> yenildi` / eğitmen adı alt başlığı, ortada Altın + öne çıkan drop çipi, altında 2×2 dengeli takım gelişimi kartları ve varsa harcanan eşyalar/notlar yer alıyor.
    - **Veri & prop hattı (`App.tsx`, `BattleScreen.tsx`, `StadiumViewport.tsx`):** Vahşi zaferlere `Vahşi ${foes[0].name} yenildi` alt başlığı eklendi; `battleOutcome` ve `catchMon` prop'ları `BattleScreen` → `StadiumViewport` → `BattleResult` üzerinden geçirildi. `variant="stage"` modunda üstteki tekrar eden rozet/başlık gizleniyor.
    - **Sade masaüstü alt çubuğu (`MoveDeck.tsx`):** Masaüstünde alt şerit tek satıra indi (`Zafer! · Vahşi Hoppip yenildi` + `Savaşı tekrar izle` / `Haritaya Dön`), bu sayede arena yüksekliği **`458px → 554px`** (+96px) büyüdü.
    - **Mobil uyum (`≤ 740px`):** Dar ekranda Pokémon sprite'ını kapatmamak için arena içi kart gizlenip mevcut alt panel düzeni otomatik korunuyor.
- **Önemli notlar:**
  - Değişen dosyalar: `src/App.tsx`, `src/components/BattleOutcomeSummary.tsx`, `src/components/BattleOutcomeSummary.css`, `src/components/BattleResult.tsx`, `src/components/StadiumViewport.tsx`, `src/components/BattleScreen.tsx`, `src/components/MoveDeck.tsx`, `scripts/battle-outcome-check.mjs`.
  - Kayıt uyumluluğu ve Arena/Gauntlet tekli amblem davranışı %100 korunmuştur.
  - Doğrulama: `npm run check` (`tsc --noEmit`, `eslint .`, `vitest run` — **62 dosya / 772 test**) ve `npm run build` hatasız geçti.
  - Playwright (`scripts/battle-outcome-check.mjs`): `errors: []`, `overflowX: 0`, `narrowOverflowX: 0`, `stageHeight: 554px`, `cardHeight: 199px`, `playerRight: 460px`, `cardLeft: 838px` (**378px** temiz aralık), `cardInsideStage: true`, `playerClearOfCard: true`, `terrainVisibleOnEnd: false`.
- **Görseller:**

![Arena İçi Zafer Kartı — Pastel tema, 1366×768 (v0.23)](devlog-assets/v0.23/pastel-victory-1366.png)

![Arena İçi Zafer Kartı — Cyber tema, 1366×768 (v0.23)](devlog-assets/v0.23/cyber-victory-1366.png)

![Dar ekran uyumu — Pastel tema, 390×844 (v0.23)](devlog-assets/v0.23/pastel-victory-390.png)

---

## v0.24 — Zenginleştirilmiş Drop Listesi & Özel Çağırma Parçası Birleştirme Sistemi (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Savaş sonrası düşen eşyalarda yalnızca tek tip top (`Poké Ball`), tek tip iksir (`Potion`) ve düşük oranlı XP şekerleri vardı; görevler ve savaşlar özel çağırma parçası düşürmüyordu.
  - *Ne oldu:*
    - **Çeşitli ve artırılmış drop tablosu (`src/utils/battleReceipt.ts`, `SideDrawers.tsx`):**
      - **Vahşi zafer/yakalama (toplam %32):** Poké Ball %4 · Great Ball %1,5 · Ultra Ball %0,5 · Potion %3 · Super Potion %1,5 · Revive %0,5 · Küçük XP Şekeri %11 · Orta XP Şekeri %4 · Seviye Şekeri %1 · Çağırma Parçası %5
      - **Sunak vahşi (toplam %48):** Great Ball %4,5 · Ultra Ball %2,5 · Super Potion %3,5 · Hyper Potion %1,5 · Revive %1 · Küçük XP Şekeri %14 · Orta XP Şekeri %8 · Seviye Şekeri %3 · Çağırma Parçası %10
      - **Eğitmen savaşı (toplam %60):** Great Ball %5 · Ultra Ball %3 · Super Potion %4 · Hyper Potion %2,5 · Revive %1,5 · Küçük XP Şekeri %18 · Orta XP Şekeri %10 · Seviye Şekeri %4 · Çağırma Parçası %12
      - **Salon lideri / Fener Nöbeti (toplam %85):** Ultra Ball %6 · Hyper Potion %4 · Revive %3 · Küçük XP Şekeri %20 · Orta XP Şekeri %20 · Seviye Şekeri %12 · Çağırma Parçası %20
      - Bölge paneli (`Görülme oranları`) her savaş türü için **toplam düşme oranını** ve tüm eşya çeşitlerini canlı olarak listeliyor.
    - **Özel Çağırma Parçası & Küre Sistemi (`src/utils/summonShards.ts`, `src/assets/items/summonShard.svg`, `summonOrb.svg`):**
      - `InventoryState` ve `INITIAL_INVENTORY` içine `summonShard` (Çağırma Parçası) ve `summonOrb` (Özel Çağırma Küresi) eklendi (`migrateSave` eski kayıtları 0 ile otomatik tamamlar).
      - Görev ödülleri (`src/utils/adventure.ts`): Ana görevlere **+2**, yan ve yoldaş görevlerine **+1** Çağırma Parçası eklendi.
      - **10 Çağırma Parçası = 1 Özel Çağırma Küresi** birleştirme mantığı ve tek kaynaklı `itemDisplayName()` yardımcısı eklendi (`battleReceipt`, `battleOutcome`, `seasonReport`, `releaseReward`, `SideDrawers`).
    - **Çağırma Sunağı & Çanta Entegrasyonu (`SummonModal.tsx/.css`, `BagAndShopModal.tsx`, `gacha.ts`, `gachaPool.ts`):**
      - Çağırma Sunağı'na **4. sekme (`Özel Küre`)**, astral-turkuaz/altın tema, üst cüzdan sayaçları ve **Parça Birleştirme Tezgâhı** (`1 Küre Birleştir` ve 20+ parçada `Tümünü Birleştir`) eklendi.
      - Özel Küre çağırması Kristal kalitesindeki havuzu kullanır (Yaygın %0, Destansı %15, Efsanevi %5, yüksek IV ve geliştirilmiş Shiny oranı).
      - Çantadaki **Gelişim** bölümüne `Çağırma Parçası` ve `Özel Çağırma Küresi` slotları ile doğrudan **`Birleştir → +1 Küre`** butonu eklendi.
- **Önemli notlar:**
  - `ShopKey` tipi `summonShard` ve `summonOrb` alanlarını hariç tutacak şekilde daraltıldı (yalnızca görev/savaş/birleştirme ile elde edilir).
  - Kayıt uyumluluğu %100 korunmuştur (`SAVE_SCHEMA_VERSION` değişmedi).
  - Doğrulama: `npm run check` (`tsc --noEmit`, `eslint .`, `vitest run` — **63 dosya / 774 test**) ve `npm run build` hatasız geçti.
  - Playwright (`scripts/summon-shard-check.mjs`): `errors: []`, drop oranları doğrulandı, çantada birleştirme butonu doğrulandı, Çağırma Sunağında `23 → 13` parça & `0 → 1` küre birleştirildi ve gerçek çağırma sonrası (`summonShard: 13`, `summonOrb: 0`, `partySize: 2`) kayda işlendi.
- **Görseller:**

![Zenginleştirilmiş Drop Listesi — Bölge Paneli (v0.24)](devlog-assets/v0.24/drop-rates-v24.png)

![Çanta — Çağırma Parçası ve Özel Çağırma Küresi (v0.24)](devlog-assets/v0.24/bag-shards-v24.png)

![Çağırma Sunağı — Özel Küre sekmesi, birleştirme öncesi (v0.24)](devlog-assets/v0.24/summon-orb-before-craft.png)

![Çağırma Sunağı — Küre birleştirildi ve çağırmaya hazır (v0.24)](devlog-assets/v0.24/summon-orb-ready.png)

![Özel Çağırma Küresi ile gerçekleştirilen çağırma sonucu (v0.24)](devlog-assets/v0.24/summon-orb-pulled.png)

---

## v0.25 — Harita Alt Bildirim Butonlarında Şeffaf Arka Plan Düzeltmesi (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* `.field-status > span` (`Kuluçka`, `Balıkçılık Zinciri` vb.) opak koyu arka planla görünürken, tıklanabilir bildirim butonları (`button.field-repair`: `Sürü Akını`, `Gezgin Gölge`, `Yumurta Çatlat`, `Antik Sunak`) için arka plan/metin rengi tanımlanmadığından arkaları şeffaflaşıp metinleri zor okunuyordu.
  - *Ne oldu:* `src/components/overworld/Exploration.css` içinde `.field-status > button.field-repair` için tam opak, yüksek kontrastlı RPG yüzeyi ve tematik vurgular eklendi (`[data-outbreak-banner]` koyu kor-lacivert + turuncu/altın kenarlık, `[data-roaming-banner]` koyu astral-lacivert, `[data-hatch-banner]` ve `[data-secret-shrine-claim]` koyu altın-lacivert; hover/active/focus-visible durumları dahil).
- **Önemli notlar:**
  - Sadece `src/components/overworld/Exploration.css` güncellendi; başka bir mantık veya kayıt yapısı değişmedi.
  - Doğrulama: `npm run check` (**63 dosya / 774 test**) ve `npm run build` hatasız geçti.
  - Playwright (`scripts/field-status-check.mjs`): Pastel ve Cyber temalarında `errors: []`, `Sürü Akını` opak gradyan (`linear-gradient(115deg, rgb(45, 23, 16), rgb(18, 31, 53))`) ve açık metin rengi (`rgb(255, 249, 233)`) doğrulandı.
- **Görseller:**

![Harita bildirim butonları — Pastel tema (v0.25)](devlog-assets/v0.25/pastel-status.png)

![Harita bildirim butonları — Cyber tema (v0.25)](devlog-assets/v0.25/cyber-status.png)

---

## v0.26 — Özel Çağırma Küresi Drop İhtimali & Oyuna Uyumlu Yeni İkonlar (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Birleştirilmiş `Özel Çağırma Küresi` doğrudan drop olarak düşmüyordu; `summonShard` ve `summonOrb` ikonları ise geçici düz SVG çizimleriydi ve oyunun kalın koyu lacivert konturlu, parlak cel-shaded eşya stiliyle (`skillShard.webp`, `crystal.png`, `xpCandyL.webp`) uyuşmuyordu.
  - *Ne oldu:*
    - **Doğrudan Küre Drop İhtimali (`src/utils/battleReceipt.ts`):** `WildDrop` ve `Supply` içine `summonOrb` eklendi:
      - Vahşi zafer/yakalama (**toplam %32,4**): `Özel Çağırma Küresi %0,4`
      - Sunak vahşi (**toplam %49,5**): `Özel Çağırma Küresi %1,5`
      - Eğitmen savaşı (**toplam %62**): `Özel Çağırma Küresi %2`
      - Salon lideri / Fener Nöbeti (**toplam %90**): `Özel Çağırma Küresi %5`
    - **Oyuna uyumlu `256×256` şeffaf WebP ikonlar (`src/assets/items/summonShard.webp`, `summonOrb.webp`):**
      - `skillShard.webp` ve `xpCandyL.webp` ile birebir aynı kalın koyu lacivert (`#141942`) dış konturlu, turkuaz-safir fasetli ve antik altın işlemeli boyalı RPG ikonları üretildi.
      - Flood-fill arka plan temizliğiyle (küre halkasının iki iç boşluğu dahil) beyaz halo bırakmadan şeffaflaştırıldı, içerik sınırına kırpılıp %6 boşlukla `256×256` kare tuvale ortalandı.
      - `ItemIcon.tsx` `.webp` varlıklarına geçirildi; geçici `.svg` dosyaları kaldırıldı.
- **Önemli notlar:**
  - Değişen dosyalar: `src/utils/battleReceipt.ts`, `src/utils/battleReceipt.test.ts`, `src/components/ItemIcon.tsx`, `src/assets/items/summonShard.webp`, `src/assets/items/summonOrb.webp`, `scripts/summon-shard-check.mjs`.
  - Kayıt uyumluluğu korunmuştur.
  - Doğrulama: `npm run check` (**63 dosya / 774 test**, 100.000 zar simülasyonu dahil) ve `npm run build` hatasız geçti.
  - Playwright (`scripts/summon-shard-check.mjs`): `errors: []`; güncel oranlar, çanta ve Çağırma Sunağı ikonları doğrulandı.
- **Görseller:**

![Bölge Paneli — Özel Çağırma Küresi dahil yeni drop listesi (v0.26)](devlog-assets/v0.26/drop-rates-v26.png)

![Çanta — Oyuna uyumlu yeni Çağırma Parçası ve Küre ikonları (v0.26)](devlog-assets/v0.26/bag-shards-v26.png)

![Çağırma Sunağı — Yeni ikonlarla Özel Küre sekmesi (v0.26)](devlog-assets/v0.26/summon-orb-before-craft-v26.png)

![Çağırma Sunağı — Küre birleştirme sonrası hazır durum (v0.26)](devlog-assets/v0.26/summon-orb-ready-v26.png)

---

## v0.27 — Kademeli Altın Düşüşü (Gold Drop) Eklentisi (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Savaş sonrası drop tablosunda toplar, iksirler, XP şekerleri, Çağırma Parçası ve Özel Çağırma Küresi bulunuyordu; bonus altın düşüşü tabloda yoktu.
  - *Ne oldu:* `BATTLE_DROP_TABLE` içine kendi içinde kademeli oranlanan **3 altın ganimeti** eklendi (`src/utils/battleReceipt.ts`, `src/utils/summonShards.ts`, `src/utils/battleOutcome.ts`, `src/utils/seasonReport.ts`, `src/App.tsx`):
    - **Kademeler:** `Altın Kesesi` (**+75 G**), `Büyük Altın Kesesi` (**+250 G**), `Altın Hazinesi` (**+750 G**).
    - **Vahşi zafer/yakalama (toplam %40):** `+` Kesesi %5 · Büyük %2 · Hazine %0,6 (altın %7,6)
    - **Sunak vahşi (toplam %60):** `+` Kesesi %5,5 · Büyük %3,5 · Hazine %1,5 (altın %10,5)
    - **Eğitmen savaşı (toplam %75):** `+` Kesesi %6 · Büyük %4,5 · Hazine %2,5 (altın %13)
    - **Salon lideri / Fener Nöbeti (toplam %98):** `+` Büyük %5 · Hazine %3 (altın %8)
    - `InventoryDrop` ile `GoldDrop` tipleri ayrıldı; düşen bonus altın hem doğrudan bakiyeye hem de savaş sonrası zafer kartına öne çıkarılmış **`Bonus Ganimet`** çipi olarak yansıtılıyor.
- **Önemli notlar:**
  - Mevcut tüm eşya oranları ve kayıt uyumluluğu korunmuştur.
  - Doğrulama: `npm run check` (`tsc --noEmit`, `eslint .`, `vitest run` — **63 dosya / 775 test**) ve `npm run build` hatasız geçti.
  - Playwright (`scripts/summon-shard-check.mjs`): `errors: []`; bölge paneli tüm kademeli altın oranlarıyla doğrulandı.
- **Görseller:**

![Bölge Paneli — Kademeli altın düşüşü dahil tam ganimet tablosu (v0.27)](devlog-assets/v0.27/drop-rates-v27.png)

---

## v0.28 — Poké Ball Düşme Oranlarının Artırılması (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Vahşi, sunak, eğitmen ve salon lideri savaşlarında toplam top düşme şansları daha düşüktü (`wild` %6, `shrine` %7, `npc` %8, `boss` %6).
  - *Ne oldu:* `BATTLE_DROP_TABLE` (`src/utils/battleReceipt.ts`) içinde tüm top çeşitlerinin oranları yükseltildi (salon liderinde artık **%100 garanti ganimet**):
    - **Vahşi zafer/yakalama (toplam %47 — toplar %13):** Poké Ball %8 · Great Ball %3,5 · Ultra Ball %1,5
    - **Sunak vahşi (toplam %67 — toplar %14):** Poké Ball %3 · Great Ball %7 · Ultra Ball %4
    - **Eğitmen savaşı (toplam %83 — toplar %16):** Poké Ball %3 · Great Ball %8 · Ultra Ball %5
    - **Salon lideri / Fener Nöbeti (toplam %100 — toplar %12):** Great Ball %4 · Ultra Ball %8 (Küçük ve Orta XP şekeri %20 → %18)
- **Önemli notlar:**
  - Değişen dosyalar: `src/utils/battleReceipt.ts`, `src/utils/battleReceipt.test.ts`, `scripts/summon-shard-check.mjs`.
  - Kayıt uyumluluğu korunmuştur.
  - Doğrulama: `npm run check` (**63 dosya / 775 test**) ve `npm run build` hatasız geçti.
  - Playwright (`scripts/summon-shard-check.mjs`): `errors: []`; güncel oranlar (`toplam %47`, `toplam %100`) doğrulandı.
- **Görseller:**

![Bölge Paneli — Artırılmış Poké Ball düşme oranları (v0.28)](devlog-assets/v0.28/drop-rates-v28.png)

---

## v0.29 — Faz 1: Akıllı Savaş Yapay Zekası & Dinamik Arena Zemini Hasar Entegrasyonu (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Rakip AI yedek seçerken her zaman sıradaki ilk bayılmamış Pokémon'u çıkarıyordu (`findIndex`), ağır dezavantajda asla taktik değişim yapmıyordu, düşük canda öncelikli bitirici hamleye ve `Defog` / durum temizleme / hava durumu / can çalma hamlelerine ek puan vermiyordu. Çift Mega (X/Y) formlarını hamle setine bakmadan rastgele seçiyordu. Ayrıca `Buhar Perdesi` (`steam`) ve `Yüklü Zemin` (`charged`) hasar bonusları açıklamada yazmasına rağmen `calculateDamage` içinde uygulanmıyordu.
  - *Ne oldu:*
    - **Dinamik Arena Zemini tam entegrasyonu (`battleEngine.ts`, `arenaTerrain.ts`, `useBattle.ts`, `App.tsx`):** `steam` (+%10 Su/Ateş), `charged` (+%12 Elektrik/Çelik) ve `frozen` + Elektrik (+1 kalkan kırma) doğrudan `computeRawDamageBounds` içine bağlandı; hem AI hem hasar önizlemesi tek kaynaktan aynı sonucu görür.
    - **Akıllı yedek seçimi (`pickBotReplacement`):** Pro ve Master rakipler yedekleri kaya tuzağı ölüm riski, tür direnci, beklenen hasar/KO, kalkan kırma ve hız avantajına göre puanlayıp en iyi karşı eşleşmeyi sahaya sürer.
    - **Taktik değişim (`shouldBotSwitch`):** Pro/Master rakipler tam bağışıklık veya ağır dezavantajda (döngü korumalı, en az 2 tur arayla) sağlıklı ve dirençli yedeğe geçer.
    - **Geliştirilmiş hamle puanlaması (`pickBotMove`):** Bitirici hamle varken gereksiz setup/debuff puanını kırar; yavaş ve düşük candayken öncelikli bitiriş hamlesine öncelik verir; `Defog`/durum temizleme/uygun hava durumu/can çalma/irkilme ve rezonans tetiklemesini değerlendirir.
    - **Akıllı Mega X/Y seçimi (`awakenFoe`) ve yetenek hafızası:** Hamle seti fiziksel ağırlıklıysa `X`, özel ağırlıklıysa `Y` formunu seçer (dışarıdan özel RNG verilirse mevcut sözleşmeye saygı duyar). `Sturdy` ve `Multiscale`/`Shadow Shield` tetiklendiğinde de `knownAbilities` haritasına kaydedilir.
    - **Yankı + Zemin sırası düzeltmesi:** `App.tsx` içinde `advanceArenaTerrain` erken dönüşlerden önce çalıştırılarak Can Dostu Yankısı veya Dev hedefi aktifken de zeminin dönüşmesi sağlandı.
- **Önemli notlar:**
  - Değişen dosyalar: `src/utils/arenaTerrain.ts`, `src/utils/battleEngine.ts`, `src/utils/battleEngine.test.ts`, `src/hooks/useBattle.ts`, `src/App.tsx`.
  - Kayıt şeması ve eski test sözleşmeleri (`megaTurns.test.ts` dahil) %100 korunmuştur.
  - Doğrulama: `npm run check` (`tsc --noEmit`, `eslint .`, `vitest run` — **63 dosya / 782 test**) ve `npm run build` hatasız geçti.

---

## v0.30 — Faz 2: Savaş HUD Sadeleştirme, Stat Kademeleri & Tür Uyumu (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Savaş sahnesinde saat, çift hava durumu ve çift sıra göstergesi gereksiz kalabalık yaratıyordu; dinamik zemin hapı sahne ile hamle kartları arasında yüzen ayrı bir şerit hâlindeydi; RPG savaşında kullanılmayan eski Arena puanı görünüyordu; sahada aktif stat kademeleri (`ATK +1`, `SPA +1`) görünmüyordu; hamle kartlarında Fiziksel/Özel/Durum rozeti ve değişim panelinde tür uyumu etiketi yoktu (`Sv.` kullanılıyordu).
  - *Ne oldu:*
    - **Temiz sahne üst bandı (`StadiumViewport.tsx`, `BattleScreen.tsx`):** `DaylightClock`, taktik modda tekrar eden `stage-condition` ve `stage-order` kaldırıldı. Dinamik zemin etkisi tek çip olarak `stage-info` içine taşındı (`data-arena-terrain`).
    - **Üst çubuk & aktif stat kademeleri (`TopBattleHeader.tsx`, `BattleScreen.css`):** RPG savaşlarında eski puan gizlenip savaş türü (`Vahşi`, `Eğitmen`, `Salon Lideri`, `Apex Kulesi`, `Fener Nöbeti`, `Hayalet Düello`) ve aktif kamp yemeği (`🍲`) gösteriliyor. `encounter-info` yalnızca Shiny veya Nadir+ türlerde görünür. Hem oyuncu hem rakip için canlı stat kademesi çipleri (`ATK +1`, `SPA +1`, `SPE −1`…) eklendi.
    - **Kategori & değişim eşleşme rozetleri (`MoveDeck.tsx`, `TeamRosterPanel.tsx`):** Hamle kartlarına `Fiz` / `Özl` / `Drm` ikon rozetleri, Can Dostu Yankısı kuruluysa kenar vurgusu ve değişim panelinde `Lv.` + `Avantajlı` / `Zayıf` / `Dirençli` rozetleri eklendi.
- **Önemli notlar:**
  - Doğrulama: `npm run check` (**64 dosya / 788 test**), `npm run build` ve canlı Playwright (`scripts/qol-phases-check.mjs`, Pastel + Cyber `1366×768` ve mobil `390×844`, `errors: []`, `overflowX: 0`).
- **Görseller:**

![Savaş HUD — Pastel tema, 1366×768 (v0.30)](devlog-assets/v0.30/battle-hud-pastel.png)

![Savaş HUD — Cyber tema, 1366×768 (v0.30)](devlog-assets/v0.30/battle-hud-cyber.png)

![Pokémon Değişim Paneli — Tür uyumu rozetleri (v0.30)](devlog-assets/v0.30/battle-switch-pastel.png)

![Savaş HUD — Mobil görünüm, 390×844 (v0.30)](devlog-assets/v0.30/battle-hud-mobile.png)

---

## v0.31 — Faz 3: Harita HUD, Gruplu Macera Menüsü & İlk Oyuncu Akışı (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Kamp yemeği aktifken hazır yumurta ve balıkçılık zinciri bildirimleri gizleniyordu; `field-tip` bazen `QuestTracker` ile farklı hedef gösteriyordu; Macera menüsündeki 12 düğme gruplanmadan düz diziliyordu; toplanan ganimetler mini haritada kalabiliyor ve balık/meyve noktaları görünmüyordu; bölge panelinde ganimet oranları karşılaşma tablosunun içinde gömülüydü ve P11-01/02/03 ilk oyuncu sürtünmeleri açıktı.
  - *Ne oldu:*
    - **Bağımsız durum çipleri (`OverworldMapView.tsx`, `Exploration.css`):** Geçici `mapBanner` ile kalıcı durum hapları (`campBuff`, `fishingChain`, hazır yumurta/kuluçka, `Sürü Akını`, `Gezgin Gölge`, `%100 Antik Sunak`, onarım) birbirini ezmeden kompakt haplar olarak birlikte görünüyor.
    - **Gruplu Macera Menüsü & akıllı ipucu:** Menü 3 net başlık altında düzenlendi (*Koleksiyon & Takım*, *Meydan Okumalar*, *Yardım & Ayarlar*). `field-tip` artık `QuestTracker` aktifken yalnızca acil durumlarda görünüyor.
    - **Mini harita & Bölge paneli (`SideDrawers.tsx`):** `collectedLoot` / `harvestedBerries` mini haritaya bağlandı; balık iskelesi ve meyve çalıları için tıklanabilir iğneler eklendi. Bölge tür rozetleri Türkçeleştirildi; ganimet oranları ayrı `<details data-drop-rates>` akordeonuna taşındı.
    - **P11-01 / P11-02 / P11-03 düzeltmeleri:** Düşük seviye/tek Pokémon ile salon liderine giderken hazırlık uyarısı (`DialogueBox.tsx` + `SideDrawers.tsx`), Günlük'te yan görev yokken ilk eğitmenin `"Yanına git"` kısayolu (`JournalPanel.tsx`) ve `useOverworldMovement.ts` içinde varışta etkileşim ipucu tazeleme eklendi.
- **Önemli notlar:**
  - Doğrulama: `npm run check` (**64 dosya / 788 test**), `npm run build` ve canlı Playwright (`errors: []`, `overflowX: 0`).
- **Görseller:**

![Harita HUD — Birlikte görünen durum hapları ve Evrim rozeti (v0.31)](devlog-assets/v0.31/map-hud-pastel.png)

![Gruplu Macera Menüsü (v0.31)](devlog-assets/v0.31/menu-grouped-pastel.png)

![Bölge Paneli — Türkçe türler, P11-01 uyarısı ve ayrı ganimet akordeonu (v0.31)](devlog-assets/v0.31/region-panel-pastel.png)

---

## v0.32 — Faz 4: Güncel Rehber & Tam Türkçe Terminoloji Temizliği (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* `GameGuideModal.tsx` içinde kapalı Serbest Arena/Gauntlet/Relic bölümü duruyordu; stat kademesi (`+6`), `"KO!"` etiketi ve bazı rozet adları güncel kodla çelişiyordu; yeni eklenen büyük RPG/savaş sistemleri rehberde yoktu. İnceleme ekranı ve rehberde İngilizce tür/stat etiketleri ile `Stealth Rock` kullanıcı metinleri kalmıştı.
  - *Ne oldu:*
    - **Rehber yenilemesi (`GameGuideModal.tsx`):** Kapalı Arena/Gauntlet/Relic bloğu kaldırıldı. `±4` kademe, `"Bayıltır"` ve `WORLD_REGIONS` üzerinden canlı rozet/seviye şeridi güncellendi. *Can Dostu Yankısı, Dinamik Arena Zemini, Ritmik Balıkçılık Zinciri, Kamp Mutfağı, Yumurta Kuluçkası, Sürü Akını & Gezgin Efsanevi, Özel Çağırma Küresi & XP Şekerleri, Apex Kulesi & Fener Nöbeti* ve yeni kısayollar (`T/M/J`, `C`, `F`, `L`, `R`, `Enter/Boşluk`) eklendi.
    - **Türkçe tutarlılık (`PokemonInspectorModal.tsx`, `battleEngine.ts`, `App.tsx`):** Hamle/havuz türleri `typeNames[t]` ile Türkçeleştirildi, `BST` tooltip'i ve `"Savaş dışı pasif"` etiketi eklendi, `formatStatLabel` ve görünen `"Stealth Rock"` metinleri `"Kaya Tuzağı"` olarak Türkçeleştirildi.
- **Önemli notlar:**
  - Doğrulama: `npm run check` (**64 dosya / 788 test**), `npm run build` ve canlı Playwright (`errors: []`).
- **Görseller:**

![Rehber — Türkçe Tür ve Hasar Matrisi (v0.32)](devlog-assets/v0.32/guide-types-pastel.png)

![Rehber — Güncel Harita ve Savaş Kısayolları (v0.32)](devlog-assets/v0.32/guide-controls-pastel.png)

![Pokémon İnceleme — Türkçe türler ve sade bilgiler (v0.32)](devlog-assets/v0.32/inspector-pastel.png)

---

## v0.33 — Faz 5: Oyuncu Deneyimi (UX), QoL, Takım Reçeteleri & `.json` Dosya Yedeği (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Vahşi savaşta top atmak için her seferinde çantayı açmak gerekiyordu; markette toplu alım (`×5/×10`), çantada akıllı iksir ve toplu XP şekeri kullanımı, harita dock'unda evrim göstergesi, PC'de doğrudan ekle/bırak, Takım Reçeteleri ve `.json` dosya yedeği yoktu. Ayrıca canlı görsel kontrolde Cyber temada `Ayarlar` penceresindeki yedek/ses butonlarında açık krem zemin üstünde beyaz yazı kontrast hatası tespit edildi.
  - *Ne oldu:*
    - **Hızlı Top Atma & Savaş Kısayolları (`MoveDeck.tsx`, `BattleScreen.tsx`, `App.tsx`):** Vahşi savaşta tek tık **`[C]` Hızlı Top At** düğmesi (Master Ball hariç son kullanılan/uygun top, canlı `%XX` olasılık ve `×N` stok); ayrıca `F` (savaş hızı), `L` (günlük), `R` (Can Dostu Yankısı) ve `Enter/Boşluk` (savaş sonu çıkış/tekrar) kısayolları eklendi.
    - **Market & Çanta QoL (`BagAndShopModal.tsx`, `xpCandy.ts`):** Market kartlarına `×5` ve `×10` hızlı alım düğmeleri; çanta açılışında akıllı iksir seçimi (baygın + Revive varsa `Revive`); XP şekeri hedef kartlarında `×5` (`applyXpCandyBatch`) hızlı kullanım ve harita dock portresinde parlayan `★ Evrim` rozeti (`SideDrawers.tsx`).
    - **PC Doğrudan Ekle/Bırak & Takım Reçeteleri (`teamPresets.ts`, `saveSchema.ts`, `OverworldMapView.tsx`, `SideDrawers.tsx`):** Takım `< 4` iken **`Takıma Ekle`**, takım `> 1` iken **`PC'ye Bırak`** düğmeleri. En fazla 3 adet adlandırılabilir, kopya/kayıp üretmeden uygulanan ve kayda yazılan **Takım Reçeteleri** eklendi.
    - **`.json` Dosya Yedeği (`saveHistory.ts`, `GameSettings.tsx`, `App.tsx`):** Boyut (2 MB) ve JSON doğrulamalı **`Dosyaya indir (.json)`** ve **`Dosyadan yükle`** özellikleri eklendi.
    - **Cyber Kontrast Düzeltmesi (`src/game-skin.css`):** `Ayarlar` penceresindeki `section button` ve `Dosyadan yükle` etiketinin sabit krem arka planı tema değişkenlerine (`var(--parchment-hi), var(--soft)`) bağlanarak Pastel ve Cyber temalarda tam okunurluk sağlandı.
- **Önemli notlar:**
  - Yeni dosyalar/testler: `src/utils/teamPresets.ts`, `src/utils/teamPresets.test.ts`, `scripts/qol-phases-check.mjs`.
  - Kayıt uyumluluğu %100 korunmuştur (`SAVE_SCHEMA_VERSION = 3`; `teamPresets` opsiyonel ve güvenli normalize edilir).
  - Doğrulama: `npm run check` (`tsc --noEmit`, `eslint .`, `vitest run` — **64 dosya / 788 test**), `npm run build` ve canlı Playwright (`errors: []`, `overflowX: 0`).
- **Görseller:**

![Çanta — Toplu XP Şekeri kullanımı (v0.33)](devlog-assets/v0.33/bag-multicandy-pastel.png)

![Market — ×5 ve ×10 toplu satın alma (v0.33)](devlog-assets/v0.33/shop-bulk-pastel.png)

![PC Kutusu — Doğrudan Takıma Ekle (v0.33)](devlog-assets/v0.33/pc-direct-pastel.png)

![Takım Reçeteleri — Kaydet, uygula, sil (v0.33)](devlog-assets/v0.33/team-presets-pastel.png)

![Ayarlar — .json Dosya Yedeği, Pastel tema (v0.33)](devlog-assets/v0.33/settings-backup-pastel.png)

![Ayarlar — .json Dosya Yedeği ve düzeltilmiş kontrast, Cyber tema (v0.33)](devlog-assets/v0.33/settings-backup-cyber.png)

---

## v0.34 — İlerleme Tabanlı ve Seviye Farkı Duyarlı Ganimet (Drop) Sistemi (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Savaş sonrası ganimet tablosu (`BATTLE_DROP_TABLE`) 1. harita ile 6. harita arasında tamamen aynıydı; başlangıç bölgesinde `Orta XP Şekeri`, `Seviye Şekeri`, `Ultra Ball`, `Hyper Potion`, `Özel Çağırma Küresi` ve `Altın Hazinesi` düşerek erken oyunu dengesizleştirebiliyordu. Ayrıca çok yüksek seviyeli bir Pokémon ile düşük seviye bölgelerde ganimet kasmaya karşı herhangi bir oran cezası yoktu ve `REWARD_DROP_RATES.md` Bölüm 6 güncel değildi.
  - *Ne oldu:*
    - **Bölge ilerlemesine göre kademeli açılma (`src/utils/battleReceipt.ts`):** `getBattleDropTable(context, { regionOrder, attackerLevel, foeLevel })` eklendi. `BATTLE_DROP_TABLE` geriye dönük uyumluluk için **Bölge 6 (tam / son oyun)** referans tablosu olarak korundu.
      - **Bölge 1:** Yalnızca `Poké Ball`, `Potion`, `Küçük XP Şekeri` (`×0,4`), `Çağırma Parçası` (`×0,7`) ve `Altın Kesesi (+75 G)`. Üst kademe eşyalar kilitli (payın bir kısmı bölgeye uygun alt kademeye aktarılır; vahşi toplam `%29,33`, `Küçük XP Şekeri %5,1`).
      - **Bölge 2:** `Great Ball`, `Super Potion`, `Revive`, `Orta XP Şekeri` (`×0,35`) ve `Büyük Altın Kesesi` açılır.
      - **Bölge 3–5:** `Seviye Şekeri`, `Ultra Ball`, `Hyper Potion`, `Özel Çağırma Küresi` ve `Altın Hazinesi` açılır; çarpanlar Bölge 6'ya kadar kademeli yükselir.
      - **Salon liderleri (`boss`)** kendi bölge havuzunda normalize edilerek uygun seviyede her bölgede `%100` bölgeye uygun ganimet verir. **Apex Kulesi** son oyun içeriği olarak Bölge 6 havuzunu kullanır.
    - **Seviye farkı cezası (`dropLevelGapMultiplier`, `resolveDropAttackerLevel`):** Savaşa katılan veya son vuruşta aktif olan oyuncu Pokémon'ları arasından en yüksek seviye ile rakip takımın en yüksek seviyesi karşılaştırılır (yedekte hiç sahaya girmeyenler ceza yaratmaz; swap-cheese engellenir). Fark `≤3` → `%100`, `4–6` → `%75`, `7–9` → `%50`, `10–13` → `%25`, `≥14` → `%10`.
    - **Savaş bağlantısı ve sonuç notu (`src/App.tsx`):** `awardBattle` çağrı noktaları (yakalama ve zafer) `regionOrder`, `attackerLevel` ve `foeLevel` ile bağlandı; seviye farkı cezası uygulandığında savaş sonuç ekranına açıklayıcı not eklendi.
    - **Bölge Paneli şeffaflığı (`src/components/overworld/SideDrawers.tsx`):** `Savaş sonrası ganimet oranları · Bölge X/6` bölümü artık aktif bölgenin gerçek havuzunu gösterir; kilit açılma bilgisini ve lider Pokémon bölge için fazla yüksek seviyedeyse vurgulu ceza uyarısını (`[data-drop-level-penalty]`) canlı gösterir.
    - **Dokümantasyon & Testler:** `docs/REWARD_DROP_RATES.md` Bölüm 6 güncellendi; `src/utils/battleReceipt.test.ts` dosyasına seviye farkı, swap-cheese engeli, bölge ilerlemesi ve 100.000 deterministik zar testleri eklendi.
- **Önemli notlar:**
  - Kayıt uyumluluğu %100 korunmuştur (`SAVE_SCHEMA_VERSION = 3` değişmedi).
  - Yeni doğrulama betiği: `scripts/drop-progression-check.mjs`.
  - Doğrulama: `npm run check` (`tsc --noEmit`, `eslint .`, `vitest run` — **64 dosya / 791 test**), `npm run build` ve canlı Playwright (`consoleErrors: []`, `pageErrors: []`, `overflowX: 0`).
- **Görseller:**

![Bölge 1 ganimet tablosu — Pastel tema (v0.34)](devlog-assets/v0.34/drop-region1-pastel.png)

![Bölge 1 ganimet tablosu — Cyber tema (v0.34)](devlog-assets/v0.34/drop-region1-cyber.png)

![Bölge 1 yüksek seviye ganimet cezası uyarısı — Pastel tema (v0.34)](devlog-assets/v0.34/drop-penalty-pastel.png)

![Bölge 3 ganimet tablosu — Pastel tema (v0.34)](devlog-assets/v0.34/drop-region3-pastel.png)

![Bölge 3 ganimet tablosu — Cyber tema (v0.34)](devlog-assets/v0.34/drop-region3-cyber.png)

---

## v0.35 — Bölge Paneli Sekmeli RPG Yenilemesi ve Türkçe Bölge Alt Başlıkları (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Bölge bilgileri çekmecesi (`TrainersPanelContent`) eğitmenleri, bölge keşfini, vahşi türleri ve ganimet oranlarını tek parça dikey metin yığını ve kapalı `<details>` kutuları altında gösteriyordu; ganimet listesinde eşya ikonları veya oransal çubuklar yoktu ve bölge alt başlıklarında İngilizce tür adları duruyordu.
  - *Ne oldu:*
    - **Üst Bölge Kartı + Keşif (`.region-hero`):** Rozet ikonu, bölge adı, `Bölge X/6` ve `Vahşi Lv.A–B` rozetleri ile hemen altında tek satırda Evrim Kristali ödüllü keşif çubuğu eklendi.
    - **3 Sekmeli Yapı (`Eğitmenler`, `Vahşi Türler`, `Ganimet`):** Her sekmede canlı sayaç/uyarı rozeti bulunur (`0/5`, `117`, `Bölge 1` veya ceza varsa amber `%10`).
      - **Eğitmenler:** Salon lideri altın çerçeveli öne çıkan karta (hazırlık/uyarı bandı, yatay rozet/parça/kristal/Master Ball ödül çipleri, yenildiyse ustalık sınavları) alındı; bölge eğitmenleri seviye aralığı ve Pokémon sayısıyla kompakt kartlara ayrıldı.
      - **Vahşi Türler:** Gündüz/Gece geçişi ve Shiny bilgi bandı doğrudan görünür hâle getirildi; karşılaşma tablosuna `24×24` mini Pokémon sprite'ları ve renkli vakit etiketleri eklendi.
      - **Ganimet:** Bölge havuzu ve canlı seviye çarpanı kartı (`%100` / `%10` uyarı), 2×2 savaş türü seçici (`Vahşi`, `Sunak`, `Eğitmen`, `Salon Lideri`), `<ItemIcon />` ikonlu ve oransal mini çubuklu ganimet satırları ile Bölge 1–2 için `"Sonraki bölgelerde açılır"` önizleme çipleri eklendi.
    - **Türkçe Alt Başlıklar (`src/data/worldMaps.ts`):** 5 bölgenin alt başlığındaki İngilizce tür adları Türkçeleştirildi (`Çimen`, `Böcek`, `Uçan`, `Su`, `Elektrik`, `Buz`, `Kaya`, `Yer`, `Çelik`, `Karanlık`, `Ateş`, `Ejderha`, `Dövüş`, `Psişik`, `Peri`, `Hayalet`).
    - **Kapat (`X`) Düğmesi Düzeltmesi (`SlideOverDrawer`):** Görsel kontrolde `.region-hero` katmanının arkasında kaldığı fark edilen sağ üst kapat düğmesine `z-10` verildi; Playwright betiğine `elementFromPoint` ile tıklanabilirlik doğrulaması eklendi.
- **Önemli notlar:**
  - Yeni stil dosyası: `src/components/overworld/RegionPanel.css` (Pastel ve Cyber tema uyumlu; `game-skin.css` çakışmasını önlemek için semantik sınıflar).
  - Kayıt uyumluluğu %100 korunmuştur (`SAVE_SCHEMA_VERSION = 3` değişmedi).
  - Doğrulama: `npm run check` (`tsc --noEmit`, `eslint .`, `vitest run` — **64 dosya / 791 test**), `npm run build` ve canlı Playwright (`scripts/drop-progression-check.mjs`, **8 ekran görüntüsü**, `consoleErrors: []`, `pageErrors: []`, `overflowX: 0`, `closeOnTop: true`).
- **Görseller:**

![Bölge Paneli · Eğitmenler — Pastel tema (v0.35)](devlog-assets/v0.35/region-trainers-pastel.png)

![Bölge Paneli · Eğitmenler — Cyber tema (v0.35)](devlog-assets/v0.35/region-trainers-cyber.png)

![Bölge Paneli · Vahşi Türler — Pastel tema (v0.35)](devlog-assets/v0.35/region-wild-pastel.png)

![Bölge Paneli · Ganimet (Bölge 1) — Pastel tema (v0.35)](devlog-assets/v0.35/region-drops-r1-pastel.png)

![Bölge Paneli · Ganimet (Bölge 1) — Cyber tema (v0.35)](devlog-assets/v0.35/region-drops-r1-cyber.png)

![Bölge Paneli · Ganimet seviye cezası (Lv.25) — Pastel tema (v0.35)](devlog-assets/v0.35/region-drops-penalty-pastel.png)

![Bölge Paneli · Ganimet (Bölge 3) — Pastel tema (v0.35)](devlog-assets/v0.35/region-drops-r3-pastel.png)

![Bölge Paneli · Ganimet (Bölge 3) — Cyber tema (v0.35)](devlog-assets/v0.35/region-drops-r3-cyber.png)


---

## v0.36 — Baştan Sona İlerleme, Ekonomi, Görev & Yol Haritası Rework’ü (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Sığ EXP eğrisi (`40 + 8L + 0.25L²`), %75/%100 yedek XP payı, rozet seviye eşiği eksikliği, ucuz altın çağrısı (`500 G`), 0 rozette açık tüm Pokédex havuzu, sınırsız erken PokéMart (`Ultra Ball`, `Hyper Potion`, `Seviye Şekeri`, `Evrim Kristali`), 0 rozette açık Apex Kulesi, lider rövanşında `%100` drop açığı, yenilgide bedava kalkan tamiri ve `120 G` tavanlı hafif ceza nedeniyle oyuncu 5 saatte Lv.60, ~90 çağrı ve 6. haritaya ulaşabiliyordu. Ayrıca v0.6 ile eklenen 12 yeni eğitmen görev sistemine bağlı değildi ve yan görevlerde tekrar önleme yoktu.
  - *Ne oldu:*
    - **EXP Eğrisi, Yumuşak Tavan & Şekerler (`fullPokedexDb.ts`, `progression.ts`, `xpCandy.ts`):** `XP_CURVE = round(55 + 14L + 0.65L² + 0.012L³)` (`Lv.5=143`, `Lv.20=691`, `Lv.50=3880`, `Lv.60=5827`, `Lv.90=15328`). Yedek payı `%45` (3+ rozette `%65`), rövanş XP `%35`, düşük seviye ezme alt sınırı `%8`. **Rozet Seviye Eşiği (`BADGE_LEVEL_CAPS`):** `14 / 22 / 32 / 44 / 56 / 74 / 100` (eşik üstünde XP `%15`, XP Şekeri eşiği aşamaz; eski kayıttaki üst seviyeler düşürülmez). `xpCandyS` `200 XP`, `xpCandyM` `900 XP`.
    - **Ekonomi, Ganimet & Gacha (`gacha.ts`, `gachaPool.ts`, `summonShards.ts`, `battleReceipt.ts`, `releaseReward.ts`, `pokedexResearch.ts`):** Altın çağrısı `1.800 G` (10’lu paket `16.500 G`), Kader İpliği (pity) `60` (eski kayıttaki `60+` pity `59`’a korunur), `15 Çağırma Parçası = 1 Özel Küre`. **4 Kademeli Çağırma Havuzu** (`0 Rozet`: Yaygın/Seyrek BST ≤ 480; `1 Rozet`: +Destansı BST ≤ 550; `2–3 Rozet`: +Bölgesel Efsaneviler BST ≤ 600; `4+ Rozet`: Tam havuz). Çağrılan Pokémon seviyesi takım ortalaması ve rozet eşiğine göre sınırlanır. Rövanş savaşlarında drop `%35`’e düşer ve `Seviye Şekeri` / `Özel Küre` düşmez. Salma ve gizli sunak ödülleri erken kristal enflasyonunu kesecek şekilde dengelendi (gizli sunaklar ayrıca Çağırma Parçası verir).
    - **Salon, Market & Kule Kilitleri (`worldMaps.ts`, `shop.ts`, `apexTower.ts`, `App.tsx`):** `bossChallengeGate` ile salon liderine çıkmadan önce bölgede en az 3 normal eğitmen (Apex Sanctum’da 3/3 elit) yenilmelidir. Eğitmen ve lider altın ödülleri ~%20 dengelendi. PokéMart ürünleri rozet sayısına göre kademeli açılır (`Seviye Şekeri`: `4 Rozet`, `Evrim Kristali`: `3 Rozet`). **Apex Kulesi** `4 Rozet` ile açılır.
    - **Görev Rework & Yol Haritası (`errands.ts`, `adventure.ts`, `roadmap.ts`, `JournalPanel.tsx`):** 12 yeni eğitmen göreviyle toplam **110 benzersiz görev**. Görevler `Keşif / Savaş / Av / Saha` arketiplerine ayrıldı; 4 katmanlı tekrar önleme (aktif arketip + son 2 tamamlanan arketip + `36` adım reddetme soğuması) eklendi. Tüm görevler **+XP ödülü** verir. Yeni **`Yol Haritası`** sekmesi 7 Eğitmen Rütbesi (`Çırak → Apex Şampiyonu`), 6 bölge 5 adım takip şeridi ve 10 tek seferlik Kilometre Taşı Ödülü sunar.
    - **Ödül & Ceza Dengesi (`progression.ts`, `App.tsx`):** İlk kez yakalanan türde tam `%100` XP + keşif altını, temiz zaferde `+%15 XP / +%10 Altın`, galibiyet serisinde (`3+/5+/8+`) artan bonus. Yenilgide `%8` altın cezası (bölge tavanı `250 → 2.000 G`), galibiyet serisi sıfırlanır ve **kırık kalkanlar kampta bedavaya tamir edilmez** (`recoverAfterDefeat`).
    - **Görsel İnceleme Düzeltmeleri:** Cyber temada Macera Günlüğü aktif sekmesi yüksek kontrastlı altın stile alındı (`game-skin.css`); Çağırma Sunağı ve `SummonOdds` paneli artık gerçek rozet havuzunu ve `"Kilitli · 0 tür"` kademelerini birebir yansıtıyor.
- **Önemli notlar:**
  - Kayıt uyumluluğu **%100 korunmuştur** (`SAVE_SCHEMA_VERSION = 3`; `winStreak`, `claimedMilestones` ve `journal.recentArchetypes` opsiyonel ve güvenli normalize edilir).
  - Yeni testler: `src/utils/roadmap.test.ts` (7 test) ve `src/utils/progressionSimulation.test.ts` (5 test: 5 saatlik tempo, 6 bölge tam oyun, anti-repetition, anti-exploit ve v0.35 eski kayıt migrasyonu).
  - Doğrulama: `npm run check` (`tsc --noEmit`, `eslint .` — 0 hata / 0 uyarı, `vitest run` — **66 dosya / 803 test**), `npm run build` ve canlı Playwright (`scripts/progression-rework-check.mjs`, **7 ekran görüntüsü**, `consoleErrors: []`, `pageErrors: []`, `overflowX: 0`).
  - Güncellenen doküman: `docs/REWARD_DROP_RATES.md`.
- **Görseller:**

![Bölge 1 Salon Kilidi ve Seviye Eşiği — Pastel tema (v0.36)](devlog-assets/v0.36/region-gate-pastel.png)

![Macera Günlüğü · Yol Haritası — Pastel tema (v0.36)](devlog-assets/v0.36/roadmap-pastel.png)

![Macera Günlüğü · Yol Haritası (düzeltilmiş aktif sekme kontrastı) — Cyber tema (v0.36)](devlog-assets/v0.36/roadmap-cyber.png)

![Kademeli PokéMart (0 Rozet kilitleri) — Pastel tema (v0.36)](devlog-assets/v0.36/shop-locked-pastel.png)

![Kademeli PokéMart (4 Rozet açık) — Cyber tema (v0.36)](devlog-assets/v0.36/shop-unlocked-cyber.png)

![Çağırma Sunağı · Çırak Havuzu (0 Rozet, 1.800 G, pity 60) — Pastel tema (v0.36)](devlog-assets/v0.36/summon-early-pastel.png)

![Çağırma Sunağı · 10’lu Paket (16.500 G, pity 60) — Cyber tema (v0.36)](devlog-assets/v0.36/summon-cyber.png)


---

## v0.37 — Eğitmen Seviyesi, Dengeli Eğitmen Pasifleri & Yenilenmiş Eğitmen Profili (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Eğitmen Kartı (`TrainerCardModal.tsx`) tek sayfalık sade bir görünümdeydi; Eğitmen Seviyesi, oyun içi pasif avantajlar, unvan/tema özelleştirme, Can Dostu vitrini, kariyer zafer/seri sayaçları yoktu. Ayrıca `Aktif Takım` yanlışlıkla `/6` görünüyordu ve rozet parlatma (`polishLevel`) sayfa yenilenince sıfırlanıyordu.
  - *Ne oldu:*
    - **Eğitmen Seviyesi (`Lv.1 → Lv.50`) ve 8 Dengeli Pasif (`src/utils/trainerProfile.ts`):** Geniş oynamayı (rozet, eğitmen, görev, Pokédex, altın araştırma, keşif, ustalık, kule, yumurta, balık zinciri; salt vahşi zafer katkısı `2.000 XP` ile tavanlı) ödüllendiren eğitmen XP eğrisi eklendi. Savaş hasarını şişirmeyen 8 pasif bağlandı: `Lv.5` Market `-%5`, `Lv.10` Yumurta adımı `-%15`, `Lv.15` Yakalama `+%3`, `Lv.20` Kamp yemeği `+1` hak, `Lv.25` Takım Reçetesi `3 → 4`, `Lv.30` Kalkan onarım `-%20`, `Lv.40` Ganimet şansı `+%5`, `Lv.50` Altın Şampiyon çerçevesi/unvanı.
    - **3 Sekmeli Eğitmen Profili (`TrainerCardModal.tsx`, `TrainerCardModal.css`):**
      - **Genel Bakış:** Tıklanabilir avatar, düzenlenebilir eğitmen adı, aktif unvan, `Lv.X` XP çubuğu, 6 özet metrik, **kalıcı** rozet parlatma (`badgePolish`), düzeltilmiş **Aktif Takım (`X/4`)** ve **Can Dostu (Partner)** vitrini.
      - **Kariyer & Pasifler:** 8 kariyer istatistiği (`Görev X/110`, `Ustalık X/18`, `%100 Bölge X/6`, `Apex Kulesi`, `Balık`, `Altın Dex`, `Yumurta`, `Toplam XP`), 8 pasifin canlı kilit durumu, **10 açılabilir Unvan** ve **5 Kart Teması** (`Klasik Parşömen`, `Zümrüt Çayır`, `Obsidyen Maden`, `Astral Yıldız`, `Altın Şampiyon`).
      - **Düello & Paylaşım:** Hayalet Takım Düellosu + seçili tema, seviye, unvan, rozetler ve 4’lü takımı çizen **gelişmiş PNG kart çıktısı**.
    - **HUD & Oyun İçi Bağlantı (`OverworldMapView.tsx`, `BagAndShopModal.tsx`, `SideDrawers.tsx`, `App.tsx`):** Üst barda tıklanabilir **`Lv.X`** rozeti; PokéMart’ta canlı indirim bandı ve indirimli fiyatlar; PC’de 4. Takım Reçetesi slotu desteği; indirimli kalkan onarımı.
- **Önemli notlar:**
  - Kayıt uyumluluğu **%100 korunmuştur** (`SAVE_SCHEMA_VERSION = 3`; `trainerProfile` opsiyonel ve güvenli normalize edilir; `restoreTeamPresets` 4 slotu korur).
  - Yeni test/betik: `src/utils/trainerProfile.test.ts` (5 test), `scripts/trainer-profile-check.mjs`.
  - Doğrulama: `npm run check` (`tsc --noEmit`, `eslint .` — 0 hata / 0 uyarı, `vitest run` — **67 dosya / 809 test**), `npm run build` ve canlı Playwright (**5 ekran görüntüsü**, `consoleErrors: []`, `pageErrors: []`, `overflowX: 0`).
- **Görseller:**

![Eğitmen Profili · Genel Bakış — Pastel tema (v0.37)](devlog-assets/v0.37/tcard-overview-pastel.png)

![Eğitmen Profili · Kariyer & Pasifler (Zümrüt Çayır teması) (v0.37)](devlog-assets/v0.37/tcard-career-emerald.png)

![Eğitmen Profili · Düello & Paylaşım (Zümrüt Çayır teması) (v0.37)](devlog-assets/v0.37/tcard-duel-emerald.png)

![Eğitmen Profili · Genel Bakış & kalıcı rozet parıltısı — Cyber tema (v0.37)](devlog-assets/v0.37/tcard-overview-cyber.png)

![PokéMart · Eğitmen Lisansı -%5 indirimi ve üst bar Lv.8 rozeti — Cyber tema (v0.37)](devlog-assets/v0.37/shop-discount-cyber.png)

---

## v0.38 — Kapsamlı Profesyonel Denetim Düzeltmeleri, Pokédex Araştırma Arayüzü & Varlık Optimizasyonu (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Baştan sona yapılan profesyonel denetimde; Can Dostu Yankısı ekstra hasarının `useBattle.ts` tarafından ezilmesi, `persistentForm` içinde geçici kalkan (`maxShield`) artışlarının kalıcı kayda şişmesi, `Shiny Tılsımı` ve kamp Shiny yemeklerinin normal vahşi/sunak/iz karşılaşmalarında çalışmaması, son haklı kamp yemeğinin savaş başında harcanıp yakalama bonusunu sıfırlaması, `quickBall` önizlemesinde Eğitmen yakalama pasifinin eksik olması, Apex Kulesi’nde `Can Çekirdeği` iyileştirmesinin ezilmesi ve yenilgide koşunun sıfırlanmaması, `PokedexModal` içinde araştırma görevlerinin görünmemesi, yeni modallarda `Escape`/arka plan hareket kilidi eksikliği, `GameGuideModal`’ın v0.36–v0.37 gerisinde kalması, `DEVLOG.md` kronoloji bozukluğu ve kullanılmayan `.jpg` / dev `.png` harita dosyaları tespit edildi.
  - *Ne oldu:*
    - **Savaş & Veri Bütünlüğü (`useBattle.ts`, `App.tsx`, `saveSchema.ts`, `encounters.ts`):**
      - `onPlayerHit` artık `{ shieldBonus, extraDamage }` döndürür; Can Dostu Yankısı ekstra hasarı doğrudan `newDefHp` hesabına işlenir, ayrı uçan hasar yazısı (`Can Dostu Yankısı`) gösterir ve Apex Kulesi `Keskin Mercek` (`crit-lens`) kalkan kırma bonusuyla birikir.
      - `persistentForm` artık her durumda orijinal takım üyesinin `maxShield` değerini korur ve `shield` değerini buna göre sınırlar (geçici kamp/kule kalkanları kalıcı şişmez).
      - `rollWildIndividual` ve `rollWildPokemonForRegion` artık `shinyMultiplier` parametresi alır; `Shiny Tılsımı` (×2) ve kamp Shiny buff’ı tüm vahşi/sunak/iz karşılaşmalarında çalışır.
      - Kamp yemeği `battleMealRef` üzerinden yalnızca savaş sonuçlandığında (`awardBattle`, `finishDefeat`, erken `leaveBattle`) tüketilir; son hakta bile savaş içi yakalama bonusu ve etiketi korunur. `quickBall` önizlemesine `trainerPerks.catchBonusPct` eklendi.
      - Apex Kulesi `Can Çekirdeği` (%25 iyileştirme) `awardBattle` öncesinde `settledTeam` üzerine uygulanır; yenilgide koşu (`currentFloor = 0`, `relics = []`) sıfırlanıp en yüksek kat rekoru korunur.
    - **Pokédex Araştırma Arayüzü & Modal Kilitleri (`PokedexModal.tsx`, `GlobalModals.tsx`, `App.tsx`, `index.css`):**
      - `PokedexModal` başlığına yüksek kontrastlı altın `★ Altın Dex` sayacı, kartlara tür ikonlarıyla çakışmayan `1/3` / `★ 3/3` araştırma rozeti ve detay paneline 3 maddelik **Araştırma Görevleri** kontrol listesi eklendi.
      - `towerOpen`, `trainerCardOpen`, `hatchedResult` ve `avatarPickerOpen` modalları `modalOpen` ve `useMenuLayer` içine alındı (`Escape` ile kapanır ve açıkken harita hareketi kilitlenir).
    - **Oyun Rehberi & Günlük (`GameGuideModal.tsx`, `DEVLOG.md`):**
      - Rehber v0.36–v0.37 kurallarıyla güncellendi (`%45/%65` yedek XP, `%100` ilk yakalama XP/altın, Rozet Seviye Eşiği `14→100`, Salon Lideri kilidi, `15 Çağırma Parçası = 1 Özel Küre`, `1.800 G / pity 60`, Yol Haritası, Eğitmen Seviyesi `Lv.1–50` ve 8 pasif, Apex Kulesi yenilgi sıfırlaması).
      - `DEVLOG.md` içinde `v0.21` sonrasında kalan ikinci `v0.17 — XP Şekerleri` kaydı kronolojik yerine (`v0.17a`) taşındı.
    - **Paket & Varlık Optimizasyonu:**
      - `SeasonSummary`, `EggHatchModal`, `ApexTowerModal`, `TrainerCardModal`, `EndingCeremony`, `WatchModal` ve `FishingModal` bileşenleri `React.lazy()` ile ayrıldı (`App-*.js`: **1.001,96 kB → 965,50 kB**, `App-*.css`: **140,19 kB → 106,70 kB**).
      - Referanssız 6 ölü `.jpg` harita dosyası (**~5,0 MB**) silindi. `summon-shrine.png` (**2.800 KB → 374 KB**) ve `summon-surge.png` (**1.675 KB → 207 KB**) yüksek kaliteli `.webp` formatına çevrildi ve `SummonModal.tsx` / `SummonReveal.tsx` güncellendi.
- **Önemli notlar:**
  - Kayıt uyumluluğu **%100 korunmuştur** (`SAVE_SCHEMA_VERSION = 3`).
  - Yeni birim testleri eklendi: `src/utils/saveSchema.test.ts` (kalkan şişme engeli) ve `src/data/encounters.test.ts` (`shinyMultiplier`).
  - Doğrulama: `node scripts/validateLayouts.mjs` (**6/6 OK**), `npm run check` (`tsc --noEmit`, `eslint .` — 0 hata / 0 uyarı, `vitest run` — **67 dosya / 811 test**), `npm run build` ve canlı Playwright (`scripts/audit-v38-check.mjs`, **3 ekran görüntüsü**, `consoleErrors: []`, `pageErrors: []`, `overflowX: 0`, `Escape` + hareket kilidi doğrulandı).
- **Görseller:**

![Ulusal Pokédex · Araştırma Görevleri (Altın 3/3) — Pastel tema (v0.38)](devlog-assets/v0.38/pokedex-research-pastel.png)

![Ulusal Pokédex · Araştırma Görevleri (1/3) — Cyber tema (v0.38)](devlog-assets/v0.38/pokedex-research-cyber.png)

![Çağırma Sunağı · WebP optimize arka plan (v0.38)](devlog-assets/v0.38/summon-webp-pastel.png)

---

## v0.39 — Eski Plan, Taslak ve Geçici Doğrulama Dosyalarının Temizlenmesi (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Proje kökünde ve `docs/` altında tamamlanmış 11 eski `IMPROVEMENT_PLAN*` dosyası, taslak raporlar, `.abacusai/` geçici klasörü ve `artifacts/` altında ~411 MB eski derleme/test çıktısı birikmişti.
  - *Ne oldu:* Tüm gereksiz/geçici dosya ve klasörler temizlendi (**~412 MB** disk alanı açıldı). Yalnızca yaşayan dokümanlar (`DEVLOG.md`, `devlog-assets/`, `REWARD_DROP_RATES.md`), kaynak kodu (`src/`, `public/`, `scripts/`, `server/`) ve yapılandırma dosyaları bırakıldı.
- **Önemli notlar:**
  - Silinenler: `artifacts/`, `.abacusai/`, kök dizindeki `IMPROVEMENT_PLAN.md`–`IMPROVEMENT_PLAN_9.md` (9 dosya) ve `docs/` altındaki `IMPROVEMENT_PLAN_10.md`, `IMPROVEMENT_PLAN_11.md`, `PLAYTEST_11.md`, `REWORK_PROGRESS.md`, `Gatcha_Gelisim_Raporu.html`, `Gorev_Takibi_Taslagi.html`.
  - Görsel veya oynanış değişikliği yoktur; kayıt uyumluluğu %100 korunmuştur.
  - Doğrulama: `npm run check` (`tsc --noEmit`, `eslint .`, `vitest run`) hatasız geçti.


---

## v0.40 — Faz 1: Varlık Optimizasyonu, Dinamik `assetUrl`, Alt Yol & GitHub Temeli (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Sprite ve hamle ikonları kök dizine (`/sprites/...`) sabitlenmişti (`GitHub Pages` alt yolunda 404 veriyordu), `src/assets/forms/` içindeki 324 PNG toplam **44,42 MB** tutuyordu, `.env.example`, `LICENSE`, kapsamlı `README.md` ve CI iş akışı yoktu.
  - *Ne oldu:*
    - `src/utils/assetUrl.ts` (`resolveSpriteUrl`, `spriteUrl`, `hasPartnerGifs`) ve `assetUrl.test.ts` oluşturuldu; `pokemonData.ts`, `MoveIcon.tsx`, `Companion.tsx`, `index.html` ve `vite.config.ts` (`base: process.env.VITE_BASE_PATH ?? './'`) dinamik yola geçirildi.
    - `src/assets/forms/` içindeki **324 PNG → WebP** dönüştürüldü (**44,42 MB → 9,52 MB, %78,6 tasarruf**); `biome-props.png` (**390,7 KB → 80,3 KB**) ve `field-interactions.png` (**310,7 KB → 54,4 KB**) WebP yapıldı. Pixel-art `partner/*.gif` dosyaları WebP'de büyüdüğü için korunup gitignore'a alındı; `hasPartnerGifs` ile statik yayında 404 konsol hatası önlendi.
    - `public/favicon.webp`, `public/sprites/_headers`, `gatcha/.env.example`, kök `LICENSE` (MIT + Pokémon IP bildirimi), yenilenmiş `README.md` ve `.github/workflows/ci.yml` eklendi.
- **Önemli notlar:**
  - Kayıt uyumluluğu %100 korunmuştur (`SAVE_SCHEMA_VERSION = 3`).
  - Doğrulama: `validateLayouts.mjs` (6/6 OK), `npm run check` (0 hata / 0 uyarı), `npm run build` hatasız geçti.

---

## v0.41 — Faz 2: Yeni Supabase Projesi, RLS Şeması, "Beni Hatırla" Auth & 3 Slot Bulut Kayıt (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Oyun yalnızca tarayıcı `localStorage` kaydı tutuyordu; günlük ücretsiz çağırma yalnız Vite dev/preview sunucusunda (`/api/summon/daily`) çalışıp statik web sitelerinde 404 hatasına düşüyordu.
  - *Ne oldu:*
    - Yeni Supabase projesi **`pokebattle-stadium`** (`pnviwvtxjaywboyfodxl`, `eu-central-1`, `ACTIVE_HEALTHY`) oluşturuldu.
    - `0001_init_pokebattle_schema.sql` migrasyonu uygulandı: `profiles`, `game_saves` (3 slot, iyimser eşzamanlılık `revision`), `daily_summon_claims`, `touch_updated_at()`, `get_daily_summon_status()`, `claim_daily_summon()` (`SECURITY INVOKER`, `SET search_path = ''`, sıkı `auth.uid()` RLS).
    - `src/services/supabaseClient.ts` (`authStorage` ile **Beni Hatırla**: açıkken `localStorage`, kapalıyken `sessionStorage`), `src/services/authService.ts`, `src/services/cloudSave.ts` ve testleri (`authStorage.test.ts`, `cloudSave.test.ts`) eklendi.
    - `src/hooks/useDailySummon.ts` 3 katmanlı hibrit moda geçirildi: **Supabase UTC RPC → dev `/api/summon/daily` → statik yerel UTC pencere fallback'i**.
- **Önemli notlar:**
  - Supabase `get_advisors` hem **security** hem **performance** için **`0` uyarı** (`lints: []`) döndürdü (gereksiz `idx_game_saves_user_slot` indeksi düşürüldü).
  - Kayıt anahtarı asla `service_role` içermez; yalnızca `sb_publishable_...` istemci anahtarı kullanılır.

---

## v0.42 — Faz 3: Kapak Ekranı, Hesap Arayüzü, Onboarding & Hata Kurtarma (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Yeni oyuncular doğrudan başlangıç seçimine, eski oyuncular doğrudan haritaya atılıyordu; giriş/kayıt/slot ekranı, yasal fan projesi bildirimi, ilk görev yönlendirmesi ve bozuk kayıt kurtarma düğmeleri yoktu.
  - *Ne oldu:*
    - **Kapak Ekranı (`TitleScreen.tsx`, `TitleScreen.css`):** Giriş Yap / Kayıt Ol, `Beni Hatırla`, Şifremi Unuttum, **Misafir Olarak Oyna**, `.json` yedek yükleme, giriş sonrası **3 Kayıt Slotu** (takım portreleri, rozet, süre, yerel kaydı slota aktarma, silme) ve Çıkış Yap.
    - **Oyun içi hesap & kurtarma:** Üst barda bulut/misafir rozeti, Ayarlar ve mobil hamburger menüde `Hesap & Bulut` / `Kapak ekranı & slotlar`, `CloudConflictModal.tsx`, `AboutDisclaimerModal.tsx`, `FirstStepsGuide.tsx` (atlanabilir 3 adım) ve `main.tsx` `GameErrorBoundary` kurtarma düğmeleri (`.json` indir, önceki yedeğe dön, hatayı kopyala, yeniden yükle).
    - **Görsel inceleme düzeltmeleri:** `TitleScreen` alt başlığındaki backtick temizlendi; `FirstStepsGuide` masaüstü dock çakışması giderildi (`sm:bottom-[82px] sm:left-4`) ve CSS değişkenli yarı saydam arka plan yerine opak `bg-[var(--paper)]` + altın çerçeve uygulandı.
- **Önemli notlar:**
  - `?qa=1` geliştirme kancası Kapak Ekranı'nı atlayarak eski tüm QA betikleriyle %100 uyumluluğu korur.
  - Doğrulama: `release-auth-check.mjs` (**`ok: true`**, `overflowPastel: 0`, `overflowCyber: 0`, `overflowMobile: 0`, `consoleErrors: []`, `pageErrors: []`).
- **Görseller:**

![Kapak Ekranı — Pastel tema (v0.42)](devlog-assets/v0.42/title-pastel.png)

![Kapak Ekranı & Kayıt Ol — Cyber tema (v0.42)](devlog-assets/v0.42/title-register-cyber.png)

![Kapak Ekranı — Mobil 390×844 (v0.42)](devlog-assets/v0.42/title-mobile-pastel.png)

![Harita & İlk Adımlar Rehberi — Cyber tema (v0.42)](devlog-assets/v0.42/map-first-steps-cyber.png)

---

## v0.43 — Faz 4: Çift Dil Sistemi (`TR / EN` — i18n) (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Arayüz yalnızca Türkçeydi ve uluslararası oyuncular için dil değiştirme seçeneği yoktu.
  - *Ne oldu:*
    - Tip güvenli `src/i18n/` altyapısı (`tr.ts`, `en.ts`, `enContent.ts`, `index.tsx`, `i18n.test.ts`) kuruldu; `localStorage('pokebattle.lang')` ve Supabase `profiles.language` ile senkronlanır.
    - `TitleScreen`, `AboutDisclaimerModal`, `CloudConflictModal`, `FirstStepsGuide`, `GameSettings` (Türkçe/English seçici), `StarterLabModal`, `OverworldMapView` (üst bar, menü, alt dock), `SideDrawers`, `StanceAndSynergyBar`, `MoveDeck`, `BagAndShopModal`, `PokedexModal`, `SummonModal`, `main.tsx` ve `authService.ts` `useI18n()` ile TR/EN uyumlu hâle getirildi.
- **Önemli notlar:**
  - Varsayılan dil `'tr'` korunduğu için mevcut tüm 820 test bozulmadan kaldı; `i18n.test.ts` anahtar ve `{var}` yer tutucu eşitliğini doğrular.
  - Doğrulama: `npm run check` (**71 dosya / 823 test geçti**, 0 hata / 0 uyarı) ve `i18n-check.mjs` (`ok: true`, `titleOverflow: 0`, `mapOverflow: 0`, `consoleErrors: []`).
- **Görseller:**

![Kapak Ekranı — English (v0.43)](devlog-assets/v0.43/title-en.png)

![Harita — English HUD (v0.43)](devlog-assets/v0.43/map-en.png)

![Ayarlar — English & Hesap bölümü (v0.43)](devlog-assets/v0.43/settings-en.png)

---

## v0.44 — Faz 5: SEO, PWA, Paket Bölme & 4 Çözünürlük Mobil Matris (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* `index.html` içinde Open Graph / Twitter / meta description / manifest yoktu, Service Worker yoktu, `App-*.js` tek pakette ~1 MB iniyordu ve açılış ekranı düz metindi.
  - *Ne oldu:*
    - `public/og-cover.webp` (`1200×630`, 81,3 KB), `public/icon-192.png`, `public/icon-512.png`, `public/manifest.webmanifest`, `public/robots.txt`, `public/sw.js` (PROD'da kayıtlı; Supabase/API istekleri hariç) ve `index.html` SEO/sosyal kart etiketleri eklendi.
    - `MapScreen` ve `BattleScreen` bileşenleri `React.lazy()` ile ayrıldı (`App-*.js`: **1.001,96 kB → 487,59 kB (-%51,3)**; `App-*.css`: **140,19 kB → 15,31 kB (-%89,1)**; sıfır chunk uyarısı!).
    - `main.tsx` içine markalı animasyonlu Poké Ball splash ekranı (`BrandedSplash`) eklendi; dar mobil hamburger menüsüne `Kapak ekranı & slotlar` düğmesi eklendi.
- **Önemli notlar:**
  - Doğrulama: `mobile-matrix-check.mjs` (**`ok: true`**: `360×740`, `390×844`, `844×390`, `1280×800` tümünde `titleOverflow: 0`, `mapOverflow: 0`, `consoleErrors: []`, `pageErrors: []`).
- **Görseller:**

![Mobil 360×740 Harita Görünümü (v0.44)](devlog-assets/v0.44/map-360x740.png)

![Mobil Yatay 844×390 Harita Görünümü (v0.44)](devlog-assets/v0.44/map-844x390.png)


---

## v0.45 — Canlı Supabase Uçtan Uca (E2E) Doğrulaması, Biyom/Boss Müziği & Yayın Hazırlığı (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Supabase Auth (`Beni Hatırla`, Çıkış Yap), 3 slot bulut kayıt ve günlük çağırma UTC RPC entegrasyonu gerçek bir canlı hesap üzerinde uçtan uca sınanmamıştı; İngilizce harita görünümünde 3 küçük Türkçe etiket (`Bölge 01`, `Bölgeler`, `Sürü:`) ve `FirstStepsGuide` yarı saydam arka plan sorunu vardı.
  - *Ne oldu:*
    - **İngilizce Harita & Kontrast Cilası (`OverworldMapView.tsx`, `FirstStepsGuide.tsx`):** Kalan tüm üst bar / sürü etiketleri `useI18n()` ile TR/EN yapıldı; `FirstStepsGuide` opak `bg-[var(--paper)]` + altın çerçeveye alındı.
    - **Biyom & Boss Müziği (`soundEngine.ts`, `App.tsx`):** 6 biyoma göre armonik transpozisyon ve `148 BPM` Salon Lideri / Apex / Fener Nöbeti `boss` parçası eklendi (sıfır ek dosya yükü).
    - **Canlı Supabase E2E Doğrulaması (`scripts/supabase-auth-e2e-check.mjs`, `scripts/supabase-session-verify.mjs`):** Gerçek `pnviwvtxjaywboyfodxl` projesinde baştan sona doğrulandı:
      - `Kayıt Ol` → E-posta doğrulama bildirimi (`consoleErrors: []`).
      - `Giriş Yap` (`☑ Beni Hatırla`) → Token **yalnızca `localStorage`'da**; `page.reload()` sonrası **şifre sormadan** oturum korundu.
      - `Slot 1` Yeni Macera → Charmander + günlük ücretsiz çağırma RPC (`daily_summon_claims` satırı ve `Pincurchin` ile **`revision: 1 → 2`**, `public.game_saves` otomatik bulut senkronu) doğrulandı.
      - `Çıkış Yap` → Hem `localStorage` hem `sessionStorage` temizlendi; `page.reload()` giriş formunu gösterdi.
      - `Giriş Yap` (`☐ Beni Hatırla` kapalı) → Token **yalnızca `sessionStorage`'da**.
      - Test kullanıcısı `auth.users` üzerinden silinerek veritabanı tertemiz bırakıldı (`0` kullanıcı / `0` profil / `0` kayıt / `0` makbuz).
    - **GitHub & Cloudflare Altyapısı:** `https://github.com/qinlen/pokebattle-stadium` (Actions `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` değişkenleri ve GitHub Pages `workflow` modu açık) ve `https://pokebattle-stadium.pages.dev` oluşturuldu.
- **Önemli notlar:**
  - Doğrulama: `npm run check` (**71 dosya / 823 test**, 0 hata / 0 uyarı), `npm run build`, `i18n-check.mjs`, `mobile-matrix-check.mjs` (4 çözünürlük, `overflow: 0`) ve canlı Supabase E2E (`ok: true`, `consoleErrors: []`, `pageErrors: []`).
  - Tek kalan manuel adım: Windows Git Credential Manager'daki `qinlen2` yerine `qinlen` kimliğiyle `git push -u origin main` (ardından GitHub Actions `https://qinlen.github.io/pokebattle-stadium/` adresini otomatik yayınlar).
- **Görseller:**

![İngilizce Harita & Opak İlk Adımlar Kartı (v0.45)](devlog-assets/v0.43/map-en.png)

![Bulut Kayıt Slotları · Dolu Slot 1 (Charmander + Pincurchin) — Pastel (v0.45)](devlog-assets/v0.45/cloud-slots-filled-pastel.png)

![Bulut Kayıt Slotları · Dolu Slot 1 — Cyber (v0.45)](devlog-assets/v0.45/cloud-slots-filled-cyber.png)


---

## v0.46 — Çağırma Sunağı & Olasılıklar Paneli Tam TR/EN Çevirisi ve Yayın Temizliği (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* İngilizce modda (`EN`) Çağırma Sunağı ve Olasılıklar panelindeki alt başlıklar, Kader İpliği, Parça Birleştirme Tezgâhı, `Ücretsiz çağır` düğmesi, nadirlik etiketleri, IV dağılımı ve arama kutusu Türkçe kalıyordu. Ayrıca ilk boş `qinlen/pokebattle-stadium-init` deposu açıktı.
  - *Ne oldu:*
    - `src/i18n/tr.ts`, `src/i18n/en.ts`, `SummonModal.tsx` ve `SummonOdds.tsx` güncellenerek Çağırma Sunağı ve Olasılıklar panelinin tüm metinleri, nadirlik etiketleri (`Common / Uncommon / Rare / Epic / Legendary`), tür adları ve sayı/yüzde biçimleri %100 TR/EN hâline getirildi.
    - Boş `qinlen/pokebattle-stadium-init` deposu arşivlendi (`archived: true`).
    - Güncellenen kaynak kodu `qinlen/pokebattle-stadium` deposuna, canlı üretim derlemesi ise `qinlen/qinlen.github.io` (`https://qinlen.github.io/`) deposuna resmi GitHub Git Data API ile yayınlandı.
- **Önemli notlar:**
  - Varsayılan `'tr'` metinleri birebir korunmuştur; kayıt uyumluluğu %100 korunmuştur (`SAVE_SCHEMA_VERSION = 3`).
  - Doğrulama: `npm run check` (`tsc --noEmit`, `eslint .`, `vitest run`), `npm run build` ve canlı `https://qinlen.github.io/` Playwright duman testi (`dailyBtnText: "Free Summon"`, `failedRequests: []`, `consoleErrors: []`).
- **Görseller:**

![Canlı Çağırma Sunağı & Olasılıklar — %100 English (v0.46)](devlog-assets/v0.45/live-summon-en.png)


---

## v0.47 — Seviye 1 + Seviye 2 Anti-Cheat & Sunucu-Otoriteli Sıralama Ekonomisi (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Bulut hesabıyla giriş yapan oyuncular `Yerel Kaydı Aktar` veya Ayarlar'daki kod/`.json` yükleme ile düzenlenmiş kayıtları buluta gönderebiliyordu; `public.game_saves` tablosuna istemciden doğrudan `INSERT` / `UPDATE` açıktı ve market/küre üretimi/çağırma (gacha) RNG işlemleri tamamen tarayıcıda çalışıyordu.
  - *Ne oldu:*
    - **Veritabanı Sertleştirme (`0002_server_authority_and_anticheat.sql`):**
      - Özel `private` şemasında istemciye kapalı kataloglar oluşturuldu (`shop_catalog`: 12 ürün, `valid_regions`: 6, `valid_badges`: 6, `valid_starters`: 29, `valid_trainers`: 23, `gacha_species`: 1.023, `valid_species`: 1.187 tür ve `anti_cheat_events` günlüğü).
      - `public.game_saves` üzerinde `authenticated` rolünün doğrudan `INSERT` ve `UPDATE` yetkisi **tamamen kaldırıldı** (`42501 permission denied`). Yalnızca `SELECT` ve `DELETE` kaldı.
      - Salt-eklenir `public.economy_ledger` (işlem defteri) ve yalnızca doğrulanmış (`is_verified = true`) kayıtları gösteren `public.leaderboard_entries` tabloları eklendi.
      - **7 Sunucu RPC Fonksiyonu (`set search_path = ''`, açık `auth.uid()` kontrolü):** `rpc_create_cloud_slot` (temiz başlangıç zorlaması, başlangıç envanterini sunucuda sıfırdan yazar), `rpc_sync_cloud_save` (şema/tür/IV/EV/envanter tavanı + zaman-tabanlı altın/kristal/küre/parça/masterball/rozet/kule/seviye/efsanevi sıçrama denetimi + sunucu gacha sayaç koruması), `rpc_shop_buy`, `rpc_shop_sell`, `rpc_craft_summon_orb`, `rpc_gacha_pull` (tüm RNG, shiny, IV, garanti sayacı ve 12 saatlik UTC günlük hak kilidi sunucuda) ve `rpc_get_leaderboard`.
    - **İstemci & Arayüz Kilidi (`cloudSave.ts`, `authService.ts`, `gachaPool.ts`, `TitleScreen.tsx`, `GameSettings.tsx`, `App.tsx`, `i18n`):**
      - `Yerel Kaydı Aktar` butonu ve `handleImportGuestToSlot` kaldırıldı; bulut slot ekranında **`Dereceli Bulut Koruması`** kalkan bandı ve şüpheli slotlarda **`İncelemede (kod)`** uyarı rozeti eklendi.
      - Bulut hesabında Ayarlar ekranındaki yerel kod/`.json` yükleme ve anlık görüntü geri alma kapatıldı; yalnızca **salt-okunur `.json` arşiv indirme** bırakıldı (Misafir modu ve `?qa=1` testleri etkilenmedi).
      - Bulut kullanıcılarında `Yeni Macera Başlat`, Market Al/Sat, Küre Birleştirme ve Çağırma işlemleri doğrudan sunucu RPC'lerine bağlandı.
      - Supabase Auth hata çevirisine `over_email_send_rate_limit` ve `email_address_not_authorized` için açık TR/EN mesajlar eklendi.
- **Önemli notlar:**
  - Doğrulama:
    - `npm run check` (**71 dosya / 824 test geçti**, 0 TS hatası, 0 ESLint uyarısı), `validateLayouts.mjs` (6/6 OK), `npm run build` başarılı.
    - Canlı Supabase E2E (`scripts/supabase-anticheat-e2e.mjs`): **21/21 doğrulama geçti** (doğrudan `INSERT`/`UPDATE` `42501` ile engellendi, sahte başlangıç reddedildi, başlangıç altını `400`'e zorlandı, market al/sat/kilit/masterball kontrolleri, sunucu günlük çağırma + çift talep reddi, küre üretimi, meşru senkronun liderlik tablosunda görünmesi, hileli `gold_spike` kaydının reddedilip bayraklanması ve liderlik tablosundan çıkarılması doğrulandı).
    - Playwright (`release-auth-check.mjs`, `i18n-check.mjs`, `v047-ranked-ui-shots.mjs`): **`ok: true`**, `hasImportLocalBtn: 0`, `settingsImportBtns: 0`, `hasFlaggedBadge: 1`, `consoleErrors: []`, `pageErrors: []`.
    - Geçici E2E hesabı (`anticheat.e2e@pokebattle-stadium.pages.dev`) ve test izleri silindi (`salihcetin.gozeker@gmail.com` korundu).
    - `get_advisors`: performans tarafında yalnızca 3 yeni tablonun henüz sorgulanmamış olmasından kaynaklı `INFO unused_index`; güvenlik tarafında ise kasıtlı `SECURITY DEFINER` RPC bildirimleri ve ücretsiz planda kapalı `auth_leaked_password_protection` dışında hata yok.
- **Görseller:**

![Bulut Slotları · Dereceli Bulut Koruması & İncelemede Rozeti — Pastel (v0.47)](devlog-assets/v0.47/cloud-slots-ranked-pastel.png)

![Bulut Slotları · Dereceli Bulut Koruması & İncelemede Rozeti — Cyber (v0.47)](devlog-assets/v0.47/cloud-slots-ranked-cyber.png)

![Ayarlar · Bulut Hesabı Salt-Okunur Arşiv & İçe Aktarma Kilidi — Cyber (v0.47)](devlog-assets/v0.47/settings-ranked-lock-cyber.png)

![Ayarlar · Pastel Tema (v0.47)](devlog-assets/v0.47/settings-ranked-lock-pastel.png)


---

## v0.48 — Zorunlu & Doğrulanmış Eğitmen Adı (3–16 Karakter, Özel Karakter Yasak) (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Yeni macera başlatırken (`StarterLabModal`) eğitmen adı alanı `<details>` içinde gizliydi, boş bırakılabiliyordu (varsayılan `Eğitmen` atanıyordu) ve özel karakter / boşluk sınırlaması yoktu; sunucu doğrulamasında (`private.validate_save_structure`) eğitmen adı format kontrolü bulunmuyordu.
  - *Ne oldu:*
    - **Ortak Doğrulayıcı (`src/utils/trainerName.ts`, `trainerName.test.ts`):** `3–16 karakter`, yalnızca harf (Türkçe `ÇçĞğİıÖöŞşÜü` dahil) ve rakam (`0–9`); özel karakter, boşluk ve emoji reddedilir.
    - **Sunucu Doğrulaması (`0003_trainer_name_validation.sql`):** `private.validate_save_structure` içinde `trainerName` için `^[A-Za-z0-9ÇçĞğİıÖöŞşÜü]{3,16}$` kontrolü eklendi (`invalid_trainer_name`); `private.compute_career_stats` 16 karakter sınırına çekildi. `generateServerAuthorityMigration.mjs` eşitlendi.
    - **Arayüz & Zorunluluk (`StarterLabModal.tsx`, `TrainerCardModal.tsx`, `App.tsx`, `i18n`):**
      - Eğitmen adı girişi `<details>` dışına çıkarılarak doğrudan görünür, **`Zorunlu`** etiketli, canlı **`X/16`** sayaçlı ve yeşil onaylı karta taşındı.
      - Boş, 1–2 karakter veya özel karakterli adlarda **`Başla`** düğmesi ilerlemiyor, karta kaydırıp anlık kırmızı hata mesajı (`role="alert"`) gösteriyor ve alt önizleme satırında geçersiz adı yankılamıyor.
      - Eğitmen Kartı üzerinden ad değiştirme de aynı `3–16` kuralına bağlandı.
      - Mevcut üretim Playwright betikleri (`release-auth-check`, `i18n-check`, `mobile-matrix-check`, `live-smoke-check`, `v047-ranked-ui-shots`, `supabase-auth-e2e-check`) geçerli `Ash99` adı girecek şekilde güncellendi.
- **Önemli notlar:**
  - Mevcut slot (`Qinlen`) kurala tam uygundur. `qaActive` yalnızca geliştirme `?qa=1` oturumlarında varsayılan ad verir; üretim derlemesinde her yeni oyuncu geçerli ad girmek zorundadır.
  - Doğrulama:
    - `npm run check` (**72 dosya / 827 test geçti**, 0 hata / 0 uyarı), `validateLayouts.mjs` (6/6 OK), `npm run build` başarılı.
    - Canlı Supabase doğrulaması: `""`, `"Ab"`, `"Ash@99"`, `"Ash 99"`, `"VeryLongTrainerName123"` → `invalid_trainer_name`; `"Qinlen"` ve `"Çağlar99"` → `null` (geçerli).
    - Playwright (`release-auth-check`, `i18n-check`, `mobile-matrix-check`, `v048-trainer-name-check`): tümü **`ok: true`**, `mobileOverflow: 0`, `consoleErrors: []`, `pageErrors: []`.
- **Görseller:**

![Başlangıç Laboratuvarı · Geçersiz Özel Karakter Hatası — Pastel (v0.48)](devlog-assets/v0.48/starter-name-error-pastel.png)

![Başlangıç Laboratuvarı · Geçerli Türkçe+Rakam Ad — Pastel (v0.48)](devlog-assets/v0.48/starter-name-valid-pastel.png)

![Başlangıç Laboratuvarı · Geçerli Ad — Cyber (v0.48)](devlog-assets/v0.48/starter-name-valid-cyber.png)

![Başlangıç Laboratuvarı · Mobil 390×844 Hata Görünümü (v0.48)](devlog-assets/v0.48/starter-name-mobile.png)

## v0.49 — "Devam Et" Sonrası Kapak Ekranına Geri Düşme Hatası Düzeltildi (25.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Kayıtlı slotta **Devam Et**'e basınca sayfa yenileniyor, kısa süre "Arena hazırlanıyor…" ekranı görünüyor, sonra oyuncu tekrar kapak ekranına dönüyordu. Sebep: tek seferlik giriş işareti (`sessionStorage['pokebattle.enter']`) ekran durumunun başlatıcısı içinde okunup hemen siliniyordu. React StrictMode ilk render'ı iki kez çalıştırdığı için ikinci çalıştırma işareti bulamıyor ve ekranı `title` yapıyordu. Aynı hata boş slotta "Yeni Macera" akışını da etkiliyordu. Ayrıca `App.tsx` içinde `lazy`, `react` importundan önce kullanıldığı için geliştirme sunucusu açılışta `Cannot access 'lazy' before initialization` hatasıyla çöküyordu.
  - *Ne oldu:*
    - `App.tsx`: Başlatıcı artık işareti yalnızca okuyor; silme işi ilk `useEffect`'e taşındı. Devam Et → harita, Yeni Macera → başlangıç ekranı her seferinde doğru açılıyor. İşaret kullanıldıktan sonra temizlendiği için sonraki normal yenilemeler yine kapak ekranından başlıyor.
    - `App.tsx`: `react` importu dosyanın en üstüne alındı (geliştirme sunucusu çökmesi giderildi).
    - Yeni tarayıcı testi: `scripts/continue-reload-check.mjs`.
- **Önemli notlar:**
  - Kayıt biçimi değişmedi; mevcut kayıtlar ve bulut slotları olduğu gibi çalışır.
  - Doğrulama: `npm run check` (**72 dosya / 827 test geçti**). `continue-reload-check` düzeltilmiş kodla geçti, eski kodla aynı adımda kaldı (hatanın kaynağı doğrulandı).
- **Görseller:**

![Devam Et sonrası yenilemede harita açık kalıyor (v0.49)](devlog-assets/v0.49/continue-map.png)

---

## v0.50 — Benzersiz Eğitmen Adı Kontrolü & Slot Yükleme/Silme Geri Dönme Hatası (26.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Eğitmen adı olarak aynı ad (ör. `Qinlen` / `qinlen` / `QINLEN` veya başka bir oyuncunun/slotun adı) hem istemcide hem Supabase tarafında tekrar kullanılabiliyordu. Ayrıca kayıtlı slota **Devam Et**'e veya eski kaydı silip **Slot 1**'e tekrar tıklandığında tam sayfa yenileme (`window.location.reload()`) nedeniyle kısa süre yükleme ekranı görünüp tekrar slot listesine düşme veya silinen slotun yerel önbellekle çakışarak açılamaması yaşanıyordu.
  - *Ne oldu:*
    - **Ortak Benzersizlik Doğrulayıcısı (`src/utils/trainerName.ts`, `trainerName.test.ts`):** Büyük/küçük harf ve Türkçe `İ`/`i` birleşik nokta farklarını normalize eden `trainerNameKey`, `isTrainerNameTaken` ve `validateTrainerName` içinde `duplicate` hatası eklendi.
    - **Canlı Supabase Kuralı (`supabase/migrations/0004_unique_trainer_name.sql`):** `private.trainer_name_key`, `public.game_saves` üzerinde benzersiz indeks (`game_saves_trainer_name_unique_idx`), `public.rpc_check_trainer_name` ve `rpc_create_cloud_slot` / `rpc_sync_cloud_save` içinde `trainer_name_taken` (anti-cheat bayrağı koymadan reddeden) kontrolü canlı projeye (`pnviwvtxjaywboyfodxl`) uygulandı.
    - **İstemci & Arayüz (`cloudSave.ts`, `StarterLabModal.tsx`, `TrainerCardModal.tsx`, `tr.ts`, `en.ts`):** Debounced sunucu uygunluk kontrolü, anlık kırmızı çift ad uyarısı (giriş odak kenarlığı da `--danger`), çift tıklama kilidi ve Eğitmen Kartı'nda kendi mevcut adına izin veren benzersiz ad kontrolü eklendi. Sürüm etiketi `v0.50` olarak güncellendi.
    - **Slot Geçişi & Silme Düzeltmesi (`App.tsx`, `TitleScreen.tsx`):** `App` / `AppInner` ayrımıyla `window.location.reload()` yerine bellek içi temiz oturum sıfırlaması (`onResetSession`) kullanıldı; auth oturumu ve slot listesi sıfırlama boyunca korunduğu için slot açma/silme/yeniden açma kesintisiz çalışıyor. Aktif slot silindiğinde yerel önbellek (`SAVE_KEY`, `EXPLORED_STORAGE_KEY`, `GACHA_STORAGE_KEY`, snapshot, `pokebattle.slotRev`) temizleniyor. Slot düğmelerinde yükleme kilidi (`busySlot`) ve hata uyarısı (`slotError`) eklendi.
- **Önemli notlar:**
  - Canlı Supabase doğrulaması: `private.trainer_name_key('Qinlen') = private.trainer_name_key('qinlen')`, `İSTANBUL`/`istanbul`, `Çağlar`/`çağlar` eşleşmesi `true`; `game_saves_trainer_name_unique_idx` ve `rpc_check_trainer_name` doğrulandı.
  - Doğrulama:
    - `npm run check`: **72 test dosyası / 828 test geçti**, `tsc --noEmit` ve `eslint .` 0 hata.
    - `npm run build`: hatasız geçti.
    - Playwright: `v048-trainer-name-check.mjs` (`ok: true`, `mobileOverflow: 0`), `continue-reload-check.mjs` (`OK`), `v050-unique-name-and-slot-check.mjs` (`ok: true`, 0 konsol/sayfa hatası).
- **Görseller:**

![Başlangıç Laboratuvarı · Çift Eğitmen Adı Engelleme — Pastel (v0.50)](devlog-assets/v0.50/duplicate-name-pastel.png)

![Başlangıç Laboratuvarı · Çift Eğitmen Adı Engelleme — Cyber (v0.50)](devlog-assets/v0.50/duplicate-name-cyber.png)

![Slot 1 Silinip Tekrar Açıldığında Harita Açık Kalıyor (v0.50)](devlog-assets/v0.50/slot-reopen-map.png)

---

## v0.51 — Oyun İçi Güncelleme & Büyük Kaynak Ön-Yükleyici (26.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Yeni sürüm çıktığında oyuncular eski Service Worker önbelleğiyle karşılaşabiliyordu; büyük harita/savaş arka planları ve gelecekteki videolar ilk girişte tek tek çekiliyordu.
  - *Ne oldu:*
    - **Build-Time Manifest (`vite.config.ts`, `src/utils/appVersion.ts`):** Her üretim derlemesinde `APP_VERSION` (`v0.51`), deterministik `buildId` (`v0.51-20ec60b5`), tüm videolar (`.mp4/.webm/.ogv`), **≥ 80 KB** büyük görseller ve `MapScreen` / `BattleScreen` kod parçalarını listeleyen `dist/asset-manifest.json` (~7.0 MB) otomatik üretiliyor.
    - **Ön-Yükleyici Motoru (`src/utils/assetPreloader.ts`, `assetPreloader.test.ts`):** `pokebattle-assets-v1` önbelleğinde eksik varlıkları tespit eder, en fazla 4 eşzamanlı indirmeyle önbelleğe alır, eski dosyaları temizler, canlı `%0 → %100` ve MB ilerlemesi bildirir.
    - **Service Worker (`public/sw.js`):** `pokebattle-shell-v3` sürümüne yükseltildi; `asset-manifest.json` asla önbelleklenmiyor ve `pokebattle-assets-v1` önbelleği kabuk güncellemesinde korunuyor.
    - **Kapak Ekranı Kartı (`AssetUpdaterCard.tsx`, `TitleScreen.tsx`, `tr.ts`, `en.ts`):** Giriş/slot panelinin üstünde Pastel & Cyber uyumlu **"Hızlı Açılış İçin Kaynakları Ön-Yükle (7.0 MB)"** ve yeni sürümde **"Yeni Güncelleme Hazır (v0.51) — Güncelle & İndir"** kartı eklendi; mevcut giriş/misafir düğmelerini engellemez. İndirme bitince güncelleme varsa sayfa otomatik yenilenir.
- **Önemli notlar:**
  - Doğrulama:
    - `npm run check`: **73 test dosyası / 832 test geçti**, `tsc --noEmit` ve `eslint .` 0 hata.
    - `VITE_BASE_PATH=/ npm run build`: `dist/asset-manifest.json` (`v0.51-20ec60b5`, 7.38 MB ham) hatasız üretildi.
    - Playwright: `v048-trainer-name-check`, `continue-reload-check`, `v050-unique-name-and-slot-check` ve `v051-asset-updater-check` tümü **`ok: true`**, 0 konsol/sayfa hatası.
- **Görseller:**

![Kaynak Ön-Yükleme Kartı — Pastel (v0.51)](devlog-assets/v0.51/updater-preload-pastel.png)

![Kaynak Ön-Yükleme Kartı — Cyber (v0.51)](devlog-assets/v0.51/updater-preload-cyber.png)

![Yeni Güncelleme Hazır Kartı — Pastel (v0.51)](devlog-assets/v0.51/updater-update-pastel.png)


---

## v0.52 — Sürü Akını Kotası, Zincir Bonusu & Kaçma Cezası (26.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* 30 dakikalık Sürü Akını sırasında oyuncu butona sınırsız kez tıklayıp Shiny/Alfa çıkmadığında savaştan kaçarak sıfır emekle Shiny (`×3` / `×6`) ve Alfa (`%22`, `3×31 IV`) farmlayabiliyordu.
  - *Ne oldu:*
    - **10 Bireylik Sürü Kotası (`src/utils/worldEvents.ts`):** Her 30 dakikalık sürü penceresi (`slot`) için `OUTBREAK_MAX_ENCOUNTERS = 10` kotası getirildi. `OutbreakProgress` (`slot`, `remaining`, `chain`, `fled`) savaşa girildiği anda `consumeOutbreakEncounter` ile 1 düşürülür (yenileme ile hak iadesi engellendi) ve yeni 30 dakikalık pencerede otomatik sıfırlanır.
    - **Zincir Bonusu & Kaçma Cezası (`src/utils/worldEvents.ts`, `src/App.tsx`):** Sürüden Pokémon **yenmek veya yakalamak** zinciri büyütür; Shiny çarpanı `×3 → ×6`, Alfa şansı `%22 → %42` bandına yükselir. **Kaçmak** 1 hakkı tüketir, `fled` sayacını artırır ve zinciri sıfırlar (harita bildiriminde açıklanır). **Yenilgi** de zinciri sıfırlar. Tüm çıkış yolları `outbreakResolvedRef` ile tek seferlik çözümlenir.
    - **Kayıt Uyumluluğu (`src/utils/saveSchema.ts`):** İsteğe bağlı `outbreakProgress` alanı `migrateSave` üzerinden doğrulanarak kaydedilir/yüklenir; `SAVE_SCHEMA_VERSION` değişmedi.
    - **Harita Arayüzü, Canlı Geri Sayım, Rehber & Sürüm (`OverworldMapView.tsx`, `App.tsx`, `GameGuideModal.tsx`, `appVersion.ts`):** Bölge menüsü ve `[data-outbreak-banner]` butonu kalan kota, güncel Shiny çarpanı, aktif zincir ve bir sonraki 30 dakikalık sürü penceresine kalan canlı `MM:SS` geri sayımını (`⏱ MM:SS`) gösterir; kota `0/10` olduğunda tıklanamayan `🔥 Sürü dağıldı · 0/10 · Yeni sürü: MM:SS` etiketi (`[data-outbreak-dispersed]`) çıkar. `formatOutbreakRemaining` yardımcısıyla 1 saniyede bir güncellenir ve `endsAt` anında `outbreakTick` üzerinden sürü otomatik yenilenir. Oyun rehberi güncellendi, `APP_VERSION` `v0.52` yapıldı.
- **Önemli notlar:**
  - Doğrulama:
    - `npm run check`: **73 test dosyası / 838 test geçti**, `tsc --noEmit` ve `eslint .` 0 hata (tek `react-hooks/exhaustive-deps` uyarısı `activeOutbreak` ve `opponent.id` eklenerek giderildi).
    - `npm run build`: hatasız geçti.
    - Playwright (`scripts/v052-outbreak-quota-check.mjs`): `ok: true`, 0 konsol/sayfa hatası; `10/10 · ⏱ 23:43 → 9/10 · ⏱ 23:39` kaçış düşüşü, `remaining: 9 / fled: 1 / chain: 0` kaydı, `4/10 · ×6 Shiny · Zincir ×6 · ⏱ 23:38` → kaçışta `3/10 · ×3 Shiny · ⏱ 23:37` ve `"sürü zinciri sıfırlandı"` uyarısı, `0/10 · Yeni sürü: 23:35` dağıldı durumu doğrulandı.
- **Görseller:**

![Sürü Akını 10/10 · ×3 Shiny — Pastel (v0.52)](devlog-assets/v0.52/outbreak-active-pastel.png)

![Sürü Akını 10/10 · ×3 Shiny — Cyber (v0.52)](devlog-assets/v0.52/outbreak-active-cyber.png)

![Sürü Akını Zincir Bonusu 4/10 · ×6 Shiny · Zincir ×6 — Pastel (v0.52)](devlog-assets/v0.52/outbreak-chain-pastel.png)

![Sürü Dağıldı 0/10 — Cyber (v0.52)](devlog-assets/v0.52/outbreak-dispersed-cyber.png)


---

## v0.53 — Güvenli Admin Komuta Merkezi, Oyun Telemetri Altyapısı & Canlı Operasyonlar (26.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Oyunda oyuncu davranışlarını (oturum süresi, en çok seçilen/yakalanan Pokémon'lar, skill kullanımı, Pokétopu başarı oranları, savaş/drop/görev/gacha istatistikleri, istemci hataları) izleyen bir telemetri sistemi, canlı duyuru veya telafi hediyesi gönderimi ve güvenli bir yönetici paneli bulunmuyordu.
  - *Ne oldu:*
    - **Sunucu-Korumalı Veritabanı & Güvenlik Çekirdeği (`supabase/migrations/0005_admin_and_telemetry.sql`):**
      - PostgREST API'ye tamamen kapalı `private` şemasında `admin_users` (yalnızca doğrulanmış `salihcetin.gozeker@gmail.com` UUID kilidi), `admin_audit_log`, `telemetry_sessions`, `telemetry_events`, `telemetry_rate_limits` ve 6 ömür boyu özet (rollup) tablosu (`daily_metrics`, `pokemon_usage_stats`, `skill_usage_stats`, `item_flow_stats`, `quest_stats`, `battle_kind_stats`) oluşturuldu.
      - `private.is_admin()` fonksiyonu `auth.uid()`, `private.admin_users`, doğrulanmış e-posta ve aktif `auth.sessions` kontrolünü sunucu tarafında yapar. Tüm 14 `public.rpc_admin_*` fonksiyonunun `PUBLIC` ve `anon` çalıştırma yetkileri tamamen kaldırıldı (`REVOKE ALL ... FROM public, anon`); yetkisiz çağrılar `42501 forbidden` döner.
      - Hem kayıtlı hem misafir oyuncular için dakikada hız sınırlı ve şema doğrulamalı `public.rpc_ingest_telemetry` + 60 günlük ham olay temizleme RPC'si (`rpc_admin_purge_old_telemetry`) eklendi.
      - Live-Ops için sıkı RLS'li `public.game_announcements` ve `public.player_gifts` tabloları ile anti-cheat uyumlu atomik `public.rpc_claim_player_gift` fonksiyonu canlı Supabase projesine (`pnviwvtxjaywboyfodxl`) uygulandı.
    - **İstemci Telemetri Motoru (`src/services/telemetry.ts`, `telemetry.test.ts`, `useBattle.ts`, `App.tsx`, `main.tsx`):**
      - 30 sn / 20 olay toplu kuyruklu, çevrimdışı güvenli, Vitest ve `?qa` modlarında ağa çıkmayan telemetri servisi kuruldu. Savaş içi tüm hamleler (`onPlayerMoveUsed`), atılan Pokétopları, sahaya çıkan Pokémon'lar, Mega/Yankı/Arena Zemini tetiklemeleri ve ganimetler tek kompakt `battle_end` paketinde toplanır; ayrıca starter, görev, gacha, market, eşya, evrim, salma, skill yükseltme, balıkçılık, kamp, yumurta, saha ganimeti ve `GameErrorBoundary` hataları loglanır.
    - **Gizli & Lazy-Loaded 8 Sekmeli Admin Paneli (`src/components/admin/AdminPanel.tsx`, `AdminPanel.css`, `src/services/adminService.ts`):**
      - Ayrı parçaya (`AdminPanel-*.js`, 10.2 KB gzip) bölündüğü için normal oyuncular hiç indirmez; normal oyuncular ve misafirler hiçbir Admin düğmesi görmez, yetkisiz hesapla `#admin` açılırsa sıfır veriyle ana ekrana yönlendirilir.
      - Doğrulanmış `qinlen` hesabında kapak ekranında `Admin` kısayolu ve `#admin` / `Ctrl+Shift+A` erişimi açılır: **Genel Bakış**, **Oyuncular & Derin Röntgen** (bayrak yönetme + hediye gönderme), **Pokémon**, **Skiller**, **Savaş & Top & Drop**, **Gacha & Ekonomi**, **Görev & Dünya**, **Güvenlik & Duyuru** (canlı duyuru yayınlama, anti-cheat, JS hataları, admin denetim günlüğü, CSV/JSON dışa aktarma).
    - **Oyuncu Live-Ops Çubuğu (`src/components/LiveOpsBar.tsx`, `src/services/liveOps.ts`):**
      - Aktif duyurular üst barın altında yüksek kontrastlı ve kapatılabilir şeritte, yönetici hediyeleri ise **`Yeni Hediye`** kutusunda gösterilip doğrudan aktif slotun çantasına eklenir.
- **Önemli notlar:**
  - Kayıt uyumluluğu **%100 korunmuştur** (`SAVE_SCHEMA_VERSION = 3` değişmedi); sürüm etiketi `v0.53` yapıldı.
  - Canlı Supabase güvenlik doğrulaması: `get_advisors` (`security` + `performance`) sıfır admin/gift `anon` açığı ve sıfır indekssiz FK; canlı SQL sızma testi (`ALL_SECURITY_AND_ADMIN_RPC_TESTS_PASSED` ve `GUEST_TELEMETRY_AND_ANON_BLOCK_PASSED`) geçti.
  - Doğrulama: `npm run check` (**74 test dosyası / 841 test geçti**, 0 TS hatası, 0 ESLint uyarısı), `npm run build` hatasız geçti; Playwright (`scripts/v053-admin-telemetry-check.mjs`) `ok: true`, 0 konsol/sayfa hatası, 0 masaüstü/mobil taşma; misafir ve yetkisiz kullanıcı engeli kanıtlandı.
  - Görsel inceleme cilaları: Canlı duyuru bandı `top-[62px]` konumuna alınıp opak yüksek kontrastlı renklere geçirildi; Admin Paneli Pokémon ikonları `<PokemonSprite side="icon" />` bileşenine bağlandı.
- **Görseller:**

![Kapak Ekranı · Canlı Duyuru, Hediye Kutusu ve Doğrulanmış Admin Kısayolu — Pastel (v0.53)](devlog-assets/v0.53/title-liveops-admin-badge-pastel.png)

![Admin Komuta Merkezi · Genel Bakış — Pastel (v0.53)](devlog-assets/v0.53/admin-overview-pastel.png)

![Admin Komuta Merkezi · Genel Bakış — Cyber (v0.53)](devlog-assets/v0.53/admin-overview-cyber.png)

![Admin Komuta Merkezi · Oyuncu Röntgeni & Hediye Gönderme — Cyber (v0.53)](devlog-assets/v0.53/admin-player-inspector-cyber.png)

![Admin Komuta Merkezi · Savaş, Pokétopu & Drop Analizi — Cyber (v0.53)](devlog-assets/v0.53/admin-battles-balls-cyber.png)

![Admin Komuta Merkezi · Güvenlik, Canlı Duyuru & Denetim Günlüğü — Cyber (v0.53)](devlog-assets/v0.53/admin-security-liveops-cyber.png)

![Admin Komuta Merkezi · Mobil 390×844 Görünümü (v0.53)](devlog-assets/v0.53/admin-overview-mobile.png)


---

## v0.54 — Kilitsiz Çağırma Havuzu, Açılır-Kapanır Nadirlik Olasılıkları & Güçlendirilmiş Özel Küre Oranları (26.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Çağırma Sunağı'nda Destansı ve Efsanevi Pokémon'lar rozet sayısına bağlı 4 kademeli havuz kilidiyle (Çırak / Kaşif / Usta / Tam Zirve) sınırlıydı; Olasılıklar panelindeki Pokémon listesi tek bir nadirliği açık düz tablo olarak gösteriyordu; Özel Çağırma Küresi (`orb`) ise Kristal ile birebir aynı oranları kullanıyordu.
  - *Ne oldu:*
    - **Çağırma Kilitleri Tamamen Kaldırıldı (`src/utils/gachaPool.ts`, `src/components/SummonModal.tsx`, `src/App.tsx`, `supabase/migrations/0006_gacha_unlock_and_orb_rates.sql`):** Rozet, BST veya seviye kaynaklı tüm çağırma havuzu kilitleri ve kademe rozeti hem istemciden hem de canlı Supabase `public.rpc_gacha_pull` sunucu fonksiyonundan kaldırıldı. 0 rozetli yeni bir oyuncu bile ilk andan itibaren 1.023 türlük tam havuza (94 Efsanevi ve 64 Destansı dâhil) erişebilir.
    - **Açılır-Kapanır Nadirlik Listesi (`src/components/SummonOdds.tsx`, `src/components/SummonModal.css`, `src/i18n/tr.ts`, `src/i18n/en.ts`):** Olasılıklar panelinin **Pokémon listesi** sekmesi **Efsanevi → Destansı → Nadir → Seyrek → Yaygın** sıralı akordeon kartlarına dönüştürüldü. Varsayılan olarak kapalı başlar; istenen nadirliğe tıklayınca o nadirlikteki Pokémon'lar ve oranları açılır, tekrar tıklayınca kapanır. Arama yapıldığında eşleşen nadirlikler otomatik açılır; birden fazla grup açıkken tek tıkla **"Tümünü kapat"** kullanılabilir.
    - **Güçlendirilmiş Özel Küre Oranları (`src/utils/gacha.ts`, `src/data/encounters.ts`, `src/utils/pokemonStats.ts`, `src/utils/gachaPool.ts`, `src/utils/summonShards.ts`):**
      - Nadirlik dağılımı Kristal (`%0 / %35 / %45 / %15 / %5`) yerine Özel Küre'ye özel **`%0 Yaygın / %20 Seyrek / %48 Nadir / %24 Destansı / %8 Efsanevi`** olarak yükseltildi.
      - Özel Küre Shiny oranı `1/1024 → 1/512` (10'luda en az 1 Shiny `%1,936`) yapıldı.
      - Özel Küre IV dağılımı `orbIvBands` ile güçlendirildi (`%0–39` tamamen kalktı, `IV ≥ %80` oranı `%36 → %48`, `IV ≥ %90` oranı `%14 → %20`, `%100 IV` oranı `%0,5 → %1` oldu).
      - Aynı nadirlik/Shiny/IV yükseltmeleri canlı Supabase `rpc_gacha_pull` (`0006_gacha_unlock_and_orb_rates.sql`) fonksiyonuna da uygulandı.
- **Önemli notlar:**
  - Kayıt uyumluluğu **%100 korunmuştur** (`SAVE_SCHEMA_VERSION = 3`); `APP_VERSION` `v0.54` yapıldı ve Oyun Rehberi (`GameGuideModal.tsx`) güncellendi.
  - Canlı Supabase doğrulaması: `gacha_unlock_and_orb_rates` migrasyonu uygulandı; `anon` çalıştırma izni kapalı (`false`), `authenticated` açık (`true`), BST/rozet kilidi yok ve Özel Küre oranları aktif doğrulandı.
  - Doğrulama: `npm run check` (**74 test dosyası / 844 test geçti**, 0 TS/ESLint hatası), `npm run build` hatasız geçti; Playwright (`scripts/v054-summon-unlock-and-accordion-check.mjs`) `ok: true`, 0 konsol/sayfa hatası, 0 yatay taşma.
- **Görseller:**

![Çağırma Sunağı · Kilitsiz Tam Havuz & Kapalı Nadirlik Listesi — Pastel (v0.54)](devlog-assets/v0.54/summon-gold-collapsed-pastel.png)

![Olasılıklar · Efsanevi Nadirliği Açılmış Görünüm — Pastel (v0.54)](devlog-assets/v0.54/summon-legendary-expanded-pastel.png)

![Özel Küre · Yükseltilmiş Oranlar (%8 Efsanevi, %24 Destansı, 1/512 Shiny) & Destansı Listesi — Pastel (v0.54)](devlog-assets/v0.54/summon-orb-expanded-pastel.png)

![Özel Küre · Efsanevi Listesi — Cyber (v0.54)](devlog-assets/v0.54/summon-orb-cyber.png)

![Özel Küre · Yükseltilmiş IV Dağılımı — Cyber (v0.54)](devlog-assets/v0.54/summon-orb-iv-cyber.png)

![Olasılıklar Akordeonu · Mobil 390×844 Görünümü (v0.54)](devlog-assets/v0.54/summon-odds-mobile.png)


---

## v0.55 — Çağırma Sunağı Özel Küre Sekme Hizalama & Taşma Düzeltmesi (26.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Oyuncuda Özel Küre veya 15+ Çağırma Parçası hazır olduğunda (`orbReady`), 4 eşit sütunlu (`repeat(4, 1fr)`) sekme çubuğunda `Özel Küre` + `Yüksek` etiketi + hazır noktası (`i`) dar alana sıkışıp `Özel / Küre` şeklinde iki satıra kırılıyor ve sekme diğer sekmelerden yüksek görünüyordu.
  - *Ne oldu:* `.summon-banners` masaüstünde içeriğe duyarlı `display: flex` + `white-space: nowrap` düzenine alındı; hazır göstergesi (`i`) metni itmemesi için sekmenin sağ üst köşesine (`position: absolute`) yerleştirildi ve aktif Özel Küre sekmesinde yüksek kontrastlı rozet noktası stili eklendi. Mobilde (`≤ 620px`) 2×2 ızgara korundu.
- **Önemli notlar:**
  - Değişen dosyalar: `src/components/SummonModal.css`, `src/utils/appVersion.ts` (`v0.55`), `scripts/v055-summon-banner-align-check.mjs`.
  - Doğrulama: `npm run check` (74 test / 844 geçiş), `VITE_BASE_PATH=/ npm run build` ve Playwright (`v055-summon-banner-align-check.mjs`) ile `orbReady` aktifken `1366×768` (Cyber & Pastel), `1024×768` ve `390×844` mobilde tüm 4 sekmenin tam `44px` tek satır ve `0px` taşma olduğu doğrulandı.
- **Görseller:**

![Özel Küre Sekme Hizalaması (orbReady açık) — 1366×768 Cyber (v0.55)](devlog-assets/v0.55/summon-banners-cyber-1366.png)

![Özel Küre Sekme Hizalaması — 1024×768 Dar Masaüstü (v0.55)](devlog-assets/v0.55/summon-banners-cyber-1024.png)

![Özel Küre Sekme Hizalaması — 1366×768 Pastel (v0.55)](devlog-assets/v0.55/summon-banners-pastel-1366.png)

![Özel Küre Sekme Hizalaması — Mobil 390×844 (v0.55)](devlog-assets/v0.55/summon-banners-mobile-390.png)


---

## v0.56 — Otomatik & Zorunlu Canlı Güncelleme Sistemi (Kod / Oyun Matematiği Kilidi) (26.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Yeni bir sürüm yayınlandığında güncelleme uyarısı yalnızca Kapak Ekranındaki pasif kartta görünüyordu, kullanıcı tıklamadan eski kodla (eski gacha/savaş matematiğiyle) oynamaya devam edebiliyordu; daha önce ön-yükleme yapmamış oyuncularda (`installedBuild === null`) güncelleme hiç tetiklenmiyordu ve harita/savaş açıkken yeni yayın algılanmıyordu.
  - *Ne oldu:*
    - **Build-Time Kod İmzası (`vite.config.ts`, `src/utils/appVersion.ts`):** Derleme sırasında `src/` içindeki tüm oyun kodu/matematiği/arayüz dosyalarından 16 karakterlik deterministik `codeHash` üretilir; hem istemci paketine (`__APP_CODE_HASH__`) gömülür hem de `dist/asset-manifest.json` içine `codeHash` + `mandatory: true` olarak yazılır.
    - **Zorunlu Güncelleme Motoru & Önbellek Temizleme (`src/utils/assetPreloader.ts`, `public/sw.js`, `src/main.tsx`):** `isCodeUpdateRequired` çalışan kod imzası veya sürüm numarasını canlı manifest ile karşılaştırır — oyuncu daha önce ön-yükleme yapmamış olsa bile kod/matematik farkında zorunlu güncelleme (`mandatory: true`) tetikler. `applyPendingUpdate` eski kabuk önbelleğini (`pokebattle-shell-*`) temizler, Service Worker (`pokebattle-shell-v4`, `SKIP_WAITING` + `cache: 'no-cache'` navigasyon) günceller ve geçici `?v=` önbellek kırıcıyla sayfayı yeniler (`main.tsx` açılışta `?v=` parametresini temizler; `vite:preloadError` da otomatik kurtarır). `sessionStorage` tabanlı 90 sn döngü koruması sonsuz yenilemeyi önler.
    - **Global Otomatik Güncelleme Koruyucusu (`src/components/LiveUpdateGuard.tsx`, `src/App.tsx`, `src/components/AssetUpdaterCard.tsx`, `tr.ts`, `en.ts`):** Uygulama açılışında, sekmeye dönüşte, çevrimiçi olunca, 2 dakikada bir ve chunk hatasında canlı manifesti kontrol eder. Savaş dışındaki tüm ekranlarda kullanıcıyı beklemeden ilerlemeyi kaydeder (`flushSave`), eksik kod parçalarını hızla indirir, tam ekran kilitli güncelleme penceresiyle sayfayı otomatik yeniler. Aktif savaş ortasındaysa turu bölmeden üstte sabit uyarı (`Savaş bitince otomatik güncellenecek · Şimdi Güncelle`) gösterir ve savaş bittiği anda güncellemeyi otomatik uygular.
- **Önemli notlar:**
  - Kayıt uyumluluğu **%100 korunmuştur** (`SAVE_SCHEMA_VERSION = 3`); `APP_VERSION` `v0.56` yapıldı.
  - Doğrulama: `npm run check` (**74 test dosyası / 845 test geçti**, 0 TS/ESLint hatası), `VITE_BASE_PATH=/ npm run build` hatasız geçti.
  - Playwright (`scripts/v056-mandatory-update-check.mjs`): `ok: true`, 0 konsol/sayfa hatası; güncel sürümde gereksiz yenileme olmadığı, yeni kod imzasında **tıklamasız otomatik yenileme** ve `?v=` temizliği, döngü korumasında kilidin korunduğu ve savaş ortasında üst uyarı sonrası savaştan çıkınca otomatik yenileme doğrulandı.
- **Görseller:**

![Zorunlu Otomatik Güncelleme Katmanı — Pastel (v0.56)](devlog-assets/v0.56/mandatory-update-overlay-pastel.png)

![Zorunlu Otomatik Güncelleme Katmanı — Cyber (v0.56)](devlog-assets/v0.56/mandatory-update-overlay-cyber.png)

![Döngü Koruması & Önbellek Temizle Ekranı — Cyber (v0.56)](devlog-assets/v0.56/mandatory-update-loopguard-cyber.png)

![Savaş İçi Ertelemeli Güncelleme Şeridi — Pastel (v0.56)](devlog-assets/v0.56/battle-deferred-update-banner-pastel.png)


---

## v0.57 — Eski Chunk (Dynamic Import) Otomatik Kurtarma & Güvenli Yenileme (26.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Oyuncu eski bir sekmede açıkken (ör. `v0.55`) yeni sürüm (`v0.56`) yayınlandığında, lider zaferi sonrası `SeasonSummary-<eski-hash>.js` gibi silinmiş bir lazy modül istenince `TypeError: Failed to fetch dynamically imported module` hatası `GameErrorBoundary` hata ekranına düşüyordu.
  - *Ne oldu:*
    - **`lazyWithRetry` (`src/utils/lazyWithRetry.ts`, `lazyWithRetry.test.ts`):** `main.tsx`, `App.tsx`, `GlobalModals.tsx` ve `OverworldMapView.tsx` içindeki **tüm 21 `React.lazy` çağrısı** `lazyWithRetry` ile değiştirildi. Dinamik modül yükleme hatasında (`Failed to fetch dynamically imported module`, `Importing a module script failed`, `ChunkLoadError` vb.) önce 250 ms sonra 1 kez yeniden dener; yine eski hash 404 ise `registerBeforeChunkReload` üzerinden ilerlemeyi kaydedip (`flushSave`) 90 sn döngü korumasıyla kabuk önbelleğini temizleyip sayfayı otomatik yeniler.
    - **Akıllı `GameErrorBoundary` (`src/main.tsx`):** Bir chunk hatası yine de hata sınırına ulaşırsa otomatik kurtarmayı tetikler (yanlış pozitif JS hata telemetrisi atmaz) ve döngü koruması devredeyse kırmızı `TypeError` yerine *"Yeni Oyun Sürümü Yayınlandı · İlerlemen güvenle kaydedildi"* kurtarma kartını gösterir.
    - **`LiveUpdateGuard` (`src/components/LiveUpdateGuard.tsx`):** `unhandledrejection` chunk hatalarını da yakalayarak kayıt + otomatik yenileme başlatır.
- **Önemli notlar:**
  - Kayıt uyumluluğu **%100 korunmuştur** (`SAVE_SCHEMA_VERSION = 3`); `APP_VERSION` `v0.57` yapıldı.
  - Doğrulama: `npm run check` (**75 test dosyası / 847 test geçti**, 0 TS/ESLint hatası) ve `VITE_BASE_PATH=/ npm run build` hatasız geçti.

---

## v0.58 — Çağırma, savaş efektleri ve haritada kalıcı toplama (27.12.2026)

- **Neydi → Ne oldu** — Savaştan dönünce tekrar alınabilen meyve ve ganimetler artık konumları ve yenilenme süreleriyle kaydediliyor. Altı meyve ve on ganimet türü için ayrı görseller kullanılıyor. Yeni konumlar yürünebilir, boş karelerden rastgele seçiliyor.
- Yenilenme süresi aktif oyun süresine bağlı. Meyveler 6–12, temel eşyalar 12–24, altın, Ultra Ball ve Revive 25–45, evrim kristali ve beceri parçası 45–90 dakika sonra yeniden beliriyor. Apex'teki Master Ball tek kullanımlık kaldı.
- 10'lu çağırmada Epik, Efsanevi ve Shiny sonuçlar özel gösterim alıyor. Gösterim atlandığında tüm sonuçlar özgün sırasıyla özette kalıyor. Çantaya can ve deneyim önizlemesi, eğitmen kartına seçili avatar ve rozetlerle PNG dışa aktarma eklendi.
- Yürüyüş, koşu, çimen, su ve geçit hareketleri güncellendi. Savaşta zehir, yanık, felç, uyku, donma ve tohum etkileri ayrı simge ve animasyonlarla gösteriliyor. Dar ekranda bilgi sırası ve kontroller düzenlendi.
- **Doğrulama** — Kayıt şeması 3 korundu. Üretim derlemesi ve 76 dosyada 850 test geçti. Chrome'da ayrı test kayıtlarıyla savaş dönüşü, sayfa yenileme, bölge değişimi, iki sekmede aynı ödül ve kayıt hatasından sonra tekrar toplama sınandı. Türkçe ve İngilizce arayüzler, iki tema ve azaltılmış hareket denetlendi.

![Pastel temada harita, çağırma, çanta ve savaş](devlog-assets/v0.58/genel.webp)
![Siber temada dar ekran görünümü](devlog-assets/v0.58/siber.webp)

- [Meyve](devlog-assets/v0.58/meyve.webp) · [Ganimet](devlog-assets/v0.58/ganimet.webp) · [Koşu](devlog-assets/v0.58/kosu.webp) · [Çimen](devlog-assets/v0.58/cimen.webp) · [Kıyı](devlog-assets/v0.58/kiyi.webp) · [Açık geçit](devlog-assets/v0.58/gecit.webp) · [Kilitli geçit](devlog-assets/v0.58/kilit.webp)
- [Çağırma](devlog-assets/v0.58/kure.webp) · [Özel gösterim](devlog-assets/v0.58/cagirma.webp) · [10'lu sonuç](devlog-assets/v0.58/onlu.webp) · [Çanta](devlog-assets/v0.58/canta.webp) · [Eğitmen kartı](devlog-assets/v0.58/egitmen.webp)
- [Zehir ve yanık](devlog-assets/v0.58/savas.webp) · [Tur hasarı](devlog-assets/v0.58/zehir.webp) · [Donma ve felç](devlog-assets/v0.58/donma.webp) · [Uyku](devlog-assets/v0.58/uyku.webp)
- [Mobil çağırma](devlog-assets/v0.58/mobil.webp) · [Dar çanta](devlog-assets/v0.58/dar.webp) · [Mobil kart](devlog-assets/v0.58/telefon.webp) · [Azaltılmış hareket](devlog-assets/v0.58/azaltilmis.webp)

---

## v0.59 — Çağırma sunağı ve nadirlik gösterimi (27.12.2026)

- **Neydi → Ne oldu** — Üç sekmede aynı yıldızın renkleri kullanılıyordu. Günlük çağırmaya yapraklı zümrüt, Altın'a kanat kabartmalı sikke, Kristal'e altın kuşaklı ametist eklendi. Bu görseller açılışta da kullanılıyor.
- Kristal ve Özel Küre'nin mor açılışı korundu. Sonuç anında Destansı için pembe kristal kemer ve mücevher rozeti, Efsanevi için altın hale ve taç rozeti beliriyor. Parçacıklar Pokémon'un arkasında kalıyor. Shiny sonuçlarda gökkuşağı halesi korunuyor.
- **Doğrulama** — 62 çağırma testi, TypeScript ve ESLint geçti. Chrome'da iki temada tekli ve 10'lu çağırma, atlama, Shiny ve azaltılmış hareket kontrol edildi. Olasılıklar, maliyetler ve kayıt sistemi değişmedi.

![Günlük, Altın, Kristal ve iki nadirlik sonucu](devlog-assets/v0.59/sunak.webp)
![Siber temada Özel Küre açılışı, 10'lu sonuçlar ve Shiny](devlog-assets/v0.59/mobil.webp)

## v0.60 — Canlı bitki örtüsü, iskeleler ve bölge geçitleri (27.12.2026)

- **Neydi → Ne oldu** — Ağaçlar ve çalılar tekrarlanıyor, nesneler zeminden kopuk görünüyordu. 20 bitki çizimi, kök ve yapı gölgeleri, kıyı köpüğü ve farklı gövde konumları eklendi. Otlar, çalılar ve dallar karakter ile yol arkadaşının temasına tepki veriyor.
- 12 yeni eğitmen çizimiyle 29 eğitmenin her birine ayrı görünüm verildi. Boylar ve ayak hizası düzeltildi.
- Altı iskele suyun yönüne göre yerleşiyor. Karakter güverteye yürüyüp suya dönüyor. Yanlar ve uç çarpışmayı sınırlıyor. Kayıt konumu kıyıda kalıyor.
- Açık, kilitli ve dönüş geçitleri farklı ışıklar kullanıyor. Geçiş halkası varışta karakterin üzerinde devam ediyor. Yakın bölgenin zemini önceden hazırlanıyor, kamera dışındaki bitkilerin çizimi sınırlanıyor.
- **Doğrulama** — 74 test, TypeScript, ESLint ve üretim derlemesi geçti. Chrome'da altı iskele, beş gidiş ve beş dönüş, kilitli kapı, gece ışığı, dokunmatik kontrol ve azaltılmış hareket denendi. Kayıt biçimi değişmedi.
- **Akıcılık** — Üretim sürümünde, 1440×960 başsız Chrome yürüyüş testinde 277 kare aralığı ortalama 17,1 ms, 95. yüzdelik 24 ms ölçüldü. İlk kıyı geçişinde en uzun aralık 255 ms oldu. Bu ölçüm fiziksel cihazın kare hızını göstermiyor.

![Siber temada kıyı, iskele ve açık geçit](devlog-assets/v0.60/kiyi.webp)
![Pastel temada ağaçlar, çalılar ve geçit](devlog-assets/v0.60/orman.webp)
![Eğitmenlerin ölçüleri ve çimen teması](devlog-assets/v0.60/egitmenler.webp)
![Gece kıyı ve geçit ışığı](devlog-assets/v0.60/gece.webp)
![Mobil görünümde iskele ve olta](devlog-assets/v0.60/iskele.webp)
![Mobil görünümde açık geçit](devlog-assets/v0.60/gecit.webp)

## v0.61 — Bölge mimarisi ve hareketli geçitler (27.12.2026)

- **Neydi → Ne oldu** — Geçitte sabit bir girdabın üzerinde çizgiler dönüyordu. Şimdi kemerin arkasında ışık ve sis merkeze akıyor. Oyuncu yaklaşınca akış hızlanıyor, sütunlar ve basamaklar aydınlanıyor. Dönüş kapılarının rengi ayrıldı. Kilitli kapılar mühürlü kalıyor.
- Altı bölgeye özgü altı şifa evi, altı dükkân, altı kemer ve altı sunak oyuna eklendi. Duvar sınırları, kapı eşikleri, taş döşeme ve pencere ışıkları yeni çizimlere uyarlandı. Kapılar oyuncu eşiğe geldiğinde açılıyor. Çatılardaki simgeler saçak tabelalarına taşındı.
- **Doğrulama** — 74 hareket ve etkileşim testi, TypeScript, ESLint ve üretim derlemesi geçti. Chrome'da 12 bina girişi, beş gidiş ve beş dönüş, kilitli kapı, gece ışığı, dokunmatik kontroller ve azaltılmış hareket denendi. Harita kareleri ve kayıt biçimi korundu.
- **Akıcılık** — 1440×960 başsız Chrome'da açık kapı önündeki 270 kare aralığı ortalama 13,1 ms, en uzun 24 ms sürdü. İlk bölge değişiminde 200 ms'lik bir aralık ölçüldü.

[Geçit, dönüş ve şifa evi girişinin oyun kaydı](devlog-assets/v0.61/gecis.webm)

![Pastel temada yeni şifa evi ve dükkân](devlog-assets/v0.61/evler.webp)
![Siber temada orman geçidi](devlog-assets/v0.61/orman.webp)
![Kıyı bölgesinde gece ışıkları ve dönüş kapısı](devlog-assets/v0.61/kiyi-gece.webp)
![Yanardağ geçidinin kaya sınırına oturuşu](devlog-assets/v0.61/yanardag.webp)
![Mobil görünümde açık geçit](devlog-assets/v0.61/mobil.webp)

## v0.62 — Harita havası, su ve savaş efektleri (27.12.2026)

- **Neydi → Ne oldu** — İlk kıyı geçişinde yaklaşık 200 ms süren bir duraklama vardı. Geçit açılınca kıyının çizim katmanları ve şimşek dokusu önceden hazırlanıyor. Varışta aynı katmanlar kullanılıyor.
- Yürürken oyuncuyu izleyen ışık, sis ve parçacıklar artık araziyle aynı kamera konumunu kullanıyor. Aether’de sis ve parıltılar seyrekleşti, aurora adalar arasındaki boşluklara kaydı. Yağmurda şimşeğin yeri, şiddeti ve aralığı değişiyor. Hareket azaltıldığında şimşek çakmıyor.
- Suda kırılan ışık, kıyı köpüğü, iskele dalgaları, adım izleri ve su saldırıları yenilendi. Topun açılışı, çekişi, yakalama, kurtulma ve savaştan kaçış ayrı efektlere sahip. Bayılma parçacıkları karakterin siluetinden çıkıyor. Zaferde taç ışığı ve dönen konfetiler, yenilgide çatlayan kalkan ve sönen ışık kullanılıyor.
- **Doğrulama** — 82 hedefli test, TypeScript, ESLint ve üretim derlemesi geçti. Chrome’da yürüyüş, kilitli kapı, gidiş ve dönüş, yağmur, iki yakalama sonucu, kaçış, her iki tarafın bayılması, zafer ve yenilgi denendi. Denemeler ayrı misafir kayıtlarında yapıldı. Oyun kuralları ve kayıt biçimi değişmedi.
- **İlk geçiş** — 1440×960 çözünürlükte başsız Chrome ve RTX 3060 ile ön hazırlık sonrası ilk geçişte en uzun animasyon karesi aralığı 91 ms, kare sunum aralığı 61 ms oldu. Kısa süreli bir sıçrama sürüyor.

![Oyundaki hava, su ve savaş efektleri](devlog-assets/v0.62/efektler.webp)

[Geçiş](devlog-assets/v0.62/gecis.webp) · [Yürüyüş](devlog-assets/v0.62/yuruyus.webp) · [Aether pastel](devlog-assets/v0.62/aether.webp) · [Aether siber](devlog-assets/v0.62/aether-siber.webp) · [Yağmur ve iskele](devlog-assets/v0.62/yagmur.webp) · [Şimşek](devlog-assets/v0.62/simsek.webp) · [Su saldırısı](devlog-assets/v0.62/su.webp)

[Topa çekiş](devlog-assets/v0.62/cekim.webp) · [Yakalama](devlog-assets/v0.62/yakalama.webp) · [Kurtulma](devlog-assets/v0.62/kurtulma.webp) · [Kaçış](devlog-assets/v0.62/kacis.webp) · [Vahşi rakibin bayılması](devlog-assets/v0.62/vahsi.webp) · [Geri çağırma](devlog-assets/v0.62/geri-cagirma.webp) · [Zafer](devlog-assets/v0.62/zafer.webp) · [Yenilgi](devlog-assets/v0.62/yenilgi.webp)

## v0.63 — Su yüzeyindeki kare izleri (27.12.2026)

- **Neydi → Ne oldu** — Su derinliği karenin ortasında aniden başka bir kıyı köşesine göre hesaplanıyordu. Tüm yakın kıyılar birlikte hesaba katıldı. Renk, gölge ve kıyı çizgisi artık köşelerde kesintisiz devam ediyor.
- **Kapsam** — Yalnızca `MapWater.tsx` ve `TileGround.tsx` içindeki su ve kıyı çizimi değişti. Harita verileri, köprüler ve çarpışma sınırları korundu.
- **Doğrulama** — Altı bölgedeki 147 su karesi Chrome’da kontrol edildi. Kare ortalarında ve ortak kenarlarda kesintisiz bir renk basamağı kalmadı. TypeScript ve iki dosyanın ESLint kontrolü geçti.

![Azure Coast, solda önce ve sağda sonra](devlog-assets/v0.63/kiyi-karsilastirma.webp)

[Çayır](devlog-assets/v0.63/cayir.webp) · [Kıyı](devlog-assets/v0.63/kiyi.webp) · [Maden](devlog-assets/v0.63/maden.webp) · [Kaldera](devlog-assets/v0.63/kaldera.webp) · [Aether](devlog-assets/v0.63/aether.webp) · [Apex](devlog-assets/v0.63/apex.webp)

### v0.63 yayını (27.12.2026)

- **Neydi → Ne oldu** — [Canlı oyunun](https://qinlen.github.io/) v0.57 sürümünden v0.63’e geçişi için açılış ekranı ve otomatik güncelleme bildirimi aynı sürüm numarasına alındı. Üretim paketi `v0.63-d6a6e406`.
- Harita doğrulaması artık hem depo kökünden hem oyun klasöründen çalışıyor. Altı harita, 856 test, TypeScript, ESLint ve üretim derlemesi geçti.


---

## v0.64 — Giriş Menüsü Rework, Genshin Tarzı Çağrı Geçmişi, Yalnız Warp Geçişi & Admin Paneli v2 (27.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Giriş ekranı yalnızca sade hesap girişi ve maskot vitrini sunuyordu; canlı duyuru paneli veya sürüm bazlı güncelleme arşivi yoktu. Çağırma sunağında geçmiş çekilişlerin listelendiği bir geçmiş tablosu bulunmuyor, sunucuda gacha çekilişleri ayrı bir tabloda saklanmıyordu. Oyuncular haritadaki bölge açılır menüsünden ve Pokédex yaşam alanı sekmesinden doğrudan diğer bölgelere ışınlanabiliyordu. Admin Panelinde yalnızca sınırlı telemetri ve basit süresiz duyuru ekleme vardı; kullanıcı aksiyon logları, tüm gacha kayıtları ve zamanlı/süreli duyuru yönetimi yoktu.
  - *Ne oldu:*
    - **Supabase Veritabanı & RPC v2 (`0007_admin_v2_gacha_logs_announcements.sql`, canlı proje `pnviwvtxjaywboyfodxl`):**
      - `public.gacha_pull_logs` tablosu (sıkı RLS: yalnızca kendi kayıtlarını okuma, bileşik indeksler) oluşturuldu ve mevcut `economy_ledger` kayıtlarından **142 geçmiş çekiliş** (9 Efsanevi, 1 Shiny, 4 banner) kayıpsız aktarıldı.
      - `rpc_gacha_pull` her gerçek çekilişi `gacha_pull_logs` tablosuna kaydedip `pull_logs` döndürecek şekilde güncellendi; oyuncu geçmişi için `SECURITY INVOKER` `rpc_get_gacha_history` eklendi.
      - `public.game_announcements` tablosuna kategori (`general/event/update/maintenance/reward`), sabitleme (`is_pinned`), canlı geri sayım (`show_countdown`), başlamadan önce "yaklaşan" önizleme (`preview_before_start`), giriş ekranı / oyun içi görünürlük (`show_on_title`, `show_in_game`), zamanlı başlangıç (`starts_at`) ve otomatik bitiş (`ends_at`) eklendi; `rpc_admin_upsert_announcement` güncellendi.
      - `rpc_ingest_telemetry` izin listesi 11 yeni kullanıcı aksiyon loguyla genişletildi (`auth_event`, `region_travel`, `heal_camp`, `team_action`, `tower_event`, `watch_event`, `outbreak_event`, `secret_shrine_claimed`, `orb_craft`, `gift_claimed`, `settings_changed`).
      - Yeni `rpc_admin_user_logs` ve `rpc_admin_gacha_logs` ile zenginleştirilmiş `rpc_admin_overview`, `rpc_admin_players`, `rpc_admin_player_detail`, `rpc_admin_economy_gacha` ve `rpc_admin_security_health` canlıya alındı (tüm admin ve ekonomi RPC'lerinde `anon` erişimi kapalı).
    - **Genshin Tarzı Çağrı Geçmişi (`SummonHistoryModal.tsx`, `SummonHistoryModal.css`, `gachaHistory.ts`):**
      - Çağırma Sunağı üst çubuğuna **Geçmiş** düğmesi eklendi; tek tıkla açılan modal tüm gerçek çağrıları **en yeniden eskiye** doğru sıralar.
      - 5 özet kartı, banner sekmeleri (`Tümü / Günlük / Altın / Kristal / Özel Küre`), nadirlik ve Shiny filtreleri, tıklayınca açılan 6-IV + Kader İpliği detayı ve 10'arlı sayfalama eklendi.
      - Masaüstünde sabit kolonlu tablo (`table-layout: fixed`), mobilde (`≤ 680px`) uyarlanabilir kart görünümü ile `360px`–`1366px` arası **0 px yatay taşma ve 0 kırpılmış hücre** sağlandı.
    - **Yalnız Warp Geçişi (`OverworldMapView.tsx`, `PokedexModal.tsx`, `App.tsx`):**
      - Harita üstündeki bölge açılır menüsü salt-okunur durum listesine çevrildi (rozetler, aktif Sürü Akını ve Gezgin Efsanevi bilgisi korunur; `"Bölgeler arası geçiş yalnız haritadaki Warp geçitlerinden yapılır."` uyarısı eklendi).
      - Pokédex yaşam alanındaki doğrudan bölgeye ışınlanma düğmesi kaldırılarak `"Açık · Warp ile git"` göstergesine çevrildi; `travelToRegion` yalnızca harita `portal` / `back_portal` geçitlerinden geçişe izin verir.
    - **Giriş Menüsü Rework, Canlı Duyuru Paneli & Sürüm Arşivi (`TitleScreen.tsx`, `TitleScreen.css`, `LiveOpsBar.tsx`, `src/data/changelog.ts`):**
      - İki sütunlu akıcı Pokémon RPG başlangıç ekranı (Pastel & Cyber temalar, etkileşimli başlangıç maskotları, şifre göster/gizle, 3 bulut slotu).
      - **Duyurular Paneli:** Zamanlı (`"X saat kaldı"` + ilerleme çubuğu) ve ileri tarihli yaklaşan (`"X saat sonra başlıyor"`) duyuruları kategori ve sabit rozetiyle canlı geri sayımla gösterir; açık modal varken oyun içi duyuru bandı modal başlığını kapatmaz.
      - **Güncellemeler & Sürüm Arşivi:** İlk açılışta **yalnızca son 5 güncelleme (`v0.64`–`v0.60`)** görünür; **Sürüm seç** açılır listesi ve **Tüm Sürümler (65)** arşiv modalı ile `v0.1`'den `v0.64`'e kadar tüm geçmiş sürümlere anında erişilebilir.
    - **Gelişmiş Admin Paneli v2 (`AdminPanel.tsx`, `AdminLogsTab.tsx`, `AdminGachaLogsTab.tsx`, `AdminAnnouncementStudio.tsx`):**
      - **Kullanıcı Logları** ve **Gacha Logları** sekmeleri (arama, olay/banner/nadirlik/Shiny filtreleri, satır içi JSON detayı, sayfalama, CSV/JSON dışa aktarma) eklendi.
      - **Oyuncu Röntgeni** 5 alt sekmeye bölündü: *Slotlar & Takım*, *Oturumlar*, *Tüm Logları*, *Gacha Geçmişi*, *Hediye & Defter & AC*.
      - **Zamanlı & Süreli Duyuru Stüdyosu:** Hemen yayınla / zamanlı başlangıç, hazır süre şablonları (`Süresiz`, `1s`, `6s`, `24s`, `3g`, `7g`, `Özel Tarih`), düzenleme, duraklatma/aktifleştirme ve **Canlı Oyuncu Önizleme** kartı eklendi.
- **Önemli notlar:**
  - Kayıt uyumluluğu korundu (`SAVE_SCHEMA_VERSION = 3`, opsiyonel `gachaHistory` alanı geriye dönük tam uyumlu).
  - TR/EN çeviri eşliği (`tr.ts` & `en.ts`) ve `APP_VERSION = 'v0.64'` güncellendi.
  - Doğrulama:
    - `npm run check` (`tsc --noEmit`, `eslint .` 0 hata / 0 uyarı, tüm Vitest testleri — yeni `gachaHistory.test.ts`, `liveOps.test.ts`, `changelog.test.ts` dahil) ve `npm run build` geçti.
    - Supabase canlı `get_advisors` (`security` & `performance`) temiz; 142 geçmiş gacha kaydı doğrulandı.
    - Playwright (`scripts/v064-full-verify.mjs`, `v053-admin-telemetry-check.mjs`, `release-auth-check.mjs`): tümü **`ok: true`**, `consoleErrors: []`, `pageErrors: []`, `0 px` taşma (`1366×840`, `1024×768`, `390×844`, `360×740`), çağrı geçmişi tablosunda `0` kırpılmış hücre.
- **Görseller:**

![Yenilenen Giriş Ekranı & Canlı Duyuru Paneli — Pastel (v0.64)](devlog-assets/v0.64/title-rework-pastel.png)

![Yenilenen Giriş Ekranı & Canlı Duyuru Paneli — Cyber (v0.64)](devlog-assets/v0.64/title-rework-cyber.png)

![Giriş Ekranı · İlk 5 Güncelleme & Sürüm Seçici — Cyber (v0.64)](devlog-assets/v0.64/title-updates-five-cyber.png)

![Giriş Ekranı · Tüm Sürümler Arşivi (v0.1–v0.64) (v0.64)](devlog-assets/v0.64/title-changelog-archive-cyber.png)

![Yenilenen Giriş Ekranı — Mobil 390×844 (v0.64)](devlog-assets/v0.64/title-rework-mobile.png)

![Genshin Tarzı Çağrı Geçmişi · Masaüstü (v0.64)](devlog-assets/v0.64/summon-history-desktop-pastel.png)

![Genshin Tarzı Çağrı Geçmişi · Mobil 390×844 (v0.64)](devlog-assets/v0.64/summon-history-mobile.png)

![Harita Bölge Menüsü · Yalnız Warp Geçişi (v0.64)](devlog-assets/v0.64/map-warp-only-region-menu.png)

![Admin Paneli v2 · Genel Bakış — Cyber (v0.64)](devlog-assets/v0.64/admin-overview-v2-cyber.png)

![Admin Paneli v2 · Oyuncu Röntgeni Gacha Geçmişi (v0.64)](devlog-assets/v0.64/admin-player-xray-gacha-cyber.png)

![Admin Paneli v2 · Tüm Kullanıcı Logları & JSON Detay (v0.64)](devlog-assets/v0.64/admin-user-logs-cyber.png)

![Admin Paneli v2 · Tüm Gacha Logları (v0.64)](devlog-assets/v0.64/admin-gacha-logs-cyber.png)

![Admin Paneli v2 · Zamanlı & Süreli Duyuru Stüdyosu — Pastel (v0.64)](devlog-assets/v0.64/admin-announcement-studio-pastel.png)

![Admin Paneli v2 · Mobil 390×844 (v0.64)](devlog-assets/v0.64/admin-v2-mobile.png)

## v0.65 — Ortak oyun saati ve bulut kaydı (28.12.2026)

- **Neydi → Ne oldu** — Her girişte 06.00'a dönen sayaç, sunucunun UTC zamanına bağlandı. 15 dakika gündüz ve 15 dakika gece tüm oyuncular için aynı anda ilerliyor. Haritada İstanbul saati (UTC+3) de görünüyor.
- **Bulut kaydı** — İlk yazım onaylanmadan hesaplı macera başlamıyor. Kesilen yazımlar yeniden deneniyor. Kayıt reddi ile bağlantı hatası ayrı gösteriliyor. Önceki sürümde buluta hiç ulaşmamış bir macera için aynı cihazdaki geçerli başlangıç yedeği ve ilerleme sırayla sunucuya gönderiliyor. Sunucunun mevcut doğrulama kuralları korunuyor.
- **Doğrulama** — v0.64 paketinde 65 saniyelik ilerlemeyle `starter_playtime_invalid` hatası tekrarlandı. v0.65 ile aynı ilerleme kurtarıldı. Chromium tablet ve masaüstü oturumlarında bağlantı kesintisi, kayıp yanıt, yeniden açma ve saat değişikliği denendi. Hesap testlerinde yerel PostgreSQL üzerinde projenin yedi SQL geçişi ve benzetilmiş kimlik servisi kullanıldı. 89 test, TypeScript, ESLint ve üretim derlemesi geçti.
- **Yayın** — [v0.65-481ae62a](https://qinlen.github.io/) canlıda doğrulandı. İstanbul saati 09.30'da gece gündüze geçti. Tarayıcı hatası görülmedi.
- **Görseller** — [Tablet · Pastel](devlog-assets/v0.65/tablet.png) · [Masaüstü · Cyber](devlog-assets/v0.65/desktop.png) · [Başarılı kayıt](devlog-assets/v0.65/saved.png) · [Yerel kaydı kurtarma](devlog-assets/v0.65/recovery.png) · [Canlı gündüz geçişi](devlog-assets/v0.65/live.png)

## v0.66 — Takım sınırı ve inceleme nedenleri (28.12.2026)

- **Neydi → Ne oldu** — Dolu takımda yumurta açılınca beşinci Pokémon oluşabiliyor, bulut kaydı `invalid_party` nedeniyle reddediliyordu. Artık yeni üye PC’ye gidiyor. Eski yerel kayıtta dördü aşan üyeler korunuyor. Yer kalmadığında işlemden önce uyarı gösteriliyor.
- **İnceleme** — Oyuncu, kayıt yuvasında ve oyun içinde inceleme nedenini görebiliyor. Yönetim paneli aktif bayrak ile geçmiş olayları ayrı gösteriyor. Eski olaylarda reddedilen takımın boyutu tutulmadığı için yalnızca bilinen bilgiler gösteriliyor.
- **Doğrulama** — Üç ve dört üyeli takım, dolu PC, taşan yerel kayıt, yeniden açma ve yönetici onayı denendi. [v0.66-33be496a](https://github.com/qinlen/qinlen.github.io/commit/822dbf25ce877d6f91a295629009109d25aec516) yayımlandı.
- **Görseller** — [Yumurtadan PC’ye](devlog-assets/v0.66/egg-after.png) · [Yuva · Pastel](devlog-assets/v0.66/slot-pastel.png) · [Yuva · Cyber](devlog-assets/v0.66/slot-cyber.png) · [Bildirim · Pastel](devlog-assets/v0.66/notice-pastel.png) · [Bildirim · Cyber](devlog-assets/v0.66/notice-cyber.png) · [Yönetim · Pastel](devlog-assets/v0.66/admin-pastel.png) · [Yönetim · Cyber](devlog-assets/v0.66/admin-cyber.png)

## v0.67 — Bulut kaydı ve tekrarlanan işaretlemeler (28.12.2026)

- **Neydi → Ne oldu** — Kayıp yanıtlar gereksiz çakışma çıkarıyor, eski cihaz güncel kaydın üzerine yazabiliyordu. Sunucu macera kimliğini ve kayıt sürümünü kontrol ediyor. Cihaz, sunucuya ulaşmış yazımı tanıyor. Eşitlenmemiş kayıt hesap ve yuva bazında saklanıyor. Çıkış yalnızca kullanılan oturumu kapatıyor.
- **Kayıt güvenliği** — Bulut hesabında yeni oyun önce mevcut ilerlemeyi eşitleyip yuvaları açıyor. Sunucunun onayladığı çanta ve çağırma sonuçları birlikte yerel kayda alınıyor. Çakışmada iki kopyayı da değiştirmeden menüye dönülebiliyor.
- **İnceleme** — Aynı kayıt sürümündeki aynı hatalı veri yeniden reddediliyor, ancak yeni olay oluşturmuyor ve kaldırılan bayrağı geri getirmiyor. Farklı geçersiz değişiklikler incelenmeye devam ediyor. Yeni olaylarda takım ve PC boyutu veya küre değişimi görülebiliyor.
- **Doğrulama** — 118 test, TypeScript, ESLint ve üretim derlemesi geçti. Chromium’da tablet görünümü, iki sekme ve iki cihaz, ağ kesintisi, kayıp yanıt, hesap değişimi, küre birleştirme, çağırma, kayıt kurtarma ve bayrak kaldırma denendi. Hesap testleri yerel PostgreSQL ve benzetilmiş kimlik servisiyle çalıştı. Yayımlanan istemcide tekrar gönderme ve kesintiden sonra çakışma çözümü de sınandı.
- **Yayın** — [v0.67-e9c2dc55](https://github.com/qinlen/qinlen.github.io/commit/f84893937d9bd5891e5b05bc3b33e0162b847142) [oyun sayfasında](https://qinlen.github.io/) doğrulandı. 0008 ve 0009 birlikte uygulandı. Canlı kayıt işlevi testteki sürümle eşleşti ve erişim izinleri korundu.
- **Görseller** — [Çakışma · Pastel](devlog-assets/v0.67/conflict-pastel.png) · [Çakışma · Cyber](devlog-assets/v0.67/conflict-cyber.png) · [Küre incelemesi · Pastel](devlog-assets/v0.67/admin-pastel.png) · [Küre incelemesi · Cyber](devlog-assets/v0.67/admin-cyber.png)

## v0.68 — PokéBattle yönetim paneli ve hesap moderasyonu (28.12.2026)

- **Neydi → Ne oldu** — Oyuncu incelemesi kayıt yuvası bayraklarıyla sınırlıydı. Artık 12 sayfada oyuncu ve eğitmen aranabiliyor, takım ve PC kutusu incelenebiliyor. Yetkililer gerekçeli yasak koyabiliyor, yasağı kaldırabiliyor ve ekip notu bırakabiliyor.
- **Ortak tasarım** — [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/accessibility) temel alındı. Ana kontroller 44 px, sayfa başlıkları 22–30 px, gövde yazısı 15 px. Klavye odağı görünür. Grafikler çizgi biçimiyle ayrılıyor ve tablo olarak da okunabiliyor. [Fluent 2](https://fluent2.microsoft.design/layout) ve [Atlassian](https://atlassian.design/foundations/spacing/) doğrultusunda tek boşluk ölçeği 4, 8, 12, 16, 20, 24 ve 32 px.
- **Yerleşim** — [Material 3](https://m3.material.io/foundations/layout/canonical-layouts), [Carbon](https://carbondesignsystem.com/components/data-table/usage/) ve [Ant Design](https://ant.design/docs/spec/data-display/) ilkeleri panelin yerleşimine uyarlandı. 1200 px ve altında menü açılır, 840 px ve altında özet dört sütundan ikiye iner ve oyuncu satırları kartlara dönüşür. Tablolar başlıklarını, filtrelerini ve sayfalamayı korur.
- **Yetkiler** — Moderatör en çok 7 günlük yasak koyabilir ve bu sınır içindeki yasakları kaldırabilir. Yönetici ayrıca 30 günlük veya süresiz yasak, hediye ve duyuru işlemlerini yönetir. Yetki değişikliği ve eski telemetri temizliği üst yöneticiye aittir. Hesap yasağı çevrimiçi oyunu kapsar. Yuva incelemesi ayrı tutulur.
- **Canlı veritabanı** — Önceki işlevler yedeklendi. Geçiş ve geri alma ayrı PostgreSQL ortamında sınandı. `0010_admin_moderation.sql` canlı Supabase projesine uygulandı. 35 işlev, 7 erişim kuralı ve anonim erişimin reddi doğrulandı. Canlı oyuncuların rolleri ve kayıtları değiştirilmedi.
- **Doğrulama** — Üretim derlemesi, TypeScript, ESLint ve ilgili 20 test geçti. 320–1920 px arasında 11 genişlikte sayfalar ve iletişim kutuları kontrol edildi. Yetki sınırları, yasak süresi, açık oturum, son satırın kaldırılması, kayıt bütünlüğü, duyuru zamanlaması ve dışa aktarma ayrı test hesaplarıyla denendi.
- **Genel bakış** — Tarayıcı görüntülerindeki toplu sayılar canlı oyundan, oturum ise yerel test ortamından alındı. [Pastel](devlog-assets/v0.68/genel-bakis-pastel.png) · [Cyber](devlog-assets/v0.68/genel-bakis-cyber.png) · [Tablet](devlog-assets/v0.68/tablet.png) · [Telefon](devlog-assets/v0.68/mobil-cyber.png)
- **Test hesapları** — [Oyuncular](devlog-assets/v0.68/oyuncular.png) · [Karakter inceleme](devlog-assets/v0.68/oyuncu-inceleme.png) · [Pokémon ayrıntıları](devlog-assets/v0.68/pokemon-detay.png) · [Yasak onayı](devlog-assets/v0.68/yasak-onayi.png) · [Mobil moderasyon](devlog-assets/v0.68/mobil-moderasyon.png)

## v0.69 — Yeni arayüz ve canlı etkinlikler yayını (28.12.2026)

- **Neydi → Ne oldu** — Canlıdaki `2x Shiny Yakalama Etkinliği Başlıyor!` duyurusu yalnızca metin duyurusu (`event_kind='none'`, `event_multiplier=1`) olarak duruyordu. Yeni arayüz ve canlı etkinlik altyapısı (`v0.69-4ef989f8`) canlı oyun sitesinde yayımlandı ve mevcut metin ile başlangıç/bitiş tarihleri korunarak **Shiny ×2** bonusu bu duyuruya bağlandı.
- **Canlı etkinlik durumu** — Supabase (`pnviwvtxjaywboyfodxl`) üzerinde `0011_live_events.sql` geçişi ve RPC izinleri doğrulandı. `3f40d758-e02a-4baf-8056-d20eeeec87b0` duyurusuna yalnızca `event_kind='shiny'` ve `event_multiplier=2` bağlandı (`starts_at: 2026-12-28T13:19:45.636Z`, `ends_at: 2026-12-31T21:00:00Z`, içerik özeti değişmedi). Mevcut **Altın ×2** duyurusu (`a6f5738c-97a4-4164-b561-540df6c70124`, `14:48:20Z`–`15:48:20Z`) tüm ayarları ve süresiyle birebir korundu. `private.event_rate('shiny') = 2` ve `private.event_rate('gold') = 2` eşzamanlı aktif.
- **Yayın ve doğrulama** — [v0.69-4ef989f8](https://github.com/qinlen/qinlen.github.io/commit/2a45cbb2cfc626d0dd036b5288a954a8dac7510e) (`codeHash: bd8b3bc232448206`) [canlı sitede](https://qinlen.github.io/) doğrulandı; önceki sürüm (`v0.67`) varlıkları (`index-CeDKVlwr.js`, HTTP 200) korundu. Canlı tarayıcı testinde (Pastel, Cyber, Mobil 390×844 ve harita içi) `0` konsol/sayfa hatası, `0 px` taşma, iki aktif duyuru kartı ve harita Sürü Akını'nda `×6 Shiny` çarpanı doğrulandı.
- **Görseller** — [Giriş · Pastel](devlog-assets/v0.69/live-title-pastel.png) · [Giriş · Cyber](devlog-assets/v0.69/live-title-cyber.png) · [Giriş · Duyurular](devlog-assets/v0.69/live-title-events-expanded.png) · [Giriş · Mobil](devlog-assets/v0.69/live-title-mobile.png) · [Harita · Altın ×2](devlog-assets/v0.69/live-ingame-gold.png) · [Harita · Shiny ×2](devlog-assets/v0.69/live-ingame-shiny.png)

## v0.70 — Harita performansı ve katman optimizasyonu (28.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Harita görünümünde durgun halde bile `MapPier` SVG şamandıra animasyonu saniyede ~81 tam yerleşim (`Layout`), `TrainerNpc` `lookAround` animasyonu (`background-position-y`) her karede ana iş parçacığında boyama (`Paint`), gündüzleri `opacity: 0` olarak kalan gece ışık/kıvılcım ve `.map-rustle` katmanları 323 compositor katmanı (~207 MB GPU yüzeyi), `MapWater` her karede `2112×2112` (17 MB) tam tuval temizleme/çizim, `MapGate` piksel başına kapanış çağrısı ve `TileGround` senkron `finishGround` donma piki oluşturuyordu; ayrıca `Daylight`/`MapScreen`/`OverworldMapView` zamanlayıcıları her saniye tüm uygulamayı ve haritayı yeniden render ediyordu.
  - *Ne oldu:* Görünür efekt, animasyon, çözünürlük, oynanış ve mekaniklerden ödün vermeden: şamandıra GPU-composited HTML katmanına alındı (`Layout` ~81/s → 1–2/s); NPC etrafa bakış animasyonu periyodik `data-glancing` özniteliğine taşındı (`Paint` 239,7 → 8,0 ms); gündüz gizli gece/parıltı/dalga katmanları ve ekran dışı animasyonlar durduruldu (compositor katmanları `verdant-meadow`'da 323 → 176, `azure-coast`'ta 271 → 152, `crimson-caldera`'da 312 → 153); `MapWater` sıvı sınırlayıcı kutusuna, kirli dikdörtgen temizlemeye ve su bloğu elemesine geçirildi; `materials.ts` doğrudan `setTransform` ve `weather.ts` ekran dışı yağmur/parçacık elemesi eklendi; `MapGate` satır içi girdap + önceden çizilmiş ışık dokusuyla hızlandırıldı; `TileGround` artımlı `finishGround` ve hızlı piksel döngüsüne alındı; `DaylightClock` yerel 1 sn saatle ayrıştırılıp `MapScreen`/`OverworldMapView`/`MapStage` gereksiz yeniden render ve kare içi DOM yazımları azaltıldı.
- **Önemli notlar:**
  - Masaüstü Chromium vekil ölçümü (`1100×720`, `DPR=2`, `hasTouch: true`, Ryzen 5 5600 / RTX 3060, `1×` ve `4×` CPU kısıtlama): `1×` yürüyüşte `57,8 → 119,3 FPS` (`>16,7 ms` kare oranı `%59,2 → %1,9`), gece yoğun yağmur yürüyüşünde `63,9 → 117,3 FPS`, `4×` vekilinde tüm senaryolarda `%26,8`–`%109,5` artış görüldü. Bu sayılar yalnızca masaüstü/emülasyon vekilidir; Huawei MatePad 11.5 cihazında gerçek doğrulama gerektirir.
  - Doğrulama: `npm run check` (`tsc --noEmit`, `eslint .`, 81 test dosyası / 903 test), `npm run build`, `node scripts/validateLayouts.mjs` (6/6) ve tarayıcı hareket/çarpışma/etkileşim/saat regresyon testi hatasız geçti. Mevcut kayıt şeması ve çalışma ağacındaki diğer değişiklikler korundu.
- **Görseller:**

![Verdant Meadow · Gündüz (Pastel) — v0.70](devlog-assets/v0.70/meadow-day-pastel.png)

![Verdant Meadow · Gündüz (Cyber) — v0.70](devlog-assets/v0.70/meadow-day-cyber.png)

![Azure Coral Coast · Gece & Yağmur (Cyber) — v0.70](devlog-assets/v0.70/coast-night-cyber.png)

![Crimson Magma Caldera · Gece & Lav/İskele (Cyber) — v0.70](devlog-assets/v0.70/caldera-night-cyber.png)

## v0.71 — UX netliği, duyuru kapsamı, menü açıklamaları ve okunurluk iyileştirmeleri (28.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* (1) Savaşta hızlı top düğmesi yalnız `%.. ×adet` gösteriyordu; (2) misafir kaydının yerel ve sıralama dışı olduğu yalnız düğme altındaki küçük/soluk notta duruyordu; (3) durum rozetlerinde doğrudan açıklama ipucu yoktu ve hamle kartındaki kategori (`Fiz`/`Özl`/`Drm`, `9.5px`) ile `PP` (`11px`) yazıları küçük ve sabit pikseldi; (4) menüde `PC Kutusu`, `Apex Kulesi` (`BP`) ve `İpuçları` gibi terimlerin kısa açıklaması yoktu; (5) giriş kapağındaki duyuru çağrısı kalan süreyi ve detay yönlendirmesini, haritadaki duyuru şeridi ise kapsamı/detay etiketini ve kapatınca geri açma yolunu net göstermiyordu; (6) `İlk Adımlar` pasifti ve üstteki `QuestTracker` ile rol ilişkisi belirtilmiyordu; (7) birçok ikincil metin sabit `px` olduğu için `Büyük yazı` (`19px` kök) ayarından etkilenmiyordu.
  - *Ne oldu:* Hızlı top düğmesi masaüstünde `Yakala %.. · N adet [C]` biçimine (dar ekranda kompakt kalarak) geçirildi ve `1 tur harcar` ipucu eklendi; misafir düğmesine `Yerel · Sıralama dışı` rozeti, altına yüksek kontrastlı bilgi kutusu ve harita üst çubuğuna belirgin `Misafir` rozeti eklendi; durum rozetlerine yetenek duyarlı (`guts` dahil) açıklama `title`’ı, hamle kartlarına masaüstünde tam kategori etiketi (`Fiziksel`/`Özel`/`Durum`) ve büyütülmüş `PP` okunurluğu getirildi; menü ve `PC Kutusu` başlığına kısa Türkçe/İngilizce alt açıklamalar eklendi; kapak hero duyuru çağrısı kalan süre + `+N duyuru` + `Detayları gör` ile güçlendirildi, kapak ve harita duyuru detaylarına `announcementScopeLabel` kapsam etiketi ve menüye `Aktif Duyurular` geri açma satırı eklendi; `İlk Adımlar` etkileşimli adımlara + `Sıradaki` vurgusuna, `QuestTracker` ise `Hikâye` / `Görev` rol rozetine kavuşturuldu; kritik ikincil metinler `rem` tabanına taşınarak `Büyük yazı` moduyla uyumlu hâle getirildi.
- **Önemli notlar:**
  - Mevcut oyun mekanikleri, Gold/Shiny ödül ve olasılık hesapları, etkinlik işlevleri, MatePad harita performans optimizasyonları (`v0.70`) ve kayıt şeması korundu.
  - Doğrulama: `npm run check` (`tsc --noEmit`, `eslint .`, 81 test dosyası / 904 test), `npm run build` ve yerel Chromium (Playwright) akış kontrolleri (giriş/misafir, duyurular, harita, menü, PC Kutusu, vahşi savaş turu; Pastel + Cyber; Normal + Büyük yazı; 1440×900, 1366×768 ve 390×844) `0` hata ve `0 px` yatay taşmayla geçti. Gerçek kullanıcı testi bu turda yapılmadı; iyileştirmeler teknik/görsel doğrulamaya dayanır.
- **Görseller:**

![Giriş Ekranı · Misafir Uyarısı & Duyuru Çağrısı (Pastel) — v0.71](devlog-assets/v0.71/title-pastel.png)

![Giriş Ekranı · Misafir Uyarısı & Duyuru Çağrısı (Cyber) — v0.71](devlog-assets/v0.71/title-cyber.png)

![Harita · Duyuru Kapsamı, İlk Adımlar & Görev Rolü (Pastel) — v0.71](devlog-assets/v0.71/map-pastel.png)

![Harita · Menü Alt Açıklamaları & Aktif Duyurular (Pastel) — v0.71](devlog-assets/v0.71/menu-pastel.png)

![Harita · Cyber + Büyük Yazı (19px) — v0.71](devlog-assets/v0.71/map-cyber-large.png)

![Savaş · Hızlı Top, Tam Kategori & PP Okunurluğu (Pastel) — v0.71](devlog-assets/v0.71/battle-pastel.png)

![Savaş · Cyber + Büyük Yazı (19px) — v0.71](devlog-assets/v0.71/battle-cyber-large.png)

## v0.72 — Etkinlik geçişleri, sade zafer ekranı, sakin kaçış ve Obsidian Mines görsel cilası (28.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* (1) Zafer ekranında altın ödülü hem çipte kırılımlı alt metinle hem altta "Altın ×2 · Toplama dahil" şeridiyle tekrarlanıyor, Shiny etkinliği ise `1/4096 → 1/2048 (%0,049)` gibi ayrıntılı olasılık metniyle gösteriliyordu; (2) ana sayfa hero duyuru çağrısı tüm bonusları tek etikette birleştirip yalnızca tek bir kalan süre gösteriyordu, 3 hedef kartı sürekli tam paragraf göstererek duyuruları aşağı itiyordu; (3) haritadaki etkinlik bilgi ekranı yalın bir metin kutusuydu ve özeti kapatan oyuncu için üst menüde doğrudan güncel boost simgesi yoktu; (4) savaştan kaçışta `paintFlee` büyük mavi `Veil.mist` dalgaları ve 104 uçuşan parçacık çiziyor, haritada `.interact-hint` belirip kayboldukça `.field-status` yukarı-aşağı 54 px zıplıyor ve dönüş/eşya mesajları uzuyordu; (5) Obsidian Crystal Mines’ta `weather.ts` gece bile hızlı ve opak turuncu/bej `Veil.dust` katmanı ve yaprak/çizgi parçacıkları çiziyor, `TileGround.tsx` ise `putImageData` 48×48 karo sınırında kesilen `tile === 'c'` blend yarıçapı, `rock` `else tone -= 31` eteği ve komşu köşede sönümlenmeyen `above`/`left` gölgeleri yüzünden taş ve kristaller çevresinde kare/dikdörtgen koyu artefaktlar üretiyordu.
  - *Ne oldu:* (1) `BattleOutcomeSummary.tsx` toplam altını coin görseli (`ItemIcon`) ile tek kez gösterir hâle getirildi; etkinlikle güçlendirilmişse yanında hareketli SVG çift ok (`BoostArrowIcon`) + `×2`/`×4` rozeti yer alır, "Toplama dahil" tekrarı ve ayrıntılı `1/2048` oranı kaldırılarak temiz `Shiny ×2` etkinlik rozeti bırakıldı, etkinlik yokken yalın görünüm korundu. (2) `TitleScreen.tsx` aktif Altın ve Shiny etkinlikleri arasında hafif geçiş yapan (üzerine gelince/odaklanınca duraklayan, `prefers-reduced-motion` uyumlu) ve her etkinliğin kendi gerçek kalan süresini Detaylar’a tıklamadan gösteren etkinlik alanına kavuştu; tek, sıfır ve süresi dolan etkinlik durumları ele alındı. 3 hedef kartı (`Pokédex`, `Altı rozet`, `Pokémon çağır`) erişilebilir `<details>` yapısıyla sıkıştırılarak yararlı bilgi silinmeden duyuru önceliği yükseltildi. (3) `LiveOpsBar.tsx` harita etkinlik bilgi paneli çoklu etkinlik sekmeleri, ilerleme çubuğu ve kapsam etiketiyle yenilendi; `OverworldMapView.tsx` üst menüsüne güncel aktif boosta göre (`gold`, `shiny`, `both` veya genel duyuru) dinamik ikonlu Boosted giriş düğmesi eklendi. (4) `flee.ts` kısa kenar vinyeti, hafif adım tozu ve ince yatay çekilme çizgileriyle sakinleştirildi (`560 ms`); `Exploration.css` içinde `.field-status` sabit alt çapaya (`bottom: 58px`, joystick ile `152px`) alınarak `.interact-hint` gelip gittiğinde 0 px kayma sağlandı ve `compactBattleReceipt` ile dönüş/eşya bildirimleri özlü hâle getirildi. (5) `weather.ts` içinde maden rüzgârı gece serin/hafif mağara hava akımı ve yavaş kristal tozlarına dönüştürüldü (~%70 daha az parçacık); `TileGround.tsx` içinde `c` kristal zemini, `R` kaya taban eteği ve `above`/`left` gölgeleri komşu farkındalıklı yumuşak `smoothstep` geçişiyle karo sınırında sıfıra indirildi.
- **Önemli notlar:**
  - Ödül hesapları, Shiny RNG, kayıt şeması ve önceki v0.65–v0.71 (bulut kayıt, moderasyon, canlı etkinlikler, MatePad performans, UX netliği) çalışmaları aynen korundu.
  - Doğrulama: `npm run check` (`tsc --noEmit`, `eslint .`, 81 test dosyası / 904 test), `npm run build`, `node scripts/validateLayouts.mjs` (6/6) ve üretim derlemesi üzerinde Playwright doğrulaması (ana sayfa çoklu/tek/sıfır/süresi dolan etkinlik & mobil, harita etkinlik paneli & kapatıp üst menü Boosted simgesinden yeniden açma, etkinlikli/etkinliksiz zafer, kaçış geçişi & 0 px zıplamasız toast, Obsidian Crystal Mines gündüz/gece/tablet 1024×768, Pastel + Cyber) `0` sayfa hatası ve `0 px` yatay taşmayla geçti.
- **Görseller:**

![Ana Sayfa · Çoklu Etkinlik Geçişi & Sıkıştırılmış Hedef Kartları (Pastel) — v0.72](devlog-assets/v0.72/title-events-pastel.png)

![Ana Sayfa · Çoklu Etkinlik Geçişi & Sıkıştırılmış Hedef Kartları (Cyber) — v0.72](devlog-assets/v0.72/title-events-cyber.png)

![Harita · Yenilenmiş Etkinlik Bilgi Ekranı & Üst Menü Boosted Girişi (Pastel) — v0.72](devlog-assets/v0.72/map-event-panel-pastel.png)

![Zafer Ekranı · Tek Toplam Altın + Boosted Oku & Sade Shiny ×2 (Pastel) — v0.72](devlog-assets/v0.72/victory-events-pastel.png)

![Zafer Ekranı · Etkinliksiz Yalın Durum (Cyber) — v0.72](devlog-assets/v0.72/victory-plain-cyber.png)

![Harita · Sakin Kaçış Geçişi (Pastel) — v0.72](devlog-assets/v0.72/flee-transition-pastel.png)

![Harita · Sabit Yerleşimli Özlü Bildirim & Etkileşim İpucu (Pastel) — v0.72](devlog-assets/v0.72/map-toast-stable.png)

![Obsidian Crystal Mines · Gündüz, Yumuşak Kaya/Kristal Gölgeleri (Pastel) — v0.72](devlog-assets/v0.72/mines-day-pastel.png)

![Obsidian Crystal Mines · Gece & Tablet 1024×768 Doğal Mağara Atmosferi (Cyber) — v0.72](devlog-assets/v0.72/mines-night-tablet.png)

## v0.73 — Savaş ekranında sabit yerleşim (28.12.2026)

- **Neydi → Ne oldu** — Alan rozeti orta sütunu genişletiyor, durumlar kalkanı alt satıra itiyor ve sonuç açıldığında hamle kartlarının kapladığı alan değişiyordu. Artık can ve kalkan aynı hizada kalıyor. Rozetlerin kendi satırı var. Sığmayanlara ok düğmesi, dokunma veya klavyeyle ulaşılabiliyor. Tahmini sıranın beş adımı ve komutlar için ayrılan alan sabit. Uzun sonuçlar panel içinde kaydırılıyor.
- **Ölçüm** — 1440×900’de ilk darbede 499 → 438 px olan can kabı genişliği 518 px’te kaldı. 390×844’te yakalama sonunda 417 → 224 px olan arena yüksekliği 321 px’te kaldı. 14 ekran boyutunda kontrollü durumlarla Pastel ve Cyber temaları, normal ve büyük yazı denendi. Çoklu durum ve Uyanış bu kontrollerde birlikte gösterildi. Animasyonlu üretim derlemesinde darbe, iksir, bayılma, değişim, zafer ve yakalama yerel misafir kaydıyla doğrulandı.
- **Doğrulama** — TypeScript, ESLint, 904 test, altı harita ve üretim derlemesi geçti. Savaş kuralları, rastgelelik, ödüller ve kayıt biçimi değişmedi.
- **Görseller** — [Rozetler önce](devlog-assets/v0.73/before-1440-stack.png) · [Rozetler sonra](devlog-assets/v0.73/final-1440-stack.png) · [Cyber dar ekran](devlog-assets/v0.73/final-390-badge.png) · [Zafer](devlog-assets/v0.73/now-victory.png) · [Yakalama önce](devlog-assets/v0.73/prev-catch.png) · [Yakalama sonra](devlog-assets/v0.73/now-catch.png)

## v0.74 — Tablette harita ve savaş sonucu (28.12.2026)

- **Neydi → Ne oldu** — Çizim yüzeyi sıfırlanınca zemin ve mini harita boş kalıyor, yağmur sağda ve altta birikiyordu. Zemin, su ve ışık katmanları yeniden çiziliyor. Hava efektleri her karede doğru ölçekte temizleniyor.
- **Savaş sonucu** — 1100×720’de 256 px’lik zafer raporu arenada 98 px’e sıkışıyordu. Kısa ekranlarda rapor artık komut panelinde. Yatay tablette yakalanan Pokémon’un özellikleriyle takım gelişimi yan yana. Uzun raporlar kaydırılabiliyor.
- **Doğrulama** — Chrome’da Azure Coral Coast üzerinde çizim yüzeyinin kaybı ve geri gelmesi benzetildi. Cyber ve Pastel temaları, azaltılmış hareket, zafer ve yakalama kontrol edildi. Fiziksel MatePad denenmedi. TypeScript, ESLint, 904 test, altı harita kontrolü ve üretim derlemesi geçti. Oyun kuralları ve kayıt biçimi değişmedi.
- **Görseller** — [Harita önce](devlog-assets/v0.74/loss-old-reset.png) · [Harita sonra](devlog-assets/v0.74/loss-new-reset.png) · [Pastel](devlog-assets/v0.74/loss74-reset.png) · [Zafer önce](devlog-assets/v0.74/az-old-result1100.png) · [Zafer sonra](devlog-assets/v0.74/az-new-result1100.png) · [Yakalama](devlog-assets/v0.74/final74-result1100.png)

## v0.75 — Tam ekran ve haritada akıcılık (28.12.2026)

- **Neydi → Ne oldu** — Hareketli su katmanı bölgenin büyük bölümünü kaplıyordu. Artık kamera çevresinde çiziliyor ve çözünürlüğü korunuyor. Ekran dışındaki bitki animasyonları görünür alana yaklaşınca başlıyor. Destekleyen tarayıcılarda Ayarlar’dan tam ekrana girip çıkılabiliyor.
- **Ölçüm** — Azure Coral Coast köprüsünde dokunmatik yön tuşuyla iki tur yüründü. 1334×670, 1,75 piksel oranı ve üç kat CPU yavaşlatmalı Chrome’da ortalama kare aralığı 59–62 ms’den 30–33 ms’ye, yüzde 95’lik değer 97–103 ms’den 61–67 ms’ye düştü. Tekil uzun kareler kaldı. Bunlar fiziksel MatePad ölçümleri değil.
- **Doğrulama** — Altı bölge, genel görünüm, dikey ve yatay ekran, haritadan savaşa tam ekran geçişi, çıkış ve izin reddi kontrol edildi. TypeScript, ESLint, 904 test, harita doğrulaması ve üretim derlemesi geçti.
- **Görseller** — [Tam ekran düğmesi](devlog-assets/v0.75/qa75-settings.png) · [Pastel tema](devlog-assets/v0.75/pastel75-active.png) · [Kıyıdaki yürüyüş](devlog-assets/v0.75/finaltime75.png)

## v0.76 — İki dilli duyurular, etkinlikler ve zorunlu güncelleme (29.12.2026)

- **Neydi → Ne oldu** — İngilizce metinler elle giriliyordu → Duyuru ve güncelleme kaydında çeviri, önizleme, elle düzeltme ve yeniden deneme eklendi. Kaynağı değişen elle düzenlenmiş alanlar onay bekler. Eksik çeviride oyuncu [TR] etiketli kaynağı görür. Panel açılınca sürüm arşivinin eksik çevirileri de kontrol edilir.
- **Etkinlikler** — Altın ve Shiny için sabit iki seçenek → Özel çarpan, savaş ve yakalama EXP’si, Pokémon ve nadirlik hedefli çağırma etkinlikleri. Sunucu saatinde başlangıç dahil, bitiş hariç. TSİ kullanılır. Aynı etkide en yüksek çarpan geçerlidir. Garanti ve ödeme havuzları korunur.
- **Sürüm** — İstemci kontrolü → Web sürümü, sunucu giriş ve işlem denetimi, Realtime bildirimi ve 15 saniyelik yedek kontrol. Oyun yerel kaydı yazamazsa zorunlu yenileme bekler.
- **Kurulum** — Supabase geçişleri 0012–0014 ve translate-tr işlevi gerekir. LibreTranslate uyumlu TRANSLATE_URL ve gerekiyorsa TRANSLATE_API_KEY yalnızca işlevin gizli ayarlarına girilir. Web yayını erişilebilir olduktan sonra gatcha dizininde `node scripts/verify-web-release.mjs <yayın-adresi>/` çalıştırılır. Yalnız doğrulama başarılıysa üretilen SQL uygulanır.
- **Doğrulama** — TypeScript, ESLint, 909 test, son değişikliklerde 78 ilgili test ve üretim derlemesi geçti. Bellekteki PostgreSQL’de 14 geçiş, roller, zaman sınırları, EXP, ağırlıklar ve gerçek çekiliş RPC’si sınandı. Chrome’da yerel oturumla iki tema, düzenleme, duraklatma, TR/EN, çeviri hatası, eski sürüm engeli, tekrar deneme ve yenileme doğrulandı. Çeviri sağlayıcısı yerel test yanıtıyla sınandı. Canlı veriye dokunulmadı ve dağıtım yapılmadı.
- **Görseller** — [Pastel panel](devlog-assets/v0.76/admin.png) · [Cyber panel](devlog-assets/v0.76/admin-cyber.png) · [Türkçe](devlog-assets/v0.76/tr.png) · [İngilizce](devlog-assets/v0.76/en.png) · [Güncelleme notları](devlog-assets/v0.76/notes.png) · [Zorunlu güncelleme testi](devlog-assets/v0.76/update.png)

## v0.77 — Cihazda ücretsiz Türkçe–İngilizce çeviri (29.12.2026)

- **Neydi → Ne oldu** — Serbest metin için harici çeviri sunucusu gerekiyordu → Duyuru ve güncelleme notları varsayılan olarak yönetici tarayıcısında çevriliyor. İlk kullanımda dil paketi indiriliyor. Ek hesap, anahtar, ücretli servis veya translate-tr kurulumu gerekmiyor. Desteklenmeyen tarayıcıda elle düzenleme, tekrar deneme ve [TR] kaynak gösterimi korunuyor.
- **Teknik** — Güncel masaüstü Chrome’da HTTPS veya localhost kullanılır. Kaydedilmiş İngilizce metinleri oyuncular doğrudan alır. 0014 geçişi arşivdeki v0.17a biçimini de kabul ediyor. Önceden yapılandırılmış LibreTranslate yalnızca VITE_TRANSLATION_PROVIDER=libretranslate seçilirse kullanılır.
- **Doğrulama** — Chrome’un gerçek dil paketiyle 76 eski sürüm notu yerel PostgreSQL testinde çevrildi ve kaydedildi. Türkçe metin değişikliği, kalın yazı, değişkenler ve EN oyuncu ekranı kontrol edildi. 8 ilgili test, veritabanı testi, TypeScript, ESLint ve üretim derlemesi geçti. Üretime dağıtım yapılmadı.
- **Görseller** — [Pastel panel](devlog-assets/v0.77/translation-pastel.png) · [Cyber panel](devlog-assets/v0.77/translation-cyber.png) · [İngilizce arşiv](devlog-assets/v0.77/notes.png)

### v0.77 — Canlı yayın (29.12.2026)
- **Neydi → Ne oldu** — Canlı web sürümü v0.75’ten v0.77’ye yükseltildi. Supabase 0012–0014 geçişleri uygulandı. Mevcut Shiny duyurusuna İngilizce metin ve arşive 76 çeviri eklendi. Çeviri için varsayılan cihaz modu kullanılıyor.
- **Kayıt güvenliği** — Yayın öncesi şifreli yedek doğrulandı. İki oyun kaydının tüm satır içerikleri geçiş öncesi ve zorunlu güncelleme etkinleştirildikten sonra eşleşti.
- **Doğrulama** — 910 test, harita kontrolü, TypeScript, ESLint ve üretim derlemesi geçti. [Canlı web paketi](https://github.com/qinlen/qinlen.github.io/commit/c4878fc64d81746397810995021294d0488c8676) yerel derlemeyle karşılaştırıldı. Chrome’da giriş ekranı ve iki dil doğrulandıktan sonra en düşük sürüm v0.77 yapıldı. Sunucu, eski ve sürümsüz EXP isteklerine HTTP 426, güncel isteğe HTTP 200 verdi. Açık Chrome oturumunda eski sürüm başlıklarıyla zorunlu güncelleme ve yenileme sınandı.
- **Canlı ekranlar** — [Türkçe](devlog-assets/v0.77/live-tr.png) · [İngilizce](devlog-assets/v0.77/live-en.png)

## v0.78 — Harita ve çağırma etkinlikleri (29.12.2026)
- **Neydi → Ne oldu** — Vite geliştirme sunucusu eski kod özetiyle üretim güncellemesini açıp manifest yerine HTML alıyordu. Yerelde üretim güncelleyicisi çalışmıyor. Bulut giriş denetimi ile üretimdeki zorunlu sürüm ve dosya doğrulaması korunuyor.
- **Oranlar** — Mevcut çağırma etkinlikleri korundu. Normal arama, rastgele karşılaşma ve yeni iz çekilişlerinde bölge ve vakte uygun Pokémon veya nadirlik için en yüksek harita çarpanı uygulanıyor. Toplam %100. Sunaklar ve önceden belirlenmiş bireyler değişmiyor. Başlangıç dahil, bitiş hariç.
- **Panel** — Etkinlikler ayrı menüde. Düzenlenebilir TR/EN taslaklar yönetici yayımlayana kadar formda kalıyor. Zamanlı giriş TSİ, mesaj saatleri UTC. Anında başlayan etkinliklerde süre sunucudaki yayın anından hesaplanıyor.
- **Doğrulama** — 96 test, değişen kaynaklarda ESLint, TypeScript, üretim derlemesi ve yerel PostgreSQL testleri geçti. Chrome’da iki geliştirme adresi, üretim önizlemesi, el ile çeviri, sürüm engeli ve kayıt korunarak yenileme sınandı. 0015_map_events.sql yalnız yerel test veritabanına uygulandı. Canlıya yayın yapılmadı.
- **Görseller** — [Pastel panel](devlog-assets/v0.78/admin.png) · [Cyber panel](devlog-assets/v0.78/admin-cyber.png) · [Zamanlı taslak](devlog-assets/v0.78/scheduled.png) · [TR](devlog-assets/v0.78/tr.png) · [EN](devlog-assets/v0.78/en.png) · [Sürüm engeli](devlog-assets/v0.78/update.png)

### v0.78 — Canlı yayın (29.12.2026)
- **Neydi → Ne oldu** — [Canlı web paketi](https://github.com/qinlen/qinlen.github.io/commit/aa01d17876783d4055a37498c42188afcab78379) v0.77’den v0.78’e yükseldi. Supabase’de 0015 harita etkinliği geçişi uygulandı ve v0.78 İngilizce sürüm notu eklendi. İki etkinliğin içeriği korundu.
- **Kayıt güvenliği** — Yayından önce iki oyuncu kaydı şifreli yedeklendi ve yedek çözülerek doğrulandı. Geçiş ve zorunlu güncelleme sonrasında tüm satırların SHA-256 özeti yedekle eşleşti.
- **Doğrulama** — 919 test, TypeScript, ESLint ve üretim derlemesi geçti. Canlı ana sayfa, manifest, 45 JS/CSS ve 37 medya dosyası yerel paketle eşleşti. Chrome’da TR/EN açıldıktan sonra asgari sürüm v0.78 yapıldı. Açık v0.77 sekmesi engellendi, güncelleme düğmesiyle v0.78 açıldı ve yerel kontrol verisi korundu. EXP isteği v0.78’de HTTP 200, v0.77, yanlış kod özeti ve sürümsüz istekte HTTP 426 döndürdü.
- **Canlı ekranlar** — [TR](devlog-assets/v0.78/live-tr.png) · [EN](devlog-assets/v0.78/live-en.png) · [Zorunlu güncelleme](devlog-assets/v0.78/live-update.png)

## v0.79 — Etkinlik yönetimi ve canlı yayın (29.12.2026)
- **Neydi → Ne oldu** — Etkinlikler son 50 duyuru arasından seçiliyor, silme simgesi formun altında kalıyordu. Panel artık tüm etkinlikleri üstte listeliyor. Yönetici düzenleyebilir, duraklatabilir, devam ettirebilir, iptal edebilir, geri alabilir ve kalıcı olarak silebilir. İptal ve silme ayrı onay gerektiriyor. Geri alınan etkinlik duraklatılmış halde kalıyor.
- **Sunucu** — 0016_event_controls.sql geçişi uygulandı. İşlemler rol, sürüm ve kayıt zamanı kontrolünden geçiyor. Etkinlik değişiklikleri yönetim günlüğüne kaydediliyor. Supabase Realtime üzerinden içerik paylaşmadan yenileme sinyali gönderiliyor.
- **Doğrulama** — TypeScript, ESLint, 919 test ve üretim derlemesi geçti. Yerel PostgreSQL ve Chrome’da iptal, geri alma, kalıcı silme, süre, oran, yetki ve eşzamanlı değişiklik kontrolleri sınandı. Canlı etkinlikler silinmedi. Hazırlık sırasında değişen oyuncu kayıtlarının yedeği yenilendi. İki kayıt son şifreli yedekle eşleşti ve iki etkinlik açık kaldı.
- **Yayın** — [v0.79 web paketi](https://github.com/qinlen/qinlen.github.io/commit/412826eee21584443b981e48cffb7a0c6b72cb91) doğrulandı. Canlı Chrome’da iki dil ve yenileme sinyali doğrulandıktan sonra asgari sürüm v0.79 oldu. Açık v0.78 sekmesi engellendi ve güncelleme düğmesiyle yerel kontrol verisi korunarak v0.79’a geçti.
- **Görseller** — [Pastel](devlog-assets/v0.79/controls-pastel.png) · [Cyber](devlog-assets/v0.79/controls-cyber.png) · [İptal](devlog-assets/v0.79/cancel.png) · [Kalıcı silme](devlog-assets/v0.79/delete.png) · [Canlı güncelleme](devlog-assets/v0.79/live-update.png)

## v0.80 — Tablet/harita akıcılığı, FPS sayacı ve boosted arayüz düzeltmeleri (29.12.2026)
- **Neydi → Ne oldu:**
  - *Performans:* Haritada 100+ eşzamanlı bitki rüzgar CSS animasyonu, her karede inherited CSS custom property yazımı, 2 karoda bir DOM mount/unmount + IntersectionObserver yeniden kurulumu, yüksek çözünürlüklü çift 60 FPS canvas (`MapWater` + `Atmosphere`) ve yürürken 400ms'de bir senkron `localStorage` yazımı yüzünden tablet koşullarında sürekli takılma yaşanıyordu → Dokunmatik/tablet ve Düşük VFX için `data-perf-mode="balanced"` ile dekoratif rüzgar animasyonları kapatıldı (Yüksek VFX'te tekrar açılabilir); hareket döngüsünde doğrudan hedef öğelerin transform/opacity değerleri güncellendi; `useVisibleTiles` tamponu genişletilip kalıcı `IntersectionObserver` kullanıldı; `MapWater` ve `Atmosphere` canvas ölçek ve kare hızları cihaza göre dengelendi; otomatik kayıt `requestIdleCallback` ile boş aralıklara taşındı; Pokédex kartlarına `content-visibility: auto` eklendi.
  - *FPS Sayacı:* Ayarlar ekranından açılıp kapatılabilen, gerçek `requestAnimationFrame` kare sürelerinden hesaplanan (`FPS · ms`), React yeniden çizimine yol açmadan doğrudan DOM güncelleyen ve haritada alt-orta / savaşta üst-orta güvenli konumda duran sayaç eklendi.
  - *Boosted Arayüzü:* Üst menüdeki boosted simgelerinin negatif kenar boşluğu (`margin-left: -4px`) kaldırılarak simge, ok ve çarpan aralıkları/hizalamaları düzeltildi. Çağırma Olasılıkları ve Bölge Vahşi Türler listelerinde nadirlik boost rozeti artık her Pokémon satırında tekrarlanmıyor, yalnızca ilgili nadirlik başlığında (`Efsanevi` / `Legendary`) gösteriliyor (türe özel daha yüksek boost varsa yalnızca o satırda görünür).
  - *Gece Aydınlatması (Mobil Grafik Hatası):* `MapLighting.tsx` ve `index.css` üzerindeki 3 ayrı `mix-blend-mode` (`color` / `multiply` / `screen`) gece canvas'ı mobil GPU/WebView blend kırılmalarında düz mavi örtü, merdiven üstünde düz mavi kare blok ve aşırı parlak pencere lekelerine yol açabiliyordu → `mix-blend-mode` bağımlılığı kaldırılarak saf alpha-compositing (`destination-out` ışık havuzlu `.moon-shade` + düşük alfalı `.moon-bloom`, 2 canvas) yapısına geçildi; `.map-tint-layer` ve `.map-lighting::after` da `mix-blend-mode: normal` oldu.
- **Ölçüm (Emülasyon — 1334×670, DPR 1.75, dokunmatik, Chrome 3x CPU yavaşlatma; izole makinede 3 tekrarlı interleaved medyan; fiziksel tablet ölçümü değildir):**
  - Azure Coast yürüyüşü (`(6,3)` başlangıç, 6×850 ms dokunmatik rota, ≥4 benzersiz karo assert'li): **27,3 → 48,9 FPS**, ortalama kare süresi **36,6 → 20,5 ms**, p50 **30,4 → 18,2 ms**, p95 **78,8 → 30,3 ms**, p99 **91,1 → 60,6 ms**, max **127,3 → 66,7 ms**, >20 ms oranı **%100 → %33,9**, >50 ms oranı **%8,2 (13) → %2,2 (6)**, Layout **77,3 → 16,1 ms**, çalışan CSS animasyonu **95 → 11**.
  - Gerçek bölge geçişi (`Azure Coast (3,2) → Verdant Meadow`): **1773 → 1533 ms**, ortalama kare süresi **63,1 → 32,0 ms**, p50 **36,4 → 18,2 ms**, p95 **145,6 → 84,8 ms**, p99/max **466,8 → 369,8 ms**, >50 ms oranı **%31,0 → %13,0**.
  - Soğuk açılış: harita hazır olma **3218 → 3009 ms**, en uzun görev **978 → 814 ms**.
  - Savaş & VFX: **142,9 → 145,5 FPS**, p50 **6,1 ms**, p95 **12,1 → 6,2 ms**, p99 **18,1 → 18,2 ms**.
- **Kayıt güvenliği ve testler:** `saveScheduler.ts` + `saveScheduler.test.ts` (4 fake-timer testi) ile kritik ilerleme sonrası yürüyüş render'ının kaydı 900 ms/idle'a ertelemesi engellendi; `pagehide`/`beforeunload` anında kayıt eklendi. E2E'de gerçek yürüyüş (`6,3 → 5,3`) + 100 ms sonra anlık yenileme ve gerçek Çağırma (Gacha) + yürüyüş + 80 ms sonra anlık yenileme kalıcılığı doğrulandı.
- **Doğrulama:** `tsc --noEmit`, `eslint .`, `vitest run` (84 dosya, 926/926 test), `npm run build` ve Playwright görsel/DOM doğrulaması geçti.
- **Görseller:** [Harita — Tablet Cyber + FPS](devlog-assets/v0.80/overworld-tablet-cyber.png) · [Çağırma Olasılıkları — Tablet Cyber](devlog-assets/v0.80/summon-odds-tablet-cyber.png) · [Harita — Masaüstü Pastel + FPS](devlog-assets/v0.80/overworld-desktop-pastel.png) · [Çağırma Olasılıkları — Masaüstü Pastel](devlog-assets/v0.80/summon-odds-desktop-pastel.png) · [Ayarlar — FPS Anahtarı](devlog-assets/v0.80/settings-fps-cyber.png) · [Gece — Mobil Yatay](devlog-assets/v0.80/night-mobile-after.png) · [Gece — Masaüstü](devlog-assets/v0.80/night-desktop-after.png)

## v0.81 — Antigravity Gemini 4 Orkestrasyon Kuralı (`GEMINI.md`) (29.12.2026)
- **Neydi → Ne oldu:**
  - *Neydi:* Projede yalnızca genel oyun/kalite kurallarını içeren `AGENTS.md` bulunuyordu; Antigravity için Gemini 4 (Neon, Hydrogen, Carbon) çoklu ajan rol paylaşımı ve düşünme seviyesi kuralları tanımlı değildi.
  - *Ne oldu:* Proje köküne Antigravity tarafından otomatik yüklenen `GEMINI.md` kural dosyası eklendi. Neon (planlayıcı + doğrulayıcı), Hydrogen (hızlı paralel kapsamlı worker, 2 hata kuralı, yapılandırılmış rapor) ve Carbon (derin uzun soluklu worker, mimari/migrasyon analizi) iş akışı ile hazır alt ajan görev şablonları tanımlandı.
- **Önemli notlar:**
  - Oyun kodu, kayıt şeması veya görsel arayüzde değişiklik yapılmadı; yalnızca proje kökünde dokümantasyon/kural dosyası (`GEMINI.md`) oluşturuldu ve tüm projelerde geçerli olacak şekilde global `~/.gemini/config/GEMINI.md` konumuna da uyarlanarak kopyalandı.
  - `AGENTS.md` kurallarıyla tam uyumludur ve her oturumda `gatcha/` alt dizini dahil otomatik olarak devrededir.

## v0.82 — Mobil ve tablet harita, canvas kurtarma ve savaş arayüzü yerleşimi (29.12.2026)

- **Neydi → Ne oldu:**
  - *Harita & 2D Canvas Kurtarma:* Android tablet/mobil tarayıcılarda 2D canvas yüzeyi sessizce sıfırlandığında (`contextrestored` tetiklenmeden, arka plandan dönüşte veya yön değişiminde) zemin/su/minimap boş kalabiliyor, `Atmosphere` yağmur/bulut katmanı ise yalnızca sol-üst çeyreği temizleyip sağda ve altta üst üste binerek haritayı kapatıyordu. Ayrıca 4 Pokémon + görev takipçisi + etkinlik bildirimi açıkken üst bar, alt bar (`Vahşi Pokémon Ara`) ve mini harita sağdan taşabiliyordu → `Atmosphere.tsx`, `MapWater.tsx` ve `MapLighting.tsx` her çizim başında tam piksel sıfırlama (`setTransform(1,0,0,1,0,0)` + `clearRect(0,0,width,height)`) ve `isContextLost()` korumasıyla güçlendirildi; `useCanvasRecovery.ts` `contextrestored` yanında `pageshow` ve `hidden → visible` dönüşlerini de yakalayacak şekilde genişletildi; `TileGround.tsx` ve `MapWater.tsx` önbellekleri bozuk/kayıp canvas'ları otomatik temizleyip yeniden çiziyor. `.world-layout`, `.game-bar`, `.field-dock` ve `.pb-notices` kuralları `overflow-x: clip` ve esnek daralma ile tüm mobil/tablet genişliklerinde sıfır taşma ve daha ferah harita alanı sağlayacak şekilde düzenlendi.
  - *Savaş Arayüzü & Zafer Ekranı:* Boş stat/durum rozeti satırının sabit `24–26 px` yer tutması ve kalın HUD/komut alanı yüzünden savaş sahnesi küçük dikey telefonda (`360×740`) ekranın yalnızca `%29`'una, yatay tabletlerde (`1024×600`–`1280×720`) `%35–38`'ine, yatay telefonda (`844×390`) `185 px`'e sıkışıyordu; savaş sonunda ise zafer kartı dar sahnede kesiliyor veya alttaki komut panelinde dev boş alan kalıyordu → Görünür rozet yokken `.health-badges` satırı gizlendi (rozet gelince doğal açılır); dikey telefon, yatay telefon ve yatay tablet (`556–780 px` yükseklik) için `game-bar`, `battle-hud`, `battle-ticker` ve `move-deck` yükseklikleri dengelendi. Savaş sahnesi yüksekliği: `360×740`'da `213 → 310 px (%42)`, `390×844`'te `321 → 418 px (%50)`, `844×390`'da `185 → 232 px (%59)`, `1024×600`'de `207 → 266 px (%44)`, `1100×640`'da `247 → 306–324 px (%48–51)`, `1280×720`'de `273 → 404 px (%56)` seviyesine çıktı. Zafer/yakalama/yenilgi ekranında `@container (height < 350px)` koruması ile ödül kartının dar sahnede sıkışması engellendi ve `.move-deck:has(.move-head[data-finished=true])` dinamik satır yüksekliğine geçirilerek alttaki boş koyu alan kaldırıldı (masaüstü `1440×900` zafer sahnesi `%70`, alt çubuk `68 px`).
- **Önemli notlar:**
  - Değişen dosyalar: `src/components/vfx/Atmosphere.tsx`, `src/components/overworld/useCanvasRecovery.ts`, `src/components/overworld/TileGround.tsx`, `src/components/overworld/MapWater.tsx`, `src/components/overworld/MapLighting.tsx`, `src/components/overworld/Exploration.css`, `src/game-skin.css`, `src/components/BattleScreen.css`, `src/components/BattleOutcomeSummary.css`.
  - Oyun kuralları, kayıt şeması (`saveSchema.ts`) ve mevcut test seçicileri korunmuştur.
  - Doğrulama: `tsc --noEmit`, `eslint .`, `vitest run` (84 dosya, 928/928 test), `npm run build` ve 8 farklı çözünürlük/tema kombinasyonunda (dikey/yatay telefon, yatay tablet Cyber & Pastel, masaüstü `1440×900` ve canvas context-loss kurtarma testi) Playwright görsel/DOM doğrulaması sıfır hata ve sıfır taşmayla geçti.
- **Görseller:** [Harita — Telefon Dikey](devlog-assets/v0.82/map-phone-portrait.png) · [Harita — Telefon Yatay](devlog-assets/v0.82/map-phone-landscape.png) · [Harita — Tablet Cyber (Kurtarma Sonrası)](devlog-assets/v0.82/map-tablet-cyber.png) · [Savaş — Küçük Telefon (360×740)](devlog-assets/v0.82/battle-phone-small.png) · [Savaş — Telefon Yatay (844×390)](devlog-assets/v0.82/battle-phone-landscape.png) · [Savaş — Tablet Cyber (1280×720)](devlog-assets/v0.82/battle-tablet-cyber.png) · [Savaş — Tablet Pastel (1100×640)](devlog-assets/v0.82/battle-tablet-pastel.png) · [Zafer — Telefon Yatay](devlog-assets/v0.82/victory-phone-landscape.png) · [Zafer — Tablet Cyber](devlog-assets/v0.82/victory-tablet-cyber.png) · [Zafer — Tablet Pastel](devlog-assets/v0.82/victory-tablet-pastel.png) · [Zafer — Masaüstü](devlog-assets/v0.82/victory-desktop.png)

### v0.82 — Canlı yayın (29.12.2026)
- **Neydi → Ne oldu:** Canlı web sürümü `v0.80`’den `v0.82`’ye yükseltildi ([v0.82 web paketi](https://github.com/qinlen/qinlen.github.io/commit/43cb6d771ecc70f4cd2b53c2d7515fc1661f0fc4), `codeHash: 7006a3ae28442cc7`). `src/utils/appVersion.ts`, `src/data/changelog.ts`, `src/services/releaseNotes.ts` ve Supabase `release_translations` tablosu `v0.80` + `v0.82` TR/EN sürüm notlarıyla güncellendi.
- **Doğrulama:** `tsc --noEmit`, `eslint .`, `vitest run` (84 dosya, 928/928 test), `validateLayouts.mjs` ve `npm run build` geçti. `node scripts/verify-web-release.mjs https://qinlen.github.io/` tüm JS/CSS/medya dosyalarını canlıda bayt bayt doğruladıktan sonra Supabase `public.game_releases` kaydı `v0.82` (`minimum_version = 'v0.82'`) olarak güncellendi. Gerçek tarayıcıda canlı `https://qinlen.github.io/` üzerinde mobil yatay (`844×390`) harita ve savaş açılışı sıfır hata, sıfır taşma ve güncel `game-build` hash’i ile doğrulandı.
- **Canlı ekranlar:** [Canlı Harita (844×390)](devlog-assets/v0.82/live-mobile-map.png) · [Canlı Savaş (844×390)](devlog-assets/v0.82/live-mobile-battle.png)



## v0.83 — Bölge çizimleri, rozetler ve eşya görselleri (29.12.2026)

- **Neydi → Ne oldu** — Aynı rozet haritada ve ödül ekranında farklı görünüyordu. Altı rozet ortak çizimlere geçti. Tek tip eğitmen yüzünün yerini mevcut karakter çizimlerinden alınan yedi portre aldı.
- **Haritalar** — Basit kayalar, sütunlar, çiçekler, deniz kabukları ve köprüler → bölgelere göre 19 farklı çizim. Lav ve bulutlar için iki yeni doku eklendi. Su hareketi, yollar ve geçiş sınırları korundu.
- **Eşyalar** — Renkli meyve noktaları ve her yemekte görünen tek tabak → altı meyve ve beş ayrı yemek çizimi. Dört yumurta, kamp ve balıkçılık eşyaları, 18 tür simgesi, altın, evrim kristali ve iki sunak simgesi yenilendi.
- **Dosyalar** — Yerleşik ImageGen ile hazırlanan çizimler ve mevcut karakterlerden kesilen portreler için `src/assets/` altında 35 dosya yenilendi, altı dosya eklendi. Görsel bağlantıları `AdventureArt.tsx`, `TrainerAvatar.tsx`, `BiomeDecor.tsx`, `CampKitchen.tsx`, `CampKitchen.css`, `TileGround.tsx` ve `MapWater.tsx` içinde güncellendi. Kayıtlar ve oyun kuralları değişmedi.
- **Doğrulama** — İlk 13.782 görsel dosyasının tamamı Chrome’da açıldı. 762 hamle ile temel türlerin ve formların görsel kümeleri karşılaştırıldı. Güncel 41 dosyanın yükleme ve şeffaflık kontrolleri, TypeScript ve ilgili bileşenlerin ESLint denetimi geçti. Ayrı bir misafir profilinde altı bölge ve iki tema kontrol edildi. Lider eşleşmeleri zafer bileşeni ayrı çalıştırılarak doğrulandı.
- **Harita görüntüleri** — [Altı bölge](devlog-assets/v0.83/haritalar.webp) · [Çayır](devlog-assets/v0.83/bolge-1.webp) · [Kıyı](devlog-assets/v0.83/bolge-2.webp) · [Maden](devlog-assets/v0.83/bolge-3.webp) · [Kaldera](devlog-assets/v0.83/bolge-4.webp) · [Harabeler](devlog-assets/v0.83/bolge-5.webp) · [Zirve](devlog-assets/v0.83/bolge-6.webp)
- **Kamp, balıkçılık ve rozetler** — [Pastel ve simge örnekleri](devlog-assets/v0.83/pastel.webp) · [Cyber ve simge örnekleri](devlog-assets/v0.83/cyber.webp) · [Mobil kamp ve kuluçka](devlog-assets/v0.83/mobil.webp) · [Liderler ve rozetleri](devlog-assets/v0.83/liderler.webp)
- **Pokédex ve çağrı sunağı** — [Pastel Pokédex](devlog-assets/v0.83/tur-pastel.webp) · [Cyber Pokédex](devlog-assets/v0.83/tur-cyber.webp) · [Pastel sunak](devlog-assets/v0.83/sunak-pastel.webp) · [Cyber sunak](devlog-assets/v0.83/sunak-cyber.webp)

## v0.84 — Kamp, harita ve savaş görsellerinin entegrasyonu (29.12.2026)

- **Neydi → Ne oldu** — Haritadaki genel yemek, yumurta ve olta simgelerinin yerini aktif yemeğin, ilgili yumurtanın ve şamandıranın çizimleri aldı. Beş tarif artık pişirmeden önce de ayırt ediliyor. Üç kuluçka yuvası birlikte görünüyor.
- **Savaş** — Harita ve savaş başlığı aynı eğitmen portresini kullanıyor. Seçili Pokémon avatarı korunuyor. Geniş ekranlarda altı salon liderinin kendi portresi gösteriliyor. Aktif yemeğin çizimi savaş günlüğüne de eklendi.
- **Dosyalar** — `App.tsx`, `CampArt.tsx`, `CampKitchen.tsx`, `CampKitchen.css`, `EggHatchModal.tsx`, `OverworldMapView.tsx`, `MoveIcon.tsx`, `BattleScreen.tsx`, `TopBattleHeader.tsx` ve `BattleLogPanel.css`. Kayıt biçimi ve oyun kuralları değişmedi.
- **Doğrulama** — Derleme ve ilgili dosyaların ESLint denetimi geçti. Chrome üretim paketindeki 41 görseli açtı. Çevrimdışı üretim önizlemesinde sunucu sürüm kontrolü tamamlanamadı. Yerel geliştirme sunucusunda ayrı misafir profiliyle altı lider, yemek pişirme, yumurta çatlatma ve balıkçılık zinciri doğrulandı.
- **Pastel** — [Kamp](devlog-assets/v0.84/kamp-pastel.png) · [Mobil kuluçka](devlog-assets/v0.84/kulucka-pastel.png) · [Yumurta bildirimi](devlog-assets/v0.84/hazir-pastel.png) · [Balıkçılık zinciri](devlog-assets/v0.84/zincir.png) · [Salon savaşı](devlog-assets/v0.84/savas-pastel.png)
- **Cyber** — [Kamp](devlog-assets/v0.84/kamp-cyber.png) · [Mobil kuluçka](devlog-assets/v0.84/kulucka-cyber.png) · [Yumurta bildirimi](devlog-assets/v0.84/hazir-cyber.png) · [Lider portresi](devlog-assets/v0.84/lider-cyber.png) · [Salon savaşı](devlog-assets/v0.84/savas-cyber.png)

## v0.85 — Görsel varlık, VFX ve performans planı (29.12.2026)

- **Neydi → Ne oldu** — Görsel envanteri, hamle efektleri ve önceki performans ölçümleri [beş aşamalı geliştirme planında](ASSET_VFX_OPTIMIZATION_PLAN.md) bir araya getirildi. İlk öncelik kıyıdan çayıra geçişin güncel ölçümü. İlk görsel çalışma Ember ve Flamethrower ayrımı.
- **Doğrulama** — Dosya sayıları ve boyutları, 762 hamlenin 57 efekt grubuyla eşleşmesi ve plan bağlantıları kontrol edildi. Struggle genel fiziksel saldırı çizimini kullanıyor. Oyun kodu, görseller ve kayıtlar değişmedi. Yeni performans ölçümü yapılmadı.

## v0.86 — Bölge geçişi ve harita akıcılığı (29.12.2026)

- **Neydi → Ne oldu** — Bazı arayüz kuralları her hareket sırasında bitkilerin stilini de yeniden hesaplatıyordu. Seçiciler daraltıldı. İlk kapı için yapılan katman hazırlığı, yakın dönüş ve ileri geçitlerde de çalışıyor. Ekran dışı gözlemci yalnızca etkin haritayı izliyor.
- **Ölçüm** — Yerel üretim paketi, ayrı misafir kaydı, yerel sunucu yanıtları, Chrome 1334 × 670, DPR 1,75, dokunmatik ve 3 kat CPU yavaşlatma. Önce/sonra dönüşümlü üçer koşunun ortancası. Kıyıda 6 × 850 ms yürüyüşte p95 30,3 → 24,4 ms, 50 ms üzeri kareler %1,2 → %0. Çayıra dönüşte p95 78,9 → 66,7 ms (%15,5 düşüş, %20 hedefinin altında), en uzun kare 297,1 → 181,9 ms, stil hesaplama 424,4 → 240,9 ms. 400 ms gözlem dahil geçiş 1.364 → 1.302 ms, sonrasında ilk adımın doğrulanması dahil 1.610 → 1.550 ms. Fiziksel tablet ölçülmedi.
- **Görseller** — [Çayırda önce ve sonra, üstte Pastel ve altta Cyber](devlog-assets/v0.86/gate-proof.png). İki boyutta da önceden çizilen zemin tuvali kullanıldı, tek harita ve hareket doğrulandı.

## v0.87 — Savaş görsellerinin yüklenmesi (29.12.2026)

- **Neydi → Ne oldu** — Harita açılırken istenen üç savaş dokusu artık ilk karşılaşmada hazırlanıyor. Aktif iki görsel ile savaş kodu birlikte yükleniyor. Yedekler aktif çiftten sonra geliyor. Ön yükleme ve gösterim aynı adres sırasını ve GIF istek kipini kullanıyor. Sabit görselli pakette boş yola uzantı eklenmiyor.
- **Ölçüm** — Testte GIF seçeneği açık yerel üretim paketleri, aynı eşleşme, Chrome tablet emülasyonu, 3 kat CPU yavaşlatma, 65 ms ağ gecikmesi, 4 MB/sn. Dönüşümlü üçer denemede aramadan iki görüntünün çözülmesine kadar ortanca 572 → 483 ms (%15,6), ilk istek 350 → 13 ms, savaş için partner istekleri 3 → 2. İlk yürüyüş 4.799 → 4.794 ms, yeniden yüklemede 4.006 → 3.858 ms. Yerel sunucu ve test yönlendirmesi kullanıldı. Önbellek etkisi ayrıca ayrıştırılamadı.
- **Kontrol** — [Pastel ve Cyber karşılaşma öncesi/sonrası](devlog-assets/v0.87/load-proof.png) · [GIF engellendiğinde PNG ile savaş](devlog-assets/v0.87/fallback.png). Normal, Shiny, farklı form, sabit, ön ve arka yön sınandı. Görsel çözünürlükleri değiştirilmedi.

## v0.88 — Savaş hamleleri ve temas (29.12.2026)

- **Neydi → Ne oldu** — Aynı akışla çizilen Ember ve Flamethrower ayrı kor kümesi ve sürekli alev oldu. Su saldırılarında basınç halkası, köpük ve sıçrama ölçeği ayrıldı. Scratch paralel kesikler, Dragon Claw hedef boyuna uyan kavisler bırakıyor. İyileştirmede ışık toplanıyor, güç ve zayıflama yönleri ayrışıyor. Azaltılmış harekette genel hamleler iki sabit kareyle gösteriliyor.
- **Doğrulama** — Gerçek savaşta Tackle teması ile Ember başlangıcı arası önce ve sonra 1.279 ms, Ember teması 422 → 423 ms. Başsız Chrome oturumunda p95 6,2 → 6,2 ms. Savaş alanında bileşen testiyle iki yön, üç seviye, üç kalite ve ıska/bağışıklık dahil 66 kontrol geçti. Yükleme, savaş motoru, parçacık ve kalite için 110 otomatik test geçti. Özel hamle zamanlamaları değişmedi.
- **Görseller** — [Önce](devlog-assets/v0.88/old-moves.png) · [Sonra](devlog-assets/v0.88/new-moves.png). İlk dört satır uçuş ve teması, alt satırlar pençeleri ve durum etkilerini gösteriyor.

## v0.89 — Altı bölgede zemin ve çevre efektleri (29.12.2026)

- **Neydi → Ne oldu** — Yol kenarındaki otlar, iskelede ıslak ahşap ve köpük, kristal yüzeyleri ve ray gölgeleri, lav kabuğu ve is, aşınmış taşlar ile zirvenin basamak ve geçit ayrıntıları işlendi. Sabit ayrıntılar zeminle hazırlanıyor. Sis boşluklarda kalıyor. Uzak otlar ve hazırlanan bölgedeki dekorlar sürekli hareket etmiyor.
- **Kontrol** — Altı bölgede iki ışık koşulunda yön tuşları ve genel görünüm, kıyı ve harabelerde telefon ölçüsü, döndürme ve sayfaya dönüş olayı sınandı. Harita ve etkileşimlerle ilgili 113 test geçti. On savaş dönüşünde 7 tuval kaldı, çalışan animasyon sayısı 4–9 aralığında seyretti ve savaş katmanı kalmadı.
- **Ölçüm** — Tablet emülasyonunda ilk sürüm ile bu sürüm, üçer dönüşümlü koşu. Bu oturumda başlangıç sürümü de v0.86 ölçümünden yavaştı. Yürüyüşte p50 24,3 → 24,3 ms, p95 60,6 → 42,4 ms (33,3 ms hedefi aşıldı), en uzun kare 127,3 → 127,4 ms, 50 ms üzeri %6,5 → %1,3. Geçişte p50 24,3 → 24,3 ms, p95 176 → 139,5 ms, en uzun kare 509,4 → 248,6 ms, 50 ms üzeri %20 → %20. İlk adım dahil 2.132 → 1.909 ms.
- **Görseller** — [Önce](devlog-assets/v0.89/fx-maps.png) · [Sonra, gündüz ve gece](devlog-assets/v0.89/region-maps.png) · [Pastel telefon](devlog-assets/v0.89/region-1-pastel-mobile.png) · [Cyber telefon](devlog-assets/v0.89/region-4-cyber-mobile.png)

## v0.90 — Yakalama, çağırma, evrim ve son kontroller (29.12.2026)

- **Neydi → Ne oldu** — Savaşa giriş, geri çağırma ve bayılmada ışın, topun beyaz düğmesinde başlıyor. 60 piksel genişlikte merkez farkı 2,70 → 0,015 piksel. Yakalamada iki yay kapanıyor, kaçışta yanlara ayrılıyor. Azaltılmış harekette mevcut 320 ms içinde sabit sonuç gösteriliyor. Üç yıldızda üç ayrı ışık izi var. Üst kademelerin çemberleri ve artçı ışık karakterin arkasında. Evrimde silüetler aynı zemine basıyor ve Shiny bilgisi sonuçta yazıyor. Şanslar, ödüller, kayıt biçimi ve hamle süreleri aynı.
- **Savaş** — Yerel misafir savaşında iki sonuç da normal ve azaltılmış harekette, kontrollü rastgelelikle sınandı. Takım değişiminde Shiny Charmeleon’un görseli girişten 17 ms sonra hazırdı. 3. seviye Ember kullanıldı. Chrome’da ayrı bileşen kontrolleriyle dokuz hamlenin iki yön, üç seviye, kalite ve hareket seçeneklerinde 270 hazırlık, temas ve temizleme kontrolü geçti. Bayılma ve evrim görselleri oyunun gerçek bileşenlerinde izole olarak sınandı.
- **Çağırma** — 1–5 yıldız ve Shiny, tekli ve onlu deneme çağrısı, atlama, kapatma ve tekrar açma kontrol edildi. Sabit rastgelelikle tek tek açılan on sonucun sırası ile tümünü atlama özeti aynı. Kapanan çağırma tuvalinde çizim saptanmadı.
- **Harita** — Masaüstünde tam dekor hazırlığı geçişi yavaşlattığı için ilk geçit dışında yalnızca zemin ve su önceden hazırlanıyor. Dokunmatik ve düşük çekirdekli cihazlarda komşu karoda dekor da hazırlanıyor. Aynı görüş alanı için liste paylaşımı denemesi yürüyüşe fayda sağlamadı ve geri alındı. Masaüstündeki ilk ek hazırlık denemesinde geçiş p95’i 42,5 → 60,6 ms oldu. Ayar ayrıldıktan sonra 1440 × 900 masaüstünde üç koşunun ortancası, p95 yürüyüş 12,2 → 12,2 ms, geçiş 48,5 → 42,4 ms, en uzun geçiş karesi 109,1 → 90,9 ms. Ayrı gidiş dönüş testinde ilk adıma kadar geçen süre yavaşlatmasız dokunmatik Chrome’da 445 ms, masaüstünde 497 ms. İki yönde zemin ve su doğrulandı.
- **Tablet emülasyonu** — Son pakette 1334 × 670, DPR 1,75 ve 3 kat CPU yavaşlatmalı Chrome’da ilk sürüm ve son sürüm dönüşümlü üçer kez ölçüldü. Makine yükü oturumlar arasında değişti. Yürüyüş p50 30,3 → 30,3 ms, p95 48,6 → 48,4 ms, en uzun kare 115,2 → 133,4 ms, 50 ms üzeri %4,8 → %2,6. Geçiş p50 24,3 → 24,3 ms, p95 194,1 → 175,8 ms (%9,4 düşüş), en uzun kare 466,8 → 333,5 ms, 50 ms üzeri %20 → %16,7. 400 ms gözlem ve ilk adım dahil 2.216 → 2.140 ms. Son koşuda yürüyüş için 33,3 ms ve %2, geçiş p95’i için %20 iyileşme hedefleri karşılanmadı.
- **Kayıt ve önbellek** — HTTP önbelleği açık, çevrimiçi erişim denetimi yerel yanıtlı ve Service Worker kapalı masaüstü testinde eski misafir kaydı aynı takım kimliğiyle açıldı. Paket geçişinde dört harita atlası için aktarılan bayt sıfırdı. Sıcak başlangıçta ilk hareket 957 → 840 ms (tek karşılaştırma). Kurulu uygulamanın canlı güncellemesi ve fiziksel cihaz sınanmadı.
- **Doğrulama** — 16 dosyada 316 test geçti. TypeScript, değişen kaynaklarda ESLint ve yerel üretim derlemesi başarılı. Yeni bağımlılık yok.
- **Görseller** — [Genel bakış](devlog-assets/v0.90/overview.png) · [İki temada gidiş dönüş](devlog-assets/v0.90/roundtrip.png) · [Top önce](devlog-assets/v0.90/priorballs.png) · [Top sonra](devlog-assets/v0.90/afterballs.png) · [Gerçek yakalama ve kaçış](devlog-assets/v0.90/real-catches.png) · [Takım değişimi ve Ember](devlog-assets/v0.90/switch.png)
- **Çağırma ve evrim** — [Çağırma önce](devlog-assets/v0.90/priorstars.png) · [Beş kademe ve Shiny](devlog-assets/v0.90/afterstars.png) · [Onlu deneme](devlog-assets/v0.90/trialfalse.png) · [Telefonda üç yıldız](devlog-assets/v0.90/aftersmall.png) · [Evrim önce](devlog-assets/v0.90/priorevo.png) · [Evrim sonra](devlog-assets/v0.90/afterevo.png) · [Telefonda Shiny sonucu](devlog-assets/v0.90/aftersmallEvo.png)
- **Beş aşamada değişen dosyalar** — `src/App.tsx`, `src/index.css`, `src/utils/spriteLoader.ts`, `src/components/` altında `PokemonSprite.tsx`, `vfx/materials.ts`, `OverworldMapView.tsx`, `overworld/MapStage.tsx`, `overworld/MapWater.tsx`, `overworld/MapPier.tsx`, `overworld/MapSprites.tsx`, `overworld/BiomeDecor.tsx`, `overworld/TileGround.tsx`, `MoveEffect.tsx`, `move-effects-core.ts`, `move-melee-effects.ts`, `move-ranged-effects.ts`, `move-status-effects.ts`, `vfx/waterMove.ts`, `vfx/weather.ts`, `BattlePresence.tsx`, `vfx/capture.ts`, `vfx/VfxLayer.tsx`, `SummonReveal.tsx`, `evolutionEffect.ts`, `EvolutionModal.tsx`, `overworld/Exploration.css` ve bu günlük ile görselleri.

## v0.91 — Canlı yayın (29.12.2026)

- **Neydi → Ne oldu:** Canlı web sürümü `v0.82`’den `v0.91`’e yükseltildi ([v0.91 web paketi](https://github.com/qinlen/qinlen.github.io/commit/a8eb4f424ced30d85df077f5ae30a5a5b89a7c5a), `buildId: v0.91-c5a0bafc`, `codeHash: 9dff31ac79d9b154`). v0.83–v0.90 boyunca yapılan bölge çizimleri, kamp/rozet/eğitmen görselleri, harita geçişi ve savaş sprite yükleme iyileştirmeleri ile yeni savaş/yakalama/çağırma/evrim efektleri canlıya alındı. `src/utils/appVersion.ts`, `src/data/changelog.ts`, `src/services/releaseNotes.ts` ve Supabase `public.release_translations` tablosu `v0.91` TR/EN sürüm notlarıyla güncellendi; `public.game_releases` (`platform = 'web'`) kaydı `current_version = 'v0.91'`, `minimum_version = 'v0.91'`, `code_hash = '9dff31ac79d9b154'` olarak yükseltildi.
- **Önemli notlar & Doğrulama:**
  - Derleme öncesi 928 otomatik testin tamamı geçti; yerel üretim paketi Chrome’da misafir girişi, harita hareketi, savaş girişi ve haritaya dönüşle doğrulandı.
  - GitHub Pages’e 72 yeni dosya ile güncellenen `index.html` ve `asset-manifest.json` gönderildi (eski 446 varlık ve `.nojekyll` korundu); GitHub Actions dağıtım işi (`52525638613`) `build`, `deploy` ve `report-build-status` adımlarında `success` ile tamamlandı.
  - `verify.cjs` canlı `https://qinlen.github.io/` üzerindeki 532 dosyanın (518 varlık, giriş dosyaları ve sprite örnekleri; toplam 31.895.630 bayt) git blob SHA-1 ve yerel `dist/` SHA-256 değerleriyle birebir eşleştiğini doğruladı.
  - Supabase sürüm yükseltmesinden sonra `rpc_game_access` eski `v0.82` istemcisini `allowed: false`, yeni `v0.91` (`9dff31ac79d9b154`) istemcisini `allowed: true` olarak yanıtladı; `release_translations` REST sorgusu `v0.91` EN metinlerini doğruladı.
  - Canlı `https://qinlen.github.io/` gerçek Chrome oturumunda (`check-browser.cjs live`) açıldı; `meta[name="game-build"] = 9dff31ac79d9b154`, zorunlu güncelleme engelinin çıkmaması, misafir girişi, haritada yürüyüş, vahşi savaşa giriş/çıkış ve `rpc_game_access` (`200`, `true`, `v0.91`) sıfır konsol/HTTP hatasıyla geçti.
- **Görseller:** [Canlı Giriş (v0.91)](devlog-assets/v0.91/live-title.png) · [Canlı Harita (v0.91)](devlog-assets/v0.91/live-map.png) · [Canlı Savaş (v0.91)](devlog-assets/v0.91/live-battle.png)

## v0.92 — Savaş, harita ve modallarda sıfır arayüz kayması (29.12.2026)

- **Neydi → Ne oldu:**
  - *Neydi:* Savaş ekranında bir yeteneğin üstüne gelindiğinde vurulacak tahmini hasar (`.hp-estimate`) boşken `0px` olan `.health-badges` satırını `22–26px` aşağı açıyor, üst HUD panelini büyütüp savaş sahnesini (`.battle-stage`) daraltıyor ve sahnedeki Pokémon boyutlarını oynatıyordu. Ayrıca hamle kartları hover'da yukarı zıplıyor; savaş bitiminde duruş çubuğu kayboluyor; Çanta/Market, Eğitmen Kartı, Rehber, Apex Kulesi, Kamp Mutfağı, Başlık Ekranı giriş/kayıt formu, PC Kutusu, mini-harita pinleri ve mobil görev takipçisinde sekme/filtre/hover sırasında arayüz boyut ve konum kaymaları yaşanıyordu.
  - *Ne oldu:* `.health-badges` satırının boşken çökmesi kaldırıldı ve tüm kırılım noktalarında sabit yükseklikte (`26px` masaüstü, `24px` yatay tablet, `22px` mobil, `18px` kısa yatay ekran) tutuldu. Tahmini hasar (`.hp-estimate`) rozet satırından çıkarılıp doğrudan HP rakamının yanına (`.hp-readout`) taşındı; böylece hover ve durum/stat rozeti değişimlerinde hem dikey hem yatay kayma **0 px** oldu. Savaş, harita, başlık ekranı ve modallardaki tüm hover `translate`/`scale` zıplamaları, sekme boy/genişlik sıçramaları, toast itmeleri ve kaydırma çubuğu (`scrollbar-gutter: stable`) kaymaları giderildi.
- **Önemli notlar & Doğrulama:**
  - Gerçek oyun ve VFX animasyonlarına (saldırı/hasar efektleri, sprite nefes alma, yakalama, çağırma, evrim, harita doğa efektleri) ve kayıt şemasına dokunulmadı.
  - `npm run check` (`tsc --noEmit`, `eslint .`, `vitest run`: 84 dosya / 928 test) ve `npm run build` sıfır hatayla geçti.
  - Gerçek Chrome (Playwright) alt-piksel doğrulamasında Pastel ve Cyber temalarında 5 çözünürlükte (`1366×768`, `1024×768`, `360×640`, `568×320`, `320×568`) hamle hover, duruş değişimi, savaş içi stat/durum rozeti eklenmesi, Çanta/Market/Sat sekmeleri, Rehber 5 sekme, Eğitmen Kartı 3 sekme, Başlık Ekranı Giriş/Kayıt ve mobil görev takipçisi katlama/açma kontrollerinin tamamı **`0` ihlal (`0 px` kayma) ve `0` konsol/sayfa hatası** ile geçti.
  - **Canlı yayın (`v0.91` → `v0.92`):** [v0.92 web paketi](https://github.com/qinlen/qinlen.github.io/commit/1d6fc17015bb965f8fe0a3906f572612ed80639e) (`buildId: v0.92-1813adbd`, `codeHash: a8526ebd23948ab6`) GitHub Pages’e gönderildi (35 yeni varlık + güncel `index.html` ve `asset-manifest.json`, eski varlıklar ve `.nojekyll` korundu); GitHub Actions işi (`52560940548`) `build`, `report-build-status` ve `deploy` adımlarında `success` ile tamamlandı. `scripts/verify-web-release.mjs` canlı dosyaları yerel `dist/` ile bayt-bayt doğruladı. Supabase `public.release_translations` (`v0.92` TR/EN) ve `public.game_releases` (`current_version = 'v0.92'`, `minimum_version = 'v0.92'`, `code_hash = 'a8526ebd23948ab6'`) güncellendi; `rpc_game_access` eski `v0.91` istemcisini `allowed: false`, yeni `v0.92` istemcisini `allowed: true` olarak doğruladı. Canlı `https://qinlen.github.io/` gerçek Chrome oturumunda `meta[name="game-build"] = a8526ebd23948ab6`, misafir girişi, vahşi savaş ve hamle hover’da `0 px` kayma ile sıfır hata verdi.
- **Görseller:**
  - [Canlı Savaş (v0.92)](devlog-assets/v0.92/live-battle.png)
  - [Savaş — Pastel (Hover Öncesi)](devlog-assets/v0.92/battle-pastel-idle.png) · [Savaş — Pastel (Hover Anı)](devlog-assets/v0.92/battle-pastel-hover.png)
  - [Savaş — Cyber (Hover Öncesi)](devlog-assets/v0.92/battle-cyber-idle.png) · [Savaş — Cyber (Hover Anı)](devlog-assets/v0.92/battle-cyber-hover.png)
  - [Savaş — Mobil Hover](devlog-assets/v0.92/battle-mobile-hover.png) · [Çanta / Market Sabit Pencere](devlog-assets/v0.92/bag-shop-stable.png)

