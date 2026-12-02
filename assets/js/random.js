/* TropikVizion — təsadüfi video səhifəsi (/tesadufi/)
   Səhifə açılan kimi təsadüfi bir videoya yönləndirir.
   JavaScript işləməsə, «Bütün videolar» düyməsi qalır. */
(function () {
  "use strict";

  var data = window.__TV_RANDOM__ || {};
  var items = Array.isArray(data.items) ? data.items : [];

  var lead = document.getElementById("random-lead");
  var start = document.getElementById("random-start");

  if (!items.length) {
    if (lead) lead.textContent = "Hələ video yoxdur.";
    return;
  }

  var pick = items[Math.floor(Math.random() * items.length)];
  if (!pick || !pick.href) {
    if (lead) lead.textContent = "Video seçilə bilmədi.";
    return;
  }

  if (start) {
    start.href = pick.href;
    start.textContent = "«" + pick.title + "» videosuna keç";
  }
  if (lead) lead.textContent = "Sizin üçün seçildi: " + pick.title;

  /* Bir az gözləyib avtomatik keçid — istifadəçi nə olduğunu görsün */
  window.setTimeout(function () {
    window.location.replace(pick.href);
  }, 450);
})();
