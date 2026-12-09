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
        <span class="story-cover"><img src="${story.scenes[0].img}" alt="غلاف حكاية ${story.title}" loading="lazy"></span>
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

  // وضع الفيديو: الحكاية كلها بملف واحد، ولو الملف مش حمل بنرجع للمشاهد المصوّرة
  function buildVideo(story, stage, onFail) {
    const poster = story.scenes[0] ? story.scenes[0].img : '';
    const parts = (Array.isArray(story.videos) && story.videos.length) ? story.videos.slice() : [story.video];
    stage.innerHTML = `
      <div class="story-video-wrap">
        <video class="story-video" controls playsinline preload="metadata" poster="${poster}" src="${parts[0]}">
          <img class="scene-art" src="${poster}" alt="غلاف حكاية ${story.title}">
        </video>
        <p class="story-video-note">الحكاية كاملة بصوت الراوي. شغّل الفيديو واسمعها من الأول للآخر.</p>
      </div>`;
    const video = $('.story-video', stage);
    if (!video) { onFail(); return; }
    let part = 0;
    let firstFailed = false;
    video.addEventListener('error', () => {
      if (part === 0 && !firstFailed) { firstFailed = true; onFail(); }
    });
    // تحميل الجزء الجاي في الخلفية عشان القلب يبقى سلس
    function prefetch(i) {
      if (i >= parts.length) return;
      try { fetch(parts[i], { cache: 'force-cache' }).catch(() => {}); } catch (e) {}
    }
    if (parts.length > 1) prefetch(1);
    video.addEventListener('ended', () => {
      if (part + 1 >= parts.length) { saveScene(story.id, story.scenes.length - 1); return; }
      part += 1;
      video.src = parts[part];
      video.load();
      prefetch(part + 1);
      const p = video.play();
      if (p && p.catch) p.catch(() => {});
    });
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
      if (auto) auto.hidden = true;
      buildVideo(story, stage, () => { forceStills = true; if (auto) auto.hidden = false; initReader(); });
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
