import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  createStore,
  sanitizeSettings,
  fitsSyncQuota,
  DEFAULT_SETTINGS,
  DEFAULT_TEMPLATES,
  OPEN_IN,
} from '../extension/lib/settings.js';
import { addTemplate, setDefaultTemplate } from '../extension/lib/templates.js';

/** In-memory stand-in for a chrome.storage area (promise API). */
function memoryArea() {
  const data = new Map();
  return {
    data,
    async get(keys) {
      const list = keys == null ? [...data.keys()] : [].concat(keys);
      const out = {};
      for (const k of list) if (data.has(k)) out[k] = structuredClone(data.get(k));
      return out;
    },
    async set(items) {
      for (const [k, v] of Object.entries(items)) data.set(k, structuredClone(v));
    },
    async remove(keys) {
      for (const k of [].concat(keys)) data.delete(k);
    },
  };
}

describe('sanitizeSettings', () => {
  it('returns defaults for empty storage', () => {
    const s = sanitizeSettings({});
    assert.equal(s.defaultCountryCode, '92');
    assert.equal(s.openMode, 'wa.me');
    assert.equal(s.openIn, OPEN_IN.NEW_TAB);
    assert.deepEqual(s.templates, DEFAULT_TEMPLATES);
    assert.equal(s.defaultTemplateId, null);
    assert.equal(s.useTemplateFromMenu, true);
    assert.equal(s.rememberRecents, true);
  });

  it('replaces invalid values with defaults', () => {
    const s = sanitizeSettings({
      defaultCountryCode: '+92',
      openMode: 'telegram',
      openIn: 'window',
      useTemplateFromMenu: 'yes',
      rememberRecents: 0,
      defaultTemplateId: 'missing',
    });
    assert.equal(s.defaultCountryCode, DEFAULT_SETTINGS.defaultCountryCode);
    assert.equal(s.openMode, DEFAULT_SETTINGS.openMode);
    assert.equal(s.openIn, DEFAULT_SETTINGS.openIn);
    assert.equal(s.useTemplateFromMenu, true);
    assert.equal(s.rememberRecents, true);
    assert.equal(s.defaultTemplateId, null);
  });

  it('keeps an explicitly empty template list', () => {
    assert.deepEqual(sanitizeSettings({ templates: [] }).templates, []);
  });
});

describe('fitsSyncQuota', () => {
  it('measures UTF-8 bytes, not characters', () => {
    assert.equal(fitsSyncQuota('templates', 'a'.repeat(8000)), true);
    // Urdu letters are 2 bytes each in UTF-8: 4,500 chars is ~9 KB.
    assert.equal(fitsSyncQuota('templates', 'س'.repeat(4500)), false);
  });
});

describe('createStore', () => {
  let sync;
  let local;
  let store;
  beforeEach(() => {
    sync = memoryArea();
    local = memoryArea();
    store = createStore({ sync, local });
  });

  it('reads defaults before anything is saved', async () => {
    assert.deepEqual(await store.getSettings(), sanitizeSettings({}));
  });

  it('persists template changes and the default template in sync storage', async () => {
    let state = await store.getSettings();
    const added = addTemplate(state, { name: 'Follow up', text: 'Any update on my order?' }, () => 'tpl-new');
    state = setDefaultTemplate(added.state, 'tpl-new').state;
    await store.saveSettings({ templates: state.templates, defaultTemplateId: state.defaultTemplateId });

    assert.equal(sync.data.get('defaultTemplateId'), 'tpl-new');
    assert.equal(sync.data.get('templates').at(-1).text, 'Any update on my order?');
    assert.equal(local.data.size, 0, 'templates must not be written to local storage');

    const reloaded = await createStore({ sync, local }).getSettings();
    assert.equal(reloaded.templates.length, DEFAULT_TEMPLATES.length + 1);
    assert.equal(reloaded.defaultTemplateId, 'tpl-new');
  });

  it('merges partial updates and validates them', async () => {
    await store.saveSettings({ defaultCountryCode: '44' });
    await store.saveSettings({ openIn: OPEN_IN.CURRENT_TAB, defaultCountryCode: 'bad' });
    const s = await store.getSettings();
    assert.equal(s.openIn, OPEN_IN.CURRENT_TAB);
    assert.equal(s.defaultCountryCode, '92', 'invalid code falls back to default');
  });

  it('refuses templates that would exceed the sync quota', async () => {
    const templates = Array.from({ length: 15 }, (_, i) => ({ id: `t${i}`, name: `T${i}`, text: 'ب'.repeat(500) }));
    await assert.rejects(store.saveSettings({ templates }), /too long to sync/);
    assert.equal(sync.data.has('templates'), false);
  });

  it('keeps recent numbers in local storage only', async () => {
    await store.rememberNumber('923001234567', 1);
    await store.rememberNumber('447911123456', 2);
    await store.rememberNumber('923001234567', 3);
    const recents = await store.getRecents();
    assert.deepEqual(recents.map((r) => r.digits), ['923001234567', '447911123456']);
    assert.equal(sync.data.has('recentNumbers'), false);
    assert.equal(local.data.get('recentNumbers').length, 2);
  });

  it('clears recent numbers', async () => {
    await store.rememberNumber('923001234567');
    assert.deepEqual(await store.clearRecents(), []);
    assert.deepEqual(await store.getRecents(), []);
  });

  it('wipes the numbers on this device when another browser turned recents off', async () => {
    await store.rememberNumber('923001234567', 1);
    // The synced setting arrives without saveSettings() running here.
    await sync.set({ rememberRecents: false });
    assert.deepEqual(await store.getRecents(), []);
    assert.equal(local.data.has('recentNumbers'), false);
  });

  it('does not record numbers when recents are turned off, and wipes existing ones', async () => {
    await store.rememberNumber('923001234567');
    await store.saveSettings({ rememberRecents: false });
    assert.deepEqual(await store.getRecents(), []);
    await store.rememberNumber('923009999999');
    assert.deepEqual(await store.getRecents(), []);
  });
});
