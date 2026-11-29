/**
 * TropikVizion — statik sayt generatoru
 * =====================================================================
 * İstifadə:
 *   node tools/build.mjs
 *
 * Nə edir:
 *   data/site.json + data/videos.json → HTML faylları
 *   assets/, images/, videos/, favicon.svg → dist/ içinə köçürülür
 *
 * Render.com Static Site:
 *   Build Command : node tools/build.mjs
 *   Publish Dir   : dist
 * =====================================================================
 */

import fs from "node:fs";
import path from "node:path";
import {
  site, categories, allTags, allVideos as videos,
  homePage, videosPage, trendsPage, newPage, vipPage,
  categoriesIndexPage, categoryPage, tagsIndexPage, tagPage,
  watchPage, searchPage, aboutPage, rulesPage, notFoundPage,
  BUILD_DATE,
} from "./pages.mjs";
import { absUrl, fmtDate, slugify, isVideoPath } from "./partials.mjs";

const ROOT = process.cwd();
const DIST = path.join(ROOT, "dist");

// Render-də SITE_URL mühit dəyişəni ilə domeni avtomatik təyin etmək olar.
// Nümunə: SITE_URL=https://tropikvizion.onrender.com
if (process.env.SITE_URL) {
  site.baseUrl = process.env.SITE_URL.replace(/\/+$/, "");
  console.log("→ SITE_URL tətbiq edildi: " + site.baseUrl);
}

/* ------------------------------ köməkçilər ------------------------------ */

let fileCount = 0;
const warnings = [];

function write(relPath, content) {
  const full = path.join(DIST, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, "utf8");
  fileCount++;
}

function copyDir(fromRel, toRel = fromRel) {
  const from = path.join(ROOT, fromRel);
  const to = path.join(DIST, toRel);
  if (!fs.existsSync(from)) {
    warnings.push("Qovluq tapılmadı, keçildi: " + fromRel);
    return;
  }
  fs.mkdirSync(to, { recursive: true });
  const stack = [{ src: from, dest: to }];
  while (stack.length) {
    const { src, dest } = stack.pop();
    for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
      const s = path.join(src, entry.name);
      const d = path.join(dest, entry.name);
      if (entry.isDirectory()) {
        fs.mkdirSync(d, { recursive: true });
        stack.push({ src: s, dest: d });
      } else if (entry.isFile()) {
        fs.copyFileSync(s, d);
        fileCount++;
      }
    }
  }
}

function copyFile(fromRel, toRel = fromRel) {
  const from = path.join(ROOT, fromRel);
  if (!fs.existsSync(from)) {
    warnings.push("Fayl tapılmadı, keçildi: " + fromRel);
    return;
  }
  const to = path.join(DIST, toRel);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  fileCount++;
}

/* ------------------------------ validasiya ------------------------------ */

function validate() {
  const errors = [];

  for (const v of videos) {
    const label = v.slug || "(slug yoxdur)";
    if (!v.slug) errors.push(label + ": 'slug' sahəsi mütləqdir.");
    if (!v.title) errors.push(label + ": 'title' sahəsi mütləqdir.");
    if (!v.video) errors.push(label + ": 'video' sahəsi mütləqdir.");
    if (!v.poster) errors.push(label + ": 'poster' sahəsi mütləqdir.");

    /* ---- slug qaydaları ----
       Keçmiş real xəta: slug fayl adından götürülmüşdü və ".mp4" ilə bitirdi
       → /video/xxx.mp4/ kimi mənasız URL yarandı. */
    if (v.slug) {
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v.slug)) {
        errors.push(
          label + ": 'slug' yalnız kiçik hərf, rəqəm və tək defis ola bilər " +
          "(nöqtə, boşluq, böyük hərf olmaz). Düzgün nümunə: sakit-tropik-sahil"
        );
      }
      if (/\.(mp4|m4v|webm|mov|jpe?g|png|webp)$/i.test(v.slug)) {
        errors.push(label + ": 'slug' fayl uzantısı ilə bitməməlidir → " + v.slug);
      }
      if (v.slug.length > 80) errors.push(label + ": 'slug' çox uzundur (maks. 80 simvol).");
    }

    /* ---- önizləmə MÜTLƏQ video olmalıdır ----
       Keçmiş real xəta: 'preview' sahəsinə .jpg yazılmışdı. <video src="...jpg">
       heç vaxt oynamır və brauzer heç bir xəta da göstərmir → kart "ölü" görünür. */
    if (v.preview && !isVideoPath(v.preview)) {
      errors.push(
        label + ": 'preview' video faylı olmalıdır (.mp4/.webm), şəkil yox → " + v.preview +
        ". Önizləmə üçün mp4 yaradın və ya 'preview' sahəsini tamamilə silin."
      );
    }

    /* ---- əsas video da video uzantılı olmalıdır ---- */
    if (v.video && !isVideoPath(v.video)) {
      errors.push(label + ": 'video' video faylı olmalıdır (.mp4/.webm) → " + v.video);
    }

    /* ---- poster şəkil olmalıdır ---- */
    for (const field of ["poster", "posterSmall"]) {
      const p = v[field];
      if (!p || /^https?:\/\//i.test(p)) continue;
      if (!/\.(jpe?g|png|webp)$/i.test(p)) {
        errors.push(label + ": '" + field + "' şəkil faylı olmalıdır (.jpg/.png/.webp) → " + p);
      }
    }

    for (const field of ["video", "preview", "poster", "posterSmall"]) {
      if (!v[field]) continue;
      if (/^https?:\/\//i.test(v[field])) continue;
      const p = path.join(ROOT, v[field].replace(/^\/?/, "").split("?")[0]);
      if (!fs.existsSync(p)) {
        errors.push(
          label + ": '" + field + "' faylı repo-da tapılmadı → " + v[field] +
          " (faylı GitHub-a yüklədiyinizə əmin olun; ad böyük/kiçik hərfə həssasdır)"
        );
      }
    }

    /* ---- rəqəmsal sahələr ---- */
    if (v.durationSeconds != null && !(Number(v.durationSeconds) > 0)) {
      errors.push(label + ": 'durationSeconds' 0-dan böyük rəqəm olmalıdır.");
    }
    if (v.width != null && !(Number(v.width) > 0)) errors.push(label + ": 'width' düzgün deyil.");
    if (v.height != null && !(Number(v.height) > 0)) errors.push(label + ": 'height' düzgün deyil.");
    if (v.publishedAt && !/^\d{4}-\d{2}-\d{2}$/.test(v.publishedAt)) {
      errors.push(label + ": 'publishedAt' YYYY-MM-DD formatında olmalıdır → " + v.publishedAt);
    }

    if (!categories.some((c) => c.slug === v.category)) {
      errors.push(label + ": naməlum kateqoriya '" + v.category + "'.");
    }
  }

  const seen = new Set();
  for (const v of videos) {
    if (seen.has(v.slug)) errors.push("Təkrarlanan slug: " + v.slug);
    seen.add(v.slug);
  }

  /* ---- poster-in webp variantı varsa, 480-lik də olsun (sınıq <source> qarşısı) ---- */
  /* Bu blok xəta yox, yalnız xəbərdarlıqdır — sınıq şəkil riskini göstərir. */

  if (errors.length) {
    console.error("\n✖ Məzmun validasiyası uğursuz oldu:\n");
    errors.forEach((e) => console.error("   • " + e));
    console.error("\nDüzəliş edib yenidən cəhd edin (data/videos.json).\n");
    console.error("Alternativ: yeni videonu avtomatik əlavə etmək üçün:");
    console.error("   npm run yukle -- /yol/video.mp4 --basliq \"Video adı\"\n");
    process.exit(1);
  }
}

/* ------------------------------ build ------------------------------ */

function build() {
  console.log("→ Məzmun yoxlanılır…");
  validate();

  if (fs.existsSync(DIST)) fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });

  console.log("→ Səhifələr yaradılır…");

  // Ana səhifə
  write("index.html", homePage());

  // Bölmə səhifələri
  write("videolar/index.html", videosPage());
  write("trendler/index.html", trendsPage());
  write("yeniler/index.html", newPage());
  write("vip/index.html", vipPage());
  write("axtar/index.html", searchPage());

  // Kateqoriyalar
  write("kateqoriya/index.html", categoriesIndexPage());
  for (const cat of categories) {
    write("kateqoriya/" + cat.slug + "/index.html", categoryPage(cat));
  }

  // Teqlər
  write("teq/index.html", tagsIndexPage());
  for (const tag of allTags) {
    write("teq/" + tag.slug + "/index.html", tagPage(tag));
  }

  // Videolar
  if (videos.length) {
    write("video/index.html", videosPage());
    for (const v of videos) {
      write("video/" + v.slug + "/index.html", watchPage(v));
    }
  } else {
    write("video/index.html", videosPage());
  }

  // Statik mətn səhifələri
  write("haqqinda/index.html", aboutPage());
  write("qaydalar/index.html", rulesPage());

  // 404
  write("404.html", notFoundPage());

  console.log("→ Statik fayllar köçürülür…");
  copyDir("assets");
  copyDir("images");
  copyDir("videos");
  copyFile("favicon.svg");
  copyFile("site.webmanifest");

  // robots.txt
  write(
    "robots.txt",
    ["User-agent: *", "Allow: /", "", "Sitemap: " + absUrl(site.baseUrl, "/sitemap.xml"), ""].join("\n")
  );

  // sitemap.xml
  const urls = [{ loc: "/", prio: "1.0", freq: "daily" }];
  urls.push({ loc: "/videolar/", prio: "0.9", freq: "daily" });
  urls.push({ loc: "/trendler/", prio: "0.8", freq: "daily" });
  urls.push({ loc: "/yeniler/", prio: "0.8", freq: "daily" });
  urls.push({ loc: "/vip/", prio: "0.7", freq: "weekly" });
  urls.push({ loc: "/axtar/", prio: "0.5", freq: "monthly" });
  urls.push({ loc: "/kateqoriya/", prio: "0.6", freq: "weekly" });
  categories.forEach((c) => urls.push({ loc: "/kateqoriya/" + c.slug + "/", prio: "0.7", freq: "weekly" }));
  urls.push({ loc: "/teq/", prio: "0.5", freq: "weekly" });
  allTags.forEach((t) => urls.push({ loc: "/teq/" + t.slug + "/", prio: "0.4", freq: "weekly" }));
  videos.forEach((v) => urls.push({ loc: "/video/" + v.slug + "/", prio: "0.9", freq: "monthly" }));
  urls.push({ loc: "/haqqinda/", prio: "0.4", freq: "yearly" });
  urls.push({ loc: "/qaydalar/", prio: "0.3", freq: "yearly" });

  const sitemap = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map(
      (u) =>
        "  <url><loc>" + absUrl(site.baseUrl, u.loc) + "</loc>" +
        "<lastmod>" + new Date(BUILD_DATE).toISOString().slice(0, 10) + "</lastmod>" +
        "<changefreq>" + u.freq + "</changefreq><priority>" + u.prio + "</priority></url>"
    ),
    "</urlset>",
    "",
  ].join("\n");
  write("sitemap.xml", sitemap);

  // Header-lər (Render bəzi başlıqları CDN səviyyəsində tətbiq edir;
  // fayl kimi saxlanması zərərsizdir və Netlify/Vercel üçün də işləyir)
  write(
    "_headers",
    [
      "/*",
      "  X-Content-Type-Options: nosniff",
      "  X-Frame-Options: SAMEORIGIN",
      "  Referrer-Policy: strict-origin-when-cross-origin",
      "",
      "# Versiyalanmış statik aktivlər (?v=hash) — 1 il immutable keş",
      "/assets/*",
      "  Cache-Control: public, max-age=31536000, immutable",
      "",
      "/images/*",
      "  Cache-Control: public, max-age=31536000, immutable",
      "",
      "# Video faylları — 7 gün (Range sorğuları dəstəklənir)",
      "/videos/*",
      "  Cache-Control: public, max-age=604800",
      "  Accept-Ranges: bytes",
      "",
      "# HTML — qısa keş + revalidation (yeni build dərhal görünsün)",
      "/*.html",
      "  Cache-Control: public, max-age=0, must-revalidate",
      "",
    ].join("\n")
  );

  // Render üçün boş commit marker (repo-nun statik sayt kimi tanınmasına kömək edir)
  write(".nojekyll", "");

  report();
}

/* ------------------------------ hesabat ------------------------------ */

function report() {
  const files = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else files.push(p);
    }
  })(DIST);

  let bytes = 0;
  files.forEach((f) => {
    bytes += fs.statSync(f).size;
  });

  const mb = (bytes / 1048576).toFixed(2);

  console.log("");
  console.log("✔ Build tamamlandı");
  console.log("  ──────────────────────────────────────");
  console.log("  Səhifə faylları : " + fileCount);
  console.log("  Ümumi fayl      : " + files.length);
  console.log("  Ümumi ölçü      : " + mb + " MB");
  console.log("  Video sayı      : " + videos.length);
  console.log("  Kateqoriya      : " + categories.length);
  console.log("  Teq             : " + allTags.length);
  console.log("  Çıxış qovluğu   : dist/");
  console.log("  ──────────────────────────────────────");

  if (warnings.length) {
    console.log("");
    console.log("⚠ Xəbərdarlıqlar:");
    warnings.forEach((w) => console.log("   • " + w));
  }
  console.log("");
}

build();
