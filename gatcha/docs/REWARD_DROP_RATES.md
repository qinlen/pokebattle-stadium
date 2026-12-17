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
| Eğitmen (ilk zafer) | `npc.rewardGold` (haritada 180–1350) | 0 | 0 | 0 | — |
| Bölge patronu (ilk zafer) | `npc.rewardGold` (650 / 950 / 1350 ...) | 1 | 1 | 1 | 1 |
| Rövanş | ilk ödülün %15'i | 0 | 0 | 0 | — |
| Yakalama ile biten savaş | 0 | 0 | 0 | 0 | — |

Rövanş çarpanı `trainerGold` içinde %15; rozet ödülü `trainerRewards` içinde 1 parça + 1 kristal; Master Ball yalnız patronun ilk zaferinde 1 adet verilir (`rewardMasterball`).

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

## 5. XP

`levelAfterBattle` toplamı: `Σ (22 + 4.5 × rakip seviyesi) × tür değeri × zorluk`

| Çarpan | Değer |
|---|---|
| Vahşi | 1.00 |
| Eğitmen | 1.30 |
| Patron | 1.65 |
| Yakalayarak bitirme | ×0.50 |
| Rövanş | ×0.55 |
| Yedek üye payı | 0.75 (3 rozetten sonra 1.00) |

## 6. Eşya drop'u

Oyunda savaş sonrası rastgele eşya drop'u **yoktur**. Eşyalar yalnız şu yollardan gelir:

| Eşya | Kaynak | Fiyat |
|---|---|---|
| Poké Ball | Mağaza | 150 G |
| Great Ball | Mağaza | 400 G |
| Ultra Ball | Mağaza | 900 G |
| Master Ball | Bölge patronunun ilk zaferi (+1, mağazada yok) | — |
| Potion | Mağaza | 180 G |
| Super Potion | Mağaza | 450 G |
| Hyper Potion | Mağaza | 1000 G |
| Revive | Mağaza | 900 G |
| Beceri Parçası | Mağaza · patron rozeti (+1) | 750 G |
| Evrim Kristali | Mağaza · patron rozeti (+1) | 2200 G |

Bu yüzden "drop oranı" tablosu yalnız yakalama ve karşılaşma olasılıklarını kapsar; eşya için oran değil sabit kaynak geçerlidir.
