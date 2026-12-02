/**
 * Drag-to-compare thumbnails.
 * Each .cmp holds one side-by-side video (left half = baseline, right half = ours).
 * A canvas draws the left half up to the divider and the right half after it,
 * so both sides always come from the same decoded frame and never drift apart.
 * Without JavaScript (or before the first frame) the video shows its left half.
 */
(function () {
  "use strict";
  var widgets = document.querySelectorAll(".cmp");
  if (!widgets.length) return;

  var observer = "IntersectionObserver" in window
    ? new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          var api = e.target._cmp;
          if (api) { if (e.isIntersecting) api.start(); else api.stop(); }
        });
      }, { rootMargin: "150px 0px" })
    : null;

  Array.prototype.forEach.call(widgets, function (el) {
    var video = el.querySelector("video");
    var canvas = el.querySelector("canvas");
    var ctx = canvas && canvas.getContext("2d");
    if (!video || !ctx) return;

    var split = Math.min(1, Math.max(0, parseFloat(el.getAttribute("data-start") || "50") / 100));
    var running = false, raf = 0, dragging = false;

    function draw() {
      if (video.readyState < 2) return;
      var vw = video.videoWidth, vh = video.videoHeight;
      if (!vw || !vh) return;
      var hw = Math.floor(vw / 2);
      if (canvas.width !== hw || canvas.height !== vh) { canvas.width = hw; canvas.height = vh; }
      var x = Math.round(hw * split);
      if (x > 0) ctx.drawImage(video, 0, 0, x, vh, 0, 0, x, vh);
      if (x < hw) ctx.drawImage(video, hw + x, 0, hw - x, vh, x, 0, hw - x, vh);
      el.classList.add("is-ready");
    }

    function loop() { draw(); raf = window.requestAnimationFrame(loop); }

    function setSplit(f) {
      split = Math.min(1, Math.max(0, f));
      el.style.setProperty("--split", (split * 100).toFixed(2) + "%");
      el.setAttribute("aria-valuenow", String(Math.round(split * 100)));
      if (!running) draw();
    }

    el._cmp = {
      start: function () {
        if (running) return;
        running = true;
        var p = video.play();
        if (p && typeof p.catch === "function") p.catch(function () {});
        loop();
      },
      stop: function () {
        running = false;
        window.cancelAnimationFrame(raf);
        video.pause();
      }
    };

    function fraction(ev) {
      var r = el.getBoundingClientRect();
      return (ev.clientX - r.left) / r.width;
    }
    el.addEventListener("pointerdown", function (ev) {
      dragging = true;
      if (el.setPointerCapture) el.setPointerCapture(ev.pointerId);
      setSplit(fraction(ev));
      ev.preventDefault();
    });
    el.addEventListener("pointermove", function (ev) { if (dragging) setSplit(fraction(ev)); });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (t) {
      el.addEventListener(t, function () { dragging = false; });
    });
    el.addEventListener("keydown", function (ev) {
      if (ev.key === "ArrowLeft") { setSplit(split - 0.05); ev.preventDefault(); }
      else if (ev.key === "ArrowRight") { setSplit(split + 0.05); ev.preventDefault(); }
      else if (ev.key === "Home") { setSplit(0); ev.preventDefault(); }
      else if (ev.key === "End") { setSplit(1); ev.preventDefault(); }
    });
    video.addEventListener("loadeddata", draw);
    video.addEventListener("seeked", draw);

    setSplit(split);
    if (observer) observer.observe(el); else el._cmp.start();
  });
})();
