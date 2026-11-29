/**
 * TropikVizion — ortaq şablon komponentləri
 * Bütün HTML hissələri burada yaradılır; səhifələr pages.mjs-də yığılır.
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const ROOT = process.cwd();

/* ------------------------------ asset versiyaları ------------------------------
   Hər build-də fayl hash-ı dəyişir → 1 il "immutable" keş təhlükəsizdir.
   Bu, təkrar ziyarətlərdə CSS/JS/şəkillərin yenidən yüklənməsinin qarşısını alır. */

const verCache = new Map();

function fileVer(relPath) {
  if (verCache.has(relPath)) return verCache.get(relPath);
  let v = "0";
  try {
    const buf = fs.readFileSync(path.join(ROOT, relPath));
    v = crypto.createHash("sha1").update(buf).digest("hex").slice(0, 8);
  } catch {
    v = "0";
  }
  verCache.set(relPath, v);
  return v;
}

export const CSS_VERSION = fileVer("assets/css/style.css");
export const APP_JS_VERSION = fileVer("assets/js/app.js");
export const VIDEO_JS_VERSION = fileVer("assets/js/video.js");

/** Şəkil yoluna keş-busting sorğusu əlavə edir. */
export function vImg(p) {
  if (!p) return p;
  if (/^https?:\/\//i.test(p)) return p;
  return p + "?v=" + fileVer(p.replace(/^\//, ""));
}

export const toWebp = (p) => String(p).replace(/\.(jpe?g|png)$/i, ".webp");

/* Faylın diskdə mövcudluğunu yoxlayır.
   Vacibdir: <picture><source type="image/webp" srcset="YOX.webp"><img src="var.jpg">
   brauzerdə FALLBACK ETMİR — sınıq şəkil göstərir. Ona görə webp <source>
   yalnız fayl həqiqətən varsa yazılır. */
const existsCache = new Map();

export function hasFile(relPath) {
  if (!relPath) return false;
  if (/^https?:\/\//i.test(relPath)) return true;
  const key = String(relPath).replace(/^\//, "").split("?")[0].split("#")[0];
  if (existsCache.has(key)) return existsCache.get(key);
  let ok = false;
  try {
    ok = fs.statSync(path.join(ROOT, key)).isFile();
  } catch {
    ok = false;
  }
  existsCache.set(key, ok);
  return ok;
}

/* Video faylının uzantısına görə yoxlama — `preview` sahəsinə şəkil
   yazılması kimi səhvləri tutmaq üçün. */
export function isVideoPath(p) {
  return /\.(mp4|m4v|webm|ogv|ogg|mov)(\?.*)?$/i.test(String(p || ""));
}

/* ------------------------------ ikonlar ------------------------------ */

const ICONS = {
  play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none"/>',
  playCircle: '<circle cx="12" cy="12" r="9"/><path d="M10 8.6v6.8l5.6-3.4z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  fire: '<path d="M12 3s4.5 4 4.5 8a4.5 4.5 0 0 1-9 0c0-1.4.6-2.6 1.3-3.6"/><path d="M12 21c3.9 0 6.5-2.6 6.5-6 0-1.4-.4-2.6-1-3.7"/>',
  spark: '<path d="M12 3l1.9 5.6L19.5 10l-5.6 1.4L12 17l-1.9-5.6L4.5 10l5.6-1.4z"/><path d="M18.5 15.5l.8 2.3 2.2.7-2.2.7-.8 2.3-.8-2.3-2.2-.7 2.2-.7z"/>',
  flame: '<path d="M12 2.5c.6 3 2.4 4.2 3.6 6 1.6 2.4 1.4 4.1 1.4 5.1 0 3.5-2.3 5.9-5 5.9s-5-2.3-5-5.4c0-2.1 1-3.4 2.1-4.7.8-.9 1.4-1.9 1.5-3.4 1 .4 1.3 1.2 1.4 2.1.7-.9 1-2.2 0-5.6z"/>',
  crown: '<path d="M3 8l4 3 5-6 5 6 4-3-2 11H5z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
  eye: '<path d="M2.5 12S5.5 6 12 6s9.5 6 9.5 6-3 6-9.5 6S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.6"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M8 3.5v3M16 3.5v3M3.5 10h17"/>',
  share: '<path d="M15.5 4.5l4 4-4 4"/><path d="M19.5 8.5H10a6 6 0 0 0-6 6v2"/>',
  link: '<path d="M10.5 13.5a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 0 0-5.7-5.7l-1.4 1.4"/><path d="M13.5 10.5a4 4 0 0 0-5.7 0l-2.8 2.8a4 4 0 0 0 5.7 5.7l1.4-1.4"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-9.4A4.1 4.1 0 0 1 12 7.6a4.1 4.1 0 0 1 7.5 3C19.5 15.4 12 20 12 20z"/>',
  replay: '<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v4.5h-4.5"/>',
  next: '<path d="M6 5l9 7-9 7z" fill="currentColor" stroke="none"/><path d="M18 5v14"/>',
  arrowUp: '<path d="M12 19V5"/><path d="M6 11l6-6 6 6"/>',
  arrowRight: '<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.4l2.7 2.7L16.4 9"/>',
  filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/>',
  tag: '<path d="M11 3.5H4.5A1 1 0 0 0 3.5 4.5V11l9.3 9.3a2 2 0 0 0 2.8 0l5.7-5.7a2 2 0 0 0 0-2.8z"/><circle cx="7.8" cy="7.8" r="1.4"/>',
  film: '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M7.5 4.5v15M16.5 4.5v15M3 12h18"/>',
  leaf: '<path d="M20 4S9 4.5 6 11c-2 4.4 1.5 8 5 8 7.5 0 9-15 9-15z"/><path d="M4 20c2-6 6-9 11-11"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  spa: '<path d="M12 3c2.5 3.4 4 6 4 8.5a4 4 0 0 1-8 0C8 9 9.5 6.4 12 3z"/><path d="M4 20c2.5-2.6 5-4 8-4s5.5 1.4 8 4"/>',
  shield: '<path d="M12 3l7.5 3v6c0 4.6-3.2 7.6-7.5 9-4.3-1.4-7.5-4.4-7.5-9V6z"/><path d="M9 12l2.2 2.2L15.5 10"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13" rx="2.4"/><path d="M3.8 7l8.2 6 8.2-6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.8"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15.5H6.5A2.5 2.5 0 0 0 4 21z"/><path d="M4 5.5V21"/>',
  expand: '<path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5"/>',
  send: '<path d="M21 3L10.5 13.5"/><path d="M21 3l-6.5 18-3.6-7.5L3.4 10z"/>',
  mute: '<path d="M4 9.5h3l4.5-3.5v12L7 14.5H4z"/><path d="M16 9l5 6M21 9l-5 6"/>',
};

export function icon(name, cls = "") {
  const body = ICONS[name] || ICONS.info;
  const sizing = cls === "raw" ? "" : "";
  return (
    '<svg class="ic ' + cls + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false" ' +
    'fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"' +
    sizing + ">" + body + "</svg>"
  );
}

export function brand(glyph = "play") {
  return (
    '<a class="brand" href="/" aria-label="TropikVizion — ana səhifə">' +
    '<span class="brand-mark" aria-hidden="true">' +
    '<svg viewBox="0 0 24 24"><path d="M9 6.5v11l8.5-5.5z" fill="#fff" stroke="none"/>' +
    '<path d="M4.5 12h.01"/></svg></span>' +
    '<span class="brand-name">Tropik<b>Vizion</b></span></a>'
  );
}

/* ------------------------------ formatlar ------------------------------ */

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

export function fmtViews(n) {
  n = Number(n) || 0;
  const az = (v, suffix) => String(v).replace(".", ",") + " " + suffix;
  if (n >= 1000000) return az(Math.round((n / 1000000) * 10) / 10, "mln");
  if (n >= 1000) {
    const v = Math.round((n / 1000) * 10) / 10;
    return az(Number.isInteger(v) ? v : v, "min");
  }
  return String(n);
}

export function fmtDate(iso) {
  const d = new Date(iso + (iso.length === 10 ? "T12:00:00Z" : ""));
  if (Number.isNaN(d.getTime())) return iso;
  return d.getUTCDate() + " " + AZ_MONTHS[d.getUTCMonth()] + " " + d.getUTCFullYear();
}

export function fmtDuration(totalSeconds) {
  const s = Math.max(0, Math.round(Number(totalSeconds) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m + ":" + String(r).padStart(2, "0");
}

export function isoDuration(totalSeconds) {
  const s = Math.max(0, Math.round(Number(totalSeconds) || 0));
  return "PT" + Math.floor(s / 60) + "M" + (s % 60) + "S";
}

const AZ_MAP = { ə: "e", ş: "s", ç: "c", ğ: "g", ö: "o", ü: "u", ı: "i", İ: "i", Ə: "e", Ş: "s", Ç: "c", Ğ: "g", Ö: "o", Ü: "u", I: "i" };

export function slugify(str = "") {
  return String(str)
    .replace(/[əşçğöüıİƏŞÇĞÖÜI]/g, (ch) => AZ_MAP[ch] || ch)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function absUrl(base, path) {
  return String(base).replace(/\/+$/, "") + path;
}

/* ------------------------------ HEAD ------------------------------ */

export function head(opts) {
  const {
    site, title, description, canonicalPath, image, type = "website",
    extraHead = "", videoMeta = null,
  } = opts;
  const fullTitle = title === site.name ? title : title + " — " + site.name;
  const desc = description || site.description;
  const ogImage = absUrl(site.baseUrl, image || site.defaultOgImage);
  const canonical = absUrl(site.baseUrl, canonicalPath || "/");

  const videoTags = videoMeta
    ? [
        '<meta property="og:type" content="video.other">',
        '<meta property="og:video" content="' + absUrl(site.baseUrl, videoMeta.video) + '">',
        '<meta property="og:video:secure_url" content="' + absUrl(site.baseUrl, videoMeta.video) + '">',
        '<meta property="og:video:type" content="video/mp4">',
        '<meta property="og:video:width" content="' + videoMeta.width + '">',
        '<meta property="og:video:height" content="' + videoMeta.height + '">',
        '<meta property="og:video:duration" content="' + videoMeta.durationSeconds + '">',
        '<meta name="twitter:card" content="player">',
        '<meta name="twitter:player" content="' + absUrl(site.baseUrl, videoMeta.watchPath) + '">',
      ].join("\n    ")
    : [
        '<meta property="og:type" content="' + type + '">',
        '<meta name="twitter:card" content="summary_large_image">',
      ].join("\n    ");

  return [
    "<!DOCTYPE html>",
    '<html lang="az">',
    "<head>",
    '  <meta charset="utf-8">',
    '  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
    '  <meta name="theme-color" content="' + site.themeColor + '">',
    '  <meta name="color-scheme" content="dark">',
    "  <title>" + esc(fullTitle) + "</title>",
    '  <meta name="description" content="' + esc(desc) + '">',
    '  <meta name="author" content="' + esc(site.name) + '">',
    '  <link rel="canonical" href="' + canonical + '">',
    "",
    '  <meta property="og:site_name" content="' + esc(site.name) + '">',
    '  <meta property="og:locale" content="az_AZ">',
    '  <meta property="og:title" content="' + esc(fullTitle) + '">',
    '  <meta property="og:description" content="' + esc(desc) + '">',
    '  <meta property="og:url" content="' + canonical + '">',
    '  <meta property="og:image" content="' + ogImage + '">',
    '  <meta property="og:image:width" content="768">',
    '  <meta property="og:image:height" content="432">',
    '  <meta property="og:image:alt" content="' + esc(title) + '">',
    "  " + videoTags,
    "",
    '  <link rel="icon" href="/favicon.svg" type="image/svg+xml">',
    '  <link rel="apple-touch-icon" href="/images/apple-touch-icon.png">',
    '  <link rel="manifest" href="/site.webmanifest">',
    '  <link rel="stylesheet" href="/assets/css/style.css?v=' + CSS_VERSION + '">',
    '  <script>document.documentElement.classList.add("js");</script>',
    extraHead ? "  " + extraHead : "",
    "</head>",
  ].join("\n");
}

/* ------------------------------ HEADER ------------------------------ */

export function header(site, opts = {}) {
  const active = opts.active || "";
  const nav = site.nav
    .map((item) => {
      const isActive = item.key === active;
      return (
        '<a href="' + item.href + '"' + (isActive ? ' aria-current="page"' : "") + ">" +
        esc(item.label) + "</a>"
      );
    })
    .join("");

  return [
    '<a class="skip-link" href="#main">Əsas məzmuna keç</a>',
    '<div class="scroll-progress" id="scroll-progress" aria-hidden="true"></div>',
    '<header class="site-header" id="site-header">',
    '  <div class="header-inner header-top">',
    "    " + brand(),
    /* Axtarış — səhifənin ən yuxarısında, geniş və görkəmli */
    '    <form class="search-form" action="/axtar/" method="get" role="search">',
    '      <svg class="search-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/>' +
      '<path d="M20 20l-3.6-3.6"/></svg>',
    '      <label class="sr-only" for="q-top">Video axtar</label>',
    '      <input id="q-top" type="search" name="q" placeholder="Video, teq və ya kateqoriya axtar…" autocomplete="off" enterkeyhint="search" aria-label="Video axtar">',
    '      <button class="search-submit" type="submit" aria-label="Axtar">',
    '        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg>',
    "      </button>",
    "    </form>",
    '    <div class="header-actions">',
    '      <a class="icon-btn hide-sm" href="/vip/" aria-label="VIP bölmə" title="VIP bölmə">' + icon("crown") + "</a>",
    '      <button class="icon-btn menu-toggle" type="button" id="menu-toggle" aria-expanded="false" aria-controls="mobile-nav" aria-label="Menyu">' + icon("menu") + "</button>",
    "    </div>",
    "  </div>",
    '  <div class="header-nav-row">',
    '    <nav class="main-nav" aria-label="Əsas naviqasiya">' + nav + "</nav>",
    "  </div>",
    '  <nav class="mobile-nav" id="mobile-nav" aria-label="Mobil naviqasiya">' + nav +
      '<a href="/axtar/">Axtarış</a><a href="/haqqinda/">Haqqımızda</a></nav>',
    "</header>",
  ].join("\n");
}

/* ------------------------------ FOOTER ------------------------------ */

export function footer(site) {
  const f = site.footer;
  const social = site.social || {};
  const socialSvg = {
    youtube: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2C2 8.8 2 12 2 12s0 3.2.4 4.8a2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8C22 15.2 22 12 22 12s0-3.2-.4-4.8zM10 15.3V8.7l5.5 3.3z"/></svg>',
    instagram: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.2c3.2 0 3.6 0 4.9.1 1.2.1 1.9.3 2.4.5.6.2 1 .5 1.4 1 .5.4.8.8 1 1.4.2.5.4 1.2.5 2.4.1 1.3.1 1.7.1 4.9s0 3.6-.1 4.9c-.1 1.2-.3 1.9-.5 2.4-.2.6-.5 1-1 1.4-.4.5-.8.8-1.4 1-.5.2-1.2.4-2.4.5-1.3.1-1.7.1-4.9.1s-3.6 0-4.9-.1c-1.2-.1-1.9-.3-2.4-.5-.6-.2-1-.5-1.4-1-.5-.4-.8-.8-1-1.4-.2-.5-.4-1.2-.5-2.4C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.9c.1-1.2.3-1.9.5-2.4.2-.6.5-1 1-1.4.4-.5.8-.8 1.4-1 .5-.2 1.2-.4 2.4-.5C8.4 2.2 8.8 2.2 12 2.2zm0 1.8c-3.1 0-3.5 0-4.7.1-1 .05-1.5.2-1.9.35-.5.2-.8.4-1.1.7-.3.3-.5.6-.7 1.1-.15.4-.3.9-.35 1.9-.1 1.2-.1 1.6-.1 4.7s0 3.5.1 4.7c.05 1 .2 1.5.35 1.9.2.5.4.8.7 1.1.3.3.6.5 1.1.7.4.15.9.3 1.9.35 1.2.1 1.6.1 4.7.1s3.5 0 4.7-.1c1-.05 1.5-.2 1.9-.35.5-.2.8-.4 1.1-.7.3-.3.5-.6.7-1.1.15-.4.3-.9.35-1.9.1-1.2.1-1.6.1-4.7s0-3.5-.1-4.7c-.05-1-.2-1.5-.35-1.9-.2-.5-.4-.8-.7-1.1-.3-.3-.6-.5-1.1-.7-.4-.15-.9-.3-1.9-.35-1.2-.1-1.6-.1-4.7-.1zm0 3.1a4.9 4.9 0 1 1 0 9.8 4.9 4.9 0 0 1 0-9.8zm0 1.8a3.1 3.1 0 1 0 0 6.2 3.1 3.1 0 0 0 0-6.2zm5.1-2.9a1.15 1.15 0 1 1 0 2.3 1.15 1.15 0 0 1 0-2.3z"/></svg>',
    telegram: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21.7 4.3 18.9 19c-.2 1-.8 1.2-1.6.8l-4.3-3.2-2.1 2c-.2.2-.4.4-.9.4l.3-4.3 7.9-7.1c.3-.3 0-.5-.5-.2L7.9 12.9l-4.2-1.3c-.9-.3-.9-.9.2-1.3l16.4-6.3c.8-.3 1.5.2 1.4 1.3z"/></svg>',
    tiktok: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16.5 2h-3v12.3a2.5 2.5 0 1 1-2.5-2.5c.3 0 .5 0 .8.1V8.8a5.7 5.7 0 1 0 4.7 5.6V8.6c1 .9 2.3 1.4 3.8 1.5V7.2a3.9 3.9 0 0 1-3.8-3.9z"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.5 3h3.3l-7.2 8.2L22 21h-6.6l-5.2-6.7L4.3 21H1l7.7-8.8L1.4 3H8l4.7 6.1zm-1.1 16.1h1.8L7.6 4.8H5.7z"/></svg>',
  };

  const socialHtml = Object.keys(socialSvg)
    .filter((k) => social[k])
    .map(
      (k) =>
        '<a class="social-btn" href="' + social[k] + '" target="_blank" rel="noopener noreferrer" ' +
        'aria-label="' + k + ' səhifəmiz">' + socialSvg[k] + "</a>"
    )
    .join("");

  const quickLinks = f.quickLinks.items
    .map((i) => '<li><a href="' + i.href + '">' + esc(i.label) + "</a></li>")
    .join("");

  const rulesLinks = f.rulesLinks.items
    .map((i) => '<li><a href="' + i.href + '">' + esc(i.label) + "</a></li>")
    .join("");

  const bottom = f.bottomLinks
    .map((i) => '<a href="' + i.href + '">' + esc(i.label) + "</a>")
    .join("");

  return [
    '<footer class="site-footer" id="site-footer">',
    '  <div class="wrap">',
    '    <div class="footer-grid">',
    '      <div class="footer-brand">',
    "        " + brand(),
    "        <p>" + esc(f.about) + "</p>",
    '        <div class="social-row">' + socialHtml + "</div>",
    "      </div>",
    '      <nav class="footer-col" aria-label="Tez keçidlər">',
    "        <h5>" + esc(f.quickLinks.title) + "</h5><ul>" + quickLinks + "</ul>",
    "      </nav>",
    '      <nav class="footer-col" aria-label="Qaydalar">',
    "        <h5>" + esc(f.rulesLinks.title) + "</h5><ul>" + rulesLinks + "</ul>",
    "      </nav>",
    '      <div class="footer-col footer-sub">',
    "        <h5>" + esc(f.follow.title) + "</h5>",
    "        <p style=\"font-size:13.2px;color:var(--muted);margin:-6px 0 2px\">" + esc(f.follow.text) + "</p>",
    '        <form action="/axtar/" method="get" role="search">',
    '          <label for="q-foot" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Axtarış</label>',
    '          <input id="q-foot" type="search" name="q" placeholder="Nə izləmək istəyirsiniz?" autocomplete="off">',
    "          <button type=\"submit\">Axtar</button>",
    "        </form>",
    '        <p style="font-size:12.4px;color:var(--muted-2)">Yeni videolar hər həftə əlavə olunur.</p>',
    "      </div>",
    "    </div>",
    '    <div class="footer-bottom">',
    "      <p>© <span id=\"year\">2026</span> " + esc(site.name) + " — Bütün hüquqlar qorunur.</p>",
    "      <nav aria-label=\"Alt naviqasiya\">" + bottom + "</nav>",
    "    </div>",
    "  </div>",
    "</footer>",
    '<button class="to-top" id="to-top" type="button" aria-label="Yuxarı qalx">' + icon("arrowUp") + "</button>",
    '<div class="toast-host" id="toast-host" aria-live="polite" aria-atomic="true"></div>',
  ].join("\n");
}

/* ------------------------------ KART ------------------------------ */

export function card(v, ctx) {
  const { categories, buildDate } = ctx;
  const cat = categories.find((c) => c.slug === v.category);
  const href = "/video/" + v.slug + "/";
  const isNew = (buildDate - new Date(v.publishedAt)) / 86400000 <= 14;
  const compact = !!v.__compact;
  const portrait = Number(v.height) > Number(v.width);

  const badges = [];
  if (v.vip) badges.push('<span class="badge badge-vip">' + icon("crown", "raw") + "VIP</span>");
  if (isNew) badges.push('<span class="badge badge-new">YENİ</span>');
  else if (v.views > 4000) badges.push('<span class="badge badge-hot">' + icon("flame", "raw") + "TREND</span>");

  const tags = (v.tags || []).slice(0, compact ? 0 : 3)
    .map((t) => '<a class="tag" href="/teq/' + slugify(t) + '/">' + esc(t) + "</a>")
    .join("");

  const sizes = compact
    ? "(max-width: 760px) 150px, 168px"
    : "(max-width: 460px) 92vw, (max-width: 760px) 46vw, (max-width: 1100px) 31vw, 320px";

  /* Önizləmə BÜTÜN kartlarda olmalıdır: poster varsa şəkil, olmazsa video.
     `preview` yalnız real video faylı olduqda <video> kimi verilir. */
  const previewSrc = isVideoPath(v.preview) ? v.preview : "";
  const hasPoster = !!v.poster && hasFile(v.poster);
  const hasPosterSmall = !!v.posterSmall && hasFile(v.posterSmall);
  const posterImg = hasPosterSmall ? v.posterSmall : hasPoster ? v.poster : "";
  const posterBig = hasPoster ? v.poster : posterImg;

  const webpSmall = hasPosterSmall && hasFile(toWebp(v.posterSmall)) ? toWebp(v.posterSmall) : "";
  const webpBig = hasPoster && hasFile(toWebp(v.poster)) ? toWebp(v.poster) : "";

  let webpSrcset = "";
  if (webpSmall && webpBig) webpSrcset = vImg(webpSmall) + " 480w, " + vImg(webpBig) + " 768w";
  else if (webpSmall) webpSrcset = vImg(webpSmall) + " 480w";
  else if (webpBig) webpSrcset = vImg(webpBig) + " 768w";

  let jpgSrcset = "";
  if (hasPosterSmall && hasPoster) jpgSrcset = vImg(v.posterSmall) + " 480w, " + vImg(v.poster) + " 768w";
  else if (posterImg) jpgSrcset = vImg(posterImg) + " 480w";

  const thumbInner = [];
  if (posterImg) {
    thumbInner.push("    <picture>");
    if (webpSrcset) {
      thumbInner.push('      <source type="image/webp" srcset="' + webpSrcset + '" sizes="' + sizes + '">');
    }
    thumbInner.push(
      '      <img src="' + vImg(posterImg) + '"' +
      (jpgSrcset ? ' srcset="' + jpgSrcset + '"' : "") +
      ' sizes="' + sizes + '"' +
      ' alt="' + esc(v.title) + '" width="480" height="270" loading="lazy" decoding="async">'
    );
    thumbInner.push("    </picture>");
  } else {
    /* Poster yoxdur → sınıq şəkil yerinə brend fona düşürük.
       (Video hər halda kartda və izləmə səhifəsində işləyir.) */
    thumbInner.push('    <div class="thumb-fallback" aria-hidden="true"><span>' + esc(v.title) + "</span></div>");
  }

  return [
    '<article class="card' + (compact ? " is-compact" : "") + '" data-slug="' + v.slug + '"',
    '  data-category="' + v.category + '" data-views="' + v.views + '" data-date="' + v.publishedAt + '"',
    '  data-duration="' + v.durationSeconds + '" data-title="' + esc(v.title.toLowerCase()) + '"',
    '  data-tags="' + esc((v.tags || []).join(" ")) + '" data-catname="' + esc(cat ? cat.name : "") + '"',
    '  data-preview="' + previewSrc + '">',
    '  <div class="card-thumb' + (portrait ? " is-portrait" : "") + '">',
    thumbInner.join("\n"),
    '    <video class="card-preview" muted loop playsinline webkit-playsinline preload="none" aria-hidden="true" tabindex="-1"></video>',
    '    <div class="thumb-shade"></div>',
    '    <div class="thumb-badges">' + badges.join("") + "</div>",
    '    <span class="duration">' + fmtDuration(v.durationSeconds) + "</span>",
    '    <span class="play-fab" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg></span>',
    '    <a class="thumb-link" href="' + href + '" aria-label="' + esc(v.title) + ' videosuna keç"></a>',
    "  </div>",
    '  <div class="card-body">',
    '    <h3 class="card-title"><a href="' + href + '">' + esc(v.title) + "</a></h3>",
    '    <div class="card-meta">',
    '      <span class="vz-views" data-views="' + v.views + '">' + fmtViews(v.views) + " baxış</span>",
    '      <span class="sep"></span>',
    '      <time datetime="' + v.publishedAt + '">' + fmtDate(v.publishedAt) + "</time>",
    "    </div>",
    tags ? '    <div class="card-tags">' + tags + "</div>" : "",
    "  </div>",
    "</article>",
  ].filter(Boolean).join("\n");
}

export function cardSkeleton() {
  return (
    '<div class="skeleton-card" aria-hidden="true"><div class="sk-thumb"></div>' +
    '<div class="sk-line"></div><div class="sk-line short"></div></div>'
  );
}

export function emptyState(title, text, cta) {
  return (
    '<div class="empty-state">' +
    '<span class="es-icon">' + icon("film") + "</span>" +
    "<h3>" + esc(title) + "</h3><p>" + esc(text) + "</p>" +
    (cta ? '<a class="btn btn-soft" href="' + cta.href + '">' + esc(cta.label) + "</a>" : "") +
    "</div>"
  );
}

export function breadcrumb(items) {
  return (
    '<nav class="breadcrumb" aria-label="Naviqasiya yolu">' +
    items
      .map((it, i) =>
        (i ? '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>' : "") +
        (it.href ? '<a href="' + it.href + '">' + esc(it.label) + "</a>" : "<span>" + esc(it.label) + "</span>")
      )
      .join("") +
    "</nav>"
  );
}
