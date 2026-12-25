import { WORLD_REGIONS } from './worldMaps'

export const campaignTitle = 'Yedinci Fener'
export const chapters = ['Islanmayan kâğıt', 'Karadan gelen gelgit', 'Kayıp vardiya', 'Külün altındaki ses', 'Silinen isim', 'Eve dönüş']

export const tasks = {
  partnerSite: 'İlk yoldaşınla haritadaki bilmeceyi çöz',
  land: 'Farklı karelere bas', bridge: 'Farklı köprü karelerine bas', habitat: 'Farklı çim veya kristal karelerini araştır',
  interview: 'Yanlarına gidip “Sor” ile tanıkları dinle', talk: 'Farklı eğitmenlerle yüz yüze konuş', camp: 'Şifa kampında dinlen', sign: 'Yol tabelasını oku',
  shrine: 'Nadir sunağı incele', wild: 'Vahşi Pokémon yen veya yakala', catch: 'Vahşi Pokémon yakala',
  species: 'Farklı vahşi türleri yen veya yakala', duel: 'Bir eğitmeni veya lideri yen', leader: 'Bölge rozetini kazan',
  team: 'Aynı zaferde en az iki takım üyesini savaştır', clean: 'Takımından kimse bayılmadan kazan',
  day: 'Gündüz farklı karelere bas', night: 'Gece farklı karelere bas', buy: 'PokéMart’tan alışveriş yap',
  mark: 'Savaş izini incele', call: 'Sunakta çağrı yap', survive: 'Savaşta eşya kullanmadan kazan',
  witness: 'Bir savaş kazanıp kampa dön', trail: 'Sarı izi sonuna kadar takip et',
  trio: 'Farklı türlerden Pokémon yakala', north: 'Haritanın kuzeyinde farklı karelere bas (ilk 7 sıra)',
  south: 'Haritanın güneyinde farklı karelere bas (son 7 sıra)',
}
export type Task = keyof typeof tasks
export type Goal = Task | [Task, number]
export const goalParts = (g: Goal): [Task, number] => typeof g === 'string' ? [g, 1] : g
export const goalText = (g: Goal) => {
  const [kind, n] = goalParts(g)
  return tasks[kind] + (n > 1 ? ' ×' + n : '')
}

function path(label: string, response: string, result: string, ...goals: Goal[]) {
  return { label, response, result, goals }
}
function scene(owner: string, title: string, intro: string, question: string, reveal: string,
  open: ReturnType<typeof path>, quiet: ReturnType<typeof path>, closing: string) {
  const region = WORLD_REGIONS.find(r => r.npcs.some(n => n.id === owner))!
  return { id: 'story-' + owner, owner, title, region: region.id, intro, question, reveal, paths: [open, quiet], closing }
}

// Birinci yol bulguları paylaşır. İkinci yol kaynağı korur. Son karar önceki tercihlere göre değişir.
export const campaign = [
  scene('meadow-scout-1', 'Kırk üçüncü iz',
    'Sana göstereceğim şeyi defterime bile çizmedim. Köprüden döndüğümde cebimde bir mektup buldum. Zarfın üstünde yarının tarihi var. İçinde de bir yolcunun adı. Seninki.',
    'Mektubu kim bırakmış?', 'Mühürde yedi küçük fener var. Altısı sönük. Birinin içinden ışık sızıyor. Altında da “Yolu bilen birini bul, ama yolun sonunu ona söyleme” yazıyor.',
    path('Mektubu birlikte okuyalım.', 'Maya’ya zarfı, Sylvan’a köprüyü sor. İki tahtadaki işaretleri de kopyala. Dönüşte bir yabaniyle karşılaşırsan ayak izlerine bak.', 'Maya kopyaları üst üste koydu. Bir kıyı haritası çıktı.', ['bridge', 2], ['interview', 2], 'wild'),
    path('Önce gönderenin izini arayacağım.', 'Çimlerde aynı mühürden bir tane daha gördüm. Farklı türlerin izlerini ayırabilirsen hangi yoldan geldiğini buluruz.', 'İki ayrı iz aynı çiçekte bitiyor. Kökün altında bir kıyı haritası var.', ['habitat', 4], ['species', 2]),
    'Haritanın kenarında kurumuş tuz var. Buraya en yakın deniz günlerce uzakta. Maya’nın eldivenlerinde de dün aynı beyaz tozu gördüm.'),
  scene('meadow-scout-2', 'Tuz bahçesi',
    'Eldivenlerimi mi soruyorsun? Anneannem denizciydi. Geri gelmeyince bana bir avuç tuz yolladılar. Toprağa ektim. Gülme, bak ne büyüdü.',
    'Çiçeğin içindeki nedir?', 'Bir pusula iğnesi. Her gün öğlen dönerdi. Sen çayıra girdiğinden beri ilk kez durdu. Ucu da tam senin mektubuna bakıyor.',
    path('Çiçeği herkes görsün.', 'Kökü kırmadan taşımayı deneyelim. Patikayı kontrol et, sonra bana iki farklı canlının nasıl yön bulduğunu anlat.', 'İnsanlar sırayla yaklaştı. İğne yalnızca senin elinde kıpırdadı.', ['land', 15], ['species', 2], 'sign'),
    path('Bırakalım burada kök salsın.', 'Toprağın nemini korumam gerek. Güneyde uygun bir yer bul. Oradaki bir yabaniyi de zarar vermeden yakalamaya çalış.', 'Kökleri izledim. Hepsi aynı basamağın altına gidiyor.', ['south', 7], 'catch', 'camp'),
    'İğnenin üzerinde küçük bir yaprak damgası var. Sylvan rozetlere aynısını kazır. Ona anneannemin adını söyle. Adı Narin.'),
  scene('meadow-boss', 'Tahtadaki yemin',
    'Narin… O ismi burada kırk yıldır kimse sesli söylemedi. Bir zamanlar altı bölgenin arasında mektup taşıyan yedi kişi vardı. Rozetlerimiz onların anahtarlarıydı.',
    'Yedinci anahtarı kim aldı?', 'Narin son seferinde mektupları teslim etmeden geri döndü. Hepsini saklamamı istedi. Nedenini sormadım. Bugün olsa sorardım.',
    path('Arşivi açmalısın.', 'Rozetini göster. Bir de şu eski yolu seninle birlikte yürüyebilecek bir takım kur. Tek başına açılmayan bir kilit var.', 'Kapıyı birlikte açtık. Yüzlerce mektubun hepsi boş.', 'leader', 'team', ['land', 18]),
    path('Yeminin kalsın. Bana yolu öğret.', 'Rozetinle sunağı bul. Üç karşılaşmadan sağ çıkıp kampa döndüğünde bende kalan son zarfı vereceğim.', 'Zarfı ışığa tuttun. Harfler kâğıdın tersinde.', 'leader', 'shrine', ['wild', 3], 'witness'),
    'İlk okunabilen cümle şu. “Kai, gemiyi suya indirme.” Kıyıya git. Kai’nin teknesi rıhtımdan ayrılmadan yetiş.'),
  scene('coast-sailor-1', 'Karaya bağlı gemi',
    'Deniz haritası getirdin diye seni güverteye alacağımı mı sandın? Bu tekne yirmi yıldır kuru toprakta. Üstelik her sabah sintinesinden iki kova su boşaltıyorum.',
    'Toprağın altından mı geliyor?', 'Tuzlu olsa anlardım. Bu su çayırdaki dere gibi kokuyor. Teknem dün bir de çiçek açtı.',
    path('Mürettebatı toplayalım.', 'Köprüleri kolaçan et. İki tanık bul. Denizciler hikâyeme inanmazsa yakaladığın yolcuyu da getir.', 'Üçümüz birden suyu çektik. Alttan ikinci bir güverte çıktı.', ['bridge', 3], ['interview', 2], 'catch'),
    path('Geceyi ambarda geçireceğim.', 'Ambara giden yolu gündüz öğren. Hava kararınca sekiz ayrı noktadan gelen su sesini takip et.', 'Tam gece yarısında taban iki yana açıldı. İçinde kuru bir merdiven vardı.', ['night', 8], ['wild', 2]),
    'Merdivenden aşağı bir çan ipi sarkıyor. Serena bu sesi çocukluğundan beri rüyasında duyarmış. Ona bir sor.'),
  scene('coast-ace-2', 'İki kısa, bir uzun',
    'Rüyamda annem beni çağırırdı. İki kısa, bir uzun. Şimdi aynı ritmi suyun altındaki çandan duyuyorum.',
    'İpe asılırsak ne olur?', 'Bir keresinde çektim. Bir sonraki sabahı iki kez yaşadım. İkincisinde gemi yoktu. O yüzden tek başıma bir daha denemedim.',
    path('Sinyali kıyıya iletelim.', 'İki ayrı türün ritmini kaydet. Sonra bir eğitmenle prova yapıp sunağın yankısını dinle.', 'Kıyıdaki bütün çanlar yanıt verdi. Son sesin içinden annemin gülüşü geldi.', ['species', 2], 'duel', 'shrine'),
    path('Önce sadece dinleyelim.', 'Kendimizi belli etmeden bir tur atalım. Savaşta çantayı açmadan iki kez kazan. Kamp dönüşünde kaydı dinleriz.', 'Kaydı yavaşlattık. Sesin arasında bir geminin sicil numarası var.', ['survive', 2], ['south', 9], 'camp'),
    'Numara kaptanın kolyesine kazılı. Marina o kolyeyi bana doğduğum gün takmış. Bizim gemide doğduğumu niye sakladı?'),
  scene('coast-boss', 'Sular çekilince',
    'Serena’nın annesi son postacıydı. Bir sabah gemiyi karada bulduk. Elinde bir bebek, cebinde henüz yazılmamış mektuplar vardı.',
    'Narin o gün nereye gitti?', 'Bana “Suyu kaynağına götürüyorum” dedi. Avucuma üç parça siyah taş bıraktı. O taşlardan biri hâlâ sıcak.',
    path('Serena’ya gerçeği söyle.', 'Önce rozeti kazan. Sonra mürettebatla konuş. Bu haberi alırken yanında biri olsun.', 'Serena ağlamadı. Masaya eski bir maden lambası koydu.', 'leader', ['interview', 3], ['wild', 3]),
    path('Önce taşların geldiği yeri bulalım.', 'Rozetle kuzey kıyısını tara. Üç yabani türün kabuklarında aynı tozu arayacağız.', 'Tozun içinde minicik bir fitil bulduk. Bir maden lambasına ait.', 'leader', ['north', 10], ['species', 3]),
    'Lambanın üstünde “Cole, üçüncü vardiya” yazıyor. Madenlere giderken ışığı söndürme. Karanlıkta zamanı karıştırırsın.'),
  scene('mines-miner-1', 'Fazladan bir sabah',
    'Üçüncü vardiya mı? Bizim iki vardiyamız var. Ama dün bordroyu dağıtırken kendi imzamı üç yerde gördüm.',
    'Aynı günü hatırlıyor musun?', 'Bir an var. Herkes yemek molasına çıkıyor. Lambam sönüyor. Yeniden yandığında tabağımdaki çorba çoktan soğumuş.',
    path('Vardiyayı yeniden canlandıralım.', 'Kampı, tabelayı ve köprüyü kontrol et. Herkesin önünde bir düello yapalım. Saati birlikte tutarız.', 'Hakem maçı bitirdiğinde saat bir saat gerideydi. Tanıkların hepsi fark etti.', 'camp', 'sign', ['bridge', 2], 'duel'),
    path('Lambayı bana ver.', 'Kristalli zeminde altı ayrı yeri ölç. Bir ekip arkadaşını da savaşa sok. Lambayı ikiniz birden gördüğünüzden emin ol.', 'İkiniz de aynı gölgeyi gördünüz. Bir kadın elinde boş bir posta çantası taşıyor.', ['habitat', 6], 'team', ['wild', 2]),
    'O boşlukta yürümeyi bilen tek kişi Zane. Ayaklarına bak. Bazen gölgesi bir adım önden gider.'),
  scene('mines-ace-2', 'Adımların arasındaki yol',
    'Beni takip etmek istiyorsan ayak seslerime güvenme. Burada birini özlediğinde onun adımlarını da duyarsın.',
    'Sen kimi duyuyorsun?', 'Küçük kardeşimi. Hâlâ aynı sayıyı tekrarlıyor. Yedi. Yedi. Yedi. Saymayı altıya kadar öğretmiştim.',
    path('Sesi kayda alalım.', 'Yolun güneyini tara. Üç farklı türle karşılaşmayı tamamla. Sesleri ayırabilirsem kardeşimin söylediklerini anlarım.', 'Kayıtta sayının ardından bir kelime daha var. “Fener.”', ['south', 10], ['species', 3]),
    path('Ona cevap ver.', 'O zaman önce sessizlik lazım. Üç zafer boyunca kimse bayılmasın. Sonra kampa dön.', '“Buradayım” dedim. İlk defa yediden sonra sekiz dedi.', ['clean', 3], 'witness', ['land', 13]),
    'Vance’in odasında yedi kancalı bir askı var. Boş görünen kancaya lambanı as. Gerisini o anlatır.'),
  scene('mines-boss', 'Boş kanca',
    'Lamba tam oturdu. Kırk yıldır bu kapıyı açamadım. İçerideki sesi duyuyor musun? Bir kalp gibi atıyor.',
    'İçeride kim var?', 'Şehrin saati. Bir zamanlar onu kurmak için dağdan sıcak taş getirirdik. Her dönüşünde gelecekten bir dakikayı bugüne taşırdı.',
    path('Saati şehre göster.', 'Rozet sende olsun. İki düello kazan, bir de kristallerden geç. Kapının açıldığını herkes görsün.', 'Madenciler içeri doluştu. Kadranda herkesin doğum saati var.', 'leader', ['duel', 2], ['habitat', 4]),
    path('Mekanizmayı sessizce durduralım.', 'Rozetle sunağı incele. Kadran soğuyana kadar dört vahşi karşılaşmayı tamamla.', 'Saat sustu. Akrebin içinden ince bir kül bulutu çıktı.', 'leader', 'shrine', ['wild', 4]),
    'Külün içinde yanmadan kalmış bir tüy bulduk. Kalderada Ash’e götür. Ateşe dayanabilen kâğıdı yapan son usta o.'),
  scene('caldera-ace-1', 'Ateşin okuyabildiği yazı',
    'O bir tüy kalem! Narin’in bütün mektuplarını bununla yazmıştık. Mürekkebi ancak sıcakta görünür.',
    'Boş mektupları okuyabilir misin?', 'Bir kez. Kâğıt soğuyunca satırlar kaybolur. Sonrakini okumak için önceki cümleyi yüksek sesle tekrarlaman gerek.',
    path('Herkes bir satır ezberlesin.', 'Üçümüzle konuş. Sonra takımını değiştirerek bir zafer kazan. Söz sırasını karıştırmayalım.', 'Hep birlikte okuduk. Son satırdaki isim her ağızda farklı çıktı.', ['interview', 3], 'team', ['wild', 2]),
    path('Tek başıma okuyacağım.', 'Güneydeki sıcak yola git. Çantanı açmadan üç kez kazan. Ellerin boş olsun, mektup kayıp gidebilir.', 'Satırlar eline geçti. Avucunda kendi adın duruyor.', ['south', 11], ['survive', 3]),
    'Son sayfa göğe doğru uçtu. Drake’in ortağı onu görmüş olabilir. Aşağıdan bakınca yıldız gibi parlıyor.'),
  scene('caldera-ace-2', 'Gökteki posta',
    'Salamence dün ağzında bir kâğıtla döndü. Ucu hâlâ sıcaktı. Açmaya çalışınca ellerimin arasından kaçtı.',
    'Kâğıt kendi kendine uçuyor mu?', 'Sadece biri evini düşündüğünde. Biraz önce çayırı düşündün, değil mi? Bak, batıya yöneldi.',
    path('Yolu işaretleyelim.', 'Geniş bir daire çiz. Yirmi ayrı kare ve üç köprü taşı yeter. Sonra bir yabaniyi yakala, havadaki kokuyu ayırt edelim.', 'Kâğıt çizdiğimiz daireye kondu. Üstünde bir çocuğun el izi var.', ['land', 20], ['bridge', 3], 'catch'),
    path('Gözden kaybolana kadar izleyelim.', 'Kuzeyde bekle. Üç farklı türün hareketini izle ve kampa dön. Rüzgârı hesaba katacağım.', 'Bizi lavın kıyısındaki küçük bir beşiğe götürdü.', ['north', 9], ['species', 3], 'camp'),
    'Kael’in eldivenindeki dikişin aynısı. Bunca yıl sakladığı şeyin ne olduğunu sormanın zamanı geldi.'),
  scene('caldera-boss', 'Kül beşiği',
    'Narin’in çantasını burada buldum. İçinde iki zarf vardı. Biri kızına, öteki henüz doğmamış birine yazılmıştı.',
    'İkinci zarf bana mı?', 'Evet. Birini kurtarmak için zamanı geri aldığımız her seferde başka birinin yarını eksiliyordu. Narin mekanizmayı durdurmuş. Kendisi o eksik günün içinde kaldı.',
    path('Kızına gerçeği götürelim.', 'Önce rozeti al. İki takım zaferi ve bir kamp dönüşü boyunca bu zarfı koru.', 'Zarfı birlikte mühürledik. İçinden tuz kokusu geliyor.', 'leader', ['team', 2], 'witness'),
    path('Narin’i oradan çıkarmalıyız.', 'Rozetini göster. Sunağa gidip dört farklı türe ait izleri bana getir.', 'Sunaktaki taş yarıldı. Bir günün ortasına açılan kapı göründü.', 'leader', 'shrine', ['species', 4]),
    'Kapının üstünde yarın yazıyor. Harabelerde Evelyn diye biri var. O, yarını zaten yaşadı.'),
  scene('aether-oracle-1', 'Dünden gelen kahvaltı',
    'Sonunda geldin. Dün de geç kalmıştın. Çayın üç kere soğudu. Şu üçüncü tabağı sakın kaldırma.',
    'Üçüncü kişi kim?', 'Her sabah masaya bir kadın oturuyor. Adını söylemek üzereyken kaşığı düşüyor. Eğilip alana kadar yok oluyor.',
    path('Kaşığı beraber tutalım.', 'İki ayrı düello boyunca zamanlamanı çalış. Köprüden üç taş seç. Masanın ayaklarını sabitlemem gerek.', 'Kaşık düşmedi. Kadın “Serena büyüdü mü?” diye sordu.', ['duel', 2], ['bridge', 3], 'camp'),
    path('Masaya bir mektup bırakacağım.', 'Kristallerin ve çimlerin arasından geç. Üç zafer boyunca kimse bayılmasın. Mektubu sabaha kadar ben saklarım.', 'Cevap kâğıdında yalnızca üç kelime var. “Kızım iyi mi?”', ['habitat', 5], ['clean', 3]),
    'Ona cevap vermeden önce şövalyeyi gör. Bir mektubun yanlış güne ulaşmasının ne demek olduğunu en iyi o biliyor.'),
  scene('aether-ace-2', 'Nöbet teslimi',
    'Benim zırhımda bir sürü tarih var. Her çizik, birine ödünç verilen bir gün. Bütün borçları tek bir insan ödüyor.',
    'Narin neden kabul etti?', 'İlk zamanlar kendi rızasıyla. Sonra onu hatırlayan kimse kalmadı. Bir tek mektup taşıyanlar zamanın dışında yürüyebiliyor.',
    path('Borcu paylaşmayı teklif edelim.', 'Kimin gönüllü olduğunu öğren. Hepimizle konuş ve iki zaferde takım arkadaşlarını da savaşa kat.', 'Üç imza topladık. Zırhtaki tarihler birer birer silindi.', ['interview', 3], ['team', 2]),
    path('Borcu doğuran yolu kapatalım.', 'Güney yolundan ilerle. Dört karşılaşma bitirip kampın ışığını kontrol et.', 'Kapı kapandığında içeriden biri dört kere vurdu.', ['south', 9], ['wild', 4], 'witness'),
    'Lyra’nın kitabında son bir kural var. Biri bir günü geri verecekse o günü nasıl geçirdiğini anlatmalı.'),
  scene('aether-boss', 'Unutulmuş bir gün',
    'Herkes kahramanlıklarını anlatır. Bana sıradan bir günü anlatabilir misin? Birini beklediğin, belki de hiçbir şey yapmadığın bir günü.',
    'Bu Narin’i nasıl kurtaracak?', 'Eksik gün boş kaldığı için geçmiyor. Onu küçük anılarla doldurursak akşam olacak. O da evine dönebilecek.',
    path('Yolda tanıştığımız insanları anlatalım.', 'Rozetinle birlikte üç kişinin sesini ve dört farklı türün hikâyesini getir.', 'Kitap kendi kendine yazmaya başladı. Bir köprü, bir saksı, gümüş bir kaşık…', 'leader', ['interview', 3], ['species', 4]),
    path('Sessiz bir yürüyüşü hatırlayalım.', 'Rozetinle yirmi iki ayrı noktayı gez. Eşya kullanmadan üç zafer kazan. Sonra birlikte sessizce otururuz.', 'Boş sayfada yürüdüğün yol belirdi. Yolun sonunda gün batıyor.', 'leader', ['land', 22], ['survive', 3]),
    'Son ışık zirveye vurdu. Red seni bekliyor. Ona mektup götürmene gerek yok. Bu kez mektup sensin.'),
  scene('apex-elite-1', 'Rüzgârın sustuğu an',
    '… Bir gün boyunca sesimi vermiştim. Şimdi geri geldi. Ne kadar garip. Söylemek istediğim ilk şey bir özür.',
    'Kime özür borçlusun?', 'Narin’e. İlk mektubu ben gönderdim. Bir dostumla son kez yürümek için bir gün daha istemiştim.',
    path('Özrünü kendin söyle.', 'Yanımda kal. İki düello ve üç vahşi karşılaşma boyunca konuşmamı prova edeceğim.', 'Red ilk cümlede duraksadı. Ardından bütün dağı dolduran bir ses duyuldu. “Seni affettim.”', ['duel', 2], ['wild', 3]),
    path('Birlikte son kez yürüyelim.', 'İki kişiyle yola çık. Yirmi ayrı yerden geç. İki takım zaferiyle fenerin önüne dön.', 'Rüzgâr ayak izlerinizi kapatmadı. İkinizin yanında üçüncü bir iz var.', ['land', 20], ['team', 2], 'sign'),
    'Şampiyon feneri yakmaya hazırlanıyor. Yukarı çık. Onun da son bir mektubu var.'),
  scene('apex-boss', 'Yedinci fener',
    'Bütün mektuplar yerine ulaştı. Bir tanesi hariç. Kırk yıl önce yazdığın şu mektubu tanıyor musun?',
    'Ben o zaman burada değildim.', 'Yarın yazacaksın. İlk yolculuğuna çıkan birine. İçine bir harita koyarsan fener bütün gece yanacak. Boş bırakırsan yolu kendi bulacak.',
    path('Haritayı herkes için bırakacağım.', 'Son rozeti taşı. Üç farklı sunakta ışığı kontrol et ve dört farklı türle karşılaşmanı tamamla. Artık yol senden sorulacak.', 'Fener yandı. Kıyıya kadar uzanan her evin eşiğinde küçük bir ışık belirdi.', 'leader', ['shrine', 3], ['species', 4]),
    path('Bir isim yazıp mektubu kapatacağım.', 'Son rozeti taşı. İki dostunla konuş, üç zaferde takımını koru ve kampa dön. Mektubu orada mühürleriz.', 'Fenerin camını kapattın. Gökyüzünde daha önce görmediğin binlerce yıldız var.', 'leader', ['interview', 2], ['clean', 3], 'witness'),
    'Sabah çayırda bir çocuk ilk kez köprüden geçti. Cebinde yarının tarihini taşıyan bir zarf buldu. Bu kez zarfın altında bir imza vardı.'),
]

export function epilogue(choices: number[], name: string) {
  const shared = choices.filter(p => p === 0).length
  const home = shared >= 9
    ? 'Kıyıdaki herkes rıhtıma geldi. Narin gemiden inerken Serena kalabalığın arasından iki kısa, bir uzun ıslık çaldı. Maya çiçeğiyle oradaydı.'
    : 'Kıyıda yalnızca iki sandalye vardı. Narin ile Serena sabaha kadar oturdular. Maya ertesi gün kapısında taze bir deniz çiçeği buldu.'
  return home + (choices[choices.length - 1] === 0
    ? ' Leo fenerin altına ilk haritayı astı. Köşesinde senin imzan vardı, ' + name + '.'
    : ' Leo boş kâğıdı sakladı. Yıllar sonra kendi haritasını çizdiğinde ilk köprüye senin adını verdi, ' + name + '.')
}
