import { WORLD_REGIONS } from './worldMaps'
import type { Goal } from './campaign'
import { findPokedexTemplate } from './fullPokedexDb'

export const paths = {
  Fire: {
    name: 'Fener bekçileri', skill: 'Karanlık geçitleri aydınlat, ısıyla mühürleri aç.',
    first: 'Laboratuvarda lambalar sönünce önce senin gölgeni aramıştı. Şimdi avucuna küçük bir ışık bırakıyor.',
    last: 'Bir zamanlar iki adım önünü aydınlatan ışık şimdi vadinin tamamına vuruyor. Yine de ilk aydınlattığı yer senin ayak ucun.',
    ending: 'Fener söndüğünde avucunda kalan ışığı bir çocuğun lambasına taşıdınız. Artık kimse karanlıkta yola çıkmayacak.',
  },
  Water: {
    name: 'Batık posta', skill: 'Su altındaki kalıntıları araştır, yangınları söndür.',
    first: 'Laboratuvardaki su kabına dokunduğun günü hatırlıyor. Burnuyla iki küçük halka çiziyor. İlk selamınız buydu.',
    last: 'Durgun suya iki küçük halka daha düşüyor. Birbirine değdikleri yerde laboratuvarın penceresini görür gibi oluyorsun.',
    ending: 'Kıyıya vuran son şişenin içinden kuru bir mektup çıktı. İlk satırında ikinizin de adı vardı.',
  },
  Grass: {
    name: 'Köklerin dili', skill: 'Zehirli bitkileri ayırt et, kayıp orman yollarını iyileştir.',
    first: 'İlk gün önlüğüne takılan tohumu avucuna bırakıyor. Kabuğunda ince bir çatlak var. Birlikte toprağa gömüyorsunuz.',
    last: 'Sakladığınız yaprağın damarları bir yol haritası gibi açılıyor. İlk filizi diktiğiniz yere giden çizgiyi hemen tanıyorsun.',
    ending: 'Yolun iki yanına ektiğiniz tohumlar aynı gece açtı. Sabah ilk yolcuları çiçeklerin kokusu karşıladı.',
  },
  Electric: {
    name: 'Kayıp sinyaller', skill: 'Sessiz telsizleri çalıştır, şifreli çağrıları çöz.',
    first: 'İlk buluşmanızdaki gibi saçların dikiliyor. İki kısa kıvılcım, bir uzun. Bu defa cevabı sen veriyorsun.',
    last: 'Gökyüzündeki parıltıların arasından yalnız size ait olan ritmi seçiyorsun.',
    ending: 'Dağın öteki ucundan iki kısa, bir uzun ses geldi. Birlikte kurduğunuz hat üzerinden ilk yolcu evine haber verdi.',
  },
  Normal: {
    name: 'Sessiz patiler', skill: 'Kokuları ve ayak izlerini takip et, saklı yollar bul.',
    first: 'Yeni sesini ilk kez duyuyorsun. Bir an durup bileğini kokluyor, sonra laboratuvarda yaptığı gibi başını dizine yaslıyor.',
    last: 'İlk karşılaştığınız günü hatırlatan o tanıdık adımlarla yanına geliyor.',
    ending: 'Hiçbir haritada görünmeyen bir patikadan eve döndünüz. Yolun sonunda sizi arayan küçük ayak izleri vardı.',
  },
}
export type PartnerPath = keyof typeof paths
export function routeOf(origin: string): PartnerPath {
  const type = findPokedexTemplate(origin)?.types[0]
  return type === 'Grass' || type === 'Water' || type === 'Fire' || type === 'Electric' ? type : 'Normal'
}

function site(x: number, y: number, title: string, intro: string, clue: string, right: string, wrong: string,
  closing: string, ...extra: Goal[]) {
  return { x, y, title, intro, clue, right, wrong, closing, goals: ['partnerSite', ...extra] as Goal[] }
}

// Her sıra dünya haritasındaki bölge sırasını izler. İşaretler ortak ipuçlarının dışında kalır.
const routes: Record<PartnerPath, ReturnType<typeof site>[]> = {
  Fire: [
    site(5,7,'Sönük kandil','Patikanın daraldığı yerde eski bir kandil var. Rüzgâr alttan esiyor. Kimse yaktığı alevi koruyamadı.',
      'Cam sağlam. Fitil kuru. Aşağıdaki delikten içeri soğuk hava vuruyor.', 'Deliği kapatıp fitili yak', 'Ateşi alttan üfle',
      'Işığın altında bir taş kapı belirdi. Üzerine iki küçük gölge kazınmış. Biri senin boyunda.'),
    site(6,8,'Sis nöbeti','Karaya oturan teknenin fenerine ışık götür. Köprüden de iki sağlam tahta seç.',
      'Kırmızı cam limanı, beyaz cam açık denizi gösteriyor. Kayık eve dönmek istiyor.', 'Kırmızı camı aydınlat', 'Beyaz camı aydınlat',
      'Kayık yanaştı. Küreklerin arasında hâlâ yanan bir madenci lambası vardı.', ['bridge',2]),
    site(5,11,'Kör galeri','Tünelin içindeki meşale yuvalarını bul. Dört kristalden yansıyan ışığı takip et.',
      'Tavanda kurum var. Aşağıdaki cilalı levha gün ışığını tünelin derinine taşıyor.', 'Levhanın önünde ışık yak', 'Tavanı ısıt',
      'Mağaranın sonundaki raylara ışık düştü. Yolculardan biri oraya küçük bir güneş çizmiş.', ['habitat',4]),
    site(3,10,'Balmumu geçidi','Mektupların saklandığı kapıyı aç. İki savaşta da kimse bayılmasın.',
      'Mühür balmumu. Arkasında incecik bir kâğıt görünüyor.', 'Mührü yavaşça ısıt', 'Kapıyı ateşe ver',
      'Zarf sapasağlam çıktı. İçinde harabelerdeki ocakların sırası yazıyor.', ['clean',2]),
    site(4,12,'Gölge saati','Taş kadranın kayıp ibresini bul. Güneş varken sekiz noktadan bak.',
      'Taşın batısında ince bir çizgi var. İbrenin gölgesi oraya düşmeli.', 'Doğudan ışık tut', 'Batıdan ışık tut',
      'Gölgede zirvenin çizimi belirdi. En yüksek noktasına küçücük bir fitil takılmış.', ['day',8]),
    site(7,12,'Son kıvılcım','Dağın ilk ateşini uyandır. Yol boyunca üç farklı yabani türü gözlemle.',
      'Kuru yosunun üzerinde ağır odunlar var. Hava girecek boşluk kalmamış.', 'Odunları aralayıp yosunu tutuştur', 'Ağır odunları bastır',
      'Aşağıdaki her pencerede bir ışık yandı. Sonuncusu laboratuvarın penceresiydi.', ['species',3]),
  ],
  Water: [
    site(4,10,'Dere postası','Köprünün ucunda bir şişe dönüp duruyor. Mantarını kaybetmeden onu kıyıya çıkarabilir misiniz?',
      'Şişe akıntıya karşı sıkışmış. Kıyıya bakan tarafı açık.', 'Arkadan küçük bir dalga gönder', 'Şişeyi dibe bastır',
      'Şişedeki çizim bir çan kulesine ait. Bu çayırda hiç kule olmadı. Denizin altına bakmalıyız.'),
    site(6,12,'Batık çan','Sığlığın altındaki kalıntıları araştır. İki farklı türün nereden geçtiğini izle.',
      'Çanın ağzında hava sıkışmış. Yandaki delikten tek tük kabarcık çıkıyor.', 'Çanı yana yatır', 'Çanı dik tut',
      'Çanın içinde oyulmuş bir maden haritası buldunuz. Su yolu dağın kalbine kadar uzanıyor.', ['species',2]),
    site(6,6,'Yeraltı suyu','Eski tulumbayı çalıştır. Sonra kampta suyun temizliğini kontrol ettir.',
      'Kuyuda su var ama pompanın borusu hava dolu.', 'Boruyu suyla doldur', 'Boş kolu hızla çevir',
      'İlk kovadan küçük bir itfaiye rozeti çıktı. Arka yüzü kül kaplı.', 'camp'),
    site(4,9,'Kül nöbeti','Sönmemiş dallar rüzgârı bekliyor. Yangını durdur ve güneyde altı yeri denetle.',
      'Kıvılcımlar kuru otlara doğru uçuyor. Lav yatağından buhar yükseliyor.', 'Kuru otları ve dalları ıslat', 'Lavı suya boğ',
      'Son köz de söndü. Külün altında mavi bir çeşme taşı buldunuz.', ['south',6]),
    site(7,9,'Ters çeşme','Suyu yeniden havuza döndür. Üç köprü taşındaki kanallara bak.',
      'Yukarı çıkan su çatlak borudan kaçıyor. Aşağıdaki oluk kuru.', 'Çatlağı kapatıp oluğu doldur', 'Oluğu tıka',
      'Havuza düşen ilk damla, zirvede donmuş bir mektubun görüntüsünü taşıyordu.', ['bridge',3]),
    site(9,9,'Buzdaki adres','Zarfın mürekkebini koruyarak buzu çöz. İki zaferde çantaya dokunma.',
      'Kâğıt ince, buz yalnızca kenarlarından tutuyor.', 'Kenarları damla damla çöz', 'Ortaya basınçlı su tut',
      'Adresi tanıdım. Bu mektup laboratuvara gidiyor. Postacı olarak ikinizin adı yazılmış.', ['survive',2]),
  ],
  Grass: [
    site(6,8,'Mor benekler','Çayırda iki benzer ot yetişiyor. Zehirli olanı işaretle ki küçükler dokunmasın.',
      'Isırılmamış yaprakların altında mor benekler var. Yeşil yapraklarda tırtıllar besleniyor.', 'Benekli otların çevresini çevir', 'Yeşil yaprakları sök',
      'Orman yeniden nefes aldı. Otlar çekilince eski bir patika göründü. Ucunda tuz kokan bir tohum duruyor.'),
    site(4,11,'Tuz bahçesi','Kıyıdaki fideleri kurtar. Beş çim karesinde sağlam kök ara.',
      'Fidelerin denize bakan tarafları kurumuş. Köklerde tuz birikmiş.', 'Tatlı suyla kökleri yıka', 'Deniz suyuyla sula',
      'En küçük fidan bile doğruldu. Birinin kökünden siyah maden tozu döküldü.', ['habitat',5]),
    site(4,10,'Karanlıkta filiz','Tünele temiz hava getir. İki vahşi karşılaşmayı başarıyla tamamla.',
      'Sarmaşık bir çatlağa uzanıyor. Tek hava akımı oradan geliyor.', 'Köklerle çatlağı genişlet', 'Çatlağı yapraklarla ört',
      'Yapraklar ilk kez kıpırdadı. Rüzgâr dağdan kül taşıyor.', ['wild',2]),
    site(4,11,'Külün altında','Yanan koruya hayat ver. Altı güney karesinde toprağı kontrol et.',
      'Toprak yüzeyi sıcak ama taşların gölgesinde nem var.', 'Tohumları gölgeye bırak', 'Tohumları sıcak küle serp',
      'İlk yaprak taşa tutundu. Damarlarında harabelerdeki bir sütunun deseni var.', ['south',6]),
    site(2,9,'Gizli patika','Sarmaşıkların gizlediği yolu aç. Yerinde iki eğitmenle konuş.',
      'Kırılan kökler anında geri çıkıyor. Güneş vurunca dallar yana dönüyor.', 'Yaprakları güneşe yönelt', 'Kökleri kopar',
      'Yeşil bir kemerin altından geçtiniz. Yerde dağın zirvesinden gelen beyaz polen var.', ['talk',2]),
    site(4,12,'İlk orman','Zirveye tutunacak ilk ağacı dik. Üç farklı türle karşılaşmayı tamamla.',
      'Kar her sabah doğudan eriyor. Batıdaki taşlar gün boyu donuyor.', 'Doğu yamacına kök sal', 'Batı taşlarına ek',
      'Yıllar sonra buradan geçen herkes o ağacın gölgesinde dinlenecek.', ['species',3]),
  ],
  Electric: [
    site(7,5,'Kesik tel','Telgraf teli kopmuş. Karşı kıyıdan gelen iki kısa, bir uzun çağrıya cevap ver.',
      'Levhadaki kuralı okuyorsun. Gelen ritmi aynen geri gönder.', 'Kısa, kısa, uzun', 'Uzun, kısa, kısa',
      'İlk mesajı aldık. “Kıyı istasyonu su altında.” Kim göndermiş olabilir?'),
    site(9,7,'Islak telsiz','Eski vericiyi kurtar. Kıyıdaki iki kişiyle yüz yüze konuş.',
      'Tuzlu su pil yuvasına girmiş. Kenarda kuru bir bez var.', 'Önce pili çıkarıp kurut', 'Islak devreye akım ver',
      'Parazitin arasından bir kazma sesi geliyor. Hat madenlere uzanıyormuş.', ['talk',2]),
    site(8,6,'Ray anahtarı','Sinyali vagonlara ulaştır. Dört ayrı kristalde gerilimi ölç.',
      'Bakır ray aşağıdaki vagona gidiyor. Diğer ray iki adım sonra kesiliyor.', 'Bakır raya sinyal gönder', 'Kesik raya bağlan',
      'Vagon yola çıktı. İçinde dağdaki gözcülere giden yedek bir sigorta var.', ['habitat',4]),
    site(8,7,'Yıldırım direği','Gözcü direğini koru. İki zafer boyunca takımını ayakta tut.',
      'Bir kablo toprağa, diğeri gözcü kulübesine gidiyor.', 'Akımı toprağa yönelt', 'Kulübeye yönlendir',
      'Fırtına geçince harabelerden bir melodi duyuldu. Üç nota, sonra sessizlik.', ['clean',2]),
    site(7,10,'Eksik nota','Bozuk kaydı tamamla. İki köprü taşından yankıyı dinle.',
      'Kayıt bir ileri bir geri çalıyor. İlk üç ses ince, kalın, ince.', 'Kalın sesle devam et', 'İnce sesi tekrarla',
      'Bir kapı ziliymiş. Zirveye kadar her istasyondan aynı cevap geldi.', ['bridge',2]),
    site(6,11,'Eve bağlantı','Son hattı kur ve iki düello kazan. İlk mesajı sen göndereceksin.',
      'İletim için beyaz ışığın sabitlenmesi gerekiyor. Şu an yanıp sönüyor.', 'Işık sabitlenince gönder', 'Hemen akım ver',
      '“Sesiniz geliyor.” Bu iki kelime için altı istasyonu ayağa kaldırdık.', ['duel',2]),
  ],
  Normal: [
    site(5,8,'İkinci ayak izi','Küçük bir yolcu sürüsünü kaybetmiş. Çataldaki izlere birlikte bakın.',
      'Soldaki izlerde yağmur suyu var, sağdakiler kupkuru. Yağmur biraz önce durdu.', 'Sağdaki taze izleri kokla', 'Soldaki izlere dön',
      'Ailesini buldu! Boynundaki deniz kabuğundan bir harita parçası düştü.'),
    site(3,9,'Kumda saklambaç','Kayıp çantayı bul. Güneyde altı ayrı noktada iz ara.',
      'Islak izler suya kadar gidiyor. Çantanın deri kokusu kayalıkların arkasından geliyor.', 'Kokuyu izle', 'Suya doğru koş',
      'Çantada bir madenci eldiveni var. Parmak uçları yepyeni, avuç içi aşınmış.', ['south',6]),
    site(4,12,'Yankısız duvar','Kapanan galerinin arkasını araştır. İki vahşi karşılaşmada başarılı ol.',
      'Sağ duvar tok ses çıkarıyor. Solda boşluğa düşen bir taş duyuyorsun.', 'Soldaki boşluğu dinle', 'Sağ duvarı kaz',
      'Gizli yol bir yük asansörüne çıktı. Tuşlardan biri is kaplı.', ['wild',2]),
    site(3,11,'Kül izleri','Küller soğumadan yolcunun yönünü bul. Kampta izlerin kopyasını bırak.',
      'Bir iz rüzgârla dolmuş. Diğerinin kenarları hâlâ keskin.', 'Keskin kenarlı izi izle', 'Dolu izin peşine düş',
      'Yolcu bir mektup bırakmış. Mürekkebi yok ama kâğıt lavanta kokuyor.', 'camp'),
    site(5,12,'Kokusuz oda','Mektubun sahibini ara. Üç kişiyle yerinde konuş.',
      'Bütün odalar aynı görünüyor. Birinin eşiğinde kurumuş lavanta var.', 'Lavantalı eşiği kokla', 'En büyük kapıyı aç',
      'Bir çocuğun odası. Yatağın üzerinde zirveye bakan bir dürbün duruyor.', ['talk',3]),
    site(3,11,'Dönüş izi','Son kayıp yolcuyu eve götür. Yol boyunca iki kez takımını değiştirerek kazan.',
      'Küçük yolcu çok korkmuş. Sen yaklaşınca geri çekiliyor, yoldaşına bakınca duruyor.', 'Yoldaşını önden gönder', 'Koşarak yaklaş',
      'Çocuk evine döndü. İlk izleri birlikte nasıl okuduğunuzu artık o da biliyor.', ['team',2]),
  ],
}

export const partnerMissions = (Object.keys(routes) as PartnerPath[]).flatMap(route =>
  routes[route].map((s, i) => {
    const region = WORLD_REGIONS.find(r => r.order === i + 1)!
    return { ...s, id: 'partner-' + route + '-' + region.id, route, region: region.id, owner: region.npcs[0].id,
      answers: (i + s.x) % 2 ? [s.right, s.wrong] : [s.wrong, s.right] }
  }))
export type PartnerMission = typeof partnerMissions[number]
