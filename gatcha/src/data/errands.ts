import { campaign, goalParts, type Goal } from './campaign'
import { WORLD_REGIONS } from './worldMaps'

export type QuestArchetype = 'explore' | 'battle' | 'hunt' | 'field'

export const QUEST_ARCHETYPE_LABEL: Record<QuestArchetype, string> = {
  explore: 'Keşif',
  battle: 'Savaş',
  hunt: 'Av',
  field: 'Saha',
}

export function questArchetype(goals: readonly Goal[]): QuestArchetype {
  const tasks = goals.map(g => goalParts(g)[0])
  if (tasks.some(t => t === 'duel' || t === 'leader' || t === 'team' || t === 'clean' || t === 'survive')) return 'battle'
  if (tasks.some(t => t === 'wild' || t === 'catch' || t === 'species' || t === 'trio' || t === 'trail' || t === 'mark')) return 'hunt'
  if (tasks.some(t => t === 'interview' || t === 'talk' || t === 'camp' || t === 'sign' || t === 'shrine' || t === 'buy' || t === 'call' || t === 'witness' || t === 'partnerSite')) return 'field'
  return 'explore'
}

function job(title: string, intro: string, closing: string, ...goals: Goal[]) {
  return { title, intro, closing, goals }
}

const requests: Record<string, ReturnType<typeof job>[]> = {
  'meadow-scout-1': [
    job('Delikli yapraklar', 'Yaprakları örnek diye koparmayalım. Dört ayrı çim karesine bakıp kaçında ısırık var söyle.', 'Dördü de farklı! İlk saha çizimimi senin sayende yaptım.', ['habitat', 4]),
    job('Ay ışığında sayım', 'Gündüz saydıklarım geceleri yer değiştiriyor. Gece bir tur atıp iki yabaniyle ilgilenir misin?', 'Uykuya dalınca yaprakların altına geçiyorlarmış. Bu kez sayım tuttu.', ['night', 7], ['wild', 2]),
    job('Küçük iz sürücü', 'Sarı bir iz görürsen sonuna kadar takip et. Yolun sonuna ne çizmem gerektiğini bilmek istiyorum.', 'Kayıp sayfanın köşesine minik bir pati çizdim. Altında adın var.', 'trail'),
  ],
  'meadow-scout-2': [
    job('Gezgin polenler', 'İki farklı türün tüylerindeki polenleri karşılaştırabilir misin? Çiçeğin nereden geldiğini bulacağım.', 'Aynı sarı toz! Demek bahçemizin sınırı tam derenin ötesi.', ['species', 2]),
    job('Saksı nöbeti', 'Batıdaki evden su alıp köprüye kadar gidebilir misin? Yeni fidanları oraya dikeceğim.', 'Kökleri tutmuş. İlk çiçek açınca birini senin için ayıracağım.', 'camp', ['bridge', 2]),
    job('Arkadaş aranıyor', 'Eevee oyun oynamak istiyor. Yanında yeni bir arkadaşla dönsen?', 'Bak, ilk kez oyuncağını bir başkasına verdi.', 'catch'),
  ],
  'meadow-boss': [
    job('Gölgelerin boyu', 'Öğrencilerim için gündüz gölge haritası çıkarıyorum. On ayrı yerden ölçü getir.', 'Öğle vakti bu çizimin üstünde antrenman yapacağız.', ['day', 10]),
    job('İlk yardım dersi', 'Öğrencilerime savaştan sonra dinlenmeyi de öğret. Bir zafer kazanıp kampa dön.', 'Senin peşinden hepsi kampa gitti. İyi örnek oldun.', 'witness'),
    job('Yedek kaptan', 'Takımından başka birine de sahada söz hakkı ver. Bunu iki zaferde dene.', 'Sırası gelenin gözleri nasıl parlıyor gördün mü?', ['team', 2]),
  ],
  'coast-sailor-1': [
    job('Kuru ayakla', 'Köprülerin dört ayrı tahtasını yokla. Güverteyi tamir ederken hangi ağacı kullanacağımı seçeyim.', 'Eski tahtaların sesi bile denize dayanacaklarını anlatıyor.', ['bridge', 4]),
    job('Gemi kumanyası', 'Dükkâna uğrayacaksan kendine bir şey al. Dönüşte fiyatları bana söylersin.', 'Bu fiyatlarla tayfayı doyurmak için biraz daha çalışmam gerekecek.', 'buy'),
    job('Kayıp tayfa', 'Kıyıdaki iki eğitmene uğra, sonra tabelayı kontrol et. Buluşma yerini karıştırmış olabiliriz.', 'Hepimiz aynı yerde farklı saatlerde beklemişiz!', ['talk', 2], 'sign'),
  ],
  'coast-ace-2': [
    job('Suyun hafızası', 'Bir vahşi savaşın bıraktığı pati işaretini incele. Dalgalar onu nasıl siliyor merak ediyorum.', 'Kumun üstündeki iz gitmiş ama resmi defterimde kaldı.', 'mark'),
    job('Çifte dalış', 'İki farklı tür yakalayıp suya ilk tepkilerini gözlemler misin?', 'Biri korktuğunda ötekinin yanına sokuldu. Tam dalış ekibi olacaklar.', ['trio', 2]),
    job('Gece fenerleri', 'Hava kararınca kıyıyı dolaş. Güneyde de altı ayrı yere bak. Kayalıklara fener dikeceğim.', 'Artık geç dönen kayıkların yolu aydınlık.', ['night', 9], ['south', 6]),
  ],
  'coast-boss': [
    job('Dümen sınavı', 'Çantaya uzanmadan iki zafer kazan. Bir elin dümende olduğunda ne yapacağını görmeliyim.', 'İlk fırtınada dümeni sana bırakırım.', ['survive', 2]),
    job('Sirenlerin sesi', 'Sunağı kontrol edip köprüdeki yankıyı dinle. Sis düdüğüyle karışmasın.', 'Sunağın sesini tanıdım. Düdüğün perdesini biraz düşürdüm.', 'shrine', ['bridge', 3]),
    job('Kıyı muhafızları', 'Bir eğitmenle düello kazan. Sonra en az iki farklı yabani türün davranışını kaydet.', 'Yeni nöbet çizelgesini gözlemlerine göre düzenleyeceğim.', 'duel', ['species', 2]),
  ],
  'mines-miner-1': [
    job('Çatlak ölçümü', 'Kristalli beş karede titreşimi ölç. Patlamadan önce hangileri çatlar öğrenelim.', 'Mavi damar ilk uyarıyı veriyor. Kaskına bir parça taktım.', ['habitat', 5]),
    job('Kayıp kask', 'Güneyde sekiz ayrı yere bakıp tabelaya uğra. Kaskımı bulan oraya haber bırakacaktı.', 'Kaskı kafamda buldum. Bunu vardiya defterine yazmasak?', ['south', 8], 'sign'),
    job('Vardiya yemeği', 'Dükkândan eksiklerini al, bir savaş kazan ve kampa dön. Çorba o zamana hazır olur.', 'İlk kepçeyi sana ayırdım. Dibini de Onix sıyırdı.', 'buy', 'witness'),
  ],
  'mines-ace-2': [
    job('Ses vermeden', 'Gece olmadan tünelleri öğren. Gece de altı ayrı yere uğra. Ayak seslerini kıyaslayacağım.', 'Gece tünelin duvarları bile nefes alıyor sanki.', ['day', 6], ['night', 6]),
    job('İki gölge', 'Bir savaşa iki arkadaşını sokup kazan. Hangi gölge kimin anlayabilir miyim bakalım.', 'Bu kez beni gerçekten yanılttın.', 'team'),
    job('Karanlıkta kalan', 'Bir sarı izi bitir. Ardından bir yabani yakala. Karanlıkta kaybolanların nereye gittiğini öğrenelim.', 'Geri dönüş yolunda kendi izlerini takip ediyorlarmış.', 'trail', 'catch'),
  ],
  'mines-boss': [
    job('Dayanıklılık deneyi', 'Üç zafer getir. Her birinde takımının tamamı ayakta kalsın.', 'Bu ekiple en derin şafta inilir.', ['clean', 3]),
    job('Maden haritası', 'Yirmi ayrı noktayı ve köprünün iki taşını haritaya işle.', 'Bak, çizdiğin yol kazmamın ucundaki çatlağın aynısı.', ['land', 20], ['bridge', 2]),
    job('Kristal korosu', 'Sunağı bir kez çağır. Dönüşte kristalli zemindeki üç ayrı titreşimi dinle.', 'Cevap gelmese bile taşlar şarkıyı hatırlıyor.', 'call', ['habitat', 3]),
  ],
  'caldera-ace-1': [
    job('Közün rengi', 'Bir savaş izi bul ve incele. Sonra çantanı kullanmadan bir savaş kazan.', 'Bu sıcaklıkta kestanelerin yanması artık imkânsız.', 'mark', 'survive'),
    job('Öğle ateşi', 'Gündüz dokuz ayrı kareye bas. Bir de kuzeyden iki farklı canlının izini getir.', 'Küllerin üstündeki gölgeye göre pişirme süresini ayarladım.', ['day', 9], ['north', 5], ['species', 2]),
    job('Ocak başı', 'Üç karşılaşmayı tamamla ve kampa dön. Ocağı kimseyi ürkütmeyecek yere taşıyalım.', 'Yeni ocak yerini beğendiler. Etrafında şimdiden uyuyanlar var.', ['wild', 3], 'witness'),
  ],
  'caldera-ace-2': [
    job('Kanat açıklığı', 'Üç köprü taşını ve güneyde yedi ayrı noktayı ölç. İniş alanının eni yeterli mi?', 'İlk kez kuyruğu bir yere çarpmadan indi!', ['bridge', 3], ['south', 7]),
    job('Eşli uçuş', 'İki arkadaşını aynı savaşta kullanarak kazan. Bir eğitmeni de yen. Havada uyum böyle başlar.', 'Biri yorulduğunda öteki öne geçmeyi öğrendi.', 'team', 'duel'),
    job('Yuvaya dönüş', 'İki farklı tür yakala. Dönüşte kampa da uğra. Yeni yolcuları dinlendirelim.', 'Kanat seslerine alışmaları uzun sürmedi.', ['trio', 2], 'camp'),
  ],
  'caldera-boss': [
    job('Lav nöbeti', 'Bir gece turu yap. İki zaferde bütün takımın ayakta kalsın.', 'Ateş sönmeden nöbeti bitirdik.', ['night', 8], ['clean', 2]),
    job('Kül habercisi', 'Üçümüzle de yerimizde konuş. Sonra sunağın çevresini kontrol et.', 'Herkes güvende. Bu gece rahat uyuyabilirim.', ['talk', 3], 'shrine'),
    job('Isı kalkanı', 'İki düelloyu ve çantasız bir zaferi kayda geçir. Yeni eldivenleri deneyeceğim.', 'Dikişler hâlâ sağlam. Bir çift de sana dikeceğim.', ['duel', 2], 'survive'),
  ],
  'aether-oracle-1': [
    job('Kırık saat', 'Hem gündüz hem gece beşer ayrı noktadan geç. Zamanın ilk nerede durduğunu arıyorum.', 'Çatlak saatin içinde bir kum tanesi sıkışmış.', ['day', 5], ['night', 5]),
    job('Yarınki konuk', 'Sunağa çağrı yap ve yeni bir yabani yakala. Masaya bir tabak daha koyayım mı?', 'Sandalyeyi çektiğimde çoktan oturmuştu.', 'call', 'catch'),
    job('Kayıp dakika', 'Yirmi ayrı yeri say ve tabelayı oku. Sayının eksildiği satırı arıyorum.', 'Son satırda minicik bir “bir” saklıymış.', ['land', 20], 'sign'),
  ],
  'aether-ace-2': [
    job('Nöbetçinin yemini', 'Üç kez savaş çantasına dokunmadan kazan. Dinlenmek için de kampa uğra.', 'Kılıcımı sana emanet edebilirim.', ['survive', 3], 'camp'),
    job('Köprüdeki yankı', 'Dört ayrı köprü taşı ve bir savaş izi bul. Geri dönen seslerin peşindeyim.', 'Her yankı bir adım geriden geliyormuş.', ['bridge', 4], 'mark'),
    job('Sessiz takip', 'Sarı noktaları sırayla bitir ve bir düelloyu kazan. Nöbet kulelerinin yerini sınayalım.', 'Ben bile sesini ancak döndüğünde duydum.', 'trail', 'duel'),
  ],
  'aether-boss': [
    job('Boş sayfa', 'Üç farklı türle karşılaşmanı tamamla ve birini yakala. Taşın boş yüzüne resimlerini çizeyim.', 'Çizgileri bitirir bitirmez taşın öteki yüzü ışıldadı.', ['species', 3], 'catch'),
    job('Yolun iki ucu', 'Kuzeyde ve güneyde sekizer farklı kareye git. Aradaki köprülerden de iki taş seç.', 'İlk ve son noktayı birleştirince eski bir takımyıldız çıktı.', ['north', 8], ['south', 8], ['bridge', 2]),
    job('Ayna dersi', 'İki zaferde arkadaşlarına da sıra ver. Üçümüzün fikrini yerinde al.', 'Aynada ilk kez hepimizi aynı anda gördüm.', ['team', 2], ['talk', 3]),
  ],
  'apex-elite-1': [
    job('Bir nefes', 'İki düello. Bir kamp dönüşü. Geri kalanı sonra konuşuruz.', '… İyi ki geldin.', ['duel', 2], 'witness'),
    job('Üç rüzgâr', 'Üç sunağın üçünü de bul. Çağırmana gerek yok. Sadece dinle.', 'En sessiz olan en uzaktan geliyor.', ['shrine', 3]),
    job('Bulutların üstü', 'Gece sekiz ayrı yere bas. İki farklı tür yakala. Hangisi yıldızlara bakacak?', 'İkisi de. Tıpkı bizim gibi.', ['night', 8], ['trio', 2]),
  ],
  'apex-boss': [
    job('Son ders', 'Dört zafer boyunca takımından kimse bayılmasın. Sonunda bir eğitmeni de yenmiş ol.', 'Gücün kadar sabrını da hatırlayacağım.', ['clean', 4], 'duel'),
    job('Zirve atlası', 'Yirmi beş farklı noktayı işaretle. Dört yabani türü kaydet. Buraya ilk kez gelenlere bir atlas yapalım.', 'İlk baskının ilk sayfasında senin rotan var.', ['land', 25], ['species', 4]),
    job('Dönüş hazırlığı', 'Bir sunak çağrısı yap. İki yoldaşınla tek bir zafer kazanıp dinlenmeye dön.', 'Yol bitti sanıyorsan arkana bak. Birileri seni takip ederek buraya kadar geldi.', 'call', 'team', 'witness'),
  ],
  // v0.6 ile haritalara eklenen 12 yeni eğitmen için bölgeye özel görevler
  'meadow-ranger-3': [
    job('Koruluk devriyesi', 'Doğu koruluğunda üç farklı çim karesini kontrol et ve bir vahşi Pokémon ile karşılaş.', 'Rota temiz görünüyor. İzci defterime adını işledim.', ['habitat', 3], 'wild'),
  ],
  'meadow-ace-4': [
    job('Çayır sınavı', 'Salon liderine çıkmadan önce bir düello kazan ve takımından kimse bayılmasın.', 'Disiplinin yerinde. Leader Sylvan seni ciddiye alacaktır.', 'duel', 'clean'),
  ],
  'coast-fisher-3': [
    job('Gelgit ağı', 'Kıyıda bir vahşi yakala ve kuzeyde beş farklı kareyi kontrol et.', 'Dalgalar bugün cömert. Suyun rengi değişmeden geri döndün.', 'catch', ['north', 5]),
  ],
  'coast-ace-4': [
    job('Mercan provası', 'Çantanı kullanmadan bir savaş kazan ve bir eğitmeni daha yen.', 'İki fırtına arasında sakin kalabilen nadir eğitmenlerdensin.', 'survive', 'duel'),
  ],
  'mines-geologist-3': [
    job('Damar analizi', 'Kristal zeminde dört farklı kareyi incele ve iki farklı türü gözlemle.', 'Maden haritasındaki titreşimleri artık çok daha net okuyorum.', ['habitat', 4], ['species', 2]),
  ],
  'mines-ace-4': [
    job('Derin vardiya', 'İki takım üyesini aynı zaferde savaştırıp ardından kampta dinlen.', 'Madenin derinlerinde dayanışma her kalkan kadar değerlidir.', 'team', 'camp'),
  ],
  'caldera-blacksmith-3': [
    job('Kızgın örs', 'Savaş izi inceleyip dükkândan bir eksik malzeme al.', 'İyi ekipman kadar doğru zamanlama da çeliği sertleştirir.', 'mark', 'buy'),
  ],
  'caldera-ace-4': [
    job('Kül düzeni', 'İki farklı zaferde takımından kimse bayılmasın.', 'Ateşin ortasında tek bir gedik vermeden durmayı başardın.', ['clean', 2]),
  ],
  'aether-scholar-3': [
    job('Rün ölçümü', 'Gündüz ve gece dörder farklı karede taşların enerjisini kaydet.', 'Veriler örtüşüyor. Harabe saati bir dakika daha netleşti.', ['day', 4], ['night', 4]),
  ],
  'aether-ace-4': [
    job('Gölge dengesi', 'Bir eğitmeni yen ve iki farklı türü yakalayarak gözlemle.', 'Işık ve gölge arasında doğru dengeyi kurmuşsun.', 'duel', ['trio', 2]),
  ],
  'apex-veteran-2': [
    job('Zirve kanatları', 'Üç köprü karesinden geç ve bir sarı izi sonuna kadar takip et.', 'Ejderha rüzgârının yönünü benden bile çabuk okudun.', ['bridge', 3], 'trail'),
  ],
  'apex-ace-3': [
    job('Son taktik', 'Eşya kullanmadan iki savaş kazan ve bir düellodan galip çık.', 'Artık Cynthia’nın merdivenine çıkmaya fazlasıyla hazırsın.', ['survive', 2], 'duel'),
  ],
}

export const errands = WORLD_REGIONS.flatMap(region =>
  region.npcs
    .filter(npc => requests[npc.id])
    .flatMap(npc => requests[npc.id].map((item, i) => ({
      ...item,
      id: 'side-' + npc.id + '-' + i,
      region: region.id,
      owner: npc.id,
    }))),
)

export { campaign }
