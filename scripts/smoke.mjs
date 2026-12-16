// End-to-end smoke test: loads the unpacked extension in Chromium (new headless
// mode) and drives the popup and options page. External requests are blocked;
// the test only records which URL the extension tried to open.
//
// Usage: npm run smoke            (set CHROME_PATH to use a specific Chromium build;
//                                  branded Google Chrome ignores --load-extension)
import { chromium } from 'playwright-core';
import { existsSync, readdirSync } from 'node:fs';
import { mkdtemp, rm, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const extensionPath = path.join(root, 'extension');
const shotsDir = path.join(root, 'dist', 'smoke');
const headed = process.argv.includes('--headed');

function findChromium() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  try {
    const p = chromium.executablePath();
    if (p && existsSync(p)) return p;
  } catch {}
  const cache = process.env.PLAYWRIGHT_BROWSERS_PATH
    || (process.platform === 'win32'
      ? path.join(process.env.LOCALAPPDATA ?? '', 'ms-playwright')
      : process.platform === 'darwin'
        ? path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright')
        : path.join(os.homedir(), '.cache', 'ms-playwright'));
  if (!existsSync(cache)) return null;
  const builds = readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse();
  const candidates = ['chrome-win64/chrome.exe', 'chrome-win/chrome.exe', 'chrome-linux64/chrome', 'chrome-linux/chrome',
    'chrome-mac/Chromium.app/Contents/MacOS/Chromium'];
  for (const build of builds) {
    for (const rel of candidates) {
      const full = path.join(cache, build, rel);
      if (existsSync(full)) return full;
    }
  }
  return null;
}

const executablePath = findChromium();
if (!executablePath) {
  console.error('No Chromium build found. Run "npx playwright-core install chromium" or set CHROME_PATH.');
  process.exit(1);
}

const results = [];
async function step(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`  ok   ${name}`);
  } catch (error) {
    results.push({ name, ok: false });
    console.log(`  FAIL ${name}\n       ${error.message.split('\n').slice(0, 4).join('\n       ')}`);
  }
}

const userDataDir = await mkdtemp(path.join(os.tmpdir(), 'wqc-smoke-'));
await mkdir(shotsDir, { recursive: true });
console.log(`Chromium: ${executablePath}`);

const context = await chromium.launchPersistentContext(userDataDir, {
  executablePath,
  headless: !headed,
  viewport: { width: 400, height: 720 },
  args: [
    `--disable-extensions-except=${extensionPath}`,
    `--load-extension=${extensionPath}`,
    // Keep the test offline: every hostname fails to resolve.
    '--host-resolver-rules=MAP * ~NOTFOUND',
  ],
});

const opened = [];
const record = (url) => {
  if (/^https?:/.test(url) && !opened.includes(url)) opened.push(url);
};
context.on('request', (request) => record(request.url()));
context.on('page', (page) => page.on('framenavigated', (frame) => record(frame.url())));
await context.route(/^https?:\/\//, (route) => route.abort());

try {
  let [worker] = context.serviceWorkers();
  worker ??= await context.waitForEvent('serviceworker', { timeout: 15000 });
  const extensionId = new URL(worker.url()).host;
  console.log(`Extension id: ${extensionId}\n`);
  const base = `chrome-extension://${extensionId}`;

  const waitForOpened = async (prefix) => {
    for (let i = 0; i < 50; i++) {
      const hit = opened.find((u) => u.startsWith(prefix));
      if (hit) return hit;
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error(`No request starting with ${prefix}. Seen: ${opened.join(', ') || 'none'}`);
  };

  await step('service worker registers the context menu', async () => {
    // onInstalled may still be running right after the worker starts.
    let lastError;
    for (let i = 0; i < 30; i++) {
      try {
        await worker.evaluate(() => chrome.contextMenus.update('wqc-chat-with-selection', {}));
        return;
      } catch (error) {
        lastError = error;
        await new Promise((r) => setTimeout(r, 200));
      }
    }
    throw lastError;
  });

  const popup = await context.newPage();
  await popup.goto(`${base}/popup/popup.html`);

  await step('popup renders header and branded footer', async () => {
    assert.equal(await popup.locator('h1').textContent(), 'Quick Chat Opener for WhatsApp');
    const footer = popup.locator('.app-footer a');
    assert.equal((await footer.textContent()).trim(), 'Asim Saleem');
    assert.equal(await footer.getAttribute('href'), 'https://www.asimsaleem.dev');
  });

  await step('phone field is focused on open', async () => {
    assert.equal(await popup.evaluate(() => document.activeElement?.id), 'phone');
  });

  await step('live validation normalises a Pakistani number', async () => {
    await popup.fill('#phone', '0300-1234567');
    assert.equal(await popup.textContent('#phone-hint'), 'Opens chat with +92 300 1234567');
  });

  await step('invalid input shows a reason after blur', async () => {
    await popup.fill('#phone', '12ab');
    await popup.locator('#message').focus();
    assert.match(await popup.textContent('#phone-hint'), /digits/);
    assert.equal(await popup.getAttribute('#phone', 'aria-invalid'), 'true');
  });

  await step('template picker inserts a saved template', async () => {
    await popup.selectOption('#template-picker', 'tpl-urdu');
    assert.match(await popup.inputValue('#message'), /السلام علیکم/);
  });

  await popup.screenshot({ path: path.join(shotsDir, 'popup-light.png'), fullPage: true });

  await step('Open chat opens wa.me with the encoded message', async () => {
    await popup.fill('#phone', '+92 300 1234567');
    await popup.fill('#message', 'Hello 👋\nآپ کیسے ہیں؟');
    await popup.click('#open-chat');
    const url = await waitForOpened('https://wa.me/');
    const parsed = new URL(url);
    assert.equal(parsed.pathname, '/923001234567');
    assert.equal(parsed.searchParams.get('text'), 'Hello 👋\nآپ کیسے ہیں؟');
  });

  await step('opened number appears in recent numbers', async () => {
    await popup.reload();
    await popup.waitForSelector('.recent-chip');
    assert.equal((await popup.locator('.recent-fill').first().textContent()).trim(), '+92 300 1234567');
  });

  await step('WhatsApp Web mode builds a web.whatsapp.com link', async () => {
    await popup.click('label[for="mode-web"]');
    await popup.fill('#phone', '0044 7911 123456');
    await popup.press('#phone', 'Enter');
    const url = await waitForOpened('https://web.whatsapp.com/');
    assert.equal(url, 'https://web.whatsapp.com/send?phone=447911123456');
    const stored = await worker.evaluate(() => chrome.storage.sync.get('openMode'));
    assert.equal(stored.openMode, 'web');
  });

  await step('templates can be added and set as default from the popup', async () => {
    await popup.reload();
    await popup.bringToFront();
    await popup.click('#templates-panel summary');
    await popup.click('text=+ New template');
    await popup.fill('#tpl-new-name', 'Smoke test');
    await popup.fill('#tpl-new-text', 'Testing 1 2 3');
    await popup.click('text=Add template');
    await popup.waitForSelector('.template-name:text("Smoke test")');
    const item = popup.locator('.template-item', { hasText: 'Smoke test' });
    await item.getByRole('button', { name: 'Set default' }).click();
    await popup.waitForSelector('.template-item.is-default:has-text("Smoke test")');
    await popup.reload();
    assert.equal(await popup.inputValue('#message'), 'Testing 1 2 3');
  });

  await step('clear recent numbers empties the list', async () => {
    await popup.click('#clear-recents');
    await popup.waitForSelector('#recent-empty:not([hidden])');
    const { recentNumbers } = await worker.evaluate(() => chrome.storage.local.get('recentNumbers'));
    assert.equal(recentNumbers, undefined);
  });

  await popup.emulateMedia({ colorScheme: 'dark' });
  await popup.waitForTimeout(2500); // let colour transitions and toasts settle
  await popup.fill('#phone', '0321 7654321');
  await popup.locator('#message').focus();
  await popup.screenshot({ path: path.join(shotsDir, 'popup-dark.png'), fullPage: true });

  const options = await context.newPage();
  await options.setViewportSize({ width: 900, height: 900 });
  await options.goto(`${base}/options/options.html`);

  await step('options page saves the default country code', async () => {
    await options.fill('#country-code', '44');
    await options.locator('#country-code').dispatchEvent('change');
    await options.waitForFunction(async () => (await chrome.storage.sync.get('defaultCountryCode')).defaultCountryCode === '44');
  });

  await step('options page rejects an invalid country code', async () => {
    await options.fill('#country-code', '0');
    assert.equal(await options.getAttribute('#country-code', 'aria-invalid'), 'true');
    await options.fill('#country-code', '92');
    await options.locator('#country-code').dispatchEvent('change');
  });

  await step('options page toggles open-in-current-tab', async () => {
    await options.click('label[for="in-current"]');
    await options.waitForFunction(async () => (await chrome.storage.sync.get('openIn')).openIn === 'current-tab');
  });

  await step('options footer links to the developer site', async () => {
    assert.equal(await options.locator('.app-footer a').first().getAttribute('href'), 'https://www.asimsaleem.dev');
  });

  await options.screenshot({ path: path.join(shotsDir, 'options-light.png'), fullPage: true });
  await options.emulateMedia({ colorScheme: 'dark' });
  await options.waitForTimeout(2500); // let colour transitions and toasts settle
  await options.screenshot({ path: path.join(shotsDir, 'options-dark.png'), fullPage: true });
} finally {
  await context.close();
  await rm(userDataDir, { recursive: true, force: true }).catch(() => {});
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} smoke checks passed. Screenshots: ${path.relative(root, shotsDir)}`);
process.exit(failed ? 1 : 0);
