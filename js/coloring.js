/* ركن التلوين: اختار لون ودوس على أي جزء في الرسمة يتلوّن كله (مفيش فرشة) */
(function () {
  'use strict';

  var ART = window.COLORING_ART || {};
  var SCENES = window.COLORING_SCENES || [];
  var VB = window.COLORING_VB || [1600, 1000];
  var AR = VB[0] / VB[1];
  var SVGNS = 'http://www.w3.org/2000/svg';
  var STORE_KEY = 'horoofy-coloring-v2';
  var WHITE = '#ffffff';

  var COLORS = [
    ['#141414', 'أسود'], ['#6b6b6b', 'رمادي'], ['#8d5524', 'بني'], ['#e63946', 'أحمر'],
    ['#ff7b00', 'برتقالي'], ['#ffd166', 'أصفر'], ['#fff3b0', 'أصفر فاتح'], ['#8ac926', 'أخضر فاتح'],
    ['#1b7f3b', 'أخضر غامق'], ['#2a9d8f', 'أخضر مزرق'], ['#4cc9f0', 'سماوي'], ['#4361ee', 'أزرق'],
    ['#9d4edd', 'بنفسجي'], ['#ff70a6', 'وردي'], ['#ffd8b1', 'بيج'], [WHITE, 'أبيض']
  ];

  var grid = document.getElementById('colorGrid');
  var studio = document.getElementById('studio');
  var stage = document.getElementById('studioStage');
  var paletteEl = document.getElementById('palette');
  var titleEl = document.getElementById('studioTitle');
  var storyEl = document.getElementById('studioStory');
  var printArea = document.getElementById('printArea');
  if (!grid || !studio || !stage || !SCENES.length) return;

  var color = COLORS[3][0];
  var erasing = false;
  var current = null;
  var svgEl = null;
  var undo = [];
  var painting = false;
  var lastPainted = null;
  var zoomMode = false;
  var startPt = null;
  var pendingEl = null;
  var saved = {};

  try { saved = JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; } catch (e) { saved = {}; }

  function makeSvg(id, extraClass) {
    var svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + VB[0] + ' ' + VB[1]);
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    svg.setAttribute('xmlns', SVGNS);
    if (extraClass) svg.setAttribute('class', extraClass);
    svg.innerHTML = ART[id] || '';
    var parts = svg.querySelectorAll('.cp');
    for (var i = 0; i < parts.length; i++) parts[i].setAttribute('data-i', String(i));
    return svg;
  }

  function countParts(id) {
    var probe = makeSvg(id);
    return probe.querySelectorAll('.cp').length;
  }

  /* ---------- شبكة الرسمات ---------- */
  var cards = SCENES.map(function (s) {
    var card = document.createElement('article');
    card.className = 'color-card';
    var thumb = document.createElement('button');
    thumb.type = 'button';
    thumb.className = 'color-thumb';
    thumb.setAttribute('data-open', s.id);
    thumb.setAttribute('aria-label', 'لوّن ' + s.title);
    var mini = makeSvg(s.id, 'thumb-svg');
    mini.setAttribute('aria-hidden', 'true');
    thumb.appendChild(mini);
    var body = document.createElement('div');
    body.className = 'color-card-body';
    body.innerHTML = '<span class="color-chip">' + s.story + '</span><h3>' + s.title + '</h3>' +
      '<span class="color-count">' + countParts(s.id) + ' جزء يتلوّن لوحده</span>' +
      '<button type="button" class="btn-color" data-open="' + s.id + '">لوّنها دلوقتي</button>';
    card.appendChild(thumb);
    card.appendChild(body);
    grid.appendChild(card);
    return card;
  });

  /* ---------- الباليتة ---------- */
  COLORS.forEach(function (c, i) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'swatch';
    b.style.background = c[0];
    b.setAttribute('data-color', c[0]);
    b.setAttribute('aria-label', c[1]);
    b.setAttribute('aria-pressed', 'false');
    b.setAttribute('title', c[1]);
    paletteEl.appendChild(b);
  });

  function setColor(c) {
    color = c;
    erasing = false;
    var er = studio.querySelector('[data-eraser]');
    if (er) er.setAttribute('aria-pressed', 'false');
    Array.prototype.forEach.call(paletteEl.children, function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-color') === c ? 'true' : 'false');
    });
  }

  function setEraser(on) {
    erasing = on;
    studio.querySelector('[data-eraser]').setAttribute('aria-pressed', on ? 'true' : 'false');
    if (on) {
      Array.prototype.forEach.call(paletteEl.children, function (b) { b.setAttribute('aria-pressed', 'false'); });
    } else {
      setColor(color);
    }
  }

  /* ---------- التلوين ---------- */
  function save() {
    if (!current || !svgEl) return;
    var map = {};
    var parts = svgEl.querySelectorAll('.cp');
    for (var i = 0; i < parts.length; i++) {
      var f = parts[i].style.fill;
      if (f) map[parts[i].getAttribute('data-i')] = f;
    }
    saved[current] = map;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(saved)); } catch (e) {}
  }

  function applySaved() {
    var map = saved[current];
    if (!map) return;
    var parts = svgEl.querySelectorAll('.cp');
    for (var i = 0; i < parts.length; i++) {
      var f = map[parts[i].getAttribute('data-i')];
      if (f) parts[i].style.fill = f;
    }
  }

  function paint(el) {
    if (!el || !el.classList || !el.classList.contains('cp')) return;
    var next = erasing ? WHITE : color;
    if ((el.style.fill || WHITE) === next) return;
    undo.push({ el: el, prev: el.style.fill || '' });
    el.style.fill = next;
    save();
  }

  function fitStage() {
    if (!svgEl) return;
    var sw = stage.clientWidth, sh = stage.clientHeight;
    if (zoomMode) {
      var zw = Math.max(sw * 1.8, 520);
      svgEl.style.width = Math.round(zw) + 'px';
      svgEl.style.height = Math.round(zw / AR) + 'px';
    } else {
      var w = Math.min(sw - 10, (sh - 10) * AR);
      w = Math.max(120, w);
      svgEl.style.width = Math.round(w) + 'px';
      svgEl.style.height = Math.round(w / AR) + 'px';
    }
  }

  function paintAt(x, y) {
    var el = document.elementFromPoint(x, y);
    if (el === lastPainted) return;
    lastPainted = el;
    paint(el);
  }

  /* ---------- فتح/قفل ---------- */
  function open(id) {
    var scene = null;
    SCENES.forEach(function (s) { if (s.id === id) scene = s; });
    if (!scene) return;
    current = id;
    undo = [];
    titleEl.textContent = scene.title;
    storyEl.textContent = scene.story;
    stage.innerHTML = '';
    svgEl = makeSvg(id);
    svgEl.setAttribute('role', 'img');
    svgEl.setAttribute('aria-label', 'رسمة ' + scene.title + ' للتلوين');
    stage.appendChild(svgEl);
    applySaved();
    zoomMode = false;
    stage.classList.remove('zoomed');
    var zb = studio.querySelector('[data-zoom]');
    if (zb) zb.setAttribute('aria-pressed', 'false');
    studio.hidden = false;
    document.body.classList.add('studio-open');
    fitStage();
    setEraser(false);
    try { if (history.replaceState) history.replaceState(null, '', '#' + id); } catch (err) {}
    var closeBtn = studio.querySelector('[data-close]');
    if (closeBtn) closeBtn.focus();
  }

  function close() {
    studio.hidden = true;
    stage.innerHTML = '';
    svgEl = null;
    current = null;
    document.body.classList.remove('studio-open');
    try { if (history.replaceState) history.replaceState(null, '', location.pathname + location.search); } catch (err) {}
  }

  function printScene() {
    if (!svgEl) return;
    printArea.innerHTML = '';
    var clone = svgEl.cloneNode(true);
    clone.removeAttribute('class');
    clone.removeAttribute('role');
    clone.removeAttribute('aria-label');
    printArea.appendChild(clone);
    window.print();
  }

  /* ---------- أحداث ---------- */
  grid.addEventListener('click', function (e) {
    var b = e.target.closest('[data-open]');
    if (!b) return;
    e.preventDefault();
    open(b.getAttribute('data-open'));
  });

  studio.addEventListener('click', function (e) {
    if (e.target.closest('[data-close]')) { close(); return; }
    if (e.target.closest('[data-print]')) { printScene(); return; }
    if (e.target.closest('[data-undo]')) {
      var step = undo.pop();
      if (step) { step.el.style.fill = step.prev; save(); }
      return;
    }
    if (e.target.closest('[data-clear]')) {
      var parts = svgEl ? svgEl.querySelectorAll('.cp') : [];
      for (var i = 0; i < parts.length; i++) {
        if (parts[i].style.fill) {
          undo.push({ el: parts[i], prev: parts[i].style.fill });
          parts[i].style.fill = '';
        }
      }
      save();
      return;
    }
    if (e.target.closest('[data-zoom]')) {
      zoomMode = !zoomMode;
      stage.classList.toggle('zoomed', zoomMode);
      e.target.closest('[data-zoom]').setAttribute('aria-pressed', zoomMode ? 'true' : 'false');
      fitStage();
      return;
    }
    if (e.target.closest('[data-eraser]')) { setEraser(!erasing); return; }
    var sw = e.target.closest('.swatch');
    if (sw) setColor(sw.getAttribute('data-color'));
  });

  stage.addEventListener('pointerdown', function (e) {
    if (!svgEl || e.button > 0) return;
    painting = true;
    lastPainted = null;
    startPt = { x: e.clientX, y: e.clientY };
    if (zoomMode) { pendingEl = document.elementFromPoint(e.clientX, e.clientY); return; }
    paintAt(e.clientX, e.clientY);
  });
  stage.addEventListener('pointermove', function (e) {
    if (!painting || zoomMode) return;
    if (e.pointerType === 'mouse' && e.buttons === 0) { painting = false; return; }
    paintAt(e.clientX, e.clientY);
  });
  stage.addEventListener('pointerup', function (e) {
    if (painting && zoomMode && startPt && pendingEl) {
      var dx = Math.abs(e.clientX - startPt.x), dy = Math.abs(e.clientY - startPt.y);
      if (dx < 10 && dy < 10) paint(pendingEl);
    }
    painting = false; lastPainted = null; pendingEl = null; startPt = null;
  });
  ['pointercancel', 'pointerleave'].forEach(function (ev) {
    stage.addEventListener(ev, function () { painting = false; lastPainted = null; pendingEl = null; startPt = null; });
  });
  window.addEventListener('blur', function () { painting = false; });
  var fitTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(fitTimer);
    fitTimer = setTimeout(fitStage, 120);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !studio.hidden) close();
  });

  window.addEventListener('hashchange', function () {
    var id = location.hash.slice(1);
    if (id && ART[id]) open(id);
    else if (!id && !studio.hidden) close();
  });

  setColor(color);
  if (location.hash.length > 1) {
    var id = location.hash.slice(1);
    if (ART[id]) open(id);
  }
})();
