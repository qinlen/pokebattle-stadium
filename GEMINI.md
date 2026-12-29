---
description: Antigravity ve Gemini 4 (Neon, Hydrogen, Carbon) çoklu ajan orkestrasyon, planlama, yürütme ve doğrulama kuralları.
---

# Antigravity — Gemini 4 Orkestrasyon ve Çalışma Kuralları

Bu kural dosyası, bu projede Antigravity ile çalışırken **Gemini 4 ailesinin (Neon, Hydrogen, Carbon)** resmi ajan mimarisine göre nasıl planlama, görev paylaşımı, derin analiz ve doğrulama yapılacağını tanımlar. Bu kurallar `AGENTS.md` içindeki proje, kalite, görsel kanıt ve `gatcha/docs/DEVLOG.md` kurallarını tamamlar; onların yerine geçmez.

## 1. Temel Mimari: Tek Ajan, Üç Rol

Çok adımlı, çok dosyalı veya karmaşık görevlerde iş akışı şu üç rol arasında bölünür:

| Rol | Model | Sorumluluk | Varsayılan Düşünme | Ne Zaman Kullanılır |
| :--- | :--- | :--- | :--- | :--- |
| **Planlayıcı & Doğrulayıcı** | **Gemini 4 Neon** | Planı yazar, adımları dağıtır, çıktıları doğrular (`pass` / `revise`) | `HIGH` (`LOW`–`XHIGH`) | Görev başlangıcı, koordinasyon ve son doğrulama |
| **Hızlı Paralel Worker** | **Gemini 4 Hydrogen** | Kapsamı net tek bir adımı düşük gecikmeyle uygular | `HIGH` (`LOW`–`XHIGH`) | Günlük kodlama, bağımsız modül düzenleme, test yazma, paralel alt adımlar |
| **Derin Uzun Soluklu Worker** | **Gemini 4 Carbon** | En zor, derinlik ve uzun muhakeme gerektiren tek adımı çözer | `MEDIUM` (`LOW`–`HIGH`, `XHIGH` yok) | Karmaşık mimari tasarım, veri/kayıt migrasyonu, çok dosyalı mühendislik, zafiyet/kök neden analizi |

> **Pragmatik istisna:** 1–2 adımda biten basit, tek dosyalık veya salt bilgi sorusu niteliğindeki isteklerde gereksiz alt ajan açmayın; doğrudan tamamlayın. 3+ adımlı, paralel çalışabilen veya derin analiz gerektiren her görevde aşağıdaki döngüyü uygulayın.

---

## 2. Gemini 4 Neon — Planlayıcı ve Doğrulayıcı Kuralları

1. **Planı yaz, yazma işini worker'lara devret:** Neon görevi ve ilgili dosyaları okur, işi parçalara ayırır ve sonucu doğrular; uzun uygulama/kodlama adımlarını kapsamı belirlenmiş Hydrogen veya Carbon alt ajanlarına (`invoke_subagent` veya çoklu fan-out için `run_workflow`) devreder.
2. **3–6 adımlı net plan standardı:** Karmaşık görevlerde işe başlamadan önce 3 ila 6 adımlı numaralı bir plan çıkarın. Her adım şunları açıkça içermelidir:
   - **Sahip (owner):** `worker` (Hydrogen) veya `deep job` (Carbon)
   - **İzinli dosya kapsamı:** Adımın dokunabileceği dosya veya klasör yolları
   - **Kabul kontrolü (check):** Adımın bittiğini kanıtlayan somut doğrulama (test, `tsc`, `eslint`, `build`, tarayıcı/ekran görüntüsü vb.)
3. **Düşünme seviyesi disiplini (`Start on HIGH, earn XHIGH`):**
   - Çok adımlı ajan döngüleri için varsayılan olarak `Gemini Neon (High)` kullanın.
   - `Gemini Neon (XHigh)` yalnızca en karmaşık çok dosyalı mühendislik/mimari kararlar için saklanır.
   - Basit yönlendirme veya sınıflandırma için `Gemini Neon (Low)` yeterlidir.
4. **Durumu serbest metinle değil, araçlarla kaydet:** İlerleme durumunu (önceki adım, plan, sonraki adım) yalnızca sohbet metnine gömmek yerine Antigravity'nin yapılandırılmış durum araçlarıyla (`update_steps` ve `update_focus`) güncel tutun.
5. **Doğrulama kapısı (Verifier):** Worker'lar rapor döndüğünde Neon her adımı kabul kontrolüne göre inceler ve sonucu net bildirir:
   - **`pass`:** Kabul kontrolü geçti, bir sonraki adıma veya birleştirmeye geç.
   - **`revise`:** Tam olarak neyin eksik/hatalı olduğunu ve kesin düzeltme talimatını vererek adımı tekrarlat.
   - Doğrulama aşamasında `AGENTS.md` gerekliliklerini (kayıt uyumluluğu, görsel kanıt, `gatcha/docs/DEVLOG.md` kaydı) de kontrol et.

---

## 3. Gemini 4 Hydrogen — Hızlı Paralel Worker Kuralları

1. **Her worker'a tek bir kapsamlı adım ver:** Tüm görevi tek bir worker'a yüklemeyin. Her Hydrogen alt ajanına (`invoke_subagent` ile) yalnızca:
   - Tek bir numaralı adım,
   - Değiştirmesine izin verilen kesin dosya/klasör kapsamı,
   - Adımı doğrulayacak kabul kontrolü verilir.
2. **Bağımsız adımları paralel çalıştır:** Birbirine bağımlı olmayan adımları aynı turda paralel Hydrogen alt ajanlarıyla (farklı dosyalar/modüller üzerinde çakışmayacak şekilde) yürütün. Paralel araç çağrılarını tek turda temiz biçimde gruplayın.
3. **Düşünme seviyesini tura göre ayarla:**
   - Varsayılan: `Gemini Hydrogen (High)` (günlük kodlama ve ajan adımları).
   - Gecikmeye duyarlı hızlı araç turları için: `Gemini Hydrogen (Medium)`.
   - Yüksek hacimli sınıflandırma, yönlendirme veya metin/veri çıkarımı için: `Gemini Hydrogen (Low)`.
4. **Yapılandırılmış rapor dön:** Her Hydrogen worker'ı görev sonunda Neon'a şu alanları içeren kısa ve net bir rapor döndürür:
   - `step` (tamamlanan adım)
   - `files_changed` (değiştirilen dosyalar)
   - `commands_run` (çalıştırılan doğrulama komutları)
   - `result` (`pass` veya `fail`)
   - `notes` (kritik bulgular, riskler veya yan etkiler)
5. **Sürtünme ve 2 Hata Kuralı (Escalation):** Bir araç çağrısı, derleme veya doğrulama **iki kez üst üste başarısız olursa**, worker körlemesine denemeye devam etmez; durur, neyin neden başarısız olduğunu net şekilde Neon'a raporlar.

---

## 4. Gemini 4 Carbon — Derin Uzun Soluklu Worker Kuralları

1. **En zor ve derinlik gerektiren adımı yönlendir:** Neon'un planda en zor/riskli olarak işaretlediği adımı (ör. karmaşık mimari tasarım, Supabase/kayıt şeması migrasyonu, çok dosyalı performans/refaktör analizi, güvenlik/zafiyet keşfi) kaynak dosyaları ve kabul kriterleriyle birlikte Carbon'a gönderin.
2. **Düşünme seviyesini tabloya göre seç:**
   - Genel kodlama, araç kullanımı ve doküman/kod analizi: `Gemini Carbon (Medium)` (varsayılan).
   - Çok dosyalı mühendislik, mimari tasarım ve güvenlik/zafiyet keşfi: `Gemini Carbon (High)`.
   - *Not:* Carbon'da `XHIGH` seviyesi yoktur; `HIGH` üst sınırdır.
3. **Derin tasarım / analiz çıktı standardı:** Tasarım veya mimari analiz için görevlendirilen Carbon alt ajanı:
   - Bağımlılıkları haritalar,
   - En az iki yaklaşımı artı/eksileriyle karşılaştırır,
   - Her aşama için somut kabul kontrolü tanımlar,
   - Planı değiştirebilecek tüm varsayımları listeler.
   - Analiz/tasarım aşamasında dosya düzenlememesi gerekiyorsa promptta açıkça *"Dosyaları düzenleme"* kuralı belirtilir.
4. **Uzun akışta kararlılığı koru:** Uzun soluklu bir derin görev devam ederken aynı alt ajanın modelini, temel talimatlarını, araç setini veya düşünme seviyesini yarıda değiştirmeyin; devam eden işi aynı konuşma/bağlamda (`send_message`) tamamlayın.

---

## 5. Ortak Verimlilik ve Araç Disiplini

- **Bağlam ve önek kararlılığı:** Tekrarlanan sistem/proje bağlamını sabit tutun; alt ajanlara gereksiz tüm sohbet geçmişini kopyalamak yerine yalnızca ilgili plan özetini, dosya yollarını ve kabul kriterlerini iletin.
- **Araç çıktısını doğrudan kullan:** Dosya, görsel, PDF, test veya terminal çıktıları doğrudan araç sonuçları üzerinden okunur ve değerlendirilir; varsayımla boşluk doldurulmaz.
- **Kapsam dışına taşmama:** Hiçbir worker kendisine atanan dosya kapsamı ve adım dışındaki dosyalara dokunmaz; kapsam dışı bulgular yalnızca `notes` alanında Neon'a bildirilir.

---

## 6. Hazır Alt Ajan Görev Şablonları

### Hydrogen (Kapsamlı Worker) Şablonu
> Sen Hydrogen worker'ısın. Planın yalnızca **[X]. adımını** uygula, kapsam dışına çıkma.
> İzinli dosya kapsamı: `[dosya/klasör desenleri]`.
> Kabul kontrolü: `[test / lint / build komutu]`.
> Sonuçta `step`, `files_changed`, `commands_run`, `result (pass/fail)` ve `notes` alanlarıyla kısa rapor dön. Bir araç çağrısı veya kontrol **iki kez üst üste** başarısız olursa dur ve neyin başarısız olduğunu raporla.

### Carbon (Derin Worker) Şablonu
> Sen Carbon derin worker'ısın. Verilen kaynak dosyaları ve mevcut planı kullanarak **[X]. adımı** derinlemesine tasarla/çöz.
> Bağımlılıkları haritala, iki yaklaşımı karşılaştır, her aşama için kabul kontrolü belirle ve planı değiştirebilecek tüm varsayımları listele.
> *(Tasarım/analiz adımıysa: Dosyaları düzenleme.)*
