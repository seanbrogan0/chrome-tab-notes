// test/import.test.js
// Unit tests for lib/import.js: reading a backup, deciding what is new vs a
// clash, and building the storage writes for "Overwrite matches" / "Keep existing".

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
require('./setup.js');
const { planImport, importWrites, normalizeSettings, DEFAULTS } = require('../lib/import.js');

const backup = (notes, settings) => ({ type: 'tab-notes-backup', version: 1, notes, settings });

/* --- Reading the file --- */
describe('planImport: file shape', () => {
  test('rejects values that are not a backup object', () => {
    [null, undefined, 'text', 42, true, [], ['<b>x</b>']].forEach((v) =>
      assert.equal(planImport(v, {}).error, 'No notes found in that file.', JSON.stringify(v)));
  });

  test('reads the current { notes, settings } format', () => {
    const plan = planImport(backup({ 'a.com': 'hello' }), {});
    assert.deepEqual(plan.incoming, { 'a.com': 'hello' });
  });

  test('reads an older flat { host: note } export', () => {
    const plan = planImport({ 'a.com': 'hello', 'b.com': '<b>hi</b>' }, {});
    assert.deepEqual(plan.incoming, { 'a.com': 'hello', 'b.com': '<b>hi</b>' });
  });

  test('a notes value that is not an object falls back to the flat format', () => {
    const plan = planImport({ notes: 'oops', 'a.com': 'x' }, {});
    assert.deepEqual(plan.incoming, { notes: 'oops', 'a.com': 'x' });
  });

  test('rejects a backup with no usable notes and no settings', () => {
    assert.ok(planImport(backup({}), {}).error);
    assert.ok(planImport(backup({ 'a.com': '', 'b.com': '<br>', 'c.com': 5 }), {}).error);
  });

  test('accepts a settings-only backup', () => {
    const plan = planImport(backup({}, { color: 'pink' }), {});
    assert.equal(plan.error, undefined);
    assert.deepEqual(plan.incoming, {});
    assert.equal(plan.settings.color, 'pink');
  });
});

/* --- Note contents --- */
describe('planImport: note contents', () => {
  test('sanitizes every incoming note', () => {
    const plan = planImport(backup({ 'a.com': 'hi<img src=x onerror=alert(1)><script>bad()</script>' }), {});
    assert.equal(plan.incoming['a.com'], 'hibad()');
  });

  test('skips non-string and blank notes', () => {
    const plan = planImport(backup({ 'a.com': 'keep', 'b.com': 7, 'c.com': null, 'd.com': {}, 'e.com': '  ', 'f.com': '<p><br></p>' }), {});
    assert.deepEqual(Object.keys(plan.incoming), ['a.com']);
  });

  test('keeps an empty checklist (it is not blank)', () => {
    const plan = planImport(backup({ 'a.com': '<ul class="tn-checklist"><li><br></li></ul>' }), {});
    assert.ok('a.com' in plan.incoming);
  });
});

/* --- New vs clashing notes --- */
describe('planImport: added vs clashes', () => {
  const existing = { 'same.com': '<b>same</b>', 'diff.com': 'mine', 'blank.com': '' };
  const plan = planImport(backup({
    'new.com': 'fresh', 'same.com': '<b>same</b>', 'diff.com': 'theirs', 'blank.com': 'filled',
  }), existing);

  test('sites with no existing note are added', () => {
    assert.ok(plan.added.includes('new.com'));
  });

  test('a blank existing note counts as added, not a clash', () => {
    assert.ok(plan.added.includes('blank.com'));
    assert.ok(!plan.clashes.includes('blank.com'));
  });

  test('a different existing note is a clash', () => {
    assert.deepEqual(plan.clashes, ['diff.com']);
  });

  test('an identical existing note is neither added nor a clash', () => {
    assert.ok(!plan.added.includes('same.com'));
    assert.ok(!plan.clashes.includes('same.com'));
  });

  test('notes that differ only in stripped attributes are not a clash', () => {
    const p = planImport(backup({ 'a.com': '<b onclick="x()">hi</b>' }), { 'a.com': '<b>hi</b>' });
    assert.deepEqual(p.clashes, []);
  });

  test('missing existing map is treated as empty', () => {
    const p = planImport(backup({ 'a.com': 'x' }), undefined);
    assert.deepEqual(p.added, ['a.com']);
  });
});

/* --- Settings --- */
describe('normalizeSettings / planImport settings', () => {
  test('valid settings pass through', () => {
    const s = { color: 'green', size: 'large', colorFormat: 'rgb', autoShowButton: false, darkMode: true };
    assert.deepEqual(normalizeSettings(s), s);
  });

  test('invalid values fall back to defaults and unknown keys are dropped', () => {
    const s = normalizeSettings({ color: 'red', size: 99, colorFormat: 'cmyk', autoShowButton: 'yes', darkMode: 1, evil: '<script>' });
    assert.deepEqual(s, DEFAULTS);
  });

  test('no settings in the file gives null', () => {
    assert.equal(planImport(backup({ 'a.com': 'x' }), {}).settings, null);
    assert.equal(planImport(backup({ 'a.com': 'x' }, 'dark'), {}).settings, null);
    assert.equal(planImport(backup({ 'a.com': 'x' }, ['pink']), {}).settings, null);
  });
});

/* --- Building the storage writes --- */
describe('importWrites', () => {
  const plan = planImport(backup({ 'new.com': 'fresh', 'diff.com': 'theirs' }, { color: 'blue' }), { 'diff.com': 'mine' });

  test('overwrite writes every incoming note under the storage prefix', () => {
    const r = importWrites(plan, { overwrite: true, withSettings: false });
    assert.deepEqual(r.writes, { 'tab_notes_v1_new.com': 'fresh', 'tab_notes_v1_diff.com': 'theirs' });
    assert.equal(r.count, 2);
    assert.equal(r.kept, 0);
  });

  test('keep existing skips clashing sites', () => {
    const r = importWrites(plan, { overwrite: false, withSettings: false });
    assert.deepEqual(r.writes, { 'tab_notes_v1_new.com': 'fresh' });
    assert.equal(r.count, 1);
    assert.equal(r.kept, 1);
  });

  test('settings are only written when asked for', () => {
    assert.ok(!('tab_notes_settings' in importWrites(plan, { overwrite: true, withSettings: false }).writes));
    const r = importWrites(plan, { overwrite: true, withSettings: true });
    assert.equal(r.writes.tab_notes_settings.color, 'blue');
  });

  test('asking for settings when the file had none writes no settings', () => {
    const p = planImport(backup({ 'a.com': 'x' }), {});
    assert.ok(!('tab_notes_settings' in importWrites(p, { overwrite: true, withSettings: true }).writes));
  });
});
