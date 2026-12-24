/* Phone support for the council map pages.
   On narrow screens: a compact site bar, a map that fills its frame, two-finger
   zoom, a legend behind a button, and a card for the selected place that jumps
   to its full entry. Desktop layout and behaviour are left as they are. */
(function () {
  "use strict";

  var mq = window.matchMedia("(max-width: 639px)");
  function phone() { return mq.matches; }

  // ---- Site bar: bring the current council into view in the scrolling row
  function revealActiveLink() {
    var act = document.querySelector('.site-nav-link[aria-current="page"]');
    if (!act) return;
    var row = act.parentElement;
    if (row.scrollWidth <= row.clientWidth + 1) return;
    row.scrollLeft += act.getBoundingClientRect().left - row.getBoundingClientRect().left - 12;
  }
  revealActiveLink();

  // ---- Selected-place card
  function showChip(host, title, sub, target) {
    if (!host || !phone()) return;
    var chip = host.querySelector(".m-chip");
    if (!chip) {
      chip = document.createElement("button");
      chip.type = "button";
      chip.className = "m-chip";
      chip.innerHTML = '<span class="m-chip-txt"><b></b><small></small></span><span class="m-go">Details ↓</span>';
      chip.addEventListener("click", function () {
        var t = chip._target;
        if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      host.appendChild(chip);
    }
    chip._target = target;
    chip.querySelector("b").textContent = title || "";
    var small = chip.querySelector("small");
    small.textContent = sub || "";
    small.style.display = sub ? "" : "none";
    chip.setAttribute("aria-label", (title || "") + (sub ? ", " + sub : "") + ". Show the full entry below the map");
    chip.classList.add("on");
  }

  // ---- Toggle button for an overlay panel (legend or key)
  function addToggle(host, label, openClass, onOpen) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "m-legend-btn";
    btn.setAttribute("aria-expanded", "false");
    btn.textContent = label;
    btn.addEventListener("click", function () {
      var open = !host.classList.contains(openClass);
      host.classList.toggle(openClass, open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      btn.textContent = open ? "Hide " + label.toLowerCase() : label;
      if (open && onOpen) onOpen();
    });
    host.appendChild(btn);
    return btn;
  }

  // ---- Two-finger zoom. The adapter maps the gesture onto each page's view.
  function attachPinch(host, ad) {
    var pts = new Map(), active = false, swallow = false, s0 = null, last = null, raf = 0;
    function pair() { var a = []; pts.forEach(function (p) { a.push(p); }); return a.slice(0, 2); }
    function mid(a) { return { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2 }; }
    function dist(a) { return Math.max(1, Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y)); }

    host.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "touch") return;
      // A primary pointer starts a fresh gesture, so drop anything left over
      if (e.isPrimary) { pts.clear(); active = false; swallow = false; last = null; }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) {
        var a = pair();
        s0 = { m: mid(a), d: dist(a) };
        active = true; swallow = true;
        ad.start();
        e.stopPropagation();
        e.preventDefault();
      } else if (swallow) {
        e.stopPropagation();
      }
    }, true);

    host.addEventListener("pointermove", function (e) {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (swallow) e.stopPropagation();
      if (active && pts.size >= 2) {
        var a = pair();
        last = { m: mid(a), r: dist(a) / s0.d };
        if (!raf) raf = requestAnimationFrame(function () { raf = 0; if (last) ad.move(s0.m, last.m, last.r); });
      }
    }, true);

    function end(e) {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (swallow) e.stopPropagation();
      if (pts.size < 2) active = false;
      if (pts.size === 0) { swallow = false; last = null; }
    }
    host.addEventListener("pointerup", end, true);
    host.addEventListener("pointercancel", end, true);
  }

  // =========================================================================
  // Nicaea, Constantinople, Ephesus and Chalcedon (shared map engine)
  // =========================================================================
  function initViewBoxMap() {
    var wrap = document.getElementById("map-wrap");
    var inspector = document.getElementById("inspector");
    var legend = document.getElementById("floating-legend");
    if (!wrap) return;

    // Fit a region on a tall phone frame without running past the edge of the
    // basemap: keep the whole region where it fits, otherwise fill the frame's
    // height and centre on the region (or, for the full view, on the sees).
    var originalFit = window.fitBounds;
    var lons = SEES.map(function (s) { return s.lon; }).sort(function (a, b) { return a - b; });
    var medianLon = lons.length ? lons[Math.floor(lons.length / 2)] : null;

    window.fitBounds = function (lon0, lon1, lat0, lat1) {
      if (!phone()) return originalFit(lon0, lon1, lat0, lat1);
      var p1 = proj(lon0, lat1), p2 = proj(lon1, lat0);
      var rect = svgEl.getBoundingClientRect();
      var aspect = rect.width > 0 && rect.height > 0 ? rect.width / rect.height : BASE_W / BASE_H;
      var w = p2[0] - p1[0], h = p2[1] - p1[1];
      var cx = (p1[0] + p2[0]) / 2, cy = (p1[1] + p2[1]) / 2;
      if (w / h > aspect) { h = w / aspect; } else { w = h * aspect; }
      if (h > BASE_H) {
        h = BASE_H; w = h * aspect;
        cy = BASE_H / 2;
        var isFull = lon0 === PRESETS.full[0] && lon1 === PRESETS.full[1] && lat0 === PRESETS.full[2] && lat1 === PRESETS.full[3];
        if (isFull && medianLon !== null) {
          cx = proj(medianLon, 0)[0];
          cx = Math.max(w / 2, Math.min(BASE_W - w / 2, cx));
        }
      }
      state.vb = { x: cx - w / 2, y: cy - h / 2, w: w, h: h };
      applyViewBox();
    };
    if (phone()) window.fitBounds.apply(null, PRESETS.full);

    // Keep the map's proportions right when a phone turns
    var rt = 0;
    window.addEventListener("resize", function () {
      if (!phone()) return;
      clearTimeout(rt);
      rt = setTimeout(function () {
        var rect = svgEl.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        var vb = state.vb, cx = vb.x + vb.w / 2, cy = vb.y + vb.h / 2;
        var h = vb.w * rect.height / rect.width;
        state.vb = { x: vb.x, y: cy - h / 2, w: vb.w, h: h };
        state.vb.x = cx - vb.w / 2;
        applyViewBox();
        revealActiveLink();
      }, 120);
    });
    mq.addEventListener("change", function () { window.fitBounds.apply(null, PRESETS.full); revealActiveLink(); });

    // Legend behind a button
    if (legend) addToggle(wrap, "Legend", "m-legend-open");

    // Card for the selected place
    if (inspector && typeof MutationObserver === "function") {
      // Show the card when the entry changes, or when a tap on the map
      // re-opens the place that is already selected.
      var shown = state.selectedId, lastTap = 0;
      svgEl.addEventListener("pointerup", function () { lastTap = Date.now(); }, true);
      new MutationObserver(function () {
        if (!phone()) return;
        if (state.selectedId === shown && Date.now() - lastTap > 800) return;
        shown = state.selectedId;
        var s = SEES.find(function (x) { return x.id === shown; });
        if (!s) return;
        showChip(wrap, s.see, s.bishop_en || s.bishop || "", inspector);
      }).observe(inspector, { childList: true });
    }

    // Two-finger zoom
    var v0 = null;
    attachPinch(wrap, {
      start: function () {
        v0 = { x: state.vb.x, y: state.vb.y, w: state.vb.w, h: state.vb.h };
        try { dragging = false; captured = false; downMarkerId = null; } catch (_) {}
      },
      move: function (m0, m1, r) {
        var rect = svgEl.getBoundingClientRect();
        var newW = Math.max(80, Math.min(BASE_W * 1.4, v0.w / r));
        var newH = v0.h * (newW / v0.w);
        var wx = v0.x + (m0.x - rect.left) / rect.width * v0.w;
        var wy = v0.y + (m0.y - rect.top) / rect.height * v0.h;
        state.vb = {
          x: wx - (m1.x - rect.left) / rect.width * newW,
          y: wy - (m1.y - rect.top) / rect.height * newH,
          w: newW, h: newH
        };
        applyViewBox();
      }
    });
  }

  // =========================================================================
  // Synod of Dadisho (its own map engine, which exposes a few hooks)
  // =========================================================================
  function initDadisho(D) {
    var shell = document.getElementById("map-shell");
    if (!shell) return;

    // Key panel: the slide title, key and scale bar, shown on request
    var panel = document.createElement("div");
    panel.className = "m-key-panel";
    panel.setAttribute("aria-label", "Map key");
    shell.appendChild(panel);
    var NS = "http://www.w3.org/2000/svg";
    var ids = ["overlay-title", "overlay-legend", "overlay-scale"];

    function buildKey() {
      if (!shell.classList.contains("m-key-open")) return;
      panel.innerHTML = "";
      ids.forEach(function (id) {
        var g = document.getElementById(id);
        if (!g || !g.childNodes.length || g.getAttribute("display") === "none" || g.style.display === "none") return;
        var c = g.cloneNode(true);
        c.removeAttribute("id");
        c.querySelectorAll("[id]").forEach(function (n) { n.removeAttribute("id"); });
        var s = document.createElementNS(NS, "svg");
        s.setAttribute("xmlns", NS);
        s.appendChild(c);
        panel.appendChild(s);
        var b;
        try { b = c.getBBox(); } catch (_) { b = null; }
        if (!b || !b.width || !b.height) { panel.removeChild(s); return; }
        s.setAttribute("viewBox", (b.x - 2) + " " + (b.y - 2) + " " + (b.width + 4) + " " + (b.height + 4));
        s.setAttribute("style", "font-family: inherit; max-width:" + Math.round((b.width + 4) * 1.6) + "px");
      });
      if (!panel.childNodes.length) {
        panel.innerHTML = '<p style="margin:0;font-size:13px;color:var(--muted-foreground)">The title, key and scale bar are switched off under Cartographic Overlays.</p>';
      }
    }
    addToggle(shell, "Key", "m-key-open", buildKey);
    if (typeof MutationObserver === "function") {
      var mo = new MutationObserver(function () { buildKey(); });
      ids.forEach(function (id) {
        var g = document.getElementById(id);
        if (g) mo.observe(g, { childList: true, subtree: true, attributes: true });
      });
    }

    window.SynodikonMobile.dadishoChip = function (title, sub) {
      showChip(shell, title, sub, document.getElementById("explorer-panel"));
    };

    // Two-finger zoom
    var v0 = null;
    attachPinch(shell, {
      start: function () { D.cancelDrag(); v0 = D.getView(); },
      move: function (m0, m1, r) {
        var p0 = D.toSvg(m0.x, m0.y), p1 = D.toSvg(m1.x, m1.y);
        var wx = (p0[0] - v0.tx) / v0.k, wy = (p0[1] - v0.ty) / v0.k;
        var k = Math.max(1, Math.min(8, v0.k * r));
        D.setView({ k: k, tx: p1[0] - wx * k, ty: p1[1] - wy * k });
      }
    });

    mq.addEventListener("change", function () { D.syncPhone(); revealActiveLink(); });
  }

  window.SynodikonMobile = { phone: phone, showChip: showChip };

  if (typeof state === "object" && state && state.vb && typeof applyViewBox === "function" && typeof svgEl !== "undefined") {
    initViewBoxMap();
  } else if (window.__dadishoMobile) {
    initDadisho(window.__dadishoMobile);
  }
})();
