/* Thành phố sau 0 giờ — progressive enhancement, no dependencies. */
(() => {
  'use strict';

  function init() {
    const root = document.documentElement;
    const byId = (id) => document.getElementById(id);
    const storage = {
      get(key) {
        try { return window.localStorage.getItem(`sau-0-gio:${key}`); }
        catch { return null; }
      },
      set(key, value) {
        try { window.localStorage.setItem(`sau-0-gio:${key}`, value); }
        catch { /* Reading remains available when storage is blocked. */ }
      }
    };
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const scrollBehavior = () => motion.matches || root.classList.contains('sound-enabled') ? 'instant' : 'smooth';
    const sections = Array.from(document.querySelectorAll('[data-chapter][data-time]'));
    const chapterLinks = Array.from(document.querySelectorAll('.chapter-link, .dialog-link'));
    const progress = byId('reading-progress');
    const percentage = byId('read-percent');
    const currentTime = byId('chapter-time');
    const currentName = byId('chapter-name');
    const header = byId('site-header');
    const toast = byId('toast');
    let toastTimer;

    function announce(message) {
      if (!toast) return;
      clearTimeout(toastTimer);
      toast.textContent = message;
      toast.classList.add('is-visible');
      toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 4000);
    }

    function anchorTarget(link) {
      const reference = link.dataset.target || link.getAttribute('href') || '';
      const id = reference.replace(/^#/, '');
      if (!id || reference.includes('/') || reference.includes(':')) return null;
      try { return byId(decodeURIComponent(id)); }
      catch { return null; }
    }

    const fontDown = byId('font-down');
    const fontUp = byId('font-up');
    const fontReset = byId('font-reset');
    const savedFont = storage.get('type-step') ?? (storage.get('large-type') === 'true' ? '2' : '0');
    let typeStep = 0;
    function setType(step) {
      typeStep = Math.min(3, Math.max(0, Number(step) || 0));
      if (typeStep) root.style.setProperty('--body-size', (1.0625 + typeStep * 0.125) + 'rem');
      else root.style.removeProperty('--body-size');
      root.style.setProperty('--reading-scale', String(1 + typeStep * 0.125));
      if (fontDown) fontDown.disabled = typeStep === 0;
      if (fontUp) fontUp.disabled = typeStep === 3;
      if (fontReset) fontReset.disabled = typeStep === 0;
      storage.set('type-step', String(typeStep));
    }
    setType(savedFont);
    for (const [button, delta] of [[fontDown, -1], [fontUp, 1], [fontReset, 0]]) {
      button?.addEventListener('click', () => {
        setType(delta ? typeStep + delta : 0);
        announce(typeStep ? 'Cỡ chữ mức ' + (typeStep + 1) + ' trên 4.' : 'Cỡ chữ mặc định.');
        scheduleUpdate();
      });
    }

    const resume = byId('resume-reading');
    let bookmark = null;
    try { bookmark = JSON.parse(storage.get('position')); } catch { /* Previous format. */ }
    let resumeSection = sections.find(section => section.id === (bookmark?.id || storage.get('chapter')));
    let resumeOffset = Number.isFinite(bookmark?.offset) ? bookmark.offset : null;
    const isCover = section => section.matches('[data-cover]') || section.id === 'trang-bia';
    function showResume() {
      if (!resume || !resumeSection || isCover(resumeSection)) return;
      resume.href = '#' + resumeSection.id;
      resume.hidden = false;
      resume.title = 'Tiếp tục đọc · ' + resumeSection.dataset.title;
    }
    showResume();
    const readingLine = () => Math.min(window.innerHeight * 0.38, 280);
    let markerTimer;
    let markedBlock;
    function markReadingPosition(section) {
      const line = readingLine();
      const blocks = Array.from(section.querySelectorAll('.reading-copy p, .standfirst, h2, figcaption, .report-context, .chapter-transition'));
      let closest;
      let distance = Infinity;
      for (const block of blocks) {
        const box = block.getBoundingClientRect();
        if (!box.height || box.bottom <= 0 || box.top >= window.innerHeight) continue;
        const gap = Math.max(box.top - line, line - box.bottom, 0);
        if (gap < distance) { closest = block; distance = gap; }
      }
      clearTimeout(markerTimer);
      markedBlock?.classList.remove('resume-mark');
      markedBlock = closest;
      if (!closest) return;
      void closest.offsetWidth;
      closest.classList.add('resume-mark');
      markerTimer = setTimeout(() => closest.classList.remove('resume-mark'), 1200);
    }
    resume?.addEventListener('click', event => {
      if (!resumeSection) return;
      event.preventDefault();
      const box = resumeSection.getBoundingClientRect();
      const top = window.scrollY + box.top + (resumeOffset ?? 0) * box.height - readingLine();
      resumeSection.setAttribute('tabindex', '-1');
      resumeSection.focus({preventScroll:true});
      window.scrollTo({top, behavior:"instant"});
      markReadingPosition(resumeSection);
    });

    // One animation-frame update per scroll: progress and chapter changes stay in sync.
    let frame = 0;
    let activeId = '';
    let pendingBookmark = null;
    let hasScrolled = false;
    let saveTimer;
    function saveBookmark() {
      if (!pendingBookmark) return;
      storage.set('position', JSON.stringify(pendingBookmark));
      resumeSection = byId(pendingBookmark.id);
      resumeOffset = pendingBookmark.offset;
      pendingBookmark = null;
      showResume();
    }
    window.addEventListener('pagehide', saveBookmark);
    function updateReading() {
      frame = 0;
      const scrollTop = window.scrollY || root.scrollTop;
      const available = root.scrollHeight - window.innerHeight;
      const value = available > 0 ? Math.min(100, Math.max(0, scrollTop / available * 100)) : 0;
      if (progress) {
        progress.style.width = `${value.toFixed(2)}%`;
        progress.setAttribute('aria-valuenow', String(Math.round(value)));
      }
      if (percentage) percentage.textContent = `${Math.round(value)}%`;
      header?.classList.toggle('is-scrolled', scrollTop > 60);

      const line = readingLine();
      let active = sections[0];
      for (const section of sections) {
        if (section.getBoundingClientRect().top <= line) active = section;
        else break;
      }
      if (!active) return;
      if (active.id !== activeId) {
        activeId = active.id;
        changeSoundScene(active.dataset.chapter);
        if (currentTime) currentTime.textContent = active.dataset.time || '00:00';
        if (currentName) currentName.textContent = active.dataset.title || '';
        chapterLinks.forEach(link => {
          const selected = anchorTarget(link) === active ||
            (active === sections[0] && link === link.parentElement.querySelector('.chapter-link, .dialog-link'));
          link.classList.toggle('is-active', selected);
          if (selected) link.setAttribute('aria-current', 'location');
          else link.removeAttribute('aria-current');
        });
      }
      if (hasScrolled && !isCover(active)) {
        const box = active.getBoundingClientRect();
        pendingBookmark = { id: active.id, offset: (line - box.top) / Math.max(box.height, 1) };
        clearTimeout(saveTimer);
        saveTimer = window.setTimeout(saveBookmark, 180);
      }
    }
    function scheduleUpdate() {
      if (!frame) frame = window.requestAnimationFrame(updateReading);
    }
    window.addEventListener('scroll', () => {
      hasScrolled = true;
      scheduleUpdate();
    }, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });
    window.addEventListener('load', scheduleUpdate, { once: true });
    document.fonts?.ready.then(scheduleUpdate).catch(() => {});

    // Native dialog supplies Escape handling and the keyboard focus trap.
    const dialog = byId('chapter-dialog');
    const menuOpen = byId('menu-open');
    const menuClose = byId('menu-close');
    let dialogOpener = null;
    let focusTargetAfterClose = null;
    function closeMenu() {
      if (!dialog) return;
      if (typeof dialog.close === 'function') dialog.close();
      else {
        dialog.removeAttribute('open');
        document.body.classList.remove('menu-is-open');
        dialogOpener?.focus({ preventScroll: true });
      }
      menuOpen?.setAttribute('aria-expanded', 'false');
    }
    menuOpen?.addEventListener('click', event => {
      if (!dialog) return;
      event.preventDefault();
      dialogOpener = document.activeElement;
      if (typeof dialog.showModal === 'function') {
        if (!dialog.open) dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
        menuClose?.focus();
      }
      document.body.classList.add('menu-is-open');
      menuOpen.setAttribute('aria-expanded', 'true');
    });
    menuClose?.addEventListener('click', closeMenu);
    dialog?.addEventListener('close', () => {
      document.body.classList.remove('menu-is-open');
      menuOpen?.setAttribute('aria-expanded', 'false');
      if (focusTargetAfterClose) {
        const target = focusTargetAfterClose;
        focusTargetAfterClose = null;
        const hadTabindex = target.hasAttribute('tabindex');
        if (!hadTabindex) target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
        if (!hadTabindex) target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
      } else {
        dialogOpener?.focus({ preventScroll: true });
      }
    });
    dialog?.addEventListener('click', event => {
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (link && dialog.contains(link)) {
        focusTargetAfterClose = anchorTarget(link);
        closeMenu();
        return; // Keep the anchor's native navigation and URL hash.
      }
      if (event.target === dialog) {
        const bounds = dialog.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right ||
            event.clientY < bounds.top || event.clientY > bounds.bottom) closeMenu();
      }
    });

    byId('back-top')?.addEventListener('click', event => {
      event.preventDefault();
      const start = byId('magazine-title') || byId('trang-bia');
      if (start) {
        const hadTabindex = start.hasAttribute('tabindex');
        if (!hadTabindex) start.setAttribute('tabindex', '-1');
        start.focus({ preventScroll: true });
        if (!hadTabindex) start.addEventListener('blur', () => start.removeAttribute('tabindex'), { once: true });
      }
      history.replaceState(null, '', '#trang-bia');
      window.scrollTo({ top: 0, behavior: scrollBehavior() });
    });

    // Motion only decorates the chapter entrance. The story is readable at every stage.
    if ('IntersectionObserver' in window) {
      const entrances = document.querySelectorAll('.story-heading, .ending, .haul-steps, .market-hour');
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          if (!motion.matches) {
            const target = entry.target.matches('.story-heading') ? entry.target.closest('.feature') : entry.target;
            target?.classList.add('has-entered');
          }
          observer.unobserve(entry.target);
        }
      }, { rootMargin: '0px 0px -24px 0px', threshold: 0.05 });
      entrances.forEach(element => observer.observe(element));
    }

    const film = byId('phim-tu-lieu-hang-chieu');
    film?.addEventListener('toggle', () => {
      if (!film.open) film.querySelector('summary').focus({preventScroll:true});
    });

    const gallery = byId('photo-dialog');
    const photos = [...document.querySelectorAll('.zoom-photo')].filter(button => button.querySelector('img'));
    let photoIndex = 0;
    let photoOpener;
    const zoom = byId('gallery-zoom');
    const viewport = byId('gallery-window');
    function setZoom(enlarged) {
      viewport.classList.toggle('enlarged', enlarged);
      zoom.setAttribute('aria-pressed', String(enlarged));
      zoom.textContent = enlarged ? 'Thu nhỏ' : 'Phóng to';
      viewport.scrollTop = 0;
      viewport.scrollLeft = 0;
    }
    zoom.addEventListener('click', () => setZoom(!viewport.classList.contains('enlarged')));
    const full = byId('gallery-image');
    full.addEventListener('load', () => {
      if (gallery.open && !motion.matches) full.classList.add('photo-arrival');
    });
    function showPhoto(index) {
      setZoom(false);
      photoIndex = (index + photos.length) % photos.length;
      const button = photos[photoIndex];
      const image = button.querySelector('img');
      full.classList.remove('photo-arrival');
      full.src = button.dataset.full || image.src;
      full.alt = image.alt;
      const caption = button.dataset.caption || button.closest('figure')?.querySelector('figcaption')?.textContent.trim() || image.alt;
      byId('gallery-caption').textContent = (photoIndex + 1) + ' / ' + photos.length + ' · ' + caption;
    }
    photos.forEach((button, index) => button.addEventListener('click', () => {
      if (!gallery) return;
      photoOpener = button;
      showPhoto(index);
      gallery.showModal();
      document.body.classList.add('menu-is-open');
    }));
    byId('gallery-prev')?.addEventListener('click', () => showPhoto(photoIndex - 1));
    byId('gallery-next')?.addEventListener('click', () => showPhoto(photoIndex + 1));
    byId('gallery-close')?.addEventListener('click', () => gallery.close());
    gallery?.addEventListener('keydown', event => {
      if (viewport.classList.contains('enlarged') && event.target === viewport) return;
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      showPhoto(photoIndex + (event.key === 'ArrowLeft' ? -1 : 1));
    });
    gallery?.addEventListener('close', () => {
      document.body.classList.remove('menu-is-open');
      photoOpener?.focus({preventScroll:true});
    });

    // Keep the ambient recording on the same chapter as the reading indicator.
    const soundToggle = byId('sound-toggle');
    const soundLabel = byId('sound-label');
    const track = byId('chapter-audio');
    const scenes = {
      intro: 'Hồ Gươm · bước chân và gió nhẹ',
      meetings: 'Tạ Hiện · tiếng trò chuyện và ly đặt xuống bàn',
      work: 'Chợ Long Biên · tiếng xe hàng lăn giữa chợ đêm',
      kitchen: 'Phở Hàng Chiếu · nước sôi và tiếng thìa chạm bát',
      quiet: 'Cầu Long Biên · gió và bước chân trên lối cầu',
      dawn: 'Chợ hoa Quảng Bá · tiếng gói hoa và nhịp chợ sớm',
    };
    let scene = 'intro';
    let audioEnabled = false;
    let playbackAttempt = 0;

    function updateSoundButton() {
      const action = audioEnabled ? 'Tắt âm' : 'Bật âm';
      const label = action + ' · ' + scenes[scene];
      soundToggle.setAttribute('aria-pressed', String(audioEnabled));
      soundToggle.setAttribute('aria-label', label);
      soundToggle.title = label;
      soundLabel.textContent = action;
      root.classList.toggle('sound-enabled', audioEnabled);
    }

    const channels = [track, track.cloneNode(false)];
    channels[1].removeAttribute('id');
    track.after(channels[1]);
    let fadeFrame = 0;

    function stopAudio() {
      ++playbackAttempt;
      cancelAnimationFrame(fadeFrame);
      channels.forEach(channel => { channel.pause(); channel.volume = 0; });
    }

    async function playAudio() {
      cancelAnimationFrame(fadeFrame);
      const attempt = ++playbackAttempt;
      const url = new URL('./assets/audio/' + scene + '.mp3', document.baseURI).href;
      const incoming = channels.find(channel => channel.src === url) ||
        channels.reduce((a, b) => (a.paused ? 0 : a.volume) <= (b.paused ? 0 : b.volume) ? a : b);
      const outgoing = channels.find(channel => channel !== incoming);
      if (incoming.src !== url) {
        incoming.pause();
        incoming.volume = 0;
        incoming.src = url;
      }
      if (incoming.paused) incoming.volume = 0;
      const startVolume = incoming.volume;
      const outgoingVolume = outgoing.paused ? 0 : outgoing.volume;
      try {
        await incoming.play();
        if (attempt !== playbackAttempt) return;
        const start = performance.now();
        function fade(now) {
          if (attempt !== playbackAttempt) return;
          const fraction = Math.min(1, Math.max(0, (now - start) / 500));
          incoming.volume = startVolume + (1 - startVolume) * fraction;
          outgoing.volume = outgoingVolume * (1 - fraction);
          if (fraction < 1) fadeFrame = requestAnimationFrame(fade);
          else outgoing.pause();
        }
        fadeFrame = requestAnimationFrame(fade);
      } catch {
        if (attempt !== playbackAttempt) return;
        stopAudio();
        audioEnabled = false;
        updateSoundButton();
        announce('Chưa phát được âm thanh chương này. Bạn có thể bật lại để thử.');
      }
    }

    function changeSoundScene(chapter) {
      const next = chapter === 'cover' ? 'intro' : chapter === 'ending' ? 'dawn' : chapter;
      if (!Object.hasOwn(scenes, next) || scene === next) return;
      scene = next;
      updateSoundButton();
      if (audioEnabled) {
        if (!document.hidden) void playAudio();
      }
    }

    soundToggle.addEventListener('click', () => {
      // Re-read the position in case a scroll has queued a chapter update.
      if (frame) window.cancelAnimationFrame(frame);
      updateReading();
      audioEnabled = !audioEnabled;
      updateSoundButton();
      if (audioEnabled) {
        void playAudio();
      } else {
        stopAudio();
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        stopAudio();
      } else if (audioEnabled) {
        void playAudio();
      }
    });
    updateSoundButton();

    document.querySelectorAll('.site-footer details').forEach(details => {
      details.addEventListener('toggle', () => {
        if (!details.open) details.querySelector('summary').focus({preventScroll:true});
      });
    });

    byId('share-button')?.addEventListener('click', async () => {
      const shareData = { title: document.title, text: 'Một đêm, nhiều nhịp sống.', url: document.querySelector('link[rel=canonical]')?.href || new URL(window.location.pathname, window.location.origin).href };
      const showShareLink = () => {
        const link = byId('share-link');
        link.href = shareData.url;
        byId('share-fallback').hidden = false;
        link.focus();
        announce('Bạn có thể sao chép liên kết đến câu chuyện từ menu của liên kết.');
      };
      try {
        if (navigator.share) await navigator.share(shareData);
        else if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(shareData.url);
          announce('Đã sao chép đường dẫn của e-Magazine.');
        } else showShareLink();
      } catch (error) {
        if (error?.name !== 'AbortError') showShareLink();
      }
    });

    root.classList.add('js-ready');
    scheduleUpdate();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();

// Drag across the time rail with a mouse, stylus or touch. Taps remain native links.
(() => {
  const rail = document.querySelector('.timeline-inner');
  if (!rail) return;
  let start = null;
  let destination = null;
  let suppressClick = false;
  const clear = () => {
    destination?.classList.remove('scrubbing');
    destination = null;
    start = null;
  };
  rail.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick = false;
    start = {x:event.clientX, y:event.clientY};
  });
  rail.addEventListener('pointermove', event => {
    if (!start || !event.isPrimary) return;
    const dx = Math.abs(event.clientX - start.x);
    const dy = Math.abs(event.clientY - start.y);
    if (!destination && dy > dx && dy > 10) return clear();
    if (!destination && dx < 10) return;
    rail.setPointerCapture(event.pointerId);
    const bounds = rail.getBoundingClientRect();
    const x = Math.min(bounds.right - 1, Math.max(bounds.left + 1, event.clientX));
    const target = document.elementFromPoint(x, bounds.top + bounds.height / 2)?.closest('.chapter-link');
    if (target && target !== destination) {
      destination?.classList.remove('scrubbing');
      destination = target;
      target.classList.add('scrubbing');
    }
  });
  rail.addEventListener('pointerup', () => {
    if (destination) {
      const target = destination.hash;
      suppressClick = true;
      location.hash = target;
    }
    clear();
  });
  rail.addEventListener('pointercancel', clear);
  rail.addEventListener('pointerleave', event => { if (!rail.hasPointerCapture(event.pointerId)) clear(); });
  rail.addEventListener('click', event => {
    if (event.detail && suppressClick) event.preventDefault();
    suppressClick = false;
  }, true);
})();
