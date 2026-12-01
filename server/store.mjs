/**
 * Məlumat anbarı
 * GitHub konfiqurasiya olunubsa → repo mənbədir (commit ilə yazılır).
 * Əks halda → yerli fayllar (data/*.json, videos/, images/).
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { ghConfig, readJsonFile, commitFiles, GitHubError, githubHealthy } from "./github.mjs";

const ROOT = process.cwd();

/** Lokal rejimdə məzmun dəyişəndə statik saytı yenidən qurur. */
function rebuildSite() {
  try {
    execFileSync("node", [path.join(ROOT, "tools", "build.mjs")], {
      cwd: ROOT,
      stdio: "ignore",
      timeout: 120000,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Hansı anbarın həqiqətən istifadə olunacağını qaytarır.
 * GitHub konfiqurasiya olunub, AMMA token etibarsızdırsa → "local".
 * Beləliklə vaxtı keçmiş token admin panelini tamamilə kilidləmir.
 */
export async function resolveMode(env) {
  const cfg = ghConfig(env);
  if (!cfg.configured) return { mode: "local", cfg, error: "" };

  const health = await githubHealthy(cfg);
  if (health.ok) return { mode: "github", cfg, error: "" };
  return { mode: "local", cfg, error: health.error };
}

export function store(env, mode) {
  const cfg = ghConfig(env);

  /* Rejim açıq şəkildə verilməyibsə: konfiqurasiya varsa GitHub. */
  const wantGithub = mode ? mode === "github" : cfg.configured;

  if (wantGithub && cfg.configured) {
    return {
      mode: "github",
      cfg,

      async getVideos() {
        return readJsonFile(cfg, cfg.videosPath, []);
      },

      async getCategories() {
        return readJsonFile(cfg, cfg.categoriesPath, []);
      },

      async getTags() {
        return readJsonFile(cfg, cfg.tagsPath, []);
      },

      async save({ videos, categories, tags, files = [], deletes = [], message }) {
        const out = [];
        if (videos) out.push({ path: cfg.videosPath, content: JSON.stringify(videos, null, 2) + "\n" });
        if (categories) out.push({ path: cfg.categoriesPath, content: JSON.stringify(categories, null, 2) + "\n" });
        if (tags) out.push({ path: cfg.tagsPath, content: JSON.stringify(tags, null, 2) + "\n" });
        for (const f of files) out.push(f);
        return commitFiles(cfg, out, deletes, message || "Admin: məzmun yeniləndi");
      },

      async fileExists(p) {
        // repo daxilində faylın olub-olmadığını yoxlamaq üçün videos siyahısına baxmırıq,
        // sadəcə Contents API sorğusu kifayətdir
        const { fileExists } = await import("./github.mjs");
        return fileExists(cfg, p);
      },
    };
  }

  const p = (rel) => path.join(ROOT, rel);
  const readJson = (rel, fallback) => {
    try {
      return JSON.parse(fs.readFileSync(p(rel), "utf8"));
    } catch {
      return fallback;
    }
  };
  const writeJson = (rel, data) => {
    fs.mkdirSync(path.dirname(p(rel)), { recursive: true });
    fs.writeFileSync(p(rel), JSON.stringify(data, null, 2) + "\n", "utf8");
  };

  return {
    mode: "local",
    cfg,
    videosPath: "data/videos.json",
    categoriesPath: "data/categories.json",
    tagsPath: "data/tags.json",

    async getVideos() {
      return readJson("data/videos.json", []);
    },
    async getCategories() {
      return readJson("data/categories.json", []);
    },
    async getTags() {
      return readJson("data/tags.json", []);
    },

    async save({ videos, categories, tags, files = [], deletes = [], message }) {
      if (videos) writeJson("data/videos.json", videos);
      if (categories) writeJson("data/categories.json", categories);
      if (tags) writeJson("data/tags.json", tags);
      for (const f of files) {
        const full = p(f.path);
        fs.mkdirSync(path.dirname(full), { recursive: true });
        fs.writeFileSync(full, f.content);
      }
      for (const d of deletes) {
        try {
          fs.unlinkSync(p(d));
        } catch {
          /* yoxdur */
        }
      }
      rebuildSite();
      return message || "local";
    },

    async fileExists(rel) {
      return fs.existsSync(p(rel));
    },
  };
}

export { GitHubError };
