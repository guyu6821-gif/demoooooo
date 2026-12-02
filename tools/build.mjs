/**
 * TropikVizion — statik sayt qurucusu
 * =====================================================================
 *   node tools/build.mjs
 *
 * Mənbə:
 *   data/site.json, data/videos.json, data/categories.json, data/tags.json
 * Çıxış:
 *   dist/  (HTML + assets + videos + images)
 * =====================================================================
 */

import fs from "node:fs";
import path from "node:path";
import {
  site, categories, allTags, videos,
  homePage, videosPage, categoriesIndexPage, categoryPage,
  tagsIndexPage, tagPage, watchPage, searchPage, randomPage,
  aboutPage, rulesPage, notFoundPage, nav,
} from "./pages.mjs";
import { absUrl } from "./partials.mjs";
import { BASE_PATH, normalizeBase, applyBase } from "./config.mjs";

const ROOT = process.cwd();
const DIST = path.join(ROOT, "dist");

if (process.env.SITE_URL) {
  site.baseUrl = process.env.SITE_URL.replace(/\/+$/, "");
}

/* Alt qovluqda yerləşdirmə (GitHub Pages): kanonik URL-lər də alt qovluğu
   ehtiva etməlidir → baseUrl-ə BASE_PATH əlavə olunur. */
site.baseUrl = String(site.baseUrl || "").replace(/\/+$/, "") + (BASE_PATH || "");
const CANON_BASE = site.baseUrl;

let fileCount = 0;
const warnings = [];

function write(rel, content) {
  const full = path.join(DIST, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  const out = typeof content === "string" ? applyBase(content) : content;
  fs.writeFileSync(full, out, typeof content === "string" ? "utf8" : undefined);
  fileCount++;
}

function copyTree(fromRel, filter = null) {
  const from = path.join(ROOT, fromRel);
  if (!fs.existsSync(from)) {
    warnings.push("Qovluq yoxdur: " + fromRel);
    return;
  }
  const stack = [from];
  while (stack.length) {
    const dir = stack.pop();
    const relDir = path.relative(ROOT, dir);
    const dest = path.join(DIST, relDir);
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const src = path.join(dir, entry.name);
      const rel = path.relative(ROOT, src).split(path.sep).join("/");
      if (entry.isDirectory()) {
        stack.push(src);
      } else if (entry.isFile()) {
        if (filter && !filter(rel)) continue;
        const target = path.join(dest, entry.name);
        /* HTML/CSS fayllarındakı daxili linklər alt qovluq üçün düzəldilir */
        if (BASE_PATH && /\.(html|css)$/i.test(entry.name)) {
          fs.writeFileSync(target, applyBase(fs.readFileSync(src, "utf8")), "utf8");
        } else {
          fs.copyFileSync(src, target);
        }
        fileCount++;
      }
    }
  }
}

function copyFile(fromRel) {
  const from = path.join(ROOT, fromRel);
  if (!fs.existsSync(from)) {
    warnings.push("Fayl yoxdur: " + fromRel);
    return;
  }
  const dest = path.join(DIST, fromRel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(from, dest);
  fileCount++;
}

/* ------------------------------ validasiya ------------------------------ */

function validate() {
  const errors = [];
  const slugRe = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const seen = new Set();

  for (const v of videos) {
    const id = v.slug || "(slug yoxdur)";
    if (!v.slug) errors.push(id + ": 'slug' mütləqdir");
    else if (!slugRe.test(v.slug)) errors.push(id + ": slug yalnız a-z, 0-9 və defis");
    if (!v.title) errors.push(id + ": 'title' mütləqdir");
    if (!v.video) errors.push(id + ": 'video' mütləqdir");
    if (!v.category) errors.push(id + ": 'category' mütləqdir");
    else if (!categories.some((c) => c.slug === v.category)) {
      errors.push(id + ": naməlum kateqoriya '" + v.category + "'");
    }
    if (v.publishedAt && !/^\d{4}-\d{2}-\d{2}$/.test(v.publishedAt)) {
      errors.push(id + ": 'publishedAt' YYYY-MM-DD olmalıdır");
    }
    if (v.video && !/^https?:\/\//i.test(v.video) && !fs.existsSync(path.join(ROOT, v.video.replace(/^\//, "")))) {
      errors.push(id + ": video faylı repoda yoxdur → " + v.video);
    }
    if (v.slug) {
      if (seen.has(v.slug)) errors.push("Təkrarlanan slug: " + v.slug);
      seen.add(v.slug);
    }
  }

  if (errors.length) {
    console.error("\n✖ Məzmun validasiyası uğursuz:\n");
    errors.forEach((e) => console.error("   • " + e));
    console.error("\nFayl: data/videos.json\n");
    process.exit(1);
  }
}

/* -------------------------------- build -------------------------------- */

function build() {
  validate();

  if (fs.existsSync(DIST)) fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });

  write("index.html", homePage());
  write("videolar/index.html", videosPage());
  write("axtar/index.html", searchPage());
  write("tesadufi/index.html", randomPage());

  write("kateqoriya/index.html", categoriesIndexPage());
  for (const c of categories) write("kateqoriya/" + c.slug + "/index.html", categoryPage(c));

  write("teq/index.html", tagsIndexPage());
  for (const t of allTags) write("teq/" + t.slug + "/index.html", tagPage(t));

  for (const v of videos) write("video/" + v.slug + "/index.html", watchPage(v));
  write("video/index.html", videosPage());

  write("haqqinda/index.html", aboutPage());
  write("qaydalar/index.html", rulesPage());
  write("404.html", notFoundPage());

  /* Yalnız kataloqda istifadə olunan media faylları dərc olunur.
     Repoda qalan köhnə/əlaqəsiz fayllar sayta düşmür (təhlükəsizlik + ölçü). */
  const used = new Set();
  for (const v of videos) {
    [v.video, v.preview, v.poster, v.posterSmall].forEach((p) => {
      if (!p || /^https?:\/\//i.test(p)) return;
      used.add(p.replace(/^\//, ""));
      // webp variantı varsa onu da götür
      used.add(p.replace(/^\//, "").replace(/\.(jpe?g|png)$/i, ".webp"));
    });
  }

  copyTree("assets");
  copyTree("images", (rel) => used.has(rel) || rel === "images/apple-touch-icon.png");
  copyTree("videos", (rel) => used.has(rel));
  copyFile("favicon.svg");
  copyFile("site.webmanifest");

  /* Admin paneli də build çıxışına düşür (statik, birbaşa GitHub API ilə işləyir). */
  copyTree("admin");

  write("robots.txt", [
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin/",
    "",
    "Sitemap: " + absUrl(CANON_BASE, "/sitemap.xml"),
    "",
  ].join("\n"));

  const today = new Date().toISOString().slice(0, 10);
  const urls = [
    { loc: "/", prio: "1.0" },
    { loc: "/videolar/", prio: "0.9" },
    { loc: "/tesadufi/", prio: "0.5" },
    { loc: "/kateqoriya/", prio: "0.6" },
    ...categories.map((c) => ({ loc: "/kateqoriya/" + c.slug + "/", prio: "0.7" })),
    { loc: "/teq/", prio: "0.4" },
    ...allTags.map((t) => ({ loc: "/teq/" + t.slug + "/", prio: "0.3" })),
    ...videos.map((v) => ({ loc: "/video/" + v.slug + "/", prio: "0.8" })),
    { loc: "/haqqinda/", prio: "0.3" },
    { loc: "/qaydalar/", prio: "0.2" },
  ];

  write("sitemap.xml", [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map(
      (u) => "  <url><loc>" + absUrl(CANON_BASE, u.loc) + "</loc><lastmod>" + today +
        "</lastmod><priority>" + u.prio + "</priority></url>"
    ),
    "</urlset>",
    "",
  ].join("\n"));

  write("_headers", [
    "/*",
    "  X-Content-Type-Options: nosniff",
    "  X-Frame-Options: SAMEORIGIN",
    "  Referrer-Policy: strict-origin-when-cross-origin",
    "",
    "/assets/*",
    "  Cache-Control: public, max-age=31536000, immutable",
    "",
    "/images/*",
    "  Cache-Control: public, max-age=31536000, immutable",
    "",
    "/videos/*",
    "  Cache-Control: public, max-age=604800",
    "",
  ].join("\n"));

  write(".nojekyll", "");

  report();
}

function report() {
  const files = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else files.push(p);
    }
  })(DIST);

  const bytes = files.reduce((s, f) => s + fs.statSync(f).size, 0);

  console.log("");
  console.log("✔ Build tamamlandı");
  console.log("  səhifə faylı : " + fileCount);
  console.log("  ümumi fayl   : " + files.length);
  console.log("  ölçü         : " + (bytes / 1048576).toFixed(2) + " MB");
  console.log("  video        : " + videos.length);
  console.log("  kateqoriya   : " + categories.length);
  console.log("  teq          : " + allTags.length);
  console.log("  çıxış        : dist/");
  if (warnings.length) {
    console.log("");
    warnings.forEach((w) => console.log("  ⚠ " + w));
  }
  console.log("");
}

build();
