/* TropikVizion — ortaq skript (mobil menyu + axtarış) */
(function () {
  "use strict";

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
