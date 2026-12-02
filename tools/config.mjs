/**
 * TropikVizion — quruluş konfiqurasiyası
 * =====================================================================
 *  BASE_PATH  → saytın alt qovluqda yerləşdiyi yol.
 *               GitHub Pages: https://user.github.io/REPO/ → BASE_PATH="/REPO"
 *               Domen kökü:   https://example.com/       → BASE_PATH=""
 *
 *  Prioritet:  BASE_PATH mühit dəyişəni  →  data/site.json → basePath
 *  Nümunə:     BASE_PATH=/demoooooo npm run build
 * =====================================================================
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

let siteData = {};
try {
  siteData = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "site.json"), "utf8"));
} catch {
  siteData = {};
}

/** "/demoooooo/", "demoooooo", "https://x.github.io/demoooooo" → "/demoooooo" ; "/" → "" */
export function normalizeBase(value) {
  let v = String(value == null ? "" : value).trim();
  if (!v || v === "/") return "";
  if (/^https?:\/\//i.test(v)) {
    try {
      v = new URL(v).pathname;
    } catch {
      return "";
    }
  }
  v = v.split("?")[0].split("#")[0].trim();
  v = "/" + v.replace(/^\/+/, "").replace(/\/+$/, "");
  return v === "/" ? "" : v;
}

export const BASE_PATH = normalizeBase(
  Object.prototype.hasOwnProperty.call(process.env, "BASE_PATH")
    ? process.env.BASE_PATH
    : siteData.basePath
);

/** Daxili mütləq yolu BASE_PATH ilə birləşdirir. */
export function withBase(p) {
  const s = String(p == null ? "" : p);
  if (!s) return s;
  /* sxem (http:, mailto:, data:, tel:), protokol-nisbi (//cdn) və ya anker */
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(s)) return s;
  /* nisbi yollar olduğu kimi qalır */
  if (!s.startsWith("/")) return s;
  if (!BASE_PATH) return s;
  if (s === BASE_PATH || s.startsWith(BASE_PATH + "/")) return s;
  return BASE_PATH + s;
}

/**
 * HTML/XML daxilindəki bütün daxili mütləq linkləri (href, src, action, poster)
 * BASE_PATH ilə əvəz edir. Xarici (http…) və anker (#) linklərə toxunmur.
 * Bu, əl ilə hər linki dəyişməkdən daha təhlükəsizdir — yeni link əlavə
 * olunanda avtomatik düzgün işləyir.
 */
export function applyBase(html) {
  if (!BASE_PATH) return html;
  return html.replace(
    /\b(href|src|action|poster|data-src)="(\/(?!\/)[^"]*)"/g,
    (full, attr, value) => {
      if (value === BASE_PATH || value.startsWith(BASE_PATH + "/")) return full;
      return attr + '="' + BASE_PATH + value + '"';
    }
  );
}

export { siteData };
