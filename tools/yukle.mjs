#!/usr/bin/env node
/**
 * TropikVizion — video yükləmə aləti
 * =====================================================================
 * Bir əmrlə video əlavə edir: formatı düzəldir, poster şəkillərini və
 * qısa önizləmə klipini avtomatik yaradır, data/videos.json-a yazır və
 * saytı yenidən build edir.
 *
 * İstifadə:
 *   node tools/yukle.mjs <video-faylı> --basliq "Video adı" [seçimlər]
 *
 * Nümunə:
 *   node tools/yukle.mjs ~/Downloads/qeseng-sahil.mp4 \
 *     --basliq "Qəşəng Sahil" \
 *     --kateqoriya tebiet \
 *     --teqler "dəniz,sahil,palma"
 *
 * Seçimlər:
 *   --basliq        Video adı (mütləq)
 *   --altbasliq     Qısa alt başlıq
 *   --tesvir        Uzun təsvir (SEO üçün)
 *   --kateqoriya    tebiet | seyahat | istirahet   (default: tebiet)
 *   --teqler        Vergüllə: "dəniz,sahil,palma"
 *   --slug          URL üçün ad (default: başlıqdan avtomatik)
 *   --tarix         YYYY-MM-DD (default: bu gün)
 *   --gorunus      Baxış sayı (default: 0)
 *   --menbe         Mənbə adı (default: TropikVizion)
 *   --kredit        Müəllif qeydi (default: Öz materialım)
 *   --vip           VIP bölməsinə sal
 *   --secilmis      Ana səhifə hero-ya çıxar
 *   --onizleme-yox  Önizləmə klipi yaratma (kartda yalnız poster görünəcək)
 *   --build-yox     Build etmə (yalnız JSON-a yaz)
 *
 * Tələblər: Node.js 18+ və ffmpeg/ffprobe (PATH-də olmalıdır).
 * =====================================================================
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = process.cwd();
const VIDEOS_DIR = path.join(ROOT, "videos");
const PREVIEW_DIR = path.join(VIDEOS_DIR, "previews");
const IMAGES_DIR = path.join(ROOT, "images");
const DATA_VIDEOS = path.join(ROOT, "data", "videos.json");
const DATA_SITE = path.join(ROOT, "data", "site.json");

/* ------------------------------ köməkçilər ------------------------------ */

const AZ_MAP = {
  ə: "e", ş: "s", ç: "c", ğ: "g", ö: "o", ü: "u", ı: "i", İ: "i",
  Ə: "e", Ş: "s", Ç: "c", Ğ: "g", Ö: "o", Ü: "u", I: "i",
};

function slugify(str) {
  return String(str)
    .replace(/[əşçğöüıİƏŞÇĞÖÜI]/g, (ch) => AZ_MAP[ch] || ch)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
}

function die(msg) {
  console.error("\n✖ Xəta: " + msg + "\n");
  process.exit(1);
}

function ok(msg) {
  console.log("  ✔ " + msg);
}

function step(msg) {
  console.log("\n→ " + msg);
}

function run(bin, args, opts = {}) {
  try {
    return execFileSync(bin, args, {
      encoding: "utf8",
      stdio: opts.stdio || ["ignore", "pipe", "pipe"],
      maxBuffer: 1024 * 1024 * 16,
    });
  } catch (e) {
    const err = (e.stderr || "").toString().trim();
    die(
      bin + " əmri uğursuz oldu.\n   " + err.split("\n").slice(-6).join("\n   ") +
      "\n   ffmpeg quraşdırıldığından əmin olun: https://ffmpeg.org/download.html"
    );
  }
}

function hasBin(name) {
  try {
    execFileSync(name, ["-version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

/* ------------------------------ arqumentlər ------------------------------ */

const argv = process.argv.slice(2);
if (!argv.length || argv[0] === "--help" || argv[0] === "-h") {
  console.log(`
TropikVizion — video yükləmə aləti

  node tools/yukle.mjs <video-faylı> --basliq "Video adı" [seçimlər]

  --basliq "..."       Video adı (mütləq)
  --altbasliq "..."    Qısa alt başlıq
  --tesvir "..."       Uzun təsvir
  --kateqoriya <slug>  tebiet | seyahat | istirahet   (default: tebiet)
  --teqler "a,b,c"     Teqlər, vergüllə
  --slug <ad>          URL adı (default: başlıqdan)
  --tarix YYYY-MM-DD   Yükləmə tarixi (default: bu gün)
  --gorunus <rəqəm>    Baxış sayı (default: 0)
  --menbe "..."        Mənbə (default: TropikVizion)
  --kredit "..."       Müəllif qeydi
  --vip                VIP bölməsinə sal
  --secilmis           Hero (ana səhifə seçimi) et
  --onizleme-yox       Önizləmə klipi yaratma
  --build-yox          Yalnız JSON-a yaz, build etmə

Nümunə:
  node tools/yukle.mjs ~/Downloads/sahil.mp4 --basliq "Qəşəng Sahil" \\
    --kateqoriya tebiet --teqler "dəniz,sahil"
`);
  process.exit(0);
}

const positional = [];
const flags = {};

for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a.startsWith("--")) {
    const key = a.slice(2).replace(/-/g, "_");
    const boolish = ["vip", "secilmis", "onizleme_yox", "build_yox"];
    if (boolish.includes(key)) {
      flags[key] = true;
    } else {
      const val = argv[i + 1];
      if (val === undefined || val.startsWith("--")) {
        die("'" + a + "' üçün dəyər verilməyib.");
      }
      flags[key] = val;
      i++;
    }
  } else {
    positional.push(a);
  }
}

const inputFile = positional[0];
if (!inputFile) die("Video faylının yolunu göstərin. Kömək: node tools/yukle.mjs --help");
if (!fs.existsSync(inputFile)) die("Fayl tapılmadı: " + inputFile);

const bastliq = flags.basliq || "";
if (!bastliq.trim()) die("'--basliq \"Video adı\"' mütləqdir.");

/* ------------------------------ mühit yoxlaması ------------------------------ */

step("Mühit yoxlanılır…");
if (!hasBin("ffmpeg") || !hasBin("ffprobe")) {
  die(
    "ffmpeg/ffprobe tapılmadı. Onlar olmadan poster və önizləmə yaradıla bilməz.\n" +
    "   macOS:  brew install ffmpeg\n" +
    "   Ubuntu: sudo apt install ffmpeg\n" +
    "   Windows: winget install Gyan.FFmpeg  (və ya ffmpeg.org/download.html)"
  );
}
ok("ffmpeg hazırdır");

const site = JSON.parse(fs.readFileSync(DATA_SITE, "utf8"));
const videos = JSON.parse(fs.readFileSync(DATA_VIDEOS, "utf8"));

const categorySlugs = site.categories.map((c) => c.slug);
const category = flags.kateqoriya || "tebiet";
if (!categorySlugs.includes(category)) {
  die(
    "Naməlum kateqoriya: '" + category + "'.\n   Mövcud kateqoriyalar: " +
    categorySlugs.join(", ")
  );
}

/* ------------------------------ slug ------------------------------ */

let slug = flags.slug ? slugify(flags.slug) : slugify(bastliq);
if (!slug) die("Başlıqdan URL adı yaratmaq mümkün olmadı. '--slug' ilə əl ilə verin.");

let baseSlug = slug;
let n = 2;
while (videos.some((v) => v.slug === slug)) {
  slug = baseSlug + "-" + n;
  n++;
}
if (slug !== baseSlug) console.log("  ℹ Bu ad artıq mövcud idi, yeni ad: " + slug);

/* ------------------------------ video analizi ------------------------------ */

step("Video analiz edilir…");

const probeOut = run("ffprobe", [
  "-v", "error",
  "-print_format", "json",
  "-show_format",
  "-show_streams",
  inputFile,
]);

let probe;
try {
  probe = JSON.parse(probeOut);
} catch {
  die("Video faylı oxuna bilmədi (ffprobe JSON xətası). Fayl zədəli ola bilər.");
}

const streams = probe.streams || [];
const vStream = streams.find((s) => s.codec_type === "video");
const aStream = streams.find((s) => s.codec_type === "audio");

if (!vStream) die("Faylda video axını yoxdur (yalnız audio ola bilər).");

const srcDuration = Number(probe.format?.duration || vStream.duration || 0);
const srcW = Number(vStream.width || 0);
const srcH = Number(vStream.height || 0);
const srcCodec = vStream.codec_name || "";
const srcPix = vStream.pix_fmt || "";

console.log(
  "  Mənbə: " + srcW + "×" + srcH + " · " +
  (srcCodec || "?") + "/" + (srcPix || "?") + " · " +
  srcDuration.toFixed(1) + " san · " +
  (aStream ? "səsli" : "səssiz")
);

/* moov (indeks) faylın əvvəlindədir? → brauzer dərhal oynada bilir */
function moovAtFront(file) {
  const fd = fs.openSync(file, "r");
  try {
    const buf = Buffer.alloc(1024 * 1024);
    const read = fs.readSync(fd, buf, 0, buf.length, 0);
    const head = buf.subarray(0, read);
    const moov = head.indexOf("moov");
    const mdat = head.indexOf("mdat");
    if (moov === -1) return false;          // 1MB içində yoxdursa → arxada
    if (mdat === -1) return true;
    return moov < mdat;
  } finally {
    fs.closeSync(fd);
  }
}

const needsTranscode =
  srcCodec !== "h264" ||
  srcPix !== "yuv420p" ||
  !moovAtFront(inputFile) ||
  (aStream && aStream.codec_name !== "aac");

/* ------------------------------ əsas video ------------------------------ */

step("Əsas video hazırlanır…");

fs.mkdirSync(VIDEOS_DIR, { recursive: true });
const videoRel = "/videos/" + slug + ".mp4";
const videoAbs = path.join(ROOT, videoRel.slice(1));

/* Mənbə artıq uyğundursa — sadəcə kopyala (sürətli) */
if (!needsTranscode && srcW <= 1920 && srcH <= 1920) {
  if (path.resolve(inputFile) !== path.resolve(videoAbs)) {
    fs.copyFileSync(inputFile, videoAbs);
  }
  ok("Format uyğundur — yenidən kodlaşdırma aparılmadı: " + videoRel);
} else {
  console.log("  • Yenidən kodlaşdırılır (brauzer uyğunluğu üçün, bir az vaxt alır)…");
  const args = [
    "-y", "-v", "error",
    "-i", inputFile,
    "-c:v", "libx264",
    "-profile:v", "main",
    "-level", "4.1",
    "-pix_fmt", "yuv420p",
    "-crf", "22",
    "-preset", "medium",
    "-vf", "scale='min(1920,iw)':'-2'",
  ];
  if (aStream) {
    args.push("-c:a", "aac", "-b:a", "128k", "-ac", "2");
  } else {
    args.push("-an");
  }
  args.push("-movflags", "+faststart", videoAbs);
  run("ffmpeg", args, { stdio: ["ignore", "ignore", "pipe"] });
  ok("Brauzer uyğun MP4 yaradıldı (H.264 / yuv420p / faststart): " + videoRel);
}

/* ------------------------------ poster şəkilləri ------------------------------ */

step("Poster şəkilləri yaradılır…");
fs.mkdirSync(IMAGES_DIR, { recursive: true });

/* Kadr seçimi: videonun ~12%-i (ilk kadr çox vaxt qara/boş olur) */
const grabAt = Math.max(0.3, Math.min(srcDuration * 0.12, srcDuration - 0.4));

function makePoster(suffix, width) {
  const rel = "/images/" + slug + suffix + ".jpg";
  const abs = path.join(ROOT, rel.slice(1));
  run("ffmpeg", [
    "-y", "-v", "error",
    "-ss", grabAt.toFixed(2),
    "-i", videoAbs,
    "-frames:v", "1",
    "-vf", "scale=" + width + ":-2",
    "-q:v", "3",
    abs,
  ], { stdio: ["ignore", "ignore", "pipe"] });
  return { rel, abs };
}

function jpgToWebp(jpgAbs) {
  const webpAbs = jpgAbs.replace(/\.jpg$/, ".webp");
  try {
    run("ffmpeg", ["-y", "-v", "error", "-i", jpgAbs, "-q:v", "78", webpAbs], {
      stdio: ["ignore", "ignore", "pipe"],
    });
    return "/" + path.relative(ROOT, webpAbs).split(path.sep).join("/");
  } catch {
    return ""; // webp alınmasa da sayt işləyir
  }
}

const posterBig = makePoster("", Math.min(1280, Math.max(768, srcW)));
const posterSmall = makePoster("-480", 480);
const webpBig = jpgToWebp(posterBig.abs);
const webpSmall = jpgToWebp(posterSmall.abs);

ok("Poster: " + posterBig.rel + (webpBig ? " (+ webp)" : ""));
ok("Kiçik poster: " + posterSmall.rel + (webpSmall ? " (+ webp)" : ""));

/* ------------------------------ önizləmə klipi ------------------------------ */

let previewRel = "";
if (!flags.onizleme_yox) {
  step("Önizləmə klipi yaradılır (kart hover üçün)…");
  fs.mkdirSync(PREVIEW_DIR, { recursive: true });
  previewRel = "/videos/previews/" + slug + "-preview.mp4";
  const previewAbs = path.join(ROOT, previewRel.slice(1));
  const clipLen = Math.min(4, Math.max(2, srcDuration * 0.3));

  run("ffmpeg", [
    "-y", "-v", "error",
    "-ss", Math.min(0.5, srcDuration * 0.05).toFixed(2),
    "-t", clipLen.toFixed(2),
    "-i", videoAbs,
    "-an",
    "-c:v", "libx264",
    "-profile:v", "main",
    "-pix_fmt", "yuv420p",
    "-crf", "30",
    "-preset", "veryfast",
    "-vf", "scale=480:-2",
    "-movflags", "+faststart",
    previewAbs,
  ], { stdio: ["ignore", "ignore", "pipe"] });

  ok("Önizləmə: " + previewRel);
} else {
  console.log("  ℹ Önizləmə klipi keçildi (--onizleme-yox)");
}

/* ------------------------------ JSON qeydi ------------------------------ */

step("data/videos.json yenilənir…");

const finalProbe = JSON.parse(
  run("ffprobe", [
    "-v", "error", "-print_format", "json",
    "-show_format", "-show_streams", videoAbs,
  ])
);
const fStreams = finalProbe.streams || [];
const fv = fStreams.find((s) => s.codec_type === "video") || {};
const finalDuration = Math.round(Number(finalProbe.format?.duration || srcDuration) || 0);

const today = new Date().toISOString().slice(0, 10);

const entry = {
  id: videos.reduce((m, v) => Math.max(m, Number(v.id) || 0), 0) + 1,
  slug,
  title: bastliq.trim(),
  subtitle: flags.altbasliq || "",
  description: flags.tesvir || bastliq.trim(),
  category,
  tags: flags.teqler
    ? flags.teqler.split(",").map((t) => t.trim()).filter(Boolean)
    : [],
  video: videoRel,
  preview: previewRel,
  poster: posterBig.rel,
  posterSmall: posterSmall.rel,
  durationSeconds: finalDuration,
  width: Number(fv.width) || srcW,
  height: Number(fv.height) || srcH,
  publishedAt: flags.tarix || today,
  views: Number(flags.gorunus) || 0,
  vip: !!flags.vip,
  featured: !!flags.secilmis,
  source: flags.menbe || "TropikVizion",
  credit: flags.kredit || "Öz materialım",
};

/* `featured: true` yalnız bir videoda ola bilər */
if (entry.featured) {
  videos.forEach((v) => {
    v.featured = false;
  });
}

videos.push(entry);
fs.writeFileSync(DATA_VIDEOS, JSON.stringify(videos, null, 2) + "\n", "utf8");

ok("Əlavə olundu: " + entry.slug + " (id " + entry.id + ")");

/* ------------------------------ build ------------------------------ */

if (!flags.build_yox) {
  step("Sayt yenidən build edilir…");
  try {
    const out = execFileSync("node", [path.join("tools", "build.mjs")], {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    console.log(out.split("\n").slice(-14).join("\n"));
  } catch (e) {
    console.error((e.stdout || "").toString());
    console.error((e.stderr || "").toString());
    die(
      "Build uğursuz oldu. Yuxarıdaki xəbərdarlığı oxuyun.\n" +
      "   Qeyd-i geri al maq üçün: data/videos.json-dan '" + entry.slug + "' qeydini silin."
    );
  }
}

/* ------------------------------ yekun ------------------------------ */

console.log("\n✅ Video hazırdır\n");
console.log("   Ad        : " + entry.title);
console.log("   URL       : /video/" + entry.slug + "/");
console.log("   Video     : " + entry.video);
console.log("   Poster    : " + entry.poster);
if (entry.preview) console.log("   Önizləmə  : " + entry.preview);
console.log("   Müddət    : " + finalDuration + " san · " + entry.width + "×" + entry.height);
console.log("\n   Növbəti addım — dəyişiklikləri GitHub-a göndərin:");
console.log("     git add . && git commit -m \"Yeni video: " + entry.title + "\" && git push\n");
