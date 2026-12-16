import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (rel) => readFile(new URL(`../${rel}`, import.meta.url), 'utf8');

const NAME = 'Quick Chat Opener for WhatsApp';
const DISCLAIMER = 'Not affiliated with WhatsApp or Meta.';

const manifest = JSON.parse(await read('extension/manifest.json'));
const popup = await read('extension/popup/popup.html');
const options = await read('extension/options/options.html');
const background = await read('extension/background.js');
const readme = await read('README.md');
const iconSvg = await read('assets/icon.svg');

const tagText = (html, tag) => html.match(new RegExp(`<${tag}[^>]*>([^<]*)</${tag}>`))?.[1].trim();
const footer = (html) => html.match(/<footer[^>]*>([\s\S]*?)<\/footer>/)?.[1] ?? '';

/** Hue in degrees (0-360) of a #rgb / #rrggbb colour, or null for greys. */
function hue(hex) {
  let h = hex.slice(1);
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d < 0.08) return null;
  let deg;
  if (max === r) deg = ((g - b) / d) % 6;
  else if (max === g) deg = (b - r) / d + 2;
  else deg = (r - g) / d + 4;
  return (deg * 60 + 360) % 360;
}

describe('store-safe branding', () => {
  it('does not start the extension name with the WhatsApp trademark', () => {
    assert.equal(manifest.name, NAME);
    assert.doesNotMatch(manifest.name, /^whatsapp/i);
    assert.doesNotMatch(manifest.short_name, /^whatsapp/i);
  });

  it('uses the same name for the toolbar button and shortcut', () => {
    assert.equal(manifest.action.default_title, NAME);
    assert.equal(manifest.commands._execute_action.description, `Open ${NAME}`);
    assert.match(background, new RegExp(`DEFAULT_TITLE = '${NAME}'`));
  });

  it('uses the name in the popup and options page titles and headings', () => {
    assert.equal(tagText(popup, 'title'), NAME);
    assert.equal(tagText(popup, 'h1'), NAME);
    assert.equal(tagText(options, 'title'), `${NAME} - Settings`);
    assert.equal(tagText(options, 'h1'), NAME);
  });

  it('shows the no-affiliation notice in both page footers and the README', () => {
    assert.ok(footer(popup).includes(DISCLAIMER), 'popup footer');
    assert.ok(footer(options).includes(DISCLAIMER), 'options footer');
    assert.ok(readme.includes(DISCLAIMER), 'README');
    assert.equal(readme.split('\n')[0], `# ${NAME}`);
  });

  it('keeps the developer credit in both footers', () => {
    assert.match(footer(popup), /Developed by/);
    assert.match(footer(options), /Developed by/);
  });

  it('draws the icon without green, so it cannot be mistaken for the WhatsApp logo', () => {
    const colours = iconSvg.match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi) ?? [];
    assert.ok(colours.length > 0);
    for (const colour of colours) {
      const h = hue(colour);
      assert.ok(h === null || h < 75 || h > 175, `${colour} is green (hue ${Math.round(h)})`);
    }
  });
});
