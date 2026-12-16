import { normalizePhone, formatForDisplay } from '../lib/phone.js';
import { buildChatUrl, OPEN_MODES } from '../lib/url.js';
import { chromeStore, OPEN_IN } from '../lib/settings.js';
import { getDefaultTemplate } from '../lib/templates.js';
import { openUrl } from '../lib/open.js';
import { wireExternalLinks, h, timeAgo, toast } from '../ui/common.js';
import { mountTemplateEditor } from '../ui/template-editor.js';

const store = chromeStore();

const $ = (id) => document.getElementById(id);
const form = $('chat-form');
const phone = $('phone');
const hint = $('phone-hint');
const message = $('message');
const picker = $('template-picker');
const recentList = $('recent-list');
const recentEmpty = $('recent-empty');
const clearRecents = $('clear-recents');
const menuError = $('menu-error');

let settings = await store.getSettings();

wireExternalLinks();
$('open-options').addEventListener('click', () => chrome.runtime.openOptionsPage());

/* ---------- Phone validation ---------- */

function validate({ showErrors }) {
  const value = phone.value;
  if (!value.trim()) {
    phone.removeAttribute('aria-invalid');
    setHint(showErrors ? 'Enter a phone number first.' : '', showErrors ? 'error' : '');
    return null;
  }
  const result = normalizePhone(value, { defaultCountryCode: settings.defaultCountryCode });
  if (result.ok) {
    phone.setAttribute('aria-invalid', 'false');
    setHint(`Opens chat with ${formatForDisplay(result.digits)}`, 'success');
    return result.digits;
  }
  if (showErrors) phone.setAttribute('aria-invalid', 'true');
  setHint(result.reason, showErrors ? 'error' : '');
  return null;
}

function setHint(text, tone) {
  hint.textContent = text;
  hint.classList.toggle('is-error', tone === 'error');
  hint.classList.toggle('is-success', tone === 'success');
}

phone.addEventListener('input', () => validate({ showErrors: phone.getAttribute('aria-invalid') === 'true' }));
phone.addEventListener('blur', () => {
  if (phone.value.trim()) validate({ showErrors: true });
});

/* ---------- Open mode ---------- */

const modeInputs = [...document.querySelectorAll('input[name="openMode"]')];
function renderMode() {
  for (const input of modeInputs) input.checked = input.value === settings.openMode;
}
for (const input of modeInputs) {
  input.addEventListener('change', async () => {
    settings = await store.saveSettings({ openMode: input.value });
  });
}
renderMode();

/* ---------- Opening the chat ---------- */

async function openChat() {
  const digits = validate({ showErrors: true });
  if (!digits) {
    phone.focus();
    return;
  }
  const mode = modeInputs.find((i) => i.checked)?.value ?? OPEN_MODES.WA_ME;
  const url = buildChatUrl(digits, message.value, mode);
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  await store.rememberNumber(digits);
  await openUrl(url, settings.openIn, activeTab);
  if (settings.openIn === OPEN_IN.CURRENT_TAB) window.close();
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  openChat();
});

message.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
    event.preventDefault();
    openChat();
  }
});

/* ---------- Templates ---------- */

function renderPicker() {
  picker.replaceChildren(
    h('option', { value: '' }, settings.templates.length ? 'Insert template' : 'No templates'),
    ...settings.templates.map((t) => h('option', { value: t.id }, t.name)),
  );
  picker.disabled = settings.templates.length === 0;
}

function useTemplate(template) {
  message.value = template.text;
  message.focus();
  message.setSelectionRange(message.value.length, message.value.length);
}

picker.addEventListener('change', () => {
  const template = settings.templates.find((t) => t.id === picker.value);
  if (template) useTemplate(template);
  picker.value = '';
});

renderPicker();

const panel = $('templates-panel');
let editorMounted = false;
panel.addEventListener('toggle', async () => {
  if (!panel.open || editorMounted) return;
  editorMounted = true;
  await mountTemplateEditor($('template-editor'), {
    store,
    notify: toast,
    onUse: useTemplate,
    onChange: async () => {
      settings = await store.getSettings();
      renderPicker();
    },
  });
});

/* ---------- Recent numbers ---------- */

async function renderRecents() {
  const recents = await store.getRecents();
  recentList.replaceChildren(
    ...recents.map((r) => {
      const label = formatForDisplay(r.digits);
      return h(
        'li',
        { class: 'recent-chip' },
        h('button', {
          type: 'button',
          class: 'recent-fill',
          title: r.at ? `Opened ${timeAgo(r.at)}` : undefined,
          onclick: () => {
            phone.value = label;
            validate({ showErrors: true });
            message.focus();
          },
        }, label),
        h('button', {
          type: 'button',
          class: 'recent-remove',
          'aria-label': `Remove ${label} from recent numbers`,
          onclick: async () => {
            await store.saveRecents(recents.filter((x) => x.digits !== r.digits));
            renderRecents();
            phone.focus();
          },
        }, '×'),
      );
    }),
  );
  recentEmpty.hidden = recents.length > 0;
  recentEmpty.textContent = settings.rememberRecents
    ? 'Numbers you open will appear here.'
    : 'Recent numbers are turned off in settings.';
  clearRecents.hidden = recents.length === 0;
}

clearRecents.addEventListener('click', async () => {
  await store.clearRecents();
  await renderRecents();
  toast('Recent numbers cleared');
  phone.focus();
});

renderRecents();

/* ---------- Context menu error hand-off ---------- */

const { lastMenuError } = await chrome.storage.session.get('lastMenuError');
if (lastMenuError && Date.now() - lastMenuError.at < 10 * 60 * 1000) {
  menuError.replaceChildren(
    h('strong', {}, `"${lastMenuError.selection}" is not a valid number`),
    h('p', {}, lastMenuError.reason),
  );
  menuError.hidden = false;
  phone.value = lastMenuError.selection;
  validate({ showErrors: true });
  chrome.storage.session.remove('lastMenuError');
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id >= 0) chrome.action.setBadgeText({ text: '', tabId: tab.id });
} else {
  const template = getDefaultTemplate(settings);
  if (template && !message.value) message.value = template.text;
}

phone.focus();
