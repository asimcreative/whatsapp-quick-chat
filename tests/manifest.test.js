import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';

const manifest = JSON.parse(await readFile(new URL('../extension/manifest.json', import.meta.url), 'utf8'));
const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
const exists = (rel) => access(new URL(`../extension/${rel}`, import.meta.url)).then(() => true, () => false);

describe('manifest.json', () => {
  it('is Manifest V3 with a module service worker', () => {
    assert.equal(manifest.manifest_version, 3);
    assert.equal(manifest.background.type, 'module');
  });

  it('keeps version in step with package.json', () => {
    assert.equal(manifest.version, pkg.version);
  });

  it('asks only for the permissions documented in the README', () => {
    assert.deepEqual([...manifest.permissions].sort(), ['contextMenus', 'storage']);
    assert.equal(manifest.host_permissions, undefined);
    assert.equal(manifest.content_scripts, undefined);
  });

  it('declares author and homepage', () => {
    assert.equal(manifest.author, 'Muhammad Asim Saleem');
    assert.equal(manifest.homepage_url, 'https://github.com/asimcreative/whatsapp-quick-chat');
  });

  it('references files that exist', async () => {
    const files = [
      manifest.background.service_worker,
      manifest.action.default_popup,
      manifest.options_ui.page,
      ...Object.values(manifest.icons),
      ...Object.values(manifest.action.default_icon),
    ];
    for (const file of files) assert.equal(await exists(file), true, `${file} is missing`);
  });
});
