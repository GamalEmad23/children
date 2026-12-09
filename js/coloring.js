/* ركن التلوين: رسم مشاهد الحكايات على الشاشة بالإصبع أو الماوس */
(function () {
  'use strict';

  var SCENES = [
    { id: 'soso',     title: 'سوسو على السطوح',       story: 'سوسو والنجمة الصغيرة' },
    { id: 'arnoub',   title: 'أرنوب في جحره',          story: 'أرنوب والظل الكبير' },
    { id: 'koko',     title: 'كوكو في الحديقة',        story: 'كوكو اللي عايز يطير' },
    { id: 'batboot',  title: 'بطبوط على الشط',         story: 'بطبوط والمركب الورق' },
    { id: 'felfel',   title: 'فلفل جانب الحوض',        story: 'فلفل والقمر اللي في المية' },
    { id: 'zaatar',   title: 'زعتر والصدفة على الشط',  story: 'زعتر والصدفة' },
    { id: 'semsem',   title: 'سمسم والفانوس',          story: 'سمسم والفانوس' },
    { id: 'zaghloul', title: 'زغلول والعش',            story: 'زغلول والعش' }
  ];

  var COLORS = ['#1c1c1c', '#8d99ae', '#e63946', '#ff7b00', '#ffd166', '#8ac926',
                '#2a9d8f', '#4cc9f0', '#4361ee', '#9d4edd', '#ff70a6', '#8d5524'];

  var SIZES = [0.012, 0.018, 0.026, 0.038, 0.055];

  function art(id) {
    return (window.COLORING_ART && window.COLORING_ART[id]) || ('assets/coloring/' + id + '.png');
  }

  var grid = document.getElementById('colorGrid');
  var painter = document.getElementById('painter');
  if (!grid || !painter) return;

  var img = document.getElementById('paintArt');
  var cv = document.getElementById('paintCanvas');
  var ctx = cv.getContext('2d');
  var paletteEl = document.getElementById('palette');
  var titleEl = document.getElementById('painterTitle');
  var storyEl = document.getElementById('painterStory');
  var brushEl = document.getElementById('brushSize');
  var eraserBtn = painter.querySelector('[data-eraser]');

  var strokes = [];
  var cur = null;
  var color = COLORS[2];
  var sizeIdx = 2;
  var erasing = false;
  var dpr = 1;

  function cardHTML(s) {
    return '<article class="color-card">' +
      '<a class="color-thumb" href="#' + s.id + '" data-open="' + s.id + '" aria-label="لوّن ' + s.title + '">' +
        '<img src="' + art(s.id) + '" alt="رسمة ' + s.title + ' للتلوين" loading="lazy" width="2100" height="1575">' +
      '</a>' +
      '<div class="color-card-body">' +
        '<span class="color-chip">' + s.story + '</span>' +
        '<h3>' + s.title + '</h3>' +
        '<button type="button" class="btn-color" data-open="' + s.id + '">لوّن الصورة</button>' +
      '</div>' +
    '</article>';
  }

  grid.innerHTML = SCENES.map(cardHTML).join('');

  paletteEl.innerHTML = COLORS.map(function (c, i) {
    return '<button type="button" class="swatch" data-color="' + c + '" style="background:' + c + '" aria-label="لون ' + (i + 1) + '" aria-pressed="false"></button>';
  }).join('');

  function setColor(c) {
    color = c;
    erasing = false;
    eraserBtn.setAttribute('aria-pressed', 'false');
    Array.prototype.forEach.call(paletteEl.children, function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-color') === c ? 'true' : 'false');
    });
  }

  function setEraser(on) {
    erasing = on;
    eraserBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (on) {
      Array.prototype.forEach.call(paletteEl.children, function (b) { b.setAttribute('aria-pressed', 'false'); });
    } else {
      setColor(color);
    }
  }

  function cssSize() {
    return { w: cv.width / dpr, h: cv.height / dpr };
  }

  function applyStrokeStyle(s) {
    var sz = cssSize();
    ctx.globalCompositeOperation = s.e ? 'destination-out' : 'source-over';
    ctx.strokeStyle = s.c;
    ctx.fillStyle = s.c;
    ctx.lineWidth = Math.max(1, s.w * sz.w);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }

  function drawDot(s, p) {
    var sz = cssSize();
    applyStrokeStyle(s);
    ctx.beginPath();
    ctx.arc(p[0] * sz.w, p[1] * sz.h, ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawSeg(s, a, b) {
    var sz = cssSize();
    applyStrokeStyle(s);
    ctx.beginPath();
    ctx.moveTo(a[0] * sz.w, a[1] * sz.h);
    ctx.lineTo(b[0] * sz.w, b[1] * sz.h);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
  }

  function redraw() {
    var sz = cssSize();
    ctx.clearRect(0, 0, sz.w, sz.h);
    strokes.forEach(function (s) {
      if (s.p.length === 1) { drawDot(s, s.p[0]); return; }
      for (var i = 1; i < s.p.length; i++) drawSeg(s, s.p[i - 1], s.p[i]);
    });
  }

  function resize() {
    if (!img.naturalWidth) return;
    var r = img.getBoundingClientRect();
    if (!r.width) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.style.width = r.width + 'px';
    cv.style.height = r.height + 'px';
    cv.width = Math.round(r.width * dpr);
    cv.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    redraw();
  }

  function pointOf(e) {
    var r = cv.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  }

  function open(id) {
    var s = null;
    SCENES.forEach(function (x) { if (x.id === id) s = x; });
    if (!s) return;
    strokes = [];
    cur = null;
    setEraser(false);
    titleEl.textContent = s.title;
    storyEl.textContent = s.story;
    img.alt = 'رسمة ' + s.title + ' للتلوين';
    painter.hidden = false;
    document.body.classList.add('painting');
    img.onload = function () { resize(); };
    img.src = art(s.id);
    resize();
    if (history.replaceState) history.replaceState(null, '', '#' + s.id);
    painter.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  function close() {
    painter.hidden = true;
    document.body.classList.remove('painting');
    if (history.replaceState) history.replaceState(null, '', location.pathname);
    grid.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  document.addEventListener('click', function (e) {
    var openBtn = e.target.closest('[data-open]');
    if (openBtn) { e.preventDefault(); open(openBtn.getAttribute('data-open')); return; }
    if (e.target.closest('[data-close]')) { close(); return; }
    if (e.target.closest('[data-print]')) { window.print(); return; }
    if (e.target.closest('[data-undo]')) { strokes.pop(); redraw(); return; }
    if (e.target.closest('[data-clear]')) { strokes = []; redraw(); return; }
    if (e.target.closest('[data-eraser]')) { setEraser(!erasing); return; }
    var sw = e.target.closest('.swatch');
    if (sw) setColor(sw.getAttribute('data-color'));
  });

  brushEl.addEventListener('input', function () {
    sizeIdx = Math.max(0, Math.min(SIZES.length - 1, parseInt(brushEl.value, 10) - 1));
  });

  cv.addEventListener('pointerdown', function (e) {
    if (painter.hidden) return;
    e.preventDefault();
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    cur = { c: color, w: SIZES[sizeIdx], e: erasing, p: [pointOf(e)] };
    strokes.push(cur);
    drawDot(cur, cur.p[0]);
  });

  cv.addEventListener('pointermove', function (e) {
    if (!cur) return;
    e.preventDefault();
    var p = pointOf(e);
    var last = cur.p[cur.p.length - 1];
    if (Math.abs(p[0] - last[0]) < 0.0015 && Math.abs(p[1] - last[1]) < 0.0015) return;
    cur.p.push(p);
    drawSeg(cur, last, p);
  });

  function endStroke() { cur = null; }
  cv.addEventListener('pointerup', endStroke);
  cv.addEventListener('pointercancel', endStroke);
  cv.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse' && e.buttons === 0) endStroke(); });

  var rt;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(resize, 150);
  });

  setColor(color);
  brushEl.value = String(sizeIdx + 1);

  if (location.hash.length > 1) open(location.hash.slice(1));
})();
