/**
 * TropikVizion — səhifə generatoru
 * data/*.json → statik HTML faylları
 */

import fs from "node:fs";
import path from "node:path";
import {
  head, header, footer, card, emptyState, breadcrumb, brand,
  icon, esc, fmtViews, fmtDate, fmtDuration, isoDuration, slugify, absUrl,
  toWebp, vImg, APP_JS_VERSION, VIDEO_JS_VERSION, hasFile, isVideoPath,
} from "./partials.mjs";

const ROOT = process.cwd();

/* ------------------------------ data ------------------------------ */

const site = JSON.parse(fs.readFileSync(path.join(ROOT, "data/site.json"), "utf8"));
const rawVideos = JSON.parse(fs.readFileSync(path.join(ROOT, "data/videos.json"), "utf8"));

const BUILD_DATE = Date.now();
const L = site.labels;

export const videos = rawVideos
  .slice()
  .sort((a, b) => (a.publishedAt < b.publishedAt ? 1 : -1));

const categories = site.categories;

const byNewest = (a, b) => (a.publishedAt < b.publishedAt ? 1 : -1);
const byViews = (a, b) => b.views - a.views;

function nextOf(v) {
  const i = videos.findIndex((x) => x.slug === v.slug);
  return videos[(i + 1) % videos.length] || null;
}
function prevOf(v) {
  const i = videos.findIndex((x) => x.slug === v.slug);
  return videos[(i - 1 + videos.length) % videos.length] || null;
}

const allTags = (() => {
  const map = new Map();
  videos.forEach((v) =>
    (v.tags || []).forEach((t) => {
      const key = slugify(t);
      if (!map.has(key)) map.set(key, { slug: key, label: t, count: 0 });
      map.get(key).count += 1;
    })
  );
  return [...map.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "az"));
})();

const categoryCounts = (slug) => videos.filter((v) => v.category === slug).length;

/* ------------------------------ layout ------------------------------ */

function page(site2, opts) {
  const { headOpts, active, bodyClass = "", body } = opts;
  return [
    head({ site: site2, ...headOpts }),
    '<body class="' + bodyClass + '">',
    header(site2, { active }),
    '<main id="main">',
    body,
    "</main>",
    footer(site2),
    '<script src="/assets/js/app.js?v=' + APP_JS_VERSION + '" defer></script>',
    opts.pageScript || "",
    "</body>",
    "</html>",
  ].filter(Boolean).join("\n");
}

const CTX = { categories, buildDate: BUILD_DATE };

/* ------------------------------ HERO ------------------------------ */

function heroBlock() {
  const featured = videos.find((v) => v.featured) || videos[0];
  if (!featured) return "";
  const cat = categories.find((c) => c.slug === featured.category);
  const href = "/video/" + featured.slug + "/";

  const heroWebp = hasFile(toWebp(featured.poster)) ? toWebp(featured.poster) : "";
  const heroPoster = hasFile(featured.poster) ? featured.poster : "";

  return [
    '<section class="hero" id="hero-section" aria-labelledby="hero-title">',
    '  <div class="hero-media">',
    heroPoster
      ? "    <picture>" +
        (heroWebp ? '<source type="image/webp" srcset="' + heroWebp + '">' : "") +
        '<img src="' + heroPoster + '" alt="" width="768" height="432" fetchpriority="high" decoding="async">' +
        "</picture>"
      : "",
    "  </div>",
    '  <div class="hero-body">',
    '    <span class="hero-eyebrow"><span class="dot-live"></span>' + esc(site.homepage.hero.eyebrow) + "</span>",
    '    <h1 class="hero-title" id="hero-title">' + esc(featured.title) + "</h1>",
    '    <p class="hero-desc">' + esc(featured.description) + "</p>",
    '    <div class="hero-meta">',
    '      <span>' + icon("eye") + fmtViews(featured.views) + " " + esc(L.views) + "</span>",
    '      <span>' + icon("clock") + fmtDuration(featured.durationSeconds) + "</span>",
    "      <span>" + icon("calendar") + esc(fmtDate(featured.publishedAt)) + "</span>",
    featured.vip ? '      <span class="badge badge-vip" style="position:static">' + icon("crown", "raw") + "VIP</span>" : "",
    "    </div>",
    '    <div class="hero-actions">',
    '      <a class="btn btn-primary" href="' + href + '">' + icon("playCircle") + "İndi izlə</a>",
    '      <a class="btn btn-ghost" href="/videolar/">' + icon("grid") + esc(L.allVideos) + "</a>",
    "    </div>",
    "  </div>",
    "</section>",
  ].filter(Boolean).join("\n");
}

/* ------------------------------ SECTIONS ------------------------------ */

/* Deterministik "random" qarışdırma: hər build-də fərqli, amma stabil sıra.
   Toxum günə görə dəyişir → hər gün ana səhifə təzə görünür (SEO üçün stabil qalır). */
function seededShuffle(list, seed) {
  const arr = list.slice();
  let s = seed >>> 0 || 1;
  const rnd = () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function daySeed() {
  const d = new Date();
  return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
}

function smallChipRow() {
  const chips = [
    '<a class="chip" href="/videolar/">Hamısı<span class="chip-count">' + videos.length + "</span></a>",
    ...categories.map(
      (c) =>
        '<a class="chip" href="/kateqoriya/' + c.slug + '/">' + icon(c.icon) + esc(c.name) +
        '<span class="chip-count">' + categoryCounts(c.slug) + "</span></a>"
    ),
    '<a class="chip" href="/teq/">Teqlər<span class="chip-count">' + allTags.length + "</span></a>",
  ].join("");

  return [
    '<nav class="chip-row home-chips" aria-label="Kateqoriyalar">' + chips + "</nav>",
  ].join("\n");
}


/* ------------------------------ ANA SƏHİFƏ ------------------------------ */

function homeTabs() {
  const tabs = [
    { key: "all", label: "Hamısı", href: "/videolar/", icon: "grid", count: videos.length },
    { key: "trends", label: "Trendlər", href: "/trendler/", icon: "fire", count: videos.length },
    { key: "new", label: "Ən yenilər", href: "/yeniler/", icon: "spark", count: videos.length },
    { key: "vip", label: "VIP", href: "/vip/", icon: "crown", count: videos.filter((v) => v.vip).length },
  ];

  return [
    '<nav class="home-tabs" aria-label="Bölmələr">',
    tabs
      .map(
        (t, i) =>
          '<a class="home-tab' + (i === 0 ? " is-active" : "") + '" href="' + t.href + '">' +
          icon(t.icon) + "<span>" + esc(t.label) + "</span>" +
          '<span class="ht-count">' + t.count + "</span></a>"
      )
      .join(""),
    "</nav>",
  ].join("\n");
}

export function homePage() {
  const shuffled = seededShuffle(videos, daySeed());
  const featured = videos.find((v) => v.featured) || videos[0];

  const body = [
    '<div class="wrap">',
    heroBlock(),
    homeTabs(),
    smallChipRow(),
    /* Random videolar — ana səhifədə sıralı şəkildə */
    '<section class="section home-feed" aria-labelledby="sec-feed">',
    '  <div class="section-head">',
    "    <div>",
    '      <h2 class="section-title" id="sec-feed"><span class="st-icon">' + icon("grid") + "</span>Sizin üçün seçilmiş</h2>",
    '      <p class="section-sub">Hər gün yenilənən təsadüfi seçim</p>',
    "    </div>",
    '    <a class="section-link" href="/videolar/">Bütün videolar' + icon("arrowRight") + "</a>",
    "  </div>",
    '  <div class="card-grid" id="video-grid">' + shuffled.map((v) => card(v, CTX)).join("\n") + "</div>",
    "</section>",
    popularTagsBlock(),
    "</div>",
  ].join("\n");

  return page(site, {
    headOpts: {
      title: site.name,
      description: site.description,
      canonicalPath: "/",
      /* Hero şəklini erkən yüklə (LCP optimizasiyası) */
      extraHead: featured && hasFile(toWebp(featured.poster))
        ? '<link rel="preload" as="image" href="' + toWebp(featured.poster) + '" type="image/webp" fetchpriority="high">'
        : featured && hasFile(featured.poster)
        ? '<link rel="preload" as="image" href="' + featured.poster + '" fetchpriority="high">'
        : "",
    },
    active: "home",
    bodyClass: "page-home",
    body,
  });
}

function popularTagsBlock() {
  return [
    '<section class="section" aria-labelledby="sec-tags">',
    '  <div class="section-head"><div>',
    '    <h2 class="section-title" id="sec-tags"><span class="st-icon">' + icon("tag") + "</span>Populyar teqlər</h2>",
    '    <p class="section-sub">Maraqlandığın mövzunu seç</p></div>',
    '    <a class="section-link" href="/teq/">Bütün teqlər' + icon("arrowRight") + "</a>",
    "  </div>",
    '  <div class="chip-row">',
    allTags.slice(0, 12)
      .map(
        (t) =>
          '<a class="chip" href="/teq/' + t.slug + '/">#' + esc(t.label) +
          '<span class="chip-count">' + t.count + "</span></a>"
      )
      .join(""),
    "  </div>",
    "</section>",
  ].join("\n");
}

/* ------------------------------ LİSTİNQ ------------------------------ */

function listingPage(opts) {
  const {
    active, title, desc, crumbs, items, chips = null, sortable = true,
    emptyTitle = "Hələ video yoxdur", emptyText = "Bu bölməyə tezliklə yeni videolar əlavə olunacaq.",
    canonicalPath, countLabel,
  } = opts;

  const body = [
    '<div class="wrap">',
    '<header class="page-head">',
    breadcrumb(crumbs),
    '<h1 class="page-title">' + title + "</h1>",
    '<p class="page-desc">' + esc(desc) + "</p>",
    "</header>",
    chips
      ? '<div class="filter-bar"><div class="chip-row">' + chips + "</div>" +
        (sortable
          ? '<label class="sr-only" for="sort-select" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Sıralama</label>' +
            '<select class="sort-select" id="sort-select" data-sort>' +
            '<option value="new">Ən yeni</option>' +
            '<option value="old">Ən köhnə</option>' +
            '<option value="views">Ən çox izlənən</option>' +
            '<option value="short">Ən qısa</option>' +
            "</select>"
          : "") +
        "</div>"
      : "",
    items.length
      ? [
          '<p class="list-count" style="font-size:13px;color:var(--muted-2);margin:0 0 14px">' +
            items.length + " video" + (countLabel ? " · " + esc(countLabel) : "") + "</p>",
          '<div class="card-grid" id="video-grid">' + items.map((v) => card(v, CTX)).join("\n") + "</div>",
        ].join("\n")
      : emptyState(emptyTitle, emptyText, { href: "/videolar/", label: "Bütün videolara bax" }),
    "</div>",
  ].join("\n");

  return page(site, {
    headOpts: {
      title: stripTags(title),
      description: desc,
      canonicalPath,
    },
    active,
    body,
  });
}

function stripTags(s) {
  return String(s).replace(/<[^>]*>/g, "");
}

export function videosPage() {
  const items = videos.slice().sort(byNewest);
  const chips = [
    '<a class="chip is-active" href="/videolar/">Hamısı<span class="chip-count">' + videos.length + "</span></a>",
    ...categories.map(
      (c) =>
        '<a class="chip" href="/kateqoriya/' + c.slug + '/">' + esc(c.name) +
        '<span class="chip-count">' + categoryCounts(c.slug) + "</span></a>"
    ),
    '<a class="chip" href="/vip/">VIP<span class="chip-count">' + videos.filter((v) => v.vip).length + "</span></a>",
  ].join("");

  return listingPage({
    active: "videos",
    title: "Bütün videolar",
    desc: "Kolleksiyadakı bütün videolar bir yerdə. Sırala, filtr et və izləməyə başla.",
    crumbs: [{ label: "Ana səhifə", href: "/" }, { label: "Videolar" }],
    items,
    chips,
    canonicalPath: "/videolar/",
    countLabel: "bütün kolleksiya",
  });
}

export function trendsPage() {
  const items = videos.slice().sort(byViews);
  const chips = [
    '<a class="chip is-active" href="/trendler/">Hamısı</a>',
    ...categories.map(
      (c) => '<a class="chip" href="/kateqoriya/' + c.slug + '/">' + esc(c.name) + "</a>"
    ),
  ].join("");

  return listingPage({
    active: "trends",
    title: "Trendlər",
    desc: "İzləyicilərin ən çox baxdığı videolar. Sıralama izlənmə sayına görə avtomatik yenilənir.",
    crumbs: [{ label: "Ana səhifə", href: "/" }, { label: "Trendlər" }],
    items,
    chips,
    canonicalPath: "/trendler/",
    countLabel: "izlənmə sayına görə",
  });
}

export function newPage() {
  const items = videos.slice().sort(byNewest);
  return listingPage({
    active: "new",
    title: "Ən yenilər",
    desc: "Kolleksiyaya ən son əlavə olunan videolar. Yükləmə tarixi ən yeni olanlar yuxarıda.",
    crumbs: [{ label: "Ana səhifə", href: "/" }, { label: "Ən yenilər" }],
    items,
    chips:
      '<a class="chip is-active" href="/yeniler/">Hamısı</a>' +
      categories.map((c) => '<a class="chip" href="/kateqoriya/' + c.slug + '/">' + esc(c.name) + "</a>").join(""),
    canonicalPath: "/yeniler/",
    countLabel: "yükləmə tarixinə görə",
  });
}

export function vipPage() {
  const items = videos.filter((v) => v.vip).sort(byNewest);
  return listingPage({
    active: "vip",
    title: '<span class="hl">VIP</span> bölmə',
    desc: "Seçilmiş, yüksək keyfiyyətli və ən çox bəyənilən materiallar. Yalnız əl ilə seçilmiş videolar.",
    crumbs: [{ label: "Ana səhifə", href: "/" }, { label: "VIP bölmə" }],
    items,
    canonicalPath: "/vip/",
    countLabel: "seçilmiş materiallar",
    emptyTitle: "VIP bölmə hazırlanır",
    emptyText: "Bu bölmə üçün xüsusi seçilmiş videolar tezliklə əlavə olunacaq.",
  });
}

/* ------------------------------ KATEQORİYA ------------------------------ */

export function categoriesIndexPage() {
  const body = [
    '<div class="wrap">',
    '<header class="page-head">',
    breadcrumb([{ label: "Ana səhifə", href: "/" }, { label: "Kateqoriyalar" }]),
    '<h1 class="page-title">Kateqoriyalar</h1>',
    '<p class="page-desc">Bütün videolar mövzuya görə bölünüb. Kateqoriyaya keç və uyğun kolleksiyanı izlə.</p>',
    "</header>",
    '<div class="card-grid cols-4">',
    categories
      .map(
        (c) =>
          '<a class="cat-tile" href="/kateqoriya/' + c.slug + '/">' +
          '<span class="ct-ico" style="color:' + c.accent + '">' + icon(c.icon) + "</span>" +
          '<h2>' + esc(c.name) + "</h2>" +
          '<p>' + esc(c.description) + "</p>" +
          '<span class="ct-count">' + categoryCounts(c.slug) + " video</span>" +
          "</a>"
      )
      .join("\n"),
    "</div>",
    "</div>",
  ].join("\n");

  return page(site, {
    headOpts: { title: "Kateqoriyalar", description: site.description, canonicalPath: "/kateqoriya/" },
    active: "videos",
    body,
  });
}

export function categoryPage(cat) {
  const items = videos.filter((v) => v.category === cat.slug).sort(byNewest);
  const chips = [
    '<a class="chip" href="/videolar/">Hamısı</a>',
    ...categories.map(
      (c) =>
        '<a class="chip' + (c.slug === cat.slug ? " is-active" : "") + '" href="/kateqoriya/' + c.slug + '/">' +
        esc(c.name) + '<span class="chip-count">' + categoryCounts(c.slug) + "</span></a>"
    ),
  ].join("");

  return listingPage({
    active: "videos",
    title: esc(cat.name),
    desc: cat.description,
    crumbs: [
      { label: "Ana səhifə", href: "/" },
      { label: "Kateqoriyalar", href: "/kateqoriya/" },
      { label: cat.name },
    ],
    items,
    chips,
    canonicalPath: "/kateqoriya/" + cat.slug + "/",
  });
}

/* ------------------------------ TEQLƏR ------------------------------ */

export function tagsIndexPage() {
  const body = [
    '<div class="wrap">',
    '<header class="page-head">',
    breadcrumb([{ label: "Ana səhifə", href: "/" }, { label: "Teqlər" }]),
    '<h1 class="page-title">Teqlər</h1>',
    '<p class="page-desc">Bütün teqlər bir yerdə. Teqə klikləyərək uyğun videoları gör.</p>',
    "</header>",
    '<div class="chip-row" style="flex-wrap:wrap;overflow:visible">',
    allTags
      .map(
        (t) =>
          '<a class="chip" href="/teq/' + t.slug + '/">#' + esc(t.label) +
          '<span class="chip-count">' + t.count + "</span></a>"
      )
      .join(""),
    "</div>",
    "</div>",
  ].join("\n");

  return page(site, {
    headOpts: { title: "Teqlər", description: "Bütün teqlər", canonicalPath: "/teq/" },
    active: "videos",
    body,
  });
}

export function tagPage(tag) {
  const items = videos.filter((v) => (v.tags || []).some((t) => slugify(t) === tag.slug)).sort(byNewest);
  return listingPage({
    active: "videos",
    title: "#" + esc(tag.label),
    desc: '"' + tag.label + '" teqi ilə bağlı ' + items.length + " video.",
    crumbs: [
      { label: "Ana səhifə", href: "/" },
      { label: "Teqlər", href: "/teq/" },
      { label: "#" + tag.label },
    ],
    items,
    canonicalPath: "/teq/" + tag.slug + "/",
  });
}

/* ------------------------------ İZLƏMƏ ------------------------------ */

export function watchPage(v) {
  const cat = categories.find((c) => c.slug === v.category);
  const next = nextOf(v);
  const prev = prevOf(v);
  const href = "/video/" + v.slug + "/";

  /* Poster yalnız diskdə varsa yazılır — olmayan poster sınıq şəkil verir. */
  const posterSafe = hasFile(v.poster) ? v.poster : "";

  /* Video nisbəti: portret (şaquli) videolar da düzgün göstərilsin. */
  const vw = Number(v.width) || 16;
  const vh = Number(v.height) || 9;
  const arCss = vw + " / " + vh;

  /* Növbəti video üçün poster (yoxdursa boş) */
  const nextPoster = next ? (hasFile(next.posterSmall) ? next.posterSmall : hasFile(next.poster) ? next.poster : "") : "";

  const upNext = videos
    .filter((x) => x.slug !== v.slug)
    .sort((a, b) => {
      const sa = (a.category === v.category ? 10 : 0) + a.views / 1000;
      const sb = (b.category === v.category ? 10 : 0) + b.views / 1000;
      return sb - sa;
    });

  const related = upNext.slice(0, 4);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: v.title,
    description: v.description,
    thumbnailUrl: [absUrl(site.baseUrl, v.poster)],
    uploadDate: v.publishedAt + "T12:00:00+04:00",
    duration: isoDuration(v.durationSeconds),
    contentUrl: absUrl(site.baseUrl, v.video),
    embedUrl: absUrl(site.baseUrl, href),
    interactionStatistic: {
      "@type": "InteractionCounter",
      interactionType: { "@type": "WatchAction" },
      userInteractionCount: v.views,
    },
    publisher: { "@type": "Organization", name: site.name, url: site.baseUrl },
  };

  const body = [
    '<div class="wrap">',
    '<div class="page-head" style="padding-bottom:14px">',
    breadcrumb([
      { label: "Ana səhifə", href: "/" },
      { label: "Videolar", href: "/videolar/" },
      { label: v.title },
    ]),
    "</div>",
    '<div class="watch-layout">',
    '  <div class="watch-main">',

    /* --- player --- */
    '    <div class="player-shell" id="player-shell">',
    '      <video id="main-video" poster="' + posterSafe + '" controls playsinline preload="metadata"',
    '             width="' + v.width + '" height="' + v.height + '"',
    '             style="--tv-ar:' + arCss + '"',
    '             aria-label="' + esc(v.title) + '">',
    '        <source src="' + v.video + '" type="video/mp4">',
    "        Brauzeriniz video elementini dəstəkləmir. ",
    '        <a href="' + v.video + '">Videonu yükləyin</a>.',
    "      </video>",
    '      <div class="video-error" id="video-error" role="alert">',
    '        <h3>Video yüklənə bilmədi</h3>',
    '        <p>Fayl tapılmadı, köçürülməyib və ya brauzer bu formatı dəstəkləmir. Aşağıdakı ünvanı yoxlayın:</p>',
    '        <code>' + esc(v.video) + '</code>',
    '        <button class="btn btn-ghost" type="button" id="btn-retry">Yenidən cəhd et</button>',
    "      </div>",
    '      <div class="end-screen" id="end-screen" role="dialog" aria-modal="false" aria-labelledby="end-title">',
    '        <div class="end-panel">',
    '          <span class="end-ico">' + icon("check") + "</span>",
    '          <p class="end-title" id="end-title">Video bitdi</p>',
    '          <p class="end-sub">' + esc(next ? "Davam etmək üçün növbəti videonu seç" : L.noNext) + "</p>",
    '          <div class="end-actions">',
    '            <button class="btn btn-ghost" type="button" id="btn-replay">' + icon("replay") + esc(L.replay) + "</button>",
    next
      ? '            <a class="btn btn-primary" id="btn-next" href="/video/' + next.slug + '/">' + icon("next") + esc(L.next) + "</a>"
      : '            <a class="btn btn-primary" id="btn-next" href="/videolar/">' + icon("grid") + esc(L.allVideos) + "</a>",
    "          </div>",
    next
      ? '          <a class="end-next-thumb" href="/video/' + next.slug + '/">' +
        (nextPoster ? '<img src="' + nextPoster + '" alt="" width="480" height="270" loading="lazy">' : "") +
        '<span><span class="ent-label">Növbəti</span><span class="ent-title">' + esc(next.title) + "</span></span></a>"
      : "",
    "        </div>",
    "      </div>",
    '      <div class="player-ui">',
    '        <button class="pu-btn" type="button" id="btn-fs" aria-label="Tam ekran">' + icon("expand") + "</button>",
    "      </div>",
    "    </div>",

    /* --- başlıq --- */
    '    <div class="watch-head">',
    '      <h1 class="watch-title" id="watch-title">' + esc(v.title) +
      (v.vip ? ' <span class="badge badge-vip" style="position:static">' + icon("crown", "raw") + "VIP</span>" : "") +
      "</h1>",
    '      <div class="watch-stats">',
    '        <span class="ws-item">' + icon("eye") + '<strong data-views="' + v.views + '" data-vslug="' + v.slug + '" style="font-weight:700;color:var(--text)">' +
      fmtViews(v.views) + "</strong>&nbsp;" + esc(L.views) + "</span>",
    '        <span class="dot"></span>',
    '        <span class="ws-item">' + icon("calendar") + "Yüklənib: " + esc(fmtDate(v.publishedAt)) + "</span>",
    '        <span class="dot"></span>',
    '        <span class="ws-item">' + icon("clock") + fmtDuration(v.durationSeconds) + "</span>",
    '        <span class="dot"></span>',
    '        <span class="ws-item">' + icon(cat ? cat.icon : "film") + '<a href="/kateqoriya/' + v.category + '/" style="color:inherit">' +
      esc(cat ? cat.name : v.category) + "</a></span>",
    "      </div>",
    "    </div>",

    /* --- əməliyyatlar --- */
    '    <div class="action-bar">',
    '      <button class="act is-main" type="button" id="btn-like" data-slug="' + v.slug + '" aria-pressed="false">' +
      icon("heart") + '<span class="act-label">Bəyən</span><span class="act-num" id="like-num">' +
      fmtViews(Math.round(v.views * 0.08)) + "</span></button>",
    '      <div class="share-wrap">',
    '        <button class="act" type="button" id="btn-share" aria-expanded="false" aria-controls="share-pop">' +
      icon("share") + '<span class="act-label">' + esc(L.share) + "</span></button>",
    '        <div class="share-pop" id="share-pop">',
    '          <p class="sp-head">Linki paylaş</p>',
    '          <div class="share-field">',
    '            <label for="share-url" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Video linki</label>',
    '            <input id="share-url" type="text" readonly value="' + absUrl(site.baseUrl, href) + '">',
    '            <button type="button" id="btn-copy">Kopyala</button>',
    "          </div>",
    '          <div class="share-links">',
    '            <a id="share-wa" href="#" target="_blank" rel="noopener noreferrer">WhatsApp</a>',
    '            <a id="share-tg" href="#" target="_blank" rel="noopener noreferrer">Telegram</a>',
    '            <a id="share-x" href="#" target="_blank" rel="noopener noreferrer">X</a>',
    '            <button type="button" id="btn-native">Paylaş</button>',
    "          </div>",
    "        </div>",
    "      </div>",
    '      <button class="act" type="button" id="btn-copy-quick">' + icon("link") + '<span class="act-label">Linki kopyala</span></button>',
    prev ? '      <a class="act" href="/video/' + prev.slug + '/" style="margin-left:auto">Əvvəlki video</a>' : "",
    "    </div>",

    /* --- təsvir --- */
    '    <div class="desc-card">',
    '      <div class="dc-top"><span class="dc-views">' + fmtViews(v.views) + " " + esc(L.views) + "</span>" +
      '<span class="dc-date">· ' + esc(fmtDate(v.publishedAt)) + "</span>" +
      (v.vip ? '<span class="badge badge-vip" style="position:static;margin-left:auto">VIP</span>' : "") +
      "</div>",
    '      <p class="desc-text">' + esc(v.description) + "</p>",
    '      <div class="dc-tags">' +
      (v.tags || []).map((t) => '<a class="tag" href="/teq/' + slugify(t) + '/">#' + esc(t) + "</a>").join("") +
      "</div>",
    '      <div class="dc-foot">',
    '        <span>' + icon("film") + " " + esc(cat ? cat.name : "") + "</span>",
    '        <span>·</span>',
    '        <span>' + esc(v.width) + "×" + esc(v.height) + " · MP4</span>",
    '        <span>·</span>',
    '        <span>Mənbə: ' + esc(v.source || "TropikVizion") + "</span>",
    "      </div>",
    "    </div>",

    v.vip
      ? '    <div class="vip-box"><span class="vb-ico">' + icon("crown", "raw") + "</span>" +
        "<div><h4>VIP material</h4><p>Bu video yüksək keyfiyyətli seçilmiş kolleksiyaya aiddir.</p></div>" +
        '<a class="btn" href="/vip/">VIP bölmə</a></div>'
      : "",

    /* --- əlaqəli --- */
    related.length
      ? '    <section class="section" style="margin:14px 0 0">' +
        '<div class="section-head"><div><h2 class="section-title" style="font-size:1.15rem">' +
        '<span class="st-icon">' + icon("spark") + "</span>Bunları da izlə</h2></div></div>" +
        '<div class="card-grid cols-4">' + related.map((x) => card(x, CTX)).join("\n") + "</div></section>"
      : "",

    "  </div>",

    /* --- yan panel --- */
    '  <aside class="watch-side" aria-labelledby="upnext-title">',
    '    <div class="side-head"><h2 id="upnext-title">Növbəti videolar</h2>' +
      '<span class="sh-count">' + upNext.length + "</span></div>",
    '    <div class="side-list">',
    upNext.map((x) => card({ ...x, __compact: true }, CTX)).join("\n"),
    "    </div>",
    '    <a class="section-link" href="/videolar/" style="justify-content:center">' + esc(L.allVideos) + icon("arrowRight") + "</a>",
    "  </aside>",
    "</div>",
    "</div>",
  ].filter(Boolean).join("\n");

  return page(site, {
    headOpts: {
      title: v.title,
      description: v.description,
      canonicalPath: href,
      image: v.poster,
      videoMeta: { video: v.video, width: v.width, height: v.height, durationSeconds: v.durationSeconds, watchPath: href },
    },
    active: "videos",
    bodyClass: "page-watch",
    body,
    pageScript: [
      '<script type="application/ld+json">' + JSON.stringify(jsonLd) + "</script>",
      '<script>window.__TV__={slug:' + JSON.stringify(v.slug) +
        ",next:" + JSON.stringify(next ? "/video/" + next.slug + "/" : null) +
        ",title:" + JSON.stringify(v.title) + "};</script>",
      '<script id="video-script" src="/assets/js/video.js?v=' + VIDEO_JS_VERSION + '" defer></script>',
    ].join("\n"),
  });
}

/* ------------------------------ AXTARIŞ ------------------------------ */

export function searchPage() {
  const chips = [
    ...categories.map(
      (c) => '<a class="chip" href="/kateqoriya/' + c.slug + '/">' + esc(c.name) + "</a>"
    ),
    '<a class="chip" href="/vip/">VIP</a>',
    ...allTags.slice(0, 8).map(
      (t) => '<a class="chip" href="/teq/' + t.slug + '/">#' + esc(t.label) + "</a>"
    ),
  ].join("");

  const body = [
    '<div class="wrap">',
    '<section class="search-hero" aria-labelledby="search-title">',
    breadcrumb([{ label: "Ana səhifə", href: "/" }, { label: "Axtarış" }]),
    '<h1 class="page-title" id="search-title">Axtarış</h1>',
    '<form class="big-search" action="/axtar/" method="get" role="search">',
    '  <div class="bs-field">',
    '    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg>',
    '    <label for="q-main" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Video adı</label>',
    '    <input id="q-main" type="search" name="q" placeholder="Video adı, teq və ya kateqoriya…" autocomplete="off" enterkeyhint="search">',
    "  </div>",
    '  <button class="btn btn-primary" type="submit">' + icon("search") + "Axtar</button>",
    "</form>",
    '<div class="suggest-row"><span class="s-lbl">Populyar:</span>' +
      site.search.suggestions
        .map((s) => '<a class="tag" href="/axtar/?q=' + encodeURIComponent(s) + '">' + esc(s) + "</a>")
        .join("") +
      "</div>",
    "</section>",
    '<div class="filter-bar" style="margin-top:8px">',
    '  <div class="chip-row">' + chips + "</div>",
    '  <label for="sort-select" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Sıralama</label>',
    '  <select class="sort-select" id="sort-select" data-sort>',
    '    <option value="relevance">Uyğunluq</option>',
    '    <option value="new">Ən yeni</option>',
    '    <option value="views">Ən çox izlənən</option>',
    '  </select>',
    "</div>",
    '<p class="search-summary" id="search-summary" style="font-size:13.5px;color:var(--muted);margin:0 0 16px" aria-live="polite"></p>',
    '<div class="card-grid" id="search-grid">' + videos.map((v) => card(v, CTX)).join("\n") + "</div>",
    '<div id="search-empty" hidden>' +
      emptyState(
        "Nəticə tapılmadı",
        "Axtardığınız sözlə uyğun video yoxdur. Fərqli açar söz yoxlayın və ya bütün videolara baxın.",
        { href: "/videolar/", label: "Bütün videolar" }
      ) +
      "</div>",
    "</div>",
  ].join("\n");

  return page(site, {
    headOpts: {
      title: "Axtarış",
      description: "Videoları ad, teq və kateqoriya üzrə axtarın.",
      canonicalPath: "/axtar/",
    },
    active: "search",
    bodyClass: "page-search",
    body,
  });
}

/* ------------------------------ MƏTN SƏHİFƏLƏRİ ------------------------------ */

export function aboutPage() {
  const totalViews = videos.reduce((s, v) => s + v.views, 0);
  const body = [
    '<div class="wrap">',
    '<header class="page-head">',
    breadcrumb([{ label: "Ana səhifə", href: "/" }, { label: "Haqqımızda" }]),
    '<h1 class="page-title">Haqqımızda</h1>',
    '<p class="page-desc">' + esc(site.name) + " — təbiətin ən sakit anlarını bir araya gətirən müstəqil video kolleksiyası.</p>",
    "</header>",
    '<div class="info-grid">',
    '<div class="info-tile"><span class="it-val">' + videos.length + '</span><span class="it-lbl">Video</span></div>',
    '<div class="info-tile"><span class="it-val">' + categories.length + '</span><span class="it-lbl">Kateqoriya</span></div>',
    '<div class="info-tile"><span class="it-val">' + allTags.length + '</span><span class="it-lbl">Teq</span></div>',
    '<div class="info-tile"><span class="it-val">' + fmtViews(totalViews) + '</span><span class="it-lbl">Ümumi baxış</span></div>',
    "</div>",
    '<div class="prose">',
    "<h2>Necə işləyir?</h2>",
    "<p>" + esc(site.name) + " tam statik bir saytdır: bütün videolar birbaşa CDN üzərindən yayımlanır, heç bir server, hesab və ya izləmə sistemi yoxdur. Sayt sürətli, təhlükəsiz və hər cihazda rahat işləmək üçün dizayn olunub.</p>",
    "<p>Kolleksiyadakı hər video əl ilə seçilir, adlandırılır və kateqoriya ilə teqlərə bölünür. Yeni videolar əlavə olunduqda «Ən yenilər» bölməsi avtomatik yenilənir.</p>",
    '<h2 id="elaqe">Əlaqə</h2>',
    "<p>Suallar, təkliflər və əməkdaşlıq üçün bizə yazın: <a href=\"mailto:" + site.email + "\">" + site.email + "</a></p>",
    '<div class="note"><strong>Qeyd:</strong> Saytdakı videolar nümunə kolleksiya kimi təqdim olunur. Hər hansı materialın müəllif hüququ sizə aiddirsə və silinməsini istəyirsinizsə, yuxarıdakı ünvana yazın — 48 saat ərzində cavab veriləcək.</div>',
    "</div>",
    "</div>",
  ].join("\n");

  return page(site, {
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
    '<h1 class="page-title">İstifadə qaydaları</h1>',
    '<p class="page-desc">Saytdan istifadə edərkən aşağıdakı qaydalara riayət olunması xahiş olunur.</p>',
    "</header>",
    '<div class="prose">',
    '<h2><span class="num">1</span>Ümumi müddəalar</h2>',
    "<p>Bu sayt məlumat və istirahət məqsədi daşıyan statik video kolleksiyasıdır. Saytdan istifadə etməklə siz bu qaydalarla razılaşmış olursunuz.</p>",
    '<h2><span class="num">2</span>İstifadəçi öhdəlikləri</h2>',
    "<ul>",
    "<li>Saytın normal işinə mane olan avtomatlaşdırılmış yükləmə və ya həddindən artıq sorğular göndərməyin.</li>",
    "<li>Videoları icazəsiz kommersiya məqsədi ilə yenidən yayımlamayın.</li>",
    "<li>Saytın məzmununu dəyişdirməyə, kopyalamağa və ya zədələməyə cəhd etməyin.</li>",
    "</ul>",
    '<h2 id="muellif"><span class="num">3</span>Müəllif hüquqları</h2>',
    "<p>Saytdakı bütün video və şəkillər müvafiq müəllif hüququ sahiblərinin mülkiyyətidir. Materiallar yalnız tanışlıq məqsədi ilə təqdim olunur. Hər hansı materialın hüquq sahibi olduğunuzu düşünürsünüzsə, bizimlə əlaqə saxlayın: <a href=\"mailto:" + site.email + "\">" + site.email + "</a>.</p>",
    '<h2 id="mexfilik"><span class="num">4</span>Məxfilik siyasəti</h2>',
    "<p>Sayt heç bir fərdi məlumat toplamır, kukilərdən izləmə məqsədi ilə istifadə etmir və üçüncü tərəflərə məlumat ötürmür. Bütün məzmun statik fayllar kimi təqdim olunur.</p>",
    '<h2><span class="num">5</span>Məsuliyyətin məhdudlaşdırılması</h2>',
    "<p>Sayt «olduğu kimi» təqdim olunur. Fasiləsiz və ya xətasız işləməsinə dair zəmanət verilmir. Saytdan istifadə nəticəsində yaranan hər hansı zərər üçün məsuliyyət daşınmır.</p>",
    '<div class="note"><strong>Qeyd:</strong> Bu qaydalar istənilən vaxt yenilənə bilər. Son yenilənmə: ' + esc(fmtDate("2026-11-29")) + ".</div>",
    "</div>",
    "</div>",
  ].join("\n");

  return page(site, {
    headOpts: { title: "İstifadə qaydaları", description: "Saytdan istifadə qaydaları, məxfilik siyasəti və müəllif hüquqları.", canonicalPath: "/qaydalar/" },
    active: "",
    body,
  });
}

export function notFoundPage() {
  const body = [
    '<div class="wrap">',
    '<header class="page-head">',
    '<h1 class="page-title">404 — Səhifə tapılmadı</h1>',
    '<p class="page-desc">Axtardığınız səhifə silinmiş, adı dəyişdirilmiş və ya heç vaxt mövcud olmamışdır.</p>',
    "</header>",
    emptyState("Bu ünvanda heç nə yoxdur", "Ana səhifəyə qayıdın və ya kolleksiyaya nəzər salın.", {
      href: "/videolar/",
      label: "Videolara bax",
    }),
    '<div style="margin-top:18px"><a class="btn btn-soft" href="/">Ana səhifə</a></div>',
    "</div>",
  ].join("\n");

  return page(site, {
    headOpts: { title: "Səhifə tapılmadı", description: "404 — səhifə tapılmadı", canonicalPath: "/404.html" },
    active: "",
    body,
  });
}

/* ------------------------------ EXPORT ------------------------------ */

export { site, categories, allTags, videos as allVideos, nextOf, prevOf, BUILD_DATE };
