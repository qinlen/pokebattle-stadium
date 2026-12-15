# Kalkan ekonomisi ve savaş sonrası kalıcılık

**Geliştirme planı · 3 faz · 9 özellik · taslak**

Bu taslaktaki yeni süreler, oranlar ve sınırlar ilk oynanış testi için öneridir. Mevcut oyun değerleri ayrıca belirtilmiştir.

Plan 4 kalkanı kırılabilir bir kaynak yaptı: kalkan sıfıra indiğinde hedef iki tur boyunca %35 fazla hasar alıyor, hızı %35 düşüyor ve tur sonunda kalkan yenileniyor. Bugün bu kaynak savaş bitince kayboluyor, kırılma geçmişi hiçbir yerde durmuyor ve oyuncu hangi hamlesinin kalkan kıracağını ancak deneyerek öğreniyor. Plan 5 bu üç boşluğu kapatıyor.

**Tasarım hedefi** oyuncunun kalkanı bir tur kaynağı olarak planlayabilmesi: hangi hamlenin kaç kalkan puanı kırdığını önceden görmek, kırılma penceresini bilinçli kullanmak ve savaş sonrası durumun bedelini bilmek.

| Faz | Birlikte teslim edilecek özellikler | Oyuncunun vereceği karar | Sonraki fazın kullanacağı çıktı |
| --- | --- | --- | --- |
| 1 · Kalkanı oku | Kırma rozetleri ve önizleme, kırılma penceresi göstergesi, duruş sinerjisi | Kalkanı şimdi mi kırmak, yoksa hasarı mı biriktirmek | Doğrulanmış kırma puanı, pencere sayacı, duruş katkısı |
| 2 · Savaş sonrası | Kalkan ve PP kalıcılığı, birey kartında kırılma geçmişi, yenilgi sonrası dönüş | İyileştirmeye para harcamak veya kırık kalkanla devam etmek | Kayıtlı savaş sonu durumu, birey başına kırılma sayısı |
| 3 · Bölge ustası | İki kalkanlı usta, dev ve Ayna birleşik karşılaşma, sezon özeti | Ustayı kalkan fazlarına göre mi yoksa tek vuruşa mı oynamak | Bölge başına kapanmış ustalık kaydı |

**İlk oynanabilir örnek** Obsidian Crystal Mines'ta Steelix ustası. Faz 1'de aynı savaşta kırma rozetleri ve pencere sayacı okunur. Faz 2'de savaş sonrası kalkan durumu kayda geçer ve iyileştirme bedeli görünür. Faz 3'te usta ikinci kalkanını açar. Aynı kurallar diğer beş bölgede doğrulanmadan ilgili faz tamamlanmaz.

## Ortak kurallar

### Kalkan durumu ve kayıt

- Kalkan tek kaynak olarak `PokemonInstance.shield` / `maxShield` üzerinde kalır. Kırılma sayacı `brokenTurns`, kırılma puanı hesabı `applyShieldDamage` üzerinden yürür. Yeni bir kalkan alanı türetmeyin.
- Kırma puanı `effectiveness >= 2` için 2, `effectiveness >= 1 && power >= 80` için 1, R3 için +1, tepkime için `extraShieldBreak` kadardır. Bu değerler `battleEngine.ts` içinde tek yerde kalır; arayüz yalnız okur.
- Savaş sonu durumu `pokebattle_rpg_save_v3` içindeki takım bireylerine yazılır: `shield`, `brokenTurns`, kalan PP. Piksel, DOM, zamanlayıcı ve parçacık kaydetmeyin.
- Eski kayıtta `shield` alanı yoksa birey `maxShield` ile başlar. Geçersiz tek bir değer (negatif, `maxShield` üstü) o bireyi `maxShield`'a çeker, diğer bireyleri etkilemez.
- Kırılma geçmişi birey başına sayaç olarak tutulur (`shieldBreaks`). Yakalama, evrim ve `restoreProgression` bu sayacı korur; yeni bireyde sıfırdır.

### Tek giriş, tek sonuç

1. Kırma rozeti ve önizleme yalnız `tacticalMode` açıkken ve hedefin kalkanı `> 0` iken gösterilir. Kalkan kapalıyken rozet çizilmez, önizleme `0` döner.
2. Önizleme ile gerçek sonuç aynı `applyShieldDamage` çağrısından türetilir. İki ayrı hesap yazmayın; fark çıkarsa tek kaynağı düzeltin.
3. Kırılma penceresi sayacı `brokenTurns` değerini okur, kendi sayacını tutmaz. Pencere kapanınca gösterge kaybolur ve kalkan `maxShield`'a döner.
4. Savaş sonu yazımı tek kayıt görüntüsünden yapılır. Yakalama, bayılma, yenilgi ve geri çekilme birbirini dışlar; aynı `encounterId` için iki kez yazılmaz.
5. Yenilgi sonrası dönüşte kalkan `maxShield`'a çekilir, `brokenTurns` sıfırlanır, PP korunur. Bu kural iyileştirme merkezinde de aynı şekilde uygulanır.
6. `BattleReplay` ve savaş günlüğü yalnız gerçekleşmiş olayları okur; kırılma rozeti veya pencere göstergesi oyun durumunu değiştiremez.

## Faz 1 · Kalkanı oku

### 1.1 Kırma rozetleri ve önizleme

**Oynanış.** Hamle kartında küçük bir kalkan rozeti, o hamlenin kaç kalkan puanı kıracağını yazar. Hedefin kalkanı rozetle aynı hizada gösterilir. Oyuncu iki hamle arasında "hangisi kalkanı bitirir" sorusunu denemeden yanıtlar.

| Görsel işaret | Nerede ve nasıl çizilir | Davranış ve karşılığı |
| --- | --- | --- |
| Kalkan rozeti `×2` | Hamle kartının sağ üst köşesinde, kart rengiyle uyumlu küçük kalkan | Hamle iki kalkan puanı kırar. Süper etkili vuruşlarda görünür. |
| Kalkan rozeti `×1` | Aynı konum, tek çentikli kalkan | Güçlü ama normal etkili vuruş. R3 ve tepkime ile artabilir. |
| Rozet yok | Kart çizilmez, yer boş bırakılmaz | Hamle kalkan kırmıyor. Durum hamleleri ve düşük güçlü vuruşlar. |
| Kırılma uyarısı | Rozetin yanında ince çizgi ve `kırar` etiketi | Kırma puanı kalan kalkana eşit veya büyük. Yalnız bu durumda çizilir. |

**Kurallar**

- Rozet değeri `applyShieldDamage(hedef.shield, hamle.shieldDamage, bonus).shield` farkından türetilir; `overflow` varsa `kırar` etiketi eklenir.
- Zırh bonusu yalnız dev parça hedefinde ve açık zırhla geçerlidir. Rozet bonusu ayrı sayı olarak göstermez, toplam puana katar.
- Iska, bağışıklık ve tur sonu hasarı rozeti değiştirmez; önizleme `0` döner.
- Rozet ekran okuyucu için `aria-label` taşır: "Bu hamle 2 kalkan puanı kırar".

**Kabul.** Aynı savaşta üç rozet durumu (×2, ×1, yok) ve bir `kırar` etiketi canlı okunur. Önizleme ile gerçek `shieldDelta` birebir eşleşir.

### 1.2 Kırılma penceresi göstergesi

**Oynanış.** Kalkan kırıldığında başlıkta kalan pencere turu ve iki etki yazar: alınan hasar %35 artar, hız %35 azalır. Sayaç tur sonunda bir azalır, pencere kapanınca kalkan yenilenir.

| Görsel işaret | Nerede ve nasıl çizilir | Davranış ve karşılığı |
| --- | --- | --- |
| `Kalkan kırık · 1 tur` | Başlıkta kalkan sayacının yerinde, kırık kalkan simgesiyle | Pencere açık. Hasar ve hız etkisi aynı satırda yazılır. |
| Pencere kapanışı | Sayaç kaybolur, kalkan `maxShield` olarak dolar | Tur sonu yenilenmesi. Ek bildirim çizilmez. |
| Kırılma anı | 900 ms süren banner ve arena sarsıntısı | Mevcut davranış korunur. Banner pencere sayacını değiştirmez. |

**Kurallar**

- Gösterge `brokenTurns` değerini okur, kendi sayacını tutmaz. `data-broken-turns` ve `data-break-peak` mevcut kancalar olarak kalır.
- `breakPeak` yalnız kırılmanın olduğu turu işaretler; sonraki turda sıfırlanır. Pencere göstergesi bu değere bağlanmaz.
- Pencere açıkken ikinci kez kırılma tetiklenmez; kalkan zaten `0`.
- Pencere kapanışı ile kalkan yenilenmesi aynı tur sonu adımında olur; arada kalkan `0` ve `brokenTurns 0` durumu görünmez.

**Kabul.** Kırılma turunda `brokenTurns=1` ve `breakPeak=2`, sonraki turda `brokenTurns=0`, `breakPeak=0`, kalkan `maxShield` okunur. Ara durum hiç gözlenmez.

### 1.3 Duruş sinerjisi

**Oynanış.** Savunma duruşu seçiliyken takımın kalkanı doluysa, yenileme boşa gitmez: sıradaki takım arkadaşına bir kalkan puanı aktarılır. Oyuncu kalkanı boşa harcamamak için duruşu zamanlar.

| Görsel işaret | Nerede ve nasıl çizilir | Davranış ve karşılığı |
| --- | --- | --- |
| `+1 Kalkan` | Aktif bireyin üzerinde yüzen yazı | Mevcut davranış. Kalkan `maxShield` altındayken çalışır. |
| `Kalkan aktarıldı` | Duruş çubuğunda kısa satır, takım listesinde hedef vurgusu | Aktif bireyin kalkanı dolu, yedekte kalkanı eksik birey var. |
| Aktarım yok | Ek metin çizilmez | Yedekte eksik kalkanlı birey yok veya takım tek kişi. |

**Kurallar**

- Aktarım yalnız `stance === 'guard'`, aktif kalkan `maxShield` ve yedekte `shield < maxShield` birey varken olur. Tur başına en fazla bir puan.
- Aktarılan puan hedefin `maxShield` sınırını aşmaz; fazlalık düşer ve günlüğe yazılmaz.
- Baygın bireye aktarım yapılmaz. Sıra takım dizisindeki ilk uygun bireydir.
- Kırık kalkanlı birey aktarım hedefi olabilir; kırılma sayacı aktarımdan etkilenmez.

**Kabul.** Kalkanı dolu aktif birey ve eksik kalkanlı yedekle duruş seçildiğinde yedeğin kalkanı bir artar, aktif bireyin kalkanı değişmez. Tek kişilik takımda aktarım olmaz.

## Faz 2 · Savaş sonrası

### 2.1 Kalkan ve PP kalıcılığı

**Oynanış.** Savaş bitince kalkan ve PP durumu kayda geçer. Haritada kalkanı eksik bireyle dolaşmak risklidir; iyileştirme merkezi kalkanı da doldurur ve bedeli görünür.

| Görsel işaret | Nerede ve nasıl çizilir | Davranış ve karşılığı |
| --- | --- | --- |
| Takım kartında kalkan çentiği | Birey satırında HP çubuğunun altında üç çentik | Kayıtlı kalkan durumu. Eksik çentik boş çizilir. |
| İyileştirme satırı | Merkez menüsünde `Kalkan yenileme · 120 altın` | Bedel, eksik kalkan puanı başına hesaplanır. |
| Yetersiz altın | Satır devre dışı, sebep tek satır | Altın bedeli karşılamıyor. |

**Kurallar**

- Savaş sonu yazımı `shield`, `brokenTurns` ve kalan PP alanlarını tek kayıt görüntüsünde günceller. Bekleyen otomatik kayıt bu görüntüyü ezmez.
- İyileştirme kalkanı `maxShield`'a çeker, `brokenTurns` sıfırlar, PP'yi doldurur. Bedel eksik puan × 40 altın, en az 120 altın.
- Eski kayıtta eksik alan `maxShield` ile başlar; geçersiz değer o bireyi düzeltir.
- Yenilgi sonrası dönüş kalkanı bedelsiz doldurur; bu kural iyileştirme bedelini atlar.

**Kabul.** Savaş sonrası kayıt yeniden yüklendiğinde kalkan ve PP aynı kalır. İyileştirme sonrası kalkan `maxShield`, `brokenTurns 0`, altın bedel kadar azalmış olur.

### 2.2 Birey kartında kırılma geçmişi

**Oynanış.** Bireyin inceleme kartında kaç kez kalkanının kırıldığı yazar. Kırılma sayısı bireyin geçmişini anlatır, savaş gücünü değiştirmez.

| Görsel işaret | Nerede ve nasıl çizilir | Davranış ve karşılığı |
| --- | --- | --- |
| `Kalkan kırılması · 4` | İnceleme kartında IV satırının altında | Birey dört kez kalkanını kaybetmiş. |
| `Hiç kırılmadı` | Aynı satır, nötr renk | Sayaç sıfır. |
| Sayaç yok | Satır çizilmez | Eski kayıtta alan yok ve birey hiç kırılmamış. |

**Kurallar**

- Sayaç `shieldBreaks` alanında tutulur, kırılma anında bir artar. Yakalama, evrim ve `restoreProgression` sayacı korur.
- Sayaç hiçbir hasar, hız veya yakalama hesabına girmez. Yalnız okunur.
- Eski kayıtta alan yoksa `0` kabul edilir ve kayda yazılmaz; ilk kırılmada oluşur.

**Kabul.** İki kırılma sonrası kartta `2` okunur, kayıt yeniden yüklendiğinde değişmez, evrim sonrası korunur.

### 2.3 Yenilgi sonrası dönüş

**Oynanış.** Takım bayıldığında oyuncu son iyileştirme noktasına döner. Kalkan dolu, PP dolu, altın cezası sabit ve tek seferliktir.

| Görsel işaret | Nerede ve nasıl çizilir | Davranış ve karşılığı |
| --- | --- | --- |
| Dönüş banner'ı | Haritada üst şeritte tek satır | Yenilgi sonrası dönüş. Ceza tutarı yazılır. |
| Kalkan dolu | Takım kartında üç çentik dolu | Dönüş kuralı uygulandı. |
| Ceza yok | Banner çizilmez | Serbest arena yenilgisi dünya durumunu değiştirmez. |

**Kurallar**

- Dönüş yalnız dünya savaşı yenilgisinde uygulanır. Serbest arena ve seri mücadele dünya durumunu değiştirmez.
- Ceza sabittir ve kayıtlı altının %10'u ile sınırlıdır; altın sıfırın altına inmez.
- Dönüş tek kayıt görüntüsünde yazılır; aynı yenilgi iki kez ceza kesmez.

**Kabul.** Yenilgi sonrası kalkan `maxShield`, PP dolu, altın en fazla %10 azalmış okunur. Aynı kayıt yeniden yüklendiğinde ceza tekrarlanmaz.

## Faz 3 · Bölge ustası

### 3.1 İki kalkanlı usta

**Oynanış.** Bölge ustası iki kalkanla başlar. İlk kalkan kırıldığında kısa bir ara verir, ikinci kalkanı açar. Oyuncu kırma puanını iki faza bölmeyi öğrenir.

| Görsel işaret | Nerede ve nasıl çizilir | Davranış ve karşılığı |
| --- | --- | --- |
| İki kalkan çentiği | Başlıkta usta adının yanında | Usta iki fazlı. İlk faz açık. |
| Faz geçişi | 900 ms banner ve tek satır günlük | İlk kalkan kırıldı, ikinci açıldı. |
| İkinci kırılma | Pencere göstergesi normal kuralla | Usta kırılgan. Ek hasar ve hız cezası uygulanır. |

**Kurallar**

- Usta `maxShield = 2` ile başlar; faz geçişinde kalkan `1`'e dolar ve `brokenTurns` sıfırlanır. İkinci fazda normal kırılma kuralı geçerlidir.
- Faz geçişi tur tüketmez, oyuncunun hamlesini kesmez. Aynı turda iki kırılma olmaz.
- Usta olmayan rakipler tek kalkanla kalır.

**Kabul.** Usta savaşında kalkan `2 → 1` faz geçişi, ardından `1 → 0` kırılma okunur. Faz geçişinde tur sayısı değişmez.

### 3.2 Dev ve Ayna birleşik karşılaşma

**Oynanış.** Bir bölgede devasa Pokémon aynı zamanda Ayna hamlesi öğretir. Oyuncu parçayı hedeflerken rakibin kopyalayacağı hamleyi de seçer.

| Görsel işaret | Nerede ve nasıl çizilir | Davranış ve karşılığı |
| --- | --- | --- |
| Parça düğmeleri ve Ayna penceresi | Aynı savaşta iki ayrı gösterge | Dev parça hedefi ve kopyalama penceresi birlikte açık. |
| Kopya sonrası parça | Parça durumu korunur, günlük tek satır | Ayna hamleyi kopyaladı, parça ilerlemesi değişmedi. |
| Parça sonrası kopya | Pencere sayacı korunur | Parça ilerledi, kopyalama penceresi aynı turda kapandı. |

**Kurallar**

- Parça ilerlemesi ve Ayna penceresi ayrı sayaçlardır; biri diğerini sıfırlamaz. Aynı turda ikisi de ilerleyebilir.
- Zırh bonusu yalnız parça hesabına girer, kopyalama kararına girmez.
- Yakalamada parça sayaçları silinir, öğrenilen hamle bireyde kalır.

**Kabul.** Aynı savaşta parça `armorHits=2` ve Ayna `copied` aynı turda okunur; ikisi de diğerinin sayacını değiştirmez.

### 3.3 Sezon özeti

**Oynanış.** Bölge ustası yenildiğinde kısa bir özet ekranı açılır: kırılan kalkan sayısı, kopyalanan hamle, kırılan parça, toplanan iz. Oyuncu ne yaptığını tek ekranda görür.

| Görsel işaret | Nerede ve nasıl çizilir | Davranış ve karşılığı |
| --- | --- | --- |
| Dört satırlık özet | Savaş sonrası kart, her satırda tek sayı | Bölge kapanışı. Sayılar kayıttan okunur. |
| Sıfır satırı | Satır soluk, `0` yazar | O bölgede o etkinlik olmadı. |
| Kapanış düğmesi | Kart altında tek düğme | Özet kapanır, haritaya dönülür. |

**Kurallar**

- Özet yalnız bölge ustası ilk kez yenildiğinde açılır; tekrar savaşlarda çizilmez.
- Sayılar kayıtlı sayaçlardan okunur, yeni sayaç üretilmez. Özet açmak oyun durumunu değiştirmez.
- Özet kapanmadan harita girdisi kabul edilmez; klavye ve dokunma aynı kapıdan geçer.

**Kabul.** İlk usta yenilgisinde dört sayı okunur, ikinci savaşta özet açılmaz, kapatma sonrası harita girdisi çalışır.

## Uygulama durumu · 16 Aralık 2026

| # | Özellik | Durum | Kanıt |
| --- | --- | --- | --- |
| 1.1 | Kırma rozetleri ve önizleme | ⬜ | — |
| 1.2 | Kırılma penceresi göstergesi | ⬜ | — |
| 1.3 | Duruş sinerjisi | ⬜ | — |
| 2.1 | Kalkan ve PP kalıcılığı | ⬜ | — |
| 2.2 | Birey kartında kırılma geçmişi | ⬜ | — |
| 2.3 | Yenilgi sonrası dönüş | ⬜ | — |
| 3.1 | İki kalkanlı usta | ⬜ | — |
| 3.2 | Dev ve Ayna birleşik karşılaşma | ⬜ | — |
| 3.3 | Sezon özeti | ⬜ | — |

Bu dosya taslaktır: dokuz özelliğin hiçbiri uygulanmadı, hiçbiri canlı doğrulanmadı. Plan 4 kapanışı için bkz. `IMPROVEMENT_PLAN_4.md` (9/9 ✅, 330 test / 26 dosya).

Plan 4'ten devralınan açık madde: gerçek hasar sonrası duruş yenilenmesi ölçülemedi. Obsidian, Crimson ve Apex'te 8 tur boyunca rakip kalkanı düşürmedi; `shieldDamage` yalnız süper etkili vuruşta veya güç ≥ 80 hamlede > 0 olduğu için (`utils/battleEngine.ts:384`) bu bölgelerde tetiklenmedi. Apex'te savaş tur 1'de bitti. Yapay `?qaShield=1` ile ölçülen yenilenme (1 → 2, `cappedAtMax=true`) geçerli; gerçek hasar yolu 1.3 duruş sinerjisi ile birlikte ölçülmeli.

Açık kalan: 9/9.
