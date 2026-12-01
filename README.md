# TropikVizion

Tropik mənzərəli kiçik video kolleksiyası. Sayt statik HTML kimi qurulur,
admin paneli isə videoları GitHub repo-ya birbaşa yükləyir.

---

## 1. Hazır funksiyalar

| # | Funksiya | Status |
|---|----------|--------|
| 1 | Ana səhifədə bütün videolar ardıcıl lent kimi (YouTube modeli) | ✅ |
| 2 | «Həftənin seçimi», hero, tab-lar, VIP/trendlər bölmələri tamamilə silinib | ✅ |
| 3 | Sadə, yığcam dizayn — tək tipografiya, minimal dekor | ✅ |
| 4 | Video səhifəsi: nativ pleyer + **bir** tam ekran mexanizmi | ✅ |
| 5 | `/admin` — yalnız parolla girilən idarəetmə paneli | ✅ |
| 6 | Admin: video yükləmə (sürüklə-burax), faiz göstəricisi | ✅ |
| 7 | Admin: ad, açıqlama, kateqoriya, teqlər, tarix, thumbnail | ✅ |
| 8 | Admin: video siyahısı, redaktə, silmə | ✅ |
| 9 | Admin: kateqoriya və teqləri ayrı-ayrı redaktə etmə | ✅ |
| 10 | Yüklənən video avtomatik emal olunur (MP4 H.264, poster, önizləmə) | ✅ |
| 11 | GitHub inteqrasiyası — fayllar `videos/`, meta `data/videos.json` | ✅ |
| 12 | Range dəstəyi (video axtarışı/içəri sarma işləyir) | ✅ |

---

## 2. URL xəritəsi

| Yol | Təsvir |
|-----|--------|
| `/` | Ana səhifə — bütün videolar sıra ilə |
| `/videolar/` | Bütün videolar + kateqoriya filtri |
| `/video/<slug>/` | İzləmə səhifəsi (pleyer, təsvir, digər videolar) |
| `/kateqoriya/` | Kateqoriya siyahısı |
| `/kateqoriya/<slug>/` | Kateqoriya üzrə videolar |
| `/teq/` · `/teq/<slug>/` | Teq siyahısı və teq üzrə videolar |
| `/axtar/?q=<söz>` | Axtarış |
| `/haqqinda/` · `/qaydalar/` | Mətn səhifələri |
| **`/admin`** | **Admin paneli** (saytın alt menyusunda «Admin paneli» linki) |

### Admin panelinə giriş

1. Saytı aç → alt menyudan **«Admin paneli»** linkinə bas (birbaşa: `<domen>/admin`).
2. `ADMIN_PASSWORD` dəyərini parol kimi yaz → **Daxil ol**.

> **Vacib:** admin panelinə yazmaq üçün server tərəfi (`npm start`) işləməlidir.
> `dist/` qovluğu artıq `admin/` qovluğunu da ehtiva edir, ona görə `/admin`
> ünvanı hər yerdə açılır — lakin yalnız Node server işləyəndə API
> (`/api/admin/*`) cavab verir və panel tam funksional olur.
> API olmayan statik hostda panel bunu aydın mesajla bildirir (boş səhifə olmur).

### Admin API

| Metod | Yol | Təsvir |
|-------|-----|--------|
| `POST` | `/api/admin/login` | Giriş (parol) |
| `POST` | `/api/admin/logout` | Çıxış |
| `GET` | `/api/admin/session` | Sessiya vəziyyəti |
| `GET` | `/api/admin/status` | GitHub bağlantısı, ffmpeg, limit |
| `GET` | `/api/admin/videos` | Video siyahısı |
| `POST` | `/api/admin/videos` | Yeni video (multipart) |
| `PUT` | `/api/admin/videos/:slug` | Redaktə |
| `DELETE` | `/api/admin/videos/:slug` | Sil (fayllar da silinir) |
| `GET`/`PUT` | `/api/admin/categories` | Kateqoriyalar |
| `GET`/`PUT` | `/api/admin/tags` | Teqlər |

`/api/admin/session` və `/api/admin/status` cavabında `storage` (`github`/`local`) və
`storageError` sahələri var. **GitHub tokeni etibarsızdırsa** panel kilidlənmir:
server avtomatik `local` rejimə keçir və səbəbi `storageError`-da göstərir.

---

## 3. Data modeli

Kateqoriyalar, teqlər və videolar **ayrı fayllardadır** — yeni kateqoriya
əlavə etmək üçün admin paneldə «Kateqoriyalar» bölməsindən bir sətir yazmaq kifayətdir.

```
data/site.json         → sayt adı, təsvir, e-poçt, domen
data/categories.json   → [ { slug, name, description } ]
data/tags.json         → [ "dəniz", "sahil", ... ]
data/videos.json       → video metadataları
```

`videos.json` qeydi:

```json
{
  "slug": "sakit-tropik-sahil",
  "title": "Sakit Tropik Sahil",
  "description": "…",
  "category": "seyahat",
  "tags": ["dəniz", "sahil"],
  "video": "/videos/sakit-tropik-sahil.mp4",
  "preview": "/videos/previews/sakit-tropik-sahil-preview.mp4",
  "poster": "/images/sakit-tropik-sahil.jpg",
  "posterSmall": "/images/sakit-tropik-sahil-480.jpg",
  "durationSeconds": 23,
  "width": 768,
  "height": 432,
  "publishedAt": "2026-11-29",
  "credit": "iStock"
}
```

Saxlanmır: `views`, `vip`, `featured` — bunlar uydurma göstəricilər idi, silindi.

---

## 4. Quraşdırma

```bash
npm install
cp .env.example .env      # parolu dəyişin
npm run build             # dist/ yaradılır
npm start                 # http://localhost:3000
```

`.env`:

```
ADMIN_PASSWORD=guclu-parol
ADMIN_SESSION_SECRET=32-simvollu-tesadufi-acer

GH_TOKEN=github_pat_...   # yalnız "Contents: Read and write"
GH_OWNER=guyu6821-gif
GH_REPO=demoooooo
GH_BRANCH=main
```

- **GH_TOKEN boşdursa** → fayllar serverdəki qovluğa yazılır (lokal rejim).
- **GH_TOKEN doldurulursa** → hər yükləmə repo-ya bir commit kimi gedir.

---

## 5. GitHub tokeni

1. GitHub → Settings → Developer settings → **Personal access tokens → Fine-grained tokens**
2. Repository access: **Only select repositories** → `demoooooo`
3. Permissions → Repository permissions → **Contents: Read and write**
4. Tokeni `.env` faylına yazın (və ya Render → Environment)

Token **yalnız serverdədir**. `admin/*.js` faylında heç bir token yoxdur;
bütün GitHub sorğuları `server/github.mjs` vasitəsilə gedir.

---

## 6. Təhlükəsizlik

- Parol `ADMIN_PASSWORD` mühit dəyişənindədir, koda yazılmır.
- Sessiya — HMAC ilə imzalanmış `HttpOnly`, `SameSite=Strict` cookie (12 saat).
- Giriş cəhdləri limitlənir (15 dəqiqədə 8 cəhd).
- Bütün `/api/admin/*` (login/logout xaric) autentifikasiya tələb edir.
- Fayl yolları `path.relative` ilə yoxlanılır — qovluqdan çıxmaq mümkün deyil.
- Yükləmə limiti 95 MB (GitHub 100 MB fayl limitinə uyğun).

---

## 7. Quraşdırma strukturu

```
admin/                 # admin paneli (HTML/CSS/JS)
server.mjs             # HTTP server + API
server/
  ├── auth.mjs         # sessiya, parol
  ├── github.mjs       # GitHub Contents/Git Data API
  ├── static.mjs       # statik fayl + Range
  └── store.mjs        # GitHub və ya lokal yazma
tools/
  ├── build.mjs        # statik sayt qurucusu
  ├── pages.mjs        # səhifə şablonları
  ├── partials.mjs     # ortaq HTML hissələri
  └── media.mjs        # ffmpeg emalı
data/                  # məzmun (JSON)
assets/                # CSS/JS
videos/ · images/      # media
dist/                  # build çıxışı (commit edilmir)
```

---

## 8. Yerləşdirmə

**Render.com** — `render.yaml` hazırdır:

- Build: `npm install && npm run build`
- Start: `npm start`
- Sirlər: Environment bölməsində `ADMIN_PASSWORD`, `GH_TOKEN` və s.

`SITE_URL` dəyişəni ilə kanonik domeni təyin etmək olar.

---

## 9. Növbəti addımlar

- [ ] Video yükləmə zamanı böyük fayllar üçün hissəvi (chunked) yükləmə
- [ ] Çoxdilli interfeys
- [ ] Oynatma siyahıları

---

**Son yenilənmə:** 1 dekabr 2026
