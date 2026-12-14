/* R-KY · progressive enhancements. The document, anchor navigation, project
   disclosures and original-size image links work on their own. */
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const mast = byId('nav');
  const menu = byId('menu');
  const toggle = byId('burger');
  const hero = byId('hero');
  const narrow = matchMedia('(max-width:820px)');
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const pointer = matchMedia('(hover:hover) and (pointer:fine)');
  const sections = [...menu.querySelectorAll('a')].map(link => ({
    link, section: byId(link.hash.slice(1))
  }));

  byId('year').textContent = new Date().getFullYear();

  // The same list serves desktop, compact navigation and the no-JS layout.
  function menuState(open, restoreFocus = false) {
    mast.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.firstElementChild.textContent = open ? '收起' : '菜单';
    if (open) menu.querySelector('a').focus({ preventScroll:true });
    else if (restoreFocus) toggle.focus({ preventScroll:true });
  }
  toggle.addEventListener('click', () => menuState(!mast.classList.contains('open')));
  menu.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || !narrow.matches) return;
    menuState(false);
    const section = byId(link.hash.slice(1));
    section.tabIndex = -1;
    section.focus({ preventScroll:true });
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && mast.classList.contains('open')) menuState(false, true);
  });
  document.addEventListener('pointerdown', event => {
    if (!mast.contains(event.target) && mast.classList.contains('open')) menuState(false);
  });
  mast.addEventListener('focusout', event => {
    if (event.relatedTarget && !mast.contains(event.relatedTarget)) menuState(false);
  });
  narrow.addEventListener('change', () => menuState(false));
  mast.classList.add('enhanced');
  toggle.hidden = false;

  // The original CTA's 10 × 8 px attraction field. Scale and the existing
  // hover lift are CSS-driven, independent of the pointer's translation.
  document.querySelectorAll('.pill, #copy').forEach(button => {
    let frame = 0, x, y;
    const release = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      button.style.removeProperty('--pull-x');
      button.style.removeProperty('--pull-y');
    };
    const pull = () => {
      frame = 0;
      const box = button.getBoundingClientRect();
      if (!box.width || !box.height) return release();
      const offset = value => Math.max(-.5, Math.min(.5, value - .5));
      button.style.setProperty('--pull-x', offset((x - box.left) / box.width) * 10 + 'px');
      button.style.setProperty('--pull-y', offset((y - box.top) / box.height) * 8 + 'px');
    };
    button.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse' || event.buttons || !pointer.matches || !motion.matches) return;
      x = event.clientX;
      y = event.clientY;
      if (!frame) frame = requestAnimationFrame(pull);
    });
    button.addEventListener('pointerleave', release);
    button.addEventListener('pointercancel', release);
    pointer.addEventListener('change', release);
    motion.addEventListener('change', release);
  });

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
    mast.style.setProperty('--read', progress);
    if (!motion.matches) return;
    const entry = Math.min(1, Math.max(0, scrollY / cover.offsetHeight));
    cover.style.setProperty('--lift', (entry * cover.offsetHeight * .23).toFixed(1) + 'px');
    cover.style.setProperty('--cx', (coverX * 9).toFixed(2) + 'px');
    cover.style.setProperty('--cy', (coverY * 7).toFixed(2) + 'px');
    cover.style.setProperty('--turn', (entry * 13 + coverX * 2.6).toFixed(2) + 'deg');
    const distance = Math.min(1, Math.max(0, (scrollY - cover.offsetHeight) / hero.offsetHeight));
    hero.style.setProperty('--type-y', (distance * 8).toFixed(2) + '%');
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
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('in-view');
        observer.unobserve(entry.target);
      }
    }, { threshold:.08 });
    document.querySelectorAll('.frame,.skills').forEach(el => observer.observe(el));
  }
  schedule();

  const photos = [...document.querySelectorAll('[data-view]')];
  const viewer = byId('viewer');
  const image = byId('view-image');
  const hasDialog = typeof viewer.showModal === 'function';
  let selected = 0, origin = null, startPoint = null;
  function showPhoto(i) {
    selected = (i + photos.length) % photos.length;
    const photo = photos[selected];
    viewer.dataset.photo = photo.dataset.view;
    byId('view-title').textContent = photo.dataset.title;
    image.alt = photo.querySelector('img').alt;
    if (image.src !== photo.href) image.src = photo.href;
    byId('view-caption').textContent = (selected + 1) + ' / ' + photos.length;
    if (!viewer.open) viewer.showModal();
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
      history.replaceState(null, '', id === 'portrait' ? '#hero' : '#' + id);
      applyRoute();
    }
  }
  function applyRoute() {
    const target = byId(location.hash.slice(1));
    const photoIndex = photos.indexOf(target);
    if (photoIndex >= 0 && hasDialog) {
      showPhoto(photoIndex);
      return;
    }
    if (viewer.open) {
      viewer.close();
      (origin || photos[selected]).focus({ preventScroll:true });
      origin = null;
    }
    if (target?.matches('.project') && !target.open) target.open = true;
    schedule();
  }
  if (hasDialog) {
    photos.forEach((photo, index) => {
      photo.setAttribute('aria-haspopup', 'dialog');
      photo.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.button !== 0) return;
        event.preventDefault();
        origin = photo;
        history.pushState({ rkyPhoto:true }, '', '#' + photo.id);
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
  for (const entry of document.querySelectorAll('.project')) {
    entry.querySelector('summary').addEventListener('click', event => {
      if (event.defaultPrevented) return;
      const url = entry.open ? '#work' : '#' + entry.id;
      history.replaceState(null, '', url);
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
      copy.textContent = '已复制';
      status.textContent = '邮箱地址已复制。';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(address.firstChild);
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      copy.textContent = '已选中，请复制';
      status.textContent = '长按选中的地址或使用复制快捷键。';
    }
    reset = setTimeout(() => {
      copy.textContent = '复制邮箱';
      status.textContent = '';
    }, 3600);
  });
  copy.hidden = false;
})();
