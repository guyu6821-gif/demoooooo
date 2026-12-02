/**
 * TropikVizion — LOKAL ÖNİZLƏMƏ SERVERİ
 * =====================================================================
 *  Sayt tam statikdir. Bu server yalnız `dist/` qovluğunu lokal olaraq
 *  görmək üçündür (npm run dev). İstehsalatda GitHub Pages işlədilir;
 *  admin paneli serverə ehtiyac duymur — birbaşa GitHub API-yə yazır.
 *
 *  İstifadə:
 *    npm run build && npm start      →  http://localhost:3000
 * =====================================================================
 */

import fs from "node:fs";
import path from "node:path";
import http from "node:http";

const ROOT = process.cwd();
const DIST = path.join(ROOT, "dist");
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "0.0.0.0";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".webmanifest": "application/manifest+json",
};

function mimeFor(p) {
  return MIME[path.extname(p).toLowerCase()] || "application/octet-stream";
}

/** URL yolunu təhlükəsiz fayl yoluna çevirir (qovluqdan çıxmaq mümkün deyil). */
function resolveSafe(urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(String(urlPath).split("?")[0].split("#")[0]);
  } catch {
    return null;
  }
  const full = path.join(DIST, path.normalize(decoded).replace(/^(\.\.[/\\])+/, ""));
  const rel = path.relative(DIST, full);
  if (rel.startsWith("..") || path.isAbsolute(rel)) return null;
  return full;
}

function statFile(p) {
  try {
    const st = fs.statSync(p);
    return st;
  } catch {
    return null;
  }
}

/** Fayl tapılmasa null. Kataloq → index.html. Uzantısız → /index.html cəhdi. */
function findFile(urlPath) {
  let full = resolveSafe(urlPath);
  if (!full) return null;

  let st = statFile(full);
  if (st && st.isDirectory()) {
    full = path.join(full, "index.html");
    st = statFile(full);
  }
  if (st && st.isFile()) return { full, st };

  if (!path.extname(full)) {
    const idx = path.join(full, "index.html");
    const s2 = statFile(idx);
    if (s2 && s2.isFile()) return { full: idx, st: s2 };
  }
  return null;
}

function send(res, status, headers, body) {
  res.writeHead(status, headers);
  if (body === null || body === undefined) res.end();
  else if (Buffer.isBuffer(body) || typeof body === "string") res.end(body);
  else body.pipe(res);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", "http://localhost");
  let p = url.pathname;

  /* /admin → /admin/index.html (sondakı slash olmadan da işləsin) */
  const found = findFile(p);

  if (!found) {
    const notFound = findFile("/404.html");
    if (notFound) {
      return send(
        res,
        404,
        { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
        fs.createReadStream(notFound.full)
      );
    }
    return send(res, 404, { "Content-Type": "text/plain; charset=utf-8" }, "Tapılmadı");
  }

  const { full, st } = found;
  const type = mimeFor(full);
  const isAsset = /^\/(assets|images|videos)\//.test(p);

  const headers = {
    "Content-Type": type,
    "Cache-Control": isAsset ? "public, max-age=3600" : "no-cache",
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
  };

  const isHead = String(req.method || "GET").toUpperCase() === "HEAD";
  const range = req.headers.range;

  /* Range dəstəyi — video axtarışı (seek) üçün vacibdir */
  if (range && /^bytes=/.test(range)) {
    const parts = range.replace(/^bytes=/, "").split("-");
    let start = parts[0] === "" ? NaN : parseInt(parts[0], 10);
    let end = parts[1] === "" || parts[1] === undefined ? NaN : parseInt(parts[1], 10);

    if (Number.isNaN(start) && !Number.isNaN(end)) {
      start = Math.max(0, st.size - end);
      end = st.size - 1;
    } else if (Number.isNaN(end) || end >= st.size) {
      end = st.size - 1;
    }
    if (Number.isNaN(start) || start < 0) start = 0;

    if (start > end || start >= st.size) {
      return send(res, 416, { ...headers, "Content-Range": "bytes */" + st.size }, null);
    }

    headers["Content-Range"] = "bytes " + start + "-" + end + "/" + st.size;
    headers["Content-Length"] = String(end - start + 1);
    if (isHead) return send(res, 206, headers, null);
    return send(res, 206, headers, fs.createReadStream(full, { start, end }).on("error", () => {}));
  }

  headers["Content-Length"] = String(st.size);
  if (isHead) return send(res, 200, headers, null);
  return send(res, 200, headers, fs.createReadStream(full).on("error", () => {}));
});

if (!fs.existsSync(path.join(DIST, "index.html"))) {
  console.error("✖ dist/ tapılmadı. Əvvəlcə `npm run build` işlədin.");
  process.exit(1);
}

server.listen(PORT, HOST, () => {
  console.log("TropikVizion (önizləmə) → http://localhost:" + PORT);
  console.log("Admin paneli            → http://localhost:" + PORT + "/admin/");
  console.log("Təsadüfi video          → http://localhost:" + PORT + "/tesadufi/");
});
