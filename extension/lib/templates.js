/**
 * Pure helpers for message templates and recent numbers. Every function
 * returns new objects and never mutates its input, so the same code is used
 * by the popup, the options page and the unit tests.
 */

export const LIMITS = Object.freeze({
  maxTemplates: 15,
  nameLength: 40,
  textLength: 500,
  recents: 10,
});

/**
 * @typedef {{ id: string, name: string, text: string }} Template
 * @typedef {{ templates: Template[], defaultTemplateId: string | null }} TemplateState
 * @typedef {{ digits: string, at: number }} RecentNumber
 * @typedef {{ ok: true, state: TemplateState, template?: Template } | { ok: false, error: string }} TemplateResult
 */

/** @returns {string} */
export function createId() {
  if (globalThis.crypto?.randomUUID) return `tpl-${globalThis.crypto.randomUUID().slice(0, 8)}`;
  return `tpl-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Trims and validates user input for a template.
 * @param {{ name?: unknown, text?: unknown }} input
 * @returns {{ ok: true, value: { name: string, text: string } } | { ok: false, error: string }}
 */
export function validateTemplate(input) {
  const name = typeof input?.name === 'string' ? input.name.trim() : '';
  const text = typeof input?.text === 'string' ? input.text.replace(/\r\n?/g, '\n').trim() : '';
  if (!name) return { ok: false, error: 'Give the template a name.' };
  if (name.length > LIMITS.nameLength) return { ok: false, error: `Names can be at most ${LIMITS.nameLength} characters.` };
  if (!text) return { ok: false, error: 'The template message is empty.' };
  if (text.length > LIMITS.textLength) return { ok: false, error: `Messages can be at most ${LIMITS.textLength} characters.` };
  return { ok: true, value: { name, text } };
}

/**
 * @param {TemplateState} state
 * @param {{ name: string, text: string }} input
 * @param {() => string} [makeId]
 * @returns {TemplateResult}
 */
export function addTemplate(state, input, makeId = createId) {
  if (state.templates.length >= LIMITS.maxTemplates) {
    return { ok: false, error: `You can keep up to ${LIMITS.maxTemplates} templates.` };
  }
  const checked = validateTemplate(input);
  if (!checked.ok) return checked;
  if (hasDuplicateName(state.templates, checked.value.name)) {
    return { ok: false, error: 'A template with that name already exists.' };
  }
  let id = makeId();
  while (state.templates.some((t) => t.id === id)) id = makeId();
  const template = { id, ...checked.value };
  return { ok: true, state: { ...state, templates: [...state.templates, template] }, template };
}

/**
 * @param {TemplateState} state
 * @param {string} id
 * @param {{ name: string, text: string }} input
 * @returns {TemplateResult}
 */
export function updateTemplate(state, id, input) {
  const index = state.templates.findIndex((t) => t.id === id);
  if (index === -1) return { ok: false, error: 'That template no longer exists.' };
  const checked = validateTemplate(input);
  if (!checked.ok) return checked;
  if (hasDuplicateName(state.templates, checked.value.name, id)) {
    return { ok: false, error: 'A template with that name already exists.' };
  }
  const template = { id, ...checked.value };
  const templates = state.templates.map((t, i) => (i === index ? template : t));
  return { ok: true, state: { ...state, templates }, template };
}

/**
 * Deletes a template. If it was the default, no template is default afterwards.
 * @param {TemplateState} state
 * @param {string} id
 * @returns {TemplateResult}
 */
export function deleteTemplate(state, id) {
  if (!state.templates.some((t) => t.id === id)) {
    return { ok: false, error: 'That template no longer exists.' };
  }
  return {
    ok: true,
    state: {
      templates: state.templates.filter((t) => t.id !== id),
      defaultTemplateId: state.defaultTemplateId === id ? null : state.defaultTemplateId,
    },
  };
}

/**
 * @param {TemplateState} state
 * @param {string | null} id - null clears the default.
 * @returns {TemplateResult}
 */
export function setDefaultTemplate(state, id) {
  if (id !== null && !state.templates.some((t) => t.id === id)) {
    return { ok: false, error: 'That template no longer exists.' };
  }
  return { ok: true, state: { ...state, defaultTemplateId: id } };
}

/**
 * @param {TemplateState} state
 * @returns {Template | null}
 */
export function getDefaultTemplate(state) {
  if (!state.defaultTemplateId) return null;
  return state.templates.find((t) => t.id === state.defaultTemplateId) ?? null;
}

/**
 * Drops malformed entries (e.g. hand-edited or from an older version) and a
 * dangling default id.
 * @param {unknown} templates
 * @param {unknown} defaultTemplateId
 * @returns {TemplateState}
 */
export function sanitizeTemplateState(templates, defaultTemplateId) {
  const seen = new Set();
  const clean = (Array.isArray(templates) ? templates : [])
    .filter((t) => t && typeof t.id === 'string' && t.id && validateTemplate(t).ok)
    .filter((t) => (seen.has(t.id) ? false : seen.add(t.id)))
    .slice(0, LIMITS.maxTemplates)
    .map((t) => ({ id: t.id, ...validateTemplate(t).value }));
  const id = typeof defaultTemplateId === 'string' && clean.some((t) => t.id === defaultTemplateId)
    ? defaultTemplateId
    : null;
  return { templates: clean, defaultTemplateId: id };
}

function hasDuplicateName(templates, name, exceptId) {
  const key = name.toLocaleLowerCase();
  return templates.some((t) => t.id !== exceptId && t.name.toLocaleLowerCase() === key);
}

/**
 * Adds a number to the front of the recent list, removing an older duplicate
 * and keeping at most LIMITS.recents entries.
 * @param {RecentNumber[]} list
 * @param {string} digits
 * @param {number} [now]
 * @returns {RecentNumber[]}
 */
export function addRecent(list, digits, now = Date.now()) {
  const rest = (Array.isArray(list) ? list : []).filter((r) => r && r.digits !== digits);
  return [{ digits, at: now }, ...rest].slice(0, LIMITS.recents);
}

/**
 * @param {RecentNumber[]} list
 * @param {string} digits
 * @returns {RecentNumber[]}
 */
export function removeRecent(list, digits) {
  return (Array.isArray(list) ? list : []).filter((r) => r.digits !== digits);
}

/**
 * @param {unknown} list
 * @returns {RecentNumber[]}
 */
export function sanitizeRecents(list) {
  return (Array.isArray(list) ? list : [])
    .filter((r) => r && typeof r.digits === 'string' && /^[1-9]\d{7,14}$/.test(r.digits))
    .map((r) => ({ digits: r.digits, at: Number.isFinite(r.at) ? r.at : 0 }))
    .slice(0, LIMITS.recents);
}
