# Prosedürel VFX çalışma kuralları

Bu kurallar `vfx/`, `lab/`, `sandbox/` ve bunların tarayıcı doğrulaması için geçerlidir.

- VFX değişikliğinden önce [mimari sözleşmeyi](docs/vfx/PROCEDURAL_VFX_ARCHITECTURE.md) ve [kalite standardını](docs/vfx/VFX_QUALITY_STANDARD.md) okuyun. Araştırma ve shader kararları [kaynak araştırmasında](docs/vfx/SMALL_MAGIC_RESEARCH.md) ve [shader notlarında](docs/vfx/SHADER_TECHNIQUES.md).
- Laboratuvarda atış girişi, kamera varsayılanı, temas olayı ve EmberGen API’sini koruyun. Mevcut sahneye bağlanabilen efekt bileşenleri kullanın. Laboratuvar önizlemesi hasar ya da fizik olayı üretmemeli.
- Efekt süresini tohum ve simülasyon zamanı üzerinden yönetin. Ayrılan kapasiteyi yeniden kullanın. Kaynak sahibi sahne kapanırken geometri, malzeme ve çizim hedeflerini bırakmalı. Dış atlas isteğe bağlı ve yükleyenin sorumluluğunda kalmalı.
- Yeni efekt veya görsel düzeltmeyi gerçek tarayıcıda doğrulayın. İlgili aşamaların piksel çıktısını inceleyin. Performans sayısını donanım, çözünürlük ve yöntemle birlikte bildirin. [Doğrulama adımları](docs/vfx/VFX_TESTING_GUIDE.md)
- Kaynakların lisansını sürüm bazında kontrol edin. İnceleme materyalini çalışma ağacına almayın. Kullanılan üçüncü taraf kod veya varlığın gerekli atfını ekleyin.

## Astral Thunderfall

- `/sandbox.html`, laboratuvarın yanında bağımsız oynanabilir rotadır. Karakter, kamera, dünya fiziği ve efekt koreografisi sandbox’a aittir. Ortak shader yardımcıları laboratuvar çıktılarını değiştirmeden kullanılabilir.
- `sandbox/main.js` 120 Hz büyü saatini ve hazırlık, şarj, uçuş, temas, gerilim, darbe ve artçı olaylarını yönetir. Her atış kendi zamanlama kopyasını, hedefini, tohumunu ve havuz ışığını taşır. Çizim kare hızına göre ayrı yürür.
- Rapier 0.19.3, 60 Hz’de bağlı taşları, kırılmayı, teması ve uykuyu çözer. Ana darbe yerel impuls ve bağlantı gerilimi üretir. Hasar, kullanıcı sahneyi onarana kadar kalır. Toz ve taş sesi fizik olaylarına bağlıdır.
- WebGL2 sahnesi lineer HDR, derinlik testi, PCF gölgeler ve çok ölçekli parlamayla çizilir. Varsayılan gündüz sahnesi hacimsel fırtına kullanmaz. `?storm=1` bağımsız yoğunluk bölgelerini görsel inceleme için açar.
- `?qa` aşama kareleri, canlı kayıt ve ölçüm için denetimler sağlar. Ölçümü ekran görüntüsü ve video yakalamadan ayrı yapın. Atışların örtüştüğünü, taşların sahnede kaldığını ve geometri/doku sayısının sabit kaldığını kontrol edin.
