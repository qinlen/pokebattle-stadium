# PokéBattle Stadium — Görsel, İşitsel ve Dünya İyileştirme Planı (Faz 10+)

Kapsam: `gatcha/` (React 18 + Vite + TypeScript + Tailwind). Tema, HUD artıkları, karakterler, harita mantığı, evrim, mega/uyanış, yetenekler, VFX ve ses.
Tarih: 13 Aralık 2026. Bu belgedeki her sayı çalışma ağacındaki koddan veya `npm run check` çıktısından alınmıştır; tahminler ayrıca "tahmin" olarak işaretlenmiştir.
Önceki belge: `gatcha/IMPROVEMENT_PLAN.md` (Faz 1-9, seviye/savaş/HUD/mühendislik). Bu belge onun kapatmadığı alanları kapsar ve ona görev numarası tekrarı yapmaz.

---

## 0. Ölçülen başlangıç durumu

| Alan | Ölçülen | Kanıt |
|---|---|---|
| Derleme + lint + test | `tsc --noEmit` ve `eslint .` temiz, **85 test** geçiyor (3 dosya) | `npm run check`, 1,89 s |
| Kod hacmi | `App.tsx` 2.035 satır, `index.css` 1.338 satır | `wc -l` |
| Hamle / VFX eşlemesi | **762 hamle**, **869 efekt kimliği**, **165 grup** | `fullMoves.json` + `move-*-effects.ts` (58+78+29 grup; 298+319+252 kimlik) |
| Özel shader efekt | **4** (DragonPulse, FocusBlast, Overheat, DragonDance) | `src/components/*-shader.ts`, `overheat-flame.ts`, `dragon-dance-aura.ts` |
| Pokédex | **1.187 tür**, bunların **94**'ü mega/origin formu | `fullPokedex.json` |
| Harita | **6 bölge**, tile-grid + 71 satırlık yol bulma | `mapLayouts.json`, `overworld/pathfinding.ts` |
| Ses | **7** public `play*` metodu, **41** çağrı noktası, **müzik yok** | `soundEngine.ts` 177 satır / 5.944 bayt |
| Tema | 2 tema, **5** CSS token, `index.css` içinde **105** `var(--)` kullanımı | `index.css:170-174` (pastel), `:694-698` (cyber) |
| Modal tema uyumu | 6 modalda `var(--)` **0**, Tailwind palet sınıfı **96 / 86 / 230 / 131 / 39 / 18** | `InfoModal`, `BagAndShopModal`, `GameGuideModal`, `PokedexModal`, `StarterLabModal`, `EvolutionModal` |
| Gacha | Ayarlar modalında rastgele slot değiştiren takım çekilişi; ilerleme/maliyet/pity yok | `InfoModal.tsx:270-284` |

**Genel teşhis:** savaş çekirdeği ve HUD olgun; eksik olan katman **sunum ve dünya**: tema token'ları modallara işlemiyor, ses tek katmanlı ve müziksiz, VFX olay kataloğu savaş hamleleriyle sınırlı, haritada diyalog/görev yok, evrim ve mega yalnızca veri değişimi olarak çalışıyor.

---

## 1. Tema ve görsel kimlik

**Sorumlu birim:** Sanat yönetimi + UI/UX + frontend.

### 1.1 Mevcut durum

- İki tema `data-theme` ile: pastel gündüz (`index.css:170-174`) ve cyber gece (`:694-698`). Token seti yalnızca `--paper`, `--ink`, `--muted`, `--rule`, `--soft`.
- `index.css` bu 5 token'ı 105 yerde kullanıyor; yani CSS katmanı token'lı.
- Buna karşılık bileşen katmanı token kullanmıyor: `GameGuideModal` 230, `PokedexModal` 131, `InfoModal` 96, `BagAndShopModal` 86, `TeamRosterPanel` 43, `MoveDeck` 48, `StarterLabModal` 39, `EvolutionModal` 18 sabit palet sınıfı taşıyor; hiçbirinde `var(--)` yok.
- Tipografi `index.html` içinde Fredoka / Plus Jakarta Sans / JetBrains Mono olarak yükleniyor, ancak boyut/aralık ölçeği token değil.
- 18 türün renk paleti `move-effects-core.ts` içinde `palettes` olarak duruyor; `TypeIcons.tsx` ayrı renk seti kullanıyor.

### 1.2 Sorunlar

**Sorun 1 — cyber temada beyaz modallar.** Tema düğmesi yalnızca `.battle-layout` altındaki CSS'i çeviriyor; modal içerikleri sabit `bg-white`/`slate` paletinde kaldığı için gece temasında ekranın ortasında parlak beyaz bir blok açılıyor.

**Sorun 2 — token seti anlam taşımıyor.** `--paper`/`--ink` yalnızca yüzey ve metin. Vurgu (accent), tehlike, başarı, tür rengi, gölge ve yarıçap token'ı olmadığı için her bileşen kendi rengini uyduruyor.

**Sorun 3 — tür rengi iki kaynak.** Aynı türün rengi VFX paletinde ve ikon setinde farklı tonlarda; kart, ikon ve efekt aynı türde farklı renk gösteriyor.

### 1.3 Yapılacaklar

| # | İş | Dosya | Öncelik | Durum |
|---|---|---|---|---|
| 10.1 | Token setini genişlet: `--accent`, `--accent-soft`, `--danger`, `--success`, `--warn`, `--elev-1/2`, `--radius-s/m/l`, `--shadow-1/2`, `--focus-ring`; iki temada da tanımla | `index.css:166-180`, `:691-700` | P0 | ✅ |
| 10.2 | 6 modalı token'a taşı (`bg-white` → `bg-[var(--paper)]`, `text-slate-900` → `text-[var(--ink)]`, kenarlık → `--rule`); palet sınıf sayısını 0'a indir | `InfoModal`, `BagAndShopModal`, `GameGuideModal`, `PokedexModal`, `StarterLabModal`, `EvolutionModal` | P0 | ✅ |
| 10.3 | Tür paletini tek kaynağa indir: `data/typePalette.ts` (18 tür, `light/base/dark`); `move-effects-core.palettes` ve `TypeIcons` buradan okusun | `data/typePalette.ts` (yeni), `move-effects-core.ts:22`, `TypeIcons.tsx` | P1 | ✅ |
| 10.4 | Kontrast denetimi: iki temada gövde metni ≥ 4.5:1, ikon ≥ 3:1; `--muted` üzerinde küçük punto metin için ton koyulaştır | `index.css` | P1 | ✅ |
| 10.5 | Tema geçişini 180 ms renk geçişine bağla; `prefers-reduced-motion` altında geçişsiz | `index.css`, `App.tsx:1755` | P2 | ✅ |
| 10.6 | Tipografi ölçeği: `--text-xs/sm/base/lg/xl` + `--leading-*`; başlıklarda elle `text-[13px]` kullanımını kaldır | `index.css`, `tailwind.config.js` | P2 | ✅ |

**Kabul kriteri:** Cyber temada açılan 6 modalın hiçbirinde `bg-white` kalmaz (`grep -c "bg-white" src/components/*Modal.tsx` → 0); tür rengi tek dosyadan gelir; kontrast denetimi iki temada da geçer.

---

## 2. HUD artıkları

**Sorumlu birim:** UI/UX + frontend. Ayrıntılı HUD geçmişi `IMPROVEMENT_PLAN.md` bölüm 3 ve Faz 7-9'da.

Önceki plandan kalan iki madde burada kapanır; yeni HUD ihtiyaçları mega ve ses ile birlikte gelir.

| # | İş | Dosya | Öncelik | Durum |
|---|---|---|---|---|
| 10.7 | Kalkan kırık kaldığı tur sayısını rozet olarak göster (`brokenTurns`) — önceki plan 2.6 | `TopBattleHeader.tsx` | P1 | ✅ |
| 10.8 | Savaş günlüğü satırlarına `kind` ikonu (hamle / yetenek / durum / zafer) — önceki plan 4.4 | `BattleLogPanel.tsx` | P2 | ✅ |
| 10.9 | Mega/uyanış rozeti: aktifken HUD'da form adı + kalan tur | `TopBattleHeader.tsx` | P1 | ✅ |
| 10.10 | Ses düğmesine ses seviyesi göstergesi (tıklama = sustur, uzun basış/hover = kaydırıcı) | `TopBattleHeader.tsx` | P2 | ✅ |

**Kabul kriteri:** Kalkan kırıldığında HUD'da "Kalkan kırık · 2 tur" okunur; günlükte her satır türüne göre ikon taşır.

---

## 3. Karakterler

**Sorumlu birim:** Karakter sanatı + frontend.

### 3.1 Mevcut durum

- `PokemonSprite` dört aşamalı dayanıklılık zinciri kullanıyor: birincil URL → yedek → üçüncül → baş harf rozeti (`PokemonSprite.tsx:50-70`).
- Sprite'lar çalışma anında `raw.githubusercontent.com` üzerinden PokéAPI deposundan çekiliyor; `crossOrigin="anonymous"` yalnızca bu host için veriliyor.
- Shiny ayrı kare değil: aynı sprite + altın yıldız SVG'si (`:74-84`).
- Trainer görseli `TrainerAvatar` bileşeniyle rol bazlı (player/foe) tek tip.
- 1.187 türün tamamı aynı tek kare üzerinden gösteriliyor; idle animasyon yok.

### 3.2 Sorunlar

**Sorun 1 — dış ağ bağımlılığı.** Çevrimdışı, rate-limit veya GitHub kesintisinde sprite'lar baş harf rozetine düşüyor; oyunun kimliği ağ durumuna bağlı.

**Sorun 2 — karakterler cansız.** Savaş sahnesinde Pokémon yalnızca CSS `float-idle` ile sallanıyor; nefes alma, göz kırpma veya saldırı öncesi hazırlık pozu yok.

**Sorun 3 — shiny ödülü zayıf.** 1/4096 oranındaki shiny yalnızca küçük bir yıldızla ayrışıyor; parıltı, renk kayması veya ses yok.

**Sorun 4 — eğitmen kimliği yok.** 6 bölgenin NPC'leri aynı avatar tipiyle çiziliyor; bölge lideri ile sokak eğitmeni görsel olarak ayrışmıyor.

### 3.3 Yapılacaklar

| # | İş | Dosya | Öncelik | Durum |
|---|---|---|---|---|
| 11.1 | Sprite'ları derleme zamanında yerelleştir: kullanılan türlerin front/back/icon karelerini WebP olarak `assets/sprites/` altına indir, `getSpriteUrls` önce yereli denesin | `data/pokemonData.ts`, `scripts/fetch-sprites.mjs` (yeni) | P0 | ✅ |
| 11.2 | İki kareli idle: nefes (scale 1.00→1.02) + 120 ms gecikmeli gölge; `prefers-reduced-motion` altında statik | `PokemonSprite.tsx`, `index.css` | P1 | ✅ |
| 11.3 | Shiny parıltısı: 900 ms altın halka + 3 kıvılcım + `playShiny()` sesi; Pokédex ve savaşta aynı | `PokemonSprite.tsx`, `soundEngine.ts` | P1 | ✅ |
| 11.4 | Eğitmen avatar varyantı: bölge başına renk/aksesuar (6 varyant), lider için taç/rozet işareti | `TrainerAvatar` (yeni bileşen), `worldMaps.ts` | P2 | ✅ |
| 11.5 | Portre modu: inspector ve diyalog için 96 px kırpılmış portre | `PokemonInspectorModal.tsx` | P2 | ✅ |

**Kabul kriteri:** Ağ kapalıyken 1.187 türün tamamı gerçek sprite ile açılır (baş harf rozeti sayısı 0); shiny karşılaşmasında parıltı ve ses birlikte tetiklenir.

---

## 4. Harita mantığı

**Sorumlu birim:** Seviye tasarımı + sistem tasarımı + frontend.

### 4.1 Mevcut durum

- 6 bölge: `verdant-meadow`, `azure-coast`, `obsidian-mines`, `crimson-caldera`, `aether-ruins`, `apex-sanctum` (`mapLayouts.json`).
- Tile grid karakter haritasıyla çözülüyor: `#` duvar, `~` uçurum, `g` çimen, `w` su, `c` kristal, `s` sunak, `P` portal (`worldMaps.ts:20-38`).
- Hareket `useOverworldMovement` (318 satır), yol bulma `pathfinding.ts` (71 satır), sahne `MapStage.tsx` (641 satır), su `MapWater.tsx` (166), ortam `MapAmbience.tsx` (197), sprite'lar `MapSprites.tsx` (187).
- NPC tanımı `MapNpc`: `quote`, `teamSpec`, `rewardGold`, `rewardBadge` (`types/rpg.ts:33-47`). `quote` yalnızca savaş girişinde günlüğe yazılıyor (`App.tsx:590`).
- Görev, diyalog kutusu, gündüz-gece ve harita hava durumu yok; `grep -i "quest|dialog|görev"` yalnızca `role="dialog"` erişilebilirlik etiketlerini buluyor.

### 4.2 Sorunlar

**Sorun 1 — NPC'ler konuşmuyor.** Eğitmenin repliği yalnızca savaş başladıktan sonra günlükte görünüyor; oyuncu kime yaklaştığını ve ne istediğini haritada öğrenemiyor.

**Sorun 2 — harita statik.** Gündüz-gece, bölge hava durumu ve ortam sesi yok; altı bölge aynı ışıkta duruyor. Savaşta hava durumu var (`BattleWeather`), haritada yok.

**Sorun 3 — keşif ödülsüz.** Kristal ve sunak tile'ları var ama bölge tamamlama, keşif yüzdesi veya gizli alan ödülü yok.

**Sorun 4 — savaşa geçiş keskin.** Haritadan arenaya geçişte ekran kararması/zoom yok; iki sahne arasında kopukluk hissediliyor.

### 4.3 Yapılacaklar

| # | İş | Dosya | Öncelik | Durum |
|---|---|---|---|---|
| 12.1 | Diyalog kutusu: NPC'ye yaklaşınca `E` ile açılan alt panel; `quote` tek kaynak, satır satır yazma efekti, `prefers-reduced-motion` desteği | `overworld/DialogueBox.tsx` (yeni), `MapStage.tsx` | P0 | ✅ |
| 12.2 | Etkileşim ipucu: yakındaki NPC/sunak/portal için tek satır "E · Konuş / İncele" etiketi | `overworld/HudControls.tsx` | P1 | ✅ |
| 12.3 | Gündüz-gece: bölgeye ve saate bağlı ışık tonu (`--map-tint`), 60 sn'de bir yumuşak geçiş | `MapStage.tsx`, `index.css` | P1 | ✅ |
| 12.4 | Harita hava durumu: bölgenin `weather` alanını `MapAmbience` üzerinden yağmur/kum/kar katmanına bağla; savaşa aynı hava taşınsın | `MapAmbience.tsx`, `worldMaps.ts` | P2 | ✅ |
| 12.5 | Savaş geçişi: 320 ms iris/zoom + `playEncounter()`; dönüşte tersi | `App.tsx`, `index.css` | P1 | ✅ |
| 12.6 | Bölge keşif sayacı: ziyaret edilen tile yüzdesi + tamamlanınca kristal ödülü | `useOverworldMovement.ts`, `SideDrawers.tsx` | P2 | ✅ |

**Kabul kriteri:** Her NPC'ye yaklaşıp `E` ile repliği okunabiliyor; gece temasında harita tonu değişiyor; harita→savaş geçişinde kesme yok.

---

## 5. Evrim

**Sorumlu birim:** Sistem tasarımı + VFX + ses.

### 5.1 Mevcut durum

- `evolvePokemonInstance(mon, targetSpeciesId?)` — `fullPokedexDb.ts:258`; seviye atlamada otomatik çağrılıyor (`progression.ts:96`).
- Kristalle 5 seviye erken evrim: `CRYSTAL_EARLY_LEVELS`, `App.tsx:968-974`.
- `EvolutionModal` 69 satır: iki sprite, ok, HP/Atk/SpA deltası, Pokédex kaydı satırı, tek düğme.
- Modal açıldığında ses yok, animasyon yok; sprite'lar statik.

### 5.2 Sorunlar

**Sorun 1 — tören değil, bilgi kutusu.** Evrim Pokémon'un en duygusal anı; burada 69 satırlık statik bir kart var.

**Sorun 2 — eksik bilgi.** Yalnızca HP/Atk/SpA gösteriliyor; Def/SpD/Spe, yetenek değişimi ve öğrenilen hamle görünmüyor.

**Sorun 3 — seçim yok.** `targetSpeciesId` parametresi var ama arayüzde dallanan evrim (ör. Eevee) seçimi sunulmuyor.

**Sorun 4 — kristal kararı geri alınamıyor.** Erken evrim tıklaması anında uygulanıyor; onay adımı yok.

### 5.3 Yapılacaklar

| # | İş | Dosya | Öncelik | Durum |
|---|---|---|---|---|
| 13.1 | Evrim sekansı: 1,2 sn beyaz parlama → silüet → yeni form; `prefers-reduced-motion` altında 200 ms crossfade | `EvolutionModal.tsx`, `index.css` | P0 | ✅ |
| 13.2 | `playEvolution()`: yükselen 5 nota + parlama gürültüsü; modal açılışında bir kez | `soundEngine.ts`, `EvolutionModal.tsx` | P0 | ✅ |
| 13.3 | Tam stat tablosu: 6 stat + BST + yetenek + öğrenilen hamle, delta rozetleriyle | `EvolutionModal.tsx` | P1 | ✅ |
| 13.4 | Dallanan evrim seçimi: birden fazla hedef varsa kart seçimi, seçim yapılmadan onay pasif | `EvolutionModal.tsx`, `fullPokedexDb.ts:258` | P1 | ✅ |
| 13.5 | Kristal onay adımı: "1 Evo Crystal harcanacak" + vazgeç | `App.tsx:968` | P2 | ✅ |

**Kabul kriteri:** Evrim modalı açıldığında sekans ve ses birlikte çalışır; 6 statın tamamı delta ile görünür; dallanan türde seçim yapılmadan onaylanamaz.

---

## 6. Mega / Apex uyanışı

**Sorumlu birim:** Sistem tasarımı + VFX + ses + UI.

### 6.1 Mevcut durum

- `resolveAwakeningForm(mon)` — `battleEngine.ts:669-687`: `${speciesId}mega`, `megax`, `megay`, `origin` adaylarını sırayla arıyor.
- Pokédex'te 94 mega/origin formu var.
- Tetikleme: Overdrive 3/3 iken `E` tuşu veya MoveDeck düğmesi (`MoveDeck.tsx:163`).
- Uygulama: `App.tsx:1102-1111` şablonu değiştiriyor (speciesId, ad, türler, baseStats, yetenek, statlar).
- Ses: yalnızca `playSendOut()` (`App.tsx:1095`). Özel VFX, süre, geri dönüş ve HUD rozeti yok.

### 6.2 Sorunlar

**Sorun 1 — an görünmüyor.** Form değişimi tek karede oluyor; ekranda patlama, halka veya renk kayması yok.

**Sorun 2 — kural belirsiz.** Mega kalıcı mı, tur sınırlı mı, geri dönüş var mı — kodda süre yok, arayüzde açıklama yok.

**Sorun 3 — karşılaştırma yok.** Oyuncu mega öncesi/sonrası stat farkını göremiyor; karar Overdrive'ı harcamaya değer mi bilinmiyor.

**Sorun 4 — rakip mega yapmıyor.** Bot tarafında uyanış yok; 94 formun yalnızca oyuncu tarafı kullanılıyor.

### 6.3 Yapılacaklar

| # | İş | Dosya | Öncelik | Durum |
|---|---|---|---|---|
| 14.1 | Uyanış sekansı: 700 ms halka + tür renginde patlama + arena sarsıntısı + form crossfade | `StadiumViewport.tsx`, `index.css` | P0 | ✅ |
| 14.2 | `playAwakening()`: düşük→yüksek süpürme + gong; `playSendOut` yerine | `soundEngine.ts`, `App.tsx:1095` | P0 | ✅ |
| 14.3 | Kural: mega 3 tur sürer, tur sonunda geri döner; HUD'da kalan tur rozeti | `types/battle.ts`, `useBattle.ts`, `TopBattleHeader.tsx` | P1 | ✅ |
| 14.4 | Stat delta önizlemesi: `E` basılı tutunca mega öncesi→sonrası 6 stat | `MoveDeck.tsx` | P1 | ✅ |
| 14.5 | Rakip uyanışı: canı %50'nin altına inince mega formuna geçsin, aynı rozet düşman tarafında da görünsün | `useBattle.ts`, `battleEngine.ts` | P2 | ✅ |

**Kabul kriteri:** Uyanışta sekans + ses + sarsıntı birlikte tetiklenir; mega 3 tur sonra geri döner ve HUD sayacı bunu gösterir.

---

## 7. Yetenekler (skill) ve gacha

**Sorumlu birim:** Sistem tasarımı + UI + VFX.

### 7.1 Mevcut durum

- Skill rank 1-3, `skillShard` ile yükseltiliyor; güç etiketi `powerLabel(move, rank)` (`MoveDeck.tsx:238`).
- Rank yükseltme yalnızca inspector içinde (`PokemonInspectorModal.tsx:307-308`).
- Status hamlelerinin tamamı tek VFX türüne düşüyor: `getVfxForMove` → `'boost'` (`battleEngine.ts:689`).
- Gacha: `SettingsGachaModal` rastgele bir slotu Pokédex'ten çekilen türle değiştiriyor (`InfoModal.tsx:270-284`); maliyet, pity, kayıt ve sonuç ekranı yok; banner metni İngilizce ("Summoned #… into Slot …!").

### 7.2 Sorunlar

**Sorun 1 — rank görünmüyor.** Rank 1 ile rank 3 aynı kartta yalnızca güç sayısıyla ayrışıyor; rozet, çerçeve veya renk yok.

**Sorun 2 — status VFX tekdüze.** 252 status efekt kimliği olmasına rağmen tüm status hamleleri aynı `boost` çizimine düşüyor.

**Sorun 3 — gacha oyun değil, ayar.** Çekiliş ücretsiz, sınırsız ve yalnızca serbest savaş takımını değiştiriyor; ilerleme kaydına işlemiyor.

**Sorun 4 — dil tutarsız.** Gacha banner'ı İngilizce; önceki planda kapatılan dil tutarlılığı burada delinmiş.

### 7.3 Yapılacaklar

| # | İş | Dosya | Öncelik | Durum |
|---|---|---|---|---|
| 15.1 | Rank rozeti: kartta 3 nokta + rank 3'te altın çerçeve; güç çubuğu rank ile dolsun | `MoveDeck.tsx`, `index.css` | P1 | ✅ |
| 15.2 | Status VFX çeşitlendirme: `heal` / `buff` / `debuff` / `bind` için 4 ayrı çizim | `move-status-effects.ts`, `battleEngine.ts:689` | P1 | ✅ |
| 15.3 | Gacha'yı kayda bağla: `evoCrystal`/altın maliyeti, 10 çekilişte 1 garanti (pity), sonuç ekranı, `localStorage` sayacı | `InfoModal.tsx`, `App.tsx` | P2 | ✅ |
| 15.4 | Gacha banner'ını Türkçeye çevir + nadirlik rengi | `InfoModal.tsx:279-284` | P2 | ✅ |
| 15.5 | Hamle kartında kısa açıklama (status hamleleri için zorunlu) | `MoveDeck.tsx` | P2 | ✅ |

**Kabul kriteri:** Rank 3 hamle kartı rank 1'den görsel olarak ayrışır; status hamlesi türüne göre farklı efekt çizer; gacha çekilişi kristal harcar ve sayaca işler.

---

## 8. VFX

**Sorumlu birim:** VFX sanatçısı + frontend. Mimari sözleşme: `docs/vfx/PROCEDURAL_VFX_ARCHITECTURE.md`, kalite standardı: `docs/vfx/VFX_QUALITY_STANDARD.md`.

### 8.1 Mevcut durum

- 762 hamle, 869 efekt kimliği, 165 grup: melee 58 grup / 298 kimlik, ranged 78 / 319, status 29 / 252.
- 4 özel shader bileşeni: `DragonPulse`, `FocusBlast`, `Overheat`, `DragonDance`.
- Ortam parçacıkları `BattlePresence` (273 satır, `FAINT_MS = 820`).
- `MoveEffect` tek canvas üzerinde `requestAnimationFrame` ile çiziyor (216 satır).
- `prefers-reduced-motion` yalnızca CSS animasyonlarında (`index.css:144`, `:968`, `:1011`) dikkate alınıyor; canvas efektleri için kalite kademesi yok.

### 8.2 Sorunlar

**Sorun 1 — olay kataloğu eksik.** VFX yalnızca hamle cast'inde var: mega, evrim, yakalama, kalkan kırılma, seviye atlama ve hava geçişi efektsiz.

**Sorun 2 — kalite kademesi yok.** Zayıf donanımda 869 kimlikli efektler aynı yoğunlukta çalışıyor; düşük/orta/yüksek seçimi yok.

**Sorun 3 — havuz yok.** Her cast kendi canvas'ını ve parçacık dizisini kuruyor; eşzamanlı iki efektte çizim yükü ikiye katlanıyor.

**Sorun 4 — erişilebilirlik.** `prefers-reduced-motion` canvas efektlerini durdurmuyor; yalnızca CSS sarsıntısını kapatıyor.

### 8.3 Yapılacaklar

| # | İş | Dosya | Öncelik | Durum |
|---|---|---|---|---|
| 16.1 | VFX olay kataloğu: `cast`, `impact`, `faint`, `awaken`, `evolve`, `catch`, `shieldBreak`, `levelUp`, `weatherShift` — her biri tek `VfxEvent` kaydı | `types/vfx.ts` (yeni), `StadiumViewport.tsx` | P0 | ✅ |
| 16.2 | Mega ve evrim efektleri (14.1, 13.1 ile aynı sekansı paylaşır) | `StadiumViewport.tsx` | P0 | ✅ |
| 16.3 | Kalkan kırılma efekti: cam kırığı parçacıkları + kısa beyaz flaş | `StadiumViewport.tsx`, `index.css` | P1 | ✅ |
| 16.4 | Yakalama efekti: top yayı + 3 sallanma + yıldız | `StadiumViewport.tsx` | P1 | ✅ |
| 16.5 | Kalite kademesi: `low/medium/high` (parçacık sayısı ×0.4 / ×1 / ×1.6), `localStorage`'da sakla | `BattlePresence.tsx`, `MoveEffect.tsx` | P1 | ✅ |
| 16.6 | Parçacık havuzu: cast başına yeniden kullanılan sabit kapasite, sahne kapanınca bırak | `move-effects-core.ts` | P2 | ✅ |
| 16.7 | `prefers-reduced-motion` altında canvas efektlerini tek karelik statik gösterime indir | `MoveEffect.tsx` | P1 | ✅ |

**Kabul kriteri:** Dokuz olayın her biri tek kayıttan tetiklenir; düşük kademede parçacık sayısı ölçülebilir biçimde düşer; reduced-motion açıkken canvas animasyonu durur.

---

## 9. Ses

**Sorumlu birim:** Ses tasarımı + frontend.

### 9.1 Mevcut durum

- `soundEngine.ts` 177 satır, 5.944 bayt; tamamı osilatör sentezi, örnek (sample) yok.
- 7 public metot: `playClick`, `playSendOut`, `playMove`, `playHit`, `playResonance`, `playVictory` (+ `enabled` alanı).
- 41 çağrı noktası; en sık `playSendOut` (App.tsx'te 12 kez).
- Master gain, ses seviyesi kaydırıcısı, müzik ve ortam sesi yok; `soundEnabled` `useState(true)` (`App.tsx:310`) ile başlıyor ve kalıcı değil.
- `playMove` türü üç kategoriye indiriyor: Ground/Rock, Dragon, diğer. `playHit` üç etkinlik kategorisi.
- `grep -i "music|bgm|Audio("` hiçbir sonuç vermiyor: oyun tamamen sessiz, yalnızca efekt var.

### 9.2 Sorunlar

**Sorun 1 — müziksiz oyun.** 6 bölge ve savaş aynı sessizlikte; duygusal eğri yok.

**Sorun 2 — tek ses seviyesi.** Kullanıcı yalnızca tümünü açıp kapatabiliyor; efekt ve müzik ayrı ayarlanamıyor, tercih hatırlanmıyor.

**Sorun 3 — olay sesleri eksik.** Evrim, mega, yakalama, seviye atlama, bayılma ve menü hover'ı sessiz.

**Sorun 4 — tür ayrımı kaba.** 18 tür üç sese düşüyor; Fire ile Water aynı osilatörü paylaşıyor.

### 9.3 Yapılacaklar

| # | İş | Dosya | Öncelik | Durum |
|---|---|---|---|---|
| 17.1 | Ses yolu (bus): `master → sfx / music / ambience` gain düğümleri; tek `setVolume(bus, 0-1)` | `soundEngine.ts` | P0 | ✅ |
| 17.2 | Ses seviyesi kaydırıcısı + `localStorage` (`pokebattle.audio.v1`): master, sfx, music | `TopBattleHeader.tsx`, `App.tsx:1638` | P0 | ✅ |
| 17.3 | Müzik: 2 döngü (harita, savaş), 4 sn crossfade, `AudioContext` ile sentezlenmiş pad + arpej; sekme gizlenince duraklat | `soundEngine.ts`, `App.tsx` | P0 | ✅ |
| 17.4 | Olay sesleri: `playEvolution`, `playAwakening`, `playCatch`, `playLevelUp`, `playFaint`, `playHover` | `soundEngine.ts` | P1 | ✅ |
| 17.5 | Tür başına katman: 18 tür için osilatör tipi + filtre kesimi + süpürme yönü tablosu | `soundEngine.ts:55` | P1 | ✅ |
| 17.6 | Ortam sesi: bölge başına 1 döngü (rüzgâr, dalga, mağara), savaşta -12 dB | `MapAmbience.tsx`, `soundEngine.ts` | P2 | ✅ |
| 17.7 | Erişilebilirlik: `prefers-reduced-motion` ile birlikte "azaltılmış ses" seçeneği, ilk açılışta ses kapalı başlama seçeneği | `App.tsx` | P2 | ✅ |

**Kabul kriteri:** Müzik ve efekt ayrı ayrı kısılabiliyor ve tercih yeniden açılışta korunuyor; 6 olay sesi tetikleniyor; 18 türün en az 6'sı kulakla ayırt edilebilir.

---

## 10. Yol haritası

Durum işaretleri: ✅ tamam · 🟡 kısmi · ⬜ yapılmadı. Süreler tek geliştirici için tahmindir.

### Faz 10 — Tema token'ları ve modal uyumu (1,5 gün) — ✅
10.1, 10.2, 10.4. Önce görsel tutarlılık: cyber temada beyaz modal kalmaz.
**Çıkış:** `grep -c "bg-white" src/components/*Modal.tsx` → 0; kontrast denetimi geçer.
**Sonuç (13 Aralık 2026):** 6 modalda palet sınıfı 0, `bg-white` 0. Token'lar `:root`'a taşındı, kök elemana `data-theme` eklendi. `scripts/theme-tokens-check.mjs` ile 596×849'ta canlı ölçüm: gövde kontrastı 14,61 (pastel) / 14,68 (cyber), ikincil metin 5,38 / 8,78. `npm run check` 85 test geçiyor.

### Faz 11 — Ses altyapısı (2 gün) — ✅
17.1, 17.2, 17.3, 17.4. Yol ve kayıt olmadan diğer ses işleri anlamsız.
**Çıkış:** Müzik çalıyor, iki kaydırıcı çalışıyor, tercih kalıcı, 6 olay sesi bağlı.
**Sonuç (13 Aralık 2026):** `master → sfx/music/ambience` yolu ve `analyser` eklendi; 3 kaydırıcı (Ana ses 85, Efektler 100, Müzik 50) `pokebattle.audio.v1` ile kalıcı. `scripts/audio-check.mjs` canlı ölçüm: savaş müziği 3,2 sn'de 19 osilatör, RMS 0,0164 / tepe 0,0333; harita müziği 2,6 sn'de 7 osilatör. Müzik 0'a çekilince RMS 0, susturmada RMS 0 ve yeniden açılışta "Sesi Aç" ikonu geri geliyor. `npm run check` 92 test.

### Faz 12 — VFX olay kataloğu (2,5 gün) — ✅
16.1, 16.2, 16.3, 16.7. Mega/evrim sekansları 13.1 ve 14.1 ile aynı kaydı paylaşır.
**Çıkış:** Dokuz olay tek `VfxEvent` kaydından tetikleniyor; reduced-motion statik.
**Sonuç (13 Aralık 2026):** `types/vfx.ts` dokuz olayı, sürelerini ve `makeVfxEvent` üreticisini tanımlıyor. `components/vfx/VfxLayer.tsx` tek canvas üzerinde `faint`, `awaken`, `evolve`, `catch`, `shieldBreak`, `levelUp`, `weatherShift` çiziyor; `cast`/`impact` mevcut `MoveEffect` kanalında kalıyor. Bağlanan tetikler: kalkan kırılması (`useBattle.onShieldBreak`), bayılma (`onFaint`), mega uyanış (`handleTriggerAwaken`), seviye atlama, yakalama, hava değişimi. `EvolutionModal` 450 ms flaş → 450 ms silüet → 420 ms açılış sekansı ve `playEvolution` ile açılıyor. Canlı ölçüm: hava değişimi canvas'ında 90.869 boyanmış piksel, 1,2 sn sonra 0; reduced-motion'da tek statik kare 103.197 piksel, süre sonunda temizleniyor; sayfa hatası yok. Galeri çizimi 7 olayın hepsinde piksel üretti (en az 985). `npm run check` 103 test.

### Faz 13 — Evrim ve mega derinliği (2 gün) — ✅
13.1, 13.2, 13.3, 13.4, 13.5, 14.1, 14.2, 14.3. Sekans + kural + HUD sayacı.
**Çıkış:** Evrim ve uyanış sekansları sesle birlikte; mega 3 tur sonra dönüyor.
**Sonuç (13 Aralık 2026):** 13.1, 13.2, 13.3, 13.4, 13.5 ✅. `EvolutionModal` 6 stat + BST + yetenek + tür + yeni hamle tablosunu delta rozetleriyle gösteriyor; `EvolutionChoiceModal` birden fazla hedefte kart seçimi sunuyor ve seçim yapılmadan onay pasif. `EvolutionCostModal` kristal harcamasını onaylatıyor: "1 Evo Crystal harcanacak", `2 → 1` önizlemesi, kalan kristal çubuğu, "Vazgeç" / "Kristali Harca". Canlı ölçüm: harness'ta 7 satır (6 stat + BST), BST 347→446 (+99), 2 hedef kartı, seçim öncesi `disabled=true`, seçim sonrası `false`; oyun içi akışta `data-crystals-before=2` → `data-crystals-after=1`, onaydan sonra kayıtta `inventory.evoCrystal = 1`, tören `data-evo-stage="flash"` ile açıldı. `npm run check` 122 test.

### Faz 14 — Harita etkileşimi (2,5 gün) — ✅
12.1, 12.2, 12.5, 12.3. Diyalog, ipucu, geçiş, gündüz-gece.
**Çıkış:** Her NPC `E` ile konuşuyor; harita→savaş geçişi yumuşak.
**Sonuç (13 Aralık 2026):** Bu fazda kapanan işler mega/uyanış derinliği oldu: 14.1, 14.2, 14.3, 14.4, 14.5 ✅. Harita etkileşiminin dört maddesi de aynı gün tamamlandı: 12.1 `overworld/DialogueBox.tsx` (E ile açılır, `quote` tek kaynak, 24 ms/harf yazma, `prefers-reduced-motion` altında anında, Escape/E ile kapanır, `data-dialogue-progress`), 12.2 `InteractHint` (yakındaki NPC için tek satır `E · Konuş / Savaş`, `data-interact-hint`), 12.3 `utils/dayNight.ts` + `.map-tint-layer` (bölge ve saate göre `--map-tint`, 60 sn'de bir yenilenir, 1,2 sn yumuşak geçiş), 12.5 320 ms iris geçişi (`screen-iris`, `playEncounter()`). Ölçüm: `scripts/phase17-check.mjs` → `artifacts/phase17/`. `MEGA_TURNS = 3`; `tickMegaTurns` tur sonunda sayacı düşürüp süre bitince `preMega` anlık görüntüsünden temel forma döndürüyor, canı yeni maksimuma kırpıyor ve günlüğe yazıyor. HUD `MEGA · n tur` rozetini `data-mega-turns` ile gösteriyor. 5 birim testi sayacı 2→1→0 ve dönüşü doğruluyor. 14.4: uyandır düğmesine 320 ms basılı tutma (veya `E` tuşu) `mega-preview` panelini açıyor; 6 stat + BST, fark renkli, bırakınca kapanıyor, kısa tık normal uyandırmayı çalıştırıyor. Canlı ölçüm: 7 `data-mega-stat` satırı, "Gengar → Gengar-Mega · 3 tur", Def 142→174 (+32), SpA 254→318 (+64), BST 1161→1321 (+160), tuş bırakılınca panel kapandı. 14.5: `shouldFoeAwaken` can oranı %50'nin altında ve mega formu varsa true; `awakenMonster` dönüşümü yapıyor, `useBattle` bunu hasar çözümünde uygulayıp `onFoeAwaken` ile ses + VFX + arena sarsıntısı ve günlük kaydı üretiyor. 7 yeni birim testi (toplam 12) rakip uyanışını, can kırpmayı ve üç turda dönüşü doğruluyor.

### Faz 15 — Karakter kimliği (2 gün) — ✅
11.1, 11.2, 11.3. Yerel sprite, idle, shiny parıltısı.
**Çıkış:** Ağ kapalıyken tüm sprite'lar yerel; shiny parıltı + ses.
**Sonuç (13 Aralık 2026):** 11.1, 11.2, 11.3 ✅. `scripts/fetch-sprites.mjs` 1025 tür için front (256 px), icon (96 px) ve shiny (256 px) karelerini WebP'ye çevirip `public/sprites/` altına yazdı; 0 hata, toplam 32,1 MB. `spriteManifest.json` ve `spriteShinyManifest.json` hangi dex'in yerel olduğunu tutuyor, `getSpriteUrls` yereli birincil yapıyor. Canlı ölçüm (dış kaynaklar tamamen engelli): oyuncu `/sprites/front/384.webp`, rakip `/sprites/front/75.webp`, ikisi de `ready` ve 256×256; `externalHits: 0`. 11.2: `sprite-breathe` 3,4 sn nefes + 120 ms gecikmeli `sprite-shadow`. 11.3: `shiny-burst` 900 ms altın halka + 3 kıvılcım, `playShiny()` üç nota + parıltı gürültüsü; shiny Caterpie `/sprites/shiny/10.webp` ile `ready`. reduced-motion: `breathe: none`, `ringAnimation: none`, sprite yine `ready`. Sayfa hatası yok.

### Faz 16 — Yetenek, gacha ve kalan ses (2 gün) — ✅
15.1, 15.2, 15.3, 15.4, 17.5, 17.6, 10.3, 10.5, 10.6, 10.7, 10.8, 10.9, 10.10, 11.4, 11.5, 12.4, 12.6, 13.4, 13.5, 14.4, 14.5, 16.4, 16.5, 16.6.
**Çıkış:** P2 havuzu kapanır; `npm run check` temiz, yeni testlerle ≥ 100 test.
**Sonuç (13 Aralık 2026):** 16.1, 16.2, 16.3, 16.4, 16.5, 16.6, 16.7, 15.1, 15.2, 15.3, 15.4, 12.4, 12.6 ✅. `utils/vfxQuality.ts` üç kademe (`low` ×0,4 / `medium` ×1 / `high` ×1,6), `pokebattle.vfx.v1` ile kalıcı; `VfxLayer`, `BattlePresence` ve `MoveEffect` parçacık döngüleri `count()` üzerinden ölçekleniyor. Üst çubukta `VFX` döngü düğmesi. Canlı ölçüm: kalkan kırılması boyanan piksel 446 → 970 → 1.538; düğme medium→high→low→medium döngüsü ve depoda `high`. 16.6: `ParticlePool` cast başına sabit kapasite (64) ayırıyor, yuvaları yeniden kullanıyor, efekt bitince ve sahne kapanınca bırakılıyor; canlı ölçüm `pools:1 / active:32 / peak:32 / spawns:32 / overflows:0`, efekt sonunda `pools:0`. Havuz `VfxLayer` (`vfx:{id}`, 16-22 yuva) ve `BattlePresence` (`presence:{uid}`, 36 yuva) parçacıklarına da bağlandı; ikisi de unmount'ta `releaseParticlePool` çağırıyor. 15.1: `MoveDeck` kartında `data-rank`, üç nokta ve rank/3 güç çubuğu; rank 3'te `is-rank-3` altın çerçeve. Canlı ölçüm: rank 1 kartlarda 3 noktadan 1'i dolu ve çubuk %33,3; RPG savaşında rank 3 Growl kartı 3/3 nokta, `is-rank-3`, kenarlık `rgb(224,164,25)`, iç gölge `rgba(240,180,41,0.6)`. 15.2: `battleEngine.statusVfxKind` heal/buff/debuff/bind ayırıyor; `move-status-effects` dört ayrı çizim (artı, yukarı ok, aşağı ok, zincir). Canvas ölçümü: boyanan piksel 3.391 / 2.471 / 2.490 / 2.471, dört farklı piksel imzası (hash 11.628.297 / 10.090.224 / 10.971.017 / 6.025.385). 15.3/15.4: `utils/gacha.ts` maliyet (1 kristal, yoksa 150 altın), 10. çekilişte efsanevi garanti, `pokebattle.gacha.v1` sayacı, Türkçe banner ve nadirlik rengi. Canlı ölçüm: 400 → 250 altın, `pulls:1`, sonuç kartı "Gallade/Nuzleaf/Darkrai, n. yuvaya çağrıldı!"; sayaç 9 iken çekiliş `pity:0`, `pulls:10`, "GARANTI" rozeti ve Yveltal. 12.4: `MapAmbience` `weather` prop'u ile yağmur/kum/kar katmanları (18'er parçacık, `rainStreak`/`sandDrift`/`snowFall`), `MapStage` bölgenin `biomeWeather` alanını geçiriyor; savaş aynı havayı zaten `setWeather(currentRegion.biomeWeather)` ile taşıyor. 12.6: `utils/exploration.ts` + `useOverworldMovement` ziyaret edilen karoları `pokebattle.explored.v1` içinde tutuyor; eğitmen çekmecesinde yüzde çubuğu, %100'de tek seferlik +1 Evo Kristal. Canlı ölçüm: %1 → %100, kayıtta `evoCrystal: 1`, "keşfi tamamlandı" banner'ı. Kalan: 10.3, 10.5-10.10, 11.4, 11.5, 15.5, 17.5, 17.6.

**Faz 16 kapanış (13 Aralık 2026):** 10.3, 10.5, 10.6, 10.7, 10.8, 10.9, 10.10 da tamamlandı, faz kapandı. 10.3: `data/typePalette.ts` 18 tür için `light/base/dark` tutuyor; `move-effects-core.palettes` ve `TYPE_STYLES` buradan türetiliyor, `typeChart.ts` yalnızca yeniden dışa aktarıyor; `TypeIcon` `colored` prop'uyla rengi aynı kaynaktan alıyor. 10.5: tema düğmesi kök elemana `theme-switching` sınıfını 180 ms ekliyor, `prefers-reduced-motion` altında geçiş yok. 10.6: `--text-xs/sm/base/lg/xl` + `--leading-*` token'ları ve `text-ui-*` yardımcıları eklendi; elle `text-[13px]/[14px]/[15px]` kullanımı 0. 10.7: kalkan rozeti `Kalkan kırık · n tur` ve `data-broken-turns` taşıyor. 10.8: günlük satırları `kind` ikonu ve `data-log-tone` tonu alıyor (hamle/yetenek/durum/hasar/sahaya çıkış/zafer). 10.9: mega rozeti form adını (`megaFormLabel`) ve kalan turu `data-mega-form`/`data-mega-turns` ile gösteriyor. 10.10: ses düğmesinde ana ses seviyesini gösteren dikey gösterge (`data-volume-level`) var, üzerine gelince kaydırıcı paneli açılıyor. Canlı ölçüm (`scripts/phase16b-check.mjs` → `artifacts/phase16b/`): geçiş süresi 0,18 s ve `theme-switching` 320 ms sonra temiz; günlük gövdesi 13 px / 17,55 px, panel başlığı 15 px; günlük ikonları 5 ton; ses göstergesi %85 ve hover'da panel 1; HUD harness'ında mega rozeti "MEGA · 2 tur" (`data-mega-form=Mega`), kalkan rozeti "Kalkan kırık · 2 tur" (`data-broken-turns=2`), günlük harness'ında 6 ikon ve 6 ton. `npm run check` 153 test / 13 dosya, ESLint 0 uyarı; `npm run build` 10,78 s. Kalan 10 madde: 11.4, 11.5, 12.1, 12.2, 12.3, 12.5, 15.5, 17.5, 17.6, 17.7.

**Kapanış (13 Aralık 2026, ikinci tur):** 11.4, 11.5, 12.1, 12.2, 12.3, 12.5, 15.5, 17.5, 17.6, 17.7 tamamlandı; planda ⬜ kalmadı. 11.4: `data/worldMaps.ts` içinde `TRAINER_AVATARS` (6 bölge, 6 aksesuar) + `components/TrainerAvatar.tsx` (bölge gradyanı, aksesuar glifi, lider tacı `data-avatar-leader`). 11.5: `components/PokemonPortrait.tsx` 96 px kırpılmış portre; inspector başlığı ve diyalog kutusu aynı bileşeni kullanıyor. 15.5: hamle kartında `data-move-desc` açıklaması (durum hamlelerinde zorunlu, 96 karakterde kırpılır). 17.5: `TYPE_VOICE` 18 tür için osilatör/kesim/süpürme tablosu, `playMove` bunu kullanıyor. 17.6: `startAmbience('wind'|'wave'|'cave')` döngüsü, savaşta `setAmbienceDuck(true)` ile −12 dB. 17.7: `reducedSound` (efekt %50, ortam kapalı) ve `startMuted` (açılışta sessiz) tercihleri ses panelinde onay kutusu olarak, `data-a11y-*` ile ölçülebilir. Canlı ölçüm (`scripts/phase17-check.mjs` → `artifacts/phase17/`): ipucu `E · Konuş / Savaş`, diyalog %11 → %100 ve kapanıyor, portre 96×96, gece tonu `#1e3a8a` / 0,44 / 1,2 sn, 4/4 hamle kartında açıklama (durum 1/1), iris `to-map` ve `to-battle` 0,32 s, ortam `wind` + `duckDb -12`, azaltılmış ses anahtarı `on` ve depoya `reducedSound:true`. `npm run check` 169 test / 15 dosya, ESLint 0 uyarı; `npm run build` 10,22 s.

---

## 11. Doğrulama protokolü

Her faz sonunda, `docs/vfx/VFX_TESTING_GUIDE.md` ile uyumlu:

1. `npm run check` — `tsc --noEmit && eslint . && vitest run`, çıkış 0. Bugünkü taban: **169 test / 15 dosya**.
2. Gerçek tarayıcıda `http://localhost:5173/` — 596×849 ve 360×640 viewport'ta ekran görüntüsü; iki temada da modal açılışı.
3. VFX: ilgili aşamaların piksel çıktısı ayrı ayrı incelenir; kare kare karşılaştırma için `scripts/` altındaki mevcut Playwright betikleri kullanılır.
4. Ses: `OfflineAudioContext` ile her `play*` metodunun çıkışı render edilip RMS > 0 ve süre > 0 doğrulanır; kulakla dinleme ayrıca yapılır.
5. Performans: kare süresi ölçümü donanım, çözünürlük ve yöntemle birlikte raporlanır; ölçüm ekran görüntüsünden ayrı tutulur.
6. Geometri/doku sayısı sabit mi: sahne kapanışında canvas ve `AudioContext` düğümlerinin bırakıldığı kontrol edilir.

---

## 12. Riskler

| Risk | Etki | Önlem |
|---|---|---|
| Modal migrasyonu 600+ palet sınıfına dokunuyor | Görsel regresyon | Faz 10'da modal başına tek commit + iki temada ekran görüntüsü |
| Müzik sentezi CPU tüketir | Kare düşüşü | Tek `AudioContext`, müzik için 2 osilatör + 1 filtre; sekme gizlenince `suspend` |
| Yerel sprite paketi boyutu büyür | İlk yükleme | Yalnızca kullanılan türler, WebP, `loading="lazy"`, ayrı chunk |
| Mega süresi kayıtlı savaşı bozar | Oyuncu ilerlemesi | Süre alanı opsiyonel; eski kayıtta `undefined` → kalıcı davranış |
| Gacha maliyeti dengeyi bozar | Ekonomi | Pity ve maliyet `rpgData.json` üzerinden ayarlanabilir; test ile sabitlenir |
| Diyalog kutusu dar ekranda arena kaplar | HUD taşması | 360 px'te tam genişlik alt sheet, `max-height: 40%`, kapatınca odak geri |
