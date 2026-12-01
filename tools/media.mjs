/**
 * Video emalı — ffmpeg/ffprobe
 * Yüklənən videonu brauzer üçün standart formatа salır, poster və qısa önizləmə yaradır.
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";

export const LIMITS = {
  maxBytes: 95 * 1024 * 1024, // GitHub fayl limiti 100 MB
  maxSeconds: 900,
};

let ffmpegOk = null;

export function hasFfmpeg() {
  if (ffmpegOk !== null) return ffmpegOk;
  try {
    execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
    execFileSync("ffprobe", ["-version"], { stdio: "ignore" });
    ffmpegOk = true;
  } catch {
    ffmpegOk = false;
  }
  return ffmpegOk;
}

export function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "tv-upload-"));
}

export function probe(file) {
  const raw = execFileSync(
    "ffprobe",
    ["-v", "error", "-select_streams", "v:0", "-show_entries",
      "stream=width,height,codec_name,duration", "-show_entries", "format=duration,size",
      "-of", "json", file],
    { encoding: "utf8" }
  );
  const data = JSON.parse(raw);
  const stream = (data.streams && data.streams[0]) || {};
  const format = data.format || {};
  return {
    width: Number(stream.width) || 0,
    height: Number(stream.height) || 0,
    codec: stream.codec_name || "",
    duration: Math.round(Number(format.duration || stream.duration || 0)),
    size: Number(format.size || 0),
  };
}

/** Videonu brauzer üçün standart MP4-ə çevirir (H.264 + yuv420p + faststart). */
export function transcode(input, output) {
  execFileSync("ffmpeg", [
    "-v", "error", "-y",
    "-i", input,
    "-vf", "scale='trunc(min(1280,iw)/2)*2':-2:flags=lanczos",
    "-c:v", "libx264", "-profile:v", "main", "-preset", "veryfast", "-crf", "26",
    "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "96k", "-ac", "2",
    "-movflags", "+faststart",
    "-max_muxing_queue_size", "1024",
    output,
  ], { stdio: ["ignore", "ignore", "pipe"], maxBuffer: 1024 * 1024 * 8 });
  return output;
}

/** Posterdən 768px və 480px versiyalar (jpg + webp). */
export function makePosters(videoFile, slug, outDir) {
  const big = path.join(outDir, slug + ".jpg");
  const small = path.join(outDir, slug + "-480.jpg");

  execFileSync("ffmpeg", [
    "-v", "error", "-y", "-ss", "1", "-i", videoFile, "-frames:v", "1",
    "-vf", "scale=768:-2", "-q:v", "3", big,
  ], { stdio: "ignore" });

  execFileSync("ffmpeg", [
    "-v", "error", "-y", "-i", big, "-vf", "scale=480:-2", "-q:v", "4", small,
  ], { stdio: "ignore" });

  const produced = [big, small];

  for (const jpg of [big, small]) {
    const webp = jpg.replace(/\.jpg$/, ".webp");
    try {
      execFileSync("ffmpeg", ["-v", "error", "-y", "-i", jpg, "-q:v", "80", webp], { stdio: "ignore" });
      produced.push(webp);
    } catch {
      /* webp dəstəklənmirsə keç */
    }
  }

  return produced;
}

/** 4 saniyəlik səssiz önizləmə (kart hover üçün). */
export function makePreview(videoFile, slug, outDir) {
  const out = path.join(outDir, slug + "-preview.mp4");
  try {
    execFileSync("ffmpeg", [
      "-v", "error", "-y", "-ss", "1", "-i", videoFile, "-t", "4",
      "-an", "-vf", "scale=480:-2",
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "30",
      "-pix_fmt", "yuv420p", "-movflags", "+faststart", out,
    ], { stdio: "ignore" });
    return out;
  } catch {
    return null;
  }
}

/** Thumbnail şəklini standart ölçüyə salır. */
export function normalizeImage(input, output) {
  execFileSync("ffmpeg", [
    "-v", "error", "-y", "-i", input, "-frames:v", "1",
    "-vf", "scale=768:-2", "-q:v", "3", output,
  ], { stdio: "ignore" });
  return output;
}

export function cleanup(dir) {
  try {
    fs.rmSync(dir, { recursive: true, force: true });
  } catch {
    /* keç */
  }
}
