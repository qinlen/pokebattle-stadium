# Ödül ve Drop Oranları

Bu tablolar koddaki gerçek formüllerden üretildi. Kaynaklar: `src/utils/progression.ts` (altın, XP, eğitmen ödülleri), `src/utils/battleEngine.ts` (`calculateCatchChance`), `src/data/encounters.ts` (karşılaşma kademeleri, shiny), `src/data/shop.ts` (mağaza fiyatları).

## 1. Vahşi savaş altını

Formül: `round((8 + 1.4 × seviye) × kademe çarpanı × zorluk)`

- Kademe çarpanı: Yaygın 1.00 · Seyrek 1.15 · Nadir 1.40 · Destansı 1.75 · Efsanevi 2.20
- Zorluk çarpanı `difficulty(foe, own)` ile gelir ve en fazla 1'e çıkar; kendi seviyen yüksekse altın azalır.

| Kademe | Lv.5 | Lv.15 | Lv.30 | Lv.50 | Lv.80 |
|---|---|---|---|---|---|
| Yaygın | 15 | 29 | 50 | 78 | 120 |
| Seyrek | 17 | 33 | 57 | 90 | 138 |
| Nadir | 21 | 41 | 70 | 109 | 168 |
| Destansı | 26 | 51 | 88 | 137 | 210 |
| Efsanevi | 33 | 64 | 110 | 172 | 264 |

Değerler takım seviyesi = rakip seviyesi varsayımıyla ölçüldü (`artifacts/rates.json`).

## 2. Eğitmen ve rozet ödülleri

| Kaynak | Altın | Beceri Parçası | Evrim Kristali | Master Ball | Rozet |
|---|---|---|---|---|---|
| Eğitmen (ilk zafer) | `npc.rewardGold` (haritada 150–1750) | 0 | 0 | 0 | — |
| Bölge patronu (ilk zafer) | `npc.rewardGold` (520 / 750 / 1050 / 1380 / 1900 / 3500) | 1 | 1 | 1 | 1 |
| Rövanş | ilk ödülün %10'u | 0 | 0 | 0 | — |
| Yakalama ile biten savaş | 0 (+ Yeni Tür Keşfi bonusu) | 0 | 0 | 0 | — |

Rövanş çarpanı `trainerGold` içinde %10; rozet ödülü `trainerRewards` içinde 1 parça + 1 kristal; Master Ball yalnız patronun ilk zaferinde 1 adet verilir (`rewardMasterball`). Salon liderine meydan okumak için bölgede en az 3 normal eğitmen (Apex Sanctum'da 3/3 elit eğitmen) yenilmiş olmalıdır (`bossChallengeGate`).

## 3. Yakalama oranları

Formül: `clamp(5, 98, round((nadirlik × (0.55 + HP faktörü) × top çarpanı + durum + kalkan) × 100))`

- HP faktörü: `1 − (mevcut HP / maks HP) × 0.65`
- Durum bonusu: +0.15 · Kalkan kırılması: +0.25
- Top çarpanı: Poké Ball 1.0 · Great Ball 1.6 · Ultra Ball 2.3 · Master Ball %100 (satılmaz, yalnız ödül)

Tam HP'de:

| Kademe | Poké Ball | Great Ball | Ultra Ball | Master Ball |
|---|---|---|---|---|
| Yaygın | %54 | %86 | %98 | %100 |
| Seyrek | %45 | %72 | %98 | %100 |
| Nadir | %33 | %53 | %77 | %100 |
| Destansı | %23 | %36 | %52 | %100 |
| Efsanevi | %11 | %17 | %25 | %100 |

%5 HP'de:

| Kademe | Poké Ball | Great Ball | Ultra Ball |
|---|---|---|---|
| Yaygın | %91 | %98 | %98 |
| Seyrek | %76 | %98 | %98 |
| Nadir | %56 | %90 | %98 |
| Destansı | %38 | %61 | %87 |
| Efsanevi | %18 | %29 | %42 |

%5 HP + durum + kırık kalkan:

| Kademe | Poké Ball | Great Ball | Ultra Ball |
|---|---|---|---|
| Yaygın | %98 | %98 | %98 |
| Seyrek | %98 | %98 | %98 |
| Nadir | %96 | %98 | %98 |
| Destansı | %78 | %98 | %98 |
| Efsanevi | %58 | %69 | %82 |

Alt sınır %5, üst sınır %98'dir; Master Ball bu sınırların dışında %100 döner.

## 4. Karşılaşma kademesi ve shiny

| Kademe | Normal çayır | Tapınak |
|---|---|---|
| Yaygın | %58 | %0 |
| Seyrek | %27 | %32 |
| Nadir | %12 | %48 |
| Destansı | %2.8 | %18 |
| Efsanevi | %0.2 | %2 |

Shiny oranı: **1/4096** (`SHINY_ODDS`). Shiny zorlanmadıkça her karşılaşmada bağımsız çekilir.

## 5. XP, Eğri ve Rozet Seviye Eşiği (`v0.36`)

- **XP eğrisi (`XP_CURVE`):** `round(55 + 14 × L + 0.65 × L² + 0.012 × L³)` (Lv.5 = 143, Lv.20 = 691, Lv.50 = 3.880, Lv.60 = 5.827, Lv.90 = 15.328, Lv.100 = 0).
- **Zorluk çarpanı (`difficulty`):** Rakip düşükse alt sınır `%8` (`0.78^max(0, fark-2)`).

`levelAfterBattle` toplamı: `Σ (22 + 4.5 × rakip seviyesi) × tür değeri × zorluk`

| Çarpan | Değer |
|---|---|
| Vahşi | 1.00 |
| Eğitmen | 1.25 |
| Patron | 1.60 |
| Yakalayarak bitirme (yeni tür / bilinen tür) | ×1.00 / ×0.50 |
| Temiz zafer (uygun seviye, kayıpsız) | ×1.15 (+%10 altın) |
| Galibiyet serisi (3+ / 5+ / 8+) | ×1.05 / ×1.10 / ×1.15 (+%10 altın @8+) |
| Rövanş | ×0.35 |
| Yedek üye payı | 0.45 (3 rozetten sonra 0.65) |

### Rozet Seviye Eşiği (Yumuşak Tavan / `softLevelCapForBadges`)

| Rozet | 0 | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|---|
| Eşik | Lv.14 | Lv.22 | Lv.32 | Lv.44 | Lv.56 | Lv.74 | Lv.100 |

Eşiğe ulaşan veya üstündeki Pokémon savaşlarda **`%15` XP** alır; XP Şekerleri eşiği aşamaz. Eski kayıtlardaki üst seviye Pokémon'ların seviyesi düşürülmez.

### Yenilgi cezası (`defeatPenalty`, `recoverAfterDefeat`)

- Altın cezası: `%8` (asgari `30 G`, bölge tavanı `250 / 450 / 750 / 1.100 / 1.500 / 2.000 G`).
- HP/PP kampta dolar; kırık kalkanlar bedavaya tamir edilmez (en fazla 1 temel kalkan korunur).
- Galibiyet serisi sıfırlanır.

### Çağırma (Gacha) ekonomisi (`v0.36`)

- Altın çağrısı: **`1.800 G`** (10'lu paket: **`16.500 G`**).
- Kader İpliği (Pity): **`60`** (eski kayıtlarda `60+` pity değeri `59`'a korunur; sonraki çekiliş garanti olur).
- Parça birleştirme: **`15 Çağırma Parçası = 1 Özel Çağırma Küresi`**.
- Havuz kademesi: `0 Rozet` Yaygın–Nadir (BST ≤ 480) · `1 Rozet` +Destansı (BST ≤ 550) · `2–3 Rozet` +Bölgesel Efsaneviler (BST ≤ 600) · `4+ Rozet` Tam Havuz.

## 6. Savaş sonrası ilerleme tabanlı eşya ganimeti (`src/utils/battleReceipt.ts`)

Savaş sonrası eşya ganimetleri tek zarla `getBattleDropTable(context, { regionOrder, attackerLevel, foeLevel })` üzerinden belirlenir. Erken haritalarda aşırı güçlenmeyi önlemek için üst kademe eşyalar bölge sırasına (1 → 6) göre kademeli açılır ve kilitli payın bir kısmı bölgeye uygun alt kademeye aktarılır:

| Bölge | Açılan / Ölçeklenen Eşyalar |
|---|---|
| Bölge 1 | Yalnızca `Poké Ball`, `Potion`, `Küçük XP Şekeri` (`×0,4`), `Çağırma Parçası` (`×0,7`), `Altın Kesesi`. Üst kademe eşyalar kilitlidir. |
| Bölge 2 | `Great Ball`, `Super Potion`, `Revive`, `Orta XP Şekeri` (`×0,35`), `Büyük Altın Kesesi` açılır. |
| Bölge 3 | `Ultra Ball`, `Hyper Potion`, `Seviye Şekeri` (`×0,4`), `Özel Çağırma Küresi` (`×0,4`), `Altın Hazinesi` açılır. |
| Bölge 4–5 | Tüm kademeler açıktır; üst kademe çarpanları kademeli olarak `%70 → %90` seviyesine yükselir. |
| Bölge 6 | Referans tam tablo (`BATTLE_DROP_TABLE`): vahşi `%47`, sunak `%67`, eğitmen `%83`, salon lideri `%100`. |

> **Not:** Salon liderleri (`boss`) kendi bölge havuzları içinde normalize edilir; **ilk zaferde** uygun seviyede her bölgede `%100` bölgeye uygun ganimet verir. **Rövanş savaşlarında** (`rematch: true`) tüm ganimet oranları **`%35`**'e düşer ve `Seviye Şekeri (xpCandyL)` ile `Özel Çağırma Küresi (summonOrb)` düşmez. **Apex Kulesi** 4 rozetle açılır ve son oyun içeriği olarak Bölge 6 havuzunu kullanır.

### Seviye farkı çarpanı (`dropLevelGapMultiplier`)

Savaşa katılan (veya son vuruşta aktif olan) oyuncu Pokémon'ları arasından **en yüksek seviye** ile yenilen/yakalanan rakip takımın **en yüksek seviyesi** karşılaştırılır. Yedekte hiç sahaya çıkmayan Pokémon'lar cezaya yol açmaz:

| Seviye farkı (`oyuncu − rakip`) | Genel drop çarpanı |
|---|---|
| `≤ 3` | `%100` |
| `4–6` | `%75` |
| `7–9` | `%50` |
| `10–13` | `%25` |
| `≥ 14` | `%10` |

### Sabit eşya kaynakları ve mağaza

| Eşya | Kaynak | Fiyat | Açılma |
|---|---|---|---|
| Poké Ball | Mağaza · ganimet | 150 G | 0 Rozet |
| Great Ball | Mağaza · Bölge 2+ ganimet | 400 G | 1 Rozet |
| Ultra Ball | Mağaza · Bölge 3+ ganimet | 900 G | 2 Rozet |
| Master Ball | Bölge patronunun ilk zaferi (+1, mağazada yok) | — | — |
| Potion | Mağaza · ganimet | 180 G | 0 Rozet |
| Super Potion | Mağaza · Bölge 2+ ganimet | 450 G | 1 Rozet |
| Hyper Potion | Mağaza · Bölge 3+ ganimet | 1000 G | 3 Rozet |
| Revive | Mağaza · Bölge 2+ ganimet | 900 G | 1 Rozet |
| Beceri Parçası | Mağaza · patron rozeti (+1) | 900 G | 2 Rozet |
| Evrim Kristali | Mağaza · patron rozeti (+1) | 3200 G | 3 Rozet |
| Küçük XP Şekeri (200 XP) | Mağaza · ganimet | 450 G | 0 Rozet |
| Orta XP Şekeri (900 XP) | Mağaza · Bölge 2+ ganimet | 1600 G | 2 Rozet |
| Seviye Şekeri (+1 Lv.) | Mağaza · Bölge 3+ ganimet | 4500 G | 4 Rozet |
