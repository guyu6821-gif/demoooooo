/**
 * Statik fayl serveri — Range dəstəyi ilə (video axtarışı üçün vacibdir)
 */

import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";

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
  ".woff2": "font/woff2",
};

export function mimeFor(p) {
  return MIME[path.extname(p).toLowerCase()] || "application/octet-stream";
}

function safeJoin(root, urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath.split("?")[0].split("#")[0]);
  } catch {
    return null;
  }
  const normalized = path.normalize(decoded).replace(/^(\.\.[/\\])+/, "");
  const full = path.join(root, normalized);
  const rel = path.relative(root, full);
  if (rel.startsWith("..") || path.isAbsolute(rel)) return null;
  return full;
}

/** Node axınını təhlükəsiz Web axınına çevirir (müştəri kəssə xəta atmır). */
function toWebStream(filePath, start, end) {
  const nodeStream = fs.createReadStream(filePath, { start, end });
  nodeStream.on("error", () => {
    /* müştəri bağlantını kəsdikdə baş verir — susqun */
    nodeStream.destroy();
  });
  nodeStream.on("close", () => nodeStream.destroy());
  return Readable.toWeb(nodeStream);
}

/**
 * Faylı göndərir. Tapılmasa null qaytarır (çağıran 404 verir).
 */
export async function sendFile(c, root, urlPath, opts = {}) {
  let full = safeJoin(root, urlPath);
  if (!full) return null;

  let stat = null;
  try {
    stat = fs.statSync(full);
    if (stat.isDirectory()) {
      full = path.join(full, "index.html");
      stat = fs.statSync(full);
    }
  } catch {
    return null;
  }

  if (!stat.isFile()) return null;

  const type = mimeFor(full);
  const etag = 'W/"' + stat.size.toString(16) + "-" + Math.floor(stat.mtimeMs).toString(16) + '"';
  const cache = opts.cache || "public, max-age=0, must-revalidate";

  const headers = {
    "Content-Type": type,
    "Cache-Control": cache,
    ETag: etag,
    "Last-Modified": stat.mtime.toUTCString(),
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
  };

  if (c.req.header("if-none-match") === etag) {
    return c.body(null, 304, headers);
  }

  const isHead = (c.req.method || "GET").toUpperCase() === "HEAD";
  const range = c.req.header("range");

  let start = 0;
  let end = stat.size - 1;
  let status = 200;

  if (range && /^bytes=/.test(range)) {
    const parts = range.replace(/^bytes=/, "").split("-");
    const startRaw = parts[0];
    const endRaw = parts[1];

    if (startRaw === "" && endRaw !== "") {
      // bytes=-N → son N bayt
      const n = parseInt(endRaw, 10);
      if (Number.isFinite(n) && n > 0) {
        start = Math.max(0, stat.size - n);
        end = stat.size - 1;
        status = 206;
      }
    } else {
      start = parseInt(startRaw, 10);
      end = endRaw ? parseInt(endRaw, 10) : stat.size - 1;
      if (Number.isNaN(start) || start < 0) start = 0;
      if (Number.isNaN(end) || end >= stat.size) end = stat.size - 1;
      status = 206;
    }

    if (start > end || start >= stat.size) {
      return c.body(null, 416, { ...headers, "Content-Range": "bytes */" + stat.size });
    }

    headers["Content-Range"] = "bytes " + start + "-" + end + "/" + stat.size;
  }

  const length = end - start + 1;
  headers["Content-Length"] = String(length);

  if (isHead || length === 0) return c.body(null, status, headers);

  return c.body(toWebStream(full, start, end), status, headers);
}
