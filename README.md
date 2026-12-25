# PokéBattle Stadium

Tarayıcı tabanlı, taktiksel savaşlara, `20×22` keşif haritalarına, görevlere, çağırma sunağına ve bulut kayda sahip Pokémon fan oyunu.  
*A browser-based tactical Pokémon fan RPG featuring 6× `20×22` explorable regions, quests, gacha summoning, cloud saves, and TR/EN support.*

## Özellikler / Features

- **6 Büyük Keşif Bölgesi (`20×22`):** Çayır, sahil, kristal maden, volkan, astral harabeler ve gökyüzü zirvesi; gündüz/gece döngüsü, dinamik ışık, balıkçılık, kamp mutfağı, gizli sunaklar ve yumurta kuluçkası.
- **Taktiksel Savaş Sistemi:** Kalkan kırma, duruşlar, sinerji/Can Dostu Yankısı, Mega uyanışı, hava/zemin etkileri, hızlı top atma (`[C]`) ve `normal / fast / rapid` savaş hızları.
- **İlerleme & Koleksiyon:** 110 görev, Yol Haritası (7 Eğitmen Rütbesi), Eğitmen Seviyesi (`Lv.1–50`) ve 8 pasif, Ulusal Pokédex Araştırma Görevleri, Apex Kulesi, Takım Reçeteleri ve Çağırma Sunağı.
- **Hesap & Bulut Kayıt (Supabase):** E-posta/Şifre ile giriş ve kayıt, **Beni Hatırla**, güvenli çıkış, 3 kayıt slotu, iyimser eşzamanlılık (çakışma koruması) ve sunucu UTC saatli günlük ücretsiz çağırma. Hesap olmadan **Misafir Modu** da desteklenir.
- **Çift Tema & Erişilebilirlik:** Pastel (parşömen) ve Cyber (koyu) tema, azaltılmış hareket, büyük yazı boyutu ve tam klavye/dokunmatik kontrol.

## Kurulum / Local Setup

```sh
npm ci
npm run setup
cp gatcha/.env.example gatcha/.env.local
# (İsteğe bağlı) Supabase ve sprite CDN değerlerini gatcha/.env.local içine girin.
npm run dev
```

## Doğrulama ve Derleme / Scripts

```sh
npm run check   # TypeScript + ESLint + Vitest
npm run build   # Production build (gatcha/dist)
npm test        # Unit tests
node gatcha/scripts/validateLayouts.mjs
```

## Ortam Değişkenleri / Environment Variables

`gatcha/.env.example` dosyasına bakın:

| Değişken | Açıklama |
| :--- | :--- |
| `VITE_SUPABASE_URL` | Supabase proje URL'si (boş bırakılırsa yerel misafir modu çalışır) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase istemci publishable/anon anahtarı |
| `VITE_ASSET_BASE` | Harici sprite CDN / Cloudflare Pages asset taban URL'si (opsiyonel) |
| `VITE_BASE_PATH` | Alt yol yayınları için Vite `base` (varsayılan `./`) |

## Kontroller / Controls

- **Harita:** `WASD` / Ok tuşları (veya sanal joystick), `E` etkileşim, `Shift` koşma.
- **Savaş:** `1–4` hamle, `C` hızlı top at, `F` hız, `L` günlük, `R` Can Dostu Yankısı, `Enter/Boşluk` sonuç ekranında devam.
- **Genel:** `Esc` açık menüyü/modalı kapatır.

## Hukuki Bildirim / Legal Disclaimer

Bu proje **ticari olmayan bir hayran (fan) projesidir**. Pokémon, Pokédex, Poké Ball ve tüm ilgili karakter, marka ve sprite/görsel hakları **Nintendo**, **Creatures Inc.**, **Game Freak Inc.** ve **The Pokémon Company**'ye aittir. Kaynak kod [MIT](LICENSE) lisansı altındadır.
