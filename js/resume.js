/* كمّل من حيث وقفت — حفظ آخر موضع في الحكايات والتلوين على الجهاز */
(function () {
  'use strict';
  var KEY = 'horoofy-resume-v1';

  function read() {
    try { var v = JSON.parse(localStorage.getItem(KEY)); return v && typeof v === 'object' ? v : {}; }
    catch (e) { return {}; }
  }
  function write(v) {
    try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {}
  }
  function clock(t) {
    t = Math.max(0, Math.round(Number(t) || 0));
    var m = Math.floor(t / 60), s = t % 60;
    return m + ':' + (s < 10 ? '0' + s : s);
  }

  var API = {
    clock: clock,
    story: function () { var v = read(); return v.story || null; },
    saveStory: function (o) {
      if (!o || !o.id) return;
      var v = read();
      o.ts = Date.now();
      v.story = o;
      write(v);
    },
    coloring: function () { var v = read(); return v.coloring || null; },
    saveColoring: function (o) {
      if (!o || !o.id) return;
      var v = read();
      o.ts = Date.now();
      v.coloring = o;
      write(v);
    }
  };
  window.HoroofyResume = API;

  var CSS = ''
    + '.resume-wrap{margin:16px auto 4px;max-width:760px;padding:0 12px}'
    + '.resume-card{display:flex;align-items:center;gap:12px;background:#fff;border:2px solid #f5d98a;'
    + 'border-radius:18px;padding:12px 14px;box-shadow:0 6px 0 #fbeecb;text-decoration:none;color:#3d2f1b}'
    + '.resume-card+.resume-card{margin-top:10px}'
    + '.resume-ico{flex:0 0 auto;width:44px;height:44px;border-radius:50%;background:#f5b301;color:#16233d;'
    + 'display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:800}'
    + '.resume-txt{flex:1 1 auto;min-width:0;text-align:right}'
    + '.resume-txt b{display:block;font:800 16px/1.3 Cairo,system-ui,sans-serif}'
    + '.resume-txt small{display:block;font:400 13px/1.4 Cairo,system-ui,sans-serif;color:#8a7a5e;'
    + 'display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}'
    + '.resume-go{flex:0 0 auto;font-size:18px;color:#b09a6d}';

  function injectCss() {
    if (document.getElementById('resumeCss')) return;
    var st = document.createElement('style');
    st.id = 'resumeCss';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  function card(href, ico, title, sub) {
    return '<a class="resume-card" href="' + href + '">'
      + '<span class="resume-ico" aria-hidden="true">' + ico + '</span>'
      + '<span class="resume-txt"><b>' + title + '</b><small>' + sub + '</small></span>'
      + '<span class="resume-go" aria-hidden="true">←</span></a>';
  }

  function mount() {
    var onColoring = !!document.getElementById('colorGrid');
    var s = onColoring ? null : API.story();
    var c = API.coloring();
    if (!s && !c) return;

    var anchor = document.getElementById('storyShelf') || document.getElementById('colorGrid');
    var host = null;
    if (anchor && anchor.parentNode) host = anchor.parentNode, anchor = anchor;
    else {
      var sec = document.querySelector('main .section');
      host = sec ? sec.parentNode : null;
    }
    if (!host) return;

    injectCss();
    var wrap = document.createElement('section');
    wrap.className = 'resume-wrap';
    wrap.setAttribute('aria-label', 'كمّل من حيث وقفت');
    var html = '';
    if (s) {
      var where = s.kind === 'video'
        ? (s.time ? 'واقف عند ' + clock(s.time) : 'الحكاية كاملة')
        : (s.scene ? 'المشهد ' + (s.scene + 1) + (s.sceneTotal ? ' من ' + s.sceneTotal : '') : '');
      html += card('story.html?id=' + encodeURIComponent(s.id), '▶',
        'كمّل من حيث وقفت', '«' + (s.title || '') + '»' + (where ? ' — ' + where : ''));
    }
    if (c) {
      html += card('coloring.html?scene=' + encodeURIComponent(c.id), '🎨',
        'كمّل تلوينك', '«' + (c.title || '') + '» بألوانك المحفوظة');
    }
    wrap.innerHTML = html;
    host.insertBefore(wrap, anchor || host.firstChild);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
