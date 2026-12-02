/* =====================================================================
   TropikVizion — TAM STATİK admin paneli
   =====================================================================
   Server YOXDUR. Bütün əməliyyatlar birbaşa GitHub REST API ilə gedir:

     • GitHub Contents API  → fayl oxumaq
     • Git Data API         → bir commit-də çoxlu fayl + silmə

   Axın:  token → repo → data/videos.json + data/categories.json
          + data/tags.json  oxunur → redaktə → commit → Actions saytı
          yenidən qurur.

   Təhlükəsizlik: token yalnız brauzerin localStorage-ında saxlanılır,
   heç bir üçüncü tərəf serverinə göndərilmir.

   Fayl yolu bütün URL-lər `./` ilə nisbidir → GitHub Pages alt
   qovluğunda (/REPO/admin/) da, domen kökündə də işləyir.
   ===================================================================== */
(function () {
  "use strict";

  /* ------------------------------- sabitlər ------------------------------- */

  var API = "https://api.github.com";
  var LS_CFG = "tv_admin_cfg_v1"; // {owner, repo, branch, token}
  var MAX_MB = 95;
  var MAX_BYTES = MAX_MB * 1024 * 1024;
  var PATHS = {
    videos: "data/videos.json",
    categories: "data/categories.json",
    tags: "data/tags.json",
  };

  /* ------------------------------- vəziyyət ------------------------------- */

  var cfg = { owner: "", repo: "", branch: "main", token: "" };
  var state = {
    videos: [],
    categories: [],
    tags: [],
    loaded: false,
    busy: false,
    videoSha: null,
    catSha: null,
    tagsSha: null,
  };

  var byId = function (id) { return document.getElementById(id); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ------------------------------ köməkçilər ------------------------------ */

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function toast(msg, kind) {
    var host = byId("toast-host");
    if (!host) return;
    var el = document.createElement("div");
    el.className = "toast " + (kind || "");
    el.textContent = msg;
    host.appendChild(el);
    window.setTimeout(function () {
      el.style.opacity = "0";
      window.setTimeout(function () { el.remove(); }, 220);
    }, 3600);
  }

  function setMsg(id, text, kind) {
    var el = byId(id);
    if (!el) return;
    el.textContent = text || "";
    el.className = "msg" + (kind ? " " + kind : "");
  }

  function today() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + day;
  }

  var AZ_MAP = {
    ə: "e", ş: "s", ç: "c", ğ: "g", ö: "o", ü: "u", ı: "i", İ: "i",
    Ə: "e", Ş: "s", Ç: "c", Ğ: "g", Ö: "o", Ü: "u", I: "i",
  };

  function slugify(str) {
    return String(str == null ? "" : str)
      .replace(/[əşçğöüıİƏŞÇĞÖÜI]/g, function (ch) { return AZ_MAP[ch] || ch; })
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 70);
  }

  function fmtSize(bytes) {
    if (!bytes) return "0 B";
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1048576) return (bytes / 1024).toFixed(0) + " KB";
    return (bytes / 1048576).toFixed(1) + " MB";
  }

  function fmtDuration(sec) {
    var s = Math.max(0, Math.round(Number(sec) || 0));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }

  /* Bütün sayt linkləri admin-in bir qat yuxarısındadır: ../video/slug/ */
  function siteUrl(p) {
    return "../" + String(p || "").replace(/^\/+/, "");
  }

  function parseTags(value) {
    return String(value || "")
      .split(",")
      .map(function (t) { return t.trim(); })
      .filter(Boolean)
      .slice(0, 12);
  }

  /* --------------------------- GitHub API qatı --------------------------- */

  function GhError(message, status) {
    var e = new Error(message);
    e.name = "GhError";
    e.status = status;
    return e;
  }

  function authHeaders(extra) {
    var h = {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "TropikVizion-Admin",
    };
    if (cfg.token) h.Authorization = "Bearer " + cfg.token;
    return Object.assign(h, extra || {});
  }

  /** Xam API sorğusu + oxunaqlı xəta mesajları */
  function gh(path, options) {
    options = options || {};
    var url = /^https?:/i.test(path) ? path : API + path;

    return fetch(url, {
      method: options.method || "GET",
      headers: authHeaders(options.headers),
      body: options.body,
      cache: "no-store",
    }).then(function (res) {
      return res.text().then(function (text) {
        var data = null;
        if (text) {
          try { data = JSON.parse(text); } catch (e) { data = { raw: text }; }
        }

        if (!res.ok) {
          var msg = (data && data.message) || "GitHub API xətası";
          if (res.status === 401) {
            msg = "Token etibarsızdır və ya vaxtı keçib (401). Yeni token yarat.";
          } else if (res.status === 403) {
            var remaining = res.headers.get("x-ratelimit-remaining");
            msg = remaining === "0"
              ? "GitHub sorğu limiti bitdi. Bir az sonra yenidən cəhd edin."
              : "Bu repoya yazmaq icazəsi yoxdur (403). Token-də «Contents: Read and write» olmalıdır.";
          } else if (res.status === 404) {
            msg = "Repo və ya fayl tapılmadı (404). Repo adı/branç və token icazələrini yoxla.";
          } else if (res.status === 409) {
            msg = "Konflikt (409) — eyni anda başqa dəyişiklik oldu. Yenilə və təkrar yoxla.";
          } else if (res.status === 422) {
            msg = (data && data.message) || "Məlumat qəbul edilmədi (422).";
          }
          throw GhError(msg, res.status);
        }
        return data;
      });
    }, function () {
      throw GhError(
        "GitHub-a qoşulmaq mümkün olmadı. İnterneti / brauzer bloklayıcısını yoxlayın.",
        0
      );
    });
  }

  function repoPath(p) {
    return "/repos/" + encodeURIComponent(cfg.owner) + "/" + encodeURIComponent(cfg.repo) + p;
  }

  /** Fayl oxuyur → { content: string, sha } | null (404) */
  function readFile(path) {
    return gh(repoPath("/contents/" + path.split("/").map(encodeURIComponent).join("/") + "?ref=" + encodeURIComponent(cfg.branch)))
      .then(function (data) {
        if (Array.isArray(data)) throw GhError(path + " qovluqdur, fayl deyil", 400);
        var raw = String(data.content || "").replace(/\s/g, "");
        var content;
        try {
          content = decodeURIComponent(
            atob(raw).split("").map(function (c) {
              return "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2);
            }).join("")
          );
        } catch (e) {
          content = atob(raw);
        }
        return { content: content, sha: data.sha };
      })
      .catch(function (err) {
        if (err && err.status === 404) return null;
        throw err;
      });
  }

  function readJson(path, fallback) {
    return readFile(path).then(function (file) {
      if (!file) return { data: fallback, sha: null };
      try {
        return { data: JSON.parse(file.content), sha: file.sha };
      } catch (e) {
        throw GhError(path + " faylı düzgün JSON deyil", 422);
      }
    });
  }

  /* Buffer → base64 (böyük video üçün hissə-hissə, "Maximum call stack" olmasın) */
  function bytesToBase64(bytes) {
    var CHUNK = 0x8000;
    var parts = [];
    for (var i = 0; i < bytes.length; i += CHUNK) {
      parts.push(String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK)));
    }
    return btoa(parts.join(""));
  }

  function strToBase64(str) {
    return btoa(
      encodeURIComponent(str).replace(/%([0-9A-F]{2})/g, function (m, h) {
        return String.fromCharCode(parseInt(h, 16));
      })
    );
  }

  /* --------------------- tək commit ilə çoxlu fayl --------------------- */

  /**
   * files: [{path, content: string|Uint8Array}]   deletes: [path]
   * Git Data API: blob → tree → commit → ref yenilənməsi.
   */
  function commitFiles(files, deletes, message) {
    var baseSha, baseTree;

    return gh(repoPath("/git/ref/heads/" + encodeURIComponent(cfg.branch)))
      .then(function (ref) {
        baseSha = ref.object.sha;
        return gh(repoPath("/git/commits/" + baseSha));
      })
      .then(function (commit) {
        baseTree = commit.tree.sha;

        var chain = Promise.resolve();
        var entries = [];

        files.forEach(function (f) {
          chain = chain.then(function () {
            var isBytes = typeof f.content !== "string";
            var encoded = isBytes ? bytesToBase64(f.content) : strToBase64(f.content);
            return gh(repoPath("/git/blobs"), {
              method: "POST",
              body: JSON.stringify({ content: encoded, encoding: "base64" }),
            }).then(function (blob) {
              entries.push({ path: f.path, mode: "100644", type: "blob", sha: blob.sha });
            });
          });
        });

        return chain.then(function () {
          (deletes || []).forEach(function (p) {
            entries.push({ path: p, mode: "100644", type: "blob", sha: null });
          });
          return gh(repoPath("/git/trees"), {
            method: "POST",
            body: JSON.stringify({ base_tree: baseTree, tree: entries }),
          });
        });
      })
      .then(function (tree) {
        return gh(repoPath("/git/commits"), {
          method: "POST",
          body: JSON.stringify({
            message: message || "Admin: məzmun yeniləndi",
            tree: tree.sha,
            parents: [baseSha],
          }),
        });
      })
      .then(function (commit) {
        return gh(repoPath("/git/refs/heads/" + encodeURIComponent(cfg.branch)), {
          method: "PATCH",
          body: JSON.stringify({ sha: commit.sha, force: false }),
        });
      });
  }

  /* ---------------------------- yükləmə ---------------------------- */

  function loadAll() {
    return Promise.all([
      readJson(PATHS.videos, []),
      readJson(PATHS.categories, []),
      readJson(PATHS.tags, []),
    ]).then(function (res) {
      var videos = res[0].data;
      var cats = res[1].data;
      var tags = res[2].data;

      state.videos = Array.isArray(videos) ? videos : [];
      state.categories = Array.isArray(cats) ? cats : [];
      state.tags = Array.isArray(tags) ? tags : [];
      state.videoSha = res[0].sha;
      state.catSha = res[1].sha;
      state.tagsSha = res[2].sha;
      state.loaded = true;

      renderCategorySelects();
      renderVideoList();
      renderTagsEditor();
      renderStatus();
    });
  }

  function sortVideos(list) {
    return list.slice().sort(function (a, b) {
      var x = String(a.publishedAt || "");
      var y = String(b.publishedAt || "");
      if (x === y) return String(a.title || "").localeCompare(String(b.title || ""), "az");
      return x < y ? 1 : -1;
    });
  }

  /* ---------------------------- giriş / çıxış ---------------------------- */

  function saveCfg(remember) {
    try {
      if (remember) {
        localStorage.setItem(LS_CFG, JSON.stringify(cfg));
      } else {
        sessionStorage.setItem(LS_CFG, JSON.stringify(cfg));
        localStorage.removeItem(LS_CFG);
      }
    } catch (e) {
      /* private mode */
    }
  }

  function readCfg() {
    try {
      var raw = localStorage.getItem(LS_CFG) || sessionStorage.getItem(LS_CFG);
      if (!raw) return null;
      var v = JSON.parse(raw);
      if (v && v.owner && v.repo && v.token) return v;
    } catch (e) {
      /* keç */
    }
    return null;
  }

  function clearCfg() {
    try {
      localStorage.removeItem(LS_CFG);
      sessionStorage.removeItem(LS_CFG);
    } catch (e) {
      /* keç */
    }
  }

  function showLogin() {
    byId("login-view").hidden = false;
    byId("app-view").hidden = true;
  }

  function showApp() {
    byId("login-view").hidden = true;
    byId("app-view").hidden = false;
    byId("repo-badge").textContent = cfg.owner + "/" + cfg.repo;
    var link = byId("site-link");
    if (link) link.href = "../";
  }

  function connect(nextCfg, remember) {
    cfg = nextCfg;
    showApp();
    byId("conn-badge").hidden = false;
    byId("conn-badge").textContent = "GitHub bağlanır…";

    /* Tokeni yoxla + məlumatı yüklə */
    return gh(repoPath(""))
      .then(function (repo) {
        byId("conn-badge").textContent = "GitHub bağlıdır";
        byId("conn-badge").className = "badge badge-ok";
        byId("repo-badge").textContent = repo.full_name || cfg.owner + "/" + cfg.repo;
        cfg.defaultBranch = repo.default_branch || cfg.branch;
        saveCfg(remember);
        return loadAll();
      })
      .catch(function (err) {
        byId("conn-badge").textContent = "Bağlantı xətası";
        byId("conn-badge").className = "badge badge-bad";
        toast(err.message, "err");
        showLogin();
        setMsg("login-msg", err.message, "err");
        throw err;
      });
  }

  /* ------------------------------ tablar ------------------------------ */

  function activateTab(name) {
    $$(".tab").forEach(function (t) {
      t.classList.toggle("is-active", t.dataset.tab === name);
    });
    $$(".panel").forEach(function (p) {
      p.classList.toggle("is-active", p.id === "tab-" + name);
    });
    if (name === "list" && !state.loaded) {
      refresh().catch(function () {});
    }
  }

  $$(".tab").forEach(function (tab) {
    tab.addEventListener("click", function () { activateTab(tab.dataset.tab); });
  });

  /* --------------------------- kateqoriya UI --------------------------- */

  function catName(slug) {
    var c = state.categories.find(function (x) { return x.slug === slug; });
    return c ? c.name : slug;
  }

  function renderCategorySelects() {
    var opts = state.categories
      .map(function (c) {
        return '<option value="' + esc(c.slug) + '">' + esc(c.name) + "</option>";
      })
      .join("");

    var f = byId("f-category");
    var prev = f.value;
    f.innerHTML = opts || '<option value="">— kateqoriya yoxdur —</option>';
    if (prev) f.value = prev;

    byId("e-category").innerHTML = opts;

    renderCategoryEditor();
    renderTagDatalist();
  }

  function renderCategoryEditor() {
    byId("cat-editor").innerHTML = state.categories
      .map(function (c, i) {
        return (
          '<div class="row-card" data-idx="' + i + '">' +
          '<label>Ad <input class="c-name" value="' + esc(c.name) + '" data-slug="' + esc(c.slug || "") + '"></label>' +
          '<label>Slug <input class="c-slug" value="' + esc(c.slug || "") + '" placeholder="avtomatik" spellcheck="false"></label>' +
          '<label>Açıqlama <input class="c-desc" value="' + esc(c.description || "") + '"></label>' +
          '<button class="btn btn-danger c-del" type="button" title="Sil">Sil</button>' +
          "</div>"
        );
      })
      .join("");
  }

  /** Ekranda yazılmış (hələ saxlanmamış) dəyərləri state-ə köçürür.
      Beləliklə sətir silinəndə/əlavə olunanda yazılan məlumat itmir. */
  function syncCategoryEditor() {
    var rows = $$("#cat-editor .row-card");
    if (!rows.length) return;
    state.categories = rows.map(function (row) {
      return {
        name: row.querySelector(".c-name").value,
        slug: row.querySelector(".c-slug").value.trim().toLowerCase(),
        description: row.querySelector(".c-desc").value,
      };
    });
  }

  function renderTagDatalist() {
    byId("tag-list").innerHTML = state.tags
      .map(function (t) { return '<option value="' + esc(t) + '"></option>'; })
      .join("");
  }

  /* ---------------------------- video siyahısı ---------------------------- */

  function renderVideoList() {
    var list = byId("video-list");
    var q = String((byId("list-search") && byId("list-search").value) || "").trim().toLowerCase();

    byId("tab-count").textContent = String(state.videos.length);

    var items = sortVideos(state.videos);
    if (q) {
      items = items.filter(function (v) {
        return (
          String(v.title || "").toLowerCase().indexOf(q) !== -1 ||
          String(v.slug || "").toLowerCase().indexOf(q) !== -1 ||
          String(v.category || "").toLowerCase().indexOf(q) !== -1 ||
          (v.tags || []).join(" ").toLowerCase().indexOf(q) !== -1
        );
      });
    }

    if (!items.length) {
      list.innerHTML = state.videos.length
        ? '<p class="hint">Axtarışa uyğun video yoxdur.</p>'
        : '<p class="hint">Hələ video yoxdur. «Video yüklə» bölməsindən başlayın.</p>';
      return;
    }

    list.innerHTML = items
      .map(function (v) {
        var poster = v.posterSmall || v.poster || "";
        return (
          '<div class="v-row" data-slug="' + esc(v.slug) + '">' +
          '<a class="v-thumb" href="' + esc(siteUrl("/video/" + v.slug + "/")) + '" target="_blank" rel="noopener">' +
          (poster ? '<img src="' + esc(siteUrl(poster)) + '" alt="" loading="lazy">' : "") +
          "</a>" +
          '<span class="v-info">' +
          '<span class="v-title">' + esc(v.title) + "</span>" +
          '<span class="v-meta">' + esc(catName(v.category)) + " · " + esc(v.publishedAt || "—") +
          " · " + fmtDuration(v.durationSeconds) + " · " + esc(v.slug) + "</span>" +
          "</span>" +
          '<span class="v-actions">' +
          '<a class="btn btn-ghost" href="' + esc(siteUrl("/video/" + v.slug + "/")) + '" target="_blank" rel="noopener">Bax</a>' +
          '<button class="btn btn-ghost v-edit" type="button">Redaktə</button>' +
          '<button class="btn btn-danger v-del" type="button">Sil</button>' +
          "</span>" +
          "</div>"
        );
      })
      .join("");
  }

  /* ------------------------------ vəziyyət ------------------------------ */

  function renderStatus() {
    var dl = byId("status-list");
    if (!dl) return;
    var rows = [
      ["Repo", cfg.owner + "/" + cfg.repo],
      ["Branç", cfg.branch],
      ["Token", cfg.token ? "••••" + cfg.token.slice(-4) : "—"],
      ["Video sayı", state.videos.length],
      ["Kateqoriya", state.categories.length],
      ["Teq", state.tags.length],
    ];
    dl.innerHTML = rows
      .map(function (r) {
        return "<dt>" + esc(r[0]) + "</dt><dd>" + esc(String(r[1])) + "</dd>";
      })
      .join("");
  }

  /* ------------------------------ yükləmə ------------------------------ */

  var chosenFile = null;
  var chosenThumb = null;
  var previewUrl = null;

  function resetUploadForm() {
    byId("upload-form").reset();
    chosenFile = null;
    chosenThumb = null;
    byId("video-input").value = "";
    byId("file-name").textContent = "";
    byId("preview-wrap").hidden = true;
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      previewUrl = null;
    }
    byId("f-date").value = today();
    byId("progress-wrap").hidden = true;
    setProgress(0, "");
    setMsg("upload-msg", "");
  }

  function setProgress(pct, label) {
    byId("progress-fill").style.width = Math.max(0, Math.min(100, pct)) + "%";
    byId("progress-pct").textContent = Math.round(pct) + "%";
    byId("progress-label").textContent = label || "";
  }

  function setVideoFile(file) {
    if (!file) return;
    if (file.type && !/^video\//i.test(file.type) && !/\.(mp4|m4v|mov|webm|mkv)$/i.test(file.name)) {
      setMsg("upload-msg", "Bu video faylı deyil: " + file.name, "err");
      return;
    }

    chosenFile = file;
    byId("file-name").textContent = file.name + " · " + fmtSize(file.size);

    if (file.size > MAX_BYTES) {
      setMsg("upload-msg", "Fayl çox böyükdür (" + fmtSize(file.size) + "). Maksimum " + MAX_MB + " MB.", "err");
    } else {
      setMsg("upload-msg", "");
    }

    if (!byId("f-title").value.trim()) {
      var base = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
      byId("f-title").value = base;
      byId("f-slug").value = slugify(base);
    }

    /* Lokal önizləmə + müddət */
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(file);
    var pv = byId("preview-video");
    pv.src = previewUrl;
    byId("preview-wrap").hidden = false;
    byId("preview-meta").textContent = fmtSize(file.size);

    pv.onloadedmetadata = function () {
      var parts = [fmtSize(file.size)];
      if (isFinite(pv.duration) && pv.duration > 0) {
        parts.push(fmtDuration(pv.duration));
        parts.push(pv.videoWidth + "×" + pv.videoHeight);
      }
      byId("preview-meta").textContent = parts.join(" · ");
    };
  }

  /* Poster: videonun kadrından canvas ilə çıxarılır → 768px + 480px JPEG */
  function canvasJpeg(source, sw, sh, targetWidth) {
    var scale = Math.min(1, targetWidth / (sw || targetWidth));
    var w = Math.max(2, Math.round((sw || targetWidth) * scale));
    var h = Math.max(2, Math.round((sh || (targetWidth * 9) / 16) * scale));

    var canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d").drawImage(source, 0, 0, w, h);

    return new Promise(function (resolve) {
      canvas.toBlob(function (blob) {
        if (!blob) return resolve(null);
        blob.arrayBuffer().then(
          function (buf) { resolve(new Uint8Array(buf)); },
          function () { resolve(null); }
        );
      }, "image/jpeg", 0.84);
    });
  }

  function grabPoster(file) {
    return new Promise(function (resolve) {
      var url = URL.createObjectURL(file);
      var v = document.createElement("video");
      v.preload = "auto";
      v.muted = true;
      v.playsInline = true;
      v.src = url;

      var done = false;
      var timer = null;

      function finish(result) {
        if (done) return;
        done = true;
        if (timer) window.clearTimeout(timer);
        URL.revokeObjectURL(url);
        resolve(result);
      }

      timer = window.setTimeout(function () { finish(null); }, 10000);

      function capture() {
        try {
          var sw = v.videoWidth || 768;
          var sh = v.videoHeight || 432;
          Promise.all([
            canvasJpeg(v, sw, sh, Math.min(768, sw)),
            canvasJpeg(v, sw, sh, Math.min(480, sw)),
          ]).then(function (out) {
            finish({ big: out[0], small: out[1], width: sw, height: sh });
          }, function () { finish(null); });
        } catch (e) {
          finish(null);
        }
      }

      v.onloadedmetadata = function () {
        try {
          var t = (v.duration || 1) / 2;
          v.currentTime = Math.min(1, Math.max(0, isFinite(t) ? t : 0.2));
        } catch (e) {
          capture();
        }
      };
      v.onseeked = capture;
      v.onerror = function () { finish(null); };
      /* ons eeked gəlməzsə ehtiyat */
      v.oncanplay = function () { window.setTimeout(capture, 400); };
    });
  }

  function readImageAsPoster(file) {
    return new Promise(function (resolve) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var sw = img.naturalWidth || 768;
        var sh = img.naturalHeight || 432;
        Promise.all([
          canvasJpeg(img, sw, sh, Math.min(768, sw)),
          canvasJpeg(img, sw, sh, Math.min(480, sw)),
        ]).then(function (out) {
          URL.revokeObjectURL(url);
          resolve({ big: out[0], small: out[1], width: sw, height: sh });
        }, function () {
          URL.revokeObjectURL(url);
          resolve(null);
        });
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
  }

  function uniqueSlug(base, takenSet) {
    if (!base) base = "video";
    var slug = base;
    var n = 2;
    while (takenSet.has(slug)) {
      slug = base + "-" + n++;
    }
    return slug;
  }

  function uploadVideo(event) {
    event.preventDefault();
    if (state.busy) return;

    if (!chosenFile) return setMsg("upload-msg", "Əvvəlcə video faylı seçin.", "err");
    if (chosenFile.size > MAX_BYTES) {
      return setMsg("upload-msg", "Fayl çox böyükdür. Maksimum " + MAX_MB + " MB.", "err");
    }
    var title = byId("f-title").value.trim();
    if (!title) return setMsg("upload-msg", "Video adı mütləqdir.", "err");

    var category = byId("f-category").value;
    if (!category) return setMsg("upload-msg", "Əvvəlcə kateqoriya yaradın.", "err");

    var btn = byId("upload-btn");
    state.busy = true;
    btn.disabled = true;
    byId("progress-wrap").hidden = false;
    setProgress(4, "Poster hazırlanır…");
    setMsg("upload-msg", "");

    var thumbFile = byId("f-thumb").files && byId("f-thumb").files[0];
    var posterJob = thumbFile ? readImageAsPoster(thumbFile) : grabPoster(chosenFile);

    posterJob
      .then(function (poster) {
        setProgress(12, "Video oxunur…");
        return chosenFile.arrayBuffer().then(function (buf) {
          return { poster: poster, bytes: new Uint8Array(buf) };
        });
      })
      .then(function (bundle) {
        setProgress(30, "Fayllar hazırlanır…");

        /* 1) Mövcud slug-ları yoxla (toqquşma olmasın) */
        return readJson(PATHS.videos, []).then(function (fresh) {
          var current = Array.isArray(fresh.data) ? fresh.data : state.videos;
          var taken = new Set(current.map(function (v) { return v.slug; }));

          var desired = slugify(byId("f-slug").value || title);
          var slug = uniqueSlug(desired || slugify(title), taken);

          var posterFile = "images/" + slug + ".jpg";
          var posterSmall = "images/" + slug + "-480.jpg";

          var pv = byId("preview-video");
          var dur = Math.round(Number(pv.duration) || 0);
          var vw = Number(pv.videoWidth) || 0;
          var vh = Number(pv.videoHeight) || 0;

          var rec = {
            slug: slug,
            title: title,
            description: byId("f-description").value.trim(),
            category: category,
            tags: parseTags(byId("f-tags").value),
            video: "/videos/" + slug + ".mp4",
            preview: "",
            poster: "/" + posterFile,
            posterSmall: "/" + posterSmall,
            durationSeconds: dur,
            width: vw,
            height: vh,
            publishedAt: byId("f-date").value || today(),
            credit: byId("f-credit").value.trim(),
          };

          var files = [{ path: "videos/" + slug + ".mp4", content: bundle.bytes }];

          /* Poster (768px) + kiçik versiya (480px) — brauzerdə canvas ilə hazırlanır */
          if (bundle.poster && bundle.poster.big) {
            files.push({ path: posterFile, content: bundle.poster.big });
            rec.width = vw || bundle.poster.width;
            rec.height = vh || bundle.poster.height;
            if (bundle.poster.small) {
              files.push({ path: posterSmall, content: bundle.poster.small });
            }
          } else {
            /* Poster hazırlana bilmədisə — köhnə görünüş üçün poster yolu boş qalsın */
            rec.poster = "";
            rec.posterSmall = "";
          }

          var next = [rec].concat(current);

          setProgress(55, "GitHub-a yazılır (video göndərilir)…");

          return commitFiles(
            files.concat([
              {
                path: PATHS.videos,
                content: JSON.stringify(next, null, 2) + "\n",
              },
            ]),
            [],
            "Admin: yeni video — " + title
          ).then(function () {
            state.videos = next;
            state.videoSha = null;
            return rec;
          });
        });
      })
      .then(function (rec) {
        setProgress(100, "Tamamlandı");
        setMsg("upload-msg", "Video dərc olundu: " + rec.title, "ok");
        toast("Yükləndi — sayt ~1 dəqiqəyə yenilənəcək", "ok");
        renderVideoList();
        renderStatus();
        window.setTimeout(function () {
          resetUploadForm();
        }, 1600);
        return refresh();
      })
      .catch(function (err) {
        setProgress(0, "");
        byId("progress-wrap").hidden = true;
        setMsg("upload-msg", err.message || "Yükləmə alınmadı", "err");
        toast(err.message || "Yükləmə alınmadı", "err");
      })
      .then(function () {
        state.busy = false;
        btn.disabled = false;
      });
  }

  /* ------------------------------- refresh ------------------------------- */

  function refresh() {
    if (!cfg.token) return Promise.resolve();
    return readJson(PATHS.videos, []).then(function (v) {
      state.videos = Array.isArray(v.data) ? v.data : [];
      state.videoSha = v.sha;
      return readJson(PATHS.categories, []);
    }).then(function (c) {
      state.categories = Array.isArray(c.data) ? c.data : [];
      state.catSha = c.sha;
      return readJson(PATHS.tags, []);
    }).then(function (t) {
      state.tags = Array.isArray(t.data) ? t.data : [];
      state.tagsSha = t.sha;
      state.loaded = true;
      renderCategorySelects();
      renderVideoList();
      renderTagsEditor();
      renderStatus();
    }).catch(function (err) {
      toast(err.message, "err");
      throw err;
    });
  }

  function renderTagsEditor() {
    byId("tags-editor").value = state.tags.join("\n");
  }

  /* ------------------------------ redaktə ------------------------------ */

  var modal = byId("edit-modal");

  function openEdit(slug) {
    var v = state.videos.find(function (x) { return x.slug === slug; });
    if (!v) return;

    byId("e-slug").value = v.slug;
    byId("e-title").value = v.title || "";
    byId("e-description").value = v.description || "";
    byId("e-category").value = v.category || "";
    byId("e-date").value = v.publishedAt || "";
    byId("e-tags").value = (v.tags || []).join(", ");
    byId("e-credit").value = v.credit || "";
    setMsg("edit-msg", "");
    modal.hidden = false;
    byId("e-title").focus();
  }

  function saveEdit(event) {
    event.preventDefault();
    var slug = byId("e-slug").value;
    var idx = state.videos.findIndex(function (x) { return x.slug === slug; });
    if (idx === -1) return setMsg("edit-msg", "Video tapılmadı.", "err");

    var title = byId("e-title").value.trim();
    if (!title) return setMsg("edit-msg", "Ad boş ola bilməz.", "err");

    var next = state.videos.slice();
    next[idx] = Object.assign({}, next[idx], {
      title: title,
      description: byId("e-description").value.trim(),
      category: byId("e-category").value,
      publishedAt: byId("e-date").value || next[idx].publishedAt,
      tags: parseTags(byId("e-tags").value),
      credit: byId("e-credit").value.trim(),
    });

    var btn = byId("edit-save");
    btn.disabled = true;
    setMsg("edit-msg", "Saxlanılır…");

    commitFiles(
      [{ path: PATHS.videos, content: JSON.stringify(next, null, 2) + "\n" }],
      [],
      "Admin: video redaktə — " + title
    )
      .then(function () {
        state.videos = next;
        modal.hidden = true;
        renderVideoList();
        toast("Redaktə yadda saxlanıldı", "ok");
      })
      .catch(function (err) {
        setMsg("edit-msg", err.message, "err");
      })
      .then(function () {
        btn.disabled = false;
      });
  }

  /* ------------------------------- silmə ------------------------------- */

  function deleteVideo(slug) {
    var v = state.videos.find(function (x) { return x.slug === slug; });
    var title = v ? v.title : slug;

    return new Promise(function (resolve) {
      confirmBox(
        '«' + title + '» silinsin?\n\nVideo faylı, poster və qeyd silinəcək.',
        function (yes) { resolve(yes); }
      );
    }).then(function (ok) {
      if (!ok) return;

      var next = state.videos.filter(function (x) { return x.slug !== slug; });

      var deletes = [
        "videos/" + slug + ".mp4",
        "videos/" + slug + ".webm",
        "videos/previews/" + slug + "-preview.mp4",
        "images/" + slug + ".jpg",
        "images/" + slug + ".webp",
        "images/" + slug + "-480.jpg",
        "images/" + slug + "-480.webp",
      ];

      return commitFiles(
        [{ path: PATHS.videos, content: JSON.stringify(next, null, 2) + "\n" }],
        deletes,
        "Admin: video silindi — " + title
      ).then(function () {
        state.videos = next;
        renderVideoList();
        renderStatus();
        toast("Silindi", "ok");
      });
    }).catch(function (err) {
      toast(err.message, "err");
    });
  }

  /* ----------------------------- təsdiq modalı ----------------------------- */

  function confirmBox(text, cb) {
    var m = byId("confirm-modal");
    byId("confirm-text").textContent = text;
    m.hidden = false;

    function close(result) {
      m.hidden = true;
      byId("confirm-yes").removeEventListener("click", yes);
      byId("confirm-no").removeEventListener("click", no);
      m.removeEventListener("click", backdrop);
      document.removeEventListener("keydown", escHandler);
      cb(result);
    }
    function yes() { close(true); }
    function no() { close(false); }
    function backdrop(e) { if (e.target === m) close(false); }
    function escHandler(e) { if (e.key === "Escape") close(false); }

    byId("confirm-yes").addEventListener("click", yes);
    byId("confirm-no").addEventListener("click", no);
    m.addEventListener("click", backdrop);
    document.addEventListener("keydown", escHandler);
    byId("confirm-yes").focus();
  }

  /* --------------------------- kateqoriyalar --------------------------- */

  function addCategory() {
    syncCategoryEditor();
    state.categories.push({ slug: "", name: "", description: "" });
    renderCategoryEditor();
    var rows = $$("#cat-editor .row-card");
    var last = rows[rows.length - 1];
    if (last) last.querySelector(".c-name").focus();
  }

  function saveCategories() {
    var rows = $$("#cat-editor .row-card");
    var list = [];
    var seen = new Set();

    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var name = row.querySelector(".c-name").value.trim();
      var rawSlug = row.querySelector(".c-slug").value.trim().toLowerCase();
      var desc = row.querySelector(".c-desc").value.trim();

      if (!name) {
        return setMsg("cat-msg", "Hər kateqoriyanın adı olmalıdır.", "err");
      }

      var slug = rawSlug || slugify(name);
      if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
        return setMsg("cat-msg", "Slug yalnız a-z, 0-9 və defis ola bilər: «" + (slug || name) + "»", "err");
      }
      if (seen.has(slug)) {
        return setMsg("cat-msg", "Təkrarlanan slug: " + slug, "err");
      }
      seen.add(slug);
      list.push({ slug: slug, name: name, description: desc });
    }

    if (!list.length) return setMsg("cat-msg", "Ən azı bir kateqoriya lazımdır.", "err");

    /* Heç bir video itməsin */
    var orphan = state.videos.filter(function (v) { return !seen.has(v.category); });
    if (orphan.length) {
      var cats = Array.from(new Set(orphan.map(function (v) { return v.category; }))).join(", ");
      return setMsg(
        "cat-msg",
        "Bu kateqoriyalarda video var, silmək olmaz: " + cats +
          " (" + orphan.length + " video). Əvvəlcə həmin videoları başqa kateqoriyaya keçirin.",
        "err"
      );
    }

    var btn = byId("cat-save");
    btn.disabled = true;
    setMsg("cat-msg", "Saxlanılır…");

    commitFiles(
      [{ path: PATHS.categories, content: JSON.stringify(list, null, 2) + "\n" }],
      [],
      "Admin: kateqoriyalar yeniləndi"
    )
      .then(function () {
        state.categories = list;
        renderCategorySelects();
        renderVideoList();
        setMsg("cat-msg", "Saxlanıldı.", "ok");
        toast("Kateqoriyalar yeniləndi", "ok");
      })
      .catch(function (err) {
        setMsg("cat-msg", err.message, "err");
      })
      .then(function () {
        btn.disabled = false;
      });
  }

  /* ------------------------------- teqlər ------------------------------- */

  function saveTags() {
    var list = byId("tags-editor").value
      .split("\n")
      .map(function (s) { return s.trim(); })
      .filter(Boolean);

    var unique = [];
    var seen = new Set();
    list.forEach(function (t) {
      if (!seen.has(t)) {
        seen.add(t);
        unique.push(t);
      }
    });

    var btn = byId("tags-save");
    btn.disabled = true;
    setMsg("tags-msg", "Saxlanılır…");

    commitFiles(
      [{ path: PATHS.tags, content: JSON.stringify(unique, null, 2) + "\n" }],
      [],
      "Admin: teqlər yeniləndi"
    )
      .then(function () {
        state.tags = unique;
        renderTagsEditor();
        renderTagDatalist();
        renderStatus();
        setMsg("tags-msg", "Saxlanıldı.", "ok");
        toast("Teqlər yeniləndi", "ok");
      })
      .catch(function (err) {
        setMsg("tags-msg", err.message, "err");
      })
      .then(function () {
        btn.disabled = false;
      });
  }

  /* ------------------------------ hadisələr ------------------------------ */

  function bind() {
    /* --- giriş --- */
    byId("login-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var owner = byId("l-owner").value.trim();
      var repo = byId("l-repo").value.trim();
      var branch = byId("l-branch").value.trim() || "main";
      var token = byId("l-token").value.trim();

      if (!owner || !repo || !token) {
        return setMsg("login-msg", "Repo sahibi, repo adı və token mütləqdir.", "err");
      }

      var btn = byId("login-btn");
      btn.disabled = true;
      setMsg("login-msg", "Yoxlanılır…");
      byId("login-view").hidden = true;

      connect({ owner: owner, repo: repo, branch: branch, token: token }, byId("l-remember").checked)
        .then(function () {
          setMsg("login-msg", "");
          byId("l-token").value = "";
        })
        .catch(function () {
          /* connect() artıq mesajı göstərdi */
        })
        .then(function () {
          btn.disabled = false;
        });
    });

    byId("logout-btn").addEventListener("click", function () {
      clearCfg();
      cfg = { owner: "", repo: "", branch: "main", token: "" };
      state.loaded = false;
      state.videos = [];
      byId("conn-badge").hidden = true;
      showLogin();
      byId("l-token").value = "";
      setMsg("login-msg", "Çıxış edildi.", "ok");
    });

    /* --- dropzone --- */
    var drop = byId("drop");
    var input = byId("video-input");

    byId("pick-btn").addEventListener("click", function (e) {
      e.stopPropagation();
      input.click();
    });
    drop.addEventListener("click", function (e) {
      if (e.target === drop || e.target.closest(".drop-title,.drop-sub,.drop-ic")) input.click();
    });
    drop.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        input.click();
      }
    });
    input.addEventListener("change", function () {
      if (input.files && input.files[0]) setVideoFile(input.files[0]);
    });

    ["dragenter", "dragover"].forEach(function (ev) {
      drop.addEventListener(ev, function (e) {
        e.preventDefault();
        e.stopPropagation();
        drop.classList.add("is-over");
      });
    });
    ["dragleave", "dragend"].forEach(function (ev) {
      drop.addEventListener(ev, function (e) {
        e.preventDefault();
        if (e.target === drop) drop.classList.remove("is-over");
      });
    });
    drop.addEventListener("drop", function (e) {
      e.preventDefault();
      e.stopPropagation();
      drop.classList.remove("is-over");
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) setVideoFile(f);
    });
    /* Səhifəyə video atılması brauzerdə səhifəni açmasın */
    ["dragover", "drop"].forEach(function (ev) {
      document.addEventListener(ev, function (e) {
        if (!drop.contains(e.target)) e.preventDefault();
      });
    });

    /* Başlıq dəyişəndə slug avtomatik (yalnız boşdursa) */
    byId("f-title").addEventListener("input", function () {
      var slugEl = byId("f-slug");
      if (!slugEl.dataset.manual) slugEl.value = slugify(this.value);
    });
    byId("f-slug").addEventListener("input", function () {
      this.dataset.manual = this.value ? "1" : "";
    });

    byId("reset-btn").addEventListener("click", resetUploadForm);
    byId("upload-form").addEventListener("submit", uploadVideo);

    /* --- siyahı --- */
    byId("reload-btn").addEventListener("click", function () {
      var btn = byId("reload-btn");
      btn.disabled = true;
      refresh()
        .then(function () { toast("Yeniləndi", "ok"); })
        .catch(function () {})
        .then(function () { btn.disabled = false; });
    });

    byId("list-search").addEventListener("input", renderVideoList);

    byId("video-list").addEventListener("click", function (e) {
      var row = e.target.closest(".v-row");
      if (!row) return;
      var slug = row.dataset.slug;

      if (e.target.classList.contains("v-edit")) return openEdit(slug);
      if (e.target.classList.contains("v-del")) return deleteVideo(slug);
    });

    /* --- redaktə modalı --- */
    byId("edit-cancel").addEventListener("click", function () { modal.hidden = true; });
    modal.addEventListener("click", function (e) {
      if (e.target === modal) modal.hidden = true;
    });
    byId("edit-form").addEventListener("submit", saveEdit);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !modal.hidden) modal.hidden = true;
    });

    /* --- kateqoriyalar --- */
    byId("cat-add").addEventListener("click", addCategory);
    byId("cat-save").addEventListener("click", saveCategories);
    byId("cat-editor").addEventListener("click", function (e) {
      if (!e.target.classList.contains("c-del")) return;
      syncCategoryEditor();
      var row = e.target.closest(".row-card");
      state.categories.splice(Number(row.dataset.idx), 1);
      renderCategoryEditor();
    });

    /* --- teqlər --- */
    byId("tags-save").addEventListener("click", saveTags);

    /* --- parametrlər --- */
    byId("settings-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var owner = byId("s-owner").value.trim();
      var repo = byId("s-repo").value.trim();
      var branch = byId("s-branch").value.trim() || "main";
      var token = byId("s-token").value.trim() || cfg.token;

      if (!owner || !repo || !token) {
        return setMsg("settings-msg", "Bütün sahələr doldurulmalıdır.", "err");
      }

      var btn = this.querySelector('button[type="submit"]');
      btn.disabled = true;
      setMsg("settings-msg", "Yoxlanılır…");

      cfg = { owner: owner, repo: repo, branch: branch, token: token };
      gh(repoPath(""))
        .then(function (repoInfo) {
          saveCfg(true);
          byId("repo-badge").textContent = repoInfo.full_name || owner + "/" + repo;
          byId("s-token").value = "";
          setMsg("settings-msg", "Saxlanıldı və yoxlandı.", "ok");
          toast("Parametrlər yeniləndi", "ok");
          return refresh();
        })
        .catch(function (err) {
          setMsg("settings-msg", err.message, "err");
        })
        .then(function () {
          btn.disabled = false;
        });
    });

    byId("settings-clear").addEventListener("click", function () {
      clearCfg();
      cfg.token = "";
      byId("s-token").value = "";
      showLogin();
      setMsg("login-msg", "Token silindi. Yenidən daxil olun.", "ok");
    });
  }

  function fillSettings() {
    byId("s-owner").value = cfg.owner;
    byId("s-repo").value = cfg.repo;
    byId("s-branch").value = cfg.branch;
    byId("s-token").value = "";
  }

  /* ------------------------------ başlanğıc ------------------------------ */

  function boot() {
    byId("f-date").value = today();
    bind();

    var saved = readCfg();
    if (saved) {
      cfg = Object.assign({}, saved);
      byId("l-owner").value = cfg.owner;
      byId("l-repo").value = cfg.repo;
      byId("l-branch").value = cfg.branch;

      /* Sessiyanı səssiz bərpa et */
      showApp();
      byId("repo-badge").textContent = cfg.owner + "/" + cfg.repo;
      byId("site-link").href = "../";
      byId("conn-badge").hidden = false;
      byId("conn-badge").textContent = "Yüklənir…";

      gh(repoPath(""))
        .then(function (repo) {
          byId("conn-badge").textContent = "GitHub bağlıdır";
          byId("conn-badge").className = "badge badge-ok";
          byId("repo-badge").textContent = repo.full_name || cfg.owner + "/" + cfg.repo;
          fillSettings();
          return loadAll();
        })
        .catch(function (err) {
          byId("conn-badge").hidden = true;
          showLogin();
          setMsg("login-msg", "Sessiya bərpa olunmadı: " + err.message, "err");
        });
    } else {
      showLogin();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
