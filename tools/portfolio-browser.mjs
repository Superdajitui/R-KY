/** Shared, local-only preview for portfolio checks and the social image. */
import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import puppeteer from 'puppeteer-core';

const browsers = [
  process.env.PUPPETEER_EXECUTABLE_PATH,
  process.env.BROWSER_PATH,
  ...['ProgramFiles', 'ProgramFiles(x86)', 'LOCALAPPDATA'].flatMap(k => [
    process.env[k] + '/Microsoft/Edge/Application/msedge.exe',
    process.env[k] + '/Google/Chrome/Application/chrome.exe',
  ]),
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'
];
export async function withBrowser(options, task) {
  const executablePath = browsers.find(p => p && existsSync(p));
  if (!executablePath) throw new Error('Set PUPPETEER_EXECUTABLE_PATH to Chrome or Edge.');
  const { live = false, docs = true, port = 4399 } = options;
  const prefix = docs ? '/R-KY/' : '/';
  const url = live ? 'https://superdajitui.github.io/R-KY/' : 'http://127.0.0.1:' + port + prefix;
  let server, browser;
  try {
    if (!live) {
      const args = ['tools/serve.mjs', String(port), '--local'];
      if (docs) args.push('--root=docs', '--prefix=/R-KY');
      server = spawn(process.execPath, args, { stdio:['ignore', 'pipe', 'inherit'] });
      await Promise.race([once(server.stdout, 'data'), once(server, 'exit').then(() => {
        throw new Error('Could not start local preview on port ' + port);
      }), delay(5500, null, { ref:false }).then(() => {
        throw new Error('Local preview did not start.');
      })]);
      server.stdout.resume();
    }
    browser = await puppeteer.launch({ executablePath, headless:true, args:['--hide-scrollbars'] });
    return await task(browser, url);
  } finally {
    await browser?.close();
    server?.kill();
  }
}
