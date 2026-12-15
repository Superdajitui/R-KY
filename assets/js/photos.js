/* Read-only photo spread. Direct image links also work without scripting. */
(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const motion = matchMedia('(prefers-reduced-motion:no-preference)');
  const lightbox = el('lightbox');
  const slide = el('slide');
  const canDialog = typeof lightbox.showModal === 'function';
  const exposure = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      exposure.unobserve(e.target);
      if (motion.matches) e.target.classList.add('reveal');
    }
  }) : null;

  function prepare(card) {
    exposure?.observe(card);
    if (canDialog) card.querySelector('a').setAttribute('aria-haspopup','dialog');
  }
  document.querySelectorAll('#collection figure').forEach(prepare);
  const signoff = document.querySelector('footer .return');
  if (signoff) exposure?.observe(signoff);

  // Some touch browsers defer :active until after lift-off. Give immediate
  // visual feedback without capturing a gesture or postponing navigation.
  let contact = null;
  function release(e) {
    if (!contact || (e.pointerId != null && e.pointerId !== contact.id)) return;
    contact.button.classList.remove('pressed');
    contact = null;
  }
  document.addEventListener('pointerdown', e => {
    if (!motion.matches || !e.isPrimary || e.pointerType === 'mouse' || e.button !== 0) return;
    const button = e.target.closest('.spring');
    if (!button) return;
    contact = {button, id:e.pointerId};
    button.classList.add('pressed');
  }, {passive:true});
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    document.addEventListener(type, release, {capture:true,passive:true});
  }
  window.addEventListener('blur', release);
  window.addEventListener('pagehide', release);

  // A stale image decode must not animate
  // the next frame if the visitor quickly advances a second time.
  const collection = el('collection');
  const roll = [...collection.querySelectorAll('figure a')];
  let frame = 0, origin, serial = 0, swipeStart;
  const close = () => lightbox.close();
  function showFrame(index, direction = 0) {
    const job = ++serial;
    frame = (index + roll.length) % roll.length;
    const link = roll[frame];
    const source = link.querySelector('img');
    el('position').textContent = (frame + 1) + ' / ' + roll.length;
    el('prev').hidden = el('next').hidden = roll.length < 2;
    slide.getAnimations?.().forEach(a => a.cancel());
    slide.alt = source.alt;
    slide.style.visibility = motion.matches && slide.decode && slide.animate ? 'hidden' : '';
    slide.src = link.href;
    if (!lightbox.open) lightbox.showModal();
    if (!motion.matches || !slide.animate || !slide.decode) return;
    slide.decode().then(() => {
      if (serial !== job || !lightbox.open) return;
      slide.style.visibility = '';
      if (!motion.matches) return;
      let from;
      if (direction) {
        from = { opacity:.38,transform:'translateX(' + (direction * 34) + 'px) scale(.99)' };
      } else {
        const a = source.getBoundingClientRect(), b = slide.getBoundingClientRect();
        const x = a.x + a.width / 2 - b.x - b.width / 2;
        const y = a.y + a.height / 2 - b.y - b.height / 2;
        const zoom = Math.min(1, Math.max(a.width / b.width, a.height / b.height));
        from = { opacity:.75,transform:'translate(' + x + 'px,' + y + 'px) scale(' + zoom + ')' };
      }
      slide.animate([from,{ opacity:1,transform:'none' }],
        { duration:direction ? 330 : 490, easing:'cubic-bezier(.22,1,.36,1)' });
    }).catch(() => { if (serial === job) slide.style.visibility = ''; });
  }
  function advance(direction) {
    if (roll.length > 1) showFrame(frame + direction, direction);
  }
  if (canDialog) {
    collection.addEventListener('click', event => {
      const link = event.target.closest('figure a');
      if (!link || event.button !== 0 || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      origin = link;
      showFrame(roll.indexOf(link));
    });
    lightbox.querySelector('.close').addEventListener('click', close);
    lightbox.addEventListener('close', () => {
      if (lightbox.open) return;
      ++serial;
      swipeStart = null;
      slide.removeAttribute('src');
      origin?.focus({preventScroll:true});
    });
    // A tap immediately after a horizontal flick can lose its synthetic click.
    // Commit that deliberate finger release once; native clicks still handle
    // mouse, keyboard, switch control and browsers without Pointer Events.
    for (const [button, step] of [[el('prev'),-1],[el('next'),1]]) {
      let down, touchAt = -Infinity;
      button.addEventListener('pointerdown', e => {
        down = e.pointerType === 'touch' && e.isPrimary ? [e.pointerId,e.clientX,e.clientY] : null;
      });
      button.addEventListener('pointercancel', () => { down = null; });
      button.addEventListener('pointerup', e => {
        const start = down;
        down = null;
        if (!start || start[0] !== e.pointerId) return;
        touchAt = performance.now();
        if (Math.hypot(e.clientX-start[1],e.clientY-start[2]) > 12 ||
            !button.contains(document.elementFromPoint(e.clientX,e.clientY))) return;
        advance(step);
      });
      button.addEventListener('click', e => {
        if (e.detail && e.pointerType !== 'mouse' && performance.now()-touchAt < 650) return;
        advance(step);
      });
    }
    lightbox.addEventListener('keydown', event => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        advance(event.key === 'ArrowLeft' ? -1 : 1);
      }
    });
    slide.addEventListener('pointerdown', e => {
      swipeStart = e.isPrimary && e.pointerType === 'touch' ? [e.clientX,e.clientY] : null;
    });
    slide.addEventListener('pointercancel', () => { swipeStart = null; });
    slide.addEventListener('pointerup', e => {
      if (!swipeStart || !e.isPrimary) return;
      const dx = e.clientX - swipeStart[0], dy = e.clientY - swipeStart[1];
      swipeStart = null;
      if (Math.abs(dx) > 42 && Math.abs(dx) > 1.5 * Math.abs(dy)) advance(dx < 0 ? 1 : -1);
    });
  }
})();
