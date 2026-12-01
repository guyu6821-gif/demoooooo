/**
 * Admin autentifikasiyası
 * Parol: ADMIN_PASSWORD (yalnız server mühitində)
 * Sessiya: HMAC ilə imzalanmış HttpOnly cookie
 */

import crypto from "node:crypto";

const COOKIE = "tv_admin";
const TTL_MS = 1000 * 60 * 60 * 12; // 12 saat

function secret(env) {
  return env.ADMIN_SESSION_SECRET || "tv:" + (env.ADMIN_PASSWORD || "");
}

function b64url(buf) {
  return Buffer.from(buf).toString("base64url");
}

function sign(value, env) {
  return crypto.createHmac("sha256", secret(env)).update(value).digest("base64url");
}

export function safeEqual(a, b) {
  const ab = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

export function isConfigured(env) {
  return Boolean(env.ADMIN_PASSWORD);
}

export function checkPassword(env, given) {
  if (!isConfigured(env)) return false;
  return safeEqual(given || "", env.ADMIN_PASSWORD);
}

export function createSession(env) {
  const payload = b64url(JSON.stringify({ exp: Date.now() + TTL_MS }));
  return payload + "." + sign(payload, env);
}

export function verifySession(env, token) {
  if (!token || typeof token !== "string") return false;
  const idx = token.lastIndexOf(".");
  if (idx < 1) return false;
  const payload = token.slice(0, idx);
  const mac = token.slice(idx + 1);
  if (!safeEqual(mac, sign(payload, env))) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return typeof data.exp === "number" && data.exp > Date.now();
  } catch {
    return false;
  }
}

export function readCookie(c, name = COOKIE) {
  const raw = c.req.header("cookie") || "";
  for (const part of raw.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return "";
}

export function sessionCookie(c, token) {
  const secure = new URL(c.req.url).protocol === "https:" ? "; Secure" : "";
  c.header(
    "Set-Cookie",
    COOKIE + "=" + encodeURIComponent(token) + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" +
      Math.floor(TTL_MS / 1000) + secure
  );
}

export function clearCookie(c) {
  const secure = new URL(c.req.url).protocol === "https:" ? "; Secure" : "";
  c.header("Set-Cookie", COOKIE + "=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0" + secure);
}

export function requireAuth(env) {
  return async (c, next) => {
    if (!verifySession(env, readCookie(c))) {
      return c.json({ error: "Giriş tələb olunur" }, 401);
    }
    await next();
  };
}

/* ---------------------- sadə giriş cəhdi limiti ---------------------- */

const attempts = new Map();

export function tooManyAttempts(ip) {
  const rec = attempts.get(ip);
  if (!rec) return false;
  if (Date.now() > rec.until) {
    attempts.delete(ip);
    return false;
  }
  return rec.count >= 8;
}

export function noteFailure(ip) {
  const rec = attempts.get(ip) || { count: 0, until: Date.now() + 15 * 60 * 1000 };
  rec.count += 1;
  rec.until = Math.max(rec.until, Date.now() + 15 * 60 * 1000);
  attempts.set(ip, rec);
}

export function resetAttempts(ip) {
  attempts.delete(ip);
}
