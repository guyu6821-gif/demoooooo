/* ==========================================================================
   TropikVizion — ortaq skript
   - Header / mobil menyu
   - Kart hover & toxunma önizləmələri (muted intro klip)
   - Baxış sayğacı (statik sayt üçün lokal artım)
   - Sıralama, filtr, axtarış
   - Toast bildirişləri, scroll göstəricisi
   ========================================================================== */

(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ----------------------------- köməkçilər ----------------------------- */

  function fmtViews(n) {
    n = Number(n) || 0;
    if (n >= 1000000) return String(Math.round((n / 1000000) * 10) / 10).replace(".", ",") + " mln";
    if (n >= 1000) {
      var v = Math.round((n / 1000) * 10) / 10;
      return String(v).replace(".", ",") + " min";
    }
    return String(n);
  }

  function safeGet(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function safeSet(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      /* məxfilik rejimi — susqun keç */
    }
  }

  /* ----------------------------- sınıq poster ----------------------------- */

  // Poster şəkli tapılmazsa sınıq şəkil ikonu göstərmək əvəzinə
  // brend fonuna keçirik. İstifadəçi üçün "sınıq" təəssürat yaranmır.
  function guardThumbs() {
    var imgs = document.querySelectorAll(".card-thumb picture img");
    for (var i = 0; i < imgs.length; i++) {
      (function (img) {
        function fail() {
          var pic = img.closest("picture");
          if (pic) pic.classList.add("is-broken");
        }
        if (img.complete && img.naturalWidth === 0) fail();
        img.addEventListener("error", fail);
      })(imgs[i]);
    }
  }

  guardThumbs();
  window.tvGuardThumbs = guardThumbs;

  /* ----------------------------- toast ----------------------------- */

  var toastHost = document.getElementById("toast-host");

  function toast(message) {
    if (!toastHost) return;
    var el = document.createElement("div");
    el.className = "toast";
    el.setAttribute("role", "status");
    el.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/>' +
      '<path d="M8 12.4l2.7 2.7L16.4 9"/></svg>' +
      "<span></span>";
    el.lastChild.textContent = message;
    toastHost.appendChild(el);
    window.setTimeout(function () {
      el.classList.add("is-out");
      window.setTimeout(function () {
        el.remove();
      }, 260);
    }, 2400);
  }

  window.tvToast = toast;

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.top = "-1000px";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
        resolve();
      } catch (e) {
        reject(e);
      }
    });
  }

  window.tvCopy = copyText;

  /* ----------------------------- header ----------------------------- */

  var toggle = document.getElementById("menu-toggle");
  var mobileNav = document.getElementById("mobile-nav");

  if (toggle && mobileNav) {
    toggle.addEventListener("click", function () {
      var open = mobileNav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.setAttribute("aria-label", open ? "Menyunu bağla" : "Menyu");
      toggle.innerHTML = open
        ? '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'
        : '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
    });

    mobileNav.addEventListener("click", function (e) {
      if (e.target.closest("a")) {
        mobileNav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && mobileNav && mobileNav.classList.contains("is-open")) {
      mobileNav.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
    }
  });

  /* ----------------------------- il ----------------------------- */

  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ----------------------------- scroll ----------------------------- */

  var progress = document.getElementById("scroll-progress");
  var toTop = document.getElementById("to-top");
  var ticking = false;

  function onScroll() {
    var doc = document.documentElement;
    var max = doc.scrollHeight - window.innerHeight;
    var y = window.scrollY || doc.scrollTop;
    if (progress) progress.style.width = (max > 0 ? (y / max) * 100 : 0) + "%";
    if (toTop) toTop.classList.toggle("is-on", y > 620);
    ticking = false;
  }

  window.addEventListener(
    "scroll",
    function () {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(onScroll);
      }
    },
    { passive: true }
  );

  if (toTop) {
    toTop.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    });
  }

  onScroll();

  /* ----------------------------- baxış sayğacı ----------------------------- */

  // Statik sayt: hər ziyarətçinin öz brauzerində realistik artım saxlanılır.
  var viewsKey = "tv:views";
  var extraViews = safeGet(viewsKey, {});

  function extraFor(slug) {
    var n = Number(extraViews[slug]);
    if (!Number.isFinite(n) || n < 0) n = 0;
    return Math.min(n, 120);
  }

  function paintViews() {
    // YALNIZ baxış etiketi elementlərinə yaz — .card / konteynerlərə TOXUNMA.
    // (Əvvəlki xəta: bütün [data-views] elementlərinin textContent-ini yazırdı,
    //  .card elementinin də data-views atributu olduğu üçün kartın bütün
    //  içini silirdi → ana səhifədə videolar görünmürdü.)
    var nodes = document.querySelectorAll(".vz-views[data-views], [data-views].ws-num, [data-views][data-vslug]");
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.classList.contains("card")) continue;
      var slug =
        el.getAttribute("data-vslug") ||
        (el.closest("[data-slug]") ? el.closest("[data-slug]").getAttribute("data-slug") : "");
      var base = Number(el.getAttribute("data-views")) || 0;
      var total = base + (slug ? extraFor(slug) : 0);
      if (el.classList.contains("vz-views")) {
        el.textContent = fmtViews(total) + " baxış";
      } else {
        el.textContent = fmtViews(total);
      }
      el.setAttribute("data-total", String(total));
    }
  }

  function bumpViews(slug, by) {
    if (!slug) return;
    var add = Math.floor(Math.random() * by) + 1;
    extraViews[slug] = extraFor(slug) + add;
    safeSet(viewsKey, extraViews);
    paintViews();
  }

  paintViews();
  window.tvBumpViews = bumpViews;
  window.tvPaintViews = paintViews;

  /* ----------------------------- kart önizləmələri ----------------------------- */

  var activePreview = null;

  // Yalnız REAL video faylları önizləmə kimi qəbul edilir.
  // (Keçmiş xəta: `preview` sahəsinə .jpg yazılmışdı → <video src="...jpg">
  //  heç vaxt oynamırdı, heç bir xəta da göstərilmirdi.)
  var VIDEO_RE = /\.(mp4|m4v|webm|ogv|ogg|mov)(\?.*)?$/i;

  function isVideoSrc(src) {
    return !!src && VIDEO_RE.test(src);
  }

  function stopPreview(card) {
    if (!card) return;
    var vid = card.querySelector(".card-preview");
    card.classList.remove("is-previewing");
    if (vid) {
      try {
        vid.pause();
        vid.currentTime = 0;
      } catch (e) {
        /* yüklənməyib — zərərsiz */
      }
    }
    if (activePreview === card) activePreview = null;
  }

  function stopAllPreviews(except) {
    var playing = document.querySelectorAll(".card.is-previewing");
    for (var i = 0; i < playing.length; i++) {
      if (playing[i] !== except) stopPreview(playing[i]);
    }
  }

  function startPreview(card) {
    var vid = card.querySelector(".card-preview");
    if (!vid) return;
    var src = card.getAttribute("data-preview");
    if (!isVideoSrc(src)) return; // səssizcə keç — sınıq önizləmə göstərmirik

    stopAllPreviews(card);

    if (vid.getAttribute("src") !== src) {
      vid.setAttribute("src", src);
      vid.load();
    }
    vid.muted = true;
    vid.loop = true;
    vid.playsInline = true;
    vid.setAttribute("playsinline", "");
    vid.setAttribute("webkit-playsinline", "");

    // Yükləmə xətası olarsa önizləməni bağla (sınıq qara qutu qalmasın)
    vid.onerror = function () {
      card.classList.remove("is-previewing");
      if (activePreview === card) activePreview = null;
    };

    card.classList.add("is-previewing");
    activePreview = card;

    var play = vid.play();
    if (play && typeof play.catch === "function") {
      play.catch(function () {
        card.classList.remove("is-previewing");
        if (activePreview === card) activePreview = null;
      });
    }
  }

  var cards = document.querySelectorAll(".card");

  for (var c = 0; c < cards.length; c++) {
    (function (card) {
      if (!reduceMotion && canHover) {
        var timer = null;

        card.addEventListener("mouseenter", function () {
          timer = window.setTimeout(function () {
            startPreview(card);
          }, 240);
        });

        card.addEventListener("mouseleave", function () {
          if (timer) {
            window.clearTimeout(timer);
            timer = null;
          }
          stopPreview(card);
        });

        card.addEventListener("focusin", function (e) {
          if (e.target.closest(".thumbnail-link, .thumb-link")) {
            /* klaviatura ilə fokus — önizləməni başlatma */
          }
        });
      }

      // Toxunma: soldan sağa sürüşdürmə önizləməni oynadır
      var startX = 0;
      var startY = 0;
      var touching = false;

      card.addEventListener(
        "touchstart",
        function (e) {
          if (e.touches.length !== 1) return;
          startX = e.touches[0].clientX;
          startY = e.touches[0].clientY;
          touching = true;
        },
        { passive: true }
      );

      card.addEventListener(
        "touchend",
        function (e) {
          if (!touching) return;
          touching = false;
          var t = (e.changedTouches && e.changedTouches[0]) || null;
          if (!t) return;
          var dx = t.clientX - startX;
          var dy = t.clientY - startY;
          if (dx > 52 && Math.abs(dx) > Math.abs(dy) * 1.6) {
            if (card.classList.contains("is-previewing")) {
              stopPreview(card);
            } else {
              startPreview(card);
            }
          }
        },
        { passive: true }
      );

      var intro = card.querySelector("[data-intro]");
      if (intro) {
        intro.addEventListener("click", function (e) {
          e.preventDefault();
          e.stopPropagation();
          if (card.classList.contains("is-previewing")) {
            stopPreview(card);
          } else {
            startPreview(card);
          }
        });
      }
    })(cards[c]);
  }

  document.addEventListener(
    "visibilitychange",
    function () {
      if (document.hidden) stopAllPreviews(null);
    },
    false
  );

  /* ----------------------------- sıralama / filtr ----------------------------- */

  var sortSelect = document.querySelector("[data-sort]");
  var grid = document.getElementById("video-grid") || document.getElementById("search-grid");

  function sortCards(mode) {
    if (!grid) return;
    var items = Array.prototype.slice.call(grid.querySelectorAll(".card"));
    if (!items.length) return;

    items.sort(function (a, b) {
      var av = Number(a.getAttribute("data-views")) || 0;
      var bv = Number(b.getAttribute("data-views")) || 0;
      var ad = a.getAttribute("data-date") || "";
      var bd = b.getAttribute("data-date") || "";
      var au = Number(a.getAttribute("data-duration")) || 0;
      var bu = Number(b.getAttribute("data-duration")) || 0;

      if (mode === "views") return bv - av;
      if (mode === "old") return ad < bd ? -1 : ad > bd ? 1 : 0;
      if (mode === "short") return au - bu;
      if (mode === "relevance") return (Number(b.getAttribute("data-relevance")) || 0) - (Number(a.getAttribute("data-relevance")) || 0);
      return ad < bd ? 1 : ad > bd ? -1 : 0;
    });

    for (var i = 0; i < items.length; i++) grid.appendChild(items[i]);
  }

  if (sortSelect) {
    sortSelect.addEventListener("change", function () {
      sortCards(sortSelect.value);
    });
  }

  /* ----------------------------- axtarış ----------------------------- */

  var searchGrid = document.getElementById("search-grid");

  if (searchGrid) {
    var summary = document.getElementById("search-summary");
    var emptyBox = document.getElementById("search-empty");
    var input = document.getElementById("q-main");
    var params = new URLSearchParams(window.location.search);
    var q = (params.get("q") || "").trim();

    if (input) input.value = q;

    var allCards = Array.prototype.slice.call(searchGrid.querySelectorAll(".card"));

    function normalize(s) {
      return String(s || "")
        .toLocaleLowerCase("az")
        .replace(/ə/g, "e")
        .replace(/ı/g, "i")
        .replace(/ş/g, "s")
        .replace(/ç/g, "c")
        .replace(/ğ/g, "g")
        .replace(/ö/g, "o")
        .replace(/ü/g, "u");
    }

    function runSearch(term) {
      var needle = normalize(term);
      var shown = 0;

      allCards.forEach(function (card) {
        var hay = normalize(
          card.getAttribute("data-title") + " " +
          card.getAttribute("data-tags") + " " +
          card.getAttribute("data-catname")
        );
        var hit = !needle || hay.indexOf(needle) !== -1;

        if (hit) {
          var title = normalize(card.getAttribute("data-title"));
          var score = 0;
          if (needle) {
            if (title.indexOf(needle) === 0) score = 30;
            else if (title.indexOf(needle) !== -1) score = 20;
            else score = 10;
          }
          card.setAttribute("data-relevance", String(score));
        }

        card.hidden = !hit;
        if (hit) shown++;
      });

      if (emptyBox) emptyBox.hidden = shown !== 0;
      if (summary) {
        summary.textContent = needle
          ? '«' + term + '» üçün ' + shown + " nəticə tapıldı"
          : "Kolleksiyada " + shown + " video var";
      }

      if (sortSelect) sortCards(sortSelect.value);
    }

    runSearch(q);

    var form = document.querySelector(".big-search");
    if (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var val = input ? input.value.trim() : "";
        var url = window.location.pathname + (val ? "?q=" + encodeURIComponent(val) : "");
        window.history.replaceState(null, "", url);
        runSearch(val);
      });
    }

    if (input) {
      var debounce = null;
      input.addEventListener("input", function () {
        window.clearTimeout(debounce);
        debounce = window.setTimeout(function () {
          runSearch(input.value.trim());
        }, 180);
      });
    }
  }

})();
