/* حكايات حروفي: مكتبة القصص وقارئ المشاهد. كل مشهد صورة ونص وصوت راوي، والقارئ بيقلب لوحده لو الطفل سابها. */
(() => {
  const KEY = 'horoofy-stories-v1';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const stories = window.STORIES || [];
  // أرقام لاتينية عشان العدّ يبان صح (٥ العربية بتتقري صفر)
  const num = n => String(n);
  // أي حكاية ليها ملف فيديو أو أجزاء فيديو بتتحسب فيديو كامل، والباقي مشاهد صور
  const isVideoStory = story => !!(story.video || (Array.isArray(story.videos) && story.videos.length));
  // مدة الحكاية الحقيقية بالدقيقة:الثانية، من غير ما نلمس الأرقام العربية
  const videoLabel = story => {
    const d = Number(story.duration);
    if (!Number.isFinite(d) || d <= 0) return 'فيديو الحكاية كاملة · بصوت راوي';
    let m = Math.floor(d / 60);
    let sec = Math.round(d % 60);
    if (sec === 60) { m += 1; sec = 0; }
    return `فيديو ${num(m)}:${sec < 10 ? '0' + num(sec) : num(sec)} · بصوت راوي`;
  };

  function readProgress() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY));
      return v && typeof v === 'object' ? v : {};
    } catch { return {}; }
  }
  function saveScene(id, index) {
    const p = readProgress();
    const prev = Number.isFinite(p[id]) ? p[id] : -1;
    if (index > prev) {
      p[id] = index;
      try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {}
    }
  }

  function initLibrary() {
    const shelf = $('#storyShelf');
    if (!shelf) return;
    const progress = readProgress();
    shelf.innerHTML = stories.map(story => {
      const total = story.scenes.length;
      const video = isVideoStory(story);
      const done = Number.isFinite(progress[story.id]) ? progress[story.id] + 1 : 0;
      const state = done >= total ? `<span class="story-state done">خلصتها كلها ✓</span>`
        : !video && done > 0 ? `<span class="story-state">كملت ${num(done)} من ${num(total)}</span>` : '';
      return `<a class="story-card" href="story.html?id=${story.id}">
        <span class="story-cover"><img src="${story.scenes[0].img}" alt="غلاف حكاية ${story.title}" loading="lazy">${video ? '<span class="story-cover-badge">▶ حكاية بصوت</span>' : ''}</span>
        <span class="story-body">
          <span class="story-meta">${video ? videoLabel(story) : num(total) + ' مشاهد · بصوت راوي'}</span>
          <strong class="story-title">${story.title}</strong>
          <span class="story-tagline">${story.tagline}</span>
          <span class="story-foot">${state}<span class="story-cta">ابدأ الحكاية ←</span></span>
        </span>
      </a>`;
    }).join('');
  }

  let forceStills = false;

  // تشغيل الحكاية كاملة: الأجزاء بتتسلسل كأنها ملف واحد، والعدّاد والمسار على طول الحكاية
  const clock = sec => {
    const s = Math.max(0, Math.round(Number(sec) || 0));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  const cum = arr => {
    const out = [];
    let t = 0;
    for (const d of arr) { out.push(t); t += Number(d) || 0; }
    return out;
  };
  const durCache = new Map();
  function loadDurations(parts) {
    const key = parts.join('|');
    if (durCache.has(key)) return Promise.resolve(durCache.get(key));
    const one = src => new Promise(res => {
      const v = document.createElement('video');
      v.preload = 'metadata';
      v.muted = true;
      v.setAttribute('playsinline', '');
      v.style.cssText = 'position:fixed;left:-9999px;top:0;width:2px;height:2px;opacity:0;pointer-events:none';
      let done = false;
      const fin = x => {
        if (done) return;
        done = true;
        v.removeAttribute('src');
        try { v.load(); } catch (e) {}
        v.remove();
        res(x);
      };
      v.onloadedmetadata = () => fin(Number(v.duration) || 0);
      v.onerror = () => fin(0);
      setTimeout(() => fin(0), 20000);
      document.body.appendChild(v);
      v.src = src;
    });
    return (async () => {
      const out = [];
      for (const src of parts) out.push(await one(src));
      durCache.set(key, out);
      return out;
    })();
  }
  const PLAYER_CSS = `
.story-video{cursor:pointer;width:100%;display:block;border-radius:14px;background:#000}
.story-player{display:flex;align-items:center;gap:12px;margin-top:10px;direction:ltr}
.player-toggle{flex:0 0 auto;width:46px;height:46px;border-radius:50%;border:0;background:#f5b301;color:#16233d;font-size:17px;font-weight:800;cursor:pointer;line-height:1;padding:0}
.player-time{flex:0 0 auto;font-family:Cairo,sans-serif;font-size:15px;font-weight:700;color:#16233d;min-width:46px;text-align:center;font-variant-numeric:tabular-nums}
.player-seek{flex:1 1 auto;-webkit-appearance:none;appearance:none;height:9px;border-radius:999px;background:#e6dcc6;outline:none;margin:0;cursor:pointer}
.player-seek::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:20px;height:20px;border-radius:50%;background:#16233d;border:3px solid #f5b301;cursor:pointer}
.player-seek::-moz-range-thumb{width:20px;height:20px;border-radius:50%;background:#16233d;border:3px solid #f5b301;cursor:pointer}
.resume-now{display:block;width:100%;margin:0 0 10px;text-align:center}
.resume-now[hidden]{display:none}
`;
  function ensurePlayerCss() {
    if (document.getElementById('storyPlayerCss')) return;
    const st = document.createElement('style');
    st.id = 'storyPlayerCss';
    st.textContent = PLAYER_CSS;
    document.head.appendChild(st);
  }

  // وضع الفيديو: الحكاية كلها بملف واحد أو بأجزاء بتتسلسل، ولو الملف مش حمل بنرجع للمشاهد المصوّرة
  function buildVideo(story, stage, onFail) {
    ensurePlayerCss();
    const poster = story.scenes[0] ? story.scenes[0].img : '';
    const here = stories.findIndex(s => s.id === story.id);
    // آخر حكاية في المكتبة مفيهاش "اللي بعدها"، عشان ما نرجّعش الطفل لأول حكاية من غير ما يقصد
    const nextStory = here >= 0 && here + 1 < stories.length ? stories[here + 1] : null;
    const nextLink = nextStory
      ? `<a class="btn secondary" href="story.html?id=${nextStory.id}">الحكاية اللي بعدها: ${nextStory.title}</a>` : '';
    const parts = (Array.isArray(story.videos) && story.videos.length) ? story.videos.slice() : [story.video];
    let durs = (Array.isArray(story.durations) && story.durations.length === parts.length) ? story.durations.map(Number) : null;
    let total = durs ? durs.reduce((a, b) => a + b, 0) : (Number(story.duration) || 0);
    let offsets = durs ? cum(durs) : null;
    let part = 0;
    let dragging = false;
    let firstFailed = false;
    let pending = null;   // الوقت اللي طلبناه، بيفضل معروض لحد ما الجزء الجديد يحمّل
    stage.innerHTML = `
      <button class="resume-now btn primary" type="button" data-resume hidden></button>
      <div class="story-video-wrap">
        <video class="story-video" playsinline preload="metadata" poster="${poster}" src="${parts[0]}">
          <img class="scene-art" src="${poster}" alt="غلاف حكاية ${story.title}">
        </video>
        <div class="story-player">
          <button class="player-toggle" type="button" data-toggle aria-label="شغّل الحكاية">▶</button>
          <span class="player-time" data-now>0:00</span>
          <input class="player-seek" data-seek type="range" min="0" max="1000" step="1" value="0" dir="ltr" aria-label="مقدّم الحكاية">
          <span class="player-time" data-total>${clock(total)}</span>
        </div>
        <p class="story-video-note">الحكاية كاملة بصوت الراوي. شغّل الفيديو واسمعها من الأول للآخر.</p>
        <div class="story-end story-end-video" hidden data-end>
          <span class="story-end-star">★</span>
          <p>خلصت حكاية «${story.title}»!</p>
          <div class="story-end-actions">
            <button class="btn primary" type="button" data-again>اسمعها من الأول</button>
            ${nextLink}
            <a class="btn secondary" href="stories.html">كل الحكايات</a>
          </div>
        </div>
      </div>`;
    const video = $('.story-video', stage);
    if (!video) { onFail(); return; }
    const nowEl = $('[data-now]', stage);
    const totalEl = $('[data-total]', stage);
    const seekEl = $('[data-seek]', stage);
    const toggleEl = $('[data-toggle]', stage);
    const R = window.HoroofyResume;
    let lastSave = 0;
    function savePos(force) {
      if (!R) return;
      const now = Date.now();
      if (!force && now - lastSave < 1500) return;
      lastSave = now;
      const local = Number(video.currentTime) || 0;
      const g = offsets ? (offsets[part] || 0) + local : local;
      const tn = totalNow();
      if (!(g > 0)) return;
      R.saveStory({ id: story.id, title: story.title, kind: 'video', time: Math.round(g), total: Math.round(tn) });
    }

    const totalNow = () => (offsets ? total : (Number(story.duration) || Number(video.duration) || 0));

    function paint() {
      if (pending !== null && video.readyState < 1) {
        nowEl.textContent = clock(pending);
        if (total > 0) seekEl.value = String(Math.round((pending / total) * 1000));
        totalEl.textContent = clock(total);
        return;
      }
      if (pending !== null && video.readyState >= 1) pending = null;
      if (offsets) {
        const g = offsets[part] + (Number(video.currentTime) || 0);
        if (!dragging) {
          nowEl.textContent = clock(g);
          if (total > 0) seekEl.value = String(Math.round((g / total) * 1000));
        }
      } else if (!dragging) {
        nowEl.textContent = clock(video.currentTime);
        const tn = totalNow();
        if (tn > 0) seekEl.value = String(Math.round((Number(video.currentTime) / tn) * 1000));
      }
      totalEl.textContent = clock(totalNow());
    }

    function prefetch(i) {
      if (i >= parts.length) return;
      try { fetch(parts[i], { cache: 'force-cache' }).catch(() => {}); } catch (e) {}
    }

    function goTo(t) {
      if (!offsets) {
        const apply = () => {
          const d = Number(video.duration);
          const cap = (isFinite(d) && d > 0) ? d : t;
          try { video.currentTime = Math.max(0, Math.min(t, cap)); } catch (e) {}
          paint();
        };
        if (video.readyState < 1) video.addEventListener('loadedmetadata', apply, { once: true });
        else apply();
        return;
      }
      const tot = total > 0 ? total : (Number(video.duration) || t + 0.15);
      t = Math.max(0, Math.min(t, Math.max(0, tot - 0.15)));
      let k = 0;
      while (k < parts.length - 1 && t >= offsets[k] + durs[k]) k++;
      const local = t - offsets[k];
      const wasPlaying = !video.paused && !video.ended;
      if (k !== part) {
        part = k;
        pending = t;
        video.src = parts[k];
        video.load();
        prefetch(part + 1);
        video.addEventListener('loadedmetadata', () => {
          try { video.currentTime = local; } catch (e) {}
          pending = null;
          if (wasPlaying) { const p = video.play(); if (p && p.catch) p.catch(() => {}); }
          paint();
        }, { once: true });
      } else {
        try { video.currentTime = local; } catch (e) {}
      }
      paint();
    }

    const retried = new Set();
    video.addEventListener('error', () => {
      if (part === 0 && !firstFailed) { firstFailed = true; onFail(); return; }
      // لو جزء في النص وقف، بنجرّبه مرة كمان بدل ما الشاشة تفضل سودة
      if (part > 0 && !retried.has(part)) {
        retried.add(part);
        const at = Number(video.currentTime) || 0;
        const src = parts[part] + (parts[part].includes('?') ? '&' : '?') + 'r=' + part;
        setTimeout(() => {
          video.src = src;
          video.load();
          video.addEventListener('loadedmetadata', () => {
            try { video.currentTime = at; } catch (e) {}
            const p = video.play(); if (p && p.catch) p.catch(() => {});
            paint();
          }, { once: true });
        }, 700);
      }
    });
    video.addEventListener('timeupdate', paint);
    video.addEventListener('seeking', () => { if (video.readyState >= 1) pending = null; });
    video.addEventListener('loadedmetadata', paint);
    video.addEventListener('ended', () => {
      if (part + 1 >= parts.length) {
        paint();
        saveScene(story.id, story.scenes.length - 1);
        const end = $('[data-end]', stage);
        if (end) {
          end.hidden = false;
          try { end.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
        }
        const noteEl = $('.story-video-note', stage);
        if (noteEl) noteEl.hidden = true;
        return;
      }
      part += 1;
      video.src = parts[part];
      video.load();
      prefetch(part + 1);
      const p = video.play();
      if (p && p.catch) p.catch(() => {});
      paint();
    });
    seekEl.addEventListener('input', () => {
      dragging = true;
      const tn = totalNow();
      if (tn > 0) nowEl.textContent = clock((Number(seekEl.value) / 1000) * tn);
    });
    seekEl.addEventListener('change', () => {
      dragging = false;
      goTo((Number(seekEl.value) / 1000) * totalNow());
    });
    const toggle = () => {
      if (video.paused) { const p = video.play(); if (p && p.catch) p.catch(() => {}); }
      else video.pause();
    };
    const againEl = $('[data-again]', stage);
    if (againEl) againEl.addEventListener('click', () => {
      const end = $('[data-end]', stage);
      if (end) end.hidden = true;
      const noteEl = $('.story-video-note', stage);
      if (noteEl) noteEl.hidden = false;
      part = 0;
      pending = 0;
      video.src = parts[0];
      video.load();
      video.addEventListener('loadedmetadata', () => {
        try { video.currentTime = 0; } catch (e) {}
        pending = null;
        const p = video.play(); if (p && p.catch) p.catch(() => {});
        paint();
      }, { once: true });
      paint();
    });
    toggleEl.addEventListener('click', toggle);
    video.addEventListener('click', toggle);
    video.addEventListener('play', () => { toggleEl.textContent = '❚❚'; toggleEl.setAttribute('aria-label', 'وقّف الحكاية'); });
    video.addEventListener('pause', () => { toggleEl.textContent = '▶'; toggleEl.setAttribute('aria-label', 'شغّل الحكاية'); });
    if (durs) { paint(); }
    else {
      loadDurations(parts).then(d => {
        if (parts.length === 1 && !(d[0] > 0)) d = [Number(video.duration) || 0];
        durs = d;
        offsets = cum(d);
        const sum = durs.reduce((a, b) => a + b, 0);
        if (sum > 0) total = sum;
        paint();
      }).catch(() => {});
    }
    video.addEventListener('timeupdate', () => savePos(false));
    video.addEventListener('pause', () => savePos(true));
    window.addEventListener('pagehide', () => savePos(true));
    const resumeBtn = $('[data-resume]', stage);
    if (resumeBtn && R) {
      const saved = R.story();
      if (saved && saved.id === story.id && saved.kind === 'video' && saved.time > 5 && (!saved.total || saved.time < saved.total - 10)) {
        resumeBtn.hidden = false;
        resumeBtn.textContent = 'كمّل من حيث وقفت · ' + clock(saved.time);
        resumeBtn.addEventListener('click', () => {
          resumeBtn.hidden = true;
          if (!offsets && parts.length > 1) setTimeout(() => goTo(saved.time), 800);
          else goTo(saved.time);
        });
      }
    }
    const note = $('.story-video-note', stage);
    if (note) note.hidden = false;
    const count = $('#storyCount');
    if (count) count.textContent = 'حكاية كاملة';
  }

  function initReader() {
    const stage = $('#storyStage');
    if (!stage) return;
    const id = new URLSearchParams(location.search).get('id');
    const story = stories.find(s => s.id === id) || stories[0];
    if (!story) return;
    const scenes = story.scenes;
    const total = scenes.length;
    document.title = `${story.title} — حروفي للأطفال`;
    const count = $('#storyCount');
    const autoBox = $('#autoPlay');
    if ((story.video || (Array.isArray(story.videos) && story.videos.length)) && !forceStills) {
      const auto = autoBox ? autoBox.closest('.story-auto') : null;
      if (auto) { auto.hidden = true; auto.style.display = 'none'; }
      buildVideo(story, stage, () => { forceStills = true; if (auto) { auto.hidden = false; auto.style.display = ''; } initReader(); });
      return;
    }
    let index = 0;
    let audio = null;
    let playing = false;
    let autoTimer = null;

    const saved = readProgress()[story.id];
    if (Number.isFinite(saved) && saved > 0 && saved < total) index = saved;

    function stopAudio() {
      clearTimeout(autoTimer);
      if (audio) { audio.onended = null; audio.onerror = null; audio.pause(); audio = null; }
      playing = false;
    }

    function dots() {
      return scenes.map((_, i) => `<button class="scene-dot${i === index ? ' active' : ''}${i < index ? ' seen' : ''}" data-dot="${i}" aria-label="المشهد ${num(i + 1)}"${i === index ? ' aria-current="step"' : ''}></button>`).join('');
    }

    function render() {
      const scene = scenes[index];
      if (count) count.textContent = `المشهد ${num(index + 1)} من ${num(total)}`;
      const last = index === total - 1;
      stage.innerHTML = `
        <figure class="scene">
          <img class="scene-art" src="${scene.img}" alt="رسمة المشهد ${num(index + 1)} من ${story.title}">
          <figcaption class="scene-text" aria-live="polite">${scene.text}</figcaption>
        </figure>
        <div class="scene-dots" role="tablist" aria-label="مشاهد الحكاية">${dots()}</div>
        <div class="scene-controls">
          <button class="btn secondary scene-step" data-step="1" ${index === 0 ? 'disabled' : ''}>→ السابق</button>
          <button class="btn primary scene-play" data-play>♫ اسمع المشهد</button>
          <button class="btn secondary scene-step" data-step="-1" ${last ? 'disabled' : ''}>التالي ←</button>
        </div>
        ${last ? `<div class="story-end" hidden data-end><span class="story-end-star">★</span><p>خلصت حكاية «${story.title}»!</p><div class="story-end-actions"><button class="btn primary" data-restart>اسمعها من الأول</button><a class="btn secondary" href="stories.html">حكاية تانية</a></div></div>` : ''}`;
      // تحميل مسبق لصورة المشهد الجاي عشان القلب يبقى سريع
      const next = scenes[index + 1];
      if (next) { const pre = new Image(); pre.src = next.img; }
      saveScene(story.id, index);
      if (window.HoroofyResume) {
        window.HoroofyResume.saveStory({ id: story.id, title: story.title, kind: 'scenes', scene: index, sceneTotal: total });
      }
    }

    function play() {
      stopAudio();
      const scene = scenes[index];
      audio = new Audio(scene.audio);
      playing = true;
      setPlayLabel();
      audio.onended = () => {
        playing = false;
        setPlayLabel();
        const last = index === total - 1;
        if (last) {
          const end = $('[data-end]', stage);
          if (end) end.hidden = false;
          saveScene(story.id, index);
          return;
        }
        if (autoBox && autoBox.checked) autoTimer = setTimeout(() => go(1), 700);
      };
      audio.onerror = () => { playing = false; setPlayLabel(); };
      audio.play().catch(() => { playing = false; setPlayLabel(); });
    }

    function setPlayLabel() {
      const btn = $('[data-play]', stage);
      if (!btn) return;
      btn.textContent = playing ? '❚❚ وقّف الصوت' : (index === 0 ? '♫ اسمع المشهد' : '♫ اسمع تاني');
    }

    function go(step) {
      const target = index + step;
      if (target < 0 || target >= total) return;
      index = target;
      render();
      play();
    }

    stage.addEventListener('click', e => {
      const dot = e.target.closest('[data-dot]');
      if (dot) { index = +dot.dataset.dot; render(); play(); return; }
      if (e.target.closest('[data-play]')) {
        if (playing) { stopAudio(); setPlayLabel(); } else play();
        return;
      }
      const step = e.target.closest('[data-step]');
      if (step) { go(+step.dataset.step); return; }
      if (e.target.closest('[data-restart]')) { index = 0; render(); play(); }
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); go(-1); }
    });

    // سحب بالإصبع على الموبايل: شمال = المشهد اللي بعده
    let touchX = null;
    stage.addEventListener('touchstart', e => { touchX = e.changedTouches[0].clientX; }, { passive: true });
    stage.addEventListener('touchend', e => {
      if (touchX === null) return;
      const dx = e.changedTouches[0].clientX - touchX;
      touchX = null;
      if (Math.abs(dx) > 60) go(dx < 0 ? 1 : -1);
    }, { passive: true });

    window.addEventListener('pagehide', stopAudio);
    render();
    // أول تشغيل بيحتاج لمسة من الطفل، فبنعرض الزرار ومش بنشغّل لوحدنا
  }

  initLibrary();
  initReader();
})();
