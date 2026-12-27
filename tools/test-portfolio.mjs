/**
 * One browser pass for the current cover, portrait, navigation, gallery and
 * original /R-KY/ Pages path. Existing npm test:* aliases use the same pass.
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { withBrowser } from './portfolio-browser.mjs';
import { collect } from './lib-chars.mjs';

const live = process.argv.includes('--live');
const charset = new Set(await readFile('tools/charset.txt', 'utf8'));
const errors = [];
const reduce = [{ name:'prefers-reduced-motion', value:'reduce' }];

await withBrowser({ live }, async (browser, base) => {
  async function open(width, height, { hash = '', reduced = false, scripts = true } = {}) {
    const page = await browser.newPage();
    await page.setViewport({ width, height, hasTouch:width < 900, isMobile:width < 900 });
    if (reduced) await page.emulateMediaFeatures(reduce);
    if (!scripts) await page.setJavaScriptEnabled(false);
    page.on('pageerror', e => errors.push(e.message));
    page.on('requestfailed', r => errors.push(r.url() + ': ' + r.failure()?.errorText));
    page.on('response', r => {
      if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) errors.push(r.url() + ': ' + r.status());
    });
    await page.goto(base + hash, { waitUntil:'load' });
    await page.evaluate(() => document.fonts.ready);
    return page;
  }

  for (const [width,height] of [[1440,900],[390,844],[320,568],[844,390],[768,1024]]) {
    const p = await open(width,height);
    const state = await p.evaluate(async () => {
      const all = query => [...document.querySelectorAll(query)];
      const rect = query => document.querySelector(query).getBoundingClientRect();
      const title = document.querySelector('#welcome-title');
      const portrait = document.querySelector('.portrait img');
      const circuit = document.getElementById('tianyin');
      const circuitLinks = [...circuit.querySelectorAll('a')];
      const compact = matchMedia('(max-width:820px), (max-width:1100px) and (max-height:500px) and (orientation:landscape) and (hover:none) and (pointer:coarse)').matches;
      const loaded = all('img[src]');
      await Promise.all(loaded.map(img => { img.loading = 'eager'; return img.decode(); }));
      const ids = all('[id]').map(el => el.id);
      const body = [...all('meta').map(e => e.content), document.body.innerText,
        ...all('[alt]').map(e => e.alt), ...all('[aria-label]').map(e => e.getAttribute('aria-label'))];
      return {
        content:body.join(' '), doc:document.documentElement.scrollWidth,
        title:title.innerText.replace(/\s/g,''),
        entry:rect('#enter').bottom <= innerHeight,
        circuit:document.querySelector('#work article') === circuit &&
          document.querySelector('#motorsport .album-link').hash === '#tianyin' &&
          rect('#tianyin').bottom < rect('#wuxi').top &&
          rect('#tianyin .feature-image').right <= innerWidth &&
          (compact ? rect('#tianyin .feature-copy').bottom < rect('#tianyin .feature-image').top :
            rect('#tianyin .feature-image').right < rect('#tianyin .feature-copy').left) &&
          circuit.querySelector('img').naturalWidth > 0 &&
          circuitLinks.every(a => a.target === '_blank' && a.relList.contains('noopener') && a.relList.contains('noreferrer')),
        circuitURLs:circuitLinks.map(a => a.href),
        film:Math.abs(rect('#wuxi-player').width / rect('#wuxi-player').height - 16/9) < .005 &&
          rect('#wuxi-player').right <= innerWidth && rect('#wuxi').bottom < rect('#aurora').top &&
          (innerWidth > 820 ? rect('.film-copy').right < rect('#wuxi-player').left :
            rect('.film-copy').bottom < rect('#wuxi-player').top),
        scrollCue:rect('.cover-foot a').bottom <= innerHeight,
        hero:portrait.naturalWidth > 0 && rect('.portrait').width > 0,
        framing:rect('.portrait img').top < rect('#hero').top + rect('#hero').height * .58,
        images:loaded.length, unique:ids.length === new Set(ids).size,
        font:document.fonts.check('40px Anton') && document.fonts.check('700 28px "Noto Sans SC"'),
        sections:all('#menu a').map(link => link.hash),
        broken:all('[href^="#"]').filter(link => !document.getElementById(link.hash.slice(1))).map(link => link.outerHTML),
        removed:all('#simulation,#coursework,#site-v1,.archive-title,#work details').length,
        album:document.querySelector('#photography #color-grading').getAttribute('href'),
        solo:all('a[href="photos.html"]').length === 1 &&
          rect('#photography p').bottom < rect('#color-grading').top &&
          rect('#color-grading').height >= 64 &&
          (innerWidth <= 740 ? rect('#color-grading').bottom < rect('#photo-photography').top :
            rect('#photo-photography').bottom < rect('#photography p').top),
        gallery:all('[data-view]').length,
        email:document.querySelector('.address a').href,
        canonical:document.querySelector('link[rel="canonical"]').href,
        og:document.querySelector('[property="og:image"]').content,
        local:performance.getEntriesByType('resource').every(e => e.name.startsWith(location.origin + '/R-KY/') || e.name.startsWith('data:'))
      };
    });
    assert.equal(state.doc, width, 'Horizontal overflow at ' + width);
    assert.match(state.title, /欢迎来到我的个人网站/);
    assert(state.scrollCue, 'Scroll link outside welcome at ' + width);
    assert(state.film, 'Film layout at ' + width);
    assert(state.circuit, 'Campus circuit layout and entry at ' + width);
    assert.deepEqual(state.circuitURLs, [
      'https://superdajitui.github.io/tianyin-lake-circuit/',
      'https://superdajitui.github.io/tianyin-lake-circuit/',
      'https://github.com/Superdajitui/tianyin-lake-circuit'
    ]);
    assert(state.entry && state.hero && state.framing && state.font && state.unique && state.local);
    assert.equal(state.gallery, 4);
    assert.equal(state.removed, 0);
    assert.equal(state.album, 'photos.html');
    assert(state.solo, 'Single album entrance below the photography note at ' + width);
    assert(state.images >= 6);
    assert.deepEqual(state.broken, []);
    assert.deepEqual(state.sections, ['#stats','#about','#passions','#work','#skills','#contact']);
    assert.equal(state.email, 'mailto:superdajitui@outlook.com');
    assert.equal(state.canonical,'https://superdajitui.github.io/R-KY/');
    assert.equal(state.og, state.canonical + 'assets/img/og.jpg');
    const missing = [...collect(state.content, new Set())].filter(ch => !charset.has(ch));
    assert.deepEqual(missing, [], 'Visible Chinese labels missing from the font subset.');
    if (width === 1440) await p.keyboard.press('Enter');
    else await p.tap('#enter');
    await p.waitForFunction(() => location.hash === '#hero' && Math.abs(document.querySelector('#hero').getBoundingClientRect().top -
      document.getElementById('nav').getBoundingClientRect().height) < 3, {timeout:5000});
    // The native anchor can settle one frame before the sticky bar finishes
    // sliding in. Check the actual hit target, not just the scroll offset.
    await p.waitForFunction(compact => {
      const target = document.querySelector(compact ? '#burger' : '#menu [href="#work"]');
      const box = target.getBoundingClientRect();
      return target.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
    }, { timeout:3000 }, width <= 820);
    if (width <= 820) {
      await p.tap('#burger');
      await p.waitForSelector('#menu a', { visible:true });
      assert.deepEqual(await p.evaluate(() => {
        const menu = document.getElementById('menu');
        return [document.body.classList.contains('menu-lock'), menu.inert,
          document.activeElement.hash, getComputedStyle(menu).maskImage];
      }), [true,false,'#stats','none']);
      await p.keyboard.press('Escape');
      assert.equal(await p.evaluate(() => document.activeElement.id), 'burger');
      // Reopen before the exit finishes. A stale close must not hide the new panel.
      await p.tap('#burger');
      await p.waitForFunction(() => getComputedStyle(document.querySelector('#menu a:last-child')).opacity === '1');
      // Sample the first browser frame after activation, while the link
      // would still have been hidden behind a regular dismiss transition.
      await p.evaluate(() => {
        document.getElementById('menu').addEventListener('click', () => {
          requestAnimationFrame(() => {
            const sheet = getComputedStyle(document.getElementById('menu'));
            window.firstMenuFrame = [sheet.visibility, sheet.opacity,
              getComputedStyle(document.getElementById('nav'),'::after').visibility];
          });
        }, { once:true });
      });
      await p.tap('#menu [href="#work"]');
    } else await p.click('#menu [href="#work"]');
    await p.waitForFunction(() => location.hash === '#work' && !document.querySelector('#nav.open') &&
      document.getElementById('work').getBoundingClientRect().top < 120, {timeout:6000});
    if (width <= 820) {
      // The native fragment can already be in position before the first paint.
      await p.waitForFunction(() => Array.isArray(window.firstMenuFrame), {timeout:2000});
      assert.deepEqual(await p.evaluate(() => window.firstMenuFrame), ['hidden','0','hidden']);
      await p.waitForFunction(() => document.activeElement.id === 'work' &&
        getComputedStyle(document.getElementById('menu')).visibility === 'hidden' &&
        !document.body.classList.contains('menu-lock') &&
        Math.abs(document.getElementById('work').getBoundingClientRect().top -
          parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)) < 1.5);
      assert.equal(await p.evaluate(() => document.getElementById('nav').classList.contains('is-hidden')), false);
      // Real follow-up taps in one page, not a fresh load for each option.
      // A compact selection must not traverse every intermediate section.
      if (width === 390) {
        await p.evaluate(() => {
          window.routeSamples = [];
          addEventListener('scroll', () => window.routeSamples.push(scrollY), { passive:true });
        });
        for (const id of ['about','contact','stats','work','work']) {
          await p.tap('#burger');
          await p.waitForFunction(() => getComputedStyle(document.querySelector('#menu a:last-child')).opacity === '1');
          await p.evaluate(() => { window.routeSamples.length = 0; });
          await p.tap('#menu a[href="#' + id + '"]');
          await p.waitForFunction(id => {
            const section = document.getElementById(id);
            const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
            const aligned = Math.abs(section.getBoundingClientRect().top - pad) < 1.5;
            const end = document.documentElement.scrollHeight - innerHeight - scrollY < 1.5;
            return location.hash === '#' + id && document.activeElement === section &&
              !document.querySelector('#nav:is(.open,.is-hidden,.is-linking),body.menu-lock') &&
              (aligned || (id === 'contact' && end)) && document.getElementById('menu').inert;
          }, {timeout:2500}, id);
          assert((await p.evaluate(() => new Set(window.routeSamples).size)) <= 1, 'multiple page offsets: ' + id);
        }
        console.log('✓ Consecutive menu picks in both directions, same target and no intermediate scrolling');
      }
    }
    console.log('✓', width + '×' + height, 'welcome, portrait, controls, links, images, font, subpath');
    await p.close();
  }

  // Translating the fragment target during its entrance offsets the native jump.
  const circuit = await open(390,844,{ hash:'#motorsport' });
  await circuit.tap('#motorsport .album-link');
  await circuit.waitForFunction(() => location.hash === '#tianyin' &&
    Number(getComputedStyle(document.getElementById('tianyin')).opacity) > .99 &&
    Math.abs(document.getElementById('tianyin').getBoundingClientRect().top -
      parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)) < 2, {timeout:5000});
  assert(await circuit.$eval('#tianyin .pill', a => {
    const box = a.getBoundingClientRect();
    return a.contains(document.elementFromPoint(box.x + box.width/2, box.y + box.height/2));
  }));
  await circuit.close();
  console.log('✓ Motorsport to Tianyin Lake, project links and layout');

  // A tap highlights just the value, not its caption or the page position.
  const facts = await open(390,844,{ hash:'#stats', reduced:true });
  await facts.waitForFunction(() => Math.abs(document.getElementById('stats').getBoundingClientRect().top -
    parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)) < 1.5);
  const originalY = await facts.evaluate(() => scrollY);
  const lit = () => facts.evaluate(() => [...document.querySelectorAll('#stats dd')].map(el =>
    getComputedStyle(el).color === getComputedStyle(document.querySelector('#stats .chapter span')).color));
  for (let i = 0; i < 4; i++) {
    await facts.tap('#stats dl>div:nth-child(' + (i + 1) + ') ' + (i === 2 ? 'dt' : 'button'));
    assert.deepEqual(await lit(), [0,1,2,3].map(k => k === i));
  }
  await facts.tap('#stats .chapter');
  assert.deepEqual(await lit(), [false,false,false,false]);
  await facts.focus('#stats button');
  await facts.keyboard.press('Enter');
  assert.deepEqual(await lit(), [true,false,false,false]);
  await facts.keyboard.press('Tab');
  await facts.keyboard.press('Space');
  assert.deepEqual(await lit(), [false,true,false,false]);
  assert.deepEqual(await facts.evaluate(() => [scrollY,location.hash]), [originalY,'#stats']);
  await facts.close();
  console.log('✓ Profile: four values, tap away, keyboard, reduced motion and unchanged anchor');

  const p = await open(390,844,{ hash:'#color-grading', reduced:true });
  assert.equal(await p.evaluate(() => document.getAnimations().length),0);
  await p.tap('#color-grading');
  await p.waitForSelector('footer');
  assert(await p.evaluate(() => {
    const footer = document.querySelector('footer');
    return !document.querySelector('form,input,textarea,button:not(#lightbox button),#drafts,#picker') &&
      footer.textContent.trim() === '其他作品敬请期待' &&
      [...document.querySelectorAll('#collection figure')].every(f =>
        f.getBoundingClientRect().bottom <= footer.getBoundingClientRect().top + .5);
  }), 'The album is read-only with its closing line below every print');
  assert.equal(p.url(), base + 'photos.html');
  assert.deepEqual(await p.$$eval('header a', links => links.map(a => a.hash)), ['#color-grading','#color-grading']);
  assert.equal(await p.evaluate(() => document.getAnimations().length),0);
  await p.tap('a.back');
  await p.waitForSelector('#color-grading');
  assert.equal(await p.evaluate(() => location.hash),'#color-grading');
  const decoded = () => p.$eval('#view-image', img => img.decode());
  await p.evaluate(() => document.getElementById('photo-photography').click());
  await p.waitForSelector('#viewer[open]');
  await decoded();
  await p.keyboard.press('ArrowRight');
  await p.waitForFunction(() => location.hash === '#photo-motorsport');
  await decoded();
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => !document.querySelector('#viewer[open]') && location.hash === '#color-grading');
  // Reopen after traversal: the thumbnail, not the last slide, owns focus.
  await p.goForward();
  await p.waitForSelector('#viewer[open]');
  await decoded();
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => !document.querySelector('#viewer[open]') &&
    document.activeElement.id === 'photo-photography');
  await p.goto(base + '#photo-music', { waitUntil:'load' });
  await p.waitForSelector('#viewer[open]');
  await decoded();
  await p.click('#close');
  await p.waitForFunction(() => !document.querySelector('#viewer[open]'));
  await p.close();

  // A full navigation to a photo fragment must accept the first arrow key.
  const shared = await open(390,844,{ hash:'#photo-music', reduced:true });
  await shared.waitForFunction(() => document.querySelector('#viewer[open]')?.contains(document.activeElement));
  await shared.keyboard.press('ArrowRight');
  await shared.waitForFunction(() => location.hash === '#photo-portrait');
  await shared.$eval('#view-image', img => img.decode());
  await shared.click('#close');
  await shared.waitForFunction(() => {
    const box = document.activeElement.getBoundingClientRect();
    return !document.querySelector('#viewer[open]') && location.hash === '#hero' &&
      document.activeElement.id === 'photo-portrait' && box.top >= 0 && box.bottom <= innerHeight;
  });
  await shared.close();
  console.log('✓ Album and photo deep links, keyboard, close / back, reduced motion');

  // The real cut must be opt-in. Test through its public entry, not by
  // calling play() directly; a browser without AVC still gets a file link.
  const cinema = await open(390,844,{ hash:'#wuxi' });
  const first = await cinema.evaluate(() => {
    const player = document.getElementById('wuxi-player');
    const requests = performance.getEntriesByType('resource').filter(r => r.name === player.src);
    return { inline:player.playsInline, controls:player.controls, muted:player.muted,
      loaded:requests.length, poster:player.poster, preload:player.preload, network:player.networkState,
      canPlay:player.canPlayType('video/mp4; codecs="avc1.64001f, mp4a.40.2"') };
  });
  assert(first.inline && !first.controls && !first.muted && !first.loaded && first.preload === 'none');
  assert(first.poster.endsWith('/assets/img/wuxi.webp'));
  await cinema.tap('.film-cover');
  if (first.canPlay) {
    await cinema.waitForFunction(() => {
      const v = document.getElementById('wuxi-player');
      return v.controls && !v.paused && !v.muted && v.currentTime > .08 &&
        v.videoWidth === 1280 && v.videoHeight === 720 && Math.abs(v.duration - 20) < .01;
    }, { timeout:10000 });
    await cinema.keyboard.press('Space');
    await cinema.waitForFunction(() => document.getElementById('wuxi-player').paused, { timeout:3000 });
    // Play through rather than seeking beyond a browser's partial buffer.
    await cinema.$eval('#wuxi-player', v => { v.currentTime = .05; v.playbackRate = 3; });
    await cinema.keyboard.press('Space');
    // On Pages the 5 MB stream can take longer than the default 30 seconds.
    // The error fallback also restores the cover, so verify the actual ending.
    await cinema.waitForSelector('.film-cover:not([hidden])', {timeout:live ? 180000 : 30000});
    assert(await cinema.$eval('#wuxi-player', v => v.ended && !v.error), 'Wuxi film did not finish');
    await cinema.$eval('#wuxi-player', v => { v.playbackRate = 1; });
    await cinema.tap('.film-cover');
    await cinema.waitForFunction(() => {
      const v = document.getElementById('wuxi-player');
      return !v.paused && v.currentTime > 0 && v.currentTime < 5;
    }, { timeout:4000 });
    await cinema.keyboard.press('Space');
    await cinema.waitForNetworkIdle({ idleTime:200, timeout:4500 });
    console.log('✓ Wuxi: on-demand play, pause, seek, finish and replay');
  } else {
    await cinema.waitForSelector('.film-failure:not([hidden]) a[download]');
    console.log('✓ Wuxi: no codec in this browser; checked the download alternative');
  }
  await cinema.close();

  const noJS = await open(390,844,{ scripts:false });
  assert.equal(await noJS.evaluate(() => {
    const visible = el => el.getBoundingClientRect().height > 0;
    return [...document.querySelectorAll('#enter,#menu a,.portrait img,.address a,#color-grading,#tianyin a')].every(visible);
  }), true);
  assert.equal(await noJS.$eval('#wuxi-player', v => v.controls && v.preload === 'none' && !v.autoplay),true);
  await noJS.click('#color-grading');
  await noJS.waitForSelector('a.back');
  assert.equal(noJS.url(),base+'photos.html');
  assert.equal(await noJS.$eval('footer', f=>f.textContent.trim()),'其他作品敬请期待');
  await noJS.click('a.back');
  await noJS.waitForSelector('#color-grading');
  await noJS.close();
  const missing = await browser.newPage();
  const response = await missing.goto(base + 'this-page-is-missing/');
  assert.equal(response.status(), 404);
  assert(await missing.evaluate(home => document.querySelector('main .pill').href === home &&
    document.querySelector('.lost-number').getBoundingClientRect().height > 90, base));
  await missing.close();
  assert.deepEqual(errors, []);
  console.log('✓ No-JS content, photo album link and return, nested 404 and return link');
});
