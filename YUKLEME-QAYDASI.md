# Video yükləmə qaydası — addım-addım

Bu sənəd TropikVizion saytına video əlavə etməyin **dəqiq** yolunu izah edir.
Hər addımı sıra ilə etsəniz, video mütləq saytda görünəcək və oynayacaq.

> **Qısa cavab:** bir əmr. `node tools/yukle.mjs <fayl> --basliq "Ad"`
>
> Qalan hər şey (format, poster, önizləmə, JSON, build) avtomatikdir.

---

## 0. Bir dəfəlik hazırlıq (yalnız ilk dəfə)

### 0.1. Node.js

Lazımdır: **Node.js 18 və ya daha yeni**.

```bash
node -v
```

Əgər `v18`-dən kiçikdirsə və ya "command not found" yazırsa → https://nodejs.org
saytından LTS versiyanı quraşdırın.

### 0.2. ffmpeg

Poster şəkli və önizləmə klipi bundan asılıdır.

| Sistem | Əmr |
|--------|-----|
| Windows | `winget install Gyan.FFmpeg` |
| macOS | `brew install ffmpeg` |
| Ubuntu / Debian | `sudo apt install ffmpeg` |

Yoxlama:

```bash
ffmpeg -version
```

### 0.3. Repo-nu kompüterinizə götürün

```bash
git clone https://github.com/guyu6821-gif/demoooooo.git
cd demoooooo
```

> Qovluğun adı `demoooooo` ola bilər, amma bütün əmrlər repo-nun **kök
> qovluğunda** icra olunmalıdır (`package.json` faylının olduğu yer).

---

## 1. Videounu hazırlayın

### 1.1. Fayl formatı

Sayt **MP4 / H.264** qəbul edir. Alət bunu avtomatik düzəldir, amma vaxta
qənaət üçün:

| Sizin faylınız | Nə olur |
|----------------|---------|
| `.mp4` (H.264) | ✅ birbaşa istifadə olunur, sürətli |
| `.mov`, `.mkv`, `.avi`, `.webm` | 🔄 avtomatik MP4-ə çevrilir |
| `.mp4` (HEVC / H.265) | 🔄 avtomatik H.264-ə çevrilir (brauzerlər H.265-i açmır) |
| 4K / çox böyük fayl | 🔄 1920px-ə kiçildilir |

### 1.2. Fayl adı — VACİB

Fayl adı **yalnız** kiçik latın hərfləri, rəqəm və `-` ola bilər.
Ən yaxşısı: sadə ad verin, çünki sayt URL-i başlıqdan özü yaradır.

```
✅  sahil-gunes.mp4
✅  palma-2026.mp4
❌  Video (1).mp4          ← boşluq, mötərizə
❌  Çimərlik.mp4           ← Azərbaycan hərfləri
❌  videom.MP4             ← böyük hərf uzantı (işləyir, amma qarışıqlıq yaradır)
```

Alət fayl adını deyil, **başlığı** slug üçün istifadə edir — ona görə fayl adı
sadəcə sizin üçün rahat olsun.

### 1.3. Nə qədər uzun olmalıdır?

- **Tövsiyə:** 10 saniyə – 2 dəqiqə
- **Maksimum:** 5 dəqiqə (daha uzunu saytı ağırlaşdırır)
- **Ölçü:** 50 MB-dan böyükdürsə, əvvəlcə kiçildin (aşağıda 7-ci bölmə)

---

## 2. Ən qısa yol — bir əmr

Repo-nun kök qovluğunda:

```bash
node tools/yukle.mjs /tam/yol/video.mp4 --basliq "Video Adı"
```

Windows nümunəsi:

```powershell
node tools/yukle.mjs "C:\Users\Ad\Downloads\sahil.mp4" --basliq "Qəşəng Sahil"
```

macOS / Linux nümunəsi:

```bash
node tools/yukle.mjs ~/Downloads/sahil.mp4 --basliq "Qəşəng Sahil"
```

### Alət nə edir (avtomatik)

```
→ Mühit yoxlanılır…            ffmpeg varmı?
→ Video analiz edilir…         ölçü, kodek, müddət
→ Əsas video hazırlanır…       H.264 + yuv420p + faststart
→ Poster şəkilləri yaradılır…  1280px jpg + 480px jpg + webp
→ Önizləmə klipi yaradılır…    4 san səssiz mp4 (hover üçün)
→ data/videos.json yenilənir…  yeni qeyd əlavə olunur
→ Sayt yenidən build edilir…   dist/ yenilənir
```

Uğurlu nəticə belə görünür:

```
✅ Video hazırdır

   Ad        : Qəşəng Sahil
   URL       : /video/qeseng-sahil/
   Video     : /videos/qeseng-sahil.mp4
   Poster    : /images/qeseng-sahil.jpg
   Önizləmə  : /videos/previews/qeseng-sahil-preview.mp4
   Müddət    : 18 san · 1280×720
```

---

## 3. Bütün seçimlər

| Seçim | İzah | Nümunə |
|-------|------|--------|
| `--basliq` | **Mütləq.** Video adı | `--basliq "Sakit Sahil"` |
| `--altbasliq` | Kiçik alt başlıq | `--altbasliq "Səhər işığı"` |
| `--tesvir` | Uzun təsvir (Google üçün) | `--tesvir "Ağ qumlu sahil..."` |
| `--kateqoriya` | `tebiet`, `seyahat`, `istirahet` | `--kateqoriya seyahat` |
| `--teqler` | Vergüllə ayırın | `--teqler "dəniz,sahil,palma"` |
| `--slug` | URL adı (başlıqdan avtomatik) | `--slug sahil-2026` |
| `--tarix` | `YYYY-MM-DD` (default: bu gün) | `--tarix 2026-12-01` |
| `--gorunus` | Başlanğıc baxış sayı | `--gorunus 1500` |
| `--menbe` | Mənbə adı | `--menbe "iStock"` |
| `--kredit` | Müəllif qeydi | `--kredit "Öz çəkilişim"` |
| `--vip` | VIP bölməsinə sal | `--vip` |
| `--secilmis` | Ana səhifə hero-su et | `--secilmis` |
| `--onizleme-yox` | Önizləmə klipi yaratma | `--onizleme-yox` |
| `--build-yox` | Yalnız JSON-a yaz, build etmə | `--build-yox` |

### Tam nümunə

```bash
node tools/yukle.mjs ~/Downloads/palma.mp4 \
  --basliq "Palma Kölgəsində Səhər" \
  --altbasliq "Sakit bir başlanğıc" \
  --tesvir "Günəş doğarkən palma ağaclarının kölgəsi ağ qumun üzərinə düşür." \
  --kateqoriya istirahet \
  --teqler "palma,səhər,sakit,çimərlik" \
  --tarix 2026-12-01 \
  --vip
```

---

## 4. Nəticəni yoxlayın

### 4.1. Lokal test (mütləq edin!)

```bash
node tools/build.mjs
npx serve dist -l 3000
```

Brauzerdə açın: **http://localhost:3000**

Yoxlanılacaq:

- [ ] Ana səhifədə video kartı görünür
- [ ] Kartın poster şəkli var (boş/qara deyil)
- [ ] Kartın üzərinə gələndə qısa önizləmə oynayır
- [ ] Karta klik → `/video/<slug>/` açılır
- [ ] **Videо oynayır** (oynat düyməsinə basın)
- [ ] Səhifəni yeniləyin (F5) — hər şey yerindədir

### 4.2. Brauzer konsolunu yoxlayın

`F12` → **Console** tab. Heç bir qırmızı xəta olmamalıdır.

---

## 5. GitHub-a göndərin

```bash
git add .
git commit -m "Yeni video: Video Adı"
git push
```

### Vəziyyəti yoxlamaq

```bash
git status          # "working tree clean" olmalıdır
git log --oneline -3
```

### Nə göndərilir?

| Qovluq | Göndərilir? | Səbəb |
|--------|-------------|-------|
| `videos/` | ✅ | Video faylları |
| `videos/previews/` | ✅ | Önizləmə klipləri |
| `images/` | ✅ | Poster şəkilləri |
| `data/videos.json` | ✅ | Video siyahısı |
| `dist/` | ❌ | `.gitignore`-dadır — Render-də yenidən build olunur |

> `dist/` göndərilmir, çünki Render (və ya hansı host istifadə edirsinizsə)
> `node tools/build.mjs` əmrini özü işlədir və `dist/`-i sıfırdan yaradır.
> Bu, düzgün yoldur — ikiqat məlumat saxlamırıq.

---

## 6. Deploy-dan sonra

1. Host (Render) avtomatik build edir — 1-3 dəqiqə gözləyin.
2. Saytı açın, yeni videonu tapın.
3. **Xüsusilə yoxlayın:** posteri yüklənir? video oynayır?
4. Link düzgündür? `/video/<slug>/`

### Keş problemi varsa

Sayt HTML-i `max-age=0, must-revalidate` ilə verilir, yəni dərhal yenilənir.
Şəkillər/videolar isə 1 il keşlənir — **amma** `?v=<hash>` parametri ilə,
yəni fayl dəyişəndə URL də dəyişir və köhnə keş avtomatik əhəmiyyətsiz olur.

Heç nə görünmürsə: `Ctrl + Shift + R` (sərt yeniləmə) edin.

---

## 7. Əl ilə yükləmə (alət işləmirsə)

Alət işləmirsə (məs. ffmpeg quraşdıra bilmirsinizsə), 3 fayl hazırlayıb
JSON-a əl ilə yazmalısınız.

### 7.1. Video faylı

```bash
ffmpeg -i input.mp4 \
  -c:v libx264 -profile:v main -level 4.1 -pix_fmt yuv420p \
  -crf 22 -preset medium \
  -vf "scale='min(1920,iw)':-2" \
  -c:a aac -b:a 128k -ac 2 \
  -movflags +faststart \
  videos/ad-slug.mp4
```

**Kritik hissə:** `-pix_fmt yuv420p` və `-movflags +faststart`.
Birincisi olmasa Safari açmır, ikincisi olmasa video yüklənməmiş kimi
görünür (bütün fayl endirilənə qədər heç nə olmur).

### 7.2. Poster (örtük şəkli)

```bash
# 1280px poster
ffmpeg -ss 2 -i videos/ad-slug.mp4 -frames:v 1 -vf "scale=1280:-2" -q:v 3 images/ad-slug.jpg

# 480px kiçik poster
ffmpeg -ss 2 -i videos/ad-slug.mp4 -frames:v 1 -vf "scale=480:-2" -q:v 3 images/ad-slug-480.jpg
```

`-ss 2` — 2-ci saniyədən kadr götür. İlk kadr çox vaxt qara olur, ona görə
1-3 saniyə seçin.

WebP variantı (tövsiyə olunur, sürətli yüklənir):

```bash
ffmpeg -i images/ad-slug.jpg -q:v 78 images/ad-slug.webp
ffmpeg -i images/ad-slug-480.jpg -q:v 78 images/ad-slug-480.webp
```

> ⚠️ **Diqqət:** WebP faylı yaratmasanız, `images/` qovluğunda `.webp`
> olmayacaq. Sayt bunu avtomatik yoxlayır və webp `<source>`-u yazmır —
> sınıq şəkil göstərmir. Amma əl ilə JSON yazsanız və webp yoxdursa,
> heç bir problem olmur.

### 7.3. Önizləmə klipi (hover üçün)

```bash
ffmpeg -ss 0.5 -t 4 -i videos/ad-slug.mp4 \
  -an -c:v libx264 -profile:v main -pix_fmt yuv420p \
  -crf 30 -preset veryfast -vf "scale=480:-2" \
  -movflags +faststart \
  videos/previews/ad-slug-preview.mp4
```

`-t 4` — 4 saniyə. `-an` — səssiz (autoplay üçün mütləqdir).

### 7.4. JSON qeydi

`data/videos.json` faylının sonuna (kənar `]` işarəsindən **əvvəl**) əlavə edin:

```json
{
  "id": 4,
  "slug": "ad-slug",
  "title": "Video Adı",
  "subtitle": "Qısa alt başlıq",
  "description": "2-3 cümləlik təsvir.",
  "category": "tebiet",
  "tags": ["dəniz", "sahil"],
  "video": "/videos/ad-slug.mp4",
  "preview": "/videos/previews/ad-slug-preview.mp4",
  "poster": "/images/ad-slug.jpg",
  "posterSmall": "/images/ad-slug-480.jpg",
  "durationSeconds": 18,
  "width": 1280,
  "height": 720,
  "publishedAt": "2026-12-01",
  "views": 0,
  "vip": false,
  "featured": false,
  "source": "TropikVizion",
  "credit": "Öz materialım"
}
```

Və əvvəlki qeydin sonuna **vergül** qoyun. JSON-da sonuncu elementdən sonra
vergül **olmaz**.

Əgər `preview` klipi yaratmadınızsa, `"preview": ""` yazın — build bunu qəbul edir.

### 7.5. Build + test

```bash
node tools/build.mjs
```

Validasiya xəta versə, mesajı diqqətlə oxuyun — hansı fayl/sahənin səhv
olduğunu dəqiq yazır.

---

## 8. Tez-tez rast gəlinən problemlər

### ❌ "Video yüklədim, saytda görünmür"

**Səbəb 1 — JSON qeydi yoxdur.** Fayl `videos/` qovluğunda olsa belə, sayt onu
`data/videos.json`-da qeyd olmayınca göstərmir.
→ `yukle.mjs` alətindən istifadə edin, JSON qeydi avtomatik yaranır.

**Səbəb 2 — commit/push edilməyib.** Yerli kompüterdə işləyir, saytda yox.
→ `git status` ilə yoxlayın, `git add . && git commit && git push` edin.

**Səbəb 3 — fayl adı uyğun deyil.** JSON-da `yeni-video.mp4`, diskdə
`Yeni-Video.mp4`. Linux serverləri **hərf həssasızdır**.
→ Adları tam eyni edin. Build validasiyası bunu tutur.

**Səbəb 4 — build xətası.** Host-da build uğursuz olub, köhnə versiya qalıb.
→ Host-un build loguna baxın.

### ❌ "Kart görünür, amma poster boşdur"

Poster faylı yoxdur və ya yol səhvdir.
→ `images/` qovluğunda faylın olduğunu yoxlayın, `poster` sahəsindəki yolun
`/images/...` olduğuna əmin olun.

### ❌ "Video səhifəsi açılır, amma video qara qalır"

Bu, əvvəl ən çox rast gəlinən problem idi — **indi mesaj göstərilir**.
Səbəblər:

| Səbəb | Həll |
|-------|------|
| `faststart` yoxdur | `-movflags +faststart` ilə yenidən kodlaşdırın |
| `yuv420p` deyil | `-pix_fmt yuv420p` əlavə edin |
| HEVC / H.265 kodek | `-c:v libx264` ilə çevirin |
| Fayl 404 | Yolu və fayl adını yoxlayın |
| Fayl çox böyükdür, yavaş yüklənir | Kiçildin (7.1) |

### ❌ "Kartın üzərinə gələndə önizləmə oynamır"

- `preview` sahəsi boşdur → normaldır, poster göstərilir
- `preview` şəkildir (`.jpg`) → **build indi bunu xəta kimi tutur**
- Mobil cihazdasınız → hover yoxdur; karta **soldan sağa sürüşdürün**

### ❌ Build xətası: "'preview' video faylı olmalıdır"

`preview` sahəsinə `.jpg` yazmısınız. Ya mp4 önizləmə yaradın, ya da sahəni
tamamilə silin (`"preview": ""`).

### ❌ Build xətası: "slug yalnız kiçik hərf..."

`slug`-da nöqtə, boşluq və ya böyük hərf var. Düzgün: `sakit-tropik-sahil`.
Ən çox rast gəlinən səhv: slug-ı fayl adından `.mp4` ilə birlikdə götürmək.

---

## 9. Yükləmədən əvvəl yoxlama siyahısı

Hər video üçün bunları təsdiqləyin:

- [ ] Müəllif hüququ mənimdir və ya lisenziyalıdır
- [ ] Video 5 dəqiqədən qısadır
- [ ] Fayl 50 MB-dan kiçikdir (və ya kiçildilib)
- [ ] `node tools/yukle.mjs ...` uğurla bitdi
- [ ] `node tools/build.mjs` xətasız keçdi
- [ ] Lokal testdə video oynayır
- [ ] Konsolda (F12) xəta yoxdur
- [ ] `git status` → commit edilib, push olunub

---

## 10. Fayl strukturu (yükləmədən sonra)

```
demoooooo/
├── data/
│   └── videos.json                    ← video qeydləri (mənbə)
├── videos/
│   ├── ad-slug.mp4                    ← əsas video
│   └── previews/
│       └── ad-slug-preview.mp4        ← hover önizləmə
├── images/
│   ├── ad-slug.jpg                    ← böyük poster
│   ├── ad-slug.webp                   ← webp variant
│   ├── ad-slug-480.jpg                ← kiçik poster
│   └── ad-slug-480.webp               ← kiçik webp
├── tools/
│   ├── yukle.mjs                      ← yükləmə aləti
│   ├── build.mjs                      ← generator + validasiya
│   ├── pages.mjs                      ← səhifə şablonları
│   └── partials.mjs                   ← ortaq komponentlər
└── dist/                              ← build çıxışı (git-ə düşmür)
```

---

## 11. Kömək

```bash
node tools/yukle.mjs --help      # bütün seçimlər
node tools/build.mjs             # validasiya + build
```

Xəta mesajları Azərbaycan dilindədir və həmişə **hansı fayl**, **hansı sahə**
və **nə etmək lazım** olduğunu göstərir.
