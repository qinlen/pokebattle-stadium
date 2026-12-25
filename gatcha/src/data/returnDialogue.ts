import type { Choice } from './trainerDialogue'
import type { EncounterPeriod } from '../utils/dayNight'

// Aynı kişiye geri dönüldüğünde oyuncunun önceki kararına göre cevap verir.
const memories: Record<string, [string, string, string, string, string]> = {
  'meadow-scout-1': ['Yeni bir iz buldun mu?',
    'Maya’yla birlikte çizdiğimiz haritadan üç kopya yaptım. Birini köprüye astım. Dün birisi üstüne dördüncü bir yol çizdi.',
    'O çiçeğin kökünü bir daha yokladım. Altında küçük bir kurşun kalem vardı. Ucuna diş izleri kazınmış.',
    'Yine mi saymaya başladın?', 'Şimdi dönüşleri sayıyorum. Çayırdan ayrılanların kaçının geri geldiğini. Sen iki kere sayılırsın.'],
  'meadow-scout-2': ['Çiçeğin hâlâ pusula gibi mi?',
    'Dün bütün çocuklar sırayla tuttu. Birinin elindeyken göğe döndü. Çocuk hiç şaşırmadı.',
    'Çiçeği taşımadığımıza sevindim. Bu sabah yanı başında bir tane daha açtı. İğneleri birbirini gösteriyor.',
    'Bir tohum ayırır mısın?', 'Cebinin dikişine çoktan bir tane sakladım. Denize yakın bir yer bulunca anlarsın.'],
  'meadow-boss': ['Arşivde bir şey değişti mi?',
    'Birinin masasına bir mürekkep hokkası bıraktım. İlk boş mektuba çocuklar resim çizdi. Postacı çizmişler.',
    'Yeminimi tutmama yardım ettin. Uzun zamandır ilk kez anahtarı cebime koymadan uyuyabildim.',
    'Sen kime yazardın?', 'Yirmi yaşındaki kendime. Ona birini dinlerken sözünü kesmemeyi öğretmek isterdim.'],
  'coast-sailor-1': ['Tekne su alıyor mu?',
    'Mürettebat sırayla aşağı iniyor. Herkes kendi evine açılan bir kapı gördüğünü söylüyor.',
    'Senin ambarda geçirdiğin geceden beri tek bir damla yok. Ama ayaklarımı kurutmadan uyuyamıyorum.',
    'Karada yaşamaya alıştın mı?', 'Hamak kurdum. Rüzgâr esince sallanıyor. Deniz tutmasın diye güverteye çıkıyorum.'],
  'coast-ace-2': ['O ritmi yine duydun mu?',
    'Kıyıdaki çocuklar öğrendi. Dalgıçlar suya inerken iki kısa, bir uzun çalıyorlar. Geri dönün demekmiş.',
    'Kaydı kimseye dinletmedim. İlk gece kendi nefesimi de duydum. İpin ucunda ben de varmışım.',
    'Bana öğretir misin?', 'Dudağını ısırma. Önce gülümse. Son notayı nefesin bitene kadar tut. İşte böyle.'],
  'coast-boss': ['Kolye şimdi kimde?',
    'Serena kayışını kısalttı. İlk kez gömleğinin dışında taşıyor. Limanda beni görünce kaldırıp gösterdi.',
    'Siyah taşın içinden çıkan fitili kolyeye doladım. Birbirlerine değince taş soğuyor.',
    'Bunu neden sakladın?', 'Bir çocuğun “annem nerede” diye sormasını önleyebileceğimi sandım. Sormayınca daha da zor oldu.'],
  'mines-miner-1': ['Vardiya çizelgesi düzeldi mi?',
    'Hakemle bütün saatleri yan yana koyduk. Öğle molasında hepsi aynı anda durdu. Bu kez kimse yemeğini aceleye getirmedi.',
    'Lambayı senden geri aldıktan sonra içindeki camı temizledim. Kadının gölgesi camın iki yanında da duruyordu.',
    'Çorban sıcak mı bari?', 'Bugün yanına bir tas daha koydum. Ötekini kimin içtiğini bulunca sana haber veririm.'],
  'mines-ace-2': ['Kardeşin bugün ne sayıyor?',
    'Kaydı anneme dinlettim. Önce sustu, sonra aynı ezgiyi mırıldandı. Bir çocuk şarkısıymış.',
    'Dokuzu öğretmeye başladım. Sekizden sonra gülüyor, başa dönüyor. Uzun zamandır gülüşünü duymamıştım.',
    'Yanında biraz oturayım mı?', 'Olur. Konuşmayalım. Bazen tam iki nefes arasına bir kelime sığıyor.'],
  'mines-boss': ['Şehir saati kaçta kaldı?',
    'Herkes doğduğu dakikayı işaretlemiş. Kadran şimdi rengârenk. Yelkovan her çizgide biraz oyalanıyor.',
    'Sen durdurduğundan beri her sabah aynı saatte madene gidiyorum. Saate hiç bakmadan. Bedenim biliyormuş.',
    'Lambayı alayım mı?', 'Bir gece daha kalsın. Kancanın altındaki küçük fidana ışık tutuyor.'],
  'caldera-ace-1': ['Bir satır daha hatırlıyor musun?',
    'Ezberlediğimiz sözleri kıvılcımlara okudum. Her biri ayrı bir yöne uçtu. Göğün her yerinde yazı var.',
    'Avucunda kalan mürekkebe bak. Elini ısıtınca parmak çizgilerin arasında küçük bir yol belirecek.',
    'Kâğıt biterse ne yaparsın?', 'Küle yazarım. Rüzgâr dünyanın en hızlı postacısı.'],
  'caldera-ace-2': ['Salamence yeni bir şey getirdi mi?',
    'İniş için çizdiğimiz daireye bir yığın çalı çırpı koydu. Sanırım yuva yapmaya karar verdi.',
    'O beşiğin başında nöbet tutuyor. Arada bir burnuyla hafifçe itiyor, tahta gıcırdamayı kesene kadar.',
    'Yorgun görünüyorsun.', 'Nöbeti paylaşmaya kalktım. Kanadının altına aldı, sabaha kadar kıpırdayamadım.'],
  'caldera-boss': ['Eldivenin dikişi neden sökülmüş?',
    'Zarfı mühürlerken ipin ucu balmumuna değdi. Çekmeye kıyamadım. Benden bir parça da onunla gitsin istedim.',
    'Sunak yarıldığında iki kenarını tutmaya çalıştım. Eldiven o kadar sıcak oldu ki karda bıraktım.',
    'Yenisini diker misin?', 'Eski dikişin izinden geçersem yine sökülür. Bu kez başka bir yol deneyeceğim.'],
  'aether-oracle-1': ['Üçüncü tabağı kaldırdın mı?',
    'Kaşığı masaya iple bağladım. Sabah kalktım, ipin ucunda küçük bir deniz kabuğu vardı.',
    'Mektubunun yanına bir kalem koydum. Her sabah bir kelime eksiliyor, ama kâğıt ağırlaşıyor.',
    'Çay kaldı mı?', 'İki bardak. Birini dün doldurdum, hâlâ sıcak. Seninkini daha yeni demledim.'],
  'aether-ace-2': ['Zırhın hafifledi mi?',
    'İmzaları attığımızdan beri merdivenleri ikişer çıkıyorum. İlk kez nöbet bittiğinde yürüyüşe çıkmak istedim.',
    'Dört vuruşun sesini taşıyorum. Zırhımı çıkarınca da duyuyorum. Bazen elimi göğsüme koyup sayıyorum.',
    'Nöbeti devralayım mı?', 'Biraz yanımda yürü. Tek başıma beklemektense iki kişi yürümeyi tercih ederim.'],
  'aether-boss': ['Anlattıklarımız kitapta kaldı mı?',
    'Kitabı kapatırken arasından bir kurdele düştü. Ucuna başkasının çocukluğu bağlanmış.',
    'O sessiz yürüyüşün çizgileri sayfanın dışına taştı. Sabah yerdeki halının üstünde de aynı desen vardı.',
    'Ben de bir şey ekleyebilir miyim?', 'Son yaprağı boş bıraktım. Eve döndüğünde bugün unuttuğun küçük bir ayrıntı için.'],
  'apex-elite-1': ['Yeniden konuşmak nasıl bir his?',
    'Özür diledikten sonra saatlerce konuştum. Beni dinleyen olmadı. Rüzgâra şimdiye kadar öğrendiğim bütün isimleri söyledim.',
    'Yürüdüğümüz yerdeki üçüncü izin başına oturdum. Konuşmadan önce ayak sesinin uzaklaşmasını bekledim.',
    'İlk söylediğin ismi hatırlıyor musun?', '… Seninkini söylemiştim.'],
  'apex-boss': ['Mektup yerine ulaştı mı?',
    'Leo’nun astığı haritanın önünde bir kuyruk var. Çocuklar ilk yolculuklarını parmaklarıyla prova ediyor.',
    'Çocuk kâğıdı ikiye katladı, bir gemi yaptı. Şimdi ilk yolcusunu bekliyor. Burnuna senin adını yazmış.',
    'Yine başa dönersek?', 'Bu defa köprünün öbür ucunda ben bekleyeceğim. İlk soruyu da ben sorarım.'],
}

export function afterword(owner: string, path: number): Choice {
  const [question, shared, privateAnswer, follow, detail] = memories[owner]
  return { question, answer: path === 0 ? shared : privateAnswer, next: [{ question: follow, answer: detail }] }
}

const rumors: Record<string, [string, string, string, string]> = {
  'verdant-meadow': ['Köprüdeki çocuklar ne oynuyor?', 'Gece köprüde kim ıslık çalıyor?', 'İki kıyı arasında birbirlerine haber yolluyorlar. Düdükleri yok. Birer yaprağı ortasından katlayıp üflüyorlar.', 'En küçüğü henüz ses çıkaramıyor. Öbürleri duymuş gibi cevap veriyor.'],
  'azure-coast': ['Kayıklar neden ters dönmüş?', 'Kumsalda kim ışık yakıyor?', 'Bir yıldır her akşam kayıkları ters çevirip altına bir fener koyuyoruz. Dönüş yolunu arayan biri var.', 'Sabah kumda bulduğumuz ayak izleri hep denize doğru. Bir gün karaya dönecek.'],
  'obsidian-mines': ['Bu duvardaki çizikleri kim yaptı?', 'Karanlıkta parlayan çizgiler ne?', 'İlk vardiyasına giren herkes buraya boyunu işaretler. Yıllar sonra kendi çocuğunun çizgisini yanına çeker.', 'En alttaki çizgi bir kaskın boyu. Babasını bekleyen bir çocuk kaskını da ölçtürmüş.'],
  'crimson-caldera': ['Külün içinde ne yetişiyor?', 'Karanlıkta hangi çiçek açar?', 'Küçücük beyaz bir çiçek. Kökü sıcağa, yaprağı soğuğa muhtaç. Yalnız burada yetişir.', 'Ustalar çiçekleri sayarak ocağın ne kadar sıcak olduğunu anlar. Sonuncusu kapanırsa iş biter.'],
  'aether-ruins': ['Bu çeşmenin suyu neden yukarı akıyor?', 'Çeşmede yıldızlar neden eksik?', 'Bir dilek tutunca göğe bir damla su gidiyor. Yıldızlar o damlaları yakalayıp bir gün saklıyor.', 'Sabah gördüğün çiy, dün tutulan dilekler. Kimse burada çimlere erken basmaz.'],
  'apex-sanctum': ['Zirveye ilk kim çıktı?', 'Bu kadar yüksekte geceyi kim geçirir?', 'Buraya ilk yerleşen bir çobandı. Kaybolan bir kuzuyu ararken en tepede uyuyakalmış.', 'Uyanınca sürüyü etrafında bulmuş. Zirvenin ilk haritasını o gün bir çanın içine çizmiş.'],
}

export function localRumor(region: string, period: EncounterPeriod): Choice {
  const [day, night, answer, detail] = rumors[region]
  return { question: period === 'night' ? night : day, answer, next: [{ question: 'Biraz daha anlatır mısın?', answer: detail }] }
}
