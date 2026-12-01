/* TropikVizion — izləmə səhifəsi (link kopyalama)
   Tam ekran nativ <video controls> düyməsi ilə idarə olunur — əlavə düymə yoxdur. */
(function () {
  "use strict";

  var btn = document.getElementById("btn-copy-link");
  if (!btn) return;

  function flash(text) {
    var old = btn.textContent;
    btn.textContent = text;
    window.setTimeout(function () {
      btn.textContent = old;
    }, 1600);
  }

  btn.addEventListener("click", function () {
    var url = window.location.origin + window.location.pathname;

    function done() {
      flash("Kopyalandı");
    }

    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(url).then(done, fallback);
    } else {
      fallback();
    }

    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = url;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-1000px";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        flash("Kopyalandı");
      } catch (e) {
        flash("Kopyalanmadı");
      }
      ta.remove();
    }
  });
})();
