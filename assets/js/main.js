/* R-KY · progressive enhancements. The document, anchor navigation, project
   links and original-size image links work on their own. */
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const mast = byId('nav');
  const menu = byId('menu');
  const toggle = byId('burger');
  const menuLabel = toggle.firstElementChild;
  const hero = byId('hero');
  const narrow = matchMedia('(max-width:820px)');
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const pointer = matchMedia('(hover:hover) and (pointer:fine)');
  const sections = [...menu.querySelectorAll('a')].map(link => ({
    link, section: byId(link.hash.slice(1))
  }));

  byId('year').textContent = new Date().getFullYear();

  // The same list serves desktop, compact navigation and the no-JS layout.
  const menuOpen = () => mast.classList.contains('open');
  const releaseMast = () => mast.classList.remove('is-linking');
  function menuState(open, restoreFocus = false) {
    if (open) {
      // Cancel any native fling before locking the page at its live position.
      window.scrollTo({ top:scrollY, behavior:'instant' });
      mast.classList.remove('is-hidden', 'is-linking');
      menu.scrollTop = 0;
    }
    mast.classList.toggle('open', open);
    document.body.classList.toggle('menu-lock', open);
    menu.inert = narrow.matches && !open;
    toggle.setAttribute('aria-expanded', String(open));
    const label = open ? '收起' : '菜单';
    if (menuLabel.textContent !== label) menuLabel.textContent = label;
    if (open) sections[0].link.focus({ preventScroll:true });
    else if (restoreFocus) toggle.focus({ preventScroll:true });
  }
  toggle.addEventListener('click', () => menuState(!menuOpen()));
  mast.addEventListener('click', event => {
    if (!menuOpen() || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href^="#"]');
    const target = link && byId(link.hash.slice(1));
    if (!target) return;
    // Let the anchor do a single fragment navigation, including URL, focus
    // and history. While the menu hands off, CSS disables page-wide gliding.
    // No second scroll or queued animation from a previous choice can race it.
    if (menu.contains(link)) mast.classList.add('is-linking');
    menuState(false);
    if (target !== document.body) {
      target.tabIndex = -1;
      target.focus({ preventScroll:true });
    }
  });
  // No journey to cancel: input simply clears an in-flight menu handoff.
  document.addEventListener('keydown', event => {
    releaseMast();
    if (event.key === 'Escape' && menuOpen()) menuState(false, true);
  });
  document.addEventListener('pointerdown', event => {
    releaseMast();
    if (menuOpen() && !mast.contains(event.target)) menuState(false);
  });
  mast.addEventListener('focusout', event => {
    if (menuOpen() && event.relatedTarget && !mast.contains(event.relatedTarget)) menuState(false);
  });
  function resetMenu() {
    releaseMast();
    menuState(false);
  }
  narrow.addEventListener('change', resetMenu);
  window.addEventListener('hashchange', () => { if (menuOpen()) resetMenu(); });
  window.addEventListener('pagehide', resetMenu);
  mast.classList.add('enhanced');
  toggle.hidden = false;
  menuState(false);

  // Touch browsers disagree about sticky :hover. A completed tap or native
  // Enter/Space activates one stat. A swipe never selects a value. Mouse
  // hover remains CSS-only, so moving away after a click always restores it.
  let litFact = null;
  function lightFact(next) {
    if (next === litFact) return;
    litFact?.classList.remove('is-lit');
    litFact = next;
    litFact?.classList.add('is-lit');
  }
  document.addEventListener('click', event => {
    const mouse = event.pointerType === 'mouse' || (!event.pointerType && event.detail && pointer.matches);
    lightFact(mouse ? null : event.target.closest('.profile dl > div'));
  });
  byId('stats').addEventListener('focusout', () => lightFact(null));

  // Keep the link/button itself at its original coordinates. Only the painted
  // face moves, so attraction cannot trigger its own :hover or move a hit box.
  const desktop = matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
  function installMagnets() {
    const field = 26;
    const modal = byId('viewer');
    const abort = new AbortController();
    const { signal } = abort;
    const targets = [];
    const add = (hit, face, strength = 1) => targets.push({ hit, face, strength });
    const buttons = document.querySelectorAll(
      '.pill,.text-link,a.brand,.available,.menu-toggle,.caption a,.address a,#copy,.icon'
    );
    for (const button of buttons) {
      const face = document.createElement('span');
      face.className = 'button-face';
      face.append(...button.childNodes);
      button.append(face);
      button.classList.add('magnet');
      add(button, button, button.matches('.pill,#copy') ? 1 : button.matches('.address a') ? .45 : .75);
    }
    for (const link of menu.querySelectorAll('a')) add(link, link.querySelector('.nav-word'), .64);
    // The project preview and disclosures have large click areas. Attract only their
    // small controls, never the entire photograph or full-width text row.
    for (const icon of document.querySelectorAll('.feature-image>span,.album-emblem,.bio summary span,.film-action')) {
      add(icon, icon, .75);
    }

    let active = null, frame = 0, x, y, boxes;
    const clear = () => {
      if (active) {
        active.face.style.removeProperty('--pull-x');
        active.face.style.removeProperty('--pull-y');
      }
      active = null;
    };
    const reset = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      boxes = null;
      clear();
    };
    function measure() {
      const visible = [];
      for (const target of targets) {
        const { hit } = target;
        if (modal.open && !modal.contains(hit)) continue;
        const rect = hit.getBoundingClientRect();
        if (!rect.width || !rect.height || rect.top > innerHeight || rect.bottom < 0) continue;
        visible.push({ ...target, rect });
      }
      return visible;
    }
    function pull() {
      frame = 0;
      // Read resting hit boxes once per layout, never chase the animated face.
      if (!boxes) boxes = measure();
      let next = null, nearest = field, best = field;
      for (const item of boxes) {
        const r = item.rect;
        const dx = Math.max(r.left - x, 0, x - r.right);
        const dy = Math.max(r.top - y, 0, y - r.bottom);
        if (dx >= field || dy >= field) continue;
        const distance = Math.hypot(dx, dy);
        const bias = item === active && distance > 0 ? Math.min(distance * .5, 1.5) : 0;
        if (distance >= field || distance - bias >= best) continue;
        const at = document.elementFromPoint(
          Math.max(0, Math.min(innerWidth - 1, r.left + r.width / 2)),
          Math.max(0, Math.min(innerHeight - 1, r.top + r.height / 2))
        );
        const control = item.hit.closest('a,button,summary');
        if (!control.contains(at)) continue; // e.g. behind the sticky header
        best = distance - bias;
        nearest = distance;
        next = item;
      }
      if (next !== active) clear();
      if (!next) return;
      active = next;
      const r = next.rect;
      const t = 1 - nearest / field;
      const gain = next.strength * t * t * (3 - 2 * t);
      const axis = v => Math.max(-1, Math.min(1, 2 * v - 1));
      next.face.style.setProperty('--pull-x', (5 * gain * axis((x - r.left) / r.width)).toFixed(2) + 'px');
      next.face.style.setProperty('--pull-y', (4 * gain * axis((y - r.top) / r.height)).toFixed(2) + 'px');
    }
    function track(e) {
      if (e.pointerType !== 'mouse') return reset();
      if (e.buttons) return;
      x = e.clientX;
      y = e.clientY;
      if (!frame) frame = requestAnimationFrame(pull);
    }
    document.addEventListener('pointermove', track, { passive:true, signal });
    document.addEventListener('pointerup', track, { passive:true, signal });
    document.addEventListener('pointerout', e => {
      if (!e.relatedTarget) reset();
    }, { signal });
    document.addEventListener('pointerleave', reset, { signal });
    document.addEventListener('pointercancel', reset, { signal });
    document.addEventListener('keydown', reset, { signal });
    document.addEventListener('visibilitychange', reset, { signal });
    document.addEventListener('scroll', e => {
      // A photo deep link may still be scrolling the page underneath its modal.
      if (!modal.open || modal.contains(e.target)) reset();
    }, { capture:true, passive:true, signal });
    document.addEventListener('click', reset, { capture:true, signal });
    document.addEventListener('toggle', reset, { capture:true, signal });
    document.addEventListener('close', reset, { capture:true, signal });
    window.addEventListener('resize', reset, { signal });
    window.addEventListener('blur', reset, { signal });
    const invalidate = () => { boxes = null; };
    mast.addEventListener('transitionend', invalidate, { signal });
    document.addEventListener('animationend', invalidate, { signal });
    const layout = 'ResizeObserver' in window ? new ResizeObserver(invalidate) : null;
    for (const el of document.querySelectorAll('main,section,#menu,#copy')) layout?.observe(el);
    return () => {
      reset();
      abort.abort();
      layout?.disconnect();
      for (const button of buttons) {
        const face = button.firstElementChild;
        face.replaceWith(...face.childNodes);
        button.classList.remove('magnet');
      }
    };
  }
  let uninstall;
  function syncMagnets() {
    uninstall?.();
    uninstall = desktop.matches ? installMagnets() : null;
  }
  desktop.addEventListener('change', syncMagnets);
  syncMagnets();

  // On the cover, a physical click, normal anchor navigation and Enter all
  // lead to the same portrait. Scrolling is always native; deep links skip it.
  const cover = byId('welcome');
  const enter = byId('enter');
  let coverX = 0, coverY = 0;
  document.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.defaultPrevented || event.repeat || event.isComposing ||
        event.ctrlKey || event.metaKey || event.altKey || event.shiftKey ||
        document.activeElement !== document.body || scrollY > cover.offsetHeight * .4) return;
    event.preventDefault();
    enter.click();
  });
  cover.addEventListener('pointermove', event => {
    if (!motion.matches || !pointer.matches) return;
    coverX = event.clientX / innerWidth * 2 - 1;
    coverY = event.clientY / innerHeight * 2 - 1;
    schedule();
  });
  cover.addEventListener('pointerleave', () => {
    coverX = coverY = 0;
    schedule();
  });

  // One frame per scroll or pointer update. No free-running animation loop.
  let frame = 0, x = 0, y = 0, active = null;
  function draw() {
    frame = 0;
    const height = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const progress = Math.min(1, Math.max(0, scrollY / height));
    const marker = innerHeight * .32 + mast.offsetHeight;
    let current = null;
    for (const { link, section } of sections) {
      if (section.getBoundingClientRect().top <= marker) current = link;
    }
    if (progress >= .995) current = sections.at(-1).link;
    if (current !== active) {
      active?.removeAttribute('aria-current');
      current?.setAttribute('aria-current', 'location');
      active = current;
    }
    if (!motion.matches) return;
    const entry = Math.min(1, Math.max(0, scrollY / cover.offsetHeight));
    cover.style.setProperty('--cx', (coverX * 9).toFixed(2) + 'px');
    cover.style.setProperty('--cy', (coverY * 7).toFixed(2) + 'px');
    cover.style.setProperty('--turn', (entry * 13 + coverX * 2.6).toFixed(2) + 'deg');
    const distance = Math.min(1, Math.max(0, (scrollY - cover.offsetHeight) / hero.offsetHeight));
    hero.style.setProperty('--angle', (distance * 13 + x * 1.4).toFixed(2) + 'deg');
    hero.style.setProperty('--dx', (x * 12).toFixed(2) + 'px');
    hero.style.setProperty('--dy', (y * 9).toFixed(2) + 'px');
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  hero.addEventListener('pointermove', event => {
    if (!motion.matches || !pointer.matches) return;
    x = event.clientX / innerWidth * 2 - 1;
    y = event.clientY / innerHeight * 2 - 1;
    schedule();
  });
  hero.addEventListener('pointerleave', () => { x = y = 0; schedule(); });
  motion.addEventListener('change', () => {
    x = y = 0;
    coverX = coverY = 0;
    for (const name of ['--cx','--cy','--turn','--lift']) cover.style.removeProperty(name);
    for (const name of ['--angle','--type-y','--dx','--dy']) hero.style.removeProperty(name);
    schedule();
  });
  addEventListener('scroll', schedule, { passive:true });
  addEventListener('resize', schedule);
  if ('ResizeObserver' in window) new ResizeObserver(schedule).observe(document.body);
  schedule();

  // Keep native sound, scrubbing, keyboard and full-screen controls. The cover
  // enhances the first play only; without scripting the element works as-is.
  const film = byId('wuxi-player');
  const stage = film.parentElement;
  const coverButton = stage.querySelector('.film-cover');
  const action = stage.querySelector('.film-action span');
  const failure = stage.querySelector('.film-failure');
  function showCover(label, failed = false) {
    const focused = document.activeElement === film;
    action.textContent = label;
    coverButton.setAttribute('aria-label', label + '《无锡·一弧江南》');
    coverButton.hidden = false;
    failure.hidden = !failed;
    film.controls = false;
    film.tabIndex = -1;
    if (focused) coverButton.focus({ preventScroll:true });
  }
  coverButton.addEventListener('click', async () => {
    const retry = !failure.hidden;
    failure.hidden = coverButton.hidden = true;
    film.controls = true;
    film.tabIndex = 0;
    if (retry) film.load();
    film.focus({ preventScroll:true });
    try {
      await film.play();
    } catch (err) {
      // A user pause during buffering is not a network failure.
      if (err.name !== 'AbortError') showCover('重新播放', true);
    }
  });
  film.addEventListener('error', () => showCover('重新播放', true));
  film.addEventListener('ended', () => showCover('再看一次'));
  showCover('播放短片');

  const photos = [...document.querySelectorAll('[data-view]')];
  const viewer = byId('viewer');
  const image = byId('view-image');
  const hasDialog = typeof viewer.showModal === 'function';
  // The browser picks a slot from srcset, but a failed request does not make it
  // try another slot. Keep the site's own candidates for the thumbnail and dialog.
  const variants = new Map();
  for (const img of document.querySelectorAll('picture img, .print img')) {
    const picture = img.closest('picture');
    const sources = picture ? [...picture.querySelectorAll('source')] : [img];
    const urls = new Set([img.src]);
    for (const source of sources) {
      for (const slot of source.srcset.split(',')) {
        const path = slot.trim().split(/\s+/)[0];
        if (path) urls.add(new URL(path, document.baseURI).href);
      }
    }
    variants.set(img, [...urls]);
    function recover() {
      if (!img.complete || img.naturalWidth) return;
      urls.delete(img.currentSrc || img.src);
      const [next] = urls;
      if (next) {
        urls.delete(next);
        if (picture) sources.forEach(source => source.remove());
        img.removeAttribute('srcset');
        img.src = next;
        return;
      }
      const link = img.closest('.portrait');
      if (!link || link.classList.contains('unavailable')) return;
      link.classList.add('unavailable');
      const notice = document.createElement('span');
      notice.className = 'missing-portrait';
      notice.textContent = '肖像未能打开';
      link.append(notice);
    }
    img.addEventListener('error', recover);
    recover(); // The preload scanner can finish a request before this script.
  }
  let alternatives = [];
  image.addEventListener('error', () => {
    if (image.complete && !image.naturalWidth && alternatives.length) image.src = alternatives.shift();
  });
  let selected = 0, origin = null, startPoint = null;
  function focusViewer() {
    // Native fragment navigation can move focus back to the page after showModal.
    if (viewer.open && !viewer.contains(document.activeElement)) byId('close').focus({ preventScroll:true });
  }
  function showPhoto(i) {
    selected = (i + photos.length) % photos.length;
    const photo = photos[selected];
    viewer.dataset.photo = photo.dataset.view;
    byId('view-title').textContent = photo.dataset.title;
    const thumbnail = photo.querySelector('img');
    image.alt = thumbnail.alt;
    if (image.src !== photo.href || (image.complete && !image.naturalWidth)) {
      alternatives = (variants.get(thumbnail) || []).filter(url => url !== photo.href);
      image.src = photo.href;
    }
    byId('view-caption').textContent = (selected + 1) + ' / ' + photos.length;
    if (!viewer.open) {
      viewer.showModal();
      requestAnimationFrame(focusViewer);
    }
  }
  function movePhoto(delta) {
    showPhoto(selected + delta);
    history.replaceState(history.state, '', '#' + photos[selected].id);
  }
  function closePhoto() {
    if (history.state?.rkyPhoto) {
      history.back();
    } else {
      const id = photos[selected].dataset.view;
      const section = id === 'portrait' ? hero : byId(id);
      history.replaceState(null, '', '#' + section.id);
      applyRoute();
      // A shared link has no saved scroll position to return to after a slide change.
      section.scrollIntoView({ behavior:'instant', block:'start' });
      const photo = photos[selected];
      if (photo.getBoundingClientRect().bottom > innerHeight) {
        photo.scrollIntoView({ behavior:'instant', block:'center' });
      }
    }
  }
  function applyRoute() {
    const target = byId(location.hash.slice(1));
    const photoIndex = photos.indexOf(target);
    if (photoIndex >= 0 && hasDialog) {
      origin = photos.find(photo => photo.id === history.state?.rkyOpener) || null;
      showPhoto(photoIndex);
      return;
    }
    if (viewer.open) {
      const trigger = origin || photos[selected];
      viewer.close();
      origin = null;
      trigger.focus({ preventScroll:true });
      // A history traversal can focus the previous hash after popstate. Only
      // restore this opener if focus hasn't moved to another control since.
      requestAnimationFrame(() => {
        const active = document.activeElement;
        if (!viewer.open && (active === target || active === document.body)) {
          trigger.focus({ preventScroll:true });
        }
      });
    }
    schedule();
  }
  if (hasDialog) {
    addEventListener('pageshow', () => requestAnimationFrame(focusViewer));
    photos.forEach((photo, index) => {
      photo.setAttribute('aria-haspopup', 'dialog');
      photo.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.button !== 0) return;
        event.preventDefault();
        origin = photo;
        history.pushState({ rkyPhoto:true, rkyOpener:photo.id }, '', '#' + photo.id);
        showPhoto(index);
      });
    });
    byId('close').addEventListener('click', closePhoto);
    viewer.addEventListener('cancel', event => { event.preventDefault(); closePhoto(); });
    byId('next').addEventListener('click', () => movePhoto(1));
    byId('previous').addEventListener('click', () => movePhoto(-1));
    viewer.addEventListener('keydown', event => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        movePhoto(event.key === 'ArrowLeft' ? -1 : 1);
      }
    });
    image.addEventListener('pointerdown', event => {
      if (event.isPrimary && event.pointerType === 'touch') startPoint = [event.clientX, event.clientY];
    });
    image.addEventListener('pointercancel', () => { startPoint = null; });
    image.addEventListener('pointerup', event => {
      if (!startPoint || !event.isPrimary) return;
      const dx = event.clientX - startPoint[0], dy = event.clientY - startPoint[1];
      startPoint = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) movePhoto(dx < 0 ? 1 : -1);
    });
  }
  addEventListener('hashchange', applyRoute);
  addEventListener('popstate', applyRoute);
  applyRoute();

  const copy = byId('copy');
  const address = document.querySelector('.address a');
  const status = byId('status');
  let reset;
  copy.addEventListener('click', async () => {
    clearTimeout(reset);
    try {
      await navigator.clipboard.writeText(address.href.slice(7));
      (copy.firstElementChild || copy).textContent = '已复制';
      status.textContent = '邮箱地址已复制。';
    } catch {
      const range = document.createRange();
      range.selectNodeContents((address.querySelector('.button-face') || address).firstChild);
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      (copy.firstElementChild || copy).textContent = '已选中，请复制';
      status.textContent = '长按选中的地址或使用复制快捷键。';
    }
    reset = setTimeout(() => {
      (copy.firstElementChild || copy).textContent = '复制邮箱';
      status.textContent = '';
    }, 3600);
  });
  copy.hidden = false;
})();


// Motion score: keep the production viewport timing and independent one-shot
// and reversible paths. Anchors, navigation and native links work without it.
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const mouse = matchMedia('(hover:hover) and (pointer:fine)');
  let reduce = preference.matches;
  const loader = $('#loader'), loaderN = $('#loaderNum'), loaderB = $('#loaderBar');
  const root = document.documentElement;

  // Allow immediate keyboard, wheel, tap and deep-link entry. No timer ever
  // owns a link or takes focus. The 1250 ms cubic run is purely an intro.
  function playIntro() {
    const t0 = performance.now();
    let raf = 0, ready = 0;
    const events = new AbortController();
    function show() {
      document.body.classList.add('is-ready');
      events.abort();
    }
    function skip() {
      cancelAnimationFrame(raf);
      clearTimeout(ready);
      loader.hidden = true;
      document.body.classList.remove('is-locked');
      show();
    }
    function tick(now) {
      const p = Math.min(1, Math.max(0, now - t0) / 1250);
      const v = Math.round((1 - Math.pow(1 - p, 3)) * 100);
      loaderN.textContent = String(v).padStart(2, '0');
      loaderB.style.width = v + '%';
      if (p < 1) { raf = requestAnimationFrame(tick); return; }
      loader.classList.add('is-done');
      document.body.classList.remove('is-locked');
      ready = setTimeout(show, 420);
      loader.addEventListener('transitionend', () => { loader.hidden = true; }, { once:true });
    }
    if (reduce || location.hash || scrollY > 0) return skip();
    for (const name of ['keydown', 'pointerdown', 'wheel', 'scroll', 'hashchange']) {
      addEventListener(name, skip, { passive:true, capture:true, signal:events.signal });
    }
    preference.addEventListener('change', skip, { signal:events.signal });
    loader.hidden = false;
    document.body.classList.add('is-locked');
    raf = requestAnimationFrame(tick);
  }

  // Working in layout coordinates prevents transform feedback on reverse scroll.
  const PRESETS = {
    rise:  { from: 1.00, to: 0.30 },   // 块级内容浮起淡入
    blur:  { from: 0.98, to: 0.34 },   // 大标题：多一层轻微模糊，像对上焦
    read:  { from: 0.88, to: 0.34 },   // 段落逐段点亮
    lines: { from: 0.98, to: 0.52 },
    drive: { from: 0.92, to: 0.40 },   // 技能进度条、联系页光晕
  };
  const scrubEls = [];
  const stacked = matchMedia('(max-width:740px)');
  let layoutDirty = false, measuredWidth = 0;
  let heroEl = null;
  function layoutTop(el) {
    let y = 0;
    for (let n = el; n; n = n.offsetParent) {
      // offsetTop of a pinned heading includes the *current* sticky offset.
      // The wrapping grid cell is its in-flow origin, even on a deep link.
      if (n.id === 'about-title' && n.offsetParent?.classList.contains('about-heading')) continue;
      y += n.offsetTop;
    }
    return y;
  }
  function addScrub(el, opts = {}) {
    const preset = PRESETS[opts.preset] || PRESETS.rise;
    const d = opts.delay || 0;
    scrubEls.push({
      el,
      from: (opts.from ?? preset.from) - d,
      to: (opts.to ?? preset.to) - d,
      blur: opts.preset === 'blur',
      top: 0, h: 1,
      target: 0, cur: 0,
      done: false, photo: !!opts.photo, active: true,
    });
  }
  const rangeOf = (el) => ({
    from: el.dataset.scrubFrom !== undefined ? parseFloat(el.dataset.scrubFrom) : undefined,
    to: el.dataset.scrubTo !== undefined ? parseFloat(el.dataset.scrubTo) : undefined,
  });
  const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
  function invalidateLayout() {
    // Resize and scroll can arrive in either order when mobile chrome moves.
    // Never drive a new scroll offset through the old document coordinates.
    layoutDirty = true;
    scheduleScroll();
  }
  function measure(instant = true) {
    layoutDirty = false;
    const vh = window.innerHeight;
    const sameWidth = measuredWidth === innerWidth;
    measuredWidth = innerWidth;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
    for (const it of scrubEls) {
      // In a single column the caption (and sometimes an album link)
      // comes first. Start the actual photograph at its own layout edge.
      // On wider screens the print and its article share one track.
      it.active = !it.photo || stacked.matches;
      if (!it.active) {
        if (it.painted !== undefined) {
          it.el.style.removeProperty('--p');
          it.painted = undefined;
        }
        continue;
      }
      it.top = layoutTop(it.el);
      it.h = it.el.offsetHeight || 1;
      const highest = it.top - maxScroll;                 // 视口坐标，越小越高
      const fromPx = it.from * vh;
      const end = it.photo ? Math.max(it.to * vh, vh - .86 * it.h) : it.to * vh;
      it.toPx = Math.min(Math.max(end, highest), fromPx - 80);
      it.fromPx = fromPx;
    }
    heroEl = $('.hero');
    if (heroEl) heroEl.__top = layoutTop(heroEl) - nav.offsetHeight;
    // Height-only changes keep the 85 ms easing already in flight. Initial
    // entry, rotation and a menu jump still paint the destination immediately.
    if (instant || !sameWidth || reduce) syncScrub(window.scrollY, vh);
  }
  function syncScrub(y, vh) {
    updateTargets(y, vh);
    heroCur = heroEl && !reduce ? clamp01((y - heroEl.__top) / (vh * .85)) : 0;
    for (const it of scrubEls) it.cur = it.target;
    paint();
  }
  function updateTargets(y, vh) {
    for (const it of scrubEls) {
      if (!it.active) continue;
      const top = it.top - y;                       // 元素顶边此刻在视口里的位置
      const span = it.fromPx - it.toPx;
      it.target = reduce ? 1 : span > 0 ? clamp01((it.fromPx - top) / span) : 0;
    }
  }
  const damp = (cur, target, dt, tau) => cur + (target - cur) * (1 - Math.exp(-dt / tau));
  window.__scrub = () => scrubEls.filter(it => it.active).map(it => ({
    el: (it.el.className || it.el.tagName).toString().slice(0, 28),
    cachedDocTop: it.top,
    actualDocTop: layoutTop(it.el),
    fromPx: it.fromPx,
    toPx: it.toPx,
    target: it.target,
    cur: it.cur,
  }));
  let rafId = 0;
  let lastT = 0;
  function paint() {
    for (const it of scrubEls) {
      if (!it.active) continue;
      const v = it.cur.toFixed(4);
      if (v !== it.painted) {
        it.painted = v;
        it.el.style.setProperty('--p', v);
      }
      if (it.blur) {
        const done = it.cur > 0.995;
        if (done !== it.done) { it.done = done; it.el.classList.toggle('is-done', done); }
      }
    }
    if (heroEl) {
      const hv = heroCur.toFixed(4);
      if (hv !== heroPainted) {
        heroPainted = hv;
        heroEl.style.setProperty('--hero-p', hv);
      }
    }
  }
  let heroCur = 0;
  let heroPainted = null;
  function frame(now) {
    if (reduce) { rafId = 0; return; }
    if (layoutDirty) measure(false);
    const dt = Math.max(1, Math.min(64, now - lastT));
    lastT = now;
    const y = window.scrollY;
    const vh = window.innerHeight;
    updateTargets(y, vh);
    const heroTarget = heroEl ? clamp01((y - heroEl.__top) / (vh * 0.85)) : 0;
    heroCur = damp(heroCur, heroTarget, dt, 90);
    let busy = Math.abs(heroCur - heroTarget) > 0.0008;
    for (const it of scrubEls) {
      if (!it.active) continue;
      it.cur = damp(it.cur, it.target, dt, 85);
      if (Math.abs(it.target - it.cur) > 0.0008) busy = true;
      else it.cur = it.target;
    }
    paint();
    if (busy) rafId = requestAnimationFrame(frame);
    else { rafId = 0; paint(); }
  }
  function kick() {
    if (reduce) return;
    if (!rafId) { lastT = performance.now(); rafId = requestAnimationFrame(frame); }
  }
  const nav      = $('#nav');
  const progress = $('#progress');
  const welcome  = $('#welcome');
  welcome?.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.target.closest('a,button,input,select,textarea,summary')) return;
    if (getSelection()?.isCollapsed === false) return;
    $('#enter').click();
  });
  // The welcome can be taller than the viewport. Key the stagger to the
  // visible name band, not a fraction of the cover. A deep link or restored
  // scroll position should paint immediately, not replay an offscreen intro.
  const identity = $('#identity');
  let directEntry = scrollY > 0 || (location.hash && !['#top', '#welcome'].includes(location.hash));
  function cueHero(y, vh, coverEnd) {
    const body = document.body.classList;
    const entered = body.contains('is-hero') || body.contains('hero-static');
    if (entered && y >= coverEnd) return;
    const name = identity.getBoundingClientRect();
    if (entered) {
      // Re-arm only when the whole name has cleared the lower edge. This
      // leaves small reversals and bounces within a single uninterrupted run.
      if (name.top >= vh) body.remove('is-hero', 'hero-static');
    } else if (name.top <= vh - Math.min(64, name.height * .38)) {
      body.add(reduce || directEntry || name.bottom <= 0 ? 'hero-static' : 'is-hero');
      directEntry = false;
    }
  }
  let lastY = 0;
  let lastSweepY = 0;
  let navHeight = innerHeight;
  let ticking = false;
  function onScroll() {
    if (layoutDirty) measure(false);
    const y = Math.max(0, window.scrollY);
    const vh = window.innerHeight;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const start = welcome.offsetHeight;
    progress.style.transform = 'scaleX(' + (max > 0 ? clamp01(y / max) : 0) + ')';
    const leavingWelcome = y > start * 0.98;
    document.body.classList.toggle('at-welcome', !leavingWelcome);
    document.body.classList.toggle('past-welcome', y > start * 1.02);
    cueHero(y, vh, start);
    if (welcome && !reduce && y < vh * 1.4) {
      const p = Math.min(1, y / vh);
      welcome.style.setProperty('--wy', `${(-y * 0.09).toFixed(1)}px`);
      welcome.style.setProperty('--wo', String(Math.max(0, 1 - p * 1.15)));
    }
    nav.classList.toggle('is-stuck', y > start + 40);
    // The browser may move scrollY to keep an anchor in place during a
    // resize. That alone is not a new swipe and must not flash the header.
    if (y <= start + 320 || nav.matches('.open,.is-linking')) nav.classList.remove('is-hidden');
    else if (vh === navHeight && y !== lastY) nav.classList.toggle('is-hidden', y > lastY);
    navHeight = vh;
    lastY = y;
    if (nav.classList.contains('is-linking')) {
      // A tap skips the intervening sections. Apply the final scroll state
      // before paint instead of dragging hidden text through the old scrub.
      cancelAnimationFrame(rafId);
      rafId = 0;
      syncScrub(y, vh);
      revealSweep(true);
      nav.classList.remove('is-linking');
    } else {
      if (Math.abs(y - lastSweepY) > vh * 0.9) revealSweep();
      kick();
    }
    lastSweepY = y;
    ticking = false;
  }
  function scheduleScroll() {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }
  window.addEventListener('scroll', scheduleScroll, { passive:true });
  // A second tap on the same destination may not fire a scroll event.
  // Share the same paint and clear the temporary pin in either case.
  nav.addEventListener('click', () => {
    if (nav.classList.contains('is-linking')) scheduleScroll();
  });
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    entries.forEach((entry, i) => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      el.style.transitionDelay = Math.min(i, 4) * 80 + 'ms';
      el.classList.add('is-in');
      const counter = el.querySelector('[data-count]');
      if (counter) runCount(counter);
      io?.unobserve(el);
    });
  }, { threshold: 0.18, rootMargin: '0px 0px -8% 0px' }) : null;
  for (const el of $$('[data-reveal]')) {
    if (!io) { el.classList.add('is-in'); continue; }
    const number = el.querySelector('[data-count]');
    if (number && !reduce) number.textContent = '0';
    io.observe(el);
  }
  function splitLines(el) {
    const groups = [[]];
    for (const node of Array.from(el.childNodes)) {
      if (node.nodeType === 1 && node.tagName === 'BR') { groups.push([]); continue; }
      groups[groups.length - 1].push(node);
    }
    const lines = groups.filter(g => g.some(n => (n.textContent || '').trim()));
    if (lines.length < 1) return [];
    el.textContent = '';
    return lines.map((nodes, i) => {
      const mask = document.createElement('span');
      mask.className = 'ln';
      const inner = document.createElement('span');
      inner.className = 'ln__in';
      nodes.forEach(n => inner.appendChild(n));
      mask.appendChild(inner);
      el.appendChild(mask);
      return inner;
    });
  }
  function buildScrub() {
    $$('[data-scrub="lines"]').forEach(el => {
      const range = rangeOf(el);
      for (const inner of splitLines(el)) {
        addScrub(inner, { preset: 'lines', ...range });
      }
    });
    $$('[data-scrub]').forEach(el => {
      const kind = el.dataset.scrub;
      if (kind === 'lines' || !PRESETS[kind]) return;
      addScrub(el, {
        preset: kind,
        delay: parseFloat(el.dataset.scrubDelay) || 0,
        ...rangeOf(el),
      });
    });
    for (const print of $$('.frame .print')) addScrub(print, { photo: true });
    measure();
    if (window.ResizeObserver) new ResizeObserver(invalidateLayout).observe(root);
    if (document.fonts?.ready) document.fonts.ready.then(invalidateLayout);
    window.addEventListener('load', invalidateLayout);
    window.addEventListener('resize', invalidateLayout, { passive:true });
    window.addEventListener('orientationchange', invalidateLayout, { passive:true });
  }
  try {
    buildScrub();
  } catch (err) {
    console.error('[scrub] Scroll animation unavailable; using static content:', err);
    document.documentElement.classList.add('scrub-off');
  }
  function revealSweep(landing = false) {
    const vh = window.innerHeight;
    // Read first, then write. A menu jump shouldn't start counters or
    // consume one-shot entrances in sections the user didn't actually see.
    const visible = $$('[data-reveal]:not(.is-in)').filter(el => {
      const box = el.getBoundingClientRect();
      return box.top < vh && (!landing || box.bottom > 0);
    });
    for (const el of visible) {
      if (landing) el.classList.add('direct-entry');
      el.classList.add('is-in');
      io?.unobserve(el);
      const c = el.querySelector('[data-count]');
      if (c && c.textContent === '0') runCount(c);
    }
  }
  function runCount(el) {
    const target = parseFloat(el.dataset.count) || 0;
    if (reduce) { el.textContent = target; return; }
    const dur = 1400;
    const start = performance.now();
    // A long menu jump can cross the profile in a few frames. Keep its
    // original clock, but avoid laying out off-screen digits on every frame.
    const edge = nav.classList.contains('is-linking') ? layoutTop(el) + el.offsetHeight + 48 : Infinity;
    (function step(now) {
      const p = reduce ? 1 : Math.min(1, (now - start) / dur);
      const e = 1 - Math.pow(1 - p, 4);
      const value = String(Math.round(e * target));
      if ((p === 1 || lastY <= edge) && el.textContent !== value) el.textContent = value;
      if (p < 1) requestAnimationFrame(step);
    })(start);
  }

  // The follower is decoration only; once it has caught up it stops costing a frame.
  const cursor = $('#cursor');
  let mx = innerWidth / 2, my = innerHeight / 2, cx = mx, cy = my, followId = 0;
  function follow() {
    cx += (mx - cx) * .18;
    cy += (my - cy) * .18;
    cursor.style.transform = 'translate3d(' + cx.toFixed(2) + 'px,' + cy.toFixed(2) + 'px,0)';
    followId = Math.abs(mx - cx) + Math.abs(my - cy) > .04 ? requestAnimationFrame(follow) : 0;
  }
  function off() {
    cursor.classList.remove('is-on','is-lg');
    cancelAnimationFrame(followId);
    followId = 0;
  }
  const controls = 'a,button,summary,[data-cursor]';
  window.addEventListener('pointermove', e => {
    if (reduce || !mouse.matches || e.pointerType !== 'mouse' || !(e.target instanceof Element)) return off();
    mx = e.clientX; my = e.clientY;
    cursor.classList.add('is-on');
    cursor.classList.toggle('is-lg', !!e.target.closest(controls));
    if (!followId) followId = requestAnimationFrame(follow);
  }, { passive:true });
  document.addEventListener('pointerover', e => {
    if (cursor.classList.contains('is-on')) cursor.classList.toggle('is-lg', !!e.target.closest(controls));
  });
  document.addEventListener('pointerout', e => {
    if (!e.relatedTarget) off();
    else if (!e.relatedTarget.closest?.(controls)) cursor.classList.remove('is-lg');
  });
  document.addEventListener('mouseleave', off);
  document.addEventListener('visibilitychange', off);
  document.addEventListener('keydown', off);
  addEventListener('blur', off);
  mouse.addEventListener('change', off);

  // Independent kinetic text and folded-foil solvers. Keep both dormant on a
  // reduced-motion first visit and suspend the RAF loops off the cover.
  let welcomeStarted = false;
  function initWelcome() {
    if (welcomeStarted || reduce) return;
    welcomeStarted = true;
    const finePointer = mouse;
    const shardCv = $('#shards');
    const titleEl = $('.welcome__title');
    const bodyEl  = $('.cover-copy');
    const canChars = !!(welcome && shardCv && titleEl && bodyEl && !reduce);
    if (canChars) {
      const chars = [];
      for (const line of $$('.welcome__line > span', titleEl)) {
        const text = line.dataset.text || line.textContent;
        line.textContent = '';
        line.classList.add('is-split');   // 让整行那层退位，描边填充下沉到每个字
        for (const ch of text) {          // for...of 按码点走，不会把字拆成半个
          const s = document.createElement('span');
          s.className = 'welcome__ch';
          s.dataset.text = ch;            // 填充那层要用 attr(data-text)
          s.textContent = ch;
          line.appendChild(s);
          const i = chars.length;
          chars.push({
            el: s, cx: 0, cy: 0, h: 120, sc: 1, v: 0, tf: '',
            i,
            sx: (i % 2 ? 1 : -1) * (.3 + ((i * 37) % 100) / 100 * 1.0),
            rot: (i % 2 ? 1 : -1) * (5 + ((i * 53) % 100) / 100 * 12),
          });
        }
      }
      const CH_AMP = .105;     // 留出字间距，悬停时仍有弹性
      const dot = titleEl.querySelector('.period');
      if (dot && chars.length) chars.at(-1).el.append(dot);
      const CH_K = 400;          // ω²
      const CH_C = 18;           // 2ζω
      let radius = 320;
      function offsetIn(el, root) {
        let x = 0, y = 0, n = el;
        while (n && n !== root) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
        return { x, y };
      }
      function measure() {
        const b = bodyEl.getBoundingClientRect();
        for (const c of chars) {
          const o = offsetIn(c.el, bodyEl);
          c.cx = b.left + o.x + c.el.offsetWidth / 2;
          c.cy = b.top + o.y + c.el.offsetHeight / 2;
          c.h = c.el.offsetHeight;        // 散开的位移量按字高算，跟着字号走
        }
        if (chars[0]) radius = Math.max(120, chars[0].el.offsetHeight * 2.1);
      }
      // Six tenths of a screen is enough for all ten glyphs to clear the headline.
      const SCAT_VH = .55;        // 散开占 0 → 0.55 屏
      const SCAT_STAGGER = .045;  // 每个字晚启动一点，形成"依次飞走"的波
      let scat = 0;               // 当前进度（阻尼跟随，滚轮再快也不会跳）
      const mouse = { x: 0, y: 0, has: false };
      let inside = false;
      let running = false, lastT = 0;
      const live = () => !reduce && window.scrollY < welcome.offsetHeight * .98 && !document.hidden;
      function reset() {
        for (const c of chars) {
          c.sc = 1; c.v = 0;
          if (c.tf !== '') { c.el.style.transform = ''; c.el.style.opacity = ''; c.tf = ''; }
        }
        scat = 1;                 // 已经滚过欢迎页，进度就停在"完全散开"
        mouse.has = false; inside = false;
      }
      function frame(now) {
        const dt = Math.min((now - lastT) / 1000, 1 / 30) || 1 / 60;
        lastT = now;
        if (!live()) { reset(); running = false; return; }
        let moving = false;
        const st = Math.min(1, Math.max(0, window.scrollY / (innerHeight * SCAT_VH)));
        if (Math.abs(st - scat) > .0015) {
          scat += (st - scat) * (1 - Math.exp(-dt / .08));
          moving = true;
        } else scat = st;
        const span = Math.max(.15, 1 - SCAT_STAGGER * (chars.length - 1));
        for (const c of chars) {
          let target = 1;
          if (inside && scat < .15) {
            const d = Math.hypot(mouse.x - c.cx, mouse.y - c.cy);
            if (d < radius) {
              const f = 1 - d / radius;
              target = 1 + CH_AMP * f * f;      // 平方衰减：正下方最弹，边缘几乎不动
            }
          }
          c.v += ((target - c.sc) * CH_K - c.v * CH_C) * dt;
          c.sc += c.v * dt;
          const settled = Math.abs(c.sc - target) < 8e-4 && Math.abs(c.v) < 8e-3;
          if (settled) { c.sc = target; c.v = 0; }
          else moving = true;
          const lp = Math.min(1, Math.max(0, (scat - c.i * SCAT_STAGGER) / span));
          const e = lp * lp * (3 - 2 * lp);
          const ty = -e * c.h * .95;
          const tx = e * c.sx * c.h * .44;
          const rot = e * c.rot * .55;
          const s = c.sc * (1 - e * .16);
          const op = 1 - Math.max(0, (e - .4) / .6);
          let tf = '';
          if (e > 0 || c.sc !== 1) {
            tf = 'translate3d(' + tx.toFixed(2) + 'px,' + ty.toFixed(2) + 'px,0)' +
              ' rotate(' + rot.toFixed(2) + 'deg) scale(' + s.toFixed(4) + ')';
          }
          if (tf !== c.tf) {
            c.el.style.transform = tf;
            c.el.style.opacity = (e > 0 && op < .999) ? op.toFixed(3) : '';
            c.tf = tf;
          }
        }
        if (moving) requestAnimationFrame(frame);
        else running = false;
      }
      function kick() {
        if (running || !live()) return;
        running = true;
        lastT = performance.now();
        requestAnimationFrame(frame);
      }
      {
        welcome.addEventListener('pointerenter', (e) => {
          if (reduce || !finePointer.matches || e.pointerType !== 'mouse') return;
          inside = true;
          mouse.x = e.clientX; mouse.y = e.clientY; mouse.has = true;
          kick();
        }, { passive: true });
        welcome.addEventListener('pointermove', (e) => {
          if (reduce || !finePointer.matches || e.pointerType !== 'mouse') return;
          mouse.has = true; inside = true;
          mouse.x = e.clientX; mouse.y = e.clientY;
          kick();
        }, { passive: true });
        welcome.addEventListener('pointerleave', () => { inside = false; kick(); }, { passive: true });
      }
      addEventListener('scroll', () => {
        if (live()) {
          kick();
        } else {
          if (mouse.has || chars.some(c => c.sc !== 1)) reset();
          running = false;
        }
      }, { passive: true });
      preference.addEventListener('change', () => {
        if (reduce) reset(); else { measure(); kick(); }
      });
      document.addEventListener('visibilitychange', () => { if (live()) kick(); });
      measure();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
      addEventListener('load', measure);
      let rt = 0;
      addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(measure, 150); });
      window.__welcomeFx = () => ({
        running,
        inside,
        radius: Math.round(radius),
        scat: +scat.toFixed(4),
        chars: chars.map(c => +c.sc.toFixed(4)),
      });

    }
    if (shardCv && !reduce) {
      const g2 = shardCv.getContext('2d', { alpha: true });
      if (g2) {
        // Pearl highlights on two triangular faces; only the palette differs.
        const PI = Math.PI;
        const sat = v => (v < 0 ? 0 : v > 1 ? 1 : v);
        const sstep = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
        const mixN = (a, b, t) => a + (b - a) * t;
        const SR = 1, SG = 0x51 / 255, SB = 0x29 / 255;
        const AR = 1, AG = 0xc4 / 255, AB = 0x7e / 255;
        const HM = .78;
        const HR = mixN(AR, 1, HM), HG = mixN(AG, 1, HM), HB = mixN(AB, 1, HM);
        const ROUGH = .46, BRIGHT = .92, GLOW = .54;
        const EXPOSURE = 1.12;                    // 暗底 lightSurface=0 → 1.12
        const SPEC_POW = mixN(92, 9, ROUGH);      // 53.8
        const BROAD_GAIN = mixN(.3, .86, 1 - ROUGH);
        const FRES_GAIN = .15 + GLOW * .16;
        const LL = Math.hypot(-.38, .58, 1);
        const KX = -.38 / LL, KY = .58 / LL, KZ = 1 / LL;
        const SBOX_AR = -.34, SBOX_AY = .28, SBOX_AW = .52 + ROUGH * .3, SBOX_AH = .22 + ROUGH * .3;
        const SBOX_BR = .48, SBOX_BY = -.08, SBOX_BW = .12, SBOX_BH = .72;
        const FACET_NX = .394903, FACET_NZ = .918723;
        const TURB = .36;
        const STRETCH = 1.034;
        const SPEED = .24;
        const ROLL_RATE = 2.4;
        const SHARD_W = .009 * 1.1 * .96;        // shardWorldSize × shardSize × detail
        const I_RADIUS = .18 * 1.5 * 2;
        const I_STRENGTH = .5;
        const SHIFT = .36, BEND = .65;
        const PEAK_X = .6455, PEAK_V = .3916;     // x*exp(-1.2x²) 的极值点与极值
        const R_SPEED = 4.2, R_TAIL = 1.8;
        const hashU32 = v => {
          const s = (Math.imul(v, 747796405) + 2891336453) >>> 0;
          const w = Math.imul(((s >>> ((s >>> 28) + 4)) ^ s), 277803737) >>> 0;
          return ((w >>> 22) ^ w) >>> 0;
        };
        const uf = v => hashU32(v) * (1 / 4294967296);
        const ARC = new Float32Array([
          0.000000, 0.028092, 0.055939, 0.083892, 0.112291, 0.141449, 0.171637, 0.203033,
          0.235650, 0.269282, 0.303537, 0.337982, 0.372308, 0.406392, 0.440263, 0.474026,
          0.507794, 0.541636, 0.575553, 0.609470, 0.643257, 0.676761, 0.709855, 0.742465,
          0.774594, 0.806319, 0.837790, 0.869218, 0.900862, 0.933020, 0.965991, 1.000000,
        ]);
        const arcAt = ph => {
          const s = (ph < 0 ? 0 : ph > .999999 ? .999999 : ph) * 31;
          const i = s | 0;
          return ARC[i] + (ARC[i + 1] - ARC[i]) * (s - i);
        };
        const GEO = [
          [0, 1, .34], [-.72, 0, 0], [0, -1, .34],
          [0, 1, .34], [0, -1, .34], [.72, 0, 0],
        ];
        const isSmall = innerWidth < 820;
        const PRESET = isSmall ? { count: 320, dpr: 1.5 } : { count: 960, dpr: 2 };
        const DPR = Math.min(devicePixelRatio || 1, PRESET.dpr);
        const MOB_Y0 = 1.12, MOB_BOW = .45;
        const MOB_LANE = .52;                     // 竖屏下车道宽度（桌面是 1）
        const MOB_X1 = .78;
        let W = 0, H = 0, aspect = 1, pathLen = 1, portrait = false;
        const size = () => {
          W = Math.max(1, Math.round(innerWidth * DPR));
          H = Math.max(1, Math.round(innerHeight * DPR));
          shardCv.width = W; shardCv.height = H;
          aspect = W / Math.max(H, 1);
          portrait = aspect < .82;
          pathLen = portrait
            ? Math.hypot(1.22 * aspect * (1 + MOB_X1), 2 * MOB_Y0)
            : Math.hypot(2.44 * aspect, Math.sqrt(5));
        };
        size();
        const shards = [];
        for (let i = 0; i < PRESET.count; i++) {
          const seedPhase = uf((Math.imul(i, 1664525) + 1013904223) >>> 0);
          const seedLane = uf((Math.imul(i, 2246822519) + 3266489917) >>> 0);
          const seedDepth = uf((Math.imul(i, 668265263) + 374761393) >>> 0);
          const seedScale = uf((Math.imul(i, 1597334677) + 3812015801) >>> 0);
          const looseSeed = uf((Math.imul(i, 3266489917) + 668265263) >>> 0);
          const signed = seedLane * 2 - 1;
          const xMul = mixN(.72, 1.08, seedLane), yMul = mixN(.82, 1.12, seedDepth);
          const local = new Float64Array(18);
          for (let k = 0; k < 6; k++) {
            local[k * 3] = GEO[k][0] * xMul + (seedDepth - .5) * (1 - Math.abs(GEO[k][1] * yMul)) * .16;
            local[k * 3 + 1] = GEO[k][1] * yMul;
            local[k * 3 + 2] = GEO[k][2];
          }
          shards.push({
            seedPhase, seedLane, seedDepth,
            lane: (signed < 0 ? -1 : 1) * Math.pow(Math.abs(signed), .72),
            looseMul: 1 + sstep(.92, 1, looseSeed) * .72,
            depthBase: seedDepth * 2 - 1,
            rollOff: seedLane * 2 * PI,
            rollDir: mixN(-1.5, 1.7, seedDepth),
            sizeBase: SHARD_W * (.46 + seedScale * .58 + Math.pow(seedScale, 12) * 1.55),
            local,
          });
        }
        const pointer = { x: -9, y: -9, presence: 0, active: false };
        const hold = { id: null, amount: 0, vel: 0, phase: 0, t: 0 };
        const ripples = [];
        const px6 = new Float64Array(6), py6 = new Float64Array(6);
        let travel = 0, flowDist = 0;
        let last = 0, raf = 0;
        let level = 0, lastCost = 0, costAvg = 0;
        let frames = 0, pressure = 0, calm = 0, lastChange = 0;
        const WARMUP = 90;                        // 前 ~1.5s 不计入判据
        const COUNT_STEPS = [1, .72, .5];
        const shardLive = () => !reduce && window.scrollY < welcome.offsetHeight * .98 && !document.hidden;
        function render(now) {
          raf = 0;
          if (!shardLive()) return;
          const dt = last ? Math.min(.05, (now - last) / 1000) : 1 / 60;
          last = now;
          const t0 = performance.now();
          flowDist += dt * SPEED;
          travel = (travel + (dt * SPEED) / pathLen) % 1;
          const pr = pointer.active ? 24 : 12;
          pointer.presence += ((pointer.active ? 1 : 0) - pointer.presence) * Math.min(1, dt * pr);
          if (pointer.presence < .001) pointer.presence = 0;
          const pWorldX = (2 * (pointer.x * DPR) / W - 1) * aspect;
          const pWorldY = 1 - 2 * (pointer.y * DPR) / H;
          const force = -I_STRENGTH * pointer.presence * (1 - hold.amount);
          const prevT = hold.t;
          hold.t = hold.id === null ? 0 : hold.t + dt;
          const engaging = hold.id !== null && hold.t > .15;
          const step = engaging && prevT < .15 ? hold.t - .15 : dt;
          const want = engaging ? 1 : 0;
          const resp = engaging ? 3.8 : 3.2;
          const dec = Math.exp(-resp * step);
          const o = hold.amount - want;
          const mom = hold.vel + resp * o;
          hold.amount = want + (o + mom * step) * dec;
          hold.vel = (hold.vel - resp * mom * step) * dec;
          if (Math.abs(hold.amount - want) < 1e-4 && Math.abs(hold.vel) < .001) { hold.amount = want; hold.vel = 0; }
          if (hold.amount > 0) hold.phase += dt * (.35 + hold.amount * .5);
          for (const r of ripples) r.age += dt;
          while (ripples.length && ripples[0].age > ripples[0].life) ripples.shift();
          g2.setTransform(1, 0, 0, 1, 0, 0);
          g2.clearRect(0, 0, W, H);
          const n = Math.round(shards.length * COUNT_STEPS[level]);
          const halfW = W / 2, halfH = H / 2;
          const laneK = portrait ? MOB_LANE : 1;
          const shiftX = (pointer.x * DPR / W - .5) * .38 * pointer.presence;
          const shiftY = (pointer.y * DPR / H - .5) * -.24 * pointer.presence;
          const sAr = SBOX_AR + shiftX * .36, sAy = SBOX_AY + shiftY * .36;
          const sBr = SBOX_BR - shiftX * .2, sBy = SBOX_BY - shiftY * .2;
          const holdAmt = hold.amount, holdPhase = hold.phase;
          for (let i = 0; i < n; i++) {
            const s = shards[i];
            const phase = (s.seedPhase + travel) % 1;
            const t = arcAt(phase);
            const XP = aspect * 1.22;
            let wx0, dx0, wy0, dy0;
            if (portrait) {
              wx0 = mixN(-XP, XP * MOB_X1, t);
              dx0 = XP * (1 + MOB_X1);
              wy0 = MOB_Y0 - 2 * MOB_Y0 * t + MOB_BOW * Math.sin(t * PI);
              dy0 = -2 * MOB_Y0 + MOB_BOW * PI * Math.cos(t * PI);
            } else {
              wx0 = mixN(-XP, XP, t);
              dx0 = 2 * XP;
              wy0 = Math.sin((t * 1.72 - .2) * PI) * .54 + Math.sin(t * 3 * PI) * .12;
              dy0 = Math.cos((t * 1.72 - .2) * PI) * 1.72 * PI * .54 + Math.cos(t * 3 * PI) * 3 * PI * .12;
            }
            const wz0 = Math.cos((t * 2 - .7) * PI) * .22;
            const dz0 = -Math.sin((t * 2 - .7) * PI) * 2 * PI * .22;
            const dl = Math.sqrt(dx0 * dx0 + dy0 * dy0 + dz0 * dz0) || 1;
            let dxn = dx0 / dl, dyn = dy0 / dl, dzn = dz0 / dl;
            const pnx = -dyn, pny = dxn;          // 横截面里与流向垂直的方向
            const prof = .46 + Math.pow(Math.max(Math.sin(phase * PI), 0), .72) * .54;
            const flowWave = Math.sin(phase * 37.6991118431 + s.seedDepth * 12);
            const laneW = (s.lane * .56 + flowWave * .055 * TURB) * prof * s.looseMul * laneK;
            let rx = wx0 + pnx * laneW;
            let ry = wy0 + pny * laneW;
            let rz = wz0 + s.depthBase + Math.cos(phase * 31.4159265359 + s.seedLane * 8) * .06 * TURB;
            if (force < -.0001 || force > .0001) {
              const ox = (pWorldX - rx) / I_RADIUS, oy = (pWorldY - ry) / I_RADIUS;
              const fx = pny, fy = -pnx;
              const along = ox * fx + oy * fy;
              const across = -ox * fy + oy * fx;
              const a2 = along * along;
              const layer = rz / Math.sqrt(1 + rz * rz);
              const bend = (.22 * a2 + .12 * layer * along) / (1 + a2);
              const ca = (across + bend) / (1 + layer * .18);
              const fall = Math.exp(-.28 * a2 - 1.2 * ca * ca);
              const ffx = ox * fall, ffy = oy * fall;
              const proj = ffx * dxn + ffy * dyn;
              const laX = ffx - dxn * proj, laY = ffy - dyn * proj;
              rx += laX * force * SHIFT;
              ry += laY * force * SHIFT;
              const bx = dxn + laX * force * BEND, by = dyn + laY * force * BEND;
              const bl = Math.sqrt(bx * bx + by * by + dzn * dzn) || 1;
              dxn = bx / bl; dyn = by / bl; dzn = dzn / bl;
            }
            if (holdAmt > .00001) {
              const radius = Math.sqrt(-2 * Math.log(Math.max(s.seedLane, .0001)));
              const ang = s.seedPhase * 2 * PI + holdPhase * (.3 + s.seedDepth * .18);
              const oX = Math.cos(ang), oY = Math.sin(ang);
              const lay = s.seedDepth * 2 * PI;
              const reach = Math.sqrt((rx - pWorldX) ** 2 + (ry - pWorldY) ** 2);
              const amt = Math.pow(holdAmt, 1 + s.seedDepth * .65 + Math.min(reach, 4) * .12);
              rx += (pWorldX + oX * radius * .2 + Math.sin(lay + holdPhase * .22) * .055 - rx) * amt;
              ry += (pWorldY + oY * radius * .16 + Math.cos(lay * 1.7 - holdPhase * .18) * .055 - ry) * amt;
              rz += ((s.seedDepth - .5) * .42 - rz) * amt;
              const cl = Math.sqrt(oX * oX + oY * oY + Math.sin(lay) ** 2 * .1225) || 1;
              const bx = mixN(dxn, -oY / cl, amt), by = mixN(dyn, oX / cl, amt), bz = mixN(dzn, Math.sin(lay) * .35 / cl, amt);
              const bl = Math.sqrt(bx * bx + by * by + bz * bz) || 1;
              dxn = bx / bl; dyn = by / bl; dzn = bz / bl;
            }
            let rippleLight = 0;
            for (let k = 0; k < ripples.length; k++) {
              const rp = ripples[k];
              const persp = 1 / Math.max(.62, 1 - rz * .34);
              const ddx = rx * persp - rp.x, ddy = ry * persp - rp.y;
              const dist = Math.sqrt(ddx * ddx + ddy * ddy + .0016) - .04;
              const a = rp.age - dist / R_SPEED;
              if (a <= 0 || a >= R_TAIL) continue;
              const wave = Math.sin(a * 10) * Math.exp(-a * 3.2) * sstep(0, .14, a) *
                (1 - sstep(1.4, R_TAIL, a)) * rp.strength * I_STRENGTH;
              if (wave === 0) continue;
              const inv = 1 / (dist + .12);
              const pxw = ddx * inv * wave * .28, pyw = ddy * inv * wave * .28, pzw = wave * .12;
              rx += pxw; ry += pyw; rz += pzw;
              rippleLight += Math.abs(wave);
              const bx = dxn + pxw * .7, by = dyn + pyw * .7, bz = dzn + pzw * .7;
              const bl = Math.sqrt(bx * bx + by * by + bz * bz) || 1;
              dxn = bx / bl; dyn = by / bl; dzn = bz / bl;
            }
            if (rippleLight > 1.5) rippleLight = 1.5;
            const sideX = -dyn, sideY = dxn;
            const facX = -dzn * sideY, facY = dzn * sideX, facZ = dxn * sideY - dyn * sideX;
            const roll = s.rollOff + flowDist * s.rollDir * ROLL_RATE;
            const rc = Math.cos(roll), rs = Math.sin(roll);
            const bsX = sideX * rc + facX * rs, bsY = sideY * rc + facY * rs, bsZ = facZ * rs;
            const bfX = facX * rc - sideX * rs, bfY = facY * rc - sideY * rs, bfZ = facZ * rc;
            const sizeW = s.sizeBase * mixN(.56, 1.58, sat(rz * .62 + .5));
            const widthW = sizeW * .72, lenW = sizeW * 1.26 * STRETCH;
            const L = s.local;
            for (let k = 0; k < 6; k++) {
              const lx = L[k * 3], ly = L[k * 3 + 1], lz = L[k * 3 + 2];
              const X = rx + dxn * ly * lenW + bsX * lx * widthW + bfX * lz * widthW;
              const Y = ry + dyn * ly * lenW + bsY * lx * widthW + bfY * lz * widthW;
              const Z = rz + dzn * ly * lenW + bsZ * lx * widthW + bfZ * lz * widthW;
              const pp = 1 / Math.max(.62, 1 - Z * .34);
              px6[k] = halfW + (X / aspect) * pp * halfW;
              py6[k] = halfH - Y * pp * halfH;
            }
            const depthFog = sstep(-.68, .58, rz);
            const dtr = mixN(AR * .52, SR, depthFog);
            const dtg = mixN(AG * .52, SG, depthFog);
            const dtb = mixN(AB * .52, SB, depthFog);
            const bmR = mixN(SR, AR, s.seedLane);
            const bmG = mixN(SG, AG, s.seedLane);
            const bmB = mixN(SB, AB, s.seedLane);
            const fogE = mixN(.42, 1, depthFog) * BRIGHT * EXPOSURE;
            const alpha = mixN(.58, .97, depthFog);
            const aS = alpha.toFixed(3);
            const specDepth = mixN(.82, 1, s.seedDepth);
            const prR = mixN(AR, HR, .18), prG = mixN(AG, HG, .18), prB = mixN(AB, HB, .18);
            const vdx = -rx * .08, vdy = -ry * .08;
            const vl = Math.sqrt(vdx * vdx + vdy * vdy + 1) || 1;
            const vnx = vdx / vl, vny = vdy / vl, vnz = 1 / vl;
            const hx0 = KX + vnx, hy0 = KY + vny, hz0 = KZ + vnz;
            const hl = Math.sqrt(hx0 * hx0 + hy0 * hy0 + hz0 * hz0) || 1;
            const hx = hx0 / hl, hy = hy0 / hl, hz = hz0 / hl;
            let c1r = 0, c1g = 0, c1b = 0;
            for (let tri = 0; tri < 2; tri++) {
              const lnx = tri === 0 ? -FACET_NX : FACET_NX;
              const nx = bsX * lnx + bfX * FACET_NZ;
              const ny = bsY * lnx + bfY * FACET_NZ;
              const nz = bsZ * lnx + bfZ * FACET_NZ;
              const dn = nx * KX + ny * KY + nz * KZ;
              const diffuse = dn > 0 ? dn : 0;
              const hn = nx * hx + ny * hy + nz * hz;
              const specular = hn > 0 ? Math.pow(hn, SPEC_POW) : 0;
              const vn = nx * vnx + ny * vny + nz * vnz;
              let fres = 1 - (vn > 0 ? vn : 0);
              fres = fres * fres; fres = fres * fres;
              const facet = mixN(.76, 1, sstep(-.08, .08, nx));
              const rd = 2 * vn;
              const rxr = rd * nx - vnx, ryr = rd * ny - vny;
              let q1 = (rxr - sAr) / SBOX_AW, q2 = (ryr - sAy) / SBOX_AH;
              if (q1 < 0) q1 = -q1; if (q2 < 0) q2 = -q2;
              q1 *= q1; q2 *= q2;
              const broad = Math.exp(-(q1 * q1 + q2 * q2));
              q1 = (rxr - sBr) / SBOX_BW; q2 = (ryr - sBy) / SBOX_BH;
              if (q1 < 0) q1 = -q1; if (q2 < 0) q2 = -q2;
              q1 *= q1; q2 *= q2;
              const strip = Math.exp(-(q1 * q1 + q2 * q2));
              const lam = (.1 + diffuse * .3) * facet;
              const bGain = broad * BROAD_GAIN * (1 + GLOW * .14);
              const sGain = strip * (.12 + fres * .42);
              const fGain = fres * FRES_GAIN;
              const gGain = (broad * .045 + fres * .075) * GLOW;
              const spec = specular * specDepth;
              let cr = dtr * lam + HR * bGain + AR * sGain + HR * spec + bmR * fGain + AR * gGain;
              let cg = dtg * lam + HG * bGain + AG * sGain + HG * spec + bmG * fGain + AG * gGain;
              let cb = dtb * lam + HB * bGain + AB * sGain + HB * spec + bmB * fGain + AB * gGain;
              if (rippleLight > 0) {
                const g1 = rippleLight * (.85 + fres * .45);
                cr += prR * g1; cg += prG * g1; cb += prB * g1;
              }
              cr *= fogE; cg *= fogE; cb *= fogE;
              cr = sat(cr * (2.51 * cr + .03) / (cr * (2.43 * cr + .59) + .14));
              cg = sat(cg * (2.51 * cg + .03) / (cg * (2.43 * cg + .59) + .14));
              cb = sat(cb * (2.51 * cb + .03) / (cb * (2.43 * cb + .59) + .14));
              if (tri === 1) { c1r = cr; c1g = cg; c1b = cb; }
              const a0 = tri * 3;
              g2.fillStyle = 'rgba(' + ((cr * alpha * 255) | 0) + ',' + ((cg * alpha * 255) | 0) +
                ',' + ((cb * alpha * 255) | 0) + ',' + aS + ')';
              g2.beginPath();
              g2.moveTo(px6[a0], py6[a0]);
              g2.lineTo(px6[a0 + 1], py6[a0 + 1]);
              g2.lineTo(px6[a0 + 2], py6[a0 + 2]);
              g2.closePath();
              g2.fill();
            }
            const egx = px6[2] - px6[0], egy = py6[2] - py6[0];
            if (egx * egx + egy * egy > 9) {
              const cl = .08 + specDepth * .22;
              g2.strokeStyle = 'rgba(' + (((c1r + HR * cl) * alpha * 255) | 0) + ',' +
                (((c1g + HG * cl) * alpha * 255) | 0) + ',' + (((c1b + HB * cl) * alpha * 255) | 0) +
                ',' + aS + ')';
              g2.lineWidth = 1;
              g2.beginPath();
              g2.moveTo(px6[0], py6[0]);
              g2.lineTo(px6[2], py6[2]);
              g2.stroke();
            }
          }
          raf = requestAnimationFrame(render);
          const cost = performance.now() - t0;
          lastCost = cost;
          costAvg = costAvg ? costAvg * .9 + cost * .1 : cost;
          frames++;
          if (frames > WARMUP) {
            const nowMs = performance.now();
            if (costAvg > 13) { pressure++; calm = 0; }
            else if (costAvg < 6) { calm++; pressure = 0; }
            else pressure = 0;
            if (pressure > 90 && nowMs - lastChange > 2200 && level < COUNT_STEPS.length - 1) {
              level++; pressure = 0; calm = 0; lastChange = nowMs;
            } else if (calm > 720 && nowMs - lastChange > 8000 && level > 0) {
              level--; pressure = 0; calm = 0; lastChange = nowMs;
            }
          }
        }
        const wake = () => { if (!raf && shardLive()) { last = 0; raf = requestAnimationFrame(render); } };
        addEventListener('resize', () => { size(); wake(); }, { passive: true });
        addEventListener('scroll', () => { wake(); }, { passive: true });
        document.addEventListener('visibilitychange', () => { wake(); });
        preference.addEventListener('change', () => {
          pointer.active = false; hold.id = null; ripples.length = 0;
          wake();
        });
        {
          addEventListener('pointermove', (e) => {
            if (!shardLive() || !finePointer.matches || e.pointerType !== 'mouse') return;
            pointer.x = e.clientX; pointer.y = e.clientY; pointer.active = true;
            wake();
          }, { passive: true });
          addEventListener('pointerleave', () => { pointer.active = false; wake(); }, { passive: true });
          const pushRipple = (u, v, strength) => {
            ripples.push({
              x: (u * 2 - 1) * aspect, y: 1 - v * 2, age: 0, strength,
              life: Math.hypot((1 + Math.abs(u * 2 - 1)) * aspect, 1 + Math.abs(v * 2 - 1)) / R_SPEED + R_TAIL,
            });
            if (ripples.length > 4) ripples.shift();
          };
          addEventListener('pointerdown', (e) => {
            if (!shardLive() || !finePointer.matches || e.pointerType !== 'mouse' || !welcome.contains(e.target)) return;
            if (e.target instanceof Element && e.target.closest('a, button, input, textarea, select')) return;
            pushRipple(e.clientX / innerWidth, e.clientY / innerHeight, 1);
            hold.id = e.pointerId; hold.t = 0;
            wake();
          }, { passive: true });
          addEventListener('pointerup', (e) => {
            if (hold.id === null || e.pointerId !== hold.id) return;
            hold.id = null;
            if (hold.amount > .1) {
              pushRipple(pointer.x / innerWidth, pointer.y / innerHeight, 1 + hold.amount * .8);
            }
            wake();
          }, { passive: true });
          addEventListener('pointercancel', () => { hold.id = null; }, { passive: true });
          addEventListener('blur', () => { pointer.active = false; hold.id = null; });
        }
        last = 0;
        raf = requestAnimationFrame((t) => {
          render(t);
          shardCv.classList.add('is-ready');
        });
        window.__shards = () => {
          const halfCSS = innerHeight / 2;
          const strength = I_STRENGTH * pointer.presence;
          return {
            running: !!raf,
            count: Math.round(shards.length * COUNT_STEPS[level]),
            level,
            travel: +travel.toFixed(4),
            ripples: ripples.length,
            presence: +pointer.presence.toFixed(3),
            hold: +hold.amount.toFixed(3),
            cost: +lastCost.toFixed(2),
            px: Math.round(pointer.x), py: Math.round(pointer.y),
            force: {
              radiusPx: Math.round(I_RADIUS * halfCSS),
              peakPx: +(strength * SHIFT * halfCSS * PEAK_V).toFixed(1),
              peakAtPx: Math.round(PEAK_X * I_RADIUS * halfCSS),
            },
          };
        };
      }
    }
  }
  function syncMotion() {
    reduce = preference.matches;
    off();
    if (reduce) {
      cancelAnimationFrame(rafId);
      rafId = 0;
      welcome.style.removeProperty('--wy');
      for (const n of $$('[data-count]')) n.textContent = n.dataset.count;
    } else {
      initWelcome();
    }
    measure();
    onScroll();
  }
  preference.addEventListener('change', syncMotion);
  document.addEventListener('toggle', event => {
    if (event.target.matches('details')) invalidateLayout();
  }, true);
  addEventListener('pageshow', () => { measure(); onScroll(); });
  root.classList.add('motion');
  onScroll();
  if (location.hash) setTimeout(revealSweep, 120);
  playIntro();
  initWelcome();
})();
