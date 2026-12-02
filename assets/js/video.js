/* TropikVizion — izləmə səhifəsi
   1) Video bitəndə «Video bitdi» pəncərəsi: Yenidən izlə / Növbəti video / Təsadüfi
   2) Link kopyalama düyməsi
   3) «Təsadüfi video» linkləri — səhifə dəyişmədən birbaşa təsadüfi videoya keçir
   Tam ekran nativ <video controls> düyməsi ilə idarə olunur. */
(function () {
  "use strict";

  var TV = window.__TV__ || {};
  var video = document.getElementById("main-video");
  var endBox = document.getElementById("video-end");

  /* --------------------------- video bitəndə --------------------------- */

  if (video && endBox) {
    /* Nativ tam ekranda yalnız <video> elementi göstərilir, ona görə pəncərə
       video bitəndə tam ekrandan çıxırıq ki, kart görünsün. */
    function exitFullscreen() {
      try {
        if (document.fullscreenElement) {
          var p = document.exitFullscreen();
          if (p && typeof p.catch === "function") p.catch(function () {});
        } else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
          document.webkitExitFullscreen();
        } else if (video.webkitDisplayingFullscreen && video.webkitExitFullscreen) {
          video.webkitExitFullscreen();
        }
      } catch (e) {
        /* keç */
      }
    }

    function showEnd() {
      endBox.hidden = false;
      exitFullscreen();
    }

    function hideEnd() {
      endBox.hidden = true;
    }

    /* 'ended' — video sonuna çatdı. iOS üçün əlavə siqnallar da dinlənir;
       təkrar çağırış zərərsizdir. */
    video.addEventListener("ended", showEnd);

    /* Son 0.4 saniyədə göstər — 'ended' bəzi brauzerlərdə gec gəlir */
    video.addEventListener("timeupdate", function () {
      if (!video.duration || !isFinite(video.duration)) return;
      if (video.duration - video.currentTime <= 0.4) showEnd();
    });

    /* Yenidən oynadılanda pəncərə bağlanır */
    video.addEventListener("play", hideEnd);
    video.addEventListener("playing", hideEnd);
    video.addEventListener("seeked", function () {
      if (!video.ended && video.currentTime < (video.duration || 0) - 0.6) hideEnd();
    });

    var replay = document.getElementById("ve-replay");
    if (replay) {
      replay.addEventListener("click", function () {
        hideEnd();
        try {
          video.currentTime = 0;
        } catch (e) {
          /* keç */
        }
        var p = video.play();
        if (p && typeof p.catch === "function") {
          p.catch(function () {
            /* brauzer avtomatik oynatmanı blokladı — istifadəçi özü basacaq */
          });
        }
      });
    }

    var close = document.getElementById("ve-close");
    if (close) close.addEventListener("click", hideEnd);
  }

  /* --------------------------- link kopyalama --------------------------- */

  var btn = document.getElementById("btn-copy-link");
  if (btn) {
    var label = btn.textContent;

    function flash(text) {
      btn.textContent = text;
      window.setTimeout(function () {
        btn.textContent = label;
      }, 1600);
    }

    btn.addEventListener("click", function () {
      var url = window.location.href.split("#")[0];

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
  }

})();
