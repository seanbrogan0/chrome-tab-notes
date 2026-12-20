// lib/import.js
// Pure backup-import logic for the options page, split out so it can be unit
// tested without storage, FileReader or the dialog. Depends on lib/sanitize.js.

(function (root) {
  const { sanitize, isBlank } = (typeof module === 'object' && module.exports)
    ? require('./sanitize.js')
    : root.TabNotesSanitize;

  const NOTE_PREFIX  = 'tab_notes_v1_';
  const SETTINGS_KEY = 'tab_notes_settings';
  const DEFAULTS = { color: 'yellow', size: 'medium', autoShowButton: true, colorFormat: 'hex', darkMode: false };

  // Keep only known settings with valid values, falling back to defaults.
  function normalizeSettings(s) {
    const pick = (v, allowed, dflt) => (allowed.includes(v) ? v : dflt);
    return {
      color: pick(s.color, ['yellow', 'pink', 'blue', 'green'], DEFAULTS.color),
      size: pick(s.size, ['small', 'medium', 'large'], DEFAULTS.size),
      colorFormat: pick(s.colorFormat, ['hex', 'rgb'], DEFAULTS.colorFormat),
      autoShowButton: typeof s.autoShowButton === 'boolean' ? s.autoShowButton : DEFAULTS.autoShowButton,
      darkMode: typeof s.darkMode === 'boolean' ? s.darkMode : DEFAULTS.darkMode,
    };
  }

  const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

  // Work out what an import would do, without writing anything.
  //   data:     the parsed backup JSON. Either { notes: {...}, settings } or,
  //             for older exports, a flat { host: html } map.
  //   existing: the notes currently stored, as { host: html }.
  // Returns { error } or { incoming, settings, added, clashes } where
  //   incoming: sanitized, non-blank notes from the file
  //   settings: normalized settings from the file, or null if none
  //   added:    hosts with no (or only a blank) existing note
  //   clashes:  hosts whose existing note differs from the incoming one
  function planImport(data, existing) {
    const notes = isObject(data) ? (isObject(data.notes) ? data.notes : data) : null;
    if (!notes) return { error: 'No notes found in that file.' };

    const incoming = {};
    Object.keys(notes).forEach((host) => {
      if (typeof notes[host] !== 'string') return;
      const html = sanitize(notes[host]);
      if (!isBlank(html)) incoming[host] = html;
    });
    const settings = isObject(data.settings) ? normalizeSettings(data.settings) : null;

    if (!Object.keys(incoming).length && !settings) {
      return { error: 'No notes found in that file.' };
    }

    existing = existing || {};
    const hosts = Object.keys(incoming);
    const clashes = hosts.filter((h) => !isBlank(existing[h]) && existing[h] !== incoming[h]);
    const added = hosts.filter((h) => isBlank(existing[h]));
    return { incoming, settings, added, clashes };
  }

  // Turn a plan plus the user's choices into a chrome.storage.local.set() map.
  //   overwrite:    false skips hosts in plan.clashes (keeps existing notes)
  //   withSettings: true also writes the backup's settings, if it had any
  // Returns { writes, count, kept }.
  function importWrites(plan, { overwrite, withSettings }) {
    const skip = overwrite ? new Set() : new Set(plan.clashes);
    const writes = {};
    let count = 0;
    Object.keys(plan.incoming).forEach((host) => {
      if (skip.has(host)) return;
      writes[NOTE_PREFIX + host] = plan.incoming[host];
      count++;
    });
    if (withSettings && plan.settings) writes[SETTINGS_KEY] = plan.settings;
    return { writes, count, kept: skip.size };
  }

  // Export for Node (tests) or expose as a global in the browser.
  const api = { planImport, importWrites, normalizeSettings, DEFAULTS, NOTE_PREFIX, SETTINGS_KEY };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TabNotesImport = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
