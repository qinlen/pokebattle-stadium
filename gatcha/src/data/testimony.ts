// Sahne sahibinin kimliği → konuşulacak kişi. Sıra oyuncuya ait.
function line(question: string, answer: string, follow: string, detail: string) {
  return { question, answer, follow, detail }
}
export const testimony: Record<string, Record<string, ReturnType<typeof line>>> = {
  'meadow-scout-1': {
    'meadow-scout-2': line('Leo’nun zarfını tanıdın mı?', 'Köşesindeki çentiği gördün mü? Bizim evde mektupları böyle katlarız. Bir elin doluyken ötekiyle açabil diye.',
      'Öbür elinde ne tutuyorsun?', 'Bir çiçek. Bunu ilk kez soran sensin. Annem hep “Bir gün o da soracak” derdi.'),
    'meadow-boss': line('Köprüdeki oyuklar ne işe yarıyor?', 'Eskiden postacılar yolu kaybetmesin diye yaptık. Son iki tahtayı ben çaktım. Her sabah birini ters çevrilmiş buluyorum.',
      'Gece nöbet tutsan?', 'Denedim. Gün doğarken bir anlığına gözümü kırptım. Gözümü açtığımda sakalım bir parmak uzamıştı.'),
  },
  'coast-sailor-1': {
    'coast-ace-2': line('Kai’nin teknesinin altına daldın mı?', 'Bir kere. Suyun yüzüne çıktığımda hâlâ teknenin altındaydım. Yukarıda çimenler dalgalanıyordu.',
      'Oraya nasıl geri döneriz?', 'Aşağı doğru yüzmeyi bırakınca akıntı beni çekti. Gelirsen birbirimizin bileğine bir ip bağlarız.'),
    'coast-boss': line('Bu gemide kaç güverte var?', 'Plana göre bir. Ama yoklama alırken aşağıdan hep fazladan bir “Burada!” duyuyorum.',
      'Hangi isimden sonra?', 'Son ismi okumayı bırakalı yıllar oldu. Yine de bekliyor. Defteri kapatınca hafifçe öksürüyor.'),
  },
  'coast-boss': {
    'coast-sailor-1': line('Serena doğduğunda sen neredeydin?', 'Dümenin başında. Bir bebek ağladı, pusula kuzeyi bıraktı. O gün ilk kez karaya doğru yelken açtık.',
      'Kim tutuyordu onu?', 'Marina. Küçücük bir ele koca bir kolye sıkıştırmaya uğraşıyordu.'),
    'coast-ace-2': line('Doğduğun günle ilgili ne hatırlıyorsun?', 'Hatırlamam mümkün mü? Ama ne zaman katran kokusu alsam içimdeki bütün korku geçiyor. Sen de garip buldun mu?',
      'Biri sana ninni söylemiş olabilir mi?', 'Bir ninni var. İlk iki notasını biliyorum. Sonunu duyarsan bana getirir misin?'),
    'coast-boss': line('Serena’ya ne diyeceksin?', 'Kırk farklı başlangıç yazdım. Hepsini denize attım. Bir tek “Özür dilerim” kaldı.',
      'Yanında durmamı ister misin?', 'Kapının dışında bekle. Çıkıp gitmek isterse peşinden koşmamı engellersin.'),
  },
  'caldera-ace-1': {
    'caldera-ace-1': line('İlk satırı okur musun?', '“Bu mektup soğumadan evine varırsan…” Devamı eridi. Hemen tekrarla, kâğıt seni dinliyor.',
      'Eve yetişemezsem?', 'Aynı şeyi Narin de sormuştu. Cevabını bildiğimde elimde yalnızca kül kalmıştı.'),
    'caldera-ace-2': line('Gökteki satırı okuyabildin mi?', '“Pencereyi üç kere tıklat.” Salamence bunu duyduğundan beri her dönüşte pençesiyle camı tıklatıyor.',
      'Hiç cevap verdin mi?', 'İki kere. Üçüncüde kolumu biri tuttu. O sırada evde yalnızdım.'),
    'caldera-boss': line('Son satır kime sesleniyor?', '“İçeride seni bekleyen…” Gerisini sen oku. Ben kız kardeşimin adını görüyorum.',
      'Ya ben başka bir isim görürsem?', 'O zaman mektup ikimize de ulaşmış demektir.'),
  },
  'aether-ace-2': {
    'aether-oracle-1': line('Bir gününden vazgeçer misin?', 'Her sabah aynı kahvaltıyı yapıyorum. Bir sabahını ona ayırabilirim. Çayını nasıl içtiğini de yazayım mı?',
      'Nasıl içer?', 'İçmez. Bardağın buğusuna bir gemi çizer, sonra elini üstüne koyup ısıtır.'),
    'aether-ace-2': line('İlk imza senin mi olacak?', 'Zırhı çıkarırsam. Eldivenle kalemi kavrayamıyorum. Bağcığı çözerken sırtımı korur musun?',
      'Zırhın altında ne var?', 'İlk nöbetimin gömleği. Büyüdüğümü sanıyordum. Hâlâ üzerime oluyor.'),
    'aether-boss': line('Deftere adını yazar mısın?', 'Benim adım çoktan orada. Bak, ilk sayfadaki mürekkep henüz kurumadı.',
      'Kaç gündür bekliyorsun?', 'Bu soruyu bana her sorduğunda bir gün daha geçiyor. Bugün ilk kez başkaları da gönüllü oldu.'),
  },
  'aether-boss': {
    'aether-oracle-1': line('Bana sıradan bir sabahını anlat.', 'Ekmeğin kenarını biraz yaktım. Bıçakla kazırken sofraya kırıntılar döküldü. Birini masanın altında bulamadım.',
      'Kırıntıya ne oldu?', 'Bir karınca götürüyordu. Yolun yarısında bıraktı, bir arkadaşını getirdi. Beraber taşıdılar.'),
    'aether-ace-2': line('Hiç nöbette uyuyakaldın mı?', 'Bir keresinde beş dakika. Uyandığımda omzumda bir battaniye vardı. Kimseye çaktırmadan katlayıp yerine koydum.',
      'Kim getirmişti?', 'Bilmiyorum. O günden beri nöbet değişiminde yanımda bir tane taşırım.'),
    'aether-boss': line('Senin günün nasıl geçti?', 'Sabah saçıma bir kurdele taktım. Rüzgâr çözdü. Kütüphaneye kadar peşinden koştum. Bir çocuğun elinde buldum.',
      'Geri aldın mı?', 'İkiye böldüm. Benim yarım şimdi kitap ayracı. Öteki yarısı uçurtma kuyruğu.'),
  },
  'apex-boss': {
    'apex-elite-1': line('Boş bir kâğıda ne yazardın?', '… Bir isim. Sonra bir süre beklerdim. Belki kendi eliyle altına ikinci bir isim yazardı.',
      'Kalemi burada bırakayım mı?', 'Evet. Bir de rüzgâr almasın diye şu küçük taşı üstüne koy.'),
    'apex-boss': line('İlk yolculuğunda kayboldun mu?', 'Daha ilk kavşakta. Doğru yolu soracak birini ararken hayatım boyunca yanımda kalacak dostumu buldum.',
      'Sonra yolu buldunuz mu?', 'Hayır. Geceyi çayırda geçirdik. Yukarıdaki yıldızları ilk o gece saymaya başladım.'),
  },
}
