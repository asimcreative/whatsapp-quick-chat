/**
 * Opens a chat URL in a new tab next to the source tab, or in the source tab
 * itself. Uses only chrome.tabs.create / chrome.tabs.update, which need no
 * "tabs" permission.
 */
import { OPEN_IN } from './settings.js';

/**
 * @param {string} url
 * @param {string} openIn - OPEN_IN.NEW_TAB or OPEN_IN.CURRENT_TAB
 * @param {chrome.tabs.Tab} [sourceTab]
 * @returns {Promise<chrome.tabs.Tab | undefined>}
 */
export async function openUrl(url, openIn, sourceTab) {
  const hasTab = sourceTab && Number.isInteger(sourceTab.id) && sourceTab.id >= 0;

  if (openIn === OPEN_IN.CURRENT_TAB) {
    return hasTab ? chrome.tabs.update(sourceTab.id, { url }) : chrome.tabs.update({ url });
  }

  /** @type {chrome.tabs.CreateProperties} */
  const props = { url };
  if (hasTab) {
    props.windowId = sourceTab.windowId;
    props.index = sourceTab.index + 1;
    props.openerTabId = sourceTab.id;
  }
  return chrome.tabs.create(props);
}
