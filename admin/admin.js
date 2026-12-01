/* Admin paneli — frontend məntiqi
   GitHub token bu faylda YOXDUR: bütün GitHub əməliyyatları serverdədir. */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var state = { videos: [], categories: [], tags: [], storage: "local", maxMb: 95 };

  /* ------------------------------ köməkçilər ------------------------------ */

  function toast(msg, kind) {
    var host = $("toast-host");
    var el = document.createElement("div");
    el.className = "toast " + (kind || "");
    el.textContent = msg;
    host.appendChild(el);
    setTimeout(function () {
      el.style.opacity = "0";
      setTimeout(function () { el.remove(); }, 220);
    }, 3000);
  }

  function setMsg(id, text, kind) {
    var el = $(id);
    if (!el) return;
    el.textContent = text || "";
    el.className = "msg" + (kind ? " " + kind : "");
  }

  function api(path, opts) {
    opts = opts || {};
    opts.credentials = "same-origin";
    opts.headers = opts.headers || {};
    if (opts.body && typeof opts.body === "string") {
      opts.headers["Content-Type"] = "application/json";
    }
    return fetch(path, opts).then(
      function (res) {
        return res.text().then(function (text) {
          var data = {};
          try { data = text ? JSON.parse(text) : {}; } catch (e) { data = { error: text }; }

          /* Server yoxdursa (statik host) HTML cavab qaytarır → aydın mesaj */
          if (!data || typeof data !== "object" || Array.isArray(data)) {
            data = { error: "Server cavabı oxunmadı (" + res.status + ")" };
          }

          if (res.status === 401) {
            showLogin();
            throw new Error(data.error || "Giriş tələb olunur");
          }
          if (res.status === 404) {
            throw new Error("Server tərəfi aktiv deyil (API tapılmadı).");
          }
          if (!res.ok) throw new Error(data.error || "Xəta (" + res.status + ")");
          return data;
        });
      },
      function () {
        throw new Error("Serverə qoşulmaq mümkün olmadı — şəbəkəni yoxlayın.");
      }
    );
  }

  /* ------------------------------ görünüş ------------------------------ */

  function showLogin() {
    $("login-view").hidden = false;
    $("app-view").hidden = true;
  }

  function showApp() {
    $("login-view").hidden = true;
    $("app-view").hidden = false;
    boot();
  }

  /* ------------------------------ giriş ------------------------------ */

  $("login-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var btn = $("login-btn");
    btn.disabled = true;
    setMsg("login-msg", "");

    api("/api/admin/login", {
      method: "POST",
      body: JSON.stringify({ password: $("password").value }),
    })
      .then(function () {
        $("password").value = "";
        showApp();
      })
      .catch(function (err) {
        setMsg("login-msg", err.message, "err");
      })
      .finally(function () {
        btn.disabled = false;
      });
  });

  $("logout-btn").addEventListener("click", function () {
    api("/api/admin/logout", { method: "POST" }).finally(showLogin);
  });

  /* ------------------------------ tablar ------------------------------ */

  var tabs = document.querySelectorAll(".tab");
  Array.prototype.forEach.call(tabs, function (tab) {
    tab.addEventListener("click", function () {
      Array.prototype.forEach.call(tabs, function (t) {
        t.classList.toggle("is-active", t === tab);
        $("tab-" + t.dataset.tab).classList.toggle("is-active", t === tab);
      });
    });
  });

  /* ------------------------------ kategoriya seçimi ------------------------------ */

  function fillCategorySelects() {
    /* Mövcud kateqoriya seçimi itməsin deyə əvvəlki dəyəri saxlayırıq */
    var prevForm = $("f-category").value;

    var opts = state.categories
      .map(function (c) {
        return '<option value="' + esc(c.slug) + '">' + esc(c.name) + "</option>";
      })
      .join("");
    $("f-category").innerHTML = opts;
    $("e-category").innerHTML = opts;
    if (prevForm) $("f-category").value = prevForm;

    var editor = $("cat-editor");
    editor.innerHTML = state.categories
      .map(function (c, i) {
        return (
          '<div class="row-card" data-idx="' + i + '">' +
          '<label>Ad <input class="c-name" value="' + esc(c.name) + '" data-slug="' + esc(c.slug || "") + '"></label>' +
          '<label>Açıqlama <input class="c-desc" value="' + esc(c.description || "") + '"></label>' +
          '<button class="btn btn-danger c-del" type="button">Sil</button>' +
          "</div>"
        );
      })
      .join("");
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /* ------------------------------ məlumat yükləmə ------------------------------ */

  function loadVideos() {
    return api("/api/admin/videos").then(function (data) {
      state.videos = data.videos || [];
      state.categories = data.categories || [];
      state.storage = data.storage;
      $("storage-badge").textContent =
        data.storage === "github" ? "GitHub-a yazılır" : "Lokal rejim";
      fillCategorySelects();
      renderVideos();
    });
  }

  function loadTags() {
    return api("/api/admin/tags").then(function (data) {
      state.tags = data.tags || [];
      $("tags-editor").value = state.tags.join("\n");
    });
  }

  function renderVideos() {
    var list = $("video-list");
    if (!state.videos.length) {
      list.innerHTML = '<p class="hint">Hələ video yoxdur.</p>';
      return;
    }

    list.innerHTML = state.videos
      .map(function (v) {
        var poster = v.posterSmall || v.poster || "";
        return (
          '<div class="v-row" data-slug="' + esc(v.slug) + '">' +
          '<span class="v-thumb">' +
          (poster ? '<img src="' + esc(poster) + '?t=' + Date.now() + '" alt="">' : "") +
          "</span>" +
          '<span class="v-info">' +
          '<span class="v-title">' + esc(v.title) + "</span>" +
          '<span class="v-meta">' + esc(v.category) + " · " + esc(v.publishedAt) +
          " · " + (v.durationSeconds || 0) + " san</span>" +
          "</span>" +
          '<span class="v-actions">' +
          '<a class="btn btn-ghost" href="/video/' + esc(v.slug) + '/" target="_blank" rel="noopener">Bax</a>' +
          '<button class="btn btn-ghost v-edit" type="button">Redaktə</button>' +
          '<button class="btn btn-danger v-del" type="button">Sil</button>' +
          "</span>" +
          "</div>"
        );
      })
      .join("");
  }

  function boot() {
    api("/api/admin/status").then(function (s) {
      state.maxMb = s.maxUploadMb || 95;
      $("max-mb").textContent = state.maxMb;
      $("storage-badge").textContent =
        s.storage === "github" ? "GitHub-a yazılır" : "Lokal rejim";
      if (!s.connected && s.error) {
        toast("GitHub bağlantısı yoxdur: " + s.error, "err");
      }
      if (s.ffmpeg === false) {
        toast("Serverdə ffmpeg yoxdur — video emalı mümkün deyil", "err");
      }
    }).catch(function () {});

    loadVideos().catch(function (err) { toast(err.message, "err"); });
    loadTags().catch(function () {});
  }

  /* ------------------------------ yükləmə ------------------------------ */

  var drop = $("drop");
  var videoInput = $("video-input");
  var chosenFile = null;

  $("pick-btn").addEventListener("click", function () { videoInput.click(); });

  drop.addEventListener("click", function (e) {
    if (e.target === drop || e.target.classList.contains("drop-title") || e.target.classList.contains("drop-sub")) {
      videoInput.click();
    }
  });

  ["dragenter", "dragover"].forEach(function (ev) {
    drop.addEventListener(ev, function (e) {
      e.preventDefault();
      drop.classList.add("is-over");
    });
  });

  ["dragleave", "drop"].forEach(function (ev) {
    drop.addEventListener(ev, function (e) {
      e.preventDefault();
      drop.classList.remove("is-over");
    });
  });

  drop.addEventListener("drop", function (e) {
    var file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) setFile(file);
  });

  videoInput.addEventListener("change", function () {
    if (videoInput.files && videoInput.files[0]) setFile(videoInput.files[0]);
  });

  function setFile(file) {
    chosenFile = file;
    $("file-name").textContent = file.name + " · " + (file.size / 1048576).toFixed(1) + " MB";

    if (file.size > state.maxMb * 1048576) {
      setMsg("upload-msg", "Fayl çox böyükdür (maks. " + state.maxMb + " MB)", "err");
    } else {
      setMsg("upload-msg", "");
    }

    if (!$("f-title").value) {
      $("f-title").value = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
    }
  }

  $("f-date").value = new Date().toISOString().slice(0, 10);

  $("reset-btn").addEventListener("click", function () {
    $("upload-form").reset();
    chosenFile = null;
    videoInput.value = "";
    $("file-name").textContent = "";
    $("f-date").value = new Date().toISOString().slice(0, 10);
    $("progress-wrap").hidden = true;
    setMsg("upload-msg", "");
  });

  $("upload-form").addEventListener("submit", function (e) {
    e.preventDefault();

    if (!chosenFile) {
      setMsg("upload-msg", "Əvvəlcə video faylı seçin", "err");
      return;
    }
    if (chosenFile.size > state.maxMb * 1048576) {
      setMsg("upload-msg", "Fayl çox böyükdür (maks. " + state.maxMb + " MB)", "err");
      return;
    }
    if (!$("f-title").value.trim()) {
      setMsg("upload-msg", "Video adı mütləqdir", "err");
      return;
    }

    var fd = new FormData();
    fd.append("video", chosenFile);
    fd.append("title", $("f-title").value.trim());
    fd.append("category", $("f-category").value);
    fd.append("description", $("f-description").value.trim());
    fd.append("tags", $("f-tags").value.trim());
    fd.append("publishedAt", $("f-date").value || new Date().toISOString().slice(0, 10));
    fd.append("credit", $("f-credit").value.trim());
    var thumb = $("f-thumb").files && $("f-thumb").files[0];
    if (thumb) fd.append("thumbnail", thumb);

    var btn = $("upload-btn");
    btn.disabled = true;
    $("progress-wrap").hidden = false;
    setProgress(0, "Yüklənir…");
    setMsg("upload-msg", "");

    var xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/admin/videos");
    xhr.withCredentials = true;

    xhr.upload.onprogress = function (ev) {
      if (!ev.lengthComputable) return;
      var pct = Math.round((ev.loaded / ev.total) * 85);
      setProgress(pct, "Yüklənir… " + (ev.loaded / 1048576).toFixed(1) + " MB");
    };

    xhr.upload.onload = function () {
      setProgress(88, "Serverdə emal olunur (ffmpeg)…");
    };

    xhr.onload = function () {
      btn.disabled = false;
      var data = {};
      try { data = JSON.parse(xhr.responseText || "{}"); } catch (e2) { data = {}; }

      if (xhr.status === 200 && data.ok) {
        setProgress(100, "Tamamlandı");
        setMsg("upload-msg", "Video dərc olundu: " + data.video.title, "ok");
        toast("Video yükləndi", "ok");
        $("upload-form").reset();
        chosenFile = null;
        videoInput.value = "";
        $("file-name").textContent = "";
        $("f-date").value = new Date().toISOString().slice(0, 10);
        setTimeout(function () { $("progress-wrap").hidden = true; }, 1800);
        loadVideos();
        loadTags();
      } else {
        setProgress(0, "");
        $("progress-wrap").hidden = true;
        var msg = data.error || "Yükləmə alınmadı (" + xhr.status + ")";
        setMsg("upload-msg", msg, "err");
        toast(msg, "err");
      }
    };

    xhr.onerror = function () {
      btn.disabled = false;
      $("progress-wrap").hidden = true;
      setMsg("upload-msg", "Şəbəkə xətası — yenidən cəhd edin", "err");
    };

    xhr.send(fd);
  });

  function setProgress(pct, label) {
    $("progress-fill").style.width = Math.max(0, Math.min(100, pct)) + "%";
    $("progress-pct").textContent = Math.round(pct) + "%";
    $("progress-label").textContent = label || "";
  }

  /* ------------------------------ siyahı əməliyyatları ------------------------------ */

  $("reload-btn").addEventListener("click", function () {
    loadVideos().then(function () { toast("Yeniləndi", "ok"); }).catch(function (e2) { toast(e2.message, "err"); });
  });

  $("video-list").addEventListener("click", function (e) {
    var row = e.target.closest(".v-row");
    if (!row) return;
    var slug = row.dataset.slug;

    if (e.target.classList.contains("v-del")) {
      var v = state.videos.find(function (x) { return x.slug === slug; });
      if (!confirm('"' + (v ? v.title : slug) + '" silinsin? Video faylı və şəkillər də silinəcək.')) return;

      e.target.disabled = true;
      api("/api/admin/videos/" + encodeURIComponent(slug), { method: "DELETE" })
        .then(function () {
          toast("Silindi", "ok");
          loadVideos();
        })
        .catch(function (err) {
          toast(err.message, "err");
          e.target.disabled = false;
        });
    }

    if (e.target.classList.contains("v-edit")) {
      openEdit(slug);
    }
  });

  /* ------------------------------ redaktə ------------------------------ */

  var modal = $("edit-modal");

  function openEdit(slug) {
    var v = state.videos.find(function (x) { return x.slug === slug; });
    if (!v) return;

    $("e-slug").value = v.slug;
    $("e-title").value = v.title || "";
    $("e-description").value = v.description || "";
    $("e-category").value = v.category || "";
    $("e-date").value = v.publishedAt || "";
    $("e-tags").value = (v.tags || []).join(", ");
    $("e-credit").value = v.credit || "";
    setMsg("edit-msg", "");
    modal.hidden = false;
  }

  $("edit-cancel").addEventListener("click", function () { modal.hidden = true; });

  modal.addEventListener("click", function (e) {
    if (e.target === modal) modal.hidden = true;
  });

  $("edit-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var slug = $("e-slug").value;

    api("/api/admin/videos/" + encodeURIComponent(slug), {
      method: "PUT",
      body: JSON.stringify({
        title: $("e-title").value,
        description: $("e-description").value,
        category: $("e-category").value,
        publishedAt: $("e-date").value,
        tags: $("e-tags").value,
        credit: $("e-credit").value,
      }),
    })
      .then(function () {
        setMsg("edit-msg", "Saxlanıldı", "ok");
        toast("Redaktə yadda saxlanıldı", "ok");
        modal.hidden = true;
        loadVideos();
      })
      .catch(function (err) {
        setMsg("edit-msg", err.message, "err");
      });
  });

  /* ------------------------------ kateqoriyalar ------------------------------ */

  $("cat-add").addEventListener("click", function () {
    state.categories.push({ slug: "", name: "", description: "" });
    fillCategorySelects();
  });

  $("cat-editor").addEventListener("click", function (e) {
    if (!e.target.classList.contains("c-del")) return;
    var row = e.target.closest(".row-card");
    state.categories.splice(Number(row.dataset.idx), 1);
    fillCategorySelects();
  });

  $("cat-save").addEventListener("click", function () {
    var rows = document.querySelectorAll("#cat-editor .row-card");
    var list = [];
    Array.prototype.forEach.call(rows, function (row) {
      var nameInput = row.querySelector(".c-name");
      list.push({
        /* Mövcud slug göndərilir — ad dəyişsə də videoların bağlantısı qırılmır */
        slug: nameInput.dataset.slug || "",
        name: nameInput.value.trim(),
        description: row.querySelector(".c-desc").value.trim(),
      });
    });

    if (!list.length) {
      setMsg("cat-msg", "Ən azı bir kateqoriya lazımdır", "err");
      return;
    }

    api("/api/admin/categories", {
      method: "PUT",
      body: JSON.stringify({ categories: list }),
    })
      .then(function (data) {
        state.categories = data.categories;
        fillCategorySelects();
        setMsg("cat-msg", "Saxlanıldı", "ok");
        toast("Kateqoriyalar yeniləndi", "ok");
      })
      .catch(function (err) {
        setMsg("cat-msg", err.message, "err");
      });
  });

  /* ------------------------------ teqlər ------------------------------ */

  $("tags-save").addEventListener("click", function () {
    var list = $("tags-editor").value
      .split("\n")
      .map(function (s) { return s.trim(); })
      .filter(Boolean);

    api("/api/admin/tags", { method: "PUT", body: JSON.stringify({ tags: list }) })
      .then(function (data) {
        state.tags = data.tags;
        $("tags-editor").value = data.tags.join("\n");
        setMsg("tags-msg", "Saxlanıldı", "ok");
        toast("Teqlər yeniləndi", "ok");
      })
      .catch(function (err) {
        setMsg("tags-msg", err.message, "err");
      });
  });

  /* ------------------------------ başlanğıc ------------------------------ */

  function bootSession() {
    fetch("/api/admin/session", { credentials: "same-origin" })
      .then(function (r) {
        if (!r.ok) throw new Error("status " + r.status);
        return r.json();
      })
      .then(function (s) {
        if (!s || typeof s !== "object" || !("configured" in s)) {
          throw new Error("api yoxdur");
        }
        if (!s.configured) {
          showLogin();
          setMsg("login-msg", "ADMIN_PASSWORD serverdə təyin olunmayıb.", "err");
          $("login-btn").disabled = true;
          return;
        }
        if (s.storageError) {
          toast(s.storageError + " — lokal rejim", "err");
        }
        if (s.authenticated) showApp();
        else showLogin();
      })
      .catch(function () {
        /* API yoxdur (məsələn yalnız statik dist/ paylaşılıb) */
        showLogin();
        setMsg(
          "login-msg",
          "Server tərəfi aktiv deyil — admin paneli yalnız `npm start` ilə işləyən serverdə tam işləyir.",
          "err"
        );
        $("login-btn").disabled = true;
      });
  }

  bootSession();
})();
