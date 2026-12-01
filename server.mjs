/**
 * TropikVizion — server
 * =====================================================================
 *  GET  /                 → dist/ (statik sayt)
 *  GET  /admin            → admin paneli
 *  POST /api/admin/login  → giriş
 *  POST /api/admin/logout → çıxış
 *  GET  /api/admin/session
 *  GET  /api/admin/videos          → video siyahısı
 *  POST /api/admin/videos          → yeni video (multipart: video + thumbnail)
 *  PUT  /api/admin/videos/:slug    → redaktə
 *  DELETE /api/admin/videos/:slug  → sil
 *  GET  /api/admin/categories      → kateqoriyalar
 *  PUT  /api/admin/categories      → kateqoriyaları yaz
 *  GET  /api/admin/tags
 *  PUT  /api/admin/tags
 *  GET  /api/admin/status          → GitHub bağlantı vəziyyəti
 * =====================================================================
 */

import { Hono } from "hono";
import { serve } from "@hono/node-server";
import fs from "node:fs";
import path from "node:path";

/* ------------------------- .env yükləyicisi -------------------------
   Sirlər yalnız serverdədir. Artıq təyin olunmuş dəyərlər üzərinə yazılmır. */
function loadEnv(file) {
  try {
    const raw = fs.readFileSync(file, "utf8");
    for (const line of raw.split("\n")) {
      const t = line.trim();
      if (!t || t.startsWith("#")) continue;
      const i = t.indexOf("=");
      if (i < 1) continue;
      const key = t.slice(0, i).trim();
      let val = t.slice(i + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!(key in process.env)) process.env[key] = val;
    }
  } catch {
    /* .env yoxdur — problem deyil */
  }
}

loadEnv(path.join(process.cwd(), ".env"));

import { sendFile } from "./server/static.mjs";
import { store, resolveMode } from "./server/store.mjs";
import { ghConfig, repoStatus, githubHealthy, GitHubError } from "./server/github.mjs";
import {
  isConfigured, checkPassword, createSession, verifySession, readCookie,
  sessionCookie, clearCookie, tooManyAttempts, noteFailure, resetAttempts,
} from "./server/auth.mjs";
import {
  hasFfmpeg, probe, transcode, makePosters, makePreview,
  normalizeImage, tmpDir, cleanup, LIMITS,
} from "./tools/media.mjs";

const ROOT = process.cwd();
const DIST = path.join(ROOT, "dist");
const PORT = Number(process.env.PORT || 3000);

const app = new Hono();

/* ----------------------------- köməkçilər ----------------------------- */

function slugify(str = "") {
  const map = { ə: "e", ş: "s", ç: "c", ğ: "g", ö: "o", ü: "u", ı: "i", İ: "i",
    Ə: "e", Ş: "s", Ç: "c", Ğ: "g", Ö: "o", Ü: "u", I: "i" };
  return String(str)
    .replace(/[əşçğöüıİƏŞÇĞÖÜI]/g, (ch) => map[ch] || ch)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70);
}

function clientIp(c) {
  return (
    c.req.header("cf-connecting-ip") ||
    (c.req.header("x-forwarded-for") || "").split(",")[0].trim() ||
    "local"
  );
}

function authed(c) {
  return verifySession(process.env, readCookie(c));
}

const auth = async (c, next) => {
  if (!authed(c)) return c.json({ error: "Giriş tələb olunur", code: "unauthorized" }, 401);
  await next();
};

function badRequest(c, message) {
  return c.json({ error: message }, 400);
}

/**
 * Cari anbarı qaytarır. GitHub tokeni etibarsızdırsa avtomatik
 * lokal rejimə düşür — beləliklə admin paneli heç vaxt "donmur".
 */
async function getStore() {
  const resolved = await resolveMode(process.env);
  return store(process.env, resolved.mode);
}

/* ------------------------------- səhifələr ------------------------------- */

app.get("/admin", async (c) => {
  const res = await sendFile(c, path.join(ROOT, "admin"), "/index.html", { cache: "no-store" });
  return res || c.text("Admin paneli tapılmadı", 500);
});

app.get("/admin/*", async (c) => {
  const url = new URL(c.req.url);
  const res = await sendFile(c, path.join(ROOT, "admin"), url.pathname.replace(/^\/admin/, "") || "/index.html", {
    cache: "no-store",
  });
  return res || c.text("Tapılmadı", 404);
});

/* --------------------------------- API --------------------------------- */

app.get("/api/admin/session", async (c) => {
  const ok = authed(c);
  const resolved = await resolveMode(process.env);
  return c.json({
    authenticated: ok,
    configured: isConfigured(process.env),
    storage: resolved.mode,
    storageError: resolved.error || "",
    backend: "api",
    ffmpeg: hasFfmpeg(),
  });
});

app.post("/api/admin/login", async (c) => {
  const ip = clientIp(c);

  if (tooManyAttempts(ip)) {
    return c.json({ error: "Çox cəhd. 15 dəqiqə sonra yenidən yoxlayın." }, 429);
  }

  if (!isConfigured(process.env)) {
    return c.json({ error: "ADMIN_PASSWORD təyin olunmayıb (.env faylına əlavə edin)." }, 503);
  }

  let body = {};
  try {
    body = await c.req.json();
  } catch {
    return badRequest(c, "Sorğu JSON olmalıdır");
  }

  if (!checkPassword(process.env, String(body.password || ""))) {
    noteFailure(ip);
    return c.json({ error: "Parol yanlışdır" }, 401);
  }

  resetAttempts(ip);
  sessionCookie(c, createSession(process.env));
  return c.json({ ok: true });
});

app.post("/api/admin/logout", async (c) => {
  clearCookie(c);
  return c.json({ ok: true });
});

app.get("/api/admin/status", auth, async (c) => {
  const cfg = ghConfig(process.env);
  const resolved = await resolveMode(process.env);
  const base = {
    storage: resolved.mode,
    storageError: resolved.error || "",
    repository: cfg.owner && cfg.repo ? cfg.owner + "/" + cfg.repo : null,
    branch: cfg.branch,
    ffmpeg: hasFfmpeg(),
    maxUploadMb: Math.round(LIMITS.maxBytes / 1048576),
  };

  if (!cfg.configured) {
    return c.json({ ...base, connected: false, note: "Lokal rejim: fayllar repo qovluğuna yazılır." });
  }

  if (resolved.mode !== "github") {
    return c.json({
      ...base,
      connected: false,
      note: "GitHub tokeni işləmir — müvəqqəti olaraq lokal rejimdə yazılır.",
    });
  }

  try {
    const info = await repoStatus(cfg);
    return c.json({ ...base, connected: true, repo: info });
  } catch (err) {
    return c.json({ ...base, connected: false, error: err.message }, 200);
  }
});

/* ------------------------------ kateqoriya ------------------------------ */

app.get("/api/admin/categories", auth, async (c) => {
  const s = await getStore();
  return c.json({ categories: await s.getCategories() });
});

app.put("/api/admin/categories", auth, async (c) => {
  let body;
  try {
    body = await c.req.json();
  } catch {
    return badRequest(c, "JSON gözlənilir");
  }

  const list = body.categories;
  if (!Array.isArray(list)) return badRequest(c, "categories massiv olmalıdır");

  const clean = [];
  const seen = new Set();
  for (const item of list) {
    const name = String(item.name || "").trim();
    if (!name) return badRequest(c, "Hər kateqoriyanın adı olmalıdır");

    /* Mövcud slug saxlanılır; yalnız yeniləri üçün ad əsasında yaradılır.
       (Adın hərfləri ilə slug-ın hərfləri həmişə üst-üstə düşmür —
        məs. "Səyahət" → "seyahat". Ona görə slug əl ilə düzəldilə bilər.) */
    const rawSlug = String(item.slug || "").trim().toLowerCase();
    const slug = rawSlug || slugify(name);
    if (!slug) return badRequest(c, "Kateqoriya üçün keçərli slug yoxdur: " + name);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      return badRequest(c, "Slug yalnız a-z, 0-9 və defis ola bilər: " + slug);
    }
    if (seen.has(slug)) return badRequest(c, "Təkrarlanan kateqoriya: " + slug);
    seen.add(slug);

    clean.push({
      slug,
      name,
      description: String(item.description || "").trim(),
    });
  }

  /* Heç bir video itməsin: silinən kateqoriyaya bağlı videolar varsa dayandır. */
  const s = await getStore();
  const videos = await s.getVideos();
  const orphan = videos.filter((v) => !seen.has(v.category));
  if (orphan.length) {
    const names = [...new Set(orphan.map((v) => v.category))].join(", ");
    return badRequest(
      c,
      'Bu kateqoriyalarda video var, silmək olmaz: ' + names +
        " (" + orphan.length + " video). Əvvəlcə həmin videoları başqa kateqoriyaya keçirin."
    );
  }

  try {
    await s.save({ categories: clean, message: "Admin: kateqoriyalar yeniləndi" });
  } catch (err) {
    return c.json({ error: err.message }, 502);
  }
  return c.json({ ok: true, categories: clean });
});

/* -------------------------------- teqlər -------------------------------- */

app.get("/api/admin/tags", auth, async (c) => {
  const s = await getStore();
  return c.json({ tags: await s.getTags() });
});

app.put("/api/admin/tags", auth, async (c) => {
  let body;
  try {
    body = await c.req.json();
  } catch {
    return badRequest(c, "JSON gözlənilir");
  }

  if (!Array.isArray(body.tags)) return badRequest(c, "tags massiv olmalıdır");

  const clean = [...new Set(body.tags.map((t) => String(t || "").trim()).filter(Boolean))];
  const s = await getStore();
  try {
    await s.save({ tags: clean, message: "Admin: teqlər yeniləndi" });
  } catch (err) {
    return c.json({ error: err.message }, 502);
  }
  return c.json({ ok: true, tags: clean });
});

/* -------------------------------- videolar -------------------------------- */

app.get("/api/admin/videos", auth, async (c) => {
  const s = await getStore();
  const [videos, categories] = await Promise.all([s.getVideos(), s.getCategories()]);
  return c.json({ videos, categories, storage: s.mode });
});

/** Yeni video — multipart/form-data */
app.post("/api/admin/videos", auth, async (c) => {
  if (!hasFfmpeg()) {
    return c.json({ error: "Serverdə ffmpeg tapılmadı — video emalı mümkün deyil." }, 503);
  }

  let form;
  try {
    form = await c.req.parseBody({ all: true });
  } catch {
    return badRequest(c, "Form məlumatı oxunmadı");
  }

  const videoFile = form["video"];
  if (!videoFile || typeof videoFile === "string") return badRequest(c, "Video faylı seçilməyib");
  if (videoFile.size > LIMITS.maxBytes) {
    return c.json({ error: "Fayl çox böyükdür (maks. " + Math.round(LIMITS.maxBytes / 1048576) + " MB)" }, 413);
  }

  const s = await getStore();
  const videos = await s.getVideos();
  const categories = await s.getCategories();

  const title = String(form["title"] || "").trim();
  if (!title) return badRequest(c, "Video adı mütləqdir");

  const baseSlug = slugify(form["slug"] || title);
  if (!baseSlug) return badRequest(c, "Ad əlifba-rəqəm simvollarından ibarət olmalıdır");

  let slug = baseSlug;
  let n = 2;
  const taken = new Set(videos.map((v) => v.slug));
  while (taken.has(slug) || (await s.fileExists("videos/" + slug + ".mp4"))) {
    slug = baseSlug + "-" + n++;
  }

  const category = String(form["category"] || "").trim();
  if (!categories.some((x) => x.slug === category)) {
    return badRequest(c, "Kateqoriya seçilməlidir");
  }

  const tags = String(form["tags"] || "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 12);

  const work = tmpDir();
  const rawPath = path.join(work, "raw" + (path.extname(videoFile.name || ".mp4") || ".mp4"));
  fs.writeFileSync(rawPath, Buffer.from(await videoFile.arrayBuffer()));

  try {
    const info = probe(rawPath);
    if (info.duration > LIMITS.maxSeconds) {
      return badRequest(c, "Video çox uzundur (maks. " + LIMITS.maxSeconds / 60 + " dəqiqə)");
    }

    const outVideo = path.join(work, slug + ".mp4");
    transcode(rawPath, outVideo);

    const finalStat = fs.statSync(outVideo);
    if (finalStat.size > LIMITS.maxBytes) {
      return c.json({ error: "Emaldan sonra fayl hələ də 100 MB-dan böyükdür. Daha qısa video seçin." }, 413);
    }

    const finalInfo = probe(outVideo);
    const posters = makePosters(outVideo, slug, work);
    const preview = makePreview(outVideo, slug, work);

    /* Əl ilə thumbnail yüklənibsə onu istifadə et */
    const thumb = form["thumbnail"];
    if (thumb && typeof thumb !== "string" && thumb.size > 0) {
      const tmpThumb = path.join(work, "thumb-input");
      fs.writeFileSync(tmpThumb, Buffer.from(await thumb.arrayBuffer()));
      const jpg = path.join(work, slug + ".jpg");
      normalizeImage(tmpThumb, jpg);
      const small = path.join(work, slug + "-480.jpg");
      try {
        const { execFileSync } = await import("node:child_process");
        execFileSync("ffmpeg", ["-v", "error", "-y", "-i", jpg, "-vf", "scale=480:-2", "-q:v", "4", small], { stdio: "ignore" });
        execFileSync("ffmpeg", ["-v", "error", "-y", "-i", jpg, "-q:v", "80", jpg.replace(/\.jpg$/, ".webp")], { stdio: "ignore" });
        execFileSync("ffmpeg", ["-v", "error", "-y", "-i", small, "-q:v", "80", small.replace(/\.jpg$/, ".webp")], { stdio: "ignore" });
      } catch {
        /* keç */
      }
    }

    const newVideo = {
      slug,
      title,
      description: String(form["description"] || "").trim(),
      category,
      tags,
      video: "/videos/" + slug + ".mp4",
      preview: preview ? "/videos/previews/" + slug + "-preview.mp4" : "",
      poster: "/images/" + slug + ".jpg",
      posterSmall: "/images/" + slug + "-480.jpg",
      durationSeconds: finalInfo.duration,
      width: finalInfo.width,
      height: finalInfo.height,
      publishedAt: String(form["publishedAt"] || new Date().toISOString().slice(0, 10)),
      credit: String(form["credit"] || "").trim(),
    };

    const files = [{ path: "videos/" + slug + ".mp4", content: fs.readFileSync(outVideo) }];
    for (const p of posters) {
      files.push({ path: "images/" + path.basename(p), content: fs.readFileSync(p) });
    }
    if (preview) files.push({ path: "videos/previews/" + path.basename(preview), content: fs.readFileSync(preview) });

    await s.save({
      videos: [newVideo, ...videos],
      files,
      message: "Admin: yeni video — " + title,
    });

    return c.json({ ok: true, video: newVideo });
  } catch (err) {
    return c.json({ error: err.message || "Video emalı alınmadı" }, 500);
  } finally {
    cleanup(work);
  }
});

/** Redaktə — yalnız metadata */
app.put("/api/admin/videos/:slug", auth, async (c) => {
  const slug = c.req.param("slug");
  let body;
  try {
    body = await c.req.json();
  } catch {
    return badRequest(c, "JSON gözlənilir");
  }

  const s = await getStore();
  const videos = await s.getVideos();
  const categories = await s.getCategories();
  const idx = videos.findIndex((v) => v.slug === slug);
  if (idx === -1) return c.json({ error: "Video tapılmadı" }, 404);

  const patch = body.video || body;
  const next = { ...videos[idx] };

  if (patch.title != null) {
    const t = String(patch.title).trim();
    if (!t) return badRequest(c, "Ad boş ola bilməz");
    next.title = t;
  }
  if (patch.description != null) next.description = String(patch.description).trim();
  if (patch.category != null) {
    if (!categories.some((x) => x.slug === patch.category)) return badRequest(c, "Naməlum kateqoriya");
    next.category = patch.category;
  }
  if (patch.tags != null) {
    next.tags = (Array.isArray(patch.tags) ? patch.tags : String(patch.tags).split(","))
      .map((t) => String(t).trim())
      .filter(Boolean)
      .slice(0, 12);
  }
  if (patch.publishedAt != null) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(patch.publishedAt)) return badRequest(c, "Tarix YYYY-MM-DD olmalıdır");
    next.publishedAt = patch.publishedAt;
  }
  if (patch.credit != null) next.credit = String(patch.credit).trim();

  videos[idx] = next;

  try {
    await s.save({ videos, message: "Admin: video redaktə — " + next.title });
  } catch (err) {
    return c.json({ error: err.message }, 502);
  }
  return c.json({ ok: true, video: next });
});

/** Sil — video, poster və önizləmə faylları da silinir */
app.delete("/api/admin/videos/:slug", auth, async (c) => {
  const slug = c.req.param("slug");
  const s = await getStore();
  const videos = await s.getVideos();
  const idx = videos.findIndex((v) => v.slug === slug);
  if (idx === -1) return c.json({ error: "Video tapılmadı" }, 404);

  const target = videos[idx];
  videos.splice(idx, 1);

  const deletes = [];
  const candidates = [
    "videos/" + slug + ".mp4",
    "videos/" + slug + ".webm",
    "videos/previews/" + slug + "-preview.mp4",
    "images/" + slug + ".jpg",
    "images/" + slug + ".webp",
    "images/" + slug + "-480.jpg",
    "images/" + slug + "-480.webp",
  ];

  for (const p of candidates) {
    try {
      if (await s.fileExists(p)) deletes.push(p);
    } catch {
      /* keç */
    }
  }

  try {
    await s.save({
      videos,
      deletes: s.mode === "github" ? deletes : [],
      message: "Admin: video silindi — " + target.title,
    });

    if (s.mode === "local") {
      for (const d of deletes) {
        try {
          fs.unlinkSync(path.join(ROOT, d));
        } catch {
          /* keç */
        }
      }
    }
  } catch (err) {
    return c.json({ error: err.message }, 502);
  }

  return c.json({ ok: true, removed: deletes });
});

/* ------------------------------ xəta idarəsi ------------------------------ */

app.onError((err, c) => {
  if (err instanceof GitHubError) {
    return c.json({ error: "GitHub: " + err.message }, 502);
  }
  console.error("[server]", err);
  return c.json({ error: "Daxili xəta" }, 500);
});

app.notFound((c) => {
  const url = new URL(c.req.url);
  if (url.pathname.startsWith("/api/")) return c.json({ error: "Tapılmadı" }, 404);
  return c.text("Tapılmadı", 404);
});

/* ------------------------------- statik ------------------------------- */

app.get("*", async (c) => {
  const url = new URL(c.req.url);
  let p = url.pathname;

  const isAsset = /^\/(assets|images|videos)\//.test(p);
  const cache = isAsset ? "public, max-age=604800" : "public, max-age=0, must-revalidate";

  let res = await sendFile(c, DIST, p, { cache });

  if (!res && !p.endsWith("/") && !path.extname(p)) {
    res = await sendFile(c, DIST, p + "/index.html", { cache });
  }

  if (!res) {
    res = await sendFile(c, DIST, "/404.html", { cache: "no-store" });
    if (res) return res;
  }

  return res || c.text("Tapılmadı", 404);
});

serve({ fetch: app.fetch, port: PORT, hostname: "0.0.0.0" }, (info) => {
  console.log("TropikVizion → http://localhost:" + info.port);
  console.log("Admin paneli  → http://localhost:" + info.port + "/admin");
  if (!isConfigured(process.env)) console.log("⚠ ADMIN_PASSWORD təyin olunmayıb — admin girişi bağlıdır.");
  if (!hasFfmpeg()) console.log("⚠ ffmpeg tapılmadı — video emalı işləməyəcək.");
});
