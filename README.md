# TropikVizion

**Tropik mənzərəli video kolleksiyası — tam statik sayt (backend yoxdur).**

Render.com **Static Site** üçün hazırlanıb: HTML + CSS + vanilla JavaScript.
Node.js server, Express, API, WebSocket, verilənlər bazası və ya hər hansı backend
infrastrukturu istifadə edilmir. Sayt yalnız build zamanı HTML generasiya edir,
sonra bütün məzmun CDN üzərindən statik fayl kimi verilir.

---

## 1. Cari vəziyyət — hazır funksiyalar

| # | Funksiya | Status |
|---|----------|--------|
| 1 | 3 video sayta yüklənib, hər biri üçün ayrıca ad + unikal link | ✅ |
| 1a | Video üzərinə basdıqda öz linkinə keçid (`/video/<slug>/`), link paylaşıla bilir | ✅ |
| 2 | Video bitdikdə «Yenidən izlə» + «Növbəti video» seçimləri | ✅ |
| 2a | «Yenidən izlə» videonu başdan oynadır, «Növbəti video» növbəti klipə keçir | ✅ |
| 3 | Bütün müasir brauzerlərdə MP4 (H.264 Baseline/Main, `yuv420p`, `faststart`) | ✅ |
| 3a | Paylaşma: OG + Twitter `player` meta, Web Share API, WhatsApp/Telegram/X | ✅ |
| 4 | Video üzərində yükləmə tarixi + izlənmə sayı | ✅ |
| 5 | Kiçik pəncərədə (ana səhifə) hover → intro klip oynayır | ✅ |
| 5a | Mobil: kartı soldan sağa sürüşdürdükdə intro oynayır (+ «Önizləmə» düyməsi) | ✅ |
| 6 | Ana səhifədə yuxarıda kiçik «Trendlər», «Ən yenilər», «VIP» tab-ları | ✅ |
| 6a | Video/teq əlavə etmək üçün tək JSON fayl (build avtomatik generasiya edir) | ✅ |
| 7 | Tam responsive (1920px → 360px), lazy-load, `preload="none"` önizləmələr | ✅ |
| 8 | Footer: Tez keçidlər, Qaydalar, Bizi izləyin (sosial), axtarış | ✅ |
| 9 | Axtarış: ad + teq + kateqoriya üzrə, canlı filtr, `?q=` dəstəyi | ✅ |
| 10 | YouTube üslublu izləmə səhifəsi: yan panel, tövsiyələr, bəyənmə, tam ekran | ✅ |
| 11 | **Ana səhifədə bütün videolar sıralı grid-də görünür** (əvvəlki kritik xəta düzəldildi) | ✅ |
| 12 | **Yuxarıda kiçik tab-lar:** Hamısı · Trendlər · Ən yenilər · VIP + kateqoriya çipləri | ✅ |
| 13 | **Ana səhifədə təsadüfi (random) videolar** — hər gün toxum dəyişir | ✅ |
| 14 | **Axtarış səhifənin ən yuxarısında**, geniş input + loqo ilə bir sırada | ✅ |
| 15 | **Performans:** WebP şəkillər, `?v=hash` keş-busting, 1 il immutable keş, LCP preload, `content-visibility` | ✅ |

**Əlavə:** kateqoriya səhifələri, teq səhifələri, sıralama (yeni / köhnə / izlənmə / müddət),
`404.html`, `sitemap.xml`, `robots.txt`, PWA manifest, favicon, JSON-LD (`VideoObject`).

---

## 2. URL xəritəsi (hazır giriş nöqtələri)

| Yol | Təsvir |
|-----|--------|
| `/` | Ana səhifə — hero, tab-lar (Trendlər/Ən yenilər/VIP), kateqoriya çipləri, təsadüfi videolar grid-i |
| `/videolar/` | Bütün videolar (sıralama + kateqoriya çipləri) |
| `/trendler/` | İzlənmə sayına görə sıralanmış videolar |
| `/yeniler/` | Yükləmə tarixinə görə ən yenilər |
| `/vip/` | VIP (seçilmiş) videolar |
| `/video/<slug>/` | **İzləmə səhifəsi** — pleyer, bitmə ekranı, paylaşma, tövsiyələr |
| `/kateqoriya/` | Kateqoriyaların siyahısı |
| `/kateqoriya/<slug>/` | Kateqoriya üzrə videolar (`tebiet`, `seyahat`, `istirahet`) |
| `/teq/` | Bütün teqlər |
| `/teq/<slug>/` | Teq üzrə videolar (`palma`, `deniz`, `cimerlik`, …) |
| `/axtar/?q=<söz>` | Axtarış səhifəsi (ad / teq / kateqoriya) |
| `/haqqinda/` | Haqqımızda + əlaqə |
| `/qaydalar/` | İstifadə qaydaları, məxfilik, müəllif hüquqları |
| `/404.html` | Səhifə tapılmadı |

**Hazır video linkləri**

- `/video/sakit-tropik-sahil/` — *Sakit Tropik Sahil*
- `/video/firuzevi-deniz-palmalar/` — *Firuzəyi Dəniz və Palmalar*
- `/video/gunesli-cimerlik-menzeresi/` — *Günəşli Çimərlik Mənzərəsi*

---

## 3. Render.com-da deploy

### Variant A — Dashboard (əl ilə, 2 dəqiqə)

1. **New → Static Site** → GitHub repo-nu seç (`demoooooo`).
2. Branch: `main`
3. **Build Command:** `node tools/build.mjs`
4. **Publish Directory:** `dist`
5. **Create Static Site** → bitdi.

> `NODE_VERSION` lazım deyilsə də, `render.yaml`-da `20.11.1` təyin edilib.
> Əlavə heç bir konfiqurasiya tələb olunmur — `dist/` içində hər şey hazırdır.

### Variant B — Blueprint (`render.yaml`)

Repo-da `render.yaml` var. Render Dashboard → **New → Blueprint** → repo seç → tətbiq et.

### Domen

Settings → **Custom Domain** → domeni əlavə et → DNS (CNAME) → HTTPS avtomatik (Let's Encrypt).
Domeni dəyişdikdən sonra OG linklərinin düzgün olması üçün:

```bash
# Render → Environment → Add Environment Variable
SITE_URL = https://sizin-domen.az
```

Bu dəyər `data/site.json` içindəki `baseUrl`-ı build zamanı əvəz edir.
Paylaşma linkləri (`/video/...`) isə həmişə **runtime-da cari domeni** götürür,
yəni domen dəyişsə də linklər düzgün işləyir.

---

## 4. Video necə əlavə olunur

> **Ən asan yol:** `node tools/yukle.mjs` aləti bütün texniki işləri (format,
> poster, önizləmə, JSON qeydi, build) bir əmrlə görür.
> Addım-addım təlimat: **[`YUKLEME-QAYDASI.md`](YUKLEME-QAYDASI.md)**

### Variant A — avtomatik (tövsiyə olunur)

```bash
node tools/yukle.mjs ~/Downloads/sahil.mp4 \
  --basliq "Qəşəng Sahil" \
  --kateqoriya tebiet \
  --teqler "dəniz,sahil,palma"
```

Alət avtomatik: video formatını brauzerə uyğunlaşdırır (H.264 / `yuv420p` /
`+faststart`), poster + 480px kiçik poster + WebP variantlarını çıxarır,
4 saniyəlik səssiz önizləmə klipi yaradır, `data/videos.json`-a qeyd əlavə edir
və saytı yenidən build edir.

### Variant B — əl ilə

Bütün məzmun **bir JSON faylında** saxlanır: `data/videos.json`.
Sayt ondan avtomatik HTML generasiya edir — əl ilə HTML yazmaq lazım deyil.

1. Video faylını `videos/` qovluğuna at, məsələn `videos/yeni-video.mp4`.
2. Poster (örtük şəkli) `images/yeni-video.jpg` olaraq yerləşdir.
3. Kiçik intro klip (tövsiyə olunur, 3–5 saniyə, səssiz) → `videos/previews/yeni-video-preview.mp4`.
4. `data/videos.json` faylına yeni obyekt əlavə et:

```json
{
  "id": 4,
  "slug": "yeni-video",
  "title": "Yeni Video Adı",
  "subtitle": "Qısa alt başlıq",
  "description": "Video haqqında 2-3 cümləlik təsvir.",
  "category": "tebiet",
  "tags": ["dəniz", "günəş", "yeni-teq"],
  "video": "/videos/yeni-video.mp4",
  "preview": "/videos/previews/yeni-video-preview.mp4",
  "poster": "/images/yeni-video.jpg",
  "posterSmall": "/images/yeni-video-480.jpg",
  "durationSeconds": 20,
  "width": 1280,
  "height": 720,
  "publishedAt": "2026-12-01",
  "views": 0,
  "vip": false,
  "featured": false,
  "source": "TropikVizion",
  "credit": "Öz materialı"
}
```

5. `node tools/build.mjs` (və ya Render-də avtomatik build) — sayt hazırdır.

### Build validasiyası nələri yoxlayır

`node tools/build.mjs` səhv məzmunu **heç vaxt** səssizcə keçirmir. Aşağıdakı
hallarda build dayanır və aydın xəta yazır:

- `preview` sahəsinə **şəkil** yazılıbsa (əvvəl bu, səssiz sınıq kart yaradırdı)
- `slug` içində nöqtə/boşluq/böyük hərf varsa və ya fayl uzantısı ilə bitirsə
- `poster` / `posterSmall` şəkil deyilsə
- hər hansı fayl repo-da fiziki olaraq yoxdursa (ad hərf həssasızdır)
- `durationSeconds` / `width` / `height` sıfır və ya mənfidirsə
- `publishedAt` `YYYY-MM-DD` formatında deyilsə
- slug təkrarlanırsa və ya kateqoriya mövcud deyilsə

### Sahələr

| Sahə | Məcburi | İzah |
|------|---------|------|
| `slug` | ✅ | URL hissəsi (`/video/<slug>/`). Yalnız `a-z`, `0-9`, `-` |
| `title` | ✅ | Video adı (kartda, başlıqda, OG-də) |
| `description` | ✅ | İzləmə səhifəsindəki təsvir + meta description |
| `category` | ✅ | `data/site.json` → `categories[].slug` |
| `tags` | — | Sərbəst teqlər; hər teq üçün avtomatik səhifə yaranır |
| `video` | ✅ | Əsas MP4 faylı |
| `preview` | — | **Yalnız video** (`.mp4`). Hover/sürüşdürmə intro klipi |
| `poster` / `posterSmall` | ✅ / — | Örtük şəkilləri (768px / 480px) |
| `durationSeconds` | ✅ | Kartdakı müddət nişanı + JSON-LD |
| `publishedAt` | ✅ | `YYYY-MM-DD` — «Yeni» nişanı və sıralama üçün |
| `views` | ✅ | Başlanğıc izlənmə sayı |
| `vip` | — | `true` → VIP bölməsinə düşür |
| `featured` | — | `true` → ana səhifə hero-si (yalnız bir videoda) |

### Yeni kateqoriya / teq

- **Kateqoriya:** `data/site.json` → `categories` massivinə əlavə et
  (`slug`, `name`, `description`, `icon`, `accent`). İkonlar: `leaf`, `compass`, `spa`, `film`, `grid`.
- **Teq:** kateqoriya kimi ayrıca qeyd lazım deyil — videonun `tags` massivinə yaz,
  `/teq/<slug>/` səhifəsi avtomatik yaranır.

### Video optimizasiyası (tövsiyə olunan `ffmpeg` əmri)

```bash
# Əsas video — web üçün, faststart (dərhal oynamağa başlayır)
ffmpeg -i input.mp4 -c:v libx264 -preset slow -crf 22 -pix_fmt yuv420p \
       -profile:v high -level 4.0 -movflags +faststart -an videos/ad.mp4

# Intro önizləmə — 4 saniyə, kiçik ölçü, səssiz
ffmpeg -ss 1 -t 4 -i input.mp4 -vf scale=480:-2 -c:v libx264 -preset slow \
       -crf 30 -pix_fmt yuv420p -movflags +faststart -an videos/previews/ad-preview.mp4

# Poster
ffmpeg -ss 8 -i input.mp4 -frames:v 1 -q:v 3 images/ad.jpg
ffmpeg -i images/ad.jpg -vf scale=480:-2 -q:v 4 images/ad-480.jpg
```

---

## 5. Layihə strukturu

```
webapp/
├── data/
│   ├── site.json          # Sayt konfiqurasiyası: nav, kateqoriyalar, footer, mətnlər
│   └── videos.json        # BÜTÜN VİDEOLAR (yeganə məzmun mənbəyi)
├── tools/
│   ├── build.mjs          # Generator: JSON → HTML, validasiya, sitemap
│   ├── pages.mjs          # Səhifə şablonları (ana, listinq, izləmə, axtarış…)
│   └── partials.mjs       # Ortaq komponentlər: head, header, footer, kart, ikonlar
├── assets/
│   ├── css/style.css      # Dizayn sistemi + responsive
│   └── js/
│       ├── app.js         # Menyu, hover önizləmə, axtarış, sıralama, toast
│       └── video.js       # Pleyer, bitmə ekranı, bəyənmə, paylaşma
├── videos/                # MP4 videolar + previews/
├── images/                # Posterlər + favicon PNG
├── dist/                  # BUILD ÇIXIŞI (Render bunu yayımlayır)
├── render.yaml            # Render Blueprint
├── site.webmanifest        # PWA manifest
├── favicon.svg
├── package.json
└── README.md
```

`dist/` **əl ilə redaktə olunmur** — hər dəfə `node tools/build.mjs` ilə sıfırdan yaradılır.

---

## 6. Yerli test

```bash
node tools/build.mjs          # saytı yığ
npx serve dist -l 3000        # http://localhost:3000
```

---

## 7. Texniki qeydlər

- **Backend yoxdur:** bütün məzmun build zamanı statik HTML-ə çevrilir.
- **İzlənmə sayğacı:** statik sayt olduğu üçün server tərəfli sayğac yoxdur.
  `views` dəyəri `data/videos.json`-dan gəlir; brauzer öz sessiyasında realistik
  kiçik artım göstərir (`localStorage`, +120 maksimum). Yəni rəqəm yalançı deyil —
  sadəcə per-istifadəçi simulasiyadır. Real qlobal sayğac lazımdırsa, xarici
  analitika (məs. Plausible, Umami) inteqrasiya etmək kifayətdir.
- **Önizləmə:** `preload="none"` + `muted` + `playsinline` — mobil Safari və
  Chrome autoplay siyasətinə uyğundur. `prefers-reduced-motion` hörmət olunur.
- **Uyğunluq:** Chrome, Edge, Firefox, Safari (masaüstü + iOS/Android).
  Video: H.264 + `yuv420p` + `faststart` = maksimum brauzer dəstəyi.
- **Render routing:** `dist/` daxilində hər qovluqda `index.html` var; statik fayl
  serveri `/video/slug/` ünvanını avtomatik həmin qovluğun `index.html`-inə bağlayır.
  Catch-all rewrite **yoxdur** (əks halda bütün linklər 404.html-ə düşərdi).

---

## 8. Hazır olmayan / növbəti addımlar

- [ ] Real qlobal izlənmə statistikası (xarici analitika ilə)
- [ ] Video yükləmə forması (backend tələb edir — hazırkı statik arxitekturaya ziddir)
- [ ] Çoxdilli interfeys (en/ru) — `data/site.json` genişləndirilərək mümkündür
- [ ] Şərh/reyting sistemi (backend və ya xarici servis tələb edir)
- [ ] Oynatma siyahısı (playlist) — `data/playlists.json` əlavə etməklə mümkündür
- [ ] Daha çox video: `data/videos.json`-a əlavə et, build avtomatik hamısını bağlayır

---

## 9. Status

- **Platforma:** Render.com Static Site
- **Build:** `node tools/build.mjs` → `dist/`
- **Vəziyyət:** ✅ Hazır (backend yoxdur, 51 fayl, ~8.1 MB)
- **Son yenilənmə:** 29 noyabr 2026

> **Müəllif hüququ qeydi:** layihədə istifadə olunan video materiallar iStock/Getty
> nümunə (watermark-lı) fayllarıdır. Kommersiya məqsədilə yayımlamazdan əvvəl
> lisenziya almaq lazımdır.
