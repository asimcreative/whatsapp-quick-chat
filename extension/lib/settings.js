/**
 * Settings and recent-number persistence on top of chrome.storage.
 *
 * Settings and templates live in storage.sync so they follow the user across
 * their browsers. Recent numbers are personal data and stay in storage.local
 * on this device only.
 */
import { isValidCountryCode, PK_COUNTRY_CODE } from './phone.js';
import { OPEN_MODES } from './url.js';
import { addRecent, sanitizeRecents, sanitizeTemplateState } from './templates.js';

export const OPEN_IN = Object.freeze({ NEW_TAB: 'new-tab', CURRENT_TAB: 'current-tab' });

export const DEFAULT_TEMPLATES = Object.freeze([
  { id: 'tpl-greeting', name: 'Greeting', text: 'Assalam-o-Alaikum! I found your number online and wanted to get in touch.' },
  { id: 'tpl-order', name: 'Order enquiry', text: 'Hi, I would like to ask about the availability and price of this item. Thanks!' },
  { id: 'tpl-urdu', name: 'Urdu greeting', text: 'السلام علیکم! امید ہے آپ خیریت سے ہوں گے۔' },
]);

export const DEFAULT_SETTINGS = Object.freeze({
  defaultCountryCode: PK_COUNTRY_CODE,
  openMode: OPEN_MODES.WA_ME,
  openIn: OPEN_IN.NEW_TAB,
  templates: DEFAULT_TEMPLATES,
  defaultTemplateId: null,
  useTemplateFromMenu: true,
  rememberRecents: true,
});

const RECENTS_KEY = 'recentNumbers';

/** chrome.storage.sync.QUOTA_BYTES_PER_ITEM */
export const SYNC_ITEM_QUOTA = 8192;

/**
 * chrome.storage.sync rejects items whose key plus JSON value exceed 8 KB.
 * Checked up front so the user gets a clear message instead of a quota error.
 * @param {string} key
 * @param {unknown} value
 * @returns {boolean}
 */
export function fitsSyncQuota(key, value) {
  const bytes = new TextEncoder().encode(key + JSON.stringify(value)).length;
  return bytes <= SYNC_ITEM_QUOTA;
}

/**
 * Fills in defaults and drops invalid values.
 * @param {Record<string, unknown>} raw
 * @returns {typeof DEFAULT_SETTINGS}
 */
export function sanitizeSettings(raw = {}) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const templateState = sanitizeTemplateState(
    Array.isArray(r.templates) ? r.templates : DEFAULT_TEMPLATES,
    r.defaultTemplateId,
  );
  return {
    defaultCountryCode: isValidCountryCode(r.defaultCountryCode) ? r.defaultCountryCode : DEFAULT_SETTINGS.defaultCountryCode,
    openMode: Object.values(OPEN_MODES).includes(r.openMode) ? r.openMode : DEFAULT_SETTINGS.openMode,
    openIn: Object.values(OPEN_IN).includes(r.openIn) ? r.openIn : DEFAULT_SETTINGS.openIn,
    templates: templateState.templates,
    defaultTemplateId: templateState.defaultTemplateId,
    useTemplateFromMenu: typeof r.useTemplateFromMenu === 'boolean' ? r.useTemplateFromMenu : DEFAULT_SETTINGS.useTemplateFromMenu,
    rememberRecents: typeof r.rememberRecents === 'boolean' ? r.rememberRecents : DEFAULT_SETTINGS.rememberRecents,
  };
}

/**
 * Creates a store bound to two chrome.storage areas (or test doubles with
 * the same promise-based get/set/remove API).
 * @param {{ sync: chrome.storage.StorageArea, local: chrome.storage.StorageArea }} areas
 */
export function createStore({ sync, local }) {
  const keys = Object.keys(DEFAULT_SETTINGS);

  async function getSettings() {
    return sanitizeSettings(await sync.get(keys));
  }

  /** Merges a partial update, validates it and saves the whole settings object. */
  async function saveSettings(patch) {
    const next = sanitizeSettings({ ...(await getSettings()), ...patch });
    if (!fitsSyncQuota('templates', next.templates)) {
      throw new Error('Your templates are too long to sync. Shorten or delete one and try again.');
    }
    await sync.set(next);
    if (!next.rememberRecents) await local.remove(RECENTS_KEY);
    return next;
  }

  /** The setting syncs, so another browser may have turned recents off: the list on this device goes too. */
  async function getRecents() {
    const { rememberRecents } = await getSettings();
    if (!rememberRecents) {
      await local.remove(RECENTS_KEY);
      return [];
    }
    const data = await local.get(RECENTS_KEY);
    return sanitizeRecents(data[RECENTS_KEY]);
  }

  async function saveRecents(list) {
    const clean = sanitizeRecents(list);
    await local.set({ [RECENTS_KEY]: clean });
    return clean;
  }

  /** Records a number unless the user turned recent numbers off. */
  async function rememberNumber(digits, now = Date.now()) {
    const { rememberRecents } = await getSettings();
    if (!rememberRecents) return getRecents();
    return saveRecents(addRecent(await getRecents(), digits, now));
  }

  async function clearRecents() {
    await local.remove(RECENTS_KEY);
    return [];
  }

  return { getSettings, saveSettings, getRecents, saveRecents, rememberNumber, clearRecents };
}

/** Store bound to the real extension storage. Only call inside the extension. */
export function chromeStore() {
  return createStore({ sync: chrome.storage.sync, local: chrome.storage.local });
}
