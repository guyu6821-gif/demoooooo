/**
 * TropikVizion — ortaq şablon hissələri
 * Yalnız HTML qurucusu; məzmun data/*.json fayllarındadır.
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const ROOT = process.cwd();

/* ---------------------------- asset versiyaları ---------------------------- */

const verCache = new Map();

function fileVer(relPath) {
  if (verCache.has(relPath)) return verCache.get(relPath);
  let v = "0";
  try {
    v = crypto.createHash("sha1").update(fs.readFileSync(path.join(ROOT, relPath))).digest("hex").slice(0, 8);
  } catch {
    v = "0";
  }
  verCache.set(relPath, v);
  return v;
}

export const CSS_VERSION = fileVer("assets/css/style.css");
export const APP_JS_VERSION = fileVer("assets/js/app.js");
export const VIDEO_JS_VERSION = fileVer("assets/js/video.js");
export const RANDOM_JS_VERSION = fileVer("assets/js/random.js");

const existCache = new Map();

/** Fayl repoda varmı? (sınıq <source>/<img> qarşısını alır) */
export function hasFile(relPath) {
  if (!relPath) return false;
  if (/^https?:\/\//i.test(relPath)) return true;
  const key = String(relPath).replace(/^\//, "").split("?")[0].split("#")[0];
  if (existCache.has(key)) return existCache.get(key);
  let ok = false;
  try {
    ok = fs.statSync(path.join(ROOT, key)).isFile();
  } catch {
    ok = false;
  }
  existCache.set(key, ok);
  return ok;
}

export function isVideoPath(p) {
  return /\.(mp4|m4v|webm)(\?.*)?$/i.test(String(p || ""));
}

/* ------------------------------- ikonlar ------------------------------- */

const ICONS = {
  play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.4"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.4"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.4"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.4"/>',
  film: '<rect x="3" y="4.5" width="18" height="15" rx="2.2"/><path d="M7.5 4.5v15M16.5 4.5v15M3 12h18"/>',
  tag: '<path d="M11 3.5H4.5A1 1 0 0 0 3.5 4.5V11l9.3 9.3a2 2 0 0 0 2.8 0l5.7-5.7a2 2 0 0 0 0-2.8z"/><circle cx="7.8" cy="7.8" r="1.3"/>',
  arrowRight: '<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>',
  arrowUp: '<path d="M12 19V5"/><path d="M6 11l6-6 6 6"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="2.2"/><path d="M3.8 7l8.2 6 8.2-6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.8"/>',
  expand: '<path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5"/>',
  link: '<path d="M10.5 13.5a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 0 0-5.7-5.7l-1.4 1.4"/><path d="M13.5 10.5a4 4 0 0 0-5.7 0l-2.8 2.8a4 4 0 0 0 5.7 5.7l1.4-1.4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
  replay: '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3.5 4.5V10H9"/>',
  shuffle: '<path d="M3 6.5h3.2c1.3 0 2.5.6 3.3 1.6l5 6.3c.8 1 2 1.6 3.3 1.6H21"/><path d="M3 17.5h3.2c1.3 0 2.5-.6 3.3-1.6l1-1.3"/><path d="M14.5 9.4l1-1.3c.8-1 2-1.6 3.3-1.6H21"/><path d="M18 3.5l3 3-3 3"/><path d="M18 14.5l3 3-3 3"/>',
};

export function icon(name) {
  return (
    '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" ' +
    'stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' +
    (ICONS[name] || ICONS.info) +
    "</svg>"
  );
}

export function brand(name) {
  return (
    '<a class="brand" href="/">' +
    '<span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24">' +
    '<path d="M9 6.5v11l8.5-5.5z" fill="currentColor" stroke="none"/></svg></span>' +
    '<span class="brand-name">' + esc(name) + "</span></a>"
  );
}

/* ------------------------------- formatlar ------------------------------- */

const AZ_MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun",
  "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"];

export function esc(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function fmtDate(iso) {
  if (!iso) return "";
  const d = new Date(iso + (iso.length === 10 ? "T12:00:00Z" : ""));
  if (Number.isNaN(d.getTime())) return iso;
  return d.getUTCDate() + " " + AZ_MONTHS[d.getUTCMonth()] + " " + d.getUTCFullYear();
}

export function fmtDuration(totalSeconds) {
  const s = Math.max(0, Math.round(Number(totalSeconds) || 0));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}

export function isoDuration(totalSeconds) {
  const s = Math.max(0, Math.round(Number(totalSeconds) || 0));
  return "PT" + Math.floor(s / 60) + "M" + (s % 60) + "S";
}

const AZ_MAP = { ə: "e", ş: "s", ç: "c", ğ: "g", ö: "o", ü: "u", ı: "i", İ: "i",
  Ə: "e", Ş: "s", Ç: "c", Ğ: "g", Ö: "o", Ü: "u", I: "i" };

export function slugify(str = "") {
  return String(str)
    .replace(/[əşçğöüıİƏŞÇĞÖÜI]/g, (ch) => AZ_MAP[ch] || ch)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
}

export function absUrl(base, p) {
  return String(base).replace(/\/+$/, "") + p;
}

/* -------------------------------- HEAD -------------------------------- */

export function head(opts) {
  const { site, title, description, canonicalPath = "/", image, videoMeta = null } = opts;
  const fullTitle = title === site.name ? title : title + " · " + site.name;
  const desc = description || site.description;
  const ogImage = absUrl(site.baseUrl, image || site.defaultOgImage);
  const canonical = absUrl(site.baseUrl, canonicalPath);

  const videoTags = videoMeta
    ? [
        '<meta property="og:type" content="video.other">',
        '<meta property="og:video" content="' + absUrl(site.baseUrl, videoMeta.video) + '">',
        '<meta property="og:video:type" content="video/mp4">',
        '<meta property="og:video:width" content="' + videoMeta.width + '">',
        '<meta property="og:video:height" content="' + videoMeta.height + '">',
        '<meta property="og:video:duration" content="' + videoMeta.durationSeconds + '">',
      ].join("\n  ")
    : [
        '<meta property="og:type" content="website">',
        '<meta name="twitter:card" content="summary_large_image">',
      ].join("\n  ");

  return [
    "<!DOCTYPE html>",
    '<html lang="az">',
    "<head>",
    '  <meta charset="utf-8">',
    '  <meta name="viewport" content="width=device-width, initial-scale=1">',
    '  <meta name="theme-color" content="' + site.themeColor + '">',
    "  <title>" + esc(fullTitle) + "</title>",
    '  <meta name="description" content="' + esc(desc) + '">',
    '  <link rel="canonical" href="' + canonical + '">',
    '  <meta property="og:site_name" content="' + esc(site.name) + '">',
    '  <meta property="og:locale" content="az_AZ">',
    '  <meta property="og:title" content="' + esc(fullTitle) + '">',
    '  <meta property="og:description" content="' + esc(desc) + '">',
    '  <meta property="og:url" content="' + canonical + '">',
    '  <meta property="og:image" content="' + ogImage + '">',
    "  " + videoTags,
    '  <link rel="icon" href="/favicon.svg" type="image/svg+xml">',
    '  <link rel="apple-touch-icon" href="/images/apple-touch-icon.png">',
    '  <link rel="manifest" href="/site.webmanifest">',
    '  <link rel="stylesheet" href="/assets/css/style.css?v=' + CSS_VERSION + '">',
    "</head>",
  ].join("\n");
}

/* ------------------------------- HEADER ------------------------------- */

export function header(site, nav, active = "") {
  const links = nav
    .map((i) => '<a href="' + i.href + '"' + (i.key === active ? ' aria-current="page"' : "") + ">" + esc(i.label) + "</a>")
    .join("");

  return [
    '<a class="skip-link" href="#main">Məzmuna keç</a>',
    '<header class="site-header">',
    '  <div class="wrap header-inner">',
    "    " + brand(site.name),
    '    <nav class="main-nav" id="main-nav" aria-label="Əsas menyu">' + links + "</nav>",
    '    <form class="header-search" action="/axtar/" method="get" role="search">',
    '      <label class="sr-only" for="q-head">Axtar</label>',
    '      <input id="q-head" type="search" name="q" placeholder="Axtar" autocomplete="off">',
    '      <button type="submit" aria-label="Axtar">' + icon("search") + "</button>",
    "    </form>",
    '    <button class="nav-toggle" id="nav-toggle" type="button" aria-expanded="false" aria-controls="main-nav" aria-label="Menyu">' + icon("menu") + "</button>",
    "  </div>",
    "</header>",
  ].join("\n");
}

/* ------------------------------- FOOTER ------------------------------- */

export function footer(site, nav) {
  const links = nav.map((i) => '<a href="' + i.href + '">' + esc(i.label) + "</a>").join("");
  return [
    '<footer class="site-footer">',
    '  <div class="wrap footer-inner">',
    '    <div class="footer-about">',
    "      " + brand(site.name),
    "      <p>" + esc(site.tagline) + "</p>",
    "    </div>",
    '    <nav class="footer-links" aria-label="Alt menyu">' + links +
      '<a class="footer-random" href="/tesadufi/" data-shuffle-link>' + icon("shuffle") + "Təsadüfi video</a>" +
      '<a href="/haqqinda/">Haqqımızda</a><a href="/qaydalar/">Qaydalar</a>' +
      '<a class="footer-admin" href="/admin/">Admin paneli</a></nav>',
    "  </div>",
    '  <div class="wrap footer-bottom">',
    "    <p>© " + new Date().getFullYear() + " " + esc(site.name) + "</p>",
    '    <a href="mailto:' + esc(site.email) + '">' + esc(site.email) + "</a>",
    "  </div>",
    "</footer>",
  ].join("\n");
}

/* -------------------------------- KART -------------------------------- */

export function card(v, ctx) {
  const { categories } = ctx;
  const cat = categories.find((c) => c.slug === v.category);
  const href = "/video/" + v.slug + "/";
  const portrait = Number(v.height) > Number(v.width);

  const posterSrc = v.posterSmall && hasFile(v.posterSmall)
    ? v.posterSmall
    : v.poster && hasFile(v.poster) ? v.poster : "";

  const thumb = posterSrc
    ? '<img src="' + posterSrc + '" alt="" width="480" height="270" loading="lazy" decoding="async">'
    : '<span class="thumb-blank" aria-hidden="true"></span>';

  return [
    '<article class="card">',
    '  <a class="card-thumb' + (portrait ? " is-portrait" : "") + '" href="' + href + '">',
    "    " + thumb,
    '    <span class="card-duration">' + fmtDuration(v.durationSeconds) + "</span>",
    "  </a>",
    '  <div class="card-body">',
    '    <h3 class="card-title"><a href="' + href + '">' + esc(v.title) + "</a></h3>",
    '    <p class="card-meta">' + esc(cat ? cat.name : "") + " · " + esc(fmtDate(v.publishedAt)) + "</p>",
    "  </div>",
    "</article>",
  ].join("\n");
}

export function emptyState(title, text, cta) {
  return [
    '<div class="empty">',
    "  " + icon("film"),
    "  <h2>" + esc(title) + "</h2>",
    "  <p>" + esc(text) + "</p>",
    cta ? '  <a class="btn" href="' + cta.href + '">' + esc(cta.label) + "</a>" : "",
    "</div>",
  ].filter(Boolean).join("\n");
}

export function breadcrumb(items) {
  return (
    '<nav class="breadcrumb" aria-label="Naviqasiya">' +
    items
      .map((it, i) =>
        (i ? '<span aria-hidden="true">/</span>' : "") +
        (it.href ? '<a href="' + it.href + '">' + esc(it.label) + "</a>" : "<span>" + esc(it.label) + "</span>")
      )
      .join("") +
    "</nav>"
  );
}
