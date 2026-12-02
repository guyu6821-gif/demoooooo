# TropikVizion

Tropik mənzərəli kiçik video kolleksiyası. Sayt **tam statikdir** (GitHub Pages),
admin paneli isə **heç bir server olmadan** birbaşa GitHub API-yə yazır.

---

## 1. Hazır funksiyalar

| # | Funksiya | Status |
|---|----------|--------|
| 1 | Ana səhifədə bütün videolar ardıcıl lent kimi (YouTube modeli) | ✅ |
| 2 | Video səhifəsi: nativ pleyer + tam ekran | ✅ |
| 3 | **Video bitəndə pəncərə**: «Yenidən izlə» · «Növbəti video» · «Təsadüfi» + növbəti videonun önizləməsi | ✅ |
| 4 | **«Təsadüfi video»** — alt menyuda, video səhifəsində və video sonu pəncərəsində (server sorğusu yoxdur, dərhal keçir) | ✅ |
| 5 | `/tesadufi/` — JS işləmədikdə ehtiyat yönləndirmə səhifəsi | ✅ |
| 6 | **Tam statik admin paneli** — birbaşa GitHub REST API (server, ftp, terminal lazım deyil) | ✅ |
| 7 | Admin: video yükləmə (sürüklə-burax, lokal önizləmə, faiz) | ✅ |
| 8 | Admin: ad, slug, kateqoriya, teqlər, tarix, açıqlama, kredit, poster | ✅ |
| 9 | Admin: poster videodan **brauzerdə** çıxarılır (768px + 480px JPEG) | ✅ |
| 10 | Admin: video siyahısı + axtarış, redaktə, silmə (təsdiq pəncərəsi) | ✅ |
| 11 | Admin: kateqoriya və teqləri redaktə (videolu kateqoriya silinmir) | ✅ |
| 12 | Admin: parametrlər tabı — repo/branç/token, vəziyyət, token silmə | ✅ |
| 13 | Hər yükləmə **bir atomik commit** (video + posterlər + `data/videos.json`) | ✅ |
| 14 | GitHub Actions — `main`-a hər push-da sayt avtomatik yenidən qurulur və dərc olunur | ✅ |
| 15 | Alt qovluq dəstəyi (`BASE_PATH`) — `user.github.io/REPO/` üçün | ✅ |
| 16 | Range dəstəyi (lokal önizləmədə video axtarışı/içəri sarma) | ✅ |

---

## 2. URL xəritəsi

| Yol | Təsvir |
|-----|--------|
| `/` | Ana səhifə — bütün videolar sıra ilə |
| `/videolar/` | Bütün videolar + kateqoriya filtri |
| `/video/<slug>/` | İzləmə səhifəsi (pleyer, təsvir, digər videolar, video sonu pəncərəsi) |
| `/tesadufi/` | Təsadüfi video (avtomatik yönləndirir) |
| `/kateqoriya/` · `/kateqoriya/<slug>/` | Kateqoriyalar |
| `/teq/` · `/teq/<slug>/` | Teqlər |
| `/axtar/?q=<söz>` | Axtarış |
| `/haqqinda/` · `/qaydalar/` | Mətn səhifələri |
| **`/admin/`** | **Admin paneli** (saytın alt menyusunda «Admin paneli» linki) |

---

## 3. Admin paneli — necə işləyir

Panel **statik HTML/CSS/JS**-dir, `admin/` qovluğundadır və build zamanı
`dist/admin/` içinə köçürülür. Server tələb etmir.

### Giriş

1. `<sayt>/admin/` ünvanını aç.
2. Repo sahibi, repo adı, branç (ilkin doldurulub) və **GitHub token** yaz.
3. «Daxil ol».

Token yalnız **bu brauzerdə** (`localStorage`, istəsən `sessionStorage`)
saxlanılır — heç bir serverə, heç bir üçüncü tərəfə göndərilmir.
Sorğular birbaşa `https://api.github.com`-a gedir.

### Token yaradılması

GitHub → Settings → Developer settings → **Personal access tokens → Fine-grained tokens**

- Repository access: **Only select repositories** → `demoooooo`
- Permissions → Repository permissions → **Contents: Read and write**

> Klassik token (`ghp_…`) də işləyir — bu halda **repo** scope-u seçilməlidir.

### Yükləmə axını

```
video seç → poster brauzerdə çıxarılır (canvas)
          → Git Data API: blob(lar) → tree → commit → ref
          → data/videos.json + videos/<slug>.mp4 + images/<slug>.jpg(+ -480.jpg)
          → GitHub Actions saytı ~1 dəqiqədə yenidən qurur
```

### İstifadə olunan GitHub endpoint-ləri

| Məqsəd | Endpoint |
|--------|----------|
| Repo yoxlaması | `GET /repos/{owner}/{repo}` |
| Fayl oxuma | `GET /repos/{owner}/{repo}/contents/{path}` |
| Blob yaratma | `POST /repos/{owner}/{repo}/git/blobs` |
| Ağac | `POST /repos/{owner}/{repo}/git/trees` |
| Commit | `POST /repos/{owner}/{repo}/git/commits` |
| Branç yeniləmə | `PATCH /repos/{owner}/{repo}/git/refs/heads/{branch}` |

Fayl limiti: GitHub 100 MB — panel praktik olaraq **95 MB** qəbul edir.

---

## 4. Data modeli

```
data/site.json         → sayt adı, təsvir, e-poçt, baseUrl, basePath
data/categories.json   → [ { slug, name, description } ]
data/tags.json         → [ "dəniz", "sahil", ... ]
data/videos.json       → video metadatası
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
  "preview": "",
  "poster": "/images/sakit-tropik-sahil.jpg",
  "posterSmall": "/images/sakit-tropik-sahil-480.jpg",
  "durationSeconds": 23,
  "width": 768,
  "height": 432,
  "publishedAt": "2026-11-29",
  "credit": "iStock"
}
```

---

## 5. Lokal işə salma (yalnız önizləmə)

```bash
npm run build      # dist/ yaradır
npm start          # http://localhost:3000  (statik önizləmə serveri)
npm test           # build nәticәsini yoxlayır (sınıq link, çatışmayan fayl)
```

`server.mjs` yalnız `dist/` qovluğunu göstərən kiçik statik serverdir
(Range dəstəyi ilə). Admin paneli ondan asılı deyil.

### Alt qovluqda qurma (GitHub Pages)

```bash
BASE_PATH=/demoooooo npm run build     # → https://user.github.io/demoooooo/
npm run build                          # → domen kökü
```

Bütün `href`/`src`/`action`/`poster` linkləri avtomatik `BASE_PATH` ilə
əvəz olunur (`tools/config.mjs` → `applyBase`). Admin paneldə isə bütün
yollar **nisbi** (`./`, `../`) olduğu üçün hər iki halda işləyir.

---

## 6. Yerləşdirmə — GitHub Pages

1. Repo → **Settings → Pages → Source: GitHub Actions**.
2. `main`-a push et — `.github/workflows/pages.yml` saytı qurub dərc edir.
3. `BASE_PATH` workflow-da `actions/configure-pages` nəticəsindən avtomatik götürülür.

Domen kökündə yerləşdirmək istəsəniz: `data/site.json` → `"basePath": ""`
və workflow-da `BASE_PATH: ""` verin.

---

## 7. Təhlükəsizlik

- Token repoya **heç vaxt** yazılmır — yalnız brauzerin yaddaşında saxlanılır.
- `admin.js`-də heç bir sirdəyər yoxdur.
- `robots.txt` → `Disallow: /admin/`.
- Panel HTML-ində `<meta name="robots" content="noindex, nofollow">`.
- Tokeni itirsəniz: GitHub → Settings → Tokens → **Revoke**.
- Paneldə «Parametrlər → Tokeni sil» brauzerdəki surəti də silir.

> Qeyd: statik panel olduğu üçün token istifadəçinin brauzerindədir.
> Şəxsi cihazda işlədin; ictimai kompüterdə «Bu brauzerdə yadda saxla»
> işarəsini götürün və ya çıxışdan sonra tokeni silin.

---

## 8. Struktur

```
admin/                 # statik admin paneli (HTML/CSS/JS → GitHub API)
assets/css/style.css   # sayt üslubu
assets/js/app.js       # menyu, axtarış, təsadüfi video
assets/js/video.js     # video sonu pəncərəsi, link kopyalama
assets/js/random.js    # /tesadufi/ yönləndirməsi
tools/build.mjs        # statik sayt qurucusu
tools/pages.mjs        # səhifə şablonları
tools/partials.mjs     # ortaq HTML hissələri (head, header, footer, kart)
tools/config.mjs       # BASE_PATH / link düzəlişləri
tools/check.mjs        # build yoxlanışı (npm test)
server.mjs             # lokal statik önizləmə serveri
data/                  # məzmun (JSON)
videos/ · images/      # media
.github/workflows/     # Pages dərc workflow-u
dist/                  # build çıxışı (commit edilmir)
```

---

## 9. Növbəti addımlar (təkliflər)

- [ ] Video faylını hissələrlə (chunked) göndərmək — 100 MB-dan böyük faylllar üçün
- [ ] Çoxdilli interfeys
- [ ] Oynatma siyahıları (playlist)
- [ ] Video yükləmə zamanı serverdə H.264-ə çevirmə (indiki halda brauzer faylı olduğu kimi göndərir)

---

**Son yenilənmə:** 2 dekabr 2026
