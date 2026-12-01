/**
 * TropikVizion — səhifə qurucusu
 * data/site.json + data/videos.json + data/categories.json + data/tags.json → HTML
 */

import fs from "node:fs";
import path from "node:path";
import {
  head, header, footer, card, emptyState, breadcrumb,
  icon, esc, fmtDate, fmtDuration, isoDuration, slugify, absUrl,
  APP_JS_VERSION, VIDEO_JS_VERSION, hasFile,
} from "./partials.mjs";

const ROOT = process.cwd();
const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));

export const site = read("data/site.json");
export const categories = read("data/categories.json");
const tagLabels = read("data/tags.json");
const rawVideos = read("data/videos.json");

export const BUILD_DATE = Date.now();

/* Video sırası: ən yeni yuxarıda (YouTube modeli) */
export const videos = rawVideos
  .slice()
  .sort((a, b) => (a.publishedAt < b.publishedAt ? 1 : a.publishedAt > b.publishedAt ? -1 : 0));

const byNewest = (a, b) => (a.publishedAt < b.publishedAt ? 1 : a.publishedAt > b.publishedAt ? -1 : 0);

export const nav = [
  { label: "Ana səhifə", href: "/", key: "home" },
  { label: "Videolar", href: "/videolar/", key: "videos" },
  { label: "Kateqoriyalar", href: "/kateqoriya/", key: "cats" },
];

export const allTags = (() => {
  const map = new Map();
  const put = (label) => {
    const key = slugify(label);
    if (!key) return;
    if (!map.has(key)) map.set(key, { slug: key, label, count: 0 });
    return map.get(key);
  };
  tagLabels.forEach(put);
  videos.forEach((v) => (v.tags || []).forEach((t) => {
    const entry = put(t);
    if (entry) entry.count += 1;
  }));
  return [...map.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "az"));
})();

const catCount = (slug) => videos.filter((v) => v.category === slug);

function nextOf(v) {
  const i = videos.findIndex((x) => x.slug === v.slug);
  return videos.length > 1 ? videos[(i + 1) % videos.length] : null;
}

/* -------------------------------- layout -------------------------------- */

function page(opts) {
  const { headOpts, active, bodyClass = "", body, pageHead = "", pageScript = "" } = opts;
  return [
    head({ site, ...headOpts }),
    '<body' + (bodyClass ? ' class="' + bodyClass + '"' : "") + ">",
    header(site, nav, active),
    '<main id="main">',
    body,
    "</main>",
    footer(site, nav),
    '<script src="/assets/js/app.js?v=' + APP_JS_VERSION + '" defer></script>',
    pageScript,
    "</body>",
    "</html>",
  ].filter(Boolean).join("\n");
}

const CTX = { categories, buildDate: BUILD_DATE };

function grid(list) {
  return '<div class="grid">' + list.map((v) => card(v, CTX)).join("\n") + "</div>";
}

/* ------------------------------ ANA SƏHİFƏ ------------------------------ */

export function homePage() {
  const body = [
    '<div class="wrap">',
    '<section class="home-head">',
    "  <h1>" + esc(site.name) + "</h1>",
    "  <p>" + esc(site.description) + "</p>",
    "</section>",
    videos.length
      ? grid(videos)
      : emptyState("Hələ video yoxdur", "Kollektivə yeni videolar əlavə olunanda burada görünəcək.", null),
    "</div>",
  ].join("\n");

  return page({
    headOpts: { title: site.name, description: site.description, canonicalPath: "/" },
    active: "home",
    bodyClass: "page-home",
    body,
  });
}

/* ------------------------------ LİSTİNQ ------------------------------ */

function listing(opts) {
  const { active, title, desc, crumbs, items, canonicalPath, chips = "" } = opts;

  const body = [
    '<div class="wrap">',
    '<header class="page-head">',
    breadcrumb(crumbs),
    "  <h1>" + esc(title) + "</h1>",
    desc ? "  <p>" + esc(desc) + "</p>" : "",
    "</header>",
    chips ? '<nav class="filter-nav" aria-label="Filtrlər">' + chips + "</nav>" : "",
    items.length
      ? grid(items)
      : emptyState("Video yoxdur", "Bu bölmədə hələ video yoxdur.", { href: "/videolar/", label: "Bütün videolar" }),
    "</div>",
  ].filter(Boolean).join("\n");

  return page({
    headOpts: { title, description: desc || site.description, canonicalPath },
    active,
    body,
  });
}

export function videosPage() {
  const chips = [
    '<a class="chip is-active" href="/videolar/">Hamısı <span>' + videos.length + "</span></a>",
    ...categories.map(
      (c) => '<a class="chip" href="/kateqoriya/' + c.slug + '/">' + esc(c.name) +
        " <span>" + catCount(c.slug).length + "</span></a>"
    ),
  ].join("");

  return listing({
    active: "videos",
    title: "Bütün videolar",
    desc: videos.length + " video",
    crumbs: [{ label: "Ana səhifə", href: "/" }, { label: "Videolar" }],
    items: videos.slice().sort(byNewest),
    canonicalPath: "/videolar/",
    chips,
  });
}

/* ------------------------------ KATEQORİYA ------------------------------ */

export function categoriesIndexPage() {
  const body = [
    '<div class="wrap">',
    '<header class="page-head">',
    breadcrumb([{ label: "Ana səhifə", href: "/" }, { label: "Kateqoriyalar" }]),
    "  <h1>Kateqoriyalar</h1>",
    "</header>",
    '<div class="cat-list">',
    categories
      .map(
        (c) =>
          '<a class="cat-row" href="/kateqoriya/' + c.slug + '/">' +
          '<span class="cat-name">' + esc(c.name) + "</span>" +
          '<span class="cat-desc">' + esc(c.description) + "</span>" +
          '<span class="cat-count">' + catCount(c.slug).length + "</span>" +
          icon("chevron") +
          "</a>"
      )
      .join("\n"),
    "</div>",
    "</div>",
  ].join("\n");

  return page({
    headOpts: { title: "Kateqoriyalar", description: site.description, canonicalPath: "/kateqoriya/" },
    active: "cats",
    body,
  });
}

export function categoryPage(cat) {
  return listing({
    active: "cats",
    title: cat.name,
    desc: cat.description,
    crumbs: [
      { label: "Ana səhifə", href: "/" },
      { label: "Kateqoriyalar", href: "/kateqoriya/" },
      { label: cat.name },
    ],
    items: catCount(cat.slug).sort(byNewest),
    canonicalPath: "/kateqoriya/" + cat.slug + "/",
    chips:
      '<a class="chip" href="/videolar/">Hamısı</a>' +
      categories.map(
        (c) =>
          '<a class="chip' + (c.slug === cat.slug ? " is-active" : "") +
          '" href="/kateqoriya/' + c.slug + '/">' + esc(c.name) + "</a>"
      ).join(""),
  });
}

/* -------------------------------- TEQLƏR -------------------------------- */

export function tagsIndexPage() {
  const body = [
    '<div class="wrap">',
    '<header class="page-head">',
    breadcrumb([{ label: "Ana səhifə", href: "/" }, { label: "Teqlər" }]),
    "  <h1>Teqlər</h1>",
    "</header>",
    '<div class="chip-row">' +
      allTags
        .map((t) => '<a class="chip" href="/teq/' + t.slug + '/">' + esc(t.label) + "</a>")
        .join("") +
      "</div>",
    "</div>",
  ].join("\n");

  return page({
    headOpts: { title: "Teqlər", description: "Bütün teqlər", canonicalPath: "/teq/" },
    active: "cats",
    body,
  });
}

export function tagPage(tag) {
  const items = videos.filter((v) => (v.tags || []).some((t) => slugify(t) === tag.slug)).sort(byNewest);
  return listing({
    active: "cats",
    title: "#" + tag.label,
    desc: items.length + " video",
    crumbs: [
      { label: "Ana səhifə", href: "/" },
      { label: "Teqlər", href: "/teq/" },
      { label: "#" + tag.label },
    ],
    items,
    canonicalPath: "/teq/" + tag.slug + "/",
  });
}

/* ------------------------------- İZLƏMƏ ------------------------------- */

export function watchPage(v) {
  const cat = categories.find((c) => c.slug === v.category);
  const next = nextOf(v);
  const href = "/video/" + v.slug + "/";

  const posterSafe = hasFile(v.poster) ? v.poster : "";
  const vw = Number(v.width) || 16;
  const vh = Number(v.height) || 9;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: v.title,
    description: v.description || v.title,
    thumbnailUrl: posterSafe ? [absUrl(site.baseUrl, v.poster)] : undefined,
    uploadDate: v.publishedAt + "T12:00:00+04:00",
    duration: isoDuration(v.durationSeconds),
    contentUrl: absUrl(site.baseUrl, v.video),
  };

  const body = [
    '<div class="wrap">',
    '<div class="watch">',
    "  <div class=\"watch-main\">",
    '    <div class="player">',
    '      <video id="main-video" controls playsinline preload="metadata"' +
      (posterSafe ? ' poster="' + posterSafe + '"' : "") +
      ' width="' + vw + '" height="' + vh + '" style="--ar:' + vw + " / " + vh + '"' +
      ">",
    '        <source src="' + v.video + '" type="video/mp4">',
    '        <a href="' + v.video + '">Videonu yüklə</a>',
    "      </video>",
    "    </div>",

    '    <div class="watch-head">',
    "      <h1>" + esc(v.title) + "</h1>",
    '      <p class="watch-meta">' +
      (cat ? '<a href="/kateqoriya/' + cat.slug + '/">' + esc(cat.name) + "</a> · " : "") +
      esc(fmtDate(v.publishedAt)) + " · " + fmtDuration(v.durationSeconds) +
      "</p>",
    "    </div>",

    '    <div class="watch-actions">',
    '      <button class="act" type="button" id="btn-copy-link">' + icon("link") + "Linki kopyala</button>",
    next ? '      <a class="act" href="/video/' + next.slug + '/">Növbəti video' + icon("arrowRight") + "</a>" : "",
    "    </div>",

    v.description ? '    <p class="watch-desc">' + esc(v.description) + "</p>" : "",

    (v.tags || []).length
      ? '    <div class="chip-row watch-tags">' +
        (v.tags || []).map((t) => '<a class="chip" href="/teq/' + slugify(t) + '/">' + esc(t) + "</a>").join("") +
        "</div>"
      : "",

    "  </div>",

    '  <aside class="watch-side" aria-label="Digər videolar">',
    "    <h2>Digər videolar</h2>",
    videos
      .filter((x) => x.slug !== v.slug)
      .slice(0, 8)
      .map(
        (x) =>
          '<a class="side-item" href="/video/' + x.slug + '/">' +
          '<span class="si-thumb">' +
          (x.posterSmall && hasFile(x.posterSmall)
            ? '<img src="' + x.posterSmall + '" alt="" width="480" height="270" loading="lazy">'
            : "") +
          "</span>" +
          '<span class="si-text"><span class="si-title">' + esc(x.title) + "</span>" +
          '<span class="si-meta">' + fmtDuration(x.durationSeconds) + "</span></span></a>"
      )
      .join("\n"),
    "  </aside>",
    "</div>",
    "</div>",
  ].filter(Boolean).join("\n");

  return page({
    headOpts: {
      title: v.title,
      description: v.description,
      canonicalPath: href,
      image: v.poster,
      videoMeta: { video: v.video, width: vw, height: vh, durationSeconds: v.durationSeconds },
    },
    active: "videos",
    bodyClass: "page-watch",
    body,
    pageScript: [
      '<script type="application/ld+json">' + JSON.stringify(jsonLd) + "</script>",
      '<script>window.__TV__={title:' + JSON.stringify(v.title) + "};</script>",
      '<script src="/assets/js/video.js?v=' + VIDEO_JS_VERSION + '" defer></script>',
    ].join("\n"),
  });
}

/* ------------------------------- AXTARIŞ ------------------------------- */

export function searchPage() {
  const body = [
    '<div class="wrap">',
    '<header class="page-head">',
    breadcrumb([{ label: "Ana səhifə", href: "/" }, { label: "Axtarış" }]),
    "  <h1>Axtarış</h1>",
    "</header>",
    '<form class="big-search" action="/axtar/" method="get" role="search">',
    '  <label class="sr-only" for="q">Video axtar</label>',
    '  <input id="q" type="search" name="q" placeholder="Video adı, teq və ya kateqoriya" autocomplete="off">',
    '  <button class="btn" type="submit">' + icon("search") + "Axtar</button>",
    "</form>",
    '<p class="search-summary" id="search-summary" aria-live="polite"></p>',
    '<div class="grid" id="search-grid">' + videos.map((v) => card(v, CTX)).join("\n") + "</div>",
    '<div id="search-empty" hidden>' +
      emptyState("Nəticə tapılmadı", "Başqa söz ilə cəhd edin.", { href: "/videolar/", label: "Bütün videolar" }) +
      "</div>",
    "</div>",
  ].join("\n");

  return page({
    headOpts: { title: "Axtarış", description: "Videoları ad, teq və kateqoriya üzrə axtarın.", canonicalPath: "/axtar/" },
    active: "",
    bodyClass: "page-search",
    body,
  });
}

/* --------------------------- MƏTN SƏHİFƏLƏRİ --------------------------- */

export function aboutPage() {
  const body = [
    '<div class="wrap">',
    '<header class="page-head">',
    breadcrumb([{ label: "Ana səhifə", href: "/" }, { label: "Haqqımızda" }]),
    "  <h1>Haqqımızda</h1>",
    "</header>",
    '<div class="prose">',
    "<p>" + esc(site.name) + " kiçik bir video kolleksiyasıdır. Burada tropik sahillər və sakit mənzərələr toplanır.</p>",
    "<p>Sayt statik fayllar kimi işləyir: video yüklənəndə səhifələr yenidən qurulur və kolleksiya avtomatik yenilənir.</p>",
    "<h2>Əlaqə</h2>",
    '<p><a href="mailto:' + esc(site.email) + '">' + esc(site.email) + "</a></p>",
    "</div>",
    "</div>",
  ].join("\n");

  return page({
    headOpts: { title: "Haqqımızda", description: site.description, canonicalPath: "/haqqinda/" },
    active: "",
    body,
  });
}

export function rulesPage() {
  const body = [
    '<div class="wrap">',
    '<header class="page-head">',
    breadcrumb([{ label: "Ana səhifə", href: "/" }, { label: "Qaydalar" }]),
    "  <h1>Qaydalar</h1>",
    "</header>",
    '<div class="prose">',
    "<h2>İstifadə</h2>",
    "<p>Sayt məlumat və istirahət məqsədi daşıyır. Materialları icazəsiz kommersiya məqsədi ilə yayımlamayın.</p>",
    "<h2>Müəllif hüquqları</h2>",
    "<p>Videolar müvafiq hüquq sahiblərinin mülkiyyətidir. Materialın silinməsini istəyirsinizsə, " +
      '<a href="mailto:' + esc(site.email) + '">' + esc(site.email) + "</a> ünvanına yazın.</p>",
    "<h2>Məxfilik</h2>",
    "<p>Sayt fərdi məlumat toplamır və izləmə kukilərindən istifadə etmir.</p>",
    "</div>",
    "</div>",
  ].join("\n");

  return page({
    headOpts: { title: "Qaydalar", description: "İstifadə qaydaları və məxfilik.", canonicalPath: "/qaydalar/" },
    active: "",
    body,
  });
}

export function notFoundPage() {
  const body = [
    '<div class="wrap">',
    '<header class="page-head">',
    "  <h1>404</h1>",
    "  <p>Səhifə tapılmadı.</p>",
    "</header>",
    emptyState("Bu ünvanda səhifə yoxdur", "Ana səhifəyə qayıdın.", { href: "/", label: "Ana səhifə" }),
    "</div>",
  ].join("\n");

  return page({
    headOpts: { title: "Səhifə tapılmadı", description: "404", canonicalPath: "/404.html" },
    active: "",
    body,
  });
}
