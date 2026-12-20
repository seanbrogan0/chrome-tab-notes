const NOTE_PREFIX  = 'tab_notes_v1_';
const SETTINGS_KEY = 'tab_notes_settings';
const DEFAULTS = { color: 'yellow', size: 'medium', autoShowButton: true, colorFormat: 'hex', darkMode: false };

const $ = (id) => document.getElementById(id);

// ---------- Settings ----------
function loadSettings() {
  chrome.storage.local.get(SETTINGS_KEY, (res) => {
    const s = Object.assign({}, DEFAULTS, res[SETTINGS_KEY] || {});
    const colorInput = document.querySelector(`input[name="color"][value="${s.color}"]`);
    if (colorInput) colorInput.checked = true;
    $('size-select').value = s.size;
    $('format-select').value = s.colorFormat;
    $('autoshow-toggle').checked = s.autoShowButton;
    $('dark-toggle').checked = s.darkMode;
    document.body.classList.toggle('dark', s.darkMode);
  });
}

function saveSettings() {
  const checked = document.querySelector('input[name="color"]:checked');
  const settings = {
    color: checked ? checked.value : 'yellow',
    size: $('size-select').value,
    colorFormat: $('format-select').value,
    autoShowButton: $('autoshow-toggle').checked,
    darkMode: $('dark-toggle').checked,
  };
  document.body.classList.toggle('dark', settings.darkMode);
  chrome.storage.local.set({ [SETTINGS_KEY]: settings });
}

document.querySelectorAll('input[name="color"]').forEach((el) =>
  el.addEventListener('change', saveSettings));
$('size-select').addEventListener('change', saveSettings);
$('format-select').addEventListener('change', saveSettings);
$('autoshow-toggle').addEventListener('change', saveSettings);
$('dark-toggle').addEventListener('change', saveSettings);

// ---------- Saved notes ----------
function getAllNotes(cb) {
  chrome.storage.local.get(null, (all) => {
    const notes = {};
    Object.keys(all).forEach((k) => {
      if (k.startsWith(NOTE_PREFIX)) notes[k.slice(NOTE_PREFIX.length)] = all[k];
    });
    cb(notes);
  });
}

let searchQuery = '';
$('note-search').addEventListener('input', (e) => {
  searchQuery = e.target.value.trim().toLowerCase();
  renderNotes();
});

function renderNotes() {
  getAllNotes((notes) => {
    const allHosts = Object.keys(notes).sort();
    const list = $('notes-list');
    $('note-count').textContent = allHosts.length ? `(${allHosts.length})` : '';
    list.innerHTML = '';

    if (!allHosts.length) {
      list.innerHTML = '<p class="empty">No notes yet. Visit any website, open the sticky note, and start writing.</p>';
      return;
    }

    const hosts = searchQuery
      ? allHosts.filter((h) =>
          h.toLowerCase().includes(searchQuery) ||
          htmlToText(notes[h]).toLowerCase().includes(searchQuery))
      : allHosts;

    if (!hosts.length) {
      list.innerHTML = `<p class="empty">No notes match “${searchQuery}”.</p>`;
      return;
    }

    hosts.forEach((host) => {
      const preview = htmlToText(notes[host]).slice(0, 90) || '(empty note)';
      const row = document.createElement('div');
      row.className = 'note-row';
      row.innerHTML = `
        <div class="note-info">
          <div class="note-host"></div>
          <div class="note-preview"></div>
        </div>
        <div class="note-actions">
          <button class="btn btn-sm" data-act="view">View</button>
          <button class="btn btn-sm" data-act="open">Open site</button>
          <button class="btn btn-sm btn-danger" data-act="delete">Delete</button>
        </div>`;
      row.querySelector('.note-host').textContent = host;
      row.querySelector('.note-preview').textContent = preview;

      row.querySelector('[data-act="view"]').addEventListener('click', () =>
        openModal(host, notes[host]));
      row.querySelector('[data-act="open"]').addEventListener('click', () =>
        chrome.tabs.create({ url: 'https://' + host }));
      row.querySelector('[data-act="delete"]').addEventListener('click', () => {
        if (!confirm(`Delete the note for ${host}? This can't be undone.`)) return;
        chrome.storage.local.remove(NOTE_PREFIX + host, renderNotes);
      });

      list.appendChild(row);
    });
  });
}

// ---------- View modal ----------
function openModal(host, html) {
  $('modal-title').textContent = host;
  $('modal-body').innerHTML = sanitize(html) || '<em style="color:#888">(empty note)</em>';
  $('modal').classList.remove('hidden');
}
function closeModal() { $('modal').classList.add('hidden'); }
$('modal-close').addEventListener('click', closeModal);
$('modal').addEventListener('click', (e) => { if (e.target.id === 'modal') closeModal(); });

// ---------- Backup ----------
$('export-btn').addEventListener('click', () => {
  chrome.storage.local.get(null, (all) => {
    const notes = {};
    Object.keys(all).forEach((k) => {
      if (k.startsWith(NOTE_PREFIX)) notes[k.slice(NOTE_PREFIX.length)] = all[k];
    });
    const payload = {
      type: 'tab-notes-backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      settings: all[SETTINGS_KEY] || DEFAULTS,
      notes,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tab-notes-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus(`Exported ${Object.keys(notes).length} note(s).`, 'ok');
  });
});

$('import-btn').addEventListener('click', () => $('import-file').click());

$('import-file').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    let data;
    try { data = JSON.parse(reader.result); }
    catch (_) { return setStatus('Could not read that file — is it a valid backup?', 'err'); }

    const notes = data && data.notes ? data.notes
      : (data && typeof data === 'object' ? data : null);
    if (!notes || typeof notes !== 'object') {
      return setStatus('No notes found in that file.', 'err');
    }

    // Sanitize incoming notes, skipping non-strings and blank notes.
    const incoming = {};
    Object.keys(notes).forEach((host) => {
      if (typeof notes[host] !== 'string') return;
      const html = sanitize(notes[host]);
      if (!isBlank(html)) incoming[host] = html;
    });
    const settings = data.settings && typeof data.settings === 'object'
      ? normalizeSettings(data.settings) : null;

    if (!Object.keys(incoming).length && !settings) {
      return setStatus('No notes found in that file.', 'err');
    }

    // Work out what would be added vs overwritten, then ask before writing.
    getAllNotes((existing) => {
      const hosts = Object.keys(incoming);
      const clashes = hosts.filter((h) => !isBlank(existing[h]) && existing[h] !== incoming[h]);
      const added = hosts.filter((h) => isBlank(existing[h]));
      openImportModal({ incoming, settings, clashes, added });
    });
  };
  reader.readAsText(file);
  e.target.value = ''; // allow re-importing the same file
});

// ---------- Import confirmation ----------
let pendingImport = null;

function openImportModal(plan) {
  pendingImport = plan;
  const { clashes, added, settings } = plan;
  const plural = (n) => `${n} note${n === 1 ? '' : 's'}`;
  let summary = `This backup has ${plural(added.length)} for new sites`;
  summary += clashes.length
    ? ` and ${plural(clashes.length)} for sites that already have a different note.`
    : '.';
  $('import-summary').textContent = summary;

  // With no clashes, "overwrite" and "keep" mean the same thing.
  $('import-overwrite').textContent = clashes.length ? 'Overwrite matches' : 'Import';
  $('import-keep').hidden = !clashes.length;

  $('import-settings').checked = false;
  $('import-settings-row').classList.toggle('hidden', !settings);
  $('import-modal').classList.remove('hidden');
}

function closeImportModal() {
  pendingImport = null;
  $('import-modal').classList.add('hidden');
}

function runImport(overwrite) {
  if (!pendingImport) return;
  const { incoming, settings, clashes } = pendingImport;
  const skip = overwrite ? new Set() : new Set(clashes);
  const writes = {};
  let count = 0;
  Object.keys(incoming).forEach((host) => {
    if (skip.has(host)) return;
    writes[NOTE_PREFIX + host] = incoming[host];
    count++;
  });
  const withSettings = !!settings && $('import-settings').checked;
  if (withSettings) writes[SETTINGS_KEY] = settings;
  closeImportModal();

  chrome.storage.local.set(writes, () => {
    let msg = `Imported ${count} note(s).`;
    if (skip.size) msg += ` Kept ${skip.size} existing.`;
    if (withSettings) msg += ' Settings replaced.';
    setStatus(msg, 'ok');
    loadSettings();
    renderNotes();
  });
}

$('import-overwrite').addEventListener('click', () => runImport(true));
$('import-keep').addEventListener('click', () => runImport(false));
$('import-cancel').addEventListener('click', () => { closeImportModal(); setStatus('Import cancelled.'); });
$('import-close').addEventListener('click', () => { closeImportModal(); setStatus('Import cancelled.'); });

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

// A note with no text and no checklist items is treated as nonexistent.
function isBlank(html) {
  if (!html) return true;
  const div = document.createElement('div');
  div.innerHTML = sanitize(html);
  return div.textContent.trim() === '' && !div.querySelector('li');
}

function setStatus(msg, kind) {
  const el = $('backup-status');
  el.textContent = msg;
  el.className = 'status' + (kind ? ' ' + kind : '');
}

// ---------- Helpers ----------
function htmlToText(html) {
  const div = document.createElement('div');
  div.innerHTML = sanitize(html || '');
  return (div.textContent || '').replace(/\s+/g, ' ').trim();
}

// Whitelist basic formatting tags (plus checklist markup), drop everything
// else. Defends against scripts/event-handlers in imported files and when
// rendering previews.
function sanitize(html) {
  const ALLOWED = new Set(['B','STRONG','I','EM','U','UL','OL','LI','BR','DIV','SPAN','P']);
  const body = new DOMParser().parseFromString(html || '', 'text/html').body;
  function keepAttrs(src, el) {
    if (src.tagName === 'UL' && src.getAttribute('class') === 'tn-checklist') {
      el.setAttribute('class', 'tn-checklist');
    }
    if (src.tagName === 'LI' && src.getAttribute('data-checked') === 'true') {
      el.setAttribute('data-checked', 'true');
    }
  }
  function clean(node) {
    const frag = document.createDocumentFragment();
    node.childNodes.forEach((child) => {
      if (child.nodeType === 3) {
        frag.appendChild(document.createTextNode(child.nodeValue));
      } else if (child.nodeType === 1) {
        const inner = clean(child);
        if (ALLOWED.has(child.tagName)) {
          const el = document.createElement(child.tagName.toLowerCase());
          keepAttrs(child, el);
          el.appendChild(inner);
          frag.appendChild(el);
        } else {
          frag.appendChild(inner);
        }
      }
    });
    return frag;
  }
  const out = document.createElement('div');
  out.appendChild(clean(body));
  return out.innerHTML;
}

// Refresh the list if notes change elsewhere while this page is open.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (Object.keys(changes).some((k) => k.startsWith(NOTE_PREFIX))) renderNotes();
});

// ---------- Init ----------
loadSettings();
renderNotes();
