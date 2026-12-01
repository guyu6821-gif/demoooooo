/**
 * GitHub Contents / Git Data API klienti
 * Token YALNIZ serverdədir (process.env.GH_TOKEN), frontend-ə heç vaxt verilmir.
 */

const API = "https://api.github.com";

export class GitHubError extends Error {
  constructor(message, status, details) {
    super(message);
    this.name = "GitHubError";
    this.status = status;
    this.details = details;
  }
}

export function ghConfig(env) {
  const owner = env.GH_OWNER || "";
  const repo = env.GH_REPO || "";
  const branch = env.GH_BRANCH || "main";
  const token = env.GH_TOKEN || "";
  return {
    owner,
    repo,
    branch,
    token,
    videosPath: env.GH_VIDEOS_JSON || "data/videos.json",
    categoriesPath: env.GH_CATEGORIES_JSON || "data/categories.json",
    tagsPath: env.GH_TAGS_JSON || "data/tags.json",
    videosDir: env.GH_VIDEOS_DIR || "videos",
    imagesDir: env.GH_IMAGES_DIR || "images",
    configured: Boolean(owner && repo && token),
  };
}

async function request(cfg, path, options = {}) {
  if (!cfg.token) throw new GitHubError("GitHub token təyin olunmayıb", 503);

  const res = await fetch(API + path, {
    ...options,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: "Bearer " + cfg.token,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "TropikVizion-Admin",
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  const text = await res.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }
  }

  if (!res.ok) {
    const msg = data && data.message ? data.message : "GitHub API xətası";
    throw new GitHubError(msg, res.status, data);
  }
  return data;
}

function b64(str) {
  return Buffer.from(str, "utf8").toString("base64");
}

/* --------------------------- oxuma --------------------------- */

export async function readTextFile(cfg, filePath) {
  const data = await request(cfg, `/repos/${cfg.owner}/${cfg.repo}/contents/${encodeURI(filePath)}?ref=${encodeURIComponent(cfg.branch)}`);
  if (Array.isArray(data)) throw new GitHubError(filePath + " qovluqdur, fayl deyil", 400);
  return {
    sha: data.sha,
    content: Buffer.from(data.content || "", "base64").toString("utf8"),
  };
}

export async function readJsonFile(cfg, filePath, fallback) {
  try {
    const { content } = await readTextFile(cfg, filePath);
    return JSON.parse(content);
  } catch (err) {
    if (err instanceof GitHubError && err.status === 404) return fallback;
    throw err;
  }
}

/* --------------------- tək commit ilə çoxlu fayl --------------------- */

/**
 * files: [{ path, content: string|Buffer }]
 * deletes: [path]
 * Bir atomik commit yaradır (Git Data API).
 */
export async function commitFiles(cfg, files, deletes = [], message = "Admin: video yeniləndi") {
  const ref = await request(cfg, `/repos/${cfg.owner}/${cfg.repo}/git/ref/heads/${encodeURIComponent(cfg.branch)}`);
  const baseSha = ref.object.sha;
  const baseCommit = await request(cfg, `/repos/${cfg.owner}/${cfg.repo}/git/commits/${baseSha}`);

  const entries = [];

  for (const f of files) {
    const isBuffer = Buffer.isBuffer(f.content);
    const encoded = isBuffer
      ? f.content.toString("base64")
      : b64(f.content);

    const blob = await request(cfg, `/repos/${cfg.owner}/${cfg.repo}/git/blobs`, {
      method: "POST",
      body: JSON.stringify({ content: encoded, encoding: "base64" }),
    });

    entries.push({ path: f.path, mode: "100644", type: "blob", sha: blob.sha });
  }

  for (const p of deletes) {
    entries.push({ path: p, mode: "100644", type: "blob", sha: null });
  }

  if (!entries.length) return null;

  const tree = await request(cfg, `/repos/${cfg.owner}/${cfg.repo}/git/trees`, {
    method: "POST",
    body: JSON.stringify({ base_tree: baseCommit.tree.sha, tree: entries }),
  });

  const commit = await request(cfg, `/repos/${cfg.owner}/${cfg.repo}/git/commits`, {
    method: "POST",
    body: JSON.stringify({ message, tree: tree.sha, parents: [baseSha] }),
  });

  await request(cfg, `/repos/${cfg.owner}/${cfg.repo}/git/refs/heads/${encodeURIComponent(cfg.branch)}`, {
    method: "PATCH",
    body: JSON.stringify({ sha: commit.sha, force: false }),
  });

  return commit.sha;
}

export async function fileExists(cfg, filePath) {
  try {
    await readTextFile(cfg, filePath);
    return true;
  } catch (err) {
    if (err instanceof GitHubError && err.status === 404) return false;
    throw err;
  }
}

export async function repoStatus(cfg) {
  const data = await request(cfg, `/repos/${cfg.owner}/${cfg.repo}`);
  return {
    fullName: data.full_name,
    defaultBranch: data.default_branch,
    private: data.private,
    sizeMb: Math.round((data.size || 0) / 1024),
  };
}

/* --------------------- bağlantı sağlamlığı (keşlə) --------------------- */

const healthCache = new Map(); // key → { ok, checkedAt, error }
const HEALTH_TTL = 60 * 1000;

/**
 * Token həqiqətən işləyirmi? Nəticə 60 saniyə keşlənir, beləliklə
 * hər sorğuda GitHub-a getmirik. Yanlış/vaxtı keçmiş token admin
 * panelini kilidləmir — sadəcə lokal rejimə keçilir.
 */
export async function githubHealthy(cfg) {
  if (!cfg.configured) return { ok: false, error: "GitHub konfiqurasiya olunmayıb" };

  const key = cfg.owner + "/" + cfg.repo + "#" + cfg.branch + "#" + cfg.token.slice(-8);
  const hit = healthCache.get(key);
  if (hit && Date.now() - hit.checkedAt < HEALTH_TTL) return hit;

  let result;
  try {
    await repoStatus(cfg);
    result = { ok: true, checkedAt: Date.now(), error: "" };
  } catch (err) {
    result = {
      ok: false,
      checkedAt: Date.now(),
      error:
        err && err.status === 401
          ? "GitHub token etibarsızdır (401 Bad credentials)"
          : err && err.status === 403
          ? "GitHub tokeni bu repoya yazmaq icazəsinə malik deyil (403)"
          : (err && err.message) || "GitHub-a qoşulmaq mümkün olmadı",
    };
  }

  healthCache.set(key, result);
  return result;
}
