/* ركن التلوين — تلوين بالدوس على أي جزء مقفول في الرسمة */
(function () {
  'use strict';

  var SCENES = [
    { id: 'soso', title: 'سوسو على السطوح', story: 'سوسو والنجمة الصغيرة' },
    { id: 'arnoub', title: 'أرنوب في المرج', story: 'أرنوب والأرنبة' },
    { id: 'koko', title: 'كوكو على الشجرة', story: 'كوكو اللي عايز يطير' },
    { id: 'batboot', title: 'بطبوط في البركة', story: 'بطبوط والمركب' },
    { id: 'semsem', title: 'سمسم والفانوس', story: 'سمسم والفانوس' },
    { id: 'zaghloul', title: 'زغلول والكتاكيت', story: 'زغلول في العش' },
    { id: 'felfel', title: 'فلفل في الحوض', story: 'فلفل والسمكة' },
    { id: 'zaatar', title: 'زعتر على البحر', story: 'زعتر والبحر' },
    { id: 'balloon', title: 'البالونات في السما', story: 'رحلة البالون' },
    { id: 'numbers', title: 'سلة الفواكه', story: 'الفواكه والأرقام' }
  ];

  var BASE = 'images/coloring/';
  var STORE = 'coloring.v9.';
  var PALETTE = ['#ef4444', '#f97316', '#f59e0b', '#fde047', '#a3e635', '#22c55e',
    '#14b8a6', '#38bdf8', '#3b82f6', '#8b5cf6', '#ec4899', '#b45309',
    '#78350f', '#9ca3af', '#ffffff', '#111827'];

  var grid = document.getElementById('colorGrid');
  var studio = document.getElementById('studio');
  var stage = document.getElementById('studioStage');
  var canvas = document.getElementById('paintCanvas');
  var ctx = canvas.getContext('2d');
  var paletteEl = document.getElementById('palette');
  var titleEl = document.getElementById('studioTitle');
  var storyEl = document.getElementById('studioStory');
  var printArea = document.getElementById('printArea');

  var color = PALETTE[0];
  var eraser = false;

  /* ---------- الصفحة ---------- */
  SCENES.forEach(function (sc) {
    var fig = document.createElement('figure');
    fig.className = 'color-card';
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'color-thumb';
    b.setAttribute('data-open', sc.id);
    b.setAttribute('aria-label', 'لوّن ' + sc.title);
    var im = document.createElement('img');
    im.src = BASE + sc.id + '.png';
    im.alt = sc.title;
    im.loading = 'lazy';
    b.appendChild(im);
    var cap = document.createElement('figcaption');
    cap.textContent = sc.title;
    fig.appendChild(b);
    fig.appendChild(cap);
    grid.appendChild(fig);
  });

  PALETTE.forEach(function (c, i) {
    var s = document.createElement('button');
    s.type = 'button';
    s.className = 'swatch';
    s.style.background = c;
    s.setAttribute('aria-label', 'لون');
    s.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
    s.addEventListener('click', function () {
      color = c;
      setEraser(false);
      [].forEach.call(paletteEl.children, function (n) { n.setAttribute('aria-pressed', 'false'); });
      s.setAttribute('aria-pressed', 'true');
    });
    paletteEl.appendChild(s);
  });

  var want = new URLSearchParams(location.search).get('scene');
  if (want && SCENES.some(function (x) { return x.id === want; })) {
    setTimeout(function () { openScene(want); }, 0);
  }

  grid.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-open]') : null;
    if (b) openScene(b.getAttribute('data-open'));
  });

  studio.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-close],[data-zoom],[data-print],[data-save],[data-eraser],[data-undo],[data-clear]') : null;
    if (!t) return;
    if (t.hasAttribute('data-close')) closeScene();
    else if (t.hasAttribute('data-zoom')) toggleZoom(t);
    else if (t.hasAttribute('data-print')) printScene();
    else if (t.hasAttribute('data-save')) saveScene();
    else if (t.hasAttribute('data-eraser')) setEraser(!eraser);
    else if (t.hasAttribute('data-undo')) undo();
    else if (t.hasAttribute('data-clear')) clearAll();
  });

  function setEraser(v) {
    eraser = v;
    var b = studio.querySelector('[data-eraser]');
    if (b) b.setAttribute('aria-pressed', v ? 'true' : 'false');
  }

  /* ---------- حالة الرسمة ---------- */
  var S = null;         /* {id,W,H,line,stamp,stampId,paintCtx,paintImg,lineCv,actions,undo} */
  var view = { s: 1, tx: 0, ty: 0 };
  var zoomed = false;
  var autoFit = true;

  function openScene(id) {
    var sc = SCENES.filter(function (x) { return x.id === id; })[0];
    if (!sc) return;
    titleEl.textContent = sc.title;
    storyEl.textContent = sc.story || '';
    storyEl.style.display = (sc.story && sc.story !== sc.title) ? '' : 'none';
    if (window.HoroofyResume) window.HoroofyResume.saveColoring({ id: sc.id, title: sc.title });
    studio.hidden = false;
    document.body.style.overflow = 'hidden';
    var img = new Image();
    img.onload = function () { setup(sc, img); };
    img.onerror = function () { storyEl.textContent = 'مش قادر أحمّل الرسمة'; };
    img.src = BASE + id + '.png';
  }

  function closeScene() {
    studio.hidden = true;
    document.body.style.overflow = '';
    S = null;
  }

  function setup(sc, img) {
    var W = img.naturalWidth, H = img.naturalHeight;
    var tmp = document.createElement('canvas');
    tmp.width = W; tmp.height = H;
    var tctx = tmp.getContext('2d');
    tctx.drawImage(img, 0, 0);
    var src = tctx.getImageData(0, 0, W, H).data;

    var line = new Uint8Array(W * H);
    var lineImg = tctx.createImageData(W, H);
    var ld = lineImg.data;
    for (var i = 0, p = 0; i < W * H; i++, p += 4) {
      var dark = src[p] < 128;
      line[i] = dark ? 1 : 0;
      if (dark) { ld[p] = 17; ld[p + 1] = 24; ld[p + 2] = 39; ld[p + 3] = 255; }
    }
    var lineCv = document.createElement('canvas');
    lineCv.width = W; lineCv.height = H;
    lineCv.getContext('2d').putImageData(lineImg, 0, 0);

    var paintCv = document.createElement('canvas');
    paintCv.width = W; paintCv.height = H;
    var paintCtx = paintCv.getContext('2d');
    var paintImg = paintCtx.createImageData(W, H);

    S = {
      id: sc.id, W: W, H: H, line: line, stamp: new Int32Array(W * H), stampId: 0,
      paintCv: paintCv, paintCtx: paintCtx, paintImg: paintImg, lineCv: lineCv,
      actions: [], undo: []
    };

    var saved = loadSaved(sc.id);
    saved.forEach(function (a) { applyFill(a.x, a.y, a.c, false); });
    S.actions = saved.slice();

    fit();
    render();
    requestAnimationFrame(function () { fit(); render(); });
    setTimeout(function () { fit(); render(); }, 260);
  }

  function computeFit() {
    var cw = stage.clientWidth || 360, ch = stage.clientHeight || 520;
    var s = Math.min(cw / S.W, ch / S.H);
    view.s = s;
    view.tx = (cw - S.W * s) / 2;
    view.ty = (ch - S.H * s) / 2;
  }

  function fit() {
    computeFit();
    autoFit = true;
    zoomed = false;
    var zb = studio.querySelector('[data-zoom]');
    if (zb) zb.setAttribute('aria-pressed', 'false');
  }

  function toggleZoom(btn) {
    if (!S) return;
    var cw = stage.clientWidth, ch = stage.clientHeight;
    if (zoomed) { fit(); }
    else {
      var s = Math.min(cw / S.W, ch / S.H) * 2.2;
      view.s = s;
      view.tx = (cw - S.W * s) / 2;
      view.ty = (ch - S.H * s) / 2;
      zoomed = true;
      autoFit = false;
      btn.setAttribute('aria-pressed', 'true');
    }
    render();
  }

  function render() {
    if (!S) return;
    if (autoFit) computeFit();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var cw = stage.clientWidth, ch = stage.clientHeight;
    var bw = Math.max(1, Math.round(cw * dpr)), bh = Math.max(1, Math.round(ch * dpr));
    if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#f4ece0';
    ctx.fillRect(0, 0, bw, bh);
    ctx.setTransform(dpr * view.s, 0, 0, dpr * view.s, dpr * view.tx, dpr * view.ty);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, S.W, S.H);
    ctx.drawImage(S.paintCv, 0, 0);
    ctx.drawImage(S.lineCv, 0, 0);
  }

  /* ---------- التلوين ---------- */
  function hexRGB(h) {
    return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  }

  function applyFill(px, py, hex, record) {
    if (!S) return false;
    var W = S.W, H = S.H;
    var x0 = Math.round(px), y0 = Math.round(py);
    if (x0 < 0 || y0 < 0 || x0 >= W || y0 >= H) return false;
    if (S.line[y0 * W + x0]) return false;

    var id = ++S.stampId;
    var stamp = S.stamp, line = S.line;
    var out = [];
    var stack = [x0, y0];
    while (stack.length) {
      var y = stack.pop(), x = stack.pop();
      var xl = x;
      while (xl > 0 && !line[y * W + xl - 1] && stamp[y * W + xl - 1] !== id) xl--;
      var spanUp = false, spanDown = false;
      for (var xx = xl; xx < W; xx++) {
        var p = y * W + xx;
        if (line[p] || stamp[p] === id) break;
        stamp[p] = id;
        out.push(p);
        if (y > 0) {
          var q = p - W;
          if (!line[q] && stamp[q] !== id) { if (!spanUp) { stack.push(xx, y - 1); spanUp = true; } }
          else spanUp = false;
        }
        if (y < H - 1) {
          var q2 = p + W;
          if (!line[q2] && stamp[q2] !== id) { if (!spanDown) { stack.push(xx, y + 1); spanDown = true; } }
          else spanDown = false;
        }
      }
    }
    if (!out.length) return false;

    var rgb = hexRGB(hex);
    var d = S.paintImg.data;
    var prev = new Uint32Array(out.length);
    var dv = new DataView(d.buffer);
    for (var i = 0; i < out.length; i++) {
      var pi = out[i], o = pi * 4;
      prev[i] = dv.getUint32(o);
      d[o] = rgb[0]; d[o + 1] = rgb[1]; d[o + 2] = rgb[2]; d[o + 3] = 255;
    }
    S.paintCtx.putImageData(S.paintImg, 0, 0);

    if (record) {
      S.undo.push({ idx: Int32Array.from(out), prev: prev });
      if (S.undo.length > 12) S.undo.shift();
      S.actions.push({ x: x0, y: y0, c: hex });
      save(S.id, S.actions);
    }
    render();
    return true;
  }

  function undo() {
    if (!S || !S.undo.length) return;
    var step = S.undo.pop();
    var d = S.paintImg.data;
    var dv = new DataView(d.buffer);
    for (var i = 0; i < step.idx.length; i++) dv.setUint32(step.idx[i] * 4, step.prev[i]);
    S.paintCtx.putImageData(S.paintImg, 0, 0);
    S.actions.pop();
    save(S.id, S.actions);
    render();
  }

  function clearAll() {
    if (!S) return;
    S.paintImg = S.paintCtx.createImageData(S.W, S.H);
    S.paintCtx.putImageData(S.paintImg, 0, 0);
    S.actions = [];
    S.undo = [];
    save(S.id, []);
    render();
  }

  function save(id, actions) {
    try {
      if (actions.length) localStorage.setItem(STORE + id, JSON.stringify(actions));
      else localStorage.removeItem(STORE + id);
    } catch (e) { /* ممتلئ */ }
  }

  function loadSaved(id) {
    try {
      var raw = localStorage.getItem(STORE + id);
      if (!raw) return [];
      var a = JSON.parse(raw);
      return Array.isArray(a) ? a : [];
    } catch (e) { return []; }
  }

  /* ---------- اللمس والتكبير ---------- */
  var ptrs = new Map();
  var pinch = null;
  var drag = null;

  function cssPoint(e) {
    var r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  canvas.addEventListener('pointerdown', function (e) {
    if (!S) return;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    var p = cssPoint(e);
    ptrs.set(e.pointerId, p);
    if (ptrs.size === 2) {
      var two = Array.from(ptrs.values());
      pinch = {
        d: Math.hypot(two[0].x - two[1].x, two[0].y - two[1].y),
        s: view.s, tx: view.tx, ty: view.ty,
        mx: (two[0].x + two[1].x) / 2, my: (two[0].y + two[1].y) / 2
      };
      drag = null;
    } else if (ptrs.size === 1) {
      drag = { sx: p.x, sy: p.y, tx: view.tx, ty: view.ty, moved: false };
    }
  });

  canvas.addEventListener('pointermove', function (e) {
    if (!S || !ptrs.has(e.pointerId)) return;
    var p = cssPoint(e);
    ptrs.set(e.pointerId, p);
    if (pinch && ptrs.size >= 2) {
      var two = Array.from(ptrs.values());
      var d = Math.hypot(two[0].x - two[1].x, two[0].y - two[1].y) || 1;
      var k = Math.max(0.4, Math.min(9, (pinch.s * d) / pinch.d)) / pinch.s;
      var ns = pinch.s * k;
      var mx = (two[0].x + two[1].x) / 2, my = (two[0].y + two[1].y) / 2;
      view.s = ns;
      autoFit = false;
      view.tx = mx - (pinch.mx - pinch.tx) * k;
      view.ty = my - (pinch.my - pinch.ty) * k;
      render();
    } else if (drag) {
      var dx = p.x - drag.sx, dy = p.y - drag.sy;
      if (!drag.moved && Math.hypot(dx, dy) > 6) drag.moved = true;
      if (drag.moved) {
        view.tx = drag.tx + dx;
        view.ty = drag.ty + dy;
        autoFit = false;
        render();
      }
    }
  });

  function endPointer(e) {
    if (!S) return;
    var had = ptrs.has(e.pointerId);
    var p = cssPoint(e);
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch = null;
    if (had && drag && !drag.moved && ptrs.size === 0 && e.type === 'pointerup') {
      var ix = (p.x - view.tx) / view.s;
      var iy = (p.y - view.ty) / view.s;
      applyFill(ix, iy, eraser ? '#ffffff' : color, true);
    }
    if (ptrs.size === 0) drag = null;
  }

  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  /* ---------- الحفظ في الصور ---------- */
  function toast(msg, ms) {
    var old = stage.querySelector('.toast');
    if (old) old.parentNode.removeChild(old);
    var d = document.createElement('div');
    d.className = 'toast';
    d.textContent = msg;
    stage.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, ms || 3800);
  }

  function saveScene() {
    if (!S) return;
    var c = document.createElement('canvas');
    c.width = S.W; c.height = S.H;
    var g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, S.W, S.H);
    g.drawImage(S.paintCv, 0, 0);
    g.drawImage(S.lineCv, 0, 0);
    var name = 'haroofi-coloring-' + S.id + '.png';
    var done = function (href, revoke) {
      var a = document.createElement('a');
      a.href = href;
      a.download = name;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        if (a.parentNode) a.parentNode.removeChild(a);
        if (revoke) URL.revokeObjectURL(href);
      }, 5000);
      toast('الصورة اتحفظت. لو مش لاقيها في الصور، دوس مطوّل على الصورة واختار «حفظ».', 5200);
    };
    if (c.toBlob) {
      c.toBlob(function (b) { if (b) done(URL.createObjectURL(b), true); else done(c.toDataURL('image/png'), false); }, 'image/png');
    } else {
      done(c.toDataURL('image/png'), false);
    }
  }

  /* ---------- الطباعة ---------- */
  function printScene() {
    if (!S) return;
    var c = document.createElement('canvas');
    c.width = S.W; c.height = S.H;
    var g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, S.W, S.H);
    g.drawImage(S.paintCv, 0, 0);
    g.drawImage(S.lineCv, 0, 0);
    printArea.innerHTML = '';
    var im = new Image();
    im.src = c.toDataURL('image/png');
    im.onload = function () { printArea.appendChild(im); window.print(); };
  }

  /* ---------- إعادة الرسم عند تغيّر الحجم ---------- */
  var rt;
  if (window.ResizeObserver) {
    new ResizeObserver(function () {
      if (!S) return;
      fit(); render();
    }).observe(stage);
  }
  window.addEventListener('resize', function () {
    if (!S) return;
    clearTimeout(rt);
    rt = setTimeout(function () { fit(); render(); }, 150);
  });
})();
