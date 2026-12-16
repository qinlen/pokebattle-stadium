# Canlı dünya ve iz bırakan savaşlar

**Geliştirme planı · 3 faz · 9 özellik**

Bu taslaktaki yeni süreler, oranlar ve sınırlar ilk oynanış testi için öneridir. Mevcut oyun değerleri ayrıca belirtilmiştir.

Azure kıyısında takipçin birden duruyor. Suda, ucunda iki halka olan tanıdık bir gölge var. Dün toptan kurtulan bireyi bu kez yürüyerek takip ediyorsun. Savaşta suyun üzerinde elektrik dolaşınca kıyıda da bir iz kalıyor. Sonraki avını nerede yapacağını, az önce nasıl savaştığın belirliyor.

**Tasarım hedefi** oyuncunun çevreyi okuyup yaklaşımını, hamlesini ve yakalama anını seçebilmesi. Her önemli işaretin bir anlamı, bir karşılığı ve anlaşılır bir bitişi olacak. İlk kez gören oyuncu da ses kapalıyken ne yapabileceğini anlayabilmeli.

| Faz | Birlikte teslim edilecek özellikler | Oyuncunun vereceği karar | Sonraki fazın kullanacağı çıktı |
| --- | --- | --- | --- |
| 1 · İzini tanı | Canlı ekosistem ve iz sürme, bireysel görünümler, oyuncuyu hatırlayan vahşiler | Koşarak geçmek, yaklaşmak veya tanıdık bir bireyin peşine düşmek | Kalıcı birey kimliği, geçerli iz rotası, tek karşılaşma ve tek sonuç |
| 2 · Savaşın izi | Fiziksel savaş alanı, dünyada kalan etkiler, gelişen saldırı efektleri | Hangi tepkimeyi hazırlayacağına ve bölgede hangi türü arayacağına karar vermek | Doğrulanmış hamle sonucu, zemin etkisi, güvenli geçici geçiş, temas noktası |
| 3 · Sıra dışı karşılaşmalar | Nadir doğa olayları, Ayna Pokémon, devasa Pokémon | Olayı takip etmek, rakibe bir hamle öğretmek veya devin bir parçasını hedeflemek | Altı bölgenin her birinde başlangıcı ve sonucu okunabilen özel bir macera |

**İlk oynanabilir örnek** Azure Coral Coast’ta tek bir kıyı rotası. Her fazda aynı kıyıya dönülür. Önce bir bireyi tekrar tanımak, sonra oradaki av koşullarını değiştirmek, en son çekilen denizin açtığı karşılaşmayı tamamlamak sınanır. Aynı kurallar diğer beş bölgede de doğrulanmadan ilgili faz tamamlanmaz.

## Ortak kurallar

### Kimlik, zaman ve kayıt

- Türü `speciesId`, bireyi `uid`, tek karşılaşmayı `encounterId` tanımlar. Aynı türün iki bireyi farklıdır. Geri dönen birey eski `uid` ile yeni bir `encounterId` alır. İz, çevre etkisi ve doğa olayı kendi kaynak kimliğini taşır. Bunları animasyon kimliğiyle eşleştirmeyin.
- `dayNight.ts` ve `useDaylight` tek zaman kaynağı olarak kalır. Mevcut gündüz 06.00–18.00, gece 18.00–06.00, her biri 15 oynanan dakikadır. Şafak ve akşam renk geçişidir. Karşılaşma tablosunu `gameTimeAt(...).period` seçer.
- `cycleMs` 30 dakikada sarıldığı için uzun vadeli sürelerde toplam oynanan milisaniyeyi de saklayın. Eski kayıtta toplamı kayıtlı döngü konumundan başlatın. İki değer aynı ölçümden türesin. Gizli sekme ve kapalı oyun süre tüketmez. Sistem saatini ileri almak avı hızlandırmaz. Bir oyun günü 30 oynanan dakikadır.
- Ana kayıt `pokebattle_rpg_save_v3` içinde sürümlü ve isteğe bağlı bir dünya bölümü kullanın. Burada toplam süre, bölge başına adım sayacı, iz, hatırlanan birey, zemin etkileri, olay durumu ve yeniden oluşma sınırları tutulur. Takım ve PC’de görünüm ve öğrenilen hamleler bireyin üzerinde kalır. Piksel, DOM, ses, zamanlayıcı ve parçacık kaydetmeyin.
- Eski kayıtta eksik dünya bölümü boş başlar. Yüklemede tür, hamle, bölge, koordinat, süre, sahiplik ve sınırları doğrulayın. Geçersiz tek bir iz diğer bölgeleri silmez. Bilinmeyen ileri sürüm veya okunamayan ana kayıt üzerine yazılmaz. Mevcut yedek, dışa aktarma, içe aktarma, geri yükleme ve yeni macera yolları aynı veriyi birlikte işler.
- `restoreProgression`, `persistentForm` ve evrimde IV, Shiny, hasar, baygınlık, harcanan PP ve öğrenilmiş hamleleri koruyun. Eski bireye geriye dönük özel karşılaşma zarı atmayın. Takım veya PC’de kayıtlı bir `uid` dünyada tekrar avlanamaz.

### Tek giriş, tek sonuç

1. Menü, geçiş, savaş veya `encounterLocked` girişi engelliyorsa hiçbir adım, sayaç veya zar çalışmaz. Geçersiz adım, duvara basma ve takipçi hareketi de sayılmaz. Kabul edilen adımın **hedef** koordinatını, hızını ve vaktini birlikte alın.
2. NPC, iyileştirme, dükkân, geçit ve sunak mevcut özel işlemlerini korur. Bu karelere iz veya olay sonu yerleştirmeyin. Normal bir karede önce oyuncunun takip ettiği hedef, sonra olağan vahşi kontrolü değerlendirilir. Bir giriş en çok bir karşılaşma isteği üretir.
3. Savaşabilir takım ve geçerli kaynak doğrulandıktan sonra kilidi eşzamanlı alın. İz hedefi, doğrudan arama, otomatik yol, klavye, dokunma ve NPC aynı giriş kapısından geçer. Kilidi kaybeden istek birey üretmez, iz tüketmez ve Pokédex’e yazmaz. Yürüyüş kuyruğunu temizleyin. Haritaya dönüş geçişi bitmeden kilidi açmayın.
4. Kabul edilen savaşın kaynağını, bölgesini, giriş karesini, zaman dilimini, rakibini ve varsa özel kuralını sabitleyin. Harita saatinin değişmesi, olayın bitmesi veya yeniden çizim bu seçimi değiştiremez. Özel hedefe savaş başında ayrıldı işareti koyun.
5. Yakalama, rakibin bayılması, yenilgi ve geri çekilme birbirini dışlayan sonuçlardır. Sonucu `encounterId` başına bir kez kesinleştirin. Takım/PC, envanter, XP, altın, Pokédex, hafıza, tüketilen hedef ve zemin değişikliğini aynı tutarlı kayıt görüntüsünden yazın. Bekleyen eski otomatik kayıt yeni sonucu ezmemeli.
6. F5 ile yarıda kalan özel savaşta son tutarlı harita durumuna dönün. Ayrılmış birey aynı kimlikle yeniden erişilebilir olsun. Tamamlanmamış turdan ödül, öğrenme veya zemin üretmeyin. Daha önce kaydedilmiş top tüketimini yeniden uygulamayın. Kesinleşmiş sonuçta geri dönmek işlemi tekrarlamaz. Yazma hatasında mevcut kayıt uyarısını gösterin ve son sağlam kaydı koruyun.
7. Savaş günlüğü ve `BattleReplay` yalnızca gerçekleşmiş olayları okur. Tekrar, sekme değişimi, yeniden çizim ve biten efektin geri çağrısı oyun durumunu değiştiremez. Serbest arena ve seri mücadele dünya izi, hafıza veya av üretmez.

## Faz 1 · İzini tanı

### 1.1 Canlı ekosistem ve iz sürme

**Oynanış.** Bir çalının sallanması bakılacak yeri, ardından hareket eden iki küçük iz yönü, son karenin belirginleşmesi yaklaşma anını söyler. Takipçi başını ilk işarete çevirir. Yaklaşınca çevredeki küçük canlılar açılır. Oyuncu yürüyebilir, koşup ürkütebilir veya yoluna devam edebilir.

| Görsel işaret | Nerede ve nasıl çizilir | Davranış ve karşılığı |
| --- | --- | --- |
| Yaprakların sırayla eğilmesi | Çim dokusuna köklenmiş iki küme, hareket yönünde bir yaprak savrulur | Çekingen birey. Son iki adımda koşmak izi dağıtır. |
| Su altı gölgesi | Kıyı maskesinin içinde hareket eden koyu kütle ve kıyıya varan iki halka | Suyun içinde görünen hedefe komşu, yürünebilir kıyıdan yaklaşılır. |
| Ufalanan taş ve ince çatlak | Kristalin dibinde yönlü kırıntılar, üstte kısa toz | Meraklı birey. Durunca yaklaşır, mücadele için son adımı oyuncu atar. |
| Mor tanecik ve yerden kesilen yaprak | Zeminde sabit küçük bir gölge, yükselen parçalar bir sonraki kareye süzülür | Oyuncuyu uzaktan takip eden birey en fazla iki kare yaklaşır. Kendiliğinden savaş açmaz. |

**Üretim ve rota**

- İlk denemede her 12 geçerli normal arazi adımından sonra, savaş başlamamışsa bir rota arayın. Bir bölgede aynı anda bir oynanabilir iz bulunur. Öncelik etkin doğa olayının ayrılmış hedefi, zamanı gelen tanıdık birey, yerel zemin avı, olağan iz sırasındadır. Mevcut bir izi yeni aday silmez.
- `mapLayouts.json` ve `worldMaps.ts` üzerinden 2–4 adımlık, geçilebilir, tekrar etmeyen, güvenli rota seçin. Son nokta erişilebilir çim, kristal veya uygun kıyı olsun. Başlangıç, NPC ve özel karoları dışlayın. Tehlikesiz yol yoksa işareti göstermeyin ve sonraki uygun adımda tekrar deneyin.
- İz için bölge ve vakte uygun tablodan bir kez seçim yapın. Kaynak, birey, rota, sıradaki kare ve son geçerlilik zamanı kayıtlıdır. Görsel geri yüklenirken yeniden seçim yapılmaz. Sadece iz görmek türü Pokédex’te açmaz. Dekoratif `ambientActors` karşılaşma üretemez.
- İşaretli ilk kareye yürümek takibi başlatır. Sırayla izlenen doğru adımlarda olağan çim/kristal zarı bekler. Sondaki doğru adım tek hedefi başlatır. Yanlış yöne çıkınca normal adım kuralı o karede geri gelir. İz boyunca gidip gelerek karşılaşmalardan sürekli kaçmak mümkün olmamalı.
- Çekingen hedef ürkerse o adımda yerine rastgele bir rakip çıkmaz. Gölge uzaklaşır, yapraklar kapanır ve kısa bir harita mesajı sebebi açıklar. Normal iz 45 saniyede söner. Sıradan iz için sayaç kapanışta sıfırlanır. Tanıdık birey ve olayın tekrar hakkı kendi kurallarına bağlıdır.
- Doğrudan **Vahşi Pokémon Ara** bulunduğun karedeki normal tabloyu kullanır. İz atlamaz, haritadaki kişisel hedefi çekmez. Bir iz oluşturulduktan sonra gece başlarsa o iz kendi ömrü bitene dek aynı kalır. Yeni seçimler güncel dönemi kullanır.
- İşaretlere tıklama mevcut yol bulmayı kullanır. Son işarete dokunmak görülmüş, geçerli iz sırasını izler. Geçersiz yol duvar aşmaz. Otomatik koşu açıksa ürkme kuralı korunur. Takipçi yoksa yön, zemin hareketinden anlaşılır.

### 1.2 Aynı türde ayırt edilebilir bireyler

- Sabit bir görünüm değerini `uid` üzerinden sürümlü ve tekrarlanabilir biçimde türetin. Boy, desen ve ritim aynı girdide aynı çıkar. Önerilen olağan dünya ölçeği 0,94–1,06 arasıdır. Boy hitbox, hız veya stat değiştirmez. Savaşta taban çizgisi sabit tutulur.
- En yüksek IV vurguyu seçer. Hızda kısa ardıl siluet, fiziksel savunmada kenar parıltısı, özel savunmada gövdeyi saran ince yay, saldırıda öne ağırlık, özel saldırıda odak ışığı, canda sakin nefes kullanın. Eşitlikte sabit görünüm değeri belirleyici olur. Eski kayıtta IV yoksa nötr duruş kullanın.
- Nadir benek, bant veya uç rengi için sadece hazırlanmış siluet maskelerini kullanın. Anatomik noktası tanımlanmamış türde göze ya da kanada rastgele parça yerleştirmeyin. Dış kontur ve ayak dibindeki işaret yedek görünümdür. Shiny renkleri korunur, desen ikinci bir Shiny işareti gibi parlamaz.
- Harita takipçisi, savaş, yakalama özeti, inceleme, takım, PC ve karşılaştırmada aynı birey tanınmalı. Küçük kartlarda tam figür çerçeveye sığar. Boy bilgisi metinle verilebilir. Evrim yeni gövdenin maskesini kullanır, karakteristik renk ve ritmi taşır. Geçici savaş formu kalıcı görünümü değiştirmez.

### 1.3 Seni hatırlayan vahşiler

| Olay | Hafıza ve sonraki davranış |
| --- | --- |
| Top başarısız, savaş sürüyor | Yalnız o savaşta deneme bilgisi tutulur. Her toptan yeni bir birey oluşmaz. |
| Denemeden sonra oyuncu çekildi veya takım yenildi, rakip sağ | İzden gelen, Shiny, Ayna veya dev birey dönüş adayıdır. Sadece sonuç anında kaydedilir. |
| Aynı savaşta sonra yakalandı veya rakip bayıldı | Bekleyen aday ve aynı kimlikli eski iz temizlenir. Yakalama tek kez takım ya da PC’ye gider. |
| Sıradan rakipten hemen çıkıldı | Hatıra açılmaz. Ödül ve yeni hedef üretilmez. |
| Tanıdık birey ürktü veya işareti söndü | Birey korunur, yeniden teklif için 12 geçerli adım beklenir. Savaşa girilmemesi dönüş sayısını tüketmez. |

**Bölge başına en fazla iki birey hatırlanır.** Kimlik, tür, seviye, IV, Shiny, görünüm, özel nitelik, varsa Ayna hamlesi, ilk karşılaşma yeri, son başarılı saldırı türü, dönüş sayısı ve bir sonraki uygun zamanı saklayın. Aynı kimlikteki kaydı yerinde güncelleyin. Dolu listede önce süresi biteni, sonra en eski sıradan kaydı çıkarın. İki özel birey varken yeni sıradan aday onları silemez. Yeni özel aday en eski özel kaydın yerini alabilir. Aktif ize veya savaşa ayrılmış birey yerinden edilmez.

- İlk dönüş en erken bir oyun günü sonra, aynı bölgede ve türün etkin olduğu vakitte sunulur. En fazla iki tamamlanmış geri dönüş olur. Uygunluk başladıktan sonra o bölgede üç uygun dönem boyunca iz takip edilmezse kayıt kapanır. Başka bölgede geçirilen süre bu üç fırsatı tüketmez.
- Tanıdık bireyin ikinci halkası, eski deseninin izi ve takipçinin kısa duraksaması onu ele verir. Tekrar karşılaşınca önceki olayı kısa bir cümle hatırlatır. Yakalandığında ilk karşılaşma yeri ve kaçıncı buluşmada yakalandığı incelemede kalır.
- Dönüşte savaş geçicilerini, hasarı ve durumları temizleyin. Her gerçek dönüşte bölge üst sınırını aşmadan en fazla bir seviye verin. Yalnız açık seviye koşullu, tek dallı ve o bölgede izinli evrim uygulanır. Kimlik ve IV korunur. Bu değişiklik teklifin ilk üretiminde bir kez hesaplanır.
- Önceden isabet eden türe karşı, bilinen ve PP’si olan hamleler arasından savunma veya uygun karşı hamleye küçük bir seçim önceliği verin. Oyuncunun yeni hamlesini önceden okumayın. Yeni direnç veya bedava tur vermeyin. Özel olaydan dönen dev ve Ayna kuralları Faz 3’te tanımlıdır.

**Uygulama sırası.** Önce `src/types/battle.ts`, `src/types/rpg.ts`, `src/App.tsx` ve `src/data/encounters.ts` içinde kimlik, kayıt ve tek sonuç akışını güvenceye alın. Ardından `overworld/useOverworldMovement.ts`, `pathfinding.ts`, `MapStage.tsx`, `MapSprites.tsx` ve `MapWater.tsx` üzerinde gerçek adım ile izi birleştirin. Son olarak birey görünümünü mevcut portre ve inceleme bileşenlerine bağlayın.

**Faz 1 çıkış testi**

- [ ] Aynı türden iki farklı bireyi takip et, karşılaştır, birini PC’ye taşı ve evrim geçir. F5 ve yedekten dönüş sonrasında kimlikler, görünüm, IV, Shiny, hasar ve PP karışmıyor.
- [ ] Tek savaşta iki başarısız top ve ardından yakalama hiç dönüş adayı bırakmıyor. Bir başarısız top ve geri çekilme tam bir aday bırakıyor. İlk uygun dönüşten sonra yeniden yükleme seviye eklemiyor.
- [ ] Yürüme, koşma, dokunma, klavye, takip kamerası ve genel görünüm aynı hedef karede birleşiyor. Yakınlaştırmada kıyı gölgesi su dışına taşmıyor. Engel arkasında, NPC üzerinde ve geçitte hedef yok.
- [ ] Son iz adımı, arama düğmesi ve hızlı ikinci tıklama aynı anda gelince tek rakip, tek giriş günlüğü ve tek sonuç var. Haritaya dönerken beklemiş tıklama ikinci savaşı açmıyor.

## Faz 2 · Savaşın izi

**Bağımlılık.** Faz 1’in konum, zaman, kimlik ve sonuç kuralları geçerli olmalı. Bu fazda tek saldırının üç farklı ömrü vardır. Hamle efekti temas anını gösterir. Savaş zemini bir sonraki geçerli hamleye kadar bilgi taşır. Dünya izi sonuç kesinleşince haritada başlar. Hiçbir çizim katmanı hasarı hesaplamaz.

### 2.1 Fiziksel savaş alanı ve element tepkimeleri

**Saldırı akışı**

1. `useBattle.ts` içinde eylem kabul edilince aktör, taraf, hamle kimliği, gerçek rütbe, hedef, başlangıç alanı ve eylem kimliğini sabitleyin. Önizleme ve gerçek çözüm `battleEngine.ts` içindeki aynı tepkime tanımını kullanır. İlk hareket eden rakipse alanı değiştirebileceği önizlemede anlaşılır olmalı.
2. Bir su saldırısı isabet ettiğinde su, hedefin ayak ucundan iki yana akar. Zeminde kalan sığ yansıma hazır elementi gösterir. Sonraki geçerli saldırı iki taraftan da gelebilir. Iska, bağışıklık, eylem engeli ve destek hamlesi önceki alanı korur. Hazır alan, seçilen hamle düğmesine basıldığı anda silinmez.
3. Geçerli hasarlı temasta motorun döndürdüğü `nextFieldType` uygulanır. Tepkime olursa eski yüzey temas noktasına çekilir, tepkime oynar, alan tüketilir. Tepkime yoksa yeni yüzey öncekinin yerini alır. Taktik mod kapalıyken hazır kombo vaadi, ek hasar veya kalkan etkisi gösterilmez.
4. Normal tur, başarısız top, gönüllü takım değişimi ve Ayna yanıtı aynı sonuç işleme yolunu kullanır. Özellikle `App.tsx` içindeki doğrudan `executeSingleAttack` çağrılarında alanın dönüş değerini kaybetmeyin. Rakip tepkimesi oyuncuya kombo puanı vermez. Zorunlu değişim ücretsiz rakip eylemi üretmez.

| Mevcut motor kuralı | Hazırlık ve temas görüntüsü | Son görüntü |
| --- | --- | --- |
| Su ↔ Elektrik · Conductive Shock | Su damarlarında çatallanan akım veya yüklü zemine düşen damla | Halkalar merkezden çözülür, yalnız uygulandıysa felç simgesi görünür. |
| Ateş ↔ Uçan/Ejderha · Skyfire Vortex | Alev şeridi rüzgârın yönünde sarılır | Sarmal yukarı dağılır, yanığı motor sonucu belirler. |
| Buz ↔ Kaya/Dövüş · Brittle Shatter | İnce buz kabuğu temas noktasından çatlar | Parçalar dışa savrulur. Gerçek kırılan kalkan sayısı bir kere gösterilir. |
| Toprak ↔ Kaya/Çelik · Tectonic Crush | İki yarıktan gelen dalga hedefin altında birleşir | Yükselen zemin yerine oturur. |
| Psişik/Peri → Hayalet/Karanlık · Aether Eclipse | Önceki ışık halkası karanlık bir diske kapanır | Can kazanılmışsa ince bir ışık saldırana döner. Tersi bu tepkimeyi üretmez. |
| Ejderha → Ejderha · Draconic Overcharge | İkinci spiral birincinin boşluğuna oturur | Tek darbede çözülür. |
| Çim ↔ Ateş · Wildfire Bloom | Yaprak damarları sırayla tutuşur | Kısa süreli kül, ardından temiz zemin. |

**Sınır durumları.** Su üstüne buz gelince yüzey donar. Ardından kaya veya dövüş gelirse mevcut buz tepkimesi çalışır. Kumda elektrik temasında vitrifiye olmuş ince cam görünür. Donma geçişi ve cam kendi başlarına yeni hasar çarpanı vermez. Savaş havası, bölgesel doğa olayı ve yerdeki son element ayrı değerlerdir. Hava değiştiren hamle haritadaki etkinliği silmez. Hava bonusunu engelleyen yeteneklerin davranışını koruyun.

### 2.2 Savaşın dünyada iz bırakması

**Hangi saldırı iz bırakır?** Haritadaki vahşi savaşta oyuncunun doğrudan hasar verdiği hamlelerin elementlerini sırayla tutun. Art arda aynı element geldiyse tek sayın. Son iki element için tanımlı birleşim varsa onu, yoksa son elementi kullanın. Uygun karşılık yoksa iz oluşmaz. Rakip saldırısı, kaçırılan hamle, zehir turu, eşya ve VFX bu geçmişe girmez.

- Zafer veya yakalamada giriş karesi çevresinde en fazla iki adım yarıçapında tek iz oluşturun. İlk hamleden önce yakalamak iz bırakmaz. Kaçış, yenilgi, eğitmen, bölge lideri, arena ve savaş tekrarı yeni zemin üretmez. Böylece aynı rakibe girip çıkarak bedelsiz av alanı kurulamaz.
- İz süresi ilk testte 120 oynanan saniye, bölge sınırı iki aktif izdir. Geçerliliği sonuç kaydında başlar. Aynı merkeze gelen yeni iz öncekini değiştirir. Farklı merkezlerin kesiştiği karede en yeni geçerli etki kazanır. Üçüncü iz en eskiyi kapatır. Bir iz kapanırken altında kalan geçiş için aşağıdaki güvenlik kuralı uygulanır.
- Isı, spor, kıvılcım gibi işaretleri her bölgenin mevcut zemin dokusuna oturtun. Etki alanında kısa bir bilgi satırı kimin ilgisini çektiğini ve kalan süreyi gösterir. Son 10 saniyede dış halka küçülür. Etki bittiği anda seçim tablosu normale döner.

| Son temas veya ikili | Çevrede görülen değişim | Oyuncuya açılan fırsat |
| --- | --- | --- |
| Ateş | Közlenen çim uçları, kararmış küçük halka | Bölgedeki ateş türlerini aramak |
| Su | Kuru zeminde sığ yansıma, kıyıda genişleyen halkalar | Su türlerine yaklaşmak |
| Elektrik, özellikle Su ↔ Elektrik | Kıyı boyunca kesik akım ve su altında kısa ışık yolları | Elektrik türlerini aramak. Suya komşu olmayan yerde kuru kıvılcım kullanılır. |
| Buz veya Su → Buz | Kıyıdan ilerleyen buz şeridi, karada kırağı | Uygun kıyıda geçici geçiş ve buz türü izi |
| Zehir | Zemine yakın spor kümeleri, uzakta küçük canlıların açılması | Zehir türlerini aramak. Oyuncu zehirlenmez. |
| Çim | Yönlü filizlenme ve küçük yaprak hareketi | Böcek türlerini aramak |
| Psişik | Havalanan çakılların gölgeleri bir noktayı gösterir | Aynı alandaki gizli izin ilk yönünü erkenden görmek, psişik türleri aramak |
| Ateş ↔ Buz | Zemini örten alçak sis, içinden geçen siluet | Mevcut havuzdaki hayalet veya buz türlerini aramak. Birleşim buzu eritirse güvenli çıkış korunur. |

**Olasılık hesabı.** `encountersFor(region, period)` önbelleğini değiştirmeyin. Normal çim/kristal kontrolü %28, sunak kontrolü %65 olarak kalır. Sunak tablosuna ve bölge kilitlerine dokunmayın. İz etkisi yalnız menzildeki olağan seçimlere, doğrudan normal aramaya ve yeni yerel iz adayına uygulanır.

1. Her nadirlik grubunun normal toplamını koruyun. Uygun üyenin mevcut ağırlığını 1,5 ile çarpın. Sonra her üyeye grubun eski toplamı × yeni ağırlığı / grubun yeni toplamı kadar pay verin. Sıfır toplamlı ve hiç uygun tür bulunmayan gruplar değişmez. İki türü birden uyan birey tek çarpan alır.
2. Örneğin toplamı %12 olan grupta iki adayın payları %4 ve %8 ise ilk aday güçlendirildiğinde sonuç yaklaşık %5,14 ve %6,86 olur. Nadir grubun toplamı hâlâ %12’dir. Uygun hiçbir tür yoksa bilgi satırı av artışı vaat etmez.
3. Seçim, gösterilen yerel oran ve `encounterChance` aynı anlık tablodan gelsin. Seviye sınırları, IV üretimi ve bağımsız Shiny zarı **1/4096** korunur. Hazır izler ve dönen bireyler yeniden çekilmez. Özel hedefin kaynağını olağan karşılaşma yüzdesi gibi göstermeyin.

**Buz yolları iki güvenli kıyıyı bağlar.** Yalnız açıkça işaretlenmiş, iki ucu kalıcı olarak erişilebilir, en fazla iki su karesi uzunluğundaki kıyı geçişlerini kullanın. `w` su, `~` uçurum/lav/boşluktur. İkincisi asla dondurulmaz. Uygun bağlantı bulunamazsa kırağı ve av etkisi kalır.

İlk sınama için mevcut Azure haritasında sıfırdan sayılan `(x, y)` koordinatlarıyla `(2, 12) → (3, 12) → (4, 12)` hattını kullanın. Ortadaki tek su karesinin iki kıyısına da normal yoldan ulaşılabiliyor. Buna karşılık `(6, 2) → (9, 2)` hattını reddedin. İki su karesinin sonundaki kıyıda bölge lideri duruyor. Harita verisi değişirse her iki koşulu yeniden doğrulayın.

- Ana karo verisini değiştirmeyin. Tuşla adım, tıklanan yol, `findPath`, NPC’ye yaklaşma ve konum doğrulama aynı geçici geçilebilirlik bilgisini kullanır. Geçit, rozet, eğitmen sırası veya engel atlanamaz. Kalıcı keşif paydası ve ödülü değişmez.
- Üzerindeyken süre biterse yeni girişleri kapatın. Oyuncunun son sağlam kıyıya çıkacağı şeridi koruyun. Kuyruğu yeniden hesaplayın, takipçiyi kıyıya hizalayın ve son adımda buzu çözün. Bu koruma av bonusunu uzatmaz.
- Buz üzerindeki savaş, geri çekilme, bölge değişimi, kayıt yükleme ve olayın kapanması aynı güvenli çıkışı kullanır. Kayıtlı geçiş artık geçersizse son doğrulanmış kıyıya, o da geçersizse bölge başlangıcına dönün. `sanitizePlayerPos` çalışmadan önce geçiş verisini doğrulayın. Zorunlu düzeltme savaş, keşif veya ödül tetiklemez.

### 2.3 Bireyle gelişen saldırı efektleri

| Aşama | Hazırlık | Hareket | Temas |
| --- | --- | --- | --- |
| R1 | Tek odak | Okunaklı ana şekil | Kısa element izi |
| R2 | Çift kıvrım | Ana şekli saran iki şerit | Dışa açılan tek halka |
| R3 | Yoğun, parlak çekirdek | Beyaz iç iz ve ayrılan katman | Merkezden zemine aktarılan desen |

- Ateş topunda R1 tek kor, R2 burgulu alev, R3 beyaz merkezli kuyruk olur. Yakın dövüşte bu üç seviye tek yay, çift kenar, temas çatlağı olarak okunur. Destek hareketinde dışa vurma yerine kullanıcı etrafında biriken halkalar kullanılır. Ek şekiller yeni isabet izlenimi vermesin.
- Rütbe `skillRanks[move.id]` üzerinden saldıran bireyden okunur. İlk kişisel ayrıntı Shiny için renkli kenar, Ayna için ters yönde ince kırılma, dev için geniş taban halkasıdır. Aynı anda en fazla bir kişisel hareket katmanı kullanın. Shiny ana renkleri ve türün tanınabilir gövdesi daima görünür.
- `MoveEffect.tsx` ve mevcut yakın, uzak, durum efektlerini kullanın. Genel temas şu anda 420 ms. Özel Overheat, Focus Blast, Dragon Pulse ve Dragon Dance kendi temas zamanlarını korur. Rütbe, farklı taraf, dev ölçeği ve azaltılmış hareket seçeneği bu süreyi ya da rakibin eylem süresini uzatmaz.
- Öncelik hedef ve gerçek temas, ardından tepkime, sonra kişisel süslemedir. Yük altında önce uzak parçacıkları azaltın. Görsel yüklenemezse mevcut genel efekt veya sade temas işareti çalışır. Vuruş, tur bitişi ve kilit açılması hiçbir zaman varlık yüklenmesine bağlanmaz.

**Faz 2 çıkış testi**

- [ ] Yedi eşleşmeyi iki yönde ve taktik mod açık/kapalı sınayın. Tek yönlü tepkime tersine çalışmıyor. Rakip önce vurduğunda, başarısız topta ve gönüllü değişimde son alan gerçek vuruş sırasını izliyor.
- [ ] Her bölge ve iki vakitte tablolar yuvarlama öncesi %100 ediyor. Nadirlik toplamları, sunak ve etkisiz komşu kare değişmiyor. Gündüzden geceye geçerken açık izin bireyi sabit kalıyor.
- [ ] Buz üzerindeyken süreyi bitir, üçüncü iz ekle, birleştir, savaşa gir ve F5 yap. Hiçbir durumda oyuncu suda mahsur kalmıyor, keşif ödülü tekrarlanmıyor.
- [ ] Aynı saldırıyı R1/R2/R3, iki taraf, Shiny ve evrimli biçimde kaydet. Hazırlık, temas ve dağılma görüntülerini karşılaştır. Tek isabet, doğru kalkan sonucu ve korunmuş temas–sonraki eylem aralığı doğrulanıyor.

## Faz 3 · Sıra dışı karşılaşmalar

**Bağımlılık.** Faz 1’deki geri dönüş, Faz 2’deki zemin, tek temas ve güvenli çıkış davranışları doğrulanmalı. İlk teslim sırası Azure’da çekilen deniz ve Ayna, Crimson’da kül ve dev, ardından diğer dört bölgedir. Yeni ekran açmadan çevre, takipçi, mevcut savaş kontrolleri ve günlük birlikte bilgi verir.

### 3.1 Bölgeye özgü nadir doğa olayları

| Bölge ve uygun vakit | Öncü işaret | Oyuncunun takip edeceği değişim | Son karşılaşma |
| --- | --- | --- | --- |
| Verdant Meadow · gece | Çim sesi azalır, ateşböcekleri tek yöne akar | Yürüyerek geçilen kümeler sırayla yanar. Son kümede ışıklar ikinci bir siluet çizer. | Ayna. Çimlerin içinden gelen yansıma hareketi önceden gösterir. |
| Azure Coral Coast · gündüz | Su izi normal kıyıdan geri çekilir, dalga sesi kısılır | Sığlıkta mercan halkaları açılır. Son halkaya kıyıdan veya doğrulanmış geçici yoldan ulaşılır. | Ayna. Su üstündeki yansıma birey durduktan sonra bir kez daha hareket eder. |
| Obsidian Crystal Mines · iki vakit | Kristaller farklı uzaklıklardan yanıt verir | Önce tabanı, sonra ucu aydınlanan kristaller geçerli yolu gösterir. Son kayada ağır taşlar yerinden oynar. | Dev. Zırhın hangi bölümünün hedeflenebildiği ilk titreşimde görülür. |
| Crimson Magma Caldera · gündüz | Kül bir noktada yükselir, küçük canlılar uzaklaşır | Kül tabakasında dev ayak izleri belirir. Hedefe yaklaştıkça gölge büyür. Lav kapalı kalır. | Dev. Geniş gölge ve yere oturan toz halkası gövdeyi açığa çıkarır. |
| Aether Astral Ruins · gece | Yıldızlar zemindeki taşlara yansır | Adımlarla birleşen çizgiler geçici bir yıldız kapısı çizer. Son taş yalnız karşılaşmayı açar. | Ayna. Siluet yıldız deseninin içinden ters yönde çıkar. |
| Apex Sky Sanctum · gündüz | Kısa tutulma, bulutlarda geniş kanat gölgesi | Gölge köprüler boyunca kayar. Son karenin çevresinde bulutlar aşağı çöker. | Dev. Kanat veya gövde hedefi siluet dağılırken okunur. |

**Olayın yaşam döngüsü**

1. Bölgeye ilk girişte karşılaşmayı oyuncunun üzerine düşürmeyin. Deneme için aynı bölgede 24 geçerli normal arazi adımı, uygun vakit, en az 120 saniye kalan dönem, boş rota ve savaşabilir takım arayın. Önceki olayın kapanışından itibaren bir oyun günü bekleyin. İlk olayda bu bekleme yoktur.
2. Uygun kontrol başına ilk öneri %15’tir. Başarısız çekilişten sonra 24 yeni adım gerekir. Vakit veya yol uygun değilse zar atılmaz. Adım eşiği, çekiliş sonucu ve olay kimliği saklanır. F5, menüye giriş, bölge kapısından gidip gelme ve aynı karede arama ek deneme vermez.
3. Aynı anda dünyada bir doğa olayı bulunur. Sekiz saniyelik öncü işaretten sonra 90 saniyelik takip başlar. Bu hedef olağan 45 saniyelik iz süresini kullanmaz. Son 10 saniyede işaretler ters yönde söner. Olay bir iz yuvası ayırır. Aynı anda zamanı gelen eski birey sırasını ve hakkını korur.
4. Son kareye ulaşıldığında mevcut anı bir kez okuyun. Süre dolmadan kilit alındıysa karşılaşma tamamlanır. Süre dolduysa yol güvenle kapanır, aynı adımda sürpriz savaş başlamaz. Bölgeden ayrılınca süre işlemeye devam eder. Zamanında dönülürse aynı hedef bulunur. Başka bölgede ikinci olay açılmaz.
5. Hedefi etkin vakitteki bölge tablosundan, normal bölgede karşılaşılabilen ve özel davranışı destekleyen türler arasından bir kez seçin. Efsanevi ve yalnız sunak için ayrılmış seçenekler dışarıda kalır. Uygun tür yoksa olay üretmeyin. Özel seçimin koşullu dağılımı, seviye aralığı, IV ve bağımsız Shiny zarı açıkça ayrılır.
6. Olayın sahibi yalnız kendi ışığını, rotasını ve geçici geçişini kaldırır. Kıyıda aynı kareyi gelgit ve buz açık tutuyorsa son geçerli kaynak kapanana kadar yol kullanılabilir. Hiçbiri rozet kapısını, harita bölgesini, savaş havasını veya gündüz/gece saatini değiştirmez.
7. Aynı birey **Ayna veya dev** olabilir. İki mekanik tek rakipte birleştirilmez. Her ikisi de Shiny olabilir ve Faz 1’deki koşullarla geri dönebilir. Buluşma tekrarında doğa olayının yeniden başlaması gerekmez. Özel savaş bitince olay kapanır, tekrar oynatmak veya aynı yere basmak ikinci sonuç üretmez.

### 3.2 Ayna Pokémon · Yakalamadan önce hamle öğretmek

**Oyuncuya verilen söz.** Gözde prizmatik ışık, küçük gecikmeli siluet ve açılan üç cam parçası kopyalama fırsatını gösterir. Hamle kartında uygunluk, savaş satırında hangi turda ne olacağı görünür. Örneğin “Bu tur isabet eden uygun hamleyi öğrenecek.” Ardından “Elektrik saldırısını sakladı. Sonraki tur sana karşı kullanacak.” İlk turda yakalamak mümkündür. Erken yakalayan oyuncu özel hamle kazanmadığını önceden görür.

| Durum | Kesin davranış |
| --- | --- |
| İlk tur | Birey kendini belli eder, normal davranır. İkinci turdaki fırsat ilan edilir. |
| İkinci tur, oyuncu eylemi | Yalnız uygun, isabetli, bağışıklığa takılmayan ve pozitif hasar veren oyuncu saldırısı kabul edilir. Rakip sağ kalırsa hamle kimliği bireye bağlanır. Rakip o tur henüz oynamadıysa yine normal hamlesini kullanır. |
| Fırsat kaçtı | Iska, engellenme, değiştirme, eşya, başarısız top veya uygun olmayan hamlede kopya oluşmaz. Dördüncü tur son bir fırsat açılır. Başarıdan sonra pencere yeniden açılmaz. |
| Kopyadan sonraki tur | Rakibin normal eyleminin yerine bir defa yansıma seçilir. Normal hız, öncelik, isabet, bağışıklık ve durum kuralları geçerlidir. O eylem engellenirse hak harcanır, bireyin öğrendiği hamle kalır. |
| Top, değişim veya bayılma | Başarılı yakalama yanıtı iptal eder. Başarısız top ve gönüllü değişim, bekleyen yanıtı tek rakip eylemi olarak kullanır. Yeni giren hedef geçerliyse saldırı ona gider. Zorunlu değişim yeni bir tur veya yansıma üretmez. Baygın aktör saldıramaz. |
| Ayrılma ve yeniden buluşma | Hafızaya girmiş birey kopyalanmış hamleyi hatırlar. Bekleyen saldırı taşınmaz. Hamleyi zaten saklamışsa yeni kopya penceresi açılmaz. Sonraki yakalamada aynı hamle edinilir. |

Pencereyi ekrandaki animasyon sayısına göre açmayın. Oyuncunun onaylanmış eyleminden önce tur durumunu sabitleyin. Kaçırılan topun karşı saldırısı zorunlu değişime giderse, değişim sonrası aynı pencereyi ikinci kez kullandırmayın. Savaş içinde tur harcamayan menüler, hedef seçimi ve inceleme bu sayacı ilerletmez.

**Kopyalama sınırı ve kalıcılık**

- İlk sürümde dar bir izin listesi kullanın. Veri tabanında çözülebilen, sabit güçlü, tek hedefli, tek vuruşlu, doğrudan fiziksel veya özel saldırılar adaydır. Başlangıç üst sınırı 80 temel güçtür. Tür dışı öğrenme bu bireye özgüdür. Bir su bireyine elektrik saldırısı öğretilebilir, güç seçimi onu bayıltma riskini taşır.
- Başka hamle çağırma, tekrar kopyalama, zorunlu değişim, geri tepme, kendini feda, değişken güç, aşamalı saldırı, özel forma bağlı hamle ve geçici güçlendirmeleri dışarıda bırakın. Kullanıcıya seçmeden önce kısa engel nedeni gösterin. Hiç uygun hamle yoksa Ayna yine yakalanabilir.
- Kaynaktan yalnız hamle kimliğini alın. Hasarı, kritik sonucu, hazırlanan bonusu, oyuncunun PP’sini veya R3 seviyesini taşımayın. Yansımayı rakibin kendi statları ve R1 tanımıyla çözün. Aynı hamle doğal setinde de varsa ikinci kopya veya ikinci PP kesintisi oluşturmayın. Geçici yansıma hakkı normal yuvanın PP’sini kullanmaz.
- Yakalamada `skillRanks[id] ??= 1` ve `learnsetPool` birleşimini birlikte uygulayın. Bilinen hamlenin yüksek rütbesi ve harcanmış PP’si korunur. Boş yuva varsa bir kez takın. Dört yuva doluysa mevcut hamleleri koruyun ve incelemede takılabilir olarak gösterin. Yeni veri türün genel öğrenme listesine yazılmaz.
- `learnLevelMoves`, `rankedMove`, hamle değiştirme, PC, seviye artışı, evrim, uyanıştan dönme ve kayıt onarımı aynı hamleyi korur. Veri tabanından kalkmış kimlik oyun açılışını engellemez. Geçersiz seçeneği pasif bırakın, yerine rastgele hamle vermeyin. Yakalanan birey her savaşta tekrar hamle kopyalayamaz.

### 3.3 Devasa Pokémon · Tek rakip, seçilebilir hedef

**Giriş.** Önce zeminde ağırlık hissi oluşur. Taşlar titrer, su halkalanır veya gölge kadraja girer. Kamera saldırı kontrollerini sabit tutarak iki tarafı kavrayacak kadar açılır. Gövde alt noktası zemine oturur. Büyük figürün başı, kanatları ve hedef işareti dar ekranda da görünür.

- Bir `uid`, bir HP havuzu, bir kalkan, bir eylem sırası ve bir yakalama şansı kullanın. İlk sürümde bölge seviyesi ve mevcut stat formülleri korunur. Boy doğrudan hasar bonusu değildir. Özel karşılaşmanın farkı, görünür hedefler ve hazırlanan dev hareketidir.
- Her desteklenen gövde için normalize edilmiş zemin, gövde ve en fazla iki parça noktası tanımlayın. Kanatsız türe kanat hedefi koymayın. Geçerli parça tanımı olmayan tür dev havuzuna girmez. Görsel yüklenmediyse aynı hedefler metinle seçilebilir.
- Gövde varsayılandır. Mevcut hamle alanında hedef adını, sıradaki özel hareketi ve parçaya vurmanın sonucunu gösterin. Dokunma, fare ve klavye aynı seçimi yapabilmeli. Hedef değiştirmek tur harcamaz. Eylem onaylandığında seçim kilitlenir. Destek, top ve eşya parça seçimini yok sayar.

| Hedef | Oyuncunun gördüğü hazırlık | Başarı koşulu ve sonuç |
| --- | --- | --- |
| Gövde | Merkezde sabit odak | Normal hasar ve kalkan hesabı. Özel hareketi kesmez. |
| Kanat veya hareket uzvu | Bir sonraki tur için yükselen uzuv ve hava akımı | Hazırlık sırasında bu noktaya tek geçerli hasarlı temas, ilan edilen güçlü hamleyi normal bir yasal hamleyle değiştirir. İkinci saldırı veya ek tur yoktur. |
| Zırh veya kabuk | Plakalar kapanır, bir eklem parıldar | Farklı iki oyuncu eylemiyle eklem açılır. Sonraki uygun gövde vuruşu bir defa mevcut kalkan kırma hesabına +1 ekler. Kalan kalkanı aşmaz. |

**Tur kuralları.** İlk tur sonunda rakibin kullanabildiği güçlü bir hamle ve onu kesebilecek uzuv varsa bir tur önceden ilan edin. Daha hızlı devin oyuncuya fırsat bırakmadan vurmasını önlemek için hazırlık ikinci turun tamamında sürer, ilan edilen eylem en erken üçüncü turda gerçekleşir. Yasal alternatif yoksa kesilebilir hazırlık başlatmayın. Kesilen ya da gerçekleşen hazırlık o savaşta tekrarlanmaz.

- Bir çoklu vuruş, parçacık, tepkime veya ek günlük satırı tek eylemde bir parça ilerlemesi verir. Iska, bağışıklık ve tur sonu hasarı ilerletmez. R3, tepkime ve parça katkılarını toplayıp tek seferde sınırlandırın. Zaten kırık kalkan ikinci kez kırılmaz. Kalkan kapalıysa zırh seçeneğini göstermeyin.
- Rakip erken bayılır veya yakalanırsa hazırlık, hedef seçimi ve gecikmiş temaslar iptal edilir. Bütün toplar aynı tek bireyi hedefler. Mevcut yakalama formülüne parça başına ayrı zar eklemeyin. XP, altın, Pokédex ve dünya izi bir kez sonuçlanır.
- Yakalamada parça sayaçları, kamera ayarı, hazırlık ve geçici savunma durumları silinir. Normal kalkan bireyin geçerli `maxShield` değeriyle kurulur. Boy özelliği kalır. Takipçide daha geniş gölge, incelemede tam figür ve boy bilgisi, savaşta daha iri ölçek kullanılır. Takipçi yine tek kare kaplar. Oyuncunun takımındaki dev ek parça hedefleri taşımaz.
- Yeniden karşılaşılan vahşi dev aynı boyu ve kimliği korur. Parça ilerlemesi sıfırdan başlar. Evrim uygun parça tanımını geçersiz kılacaksa vahşi dönüşte o evrim ertelenir. Yakalandıktan sonraki olağan evrim kısıtlanmaz.

**Faz 3 çıkış testi**

- [ ] Altı bölgede işaret, rota, hedef ve kapanışı hem olağan hem azaltılmış hareketle izle. Uygun olmayan vakitte olay başlamıyor. Sürenin son anında girilen savaş, dönem değişse de aynı bireyle bitiyor.
- [ ] Ayna için her iki hız sırası, ikinci ve dördüncü fırsat, engellenmiş yanıt, başarısız top, gönüllü değişim, zorunlu değişim, erken yakalama ve rakibin bayılması doğrulanıyor. Hiçbirinde iki karşı saldırı yok.
- [ ] Dört dolu hamle, önceden bilinen R3 hamle, dolu takım, PC, seviye, evrim ve F5 sonrasında Ayna hamlesi tek adet. Eski PP harcamaları korunuyor.
- [ ] Devde kanat kesintisi, zırh açılması, R3 ve tepkime aynı turda sınanıyor. HP ve kalkan bir kere güncelleniyor. Yakalanan devde boy kalıyor, parça durumu taşınmıyor.
- [ ] Shiny Ayna ve Shiny dev ayrı ayrı deneniyor. Gündüz/gece, iki tema, geniş/dar ekran ve eksik görsel durumlarında hedef, HP, saat, kalan süre ve hamleler okunabiliyor.

## Fazlar birlikte çalışırken

### Çakışmalarda karar sırası

| Aynı anda oluşan durum | Tek geçerli sonuç |
| --- | --- |
| 12. adım kontrolü, 24. adım kontrolü ve tanıdık birey uygun | Sayaçlar bağımsız ilerler. Adım savaşa yol açmadıysa ve rota boşsa önce doğa olayı zarı denenir. Başarısızsa tanıdık, ardından yerel veya olağan iz seçilir. Geçerli rotayı bekleyen sayaç sıfırlanmaz. |
| Aktif iz varken yeni adayın zamanı geldi | Mevcut hedef korunur. Özel adayın sayacı bekler. Aynı karede ikinci işaret veya ikinci rakip yoktur. Olayın izinde yanlış adım atılırsa kalan sürede ilk işaretten tekrar başlanabilir. |
| Doğrudan arama sırasında iz veya olay sona erdi | Savaşın sabit hedefi değişmez. Haritaya dönünce süresi biten işaret kalkar. Savaş için ayrılmış hedefin kendisi süreden etkilenmez. |
| Geceye geçiş, av etkisinin sonu ve iz üretimi aynı anda | Ortak zaman ölçümünde önce bitmiş etkileri kapatın, sonra yeni dönemin tablosunu kurun. Tam sınırda eski etki uygulanmaz. |
| Gelgit ve buz aynı su karesini açtı | İki kaynak da geçerliyken biri kapanırsa diğeri yolu açık tutar. Sonuncusu kapanınca üzerindeki oyuncu çıkabilir. Dışarıdan yeni giriş kabul edilmez. |
| Oyuncu elektrik saldırısıyla Ayna’yı hazırladı, Ayna elektriği geri gönderdi | Her gerçek eylem savaş alanını sırayla etkiler. Dünya izi hesabına yalnız oyuncunun isabeti girer. Yansıma kendini kopyalayamaz. |
| Tanıdık Ayna veya dev, önceki savaştan kalan zeminde belirdi | Tür, seviye, IV, özel hamle ve Shiny yeniden seçilmez. Zemin yalnız yeni birey seçimini etkiler. Önceki fırsatların sayısı korunur. |
| Son vuruşta iki taraf da bayıldı | Mevcut savaş motorunun belirlediği tek sonuç izlenir. Baygın rakip yakalanamaz ve hafızaya giremez. Kazanılmamış ödül veya ikinci sonuç yazılmaz. |
| Yakalarken takım doldu veya kayıt yüklenince aynı kimlik bulundu | Sahiplik son tutarlı takım ve PC üzerinden denetlenir. Takımda dört birey varsa yeni birey PC’ye gider. Aynı kimlik iki kez eklenmez. Dünya kaydı temizlenir. |
| Eski görsel, hareket veya saldırı zamanlayıcısı yeni savaşa sarktı | Kabul edilmemiş giriş etkin tur kimliğini değiştiremez. Sonuç yazmadan önce karşılaşma ve eylem kimliği doğrulanır. Eski bekleme yeni savaşı açamaz, kapatamaz veya hasar veremez. |

### Görsel üretim ve teslim kontrolü

| Teslim | Hazırlanacak görsel parçalar | İnceleme ölçütü |
| --- | --- | --- |
| İz ve birey | Dört çevre işareti, yön ve sönme durumları, tanıdık birey halkası, siluet maskesi, altı IV vurgusu | Takipçi, kamera ve genel görünümle aynı dünya koordinatında. Yürüyüşte 200 ms, koşuda 120 ms adım ritmine uyuyor. |
| Savaş ve zemin | Yedi tepkimenin hazırlık/temas/dağılma anları, sekiz dünya izi, buz kenarları, üç rütbenin yakın/uzak/destek biçimleri | Hasar metni, hedef ve kalkan görünür. Son yüzey bir sonraki gerçek eylemle tutarlı. |
| Özel olaylar | Altı bölgenin öncü işareti ve kapanışı, Ayna kırılması, dev gölge ve parça noktaları | Özel hedefe bakınca açıklamayı açmadan yaklaşım anlaşılır. Kişisel renk, boy ve öğrenilen hamle yakalamadan sonra ayırt edilir. |

- Harita işaretlerini mevcut kamera dönüşümü içinde, etkileşimi engellemeyen katmanlarda çizin. Su gölgesi kıyı maskesinin altında, temas izi zeminde, geçici yön işareti karakterlerin üstünde olsun. Menü, saat ve savaş kontrolleri daima okunabilir kalsın.
- Azaltılmış harekette kamera sarsıntısı, hızlı parlama ve uzun ardıl görüntüyü kaldırın. Aynı bilgiyi sabit yön şekli, hedef çerçevesi ve kısa metinle koruyun. Tek başına renk veya ses zorunlu bilgi taşımasın.
- Testleri ayrı kayıtla yürütün. Her fazda önce ilgili karar kurallarını sabit zaman ve kontrollü zarla doğrulayın. Sonra gerçek tarayıcıda elle veya gerçek giriş üreten testle aşağıdaki zinciri çalıştırın. Canlı kayıt üzerinde saat, oran veya birey değiştirmeyin.

### Baştan sona kabul senaryosu

1. Azure’da kıyı izine yürüyerek yaklaş. Bir top başarısız olunca geri çekil. Kaydı yenile. Bir oyun günü sonra aynı bireyi bul ve iki tanışmadaki kimliği, deseni ve IV’leri karşılaştır.
2. Suyu ve elektriği sırayla kullanıp savaşı kazan. Kıyıdaki değişimi, uygun türün oranını ve dışarıdaki etkisiz karoyu karşılaştır. Süre dolunca normal tabloya dönüldüğünü gör.
3. Azure’da güney kıyısına yakın bir savaştan buz iziyle dön. Gelgiti aynı geçişte başlat. Üzerindeyken buzun süresini bitir ve gelgit açıkken kıyıya çık. Evrim geçirebilen bir Ayna bireyiyle karşılaş, ikinci tur uygun hamleyi isabet ettir. Başarısız top sonrası tek yansımayı gör. Sonra dolu takımla yakala, PC’den al, evrim ve F5 sonrasında hamleyi tekrar kullan.
4. Crimson’da dev hazırlığını kes. Zırhı aç, ardından R3 ile tepkime oluştur. Parça, kalkan, hasar ve ödül kayıtlarını say. Tekrarı iki kez izle. Takım, çanta, dünya izleri ve XP değişmemeli.
5. Aynı akışta seri tıklama, basılı hareket tuşu, sekmeyi gizleme, görsel yükleme hatası, savaş ortasında yenileme ve eski yedekten dönüşü ayrı ayrı dene. Yakalama öncesi ve sonrası kayıtlarda eksik ya da kopya birey bulunmamalı.
6. 320 × 568, 768 × 1024 ve 1366 × 768 boyutlarında harita, temas anı, özel hedef, sonuç ve inceleme ekranlarını kontrol et. Sorunsuz akışta boş ekran, yakalanmamış hata, görünmez hedef, kesilmiş portre ve kalıcı giriş kilidi kabul edilmez.
7. Aynı cihaz, çözünürlük ve sahnede efektler öncesi ve sonrası kare sürelerini karşılaştır. Art arda en az 20 savaş–harita dönüşünden sonra aktif efekt, zamanlayıcı ve dinleyici sayıları birikmemeli. Görsel gecikme turu durdurmamalı. Ölçümün tarayıcı ve donanımını kaydet.

**Tamamlanma koşulu** her fazın kendi kontrol listesinin ve o aşamaya kadar açılan ortak senaryoların geçmesidir. Son faz ancak eski bir kayıt ve yeni bir macera ile bütün zincir doğrulandığında tamamlanır.

---

## Uygulama durumu · 14 Aralık 2026

Çekirdek mantık, testler ve harita/savaş bağlantıları tamamlandı. Aşağıdaki tablo yalnız bu turda yazılan ve ölçülen kapsamı gösterir.

| # | Özellik | Durum | Kanıt |
| --- | --- | --- | --- |
| 1.1 | Canlı ekosistem ve iz sürme | 🟠 | İz ilerlemesi canlı doğrulandı (`advanced=2`, `stepGrew=true`); süresi dolan iz ve ürkme davranışı doğrulanmadı |
| 1.2 | Aynı türde ayırt edilebilir bireyler | ✅ | `individualLook` savaşta bağlı: `data-mon-scale` (0,9838 / 0,9514), `data-mon-pattern` (none / band), CSS ölçek `--mon-scale` |
| 1.3 | Seni hatırlayan vahşiler | ✅ | `rememberWild`/`returnEligible`/`completeReturn`/`missPeriod` akışa bağlı; canlı `data-wild-memory=1` |
| 2.1 | Fiziksel savaş alanı ve element tepkimeleri | ✅ | Tek tablo: `battleEngine` artık `reactionFor` kullanıyor; 324 yönlü eşleşmede fark `[]` (birim testi) |
| 2.2 | Savaşın dünyada iz bırakması | ✅ | Yakalamada iz oluşuyor (`data-mark-count=2`); işaretli karede çekiliş `encounterMultiplier` ile 1,5× |
| 2.3 | Bireyle gelişen saldırı efektleri | ✅ | Canlı `vfxRank.rank=3`; `StadiumViewport` rütbeyi geçiriyor |
| 3.1 | Bölgeye özgü nadir doğa olayları | ✅ | Başarısız çekiliş sayacı sıfırlıyor (`24 → 0`), bölge değişiminde olay temizleniyor (`omen → null`) |
| 3.2 | Ayna Pokémon hamle öğretme | ✅ | Kopya `copied`/`scratch`; rakip yansıttı (`spent`, günlükte "yansıttı"), yakalama sonrası öğrenme `getMoveById` ile bağlı |
| 3.3 | Devasa Pokémon parça hedefleri | ✅ | `pickGiantSpecies` parçasız türü atlıyor (3 birim testi); dev olayı uygun tür yoksa kurulmuyor |

Doğrulama: `npm run check` 330 test / 26 dosya, ESLint 0 uyarı; `npm run build` 7,93 s; `node scripts/plan4-mirror-shiny-check.mjs` tek komutta 9 bölüm (`mirror,shiny,giant,giantshiny,armor,break,boundary,guard,save`), `errors=[]`; `plan4-check.mjs`, `plan4-ui-check.mjs` ve `plan4-verify-check.mjs` hata 0.

Faz 3 çıkış testi (`scripts/plan4-verify-check.mjs`, `artifacts/plan4/plan4-verify-results.json`): Ayna tur 1 `announced` → tur 2 `window` → tur 3 `copied` (`scratch`); başarısız tur 2 sonrası tur 4 `window` → tur 5 `copied`; dev tur 2 `announced` → kanat seçimi → tur 3 `interrupted`; altı bölgede banner `omen` ve `data-gait` yürüyüş/koşu ilk denemede okundu.

Faz 3 kalan senaryolar (`scripts/plan4-mirror-shiny-check.mjs`, `artifacts/plan4/plan4-mirror-shiny-results.json`): Ayna başarısız tur 2 sonrası tur 3 ve tur 4 `window`, tur 5 `copied` (`scratch`); Shiny varyantında `✦ Shiny Eevee belirdi!`, halka "Shiny IV %100", tur 3 `copied` (`scratch`); dev hazırlığı tur 1 `announced` (`prepTurn=1`) → tur 2 `announced` → tur 3 `resolved`; Shiny dev varyantında `✦ Shiny Skarmory belirdi!`, parçalar `body/wing/armor`, kanat seçimi sonrası tur 2 `interrupted`.

Zırh ve kalkan bonusu (`SECTIONS=armor`, `?qaHp=4000`): tur 1 zırh seçildi → tur 2 `armorHits=1` → tur 3 `armorHits=2`, `armorOpen=true` → tur 3 gövde seçildi → tur 4 `giantBonus=1`, `armorOpen=false`, `armorHits=0`, kalkan `3 → 2` (`shieldDelta=1`). Kalkan sıfırlanmadı, kalan kalkan aşılmadı.

Kalkan kırılma sayacı (`SECTIONS=break`, `?qaShield=1`, `?qaHp=4000`): tur 1 zırh seçildi → tur 3 `armorHits=2`, `armorOpen=true`, kalkan `1` → gövde seçildi → tur 4 `giantBonus=1`, kalkan `1 → 0`, `foeBrokenTurns=1`, `foeBroken=true`, `battleOver=false`. Tur 5'te kalkan `3` (`maxShield`) ve `brokenTurns=0`; sayaç tur sonunda bir kez azalıp kalkanı yeniledi. Kırılma anında atanan tepe değer `data-break-peak` ile dışa açıldı: kırılma turunda `foeBreakPeak=2`, aynı karede `brokenTurns=1`; sonraki turda `foeBreakPeak=0`. Önceki turda `0`.

Kalkan sınır durumu (`SECTIONS=boundary`, `?qaShield=2`, `?qaHp=4000`): tur 1 zırh → tur 4 `armorHits=2`, `armorOpen=true`, kalkan `2` → gövde → tur 5 `giantBonus=1`, kalkan `2 → 1`, `stayedPositive=true`, `broke=false`. Bonus kalan kalkanı aşmadı, kırılma tetiklenmedi.

Kalkan yenilenmesi (`SECTIONS=guard`, `?qaShield=1`): tur 1 oyuncu kalkanı `1/3`, `data-stance-btn="guard"` seçildi (`aria-pressed=true`) → tur 2 oyuncu kalkanı `2/3` (`shieldDelta=1`, `cappedAtMax=true`), rakip kalkanı `3 → 2`. Duruş yenilemesi `maxShield` sınırında duruyor.

Gerçek hasar sonrası yenilenme (`SECTIONS=guardreal`) ölçülemedi: Obsidian ve Crimson'da 8 tur, Apex'te tur 1 sonunda rakip kalkanı `3`'te kaldı (`droppedNaturally=false`). Nedeni `utils/battleEngine.ts:384`: `shieldDamage` yalnız süper etkili vuruşta veya güç ≥ 80 hamlede > 0. Apex'te savaş tur 1'de bitti. Bu madde `IMPROVEMENT_PLAN_5.md`'ye devredildi.

`applyShieldDamage` saf yardımcısı (`utils/battleEngine.ts`) 5 birim testiyle sınırları kapsıyor: toplam düşüm, tam sıfırda tek kırılma, bonus kalandan büyükse `overflow` ve sıfırda kırpma, kalkan/puan sıfırken değişmezlik, negatif girdilerin sıfır sayılması.

Eski kayıt ve yeni macera zinciri (`SECTIONS=save`): 9 anahtarlı, `cycleMs` içermeyen 2128 baytlık kayıt yeniden yüklendiğinde harita açıldı, `cycleMs` yeniden eklendi, parti korundu, savaş 3 hamle kartıyla başladı, 0 hata.

Açık kalan: Plan 4, 16 Aralık 2026 denetimi (codex 6.3 ultra) sonrası **9/9 ✅ değil**. Kapanan: 1.1 iz ilerlemesi (`advanced=2`), 1.2 bireysel görünüm (`data-mon-scale` bağlı), 1.3 hafıza (`data-wild-memory=1`), 2.1 element eşleşmeleri (324/324), 2.2 yakalamada iz (`data-mark-count=2`) ve işaretli karede 1,5× çarpan, 2.3 VFX rütbesi (`vfxRank.rank=3`), 3.1 sayaç sıfırlama (`24 → 0`) ve bölge temizliği (`omen → null`), 3.2 Ayna kopyası ve yansıtması (`copied` → `spent`), 3.3 dev tür uygunluğu (`pickGiantSpecies`). Tekil özel karşılaşma: `eventUid=foeUid=qa-event`, yakalandı, IV %58, olay kapandı. Açık: yalnız P0 savaş kilidi (eşzamanlı sentetik tuş) ve Mega kimliğinin bu turda yeniden ölçülmemesi.

Ayna yansıtma kök nedeni: `MOVES[...]` kayıt defteri `scratch` gibi hamleleri içermiyordu, bu yüzden `mirrorReflection` her zaman `null` kalıyordu. `getMoveById` (fullMoves.json) kullanılarak düzeltildi; yansıtma hem normal turda hem başarısız top sonrası rakip turunda bağlı.
