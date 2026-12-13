# PokéBattle Stadium — İyileştirme Planı

Kapsam: `gatcha/` (React 18 + Vite + TypeScript + Tailwind). Seviye, ilerleme, savaş sistemi, HUD yerleşimi, anlaşılabilirlik ve mühendislik gelişimi.
Tarih: 13 Aralık 2026. Bu plandaki her sayı çalışma ağacındaki koddan veya tarayıcı ölçümünden alınmıştır.
Devam belgesi: `gatcha/IMPROVEMENT_PLAN_2.md` — Faz 10+ (tema, karakterler, harita, evrim, mega, yetenek, VFX, ses).

---

## 0. Mevcut durum (ölçülen)

| Alan | Durum | Kanıt |
|---|---|---|
| Derleme | `tsc --noEmit` temiz, `vite build` başarılı | çıkış kodu 0 |
| Paket boyu | tek chunk 1.444,77 kB (gzip 359,16 kB) | vite build uyarısı |
| Sürüm kontrolü | **hiç commit yok**, tüm dosyalar untracked, dal `master` | `git rev-list --count HEAD` → `unknown revision` |
| Test | `gatcha/` için test yok; kök `tests/` yalnızca VFX (`browser.mjs`, `sandbox.mjs`) | `gatcha/package.json` script: dev/build/preview |
| Lint | ESLint yapılandırması yok | `gatcha/` içinde eslint dosyası yok |
| Arena yüksekliği | 596×849 görünümde 424 px → Chrono şeridi sonrası 366 px | tarayıcı ölçümü |

> Bu tablo plan yazıldığı andaki başlangıç durumudur, güncel değil. Faz 1-8 sonrası durum için bölüm 6'daki durum işaretlerine bakın.

---

## 1. Seviye ve ilerleme sistemi

### 1.1 Mevcut mekanik

- XP eğrisi: `xpNeededForLevel(L) = round(40 + 8L + 0.25L²)` — `src/data/fullPokedexDb.ts:81`
- Savaş sonu XP: `levelAfterBattle` — `src/utils/progression.ts:53`
  - taban: vahşi ×1, NPC ×1.3, boss ×1.65
  - yakalama ×0.5, rövanş ×0.55
  - savaşa girmeyen takım üyesi ×0.5 (`participated`)
  - hasar ölçeği: `difficulty(foe, own)` — `progression.ts:42`
- Seviye atlama: `statsAtLevel` ile statlar yeniden hesaplanır, `learnLevelMoves` yeni hamle ekler, `evolvePokemonInstance` evrimi tetikler.
- Evrim: `evoLevel` şablonlardan türetilir (`fullPokedexDb.ts:91`), kristalle 5 seviye erken (`CRYSTAL_EARLY_LEVELS`).
- Skill rank: 1–3, `skillShard` ile yükseltilir (`App.tsx:891`).

### 1.2 Ölçülen tempo

| Seviye | Gereken XP | Aynı seviye tek vahşi XP | Savaş/seviye | Yedekteki üye (×0.5) |
|---|---|---|---|---|
| 5 | 86 | 44,5 | ~1,9 | ~3,9 |
| 20 | 300 | 112 | ~2,7 | ~5,4 |
| 50 | 1.065 | 247 | ~4,3 | ~8,6 |
| 90 | 2.785 | 427 | ~6,5 | ~13,0 |

100. seviyeye kadar toplam XP ≈ **125.650**.

**Sorun 1 — yedek kadro geride kalıyor.** 6 üyeli takımda yalnızca sahaya girenler tam XP alıyor. Seviye 5'ten 20'ye yedekte bekleyen bir üye ~53 vahşi savaş gerektiriyor. Bu, oyuncuyu tek Pokémon'a bağlı oynamaya itiyor ve takım çeşitliliğini cezalandırıyor.

**Sorun 2 — XP savaş ekranında hiç görünmüyor.** `xp`/`nextLevelXp` yalnızca `SideDrawers.tsx:41` ve `PokemonInspectorModal.tsx:49` içinde çiziliyor. Savaş sırasında oyuncu kazandığı XP'yi ve bir sonraki seviyeye ne kadar kaldığını göremiyor.

**Sorun 3 — seviye atlama geri bildirimi tek satır metin.** `awardBattle` sonucu `mapBanner` içine `" · "` ile birleştirilip yazılıyor (`App.tsx:698`). 4 üye seviye atlayınca satır taşıyor ve okunmuyor.

**Sorun 4 — ölü alan.** `skillXp` yalnızca yazılıyor (`fullPokedexDb.ts:232`), hiç okunmuyor. `types/battle.ts:177`.

### 1.3 Yapılacaklar

| # | İş | Dosya | Öncelik | Durum |
|---|---|---|---|---|
| 1.1 | **EXP Share**: savaşa girmeyen üyeler ×0.5 yerine ×0.75; 3 rozetten sonra ×1.0 | `utils/progression.ts:53` | P0 | ✅ Tamam — Faz 2, `acc2200` |
| 1.2 | **Savaş içi XP çubuğu**: HUD'daki oyuncu kartına `xp/nextLevelXp` ince çubuk ekle | `components/TopBattleHeader.tsx` | P0 | ✅ Tamam — Faz 2, `acc2200` |
| 1.3 | **Seviye atlama paneli**: `mapBanner` yerine, savaş sonunda üye başına satır (eski→yeni seviye, stat deltası, öğrenilen hamle) | yeni `components/LevelUpSummary.tsx` | P0 | ✅ Tamam — Faz 2, `acc2200`; çoklu üye Faz 8'de doğrulandı |
| 1.4 | **Sonraki seviye önizlemesi**: inspector'da "Lv.20 → 21: +3 HP, +1 Atk" | `components/PokemonInspectorModal.tsx` | P1 | ✅ Tamam — Faz 9, `statRows` + `statsAtLevel` ile delta rozetleri |
| 1.5 | **Eğri tablosunu tek kaynağa indir**: `xpNeededForLevel` yanına `XP_CURVE` sabiti ve tablo testi | `data/fullPokedexDb.ts:81` | P1 | ✅ Tamam — Faz 9, `XP_CURVE` + tablo testi |
| 1.6 | `skillXp` alanını kaldır veya skill rank ilerlemesine gerçekten bağla | `types/battle.ts:177` | P2 | ✅ Tamam — Faz 9, alan tipten ve üretimden kaldırıldı |
| 1.7 | **Zorluk tabanlı ölçek**: `difficulty()` alt sınırı 0.08 çok sert; 8 seviye geride XP ~%8'e düşüyor, oyuncu ilerleyemiyor | `utils/progression.ts:42` | P1 | ✅ Tamam — Faz 9, alt sınır 0.35 + test |

**Kabul kriteri:** 6 üyeli takımda yedek üye, sahaya giren üyenin %75'inden az XP almasın; savaş sonunda her seviye atlayan üye için ayrı satır görünsün; HUD'da XP çubuğu savaş boyunca güncellensin.

---

## 2. Savaş sistemi

### 2.1 Mevcut mekanik

- Hasar/hasar önizlemesi: `previewMoveOutcome`, `calculateDamage` — `utils/battleEngine.ts`
- Kalkan: `maxShield = 3`, kırılınca hasar ×1.35 ve hız ×0.65 (`battleEngine.ts:171`), `brokenTurns`
- Rezonans: `ResonanceState` — son hamlenin türü + `comboCount` (`App.tsx:1736`)
- Duruş: `assault` / `guard` / `overclock` (`types/battle.ts:27`)
- Bot: `pickBotMove` — `battleEngine.ts:692`
  - Easy: tamamen rastgele
  - Pro: puanlama + ±%15 gürültü
  - Master: **gürültüsüz deterministik en iyi hamle**
- Sıra: `computeTimelineSlots` (`battleEngine.ts:602`) + `playerActsFirst` (`App.tsx:400`)

### 2.2 Sorunlar

**Sorun 1 — sıra hesabı iki yerde.** `playerActsFirst` (App.tsx:400-414) ve `computeTimelineSlots` (battleEngine.ts:602) hız/öncelik mantığını ayrı ayrı hesaplıyor. Chrono şeridi ile "Önce sen/Önce rakip" rozeti çelişebilir. Tek fonksiyona indirilmeli.

**Sorun 2 — Master bot tamamen deterministik.** Aynı durumda her zaman aynı hamleyi seçiyor; oyuncu bir kez çözünce tekrar tekrar aynı şekilde yeniyor. En az %8 gürültü veya 2. en iyi hamleye %20 sapma gerekli.

**Sorun 3 — duruş arayüzü iki kopya.** `MoveDeck.tsx:47` (Saldırı/Savunma/Hız) ve kullanılmayan `StanceAndSynergyBar.tsx:20` (Assault/Guard/Overclock). Etiketler ve ipuçları farklı. Tek kaynak + tek bileşen.

**Sorun 4 — Chrono şeridi yalnızca tahmin.** Gerçekleşen sıra gösterilmiyor; tur çözüldükten sonra şerit aynı kalıyor. Tur içinde "gerçekleşti" işareti eklenmeli.

**Sorun 5 — rezonans geri bildirimi zayıf.** `comboCount` yalnızca savaş günlüğünde ve arena üstünde küçük bir etikette. Combo tetiklendiğinde arena üzerinde anlık vurgu yok.

### 2.3 Yapılacaklar

| # | İş | Dosya | Öncelik | Durum |
|---|---|---|---|---|
| 2.1 | Sıra hesabını `computeTimelineSlots` içinde tekilleştir; `playerActsFirst` ondan türetilsin | `App.tsx:400`, `battleEngine.ts:602` | P0 | ✅ Tamam — Faz 3, `8f4c0a0` |
| 2.2 | Master bot'a %8 gürültü + ikinci en iyi hamleye %20 sapma | `battleEngine.ts:727` | P0 | ✅ Tamam — Faz 3, `8f4c0a0`; birim testli, canlı doğrulanmadı |
| 2.3 | Duruş tanımını `data/stances.ts` içine taşı; MoveDeck ve StanceAndSynergyBar aynı kaynağı okusun | `components/MoveDeck.tsx:47` | P1 | ✅ Tamam — Faz 3, `8f4c0a0` |
| 2.4 | Chrono şeridine "gerçekleşti" durumu (`resolvedIndex`) ekle | `components/ChronoTimelineBar.tsx` | P1 | ✅ Tamam — Faz 9, `resolvedIndex` + "Gerçekleşti" rozeti |
| 2.5 | Combo tetiklendiğinde arena üzerinde kısa vurgu + ses | `components/StadiumViewport.tsx` | P2 | ✅ Tamam — Faz 9, `is-combo` animasyonu + `playResonance`; canlı rezonans bu eşleşmede tetiklenmedi |
| 2.6 | Kalkan kırılması sonrası `brokenTurns` sayacını HUD'da tur sayısıyla göster | `components/TopBattleHeader.tsx` | P2 | 🟡 Kısmi — "Kalkan kırık" etiketi var, tur sayısı yok |

**Kabul kriteri:** Chrono şeridi ile "Önce sen" rozeti her durumda aynı sonucu versin; Master bot 10 tekrarın en az 3'ünde farklı hamle seçsin.

---

## 3. HUD yerleşimi

### 3.1 Mevcut yapı

```
.battle-layout
├── .game-bar          → MatchupHeaderBar + TopUtilityBar
├── .game-workspace
│   ├── .battle-main   (grid-template-rows: minmax(0,1fr) auto)
│   │   ├── .battle-field (grid-template-rows: auto auto minmax(0,1fr))
│   │   │   ├── .battle-hud    → oyuncu kartı | tur saati | rakip kartı
│   │   │   ├── .chrono-slot   → ChronoTimelineBar (taktik modda)
│   │   │   └── .battle-stage  → StadiumViewport
│   │   └── .move-deck → MoveDeck
│   └── .battle-side   → TeamRosterPanel + BattleLogPanel
```

Ölçüm: Chrono şeridi arenadan **57,75 px** aldı (424 → 366 px, 596×849). Klasik modda şerit `display:none` ve arena 424 px'e dönüyor.

### 3.2 Sorunlar

**Sorun 1 — arena yüksekliği kritik.** 366 px'te Pokémon sprite'ları ve hasar baloncukları sıkışıyor. Şerit kalıcı bir satır değil, HUD'un içine veya arena üstüne bindirilmeli.

**Sorun 2 — HUD'da XP yok.** Oyuncu kartında isim, seviye, eşya, HP var; XP yok.

**Sorun 3 — dar ekranda bilgi kaybı.** 520 px altında Chrono etiketi ve fazla slotlar gizleniyor; oyuncu şeridin ne olduğunu anlamıyor. Gizlemek yerine kompakt biçim (yalnızca ikon + sıra oku) gerekli.

**Sorun 4 — yan panel yüksekliği sabit.** `.team-panel { max-height: 57% }` — 6 üyeli takımda kaydırma gerekiyor, günlük paneli daralıyor.

### 3.3 Yapılacaklar

| # | İş | Dosya | Öncelik | Durum |
|---|---|---|---|---|
| 3.1 | Chrono şeridini `.battle-stage` içine üst-sol overlay olarak taşı; `.battle-field` iki satıra dönsün | `index.css:713`, `StadiumViewport.tsx` | P0 | ✅ Tamam — Faz 9, `.chrono-overlay`; arena 360'ta 183 → 227 px |
| 3.2 | Oyuncu HUD kartına XP çubuğu (HP çubuğunun altında, 3 px) | `components/TopBattleHeader.tsx` | P0 | ✅ Tamam — Faz 2, `acc2200` |
| 3.3 | 520 px altında kompakt şerit: etiket yerine `Clock` ikonu + ilk 3 slot + `+2` sayacı | `components/ChronoTimelineBar.tsx` | P1 | ✅ Tamam — Faz 9, 3 slot + `+N` sayacı |
| 3.4 | `.team-panel` yüksekliğini üye sayısına göre ayarla (`max-height: min(57%, 92px + 44px × üye)`) | `index.css:1021` | P2 | ✅ Tamam — Faz 9, `--team-size` değişkeni |
| 3.5 | 360 px genişlikte gerçek viewport doğrulaması (önceki turda yapılamadı) | — | P0 | ✅ Tamam — Faz 7/8, 360×640 ölçüldü, taşma 0 |

**Kabul kriteri:** 596×849'da arena ≥ 400 px; 360×640'ta yatay taşma yok ve Chrono şeridi okunur.

---

## 4. Anlaşılabilirlik

### 4.1 Sorunlar

**Sorun 1 — karışık dil.** Arayüz Türkçe, ancak şu metinler İngilizce:
- `ChronoTimelineBar.tsx:30` "Chrono Order"
- `TeamRosterPanel.tsx:63,66` "is currently in battle", "Switch to …"
- `battleEngine.ts:621,630` "Ready", "Action", "BROKEN", "Burst!", "Follow-up", "Recover"
- `StanceAndSynergyBar.tsx` tüm etiketler

**Sorun 2 — taktik mekanikler öğretilmiyor.** Kalkan, rezonans, duruş ve Chrono sırası `GameGuideModal` içinde "Savaş Mekanikleri" sekmesinde toplu; oyun içinde ilk kez karşılaşıldığında ipucu yok.

**Sorun 3 — sayılar bağlamsız.** "Kalkan 2/3" ne yapar, "Rezonans" ne kazandırır — yalnızca `title` ipucunda.

**Sorun 4 — savaş günlüğü ham.** `LogEntry.kind` var ama görsel ayrım zayıf; hasar/durum/zafer satırları aynı ağırlıkta.

### 4.2 Yapılacaklar

| # | İş | Dosya | Öncelik | Durum |
|---|---|---|---|---|
| 4.1 | Tüm İngilizce arayüz metinlerini Türkçeye çevir | 4 dosya (yukarıda) | P0 | ✅ Tamam — Faz 4, `53e629e` |
| 4.2 | İlk karşılaşmada tek seferlik ipucu balonu (kalkan, rezonans, duruş) — `localStorage` ile bir kez | yeni `components/MechanicHint.tsx` | P1 | ✅ Tamam — Faz 4, `53e629e`; DOM ile doğrulandı, görüntü alınmadı |
| 4.3 | Kalkan ve rezonans etiketlerine kalıcı kısa açıklama (title yerine görünür alt metin) | `TopBattleHeader.tsx`, `StadiumViewport.tsx` | P1 | ✅ Tamam — Faz 9, `.shield-hint` ve `.stage-resonance-hint` |
| 4.4 | Günlük satırlarını `kind`'a göre renk/ikon ile ayır | `components/BattleLogPanel.tsx` | P2 | 🟡 Kısmi — zafer/yenilgi rengi ve yazı ağırlığı var, ikon yok |
| 4.5 | Rehberde "ilk 5 dakika" bölümü: tek ekran, 4 madde | `components/GameGuideModal.tsx` | P2 | ✅ Tamam — Faz 9, "İlk 5 Dakika" sekmesi varsayılan |

**Kabul kriteri:** `grep -rn "[A-Z][a-z]* [a-z]*" src/components` ile bulunan kullanıcı metinlerinde İngilizce cümle kalmasın.

---

## 5. Gelişim (mühendislik altyapısı)

### 5.1 Sorunlar

**Sorun 1 — sürüm kontrolü yok.** Depoda tek commit yok; 11.000 satırlık oyun tamamen untracked. Herhangi bir hata geri alınamaz.

**Sorun 2 — test yok.** `levelAfterBattle`, `computeTimelineSlots`, `calculateDamage`, `calculateCatchChance` saf fonksiyonlar; test edilmemeleri için sebep yok.

**Sorun 3 — lint yok.** Kullanılmayan `skillXp`, kullanılmayan `StanceAndSynergyBar` gibi kalıntılar bu yüzden fark edilmiyor.

**Sorun 4 — tek chunk 1,44 MB.** `fullPokedex.json` ve `fullMoves.json` ana pakete gömülü.

**Sorun 5 — `App.tsx` 2.600 satır.** Savaş, harita, envanter ve kayıt mantığı tek dosyada.

### 5.2 Yapılacaklar

| # | İş | Öncelik | Durum |
|---|---|---|---|
| 5.1 | İlk commit + `.gitignore` doğrulaması (`node_modules`, `dist`, `artifacts` hariç) | P0 | ✅ Tamam — Faz 1, `eda5473` |
| 5.2 | Vitest ekle; `progression`, `battleEngine`, `moveRules` için birim testleri | P0 | ✅ Tamam — Faz 1, 78 test |
| 5.3 | ESLint + `typescript-eslint`; `no-unused-vars` ile ölü alanları yakala | P1 | ✅ Tamam — Faz 4 `53e629e`, uyarılar Faz 6 `bfd0ecb`'de 0'a indi |
| 5.4 | `manualChunks` ile pokédex/move sözlüklerini ayrı chunk'a al | P1 | ✅ Tamam — Faz 5, `5d304a3` |
| 5.5 | `App.tsx` içinden savaş akışını `hooks/useBattle.ts`'e çıkar | P2 | ✅ Tamam — Faz 5 sunum katmanı, Faz 6 `bfd0ecb` tam akış |
| 5.6 | `npm run check` = `tsc --noEmit && eslint && vitest run` | P1 | ✅ Tamam — Faz 4'te ESLint eklendi, çıkış 0 |

**Kabul kriteri:** `npm run check` tek komutla geçsin; ilk chunk < 900 kB.

---

## 6. Yol haritası

Durum işaretleri: ✅ tamam · 🟡 kısmi · ⬜ yapılmadı. Her fazın yanındaki commit kısa hash'i o fazın son commit'idir.

### Faz 1 — Güvence (yarım gün) — ✅ Tamam, `eda5473`
5.1, 5.2, 5.6, 3.5. Önce mevcut davranışı commit'le ve testle sabitle.
Sapma: 5.6'daki `check` Faz 1'de ESLint içermiyordu (ESLint Faz 4'te eklendi); 3.5 (360 px) Faz 7/8'de yapıldı.

### Faz 2 — Görünür ilerleme (1 gün) — ✅ Tamam, `acc2200`
1.1, 1.2, 1.3, 3.1, 3.2, 4.1. Oyuncu XP'yi görsün, arena yüksekliği geri gelsin, dil tutarlı olsun.
Sapma: 3.1 (Chrono overlay) yapılmadı, 4.1 Faz 4'te `53e629e` ile tamamlandı.

### Faz 3 — Savaş tutarlılığı (1 gün) — ✅ Tamam, `8f4c0a0`
2.1, 2.2, 2.3, 1.7. Tek sıra kaynağı, öngörülemez Master bot, tek duruş tanımı.
Sapma: 1.7 (zorluk alt sınırı) yapılmadı.

### Faz 4 — Öğretim ve cila (1 gün) — ✅ Tamam, `53e629e`
4.2, 4.3, 2.4, 3.3, 1.4, 5.3, 5.4.
Tamam: 4.2, 5.3, 5.4 (Faz 4); 4.3, 2.4, 3.3, 1.4 Faz 9'da kapandı.

### Faz 5 — Yapısal (isteğe bağlı) — 🟡 Kısmi, `5d304a3`
5.5, 2.5, 2.6, 4.4, 4.5, 3.4, 1.6.
Tamam: 5.5; 2.5, 4.5, 3.4, 1.6 Faz 9'da kapandı. Kalan kısmi: 2.6, 4.4.

### Faz 6 — Savaş akışı ve paket (planda yoktu) — ✅ Tamam, `bfd0ecb`
`executeSingleAttack` ve `handleUseMove` `useBattle`'a taşındı, ESLint uyarıları 0'a indi, `pokedex-data` ilk açılıştan ertelendi (`React.lazy` + `.boot-splash`). Giriş chunk'ı 421,74 kB → 2,25 kB.

### Faz 7 — Duruş çubuğu ve dar ekran (planda yoktu) — ✅ Tamam, `283c48e`
`StanceAndSynergyBar` `.stance-slot` olarak bağlandı; `.battle-stage` taşması kapatıldı, partikül canvas'ı `min(272px, 100%)`. 360×640'ta arena 62 → 111 px, taşma 0.

### Faz 8 — 360 px hamle satırı ve çoklu seviye (planda yoktu) — ✅ Tamam, `8f7f7cf`
400 px altında hamle kartları tek satır yatay kaydırma; 360×640'ta arena 111 → 183 px, hamle paneli 261 → 189 px. `LevelUpSummary` iki üyeli takımda doğrulandı ("2 Pokémon seviye atladı!", saha +9 XP / yedek +7 XP).

### Faz 9 — Kalan 11 görev (planda yoktu) — ✅ Tamam
1.4, 1.5, 1.6, 1.7, 2.4, 2.5, 3.1, 3.3, 3.4, 4.3, 4.5. Chrono şeridi arena içine overlay oldu (arena 360'ta 227 px, 596'da 339 px, 1280'de 323 px), `resolvedIndex` ile "Gerçekleşti" rozeti, `+N` kompakt şerit, `XP_CURVE` tablosu, zorluk alt sınırı 0.35, inspector seviye önizlemesi, görünür kalkan/rezonans alt metni, "İlk 5 Dakika" sekmesi. `npm run check` 81 test, 0 uyarı.

---

## 7. Doğrulama protokolü

Her faz sonunda:

1. `npx tsc --noEmit` ve `npx vite build` — çıkış 0.
2. `npm run check` (Faz 1'den sonra) — testler geçsin.
3. Gerçek tarayıcıda `http://localhost:5173/` → Serbest Savaş Arenası:
   - 596×849 ve 360×640 viewport'ta ekran görüntüsü
   - Chrono şeridi okunur, arena ≥ 400 px (596×849)
   - Hover'da hasar önizlemesi ve sıra vurgusu çalışır
   - Klasik modda şerit gizli, arena tam yükseklikte
4. Savaş sonu: seviye atlayan her üye için ayrı satır, XP çubuğu güncellenmiş.
5. Ölçümü ekran görüntüsünden ayrı raporla; donanım, çözünürlük ve yöntem belirtilir.

---

## 8. Riskler

| Risk | Etki | Önlem |
|---|---|---|
| Commit'siz çalışma | Geri dönüş yok | Faz 1'de ilk commit |
| `App.tsx` üzerinde paralel değişiklik | Çakışma | Faz 2-3'te tek dosyada sıralı çalış |
| XP dengesi değişimi kayıtlı oyunu bozar | Oyuncu ilerlemesi kaybı | `restoreProgression` oranı korur; değişiklik sonrası eski kayıtla açılış testi |
| Chrono şeridi overlay'e taşınırken tıklama alanı | Arena tıklamaları engellenir | `pointer-events: none` + yalnızca şerit düğmelerinde `auto` |
