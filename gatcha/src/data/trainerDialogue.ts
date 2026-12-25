import type { JournalCommand } from '../utils/adventure'
import type { Goal } from './campaign'
import { stories, type StoryStage } from './fieldStories'
import type { MapNpc } from '../types/rpg'

// Her eğitmenin ilk karşılaşması, tekrar görüşmesi, yenilgi sonrası sözü ve kendi sohbet konusu.
export const dialogueLines: Record<string, [first: string, again: string, rematch: string, question: string, answer: string]> = {
  'meadow-scout-1': [
    'Şşşt! Şu yaprağın ucuna bak. Az önce kendi kendine üç adım attı.',
    'Yine sen! Saymayı baştan almam gerek. Kırk iki, kırk üç…',
    'Beni yendiğin gün defterime koca bir yıldız çizdim. Bir tane daha ister misin?',
    'Ne sayıyorsun?', 'Caterpie izlerini. Yaprakta iki küçük delik görürsen altına da bak. Geçen sefer burnumun ucundaydı.',
  ],
  'meadow-scout-2': [
    'Saçına bir tohum takılmış. Dur, alayım. Oddish yine silkelenmiş olmalı.',
    'Eevee ayak sesini tanıdı. Benden önce sana doğru koştu!',
    'O maçtan beri çiçekleri sularken bile hamle sıramı düşünüyorum.',
    'Oddish nerede?', 'Saksılardan birinde uyuyor. Hangi saksı olduğunu ben de bilmiyorum. Sulama kabını görünce belli olur.',
  ],
  'meadow-boss': [
    'Bu salonun çatısı ağaçlar. Rüzgâr dindiğinde ilk hamleyi yaparız.',
    'Dallar yine kıpırdıyor. Kararını verdin mi?',
    'Rozetinin kenarındaki yaprağı ben oydum. Hâlâ yerinde mi?',
    'Neden burada savaşıyoruz?', 'Kapalı salonda herkes rakibine bakıyor. Burada otların hangi yöne eğildiğini de görmeyi öğreniyorsun.',
  ],
  'coast-sailor-1': [
    'Halatı tutar mısın? Sağ ol. Bir elim boşaldı, şimdi düello edebiliriz!',
    'Güverte hâlâ sallanıyor mu? Karaya çıkalı üç gün oldu.',
    'O yenilgiyi seyir defterine yazdım. Tarihin altına bir rövanş sığar.',
    'Denize ne düştü?', 'Pusulam. Poliwhirl dibe dalıp üç tane getirdi. Şimdi hangisine güveneceğimi düşünüyorum.',
  ],
  'coast-ace-2': [
    'Bak, suyun altında iki ışık! Chinchou beni yüzeye kadar takip etmiş.',
    'Bir nefes daha aldım. Bu kez dibe kadar inmeye hazırım.',
    'Beni öyle hazırlıksız yakaladın ki dalış gözlüğüm hâlâ alnımdaydı.',
    'Dipte ne var?', 'Eski bir çan. Akıntı tersine dönünce çalıyor. Sesini duyan bütün Starmie aynı anda dönmeye başlıyor.',
  ],
  'coast-boss': [
    'İskelede durabildiğine göre denge işini çözmüşsün. Sıra dalgalarda.',
    'Gelgit döndü. Mürettebat da yerini aldı.',
    'Tidal Badge sende güzel durmuş. Dümene bir kez daha geçelim mi?',
    'Fırtına yaklaşıyor mu?', 'Lapras kıyıya dönük şarkı söylüyorsa birazdan rüzgâr çıkar. Şimdi dinle. Açık denize söylüyor.',
  ],
  'mines-miner-1': [
    'Baretini al! Az önce o kayanın esnediğine yemin edebilirim.',
    'Tekrar hoş geldin. Bu sefer oturmadan önce taşı bir yokla.',
    'Yenilgiyi sindirdim de Graveler hâlâ o son hamleye bozuluyor.',
    'Kaya nasıl esner?', 'Onix kıvrılıp uyuyunca tünel duvarına benziyor. Dün sırtına vardiya çizelgesini astım.',
  ],
  'mines-ace-2': [
    'Lambanı biraz kıs. Burada gölgeyi görmeden tehlikeyi göremezsin.',
    'Ayak sesin azalmış. Çakıllı zeminde çalıştın mı?',
    'Pusumu fark eden ilk kişisin. Nerede ses çıkardım, söylesene.',
    'Neyi dinliyorsun?', 'Absol yürürken hiç ses çıkarmaz. Bir anda bütün tünel sessizleşirse yanımdadır.',
  ],
  'mines-boss': [
    'Şu çatlak ilk düellomdan kaldı. Bugün duvarı biraz daha zorlayalım mı?',
    'Payandaları kontrol ettim. Artık bütün gücünle vurabilirsin.',
    'Vurduğun yerden yeni bir damar çıktı. Madenciler sana teşekkür ediyor.',
    'Rozet neden ağır?', 'Her rozetin ortasına bu madenden çıkan ilk cevherden bir parça koyarım. O günün yükünü unutmayalım diye.',
  ],
  'caldera-ace-1': [
    'Çizmelerinin altı tütüyor. Burada uzun süre aynı yerde durma!',
    'Külleri silk, tekrar başlayalım. Bu kez rüzgâr arkanda.',
    'Beni yendiğinden beri ateşi biraz daha kısık tutuyorum.',
    'Bu koku da ne?', 'Kavrulmuş kestane. Arcanine ile zamanlamayı çalışıyoruz. İlk iki denemede elimizde sadece kül kaldı.',
  ],
  'caldera-ace-2': [
    'Yukarı bak. Şu koca gölge ikinci turunda. İndiğinde başlarız.',
    'Kanat sesini artık ayırt edebiliyor musun?',
    'Salamence yenilgiden sonra tam yedi tur attı. Bugün onu erken indirebilir misin?',
    'Neden daire çiziyor?', 'Sıcak hava onu yukarı taşıyor. Kanat çırpmadan zirveye kadar süzülmeyi benden önce öğrendi.',
  ],
  'caldera-boss': [
    'Kraterin sesini bastırmak için bağırma. Takımın bir işaretini görse yeter.',
    'Lav soğumadan karar ver. Hazır mısın?',
    'Rozetin soğumuş. Onu bir düelloyla yeniden ısıtalım.',
    'Bu eldivenler neden yanık?', 'İlk günümde bir yumurtayı lavdan çıkardım. Şimdi o yumurtadan çıkan dostum beni sıcak tutuyor.',
  ],
  'aether-oracle-1': [
    'Birazdan tam burada karşılaşacağımızı söyleyecektim. Geç kaldım.',
    'Bu konuşmayı daha önce yaptığımıza eminim. Yoksa yarın mıydı?',
    'Kazandığını rüyamda gördüm. İkinci maçın sonunu göremeden uyandım.',
    'Yarın ne olacak?', 'Bir kaşık kaybolacak. Alakazam bunu her sabah söylüyor, sonra da kahvaltı masasına gidiyor.',
  ],
  'aether-ace-2': [
    'Kılıcımı çekmeme gerek yok. Gölgem çoktan meydan okudu.',
    'Bu defa arkana bakmadın. Cesaretin artmış.',
    'Zırhımdaki bu küçük çentik senin eserin. Onu parlatıp bıraktım.',
    'Kimi koruyorsun?', 'Batıdaki boş sandalyeyi. Bir gece nöbeti bırakmayı denedim. Döndüğümde sandalye sıcaktı.',
  ],
  'aether-boss': [
    'Bu taşlar her hamleyi hatırlar. Onlara yeni bir şey öğretir misin?',
    'Yankın senden önce geldi. Sıra sende.',
    'Zaferini kaydeden taş hâlâ parlıyor. Yanına bir tane daha koyalım mı?',
    'Taşlarda ne yazıyor?', 'İlk satırda kazananın adı var. Geri kalanında kaybedenin bir sonraki denemede neyi değiştireceği.',
  ],
  'apex-elite-1': [
    '… Rüzgârı dinle. Başlama işaretimiz o.',
    'Yine zirvedeyiz. Bu kez ilk hamle senin olsun.',
    '… İyi maçtı. Bir daha?',
    'Hep böyle sessiz misin?', 'Buraya ilk çıktığımda uzun bir konuşma hazırlamıştım. Rüzgâr ilk sayfayı aldı. Kalanını ben bıraktım.',
  ],
  'apex-boss': [
    'Buraya kadar gelen herkesin bir hikâyesi var. Seninkinin sonunu birlikte yazalım.',
    'Zirveye ikinci kez çıkmak daha zordur. Artık seni neyin beklediğini biliyorsun.',
    'Hoş geldin, şampiyon. Bugün meydan okuma sırası bende.',
    'Zirvede ne kaldı?', 'Dönüş yolu. İlk çayıra yeniden uğra. Başlarken gözünden kaçan şeyleri şimdi göreceksin.',
  ],
  'meadow-ranger-3': [
    'Doğu koruluğu sakin görünür ama yaprakların altından her an bir Pokémon çıkabilir.',
    'Adımların hızlanmış! Korulukta yeniden kapışmaya hazır mısın?',
    'Çayırın doğu sınırını korumak için takımımı yeniden eğittim.',
    'Buralarda ne var?', 'Patikanın güneyinde eski bir eşya çantası ve iki gizli sunak saklı.',
  ],
  'meadow-ace-4': [
    'Salon lideri Sylvan’a çıkmadan önce benim sınavımdan geçmen gerek!',
    'Tekrar gelmişsin. Bu sefer hızını biraz daha artırmışsın.',
    'Gerçekten güçlüsün. Meadow Badge için hazırsın!',
    'Neden buradasın?', 'Doğu çayırını geçen her eğitmeni ilk burada tartar, eksiklerini söylerim.',
  ],
  'coast-fisher-3': [
    'Oltam biraz önce ağır bir şeye takıldı. Galiba Kraken değil, Krabby!',
    'Gelgit yükseldi; yeni bir maç için tam zamanı.',
    'Seninle savaşmak dalgaların üstünde yürümek gibiydi.',
    'Burada ne yakalanır?', 'Akıntı köprüsünün yakınında nadir su ve elektrik türleri görülüyor.',
  ],
  'coast-ace-4': [
    'Kıyıdaki her köprünün bir bedeli var. Takımının uyumunu görelim!',
    'Buz ve dalga hazır. Rövanşa var mısın?',
    'Harika bir kaptanlık örneği gösterdin!',
    'Taktik sırrın ne?', 'Rakibin hızını düşürdüğün anda tüm dalgalar senin tarafına döner.',
  ],
  'mines-geologist-3': [
    'Bu kristallerin her biri yüzlerce yılda büyüyor; tıpkı iyi bir takım gibi.',
    'Çekicimi bıraktım, Poké Ball’umu hazırladım!',
    'Cevher kadar sağlam bir stratejin var.',
    'Tünel güvenli mi?', 'Fener direklerinin yandığı her patika açık; yan yollarda güzel ganimetler var.',
  ],
  'mines-ace-4': [
    'Derin galerilerin muhafızı benim. Kaya ve çeliği kırmadan geçemezsin!',
    'Çelik zırhımı cilaladım. Bir tur daha?',
    'Warden Vance’e selamımı götür; bunu hak ettin.',
    'Zayıf nokta mı?', 'Sürekli savunma değil, doğru anda kırılan kalkan maçı çevirir.',
  ],
  'caldera-blacksmith-3': [
    'Bu ocakta yalnızca demir değil, takım ruhu da dövülür!',
    'Közler yeniden harlandı. Hazır mısın?',
    'Alevime dayanabildin; eline sağlık!',
    'Su kaynağı neden burada?', 'Lav ile kaya arasındaki o serin kaynak bütün demircilerin sığınağıdır.',
  ],
  'caldera-ace-4': [
    'Ignis Kael’in kraterine giden yolu ben tutuyorum!',
    'Yine mi geldin? Ateşim bu kez daha sıcak.',
    'Kaldera bugün senin adını hatırlayacak.',
    'En büyük risk ne?', 'Yanık ve ejderha baskısı aynı anda gelince iksirini erken harcamak.',
  ],
  'aether-scholar-3': [
    'Her dikilitaşın yüzünde eski bir maçın izi duruyor.',
    'Notlarımı kapattım. Şimdi pratik zamanı!',
    'Bu sonucu arşivde altın mürekkeple işaretleyeceğim.',
    'Rünler ne diyor?', 'Gökyüzü adalarını bağlayan köprüler yalnızca dengeli takımlara boyun eğer.',
  ],
  'aether-ace-4': [
    'Işık ve gölgenin kesiştiği yerde duruyorsun. Meydan okumamı kabul et!',
    'Astral akıntılar değişti. Yeni bir düello?',
    'Oracle Lyra senin gibi bir rakibi uzun zamandır bekliyordu.',
    'Buralarda ne aranır?', 'Doğudaki kristal bahçelerde nadir evrim taşları bulabilirsin.',
  ],
  'apex-veteran-2': [
    'Ejderha kanatlarının rüzgârında ayakta kalabilen çok az kişi gördüm.',
    'Zirvede ikinci kez karşılaşmak bir onurdur.',
    'Gücün efsanelere yakışıyor. Devam et!',
    'En iyi öğüdün ne?', 'Büyük savaşlarda tek bir kahramana değil, bütün takımın geçişine güven.',
  ],
  'apex-ace-3': [
    'Şampiyon Cynthia’nın kapısında seni bekleyen son sınav benim!',
    'Çelik ve sabırla geri döndüm. Hazır mısın?',
    'Mükemmel bir hamle dizisiydi. Taç yolu açık!',
    'Ne kadar sürdü?', 'Yıllardır her taşı inceledim; bugün seni izlemek ayrı bir keyif.',
  ],
}

export type Choice = {
  question: string
  answer: string
  next?: Choice[]
  goals?: Goal[]
  prize?: string
  command?: JournalCommand
  pendingReward?: string
  action?: 'partner' | 'track' | 'report' | 'camp' | 'shop' | 'shrine' | 'leader' | 'portal'
}

interface Context {
  stage?: StoryStage
  night: boolean
  near: boolean
  hasBadge: boolean
  nextRegion?: string
  lead?: string
  wounded?: string
  balls: number
  explored: number
  caughtPartner: boolean
  localSpecies?: string
  activeTrail: boolean
  hasMark: boolean
  completed: number
}

export function trainerConversation(npc: MapNpc, visit: number, defeated: boolean, lastLoss?: string, ctx?: Context) {
  const lines = dialogueLines[npc.id]
  if (!lines) return { greeting: npc.quote, topics: [] }
  const [first, again, rematch, question, answer] = lines
  let greeting = defeated
    ? visit % 2 ? again : rematch
    : lastLoss && visit % 2 === 0 ? 'Son karşılaşmamızı hatırlıyorum. Bu kez neyi farklı yapacaksın?'
    : visit % 2 ? again : first
  const topics: Choice[] = []
  const story = stories[npc.id]
  const track: Choice = { question: story.name + ' · Oraya git', answer: '', action: 'track' }
  const ask: Choice = { question: story.ask, answer: story.reply, next: [track, { question: story.guess, answer: story.reaction, next: [track] }] }
  const guess: Choice = { question: story.guess, answer: story.reaction, next: [track, { question: story.ask, answer: story.reply, next: [track] }] }
  const follow = { question, answer, next: [ask, guess] }
  if (ctx?.stage === 'found') {
    greeting = ctx.near ? 'Yüzündeki ifadeyi tanıyorum. Ne buldun?' : 'Bir haberin var galiba. Anlat, dinliyorum.'
    topics.push({ question: story.report, answer: story.ending, action: 'report' })
  } else if (ctx?.stage === 'tracking') {
    greeting = story.reply
    topics.push(track, guess)
  } else if (ctx?.stage === 'done') {
    greeting = visit % 2 ? story.ending : greeting
    topics.push({ question: 'O günü hatırlıyor musun?', answer: story.ending })
  } else topics.push(follow)

  if (ctx) {
    const route = (question: string, action: Choice['action']): Choice => ({ question, action, answer: '' })
    const camp = route('Kampa yürüyelim', 'camp')
    const shrine = route('Sunağa git', 'shrine')
    const local: Choice = {
      question: ctx.night ? 'Bu saatte neler görülebilir?' : 'Bugün nerede arayayım?',
      answer: ctx.localSpecies
        ? `${ctx.night ? 'Ay ışığında' : 'Gün ışığında'} buralarda ${ctx.localSpecies} görebilirsin. Sunakta sesini duyurmayı dene.`
        : 'Sunakta bulabileceğin türler geceyle gündüz arasında değişir.',
      next: [shrine],
    }
    const advice: Choice = ctx.wounded
      ? { question: `${ctx.wounded} için ne önerirsin?`, answer: 'Önce kalp işaretine uğrayalım. Kamp bütün takımı iyileştirir ve hamlelerini yeniler.', next: [camp] }
      : !ctx.balls
      ? { question: 'Hiç topum kalmadı.', answer: 'En güzel karşılaşma hep topların bittiği ana denk gelir. Dükkânın yolunu göstereyim mi?', next: [route('PokéMart’a git', 'shop')] }
      : ctx.activeTrail
      ? { question: 'Sarı noktaları gördün mü?', answer: 'En parlak olana bas, sonra bir sonrakini izle. İlerideki bir noktaya kestirmeden gidersen avı ürkütebilirsin.' }
      : ctx.hasMark
      ? { question: 'Şu pati izi ne?', answer: 'Son savaşın oradaki vahşileri meraklandırmış. Patiye dokun, ne kadar vaktin kaldığını göreceksin.' }
      : ctx.hasBadge && ctx.nextRegion
      ? { question: 'Bu rozetle nereye gidebilirim?', answer: `Geçit artık açık. Öbür tarafında ${ctx.nextRegion} var.`, next: [route('Geçide yürü', 'portal')] }
      : ctx.caughtPartner
      ? { question: 'İlk Pokémon’unu tanıyorum!', answer: 'Pokédex’inde kaydı var demek. O zaman aynı türün farklı bireylerini karşılaştırmayı da dene. İstatistikleri farklı olabilir.' }
      : ctx.explored >= 75 && !ctx.hasBadge && npc.role !== 'boss'
      ? { question: 'Buraları epey gezdim. Şimdi?', answer: `Bölgenin %${ctx.explored} kadarını gördün. Bence liderle tanışmaya hazırsın.`, next: [route('Liderin yanına git', 'leader')] }
      : local
    topics.push(advice)
    if (!ctx.stage && visit > 0 && !defeated && !lastLoss) {
      if (ctx.completed > 0) greeting = 'Buralarda sır saklamak zor. Birinin daha hikâyesini çözmüşsün. Benimkini dinler misin?'
      else if (!ctx.near) greeting = 'Biraz uzaktasın. Bulunduğun yerden yolu tarif edeyim mi?'
      else if (ctx.night) greeting = 'Sen de mi uyuyamadın? Bu saatlerde duyduklarımı gündüz anlatsam kimse inanmaz.'
    }
    if (ctx.near && ctx.lead && visit % 3 === 2 && !ctx.stage && !lastLoss) greeting = `${ctx.lead} bir şey fark etti galiba. Sen de gördün mü?`
    if (advice !== local) advice.next = [...(advice.next ?? []), local]
  }
  if (lastLoss && !defeated) topics.push({ question: 'Son maçım nasıldı?', answer: lastLoss,
    next: [{ question: 'Takımımı toparlayayım', answer: '', action: 'camp' }] })
  const levels = npc.teamSpec.map(m => m.level)
  topics.push({
    question: 'Düellonun şartları?',
    next: ctx ? [{ question: 'Hazırlık için nerede dinlenebilirim?', answer: 'Kalp işaretli evde tüm takımın dinlenebilir.', next: [{ question: 'Kampa git', answer: '', action: 'camp' }] }] : undefined,
    answer: `Takımımda ${levels.length} Pokémon var. Seviyeleri ${levels.join(', ')}.` +
      (npc.role !== 'boss' ? ' Hazır olduğunda haber ver.'
        : ' İlk Pokémon’um iki kalkanla başlar.' + (!defeated && npc.rewardBadge ? ` Kazanırsan ${npc.rewardBadge.name} senin.` : '')),
  })
  return { greeting, topics }
}
