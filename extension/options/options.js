import { isValidCountryCode } from '../lib/phone.js';
import { chromeStore } from '../lib/settings.js';
import { wireExternalLinks, h, toast } from '../ui/common.js';
import { mountTemplateEditor } from '../ui/template-editor.js';

const store = chromeStore();
const $ = (id) => document.getElementById(id);

let settings = await store.getSettings();

wireExternalLinks();
$('version').textContent = `v${chrome.runtime.getManifest().version}`;
$('open-shortcuts').addEventListener('click', () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }));

async function save(patch, message = 'Saved') {
  try {
    settings = await store.saveSettings(patch);
    toast(message);
  } catch (error) {
    toast(error.message);
  }
}

/* Country code */
const countryCode = $('country-code');
const countryHint = $('country-code-hint');
countryCode.value = settings.defaultCountryCode;
countryCode.addEventListener('input', () => {
  countryCode.value = countryCode.value.replace(/\D/g, '');
  const valid = isValidCountryCode(countryCode.value);
  countryCode.setAttribute('aria-invalid', String(!valid));
  countryHint.textContent = valid ? '' : 'Use 1 to 4 digits without a leading zero, e.g. 92, 44 or 971.';
  countryHint.classList.toggle('is-error', !valid);
});
countryCode.addEventListener('change', () => {
  if (isValidCountryCode(countryCode.value)) {
    save({ defaultCountryCode: countryCode.value }, `Default country code set to +${countryCode.value}`);
  }
});

/* Radio groups */
function bindRadios(name, key) {
  const inputs = [...document.querySelectorAll(`input[name="${name}"]`)];
  for (const input of inputs) {
    input.checked = input.value === settings[key];
    input.addEventListener('change', () => save({ [key]: input.value }));
  }
}
bindRadios('openMode', 'openMode');
bindRadios('openIn', 'openIn');

/* Switches */
function bindSwitch(id, key, messages) {
  const input = $(id);
  input.checked = settings[key];
  input.addEventListener('change', async () => {
    await save({ [key]: input.checked }, input.checked ? messages[0] : messages[1]);
    renderRecentCount();
  });
}
bindSwitch('use-template-menu', 'useTemplateFromMenu', ['Right-click chats use the default template', 'Right-click chats start empty']);
bindSwitch('remember-recents', 'rememberRecents', ['Recent numbers turned on', 'Recent numbers turned off and cleared']);

/* Default template select */
const defaultSelect = $('default-template');
function renderDefaultSelect() {
  defaultSelect.replaceChildren(
    h('option', { value: '' }, 'None'),
    ...settings.templates.map((t) => h('option', { value: t.id }, t.name)),
  );
  defaultSelect.value = settings.defaultTemplateId ?? '';
}
defaultSelect.addEventListener('change', async () => {
  await save({ defaultTemplateId: defaultSelect.value || null }, 'Default template updated');
  // Re-mount so the editor highlights the new default.
  await mountEditor();
});

async function mountEditor() {
  await mountTemplateEditor($('template-editor'), {
    store,
    notify: toast,
    onChange: async () => {
      settings = await store.getSettings();
      renderDefaultSelect();
    },
  });
}
renderDefaultSelect();
await mountEditor();

/* Recent numbers */
async function renderRecentCount() {
  const recents = await store.getRecents();
  $('recent-count').textContent = recents.length
    ? `${recents.length} number${recents.length === 1 ? '' : 's'} saved on this device.`
    : 'No numbers saved.';
  $('clear-recents').disabled = recents.length === 0;
}
$('clear-recents').addEventListener('click', async () => {
  await store.clearRecents();
  await renderRecentCount();
  toast('Recent numbers cleared');
});
renderRecentCount();

/* Keep in sync if the popup changes settings while this page is open. */
chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area === 'local' && changes.recentNumbers) renderRecentCount();
  if (area === 'sync' && (changes.openMode || changes.openIn)) {
    settings = await store.getSettings();
    for (const input of document.querySelectorAll('input[name="openMode"], input[name="openIn"]')) {
      input.checked = input.value === settings[input.name];
    }
  }
});
