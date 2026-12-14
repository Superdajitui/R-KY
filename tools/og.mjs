/** Render the actual wordmark, local fonts, artwork and portrait at card size. */
import { withBrowser } from './portfolio-browser.mjs';

await withBrowser({ docs:false, port:4397 }, async (browser, base) => {
  const page = await browser.newPage();
  await page.setViewport({ width:1200, height:630 });
  await page.emulateMediaFeatures([{ name:'prefers-reduced-motion', value:'reduce' }]);
  await page.goto(base, { waitUntil:'load' });
  await page.addStyleTag({ content:`
    .welcome,.mast,.note-action,main>:not(.hero),.foot{display:none}
    html.motion body:not(.lost) main{padding:0}
    .hero{height:630px}
    .hero h1{top:3.5%}
    .intro,.hero-note{bottom:11%}
    .hero-note p{font-size:36px}
  ` });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await document.querySelector('.portrait img').decode();
  });
  await page.screenshot({ path:'assets/img/og.jpg', type:'jpeg', quality:91 });
});
console.log('Generated assets/img/og.jpg · 1200 × 630');
