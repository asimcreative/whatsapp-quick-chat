/**
 * Template manager used by both the popup and the options page:
 * list, add, edit, delete and choose the default template.
 */
import { h } from './common.js';
import {
  LIMITS,
  addTemplate,
  updateTemplate,
  deleteTemplate,
  setDefaultTemplate,
} from '../lib/templates.js';

/**
 * @param {HTMLElement} container
 * @param {{
 *   store: ReturnType<import('../lib/settings.js').createStore>,
 *   onUse?: (template: import('../lib/templates.js').Template) => void,
 *   onChange?: (state: import('../lib/templates.js').TemplateState) => void,
 *   notify?: (message: string) => void,
 * }} options
 */
export async function mountTemplateEditor(container, { store, onUse, onChange, notify = () => {} }) {
  const settings = await store.getSettings();
  /** @type {import('../lib/templates.js').TemplateState} */
  let state = { templates: settings.templates, defaultTemplateId: settings.defaultTemplateId };
  /** Which item is being edited: a template id, 'new', or null. */
  let editing = null;
  /** Which item is asking "Delete?" */
  let confirmingDelete = null;

  async function commit(result, message) {
    if (!result.ok) return result.error;
    try {
      const saved = await store.saveSettings({
        templates: result.state.templates,
        defaultTemplateId: result.state.defaultTemplateId,
      });
      state = { templates: saved.templates, defaultTemplateId: saved.defaultTemplateId };
    } catch (error) {
      return error.message;
    }
    editing = null;
    confirmingDelete = null;
    render();
    onChange?.(state);
    if (message) notify(message);
    return null;
  }

  function form(template) {
    const isNew = !template;
    const idBase = isNew ? 'tpl-new' : `tpl-${template.id}`;
    const nameInput = h('input', {
      type: 'text',
      id: `${idBase}-name`,
      maxlength: String(LIMITS.nameLength),
      value: template?.name ?? '',
      required: true,
      autocomplete: 'off',
    });
    const textInput = h('textarea', {
      id: `${idBase}-text`,
      rows: '3',
      maxlength: String(LIMITS.textLength),
      dir: 'auto',
      required: true,
    });
    textInput.value = template?.text ?? '';
    const error = h('p', { class: 'form-error', role: 'alert', hidden: true });

    const el = h(
      'form',
      {
        class: 'template-form',
        'aria-label': isNew ? 'New template' : `Edit ${template.name}`,
        onsubmit: async (event) => {
          event.preventDefault();
          const input = { name: nameInput.value, text: textInput.value };
          const result = isNew ? addTemplate(state, input) : updateTemplate(state, template.id, input);
          const message = await commit(result, isNew ? 'Template added' : 'Template saved');
          if (message) {
            error.textContent = message;
            error.hidden = false;
          }
        },
        onkeydown: (event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            editing = null;
            render();
          }
        },
      },
      h('div', {}, h('label', { for: nameInput.id }, 'Name'), nameInput),
      h('div', {}, h('label', { for: textInput.id }, 'Message'), textInput),
      error,
      h(
        'div',
        { class: 'form-actions' },
        h('button', { type: 'button', class: 'btn btn-sm', onclick: () => { editing = null; render(); } }, 'Cancel'),
        h('button', { type: 'submit', class: 'btn btn-sm btn-primary' }, isNew ? 'Add template' : 'Save'),
      ),
    );
    queueMicrotask(() => nameInput.focus());
    return el;
  }

  function item(template) {
    if (editing === template.id) return h('li', {}, form(template));
    const isDefault = state.defaultTemplateId === template.id;

    const actions = confirmingDelete === template.id
      ? [
          h('span', { class: 'empty' }, `Delete "${template.name}"?`),
          h('button', {
            type: 'button',
            class: 'btn btn-sm btn-danger',
            onclick: () => commit(deleteTemplate(state, template.id), 'Template deleted'),
          }, 'Delete'),
          h('button', { type: 'button', class: 'btn btn-sm', onclick: () => { confirmingDelete = null; render(); } }, 'Keep'),
        ]
      : [
          onUse && h('button', { type: 'button', class: 'btn btn-sm', onclick: () => onUse(template) }, 'Use'),
          h('button', {
            type: 'button',
            class: 'btn btn-sm',
            'aria-pressed': String(isDefault),
            title: isDefault ? 'Stop using this as the default message' : 'Pre-fill this message by default',
            onclick: () => commit(
              setDefaultTemplate(state, isDefault ? null : template.id),
              isDefault ? 'Default cleared' : `"${template.name}" is now the default`,
            ),
          }, isDefault ? 'Unset default' : 'Set default'),
          h('button', { type: 'button', class: 'btn btn-sm', onclick: () => { editing = template.id; render(); } }, 'Edit'),
          h('button', {
            type: 'button',
            class: 'btn btn-sm btn-danger',
            'aria-label': `Delete ${template.name}`,
            onclick: () => { confirmingDelete = template.id; render(); },
          }, 'Delete'),
        ];

    return h(
      'li',
      { class: `template-item${isDefault ? ' is-default' : ''}` },
      h('div', { class: 'template-head' },
        h('span', { class: 'template-name' }, template.name),
        isDefault && h('span', { class: 'badge-default' }, 'Default')),
      h('p', { class: 'template-text', dir: 'auto' }, template.text),
      h('div', { class: 'template-actions' }, actions),
    );
  }

  function render() {
    const focusedId = document.activeElement?.id;
    const list = state.templates.length
      ? h('ul', { class: 'template-list' }, state.templates.map(item))
      : h('p', { class: 'empty' }, 'No templates yet. Add one for messages you send often.');

    const footer = editing === 'new'
      ? form(null)
      : h('button', {
          type: 'button',
          class: 'btn btn-sm',
          disabled: state.templates.length >= LIMITS.maxTemplates,
          onclick: () => { editing = 'new'; render(); },
        }, '+ New template');

    container.replaceChildren(list, h('div', { style: 'margin-top:10px' }, footer));
    if (focusedId) document.getElementById(focusedId)?.focus();
  }

  render();
  return {
    getState: () => state,
  };
}
