import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  LIMITS,
  validateTemplate,
  addTemplate,
  updateTemplate,
  deleteTemplate,
  setDefaultTemplate,
  getDefaultTemplate,
  sanitizeTemplateState,
  addRecent,
  removeRecent,
  sanitizeRecents,
} from '../extension/lib/templates.js';

const sequentialIds = () => {
  let n = 0;
  return () => `t${++n}`;
};
const empty = () => ({ templates: [], defaultTemplateId: null });

describe('validateTemplate', () => {
  it('trims name and text and normalises CRLF', () => {
    const r = validateTemplate({ name: '  Hello ', text: ' Line 1\r\nLine 2 ' });
    assert.deepEqual(r, { ok: true, value: { name: 'Hello', text: 'Line 1\nLine 2' } });
  });

  it('rejects missing or oversized fields', () => {
    assert.equal(validateTemplate({ name: '', text: 'x' }).ok, false);
    assert.equal(validateTemplate({ name: 'x', text: '   ' }).ok, false);
    assert.equal(validateTemplate({ name: 'x'.repeat(LIMITS.nameLength + 1), text: 'x' }).ok, false);
    assert.equal(validateTemplate({ name: 'x', text: 'x'.repeat(LIMITS.textLength + 1) }).ok, false);
    assert.equal(validateTemplate(null).ok, false);
    assert.equal(validateTemplate({ name: 5, text: {} }).ok, false);
  });
});

describe('template CRUD', () => {
  it('adds templates with unique ids without mutating input', () => {
    const makeId = sequentialIds();
    const start = empty();
    const a = addTemplate(start, { name: 'Hi', text: 'Hello!' }, makeId);
    assert.equal(a.ok, true);
    assert.deepEqual(start, empty(), 'input state must not change');
    const b = addTemplate(a.state, { name: 'Bye', text: 'Khuda Hafiz' }, makeId);
    assert.deepEqual(b.state.templates.map((t) => t.id), ['t1', 't2']);
    assert.deepEqual(b.template, { id: 't2', name: 'Bye', text: 'Khuda Hafiz' });
  });

  it('regenerates colliding ids', () => {
    const ids = ['dup', 'dup', 'fresh'];
    const makeId = () => ids.shift();
    const a = addTemplate(empty(), { name: 'A', text: 'a' }, makeId);
    const b = addTemplate(a.state, { name: 'B', text: 'b' }, makeId);
    assert.deepEqual(b.state.templates.map((t) => t.id), ['dup', 'fresh']);
  });

  it('rejects duplicate names case-insensitively', () => {
    const a = addTemplate(empty(), { name: 'Greeting', text: 'a' }, sequentialIds());
    const b = addTemplate(a.state, { name: 'greeting', text: 'b' });
    assert.equal(b.ok, false);
    assert.match(b.error, /already exists/);
  });

  it('enforces the template limit', () => {
    let state = empty();
    const makeId = sequentialIds();
    for (let i = 0; i < LIMITS.maxTemplates; i++) {
      state = addTemplate(state, { name: `T${i}`, text: 'x' }, makeId).state;
    }
    const r = addTemplate(state, { name: 'One more', text: 'x' }, makeId);
    assert.equal(r.ok, false);
  });

  it('updates a template in place and keeps its position', () => {
    const makeId = sequentialIds();
    let state = addTemplate(empty(), { name: 'A', text: 'a' }, makeId).state;
    state = addTemplate(state, { name: 'B', text: 'b' }, makeId).state;
    const r = updateTemplate(state, 't1', { name: 'A2', text: 'آپ کیسے ہیں؟ 😊' });
    assert.equal(r.ok, true);
    assert.deepEqual(r.state.templates[0], { id: 't1', name: 'A2', text: 'آپ کیسے ہیں؟ 😊' });
    assert.equal(r.state.templates[1].name, 'B');
  });

  it('allows renaming a template to its own name with different case', () => {
    const state = addTemplate(empty(), { name: 'Hello', text: 'a' }, sequentialIds()).state;
    assert.equal(updateTemplate(state, 't1', { name: 'HELLO', text: 'a' }).ok, true);
  });

  it('refuses to update or delete unknown ids', () => {
    assert.equal(updateTemplate(empty(), 'nope', { name: 'a', text: 'b' }).ok, false);
    assert.equal(deleteTemplate(empty(), 'nope').ok, false);
  });

  it('chooses, reads and clears the default template', () => {
    const makeId = sequentialIds();
    let state = addTemplate(empty(), { name: 'A', text: 'a' }, makeId).state;
    state = addTemplate(state, { name: 'B', text: 'b' }, makeId).state;
    assert.equal(getDefaultTemplate(state), null);
    state = setDefaultTemplate(state, 't2').state;
    assert.equal(getDefaultTemplate(state).name, 'B');
    assert.equal(setDefaultTemplate(state, 'missing').ok, false);
    state = setDefaultTemplate(state, null).state;
    assert.equal(getDefaultTemplate(state), null);
  });

  it('deleting the default template clears the default', () => {
    const makeId = sequentialIds();
    let state = addTemplate(empty(), { name: 'A', text: 'a' }, makeId).state;
    state = addTemplate(state, { name: 'B', text: 'b' }, makeId).state;
    state = setDefaultTemplate(state, 't1').state;
    const afterOther = deleteTemplate(state, 't2').state;
    assert.equal(afterOther.defaultTemplateId, 't1');
    const afterDefault = deleteTemplate(state, 't1').state;
    assert.equal(afterDefault.defaultTemplateId, null);
    assert.deepEqual(afterDefault.templates.map((t) => t.id), ['t2']);
  });
});

describe('sanitizeTemplateState', () => {
  it('drops malformed and duplicate entries and a dangling default', () => {
    const state = sanitizeTemplateState(
      [
        { id: 'a', name: 'A', text: 'ok' },
        { id: 'a', name: 'A again', text: 'dup id' },
        { id: '', name: 'No id', text: 'x' },
        { id: 'b', name: '', text: 'no name' },
        null,
        'junk',
        { id: 'c', name: ' C ', text: ' trimmed ', extra: true },
      ],
      'b',
    );
    assert.deepEqual(state, {
      templates: [
        { id: 'a', name: 'A', text: 'ok' },
        { id: 'c', name: 'C', text: 'trimmed' },
      ],
      defaultTemplateId: null,
    });
  });

  it('handles non-array input', () => {
    assert.deepEqual(sanitizeTemplateState(undefined, 'x'), { templates: [], defaultTemplateId: null });
  });
});

describe('recent numbers', () => {
  it('adds to the front, de-duplicates and caps at 10', () => {
    let list = [];
    for (let i = 0; i < 12; i++) list = addRecent(list, `9230012345${String(i).padStart(2, '0')}`, i);
    assert.equal(list.length, LIMITS.recents);
    assert.equal(list[0].digits, '923001234511');
    list = addRecent(list, '923001234505', 99);
    assert.equal(list.length, LIMITS.recents);
    assert.deepEqual(list[0], { digits: '923001234505', at: 99 });
    assert.equal(list.filter((r) => r.digits === '923001234505').length, 1);
  });

  it('removes a single number', () => {
    const list = addRecent(addRecent([], '923001111111', 1), '923002222222', 2);
    assert.deepEqual(removeRecent(list, '923001111111').map((r) => r.digits), ['923002222222']);
  });

  it('sanitises stored recents', () => {
    assert.deepEqual(
      sanitizeRecents([{ digits: '923001234567', at: 5 }, { digits: '0300' }, { digits: '447911123456' }, 3]),
      [{ digits: '923001234567', at: 5 }, { digits: '447911123456', at: 0 }],
    );
    assert.deepEqual(sanitizeRecents('nope'), []);
  });
});
