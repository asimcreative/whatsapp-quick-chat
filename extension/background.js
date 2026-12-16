/**
 * Service worker: registers the "Chat on WhatsApp" context menu and handles clicks.
 */
import { normalizePhone } from './lib/phone.js';
import { buildChatUrl } from './lib/url.js';
import { chromeStore } from './lib/settings.js';
import { getDefaultTemplate } from './lib/templates.js';
import { openUrl } from './lib/open.js';

const MENU_ID = 'wqc-chat-with-selection';
const BADGE_ERROR_COLOR = '#d93025';
const BADGE_CLEAR_MS = 5000;
const DEFAULT_TITLE = 'Quick Chat Opener for WhatsApp';

const store = chromeStore();

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: 'Chat on WhatsApp with "%s"',
      contexts: ['selection'],
    });
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== MENU_ID) return;
  handleSelection(info.selectionText ?? '', tab).catch((error) => {
    console.error('Quick Chat Opener for WhatsApp:', error);
    flagInvalid(tab, info.selectionText ?? '', 'Something went wrong while opening the chat.');
  });
});

/**
 * @param {string} selection
 * @param {chrome.tabs.Tab | undefined} tab
 */
async function handleSelection(selection, tab) {
  const settings = await store.getSettings();
  const result = normalizePhone(selection, { defaultCountryCode: settings.defaultCountryCode });

  if (!result.ok) {
    await flagInvalid(tab, selection, result.reason);
    return;
  }

  const template = settings.useTemplateFromMenu ? getDefaultTemplate(settings) : null;
  const url = buildChatUrl(result.digits, template?.text ?? '', settings.openMode);
  await chrome.storage.session.remove('lastMenuError');
  await openUrl(url, settings.openIn, tab);
  await store.rememberNumber(result.digits);
}

/**
 * Shows a red "!" badge with an explanatory tooltip for a few seconds, and
 * keeps the details so the popup can show them and let the user fix the number.
 * @param {chrome.tabs.Tab | undefined} tab
 * @param {string} selection
 * @param {string} reason
 */
async function flagInvalid(tab, selection, reason) {
  const tabId = tab?.id >= 0 ? tab.id : undefined;
  const shown = selection.length > 40 ? `${selection.slice(0, 40)}...` : selection;

  await chrome.storage.session.set({
    lastMenuError: { selection: selection.slice(0, 200), reason, at: Date.now() },
  });
  await chrome.action.setBadgeBackgroundColor({ color: BADGE_ERROR_COLOR, tabId });
  await chrome.action.setBadgeTextColor?.({ color: '#ffffff', tabId });
  await chrome.action.setBadgeText({ text: '!', tabId });
  await chrome.action.setTitle({ title: `Not a valid phone number: "${shown}"\n${reason}\nClick to fix it.`, tabId });

  setTimeout(() => {
    chrome.action.setBadgeText({ text: '', tabId }).catch(() => {});
    chrome.action.setTitle({ title: DEFAULT_TITLE, tabId }).catch(() => {});
  }, BADGE_CLEAR_MS);
}
