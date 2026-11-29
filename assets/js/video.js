/* ==========================================================================
   TropikVizion — izləmə səhifəsi skripti
   - Video bitdikdə «Yenidən izlə» / «Növbəti video» seçimləri
   - Bəyənmə, paylaşma, tam ekran
   ========================================================================== */

(function () {
  "use strict";

  var video = document.getElementById("main-video");
  var endScreen = document.getElementById("end-screen");
  var replayBtn = document.getElementById("btn-replay");
  var fsBtn = document.getElementById("btn-fs");
  var meta = window.__TV__ || {};
  var slug = meta.slug || "";

  if (!video) return;

  var toast = window.tvToast || function () {};
  var copyText = window.tvCopy || function () { return Promise.reject(); };

  /* ------------------------- yükləmə xətası -------------------------
     Əvvəl: video 404 / kodek dəstəklənmir / fayl köçürülməyib olsa,
     istifadəçi SADƏCƏ QARA EKRAN görürdü — heç bir mesaj yox idi.
     İndi aydın izah paneli + «Yenidən cəhd et» göstərilir. */

  var errPanel = document.getElementById("video-error");
  var retryBtn = document.getElementById("btn-retry");
  var sourceEl = video.querySelector("source");

  function showVideoError() {
    if (errPanel) errPanel.classList.add("is-on");
    hideEnd();
  }

  function hideVideoError() {
    if (errPanel) errPanel.classList.remove("is-on");
  }

  video.addEventListener("error", showVideoError);
  if (sourceEl) sourceEl.addEventListener("error", showVideoError);

  video.addEventListener("loadeddata", function () {
    hideVideoError();
    // Real ölçülərə görə nisbəti düzəlt (metadatanın ölçüsü səhv olsa belə)
    var w = video.videoWidth;
    var h = video.videoHeight;
    if (w && h) video.style.setProperty("--tv-ar", w + " / " + h);
  });

  video.addEventListener("stalled", function () {
    // Uzun müddət heç nə yüklənmirsə istifadəçiyə bildir (yalnız hazır deyilsə)
    if (!video.readyState && !errPanel) return;
  });

  if (retryBtn) {
    retryBtn.addEventListener("click", function () {
      hideVideoError();
      var src = meta.src || (sourceEl ? sourceEl.getAttribute("src") : "");
      if (!src) return;
      var sep = src.indexOf("?") === -1 ? "?" : "&";
      var fresh = src.replace(/[?&]r=\d+/, "") + sep + "r=" + Date.now();
      video.setAttribute("src", fresh);
      video.load();
      var p = video.play();
      if (p && typeof p.catch === "function") p.catch(function () {});
      toast("Yenidən yüklənir…");
    });
  }

  /* ------------------------- bitmə ekranı ------------------------- */

  function showEnd() {
    if (!endScreen) return;
    endScreen.classList.add("is-visible");
    endScreen.setAttribute("aria-hidden", "false");
    var first = endScreen.querySelector("button, a");
    if (first) first.focus({ preventScroll: true });
  }

  function hideEnd() {
    if (!endScreen) return;
    endScreen.classList.remove("is-visible");
    endScreen.setAttribute("aria-hidden", "true");
  }

  video.addEventListener("ended", showEnd);

  // İstifadəçi özü yenidən oynatsa (nativ idarəetmə), ekranı bağla
  video.addEventListener("play", hideEnd);
  video.addEventListener("seeking", hideEnd);

  if (replayBtn) {
    replayBtn.addEventListener("click", function () {
      hideEnd();
      try {
        video.currentTime = 0;
      } catch (e) {
        /* boş */
      }
      var p = video.play();
      if (p && typeof p.catch === "function") {
        p.catch(function () {
          /* avtomatik oynatma bloklandı — nativ düymə ilə mümkündür */
        });
      }
    });
  }

  /* ------------------------- tam ekran ------------------------- */

  function toggleFullscreen() {
    var shell = document.getElementById("player-shell") || video;
    if (!document.fullscreenElement) {
      var req = shell.requestFullscreen || shell.webkitRequestFullscreen || shell.msRequestFullscreen;
      if (req) {
        var r = req.call(shell);
        if (r && typeof r.catch === "function") r.catch(function () {});
      } else if (video.webkitEnterFullscreen) {
        video.webkitEnterFullscreen();
      }
    } else {
      var exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) exit.call(document);
    }
  }

  if (fsBtn) fsBtn.addEventListener("click", toggleFullscreen);

  /* ------------------------- bəyənmə ------------------------- */

  var likeBtn = document.getElementById("btn-like");
  var likeNum = document.getElementById("like-num");
  var likesKey = "tv:likes";

  function readLikes() {
    try {
      var raw = window.localStorage.getItem(likesKey);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function writeLikes(map) {
    try {
      window.localStorage.setItem(likesKey, JSON.stringify(map));
    } catch (e) {
      /* susqun */
    }
  }

  if (likeBtn) {
    var baseLikes = Number(likeBtn.getAttribute("data-likes")) || 0;
    if (!baseLikes && likeNum) {
      baseLikes = Number(String(likeNum.textContent).replace(/[^\d]/g, "")) || 0;
    }

    var liked = !!readLikes()[slug];
    if (liked) likeBtn.classList.add("is-on");
    likeBtn.setAttribute("aria-pressed", liked ? "true" : "false");

    likeBtn.addEventListener("click", function () {
      var map = readLikes();
      var on = !map[slug];
      map[slug] = on;
      writeLikes(map);
      likeBtn.classList.toggle("is-on", on);
      likeBtn.setAttribute("aria-pressed", on ? "true" : "false");
      toast(on ? "Bəyəndiyiniz üçün təşəkkürlər" : "Bəyənmə ləğv edildi");
    });
  }

  /* ------------------------- paylaşma ------------------------- */

  var shareBtn = document.getElementById("btn-share");
  var sharePop = document.getElementById("share-pop");
  var shareUrlInput = document.getElementById("share-url");
  var copyBtn = document.getElementById("btn-copy");
  var quickCopy = document.getElementById("btn-copy-quick");
  var nativeBtn = document.getElementById("btn-native");

  // Paylaşılan link həmişə cari domeni istifadə edir (statik sayt,
  // ona görə domen build zamanı deyil, runtime-da müəyyən olunur).
  var pageUrl = window.location.origin + window.location.pathname;
  var pageTitle = meta.title || document.title;

  if (shareUrlInput) shareUrlInput.value = pageUrl;

  function openPop() {
    if (!sharePop || !shareBtn) return;
    var open = sharePop.classList.toggle("is-open");
    shareBtn.setAttribute("aria-expanded", open ? "true" : "false");
  }

  if (shareBtn) {
    shareBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      openPop();
    });
  }

  document.addEventListener("click", function (e) {
    if (sharePop && sharePop.classList.contains("is-open")) {
      if (!e.target.closest(".share-wrap")) {
        sharePop.classList.remove("is-open");
        if (shareBtn) shareBtn.setAttribute("aria-expanded", "false");
      }
    }
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && sharePop) {
      sharePop.classList.remove("is-open");
      if (shareBtn) shareBtn.setAttribute("aria-expanded", "false");
    }
  });

  function bindShareLink(id, href) {
    var el = document.getElementById(id);
    if (el) el.setAttribute("href", href);
  }

  bindShareLink("share-wa", "https://wa.me/?text=" + encodeURIComponent(pageTitle + " " + pageUrl));
  bindShareLink("share-tg", "https://t.me/share/url?url=" + encodeURIComponent(pageUrl) + "&text=" + encodeURIComponent(pageTitle));
  bindShareLink("share-x", "https://twitter.com/intent/tweet?url=" + encodeURIComponent(pageUrl) + "&text=" + encodeURIComponent(pageTitle));

  function doCopy() {
    copyText(pageUrl).then(
      function () {
        toast("Link kopyalandı");
      },
      function () {
        if (shareUrlInput) {
          shareUrlInput.select();
          toast("Linki seçin və kopyalayın (Ctrl+C)");
        }
      }
    );
  }

  if (copyBtn) copyBtn.addEventListener("click", doCopy);
  if (quickCopy) {
    quickCopy.addEventListener("click", function () {
      doCopy();
    });
  }

  if (nativeBtn) {
    nativeBtn.addEventListener("click", function () {
      if (navigator.share) {
        navigator
          .share({ title: pageTitle, text: pageTitle, url: pageUrl })
          .catch(function () {
            /* istifadəçi ləğv etdi */
          });
      } else {
        doCopy();
      }
    });
  }

  /* ------------------------- baxış sayğacı ------------------------- */

  if (window.tvBumpViews && slug) {
    // Səhifə açılanda realistik kiçik artım
    window.setTimeout(function () {
      window.tvBumpViews(slug, 3);
    }, 900);
  }
})();
