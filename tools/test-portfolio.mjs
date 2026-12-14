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
      const loaded = all('img[src]');
      await Promise.all(loaded.map(img => { img.loading = 'eager'; return img.decode(); }));
      const ids = all('[id]').map(el => el.id);
      const body = [...all('meta').map(e => e.content), document.body.innerText,
        ...all('[alt]').map(e => e.alt), ...all('[aria-label]').map(e => e.getAttribute('aria-label'))];
      return {
        content:body.join(' '), doc:document.documentElement.scrollWidth,
        title:title.innerText.replace(/\s/g,''),
        entry:rect('#enter').bottom <= innerHeight,
        scrollCue:rect('.cover-foot a').bottom <= innerHeight,
        hero:portrait.naturalWidth > 0 && rect('.portrait').width > 0,
        framing:rect('.portrait img').top < rect('#hero').top + rect('#hero').height * .58,
        images:loaded.length, unique:ids.length === new Set(ids).size,
        font:document.fonts.check('40px Anton') && document.fonts.check('700 28px "Noto Sans SC"'),
        sections:all('#menu a').map(link => link.hash),
        broken:all('[href^="#"]').filter(link => !document.getElementById(link.hash.slice(1))).map(link => link.outerHTML),
        cards:all('.project').length, gallery:all('[data-view]').length,
        email:document.querySelector('.address a').href,
        canonical:document.querySelector('link[rel="canonical"]').href,
        og:document.querySelector('[property="og:image"]').content,
        local:performance.getEntriesByType('resource').every(e => e.name.startsWith(location.origin + '/R-KY/') || e.name.startsWith('data:'))
      };
    });
    assert.equal(state.doc, width, 'Horizontal overflow at ' + width);
    assert.match(state.title, /欢迎来到我的个人网站/);
    assert(state.scrollCue, 'Scroll link outside welcome at ' + width);
    assert(state.entry && state.hero && state.framing && state.font && state.unique && state.local);
    assert.equal(state.gallery, 4);
    assert.equal(state.cards, 4);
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
    if (width <= 820) {
      await p.tap('#burger');
      await p.waitForSelector('#menu a', { visible:true });
      await p.keyboard.press('Escape');
      assert.equal(await p.evaluate(() => document.activeElement.id), 'burger');
      await p.tap('#burger');
      await p.tap('#menu [href="#work"]');
    } else await p.click('#menu [href="#work"]');
    await p.waitForFunction(() => location.hash === '#work' && !document.querySelector('#nav.open') &&
      document.getElementById('work').getBoundingClientRect().top < 120, {timeout:6000});
    console.log('✓', width + '×' + height, 'welcome, portrait, controls, links, images, font, subpath');
    await p.close();
  }

  const p = await open(390,844,{ hash:'#simulation', reduced:true });
  await p.waitForSelector('#simulation[open]');
  assert.equal(await p.evaluate(() => document.getAnimations().length),0);
  await p.click('#simulation summary');
  await p.waitForSelector('#simulation:not([open])');
  await p.click('#site-v1 summary');
  await p.waitForFunction(() => location.hash === '#site-v1' && document.getElementById('site-v1').open);
  const decoded = () => p.$eval('#view-image', img => img.decode());
  await p.evaluate(() => document.getElementById('photo-photography').click());
  await p.waitForSelector('#viewer[open]');
  await decoded();
  await p.keyboard.press('ArrowRight');
  await p.waitForFunction(() => location.hash === '#photo-motorsport');
  await decoded();
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => !document.querySelector('#viewer[open]') && location.hash === '#site-v1');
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
  console.log('✓ Project and photo deep links, keyboard, close / back, reduced motion');

  const noJS = await open(390,844,{ scripts:false });
  assert.equal(await noJS.evaluate(() => {
    const visible = el => el.getBoundingClientRect().height > 0;
    return [...document.querySelectorAll('#enter,#menu a,.portrait img,.address a,.project summary')].every(visible);
  }), true);
  await noJS.click('#coursework summary');
  await noJS.waitForSelector('#coursework[open]');
  await noJS.close();
  const missing = await browser.newPage();
  const response = await missing.goto(base + 'this-page-is-missing/');
  assert.equal(response.status(), 404);
  assert(await missing.evaluate(home => document.querySelector('main .pill').href === home &&
    document.querySelector('.lost-number').getBoundingClientRect().height > 90, base));
  await missing.close();
  assert.deepEqual(errors, []);
  console.log('✓ No-JS content, native project disclosure, nested 404 and return link');
});
