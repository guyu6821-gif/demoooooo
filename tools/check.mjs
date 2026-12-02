/**
 * TropikVizion — build nəticəsinin yoxlanışı
 * =====================================================================
 *   npm run build && npm test
 *
 * Yoxlanır:
 *   • bütün gözlənilən səhifələr mövcuddur
 *   • daxili linklər (href/src) həqiqətən fayla uyğun gəlir
 *   • admin paneli build çıxışındadır və nisbi yolları düzdür
 *   • təsadüfi video səhifəsi + data siyahısı
 * =====================================================================
 */

import fs from "node:fs";
import path from "node:path";
import { normalizeBase } from "./config.mjs";

const ROOT = process.cwd();
const DIST = path.join(ROOT, "dist");
const BASE = normalizeBase(process.env.BASE_PATH || "");

const videos = JSON.parse(fs.readFileSync(path.join(ROOT, "data/videos.json"), "utf8"));
const categories = JSON.parse(fs.readFileSync(path.join(ROOT, "data/categories.json"), "utf8"));

const errors = [];
const warnings = [];

function exists(p) {
  try {
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
}

/* 1) Gözlənilən səhifələr */
const expected = [
  "index.html",
  "404.html",
  "videolar/index.html",
  "axtar/index.html",
  "tesadufi/index.html",
  "kateqoriya/index.html",
  "teq/index.html",
  "haqqinda/index.html",
  "qaydalar/index.html",
  "admin/index.html",
  "admin/admin.css",
  "admin/admin.js",
  "assets/js/app.js",
  "assets/js/video.js",
  "assets/js/random.js",
  "assets/css/style.css",
  "robots.txt",
  "sitemap.xml",
  "favicon.svg",
  ...
  categories.map((c) => "kateqoriya/" + c.slug + "/index.html"),
  ...videos.map((v) => "video/" + v.slug + "/index.html"),
];

for (const rel of expected) {
  if (!exists(path.join(DIST, rel))) errors.push("Build çıxışında yoxdur: " + rel);
}

/* 2) Media faylları */
for (const v of videos) {
  for (const key of ["video", "poster", "posterSmall"]) {
    const p = v[key];
    if (!p || /^https?:\/\//i.test(p)) continue;
    const rel = p.replace(/^\//, "");
    if (!exists(path.join(DIST, rel))) errors.push(v.slug + ": " + key + " faylı yoxdur → " + p);
  }
}

/* 3) Daxili linklərin yoxlanışı */
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const htmlFiles = walk(DIST).filter((f) => f.endsWith(".html"));
let checkedLinks = 0;

for (const file of htmlFiles) {
  const rel = path.relative(DIST, file).split(path.sep).join("/");
  const html = fs.readFileSync(file, "utf8");

  /* saytın öz səhifələrindəki mütləq linklər BASE ilə başlamalıdır */
  const linkRe = /\b(?:href|src)="(\/[^"#?]*)"/g;
  let m;
  while ((m = linkRe.exec(html))) {
    let target = m[1];

    if (rel.startsWith("admin/")) {
      errors.push(rel + ": admin daxilində mütləq yol olmamalıdır → " + target);
      continue;
    }

    if (BASE && !(target === BASE || target.startsWith(BASE + "/"))) {
      errors.push(rel + ": BASE_PATH (" + BASE + ") ilə uyğun deyil → " + target);
    }

    const stripped = BASE && target.startsWith(BASE) ? target.slice(BASE.length) || "/" : target;
    const clean = stripped.replace(/^\//, "");
    if (!clean) continue; /* kök */

    checkedLinks++;
    const asFile = path.join(DIST, clean);
    const asIndex = path.join(DIST, clean, "index.html");
    if (!exists(asFile) && !exists(asIndex)) {
      errors.push(rel + ": sınıq link → " + target);
    }
  }

  /* video səhifəsində video sonu pəncərəsi olmalıdır */
  if (rel.startsWith("video/") && rel !== "video/index.html") {
    for (const id of ["video-end", "ve-replay", "ve-close"]) {
      if (!html.includes('id="' + id + '"')) errors.push(rel + ": #" + id + " elementi yoxdur");
    }
    if (!html.includes("__TV_LINKS__")) errors.push(rel + ": təsadüfi siyahısı (__TV_LINKS__) yoxdur");
  }
}

/* 4) Admin paneldə mütləq GitHub API çağırışı var, server çağırışı yoxdur */
const adminJs = fs.readFileSync(path.join(DIST, "admin", "admin.js"), "utf8");
if (!adminJs.includes("https://api.github.com")) errors.push("admin.js: GitHub API ünvanı yoxdur");
for (const bad of ["/api/admin", "XMLHttpRequest"]) {
  if (adminJs.includes(bad)) errors.push("admin.js: köhnə server çağırışı qalıb → " + bad);
}

/* 5) JSON faylları düzgündür */
for (const rel of ["data/videos.json", "data/categories.json", "data/tags.json"]) {
  try {
    JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));
  } catch (e) {
    errors.push(rel + ": JSON xətası — " + e.message);
  }
}

/* --------------------------- nəticə --------------------------- */

console.log("");
console.log("Yoxlanış: " + htmlFiles.length + " HTML, " + checkedLinks + " daxili link");
if (BASE) console.log("BASE_PATH: " + BASE);

if (warnings.length) {
  console.log("");
  warnings.forEach((w) => console.log("  ⚠ " + w));
}

if (errors.length) {
  console.log("");
  console.log("✖ " + errors.length + " xəta:");
  errors.slice(0, 60).forEach((e) => console.log("   • " + e));
  if (errors.length > 60) console.log("   … və daha " + (errors.length - 60));
  process.exit(1);
}

console.log("✔ Bütün yoxlamalar keçdi");
console.log("");
