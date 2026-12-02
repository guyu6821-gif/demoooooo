/* TropikVizion — ortaq skript (mobil menyu + axtarış + təsadüfi video) */
(function () {
  "use strict";

  /* ------------------------- təsadüfi video -------------------------
     «Təsadüfi video» düymələri səhifədəki bütün video keçidləri arasından
     təsadüfi birini seçib DƏRHAL ora keçir. Siyahı HTML-də hazırdır
     (window.__TV_LINKS__) — server, sorğu və gözləmə yoxdur.
     JS işləməsə, link /tesadufi/ səhifəsinə aparır (ehtiyat yol). */
  function goRandom(except) {
    var links = Array.isArray(window.__TV_LINKS__) ? window.__TV_LINKS__ : [];
    if (!links.length) {
      window.location.href = (except && except.href) || "/tesadufi/";
      return;
    }

    var here = window.location.pathname;
    var pool = links.filter(function (u) {
      return u && u.split("?")[0].replace(/\/$/, "") !== here.replace(/\/$/, "");
    });
    if (!pool.length) pool = links;

    var pick = pool[Math.floor(Math.random() * pool.length)];
    window.location.href = pick;
  }

  Array.prototype.forEach.call(document.querySelectorAll("[data-shuffle-link]"), function (el) {
    el.addEventListener("click", function (e) {
      /* Ctrl/Cmd/orta klik — brauzerin öz davranışı qalsın */
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      goRandom(el);
    });
  });

  /* Hər dəfə /tesadufi/ səhifəsindən keçməmək üçün: pleyerdəki
     «Təsadüfi» keçidi də birbaşa işləyir (video.js oxşar məntiq işlədir). */
  window.__TV_RANDOM_GO__ = goRandom;

  var toggle = document.getElementById("nav-toggle");
  var nav = document.getElementById("main-nav");

  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  var grid = document.getElementById("search-grid");
  if (!grid) return;

  var input = document.getElementById("q");
  var summary = document.getElementById("search-summary");
  var emptyBox = document.getElementById("search-empty");
  var cards = Array.prototype.slice.call(grid.querySelectorAll(".card"));

  function norm(s) {
    return String(s || "")
      .toLocaleLowerCase("az")
      .replace(/ə/g, "e").replace(/ı/g, "i").replace(/ş/g, "s")
      .replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ö/g, "o").replace(/ü/g, "u");
  }

  function run(term) {
    var q = norm(term).trim();
    var shown = 0;

    cards.forEach(function (card) {
      var hay = norm(card.textContent);
      var hit = !q || hay.indexOf(q) !== -1;
      card.hidden = !hit;
      if (hit) shown++;
    });

    if (emptyBox) emptyBox.hidden = shown !== 0;
    if (summary) {
      summary.textContent = q
        ? "“" + term + "” üçün " + shown + " nəticə"
        : "Cəmi " + shown + " video";
    }
  }

  var initial = "";
  try {
    initial = new URLSearchParams(window.location.search).get("q") || "";
  } catch (e) {
    initial = "";
  }

  if (input) input.value = initial;
  run(initial);

  if (input) {
    var t = null;
    input.addEventListener("input", function () {
      window.clearTimeout(t);
      t = window.setTimeout(function () {
        run(input.value);
      }, 150);
    });
  }
})();
