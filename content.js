(function () {
  if (document.getElementById('__tab-notes-root__')) return;

  const STORAGE_KEY  = 'tab_notes_v1_' + location.hostname;
  const SETTINGS_KEY = 'tab_notes_settings';

  const DEFAULTS = { color: 'yellow', size: 'medium', autoShowButton: true, colorFormat: 'hex', darkMode: false };
  let currentColorFormat = 'hex';

  const THEMES = {
    yellow: { bg: '#FFFDE7', header: '#FFC107', border: '#F9A825', accent: '#E65100', toolbar: '#FFF9C4' },
    pink:   { bg: '#FCE4EC', header: '#F48FB1', border: '#EC407A', accent: '#AD1457', toolbar: '#F8BBD0' },
    blue:   { bg: '#E3F2FD', header: '#64B5F6', border: '#1E88E5', accent: '#0D47A1', toolbar: '#BBDEFB' },
    green:  { bg: '#E8F5E9', header: '#81C784', border: '#43A047', accent: '#1B5E20', toolbar: '#C8E6C9' },
  };
  const SIZES = {
    small:  { w: 240, h: 150 },
    medium: { w: 270, h: 180 },
    large:  { w: 320, h: 240 },
  };

  // --- Shadow host ---
  const root = document.createElement('div');
  root.id = '__tab-notes-root__';
  root.style.cssText = [
    'all: initial',
    'position: fixed',
    'right: 20px',
    'bottom: 20px',
    'z-index: 2147483647',
  ].join('; ');
  document.documentElement.appendChild(root);

  const shadow = root.attachShadow({ mode: 'open' });

  // --- Styles ---
  const style = document.createElement('style');
  style.textContent = `
    :host {
      --tn-bg: #FFFDE7;
      --tn-header: #FFC107;
      --tn-border: #F9A825;
      --tn-accent: #E65100;
      --tn-toolbar: #FFF9C4;
      --tn-text: #333;
      --tn-muted: #8D6E63;
      --tn-placeholder: rgba(0,0,0,0.32);
      --tn-ink: #4E342E;
      --tn-line: rgba(0,0,0,0.12);
      --tn-hover: rgba(0,0,0,0.10);
      --tn-width: 270px;
      --tn-min-h: 180px;
    }
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    .container {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 10px;
    }

    .toggle-btn {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: var(--tn-header);
      border: 2px solid var(--tn-accent);
      box-shadow: 0 2px 8px rgba(0,0,0,0.35);
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      user-select: none;
      transition: transform 0.12s, box-shadow 0.12s;
    }
    .toggle-btn:hover  { transform: scale(1.1); box-shadow: 0 4px 14px rgba(0,0,0,0.4); }
    .toggle-btn:active { transform: scale(0.93); }
    .toggle-btn svg    { width: 22px; height: 22px; }

    .note-panel {
      width: var(--tn-width);
      background: var(--tn-bg);
      border: 1px solid var(--tn-border);
      border-radius: 5px;
      box-shadow: 3px 3px 0 var(--tn-border), 5px 5px 16px rgba(0,0,0,0.22);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      animation: pop-in 0.15s ease-out;
    }
    .note-panel.hidden { display: none; }
    @keyframes pop-in {
      from { opacity: 0; transform: scale(0.92) translateY(6px); }
      to   { opacity: 1; transform: scale(1)    translateY(0); }
    }

    /* Collapsed: show only the header */
    .note-panel.collapsed .toolbar,
    .note-panel.collapsed .note-editor,
    .note-panel.collapsed .panel-footer { display: none; }

    .panel-header {
      background: var(--tn-header);
      padding: 7px 10px;
      display: flex;
      align-items: center;
      gap: 4px;
      cursor: grab;
      user-select: none;
      flex-shrink: 0;
    }
    .panel-header.dragging { cursor: grabbing; }

    .site-name {
      flex: 1;
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 12px;
      font-weight: 700;
      color: #3E2723;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .hdr-btn {
      background: none;
      border: none;
      cursor: pointer;
      color: #3E2723;
      font-size: 14px;
      line-height: 1;
      padding: 2px 5px;
      border-radius: 3px;
      display: flex;
      align-items: center;
    }
    .hdr-btn:hover { background: rgba(0,0,0,0.12); }
    .hdr-btn svg   { width: 14px; height: 14px; transition: transform 0.15s; }
    .note-panel.collapsed #collapse-btn svg { transform: rotate(180deg); }

    .toolbar {
      display: flex;
      align-items: center;
      gap: 2px;
      padding: 4px 6px;
      background: var(--tn-toolbar);
      border-bottom: 1px solid var(--tn-line);
      flex-shrink: 0;
    }
    .tb-btn {
      width: 26px;
      height: 24px;
      border: 1px solid transparent;
      border-radius: 4px;
      background: transparent;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--tn-ink);
      font-family: Georgia, 'Times New Roman', serif;
      font-size: 14px;
      line-height: 1;
      padding: 0;
    }
    .tb-btn:hover  { background: var(--tn-hover); }
    .tb-btn.active { background: var(--tn-header); border-color: var(--tn-accent); }
    .tb-btn svg    { width: 15px; height: 15px; }
    .tb-sep {
      width: 1px;
      height: 16px;
      background: var(--tn-line);
      margin: 0 3px;
    }

    .note-editor {
      flex: 1;
      border: none;
      background: transparent;
      padding: 10px 12px;
      font-family: 'Segoe UI', system-ui, sans-serif;
      font-size: 13px;
      line-height: 1.55;
      color: var(--tn-text);
      outline: none;
      min-height: var(--tn-min-h);
      max-height: 360px;
      overflow-y: auto;
      word-wrap: break-word;
    }
    .note-editor:empty::before {
      content: attr(data-placeholder);
      color: var(--tn-placeholder);
      font-style: italic;
      pointer-events: none;
    }
    .note-editor ul, .note-editor ol { margin: 4px 0 4px 22px; }
    .note-editor li { margin: 2px 0; }

    /* Checklist */
    .note-editor ul.tn-checklist { list-style: none; margin: 4px 0 4px 4px; padding-left: 0; }
    .note-editor ul.tn-checklist li { position: relative; padding-left: 22px; margin: 3px 0; }
    .note-editor ul.tn-checklist li::before {
      content: "\\2610";
      position: absolute; left: 0; top: 0;
      cursor: pointer; font-size: 15px; line-height: 1.4;
    }
    .note-editor ul.tn-checklist li[data-checked="true"]::before { content: "\\2611"; }
    .note-editor ul.tn-checklist li[data-checked="true"] { text-decoration: line-through; opacity: 0.55; }

    /* Shown when another tab saved this site's note while we had unsaved edits */
    .conflict-bar {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 5px 8px;
      background: var(--tn-toolbar);
      border-bottom: 1px solid var(--tn-accent);
      font-family: system-ui, sans-serif;
      font-size: 11px;
      color: var(--tn-text);
      flex-shrink: 0;
    }
    .conflict-bar.hidden { display: none; }
    .conflict-bar span { flex: 1; }
    .conflict-bar button {
      font: inherit;
      padding: 2px 7px;
      border: 1px solid var(--tn-accent);
      border-radius: 3px;
      background: transparent;
      color: var(--tn-text);
      cursor: pointer;
    }
    .conflict-bar button:hover { background: var(--tn-hover); }

    .panel-footer {
      padding: 4px 12px;
      border-top: 1px solid var(--tn-line);
      display: flex;
      justify-content: flex-end;
      flex-shrink: 0;
    }
    .save-status {
      font-family: system-ui, sans-serif;
      font-size: 10px;
      color: var(--tn-muted);
    }
  `;
  shadow.appendChild(style);

  // --- HTML ---
  const container = document.createElement('div');
  container.className = 'container';

  const panel = document.createElement('div');
  panel.className = 'note-panel hidden';
  panel.innerHTML = `
    <div class="panel-header" id="hdr">
      <span class="site-name">${escapeHTML(location.hostname)}</span>
      <button class="hdr-btn" id="eyedropper-btn" title="Pick a color from the page">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">
          <path d="m2 22 1-1h3l9-9"/>
          <path d="M3 21v-3l9-9"/>
          <path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z"/>
        </svg>
      </button>
      <button class="hdr-btn" id="settings-btn" title="Settings">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">
          <circle cx="12" cy="12" r="3"/>
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
        </svg>
      </button>
      <button class="hdr-btn" id="collapse-btn" title="Collapse">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"
          stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">
          <polyline points="18 15 12 9 6 15"/>
        </svg>
      </button>
      <button class="hdr-btn" id="close-btn" title="Close">✕</button>
    </div>
    <div class="toolbar" id="toolbar">
      <button class="tb-btn" data-cmd="bold" title="Bold (Ctrl+B)" style="font-weight:700;">B</button>
      <button class="tb-btn" data-cmd="italic" title="Italic (Ctrl+I)" style="font-style:italic;">I</button>
      <button class="tb-btn" data-cmd="underline" title="Underline (Ctrl+U)" style="text-decoration:underline;">U</button>
      <span class="tb-sep"></span>
      <button class="tb-btn" data-cmd="insertUnorderedList" title="Bullet list">
        <svg viewBox="0 0 16 16" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
          <circle cx="2.2" cy="4" r="1.4"/><circle cx="2.2" cy="8" r="1.4"/><circle cx="2.2" cy="12" r="1.4"/>
          <rect x="5.5" y="3.2" width="9" height="1.6" rx="0.8"/>
          <rect x="5.5" y="7.2" width="9" height="1.6" rx="0.8"/>
          <rect x="5.5" y="11.2" width="9" height="1.6" rx="0.8"/>
        </svg>
      </button>
      <button class="tb-btn" data-cmd="insertOrderedList" title="Numbered list">
        <svg viewBox="0 0 16 16" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
          <text x="0" y="5.2" font-size="5" font-family="sans-serif" font-weight="700">1</text>
          <text x="0" y="9.6" font-size="5" font-family="sans-serif" font-weight="700">2</text>
          <text x="0" y="14" font-size="5" font-family="sans-serif" font-weight="700">3</text>
          <rect x="5.5" y="3.2" width="9" height="1.6" rx="0.8"/>
          <rect x="5.5" y="7.2" width="9" height="1.6" rx="0.8"/>
          <rect x="5.5" y="11.2" width="9" height="1.6" rx="0.8"/>
        </svg>
      </button>
      <button class="tb-btn" data-action="checklist" title="Checklist">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"
          stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">
          <rect x="1.5" y="1.5" width="13" height="13" rx="2.5"/>
          <path d="M4.5 8.2 L7 10.7 L11.7 5"/>
        </svg>
      </button>
    </div>
    <div class="conflict-bar hidden" id="conflict-bar">
      <span>Changed in another tab</span>
      <button id="load-theirs-btn" title="Discard your unsaved edits and load the other tab's version">Load theirs</button>
      <button id="keep-mine-btn" title="Overwrite the other tab's version with yours">Keep mine</button>
    </div>
    <div class="note-editor" id="editor" contenteditable="true"
      data-placeholder="Notes about ${escapeHTML(location.hostname)}…"></div>
    <div class="panel-footer">
      <span class="save-status" id="save-status">Saved</span>
    </div>
  `;

  const toggleBtn = document.createElement('button');
  toggleBtn.className = 'toggle-btn';
  toggleBtn.title = 'Tab Notes';
  toggleBtn.innerHTML = `
    <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="3" y="3" width="18" height="18" rx="2" fill="#3E2723" opacity="0.15"/>
      <rect x="4" y="4" width="16" height="16" rx="1.5" fill="#FFFDE7" stroke="#3E2723" stroke-width="1.2"/>
      <line x1="7" y1="8"  x2="17" y2="8"  stroke="#3E2723" stroke-width="1.4" stroke-linecap="round"/>
      <line x1="7" y1="11" x2="17" y2="11" stroke="#3E2723" stroke-width="1.4" stroke-linecap="round"/>
      <line x1="7" y1="14" x2="13" y2="14" stroke="#3E2723" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M15 17 L19 13 L21 15 L17 19 Z" fill="#FFC107" stroke="#E65100" stroke-width="0.8"/>
      <line x1="19" y1="13" x2="21" y2="15" stroke="#E65100" stroke-width="0.8"/>
    </svg>
  `;

  container.appendChild(panel);
  container.appendChild(toggleBtn);
  shadow.appendChild(container);

  // --- Refs ---
  const editor        = shadow.getElementById('editor');
  const saveStatus    = shadow.getElementById('save-status');
  const closeBtn      = shadow.getElementById('close-btn');
  const settingsBtn   = shadow.getElementById('settings-btn');
  const eyedropperBtn = shadow.getElementById('eyedropper-btn');
  const collapseBtn   = shadow.getElementById('collapse-btn');
  const header        = shadow.getElementById('hdr');
  const toolbar       = shadow.getElementById('toolbar');
  const conflictBar   = shadow.getElementById('conflict-bar');
  const loadTheirsBtn = shadow.getElementById('load-theirs-btn');
  const keepMineBtn   = shadow.getElementById('keep-mine-btn');

  // --- Keep keystrokes inside the note ---
  // Key events typed in the note would otherwise bubble out of the shadow
  // root, where the page sees them retargeted to the (non-editable) host div
  // and fires its own single-key shortcuts (e.g. "k" pauses YouTube).
  // Default actions (typing, Ctrl+B, browser shortcuts) are unaffected.
  ['keydown', 'keypress', 'keyup'].forEach((type) =>
    container.addEventListener(type, (e) => e.stopPropagation()));

  // --- Initial load: settings + saved note ---
  chrome.storage.local.get([STORAGE_KEY, SETTINGS_KEY], (result) => {
    applySettings(result[SETTINGS_KEY]);
    loadValue(result[STORAGE_KEY] || '');
  });

  function applySettings(s) {
    s = Object.assign({}, DEFAULTS, s || {});
    currentColorFormat = s.colorFormat === 'rgb' ? 'rgb' : 'hex';
    const theme = THEMES[s.color] || THEMES.yellow;
    root.style.setProperty('--tn-header', theme.header);
    root.style.setProperty('--tn-border', theme.border);
    root.style.setProperty('--tn-accent', theme.accent);

    if (s.darkMode) {
      root.style.setProperty('--tn-bg', '#2a2a2e');
      root.style.setProperty('--tn-toolbar', '#34343a');
      root.style.setProperty('--tn-text', '#e8e8e8');
      root.style.setProperty('--tn-muted', '#b0a8a4');
      root.style.setProperty('--tn-placeholder', 'rgba(255,255,255,0.4)');
      root.style.setProperty('--tn-ink', '#e0d8d4');
      root.style.setProperty('--tn-line', 'rgba(255,255,255,0.14)');
      root.style.setProperty('--tn-hover', 'rgba(255,255,255,0.10)');
    } else {
      root.style.setProperty('--tn-bg', theme.bg);
      root.style.setProperty('--tn-toolbar', theme.toolbar);
      root.style.setProperty('--tn-text', '#333');
      root.style.setProperty('--tn-muted', '#8D6E63');
      root.style.setProperty('--tn-placeholder', 'rgba(0,0,0,0.32)');
      root.style.setProperty('--tn-ink', '#4E342E');
      root.style.setProperty('--tn-line', 'rgba(0,0,0,0.12)');
      root.style.setProperty('--tn-hover', 'rgba(0,0,0,0.10)');
    }

    const size = SIZES[s.size] || SIZES.medium;
    root.style.setProperty('--tn-width', size.w + 'px');
    root.style.setProperty('--tn-min-h', size.h + 'px');
    toggleBtn.style.display = s.autoShowButton ? 'flex' : 'none';
  }

  function snapToCorner() {
    root.style.top    = 'auto';
    root.style.left   = 'auto';
    root.style.right  = '20px';
    root.style.bottom = '20px';
  }

  // --- Toggle (button + toolbar icon message) ---
  function togglePanel(forceOpen) {
    const willShow = forceOpen ? true : panel.classList.contains('hidden');
    panel.classList.toggle('hidden', !willShow);
    if (!willShow) { saveNow(); snapToCorner(); }
    if (willShow && !panel.classList.contains('collapsed')) editor.focus();
  }

  toggleBtn.addEventListener('click', () => togglePanel());

  closeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    panel.classList.add('hidden');
    saveNow();
    snapToCorner();
  });

  collapseBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const collapsed = panel.classList.toggle('collapsed');
    collapseBtn.title = collapsed ? 'Expand' : 'Collapse';
    if (!collapsed) editor.focus();
  });

  settingsBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    chrome.runtime.sendMessage({ type: 'openOptions' });
  });

  // --- Eyedropper: pick a color from the page, append its code to the note ---
  eyedropperBtn.addEventListener('click', async (e) => {
    e.stopPropagation();
    if (typeof window.EyeDropper !== 'function') {
      flashStatus('Eyedropper needs HTTPS');
      return;
    }
    try {
      const picker = new window.EyeDropper();
      const { sRGBHex } = await picker.open();
      insertColorCode(currentColorFormat === 'rgb' ? hexToRgb(sRGBHex) : sRGBHex);
    } catch (_) {
      // User pressed Escape / cancelled the picker — nothing to do.
    }
  });

  function insertColorCode(code) {
    editor.focus();
    const sel = window.getSelection();
    if (sel) {
      const range = document.createRange();
      range.selectNodeContents(editor); // move caret to the very end
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    }
    const hasContent = editor.textContent.trim().length > 0;
    const html = (hasContent ? '<br>' : '') + escapeHTML(code) + '<br>';
    if (!document.execCommand('insertHTML', false, html)) {
      if (hasContent) editor.appendChild(document.createElement('br'));
      editor.appendChild(document.createTextNode(code));
      editor.appendChild(document.createElement('br'));
    }
    // Move caret to end so it lands on the new blank line after the color code.
    const endRange = document.createRange();
    endRange.selectNodeContents(editor);
    endRange.collapse(false);
    const endSel = window.getSelection();
    if (endSel) { endSel.removeAllRanges(); endSel.addRange(endRange); }
    scheduleSave();
  }

  function hexToRgb(hex) {
    const m = hex.replace('#', '');
    const r = parseInt(m.slice(0, 2), 16);
    const g = parseInt(m.slice(2, 4), 16);
    const b = parseInt(m.slice(4, 6), 16);
    return `rgb(${r}, ${g}, ${b})`;
  }

  let statusTimer;
  function flashStatus(msg) {
    saveStatus.textContent = msg;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(setIdleStatus, 2200);
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === 'toggleNote') togglePanel();
  });

  // --- Live updates from the options page / other tabs ---
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes[SETTINGS_KEY]) applySettings(changes[SETTINGS_KEY].newValue);
    if (changes[STORAGE_KEY]) {
      const v = changes[STORAGE_KEY].newValue || '';
      remoteValue = v;
      if (v === lastSynced) {
        // Our own save echoing back, or the other tab ended up where we are.
        if (conflict) { hideConflict(); if (dirty) scheduleSave(); }
      } else if (dirty) {
        showConflict(); // we have unsaved edits: let the user decide
      } else {
        loadValue(v);   // nothing to lose: just take the newer version
      }
    }
  });

  // --- Toolbar formatting ---
  toolbar.addEventListener('mousedown', (e) => {
    const btn = e.target.closest('.tb-btn');
    if (!btn) return;
    e.preventDefault(); // keep the editor selection alive
    editor.focus();
    if (btn.dataset.action === 'checklist') {
      toggleChecklist();
    } else {
      document.execCommand(btn.dataset.cmd, false, null);
    }
    updateToolbarState();
    scheduleSave();
  });

  // --- Checklist ---
  function shadowSelection() {
    return shadow.getSelection ? shadow.getSelection() : window.getSelection();
  }
  function currentListEl() {
    const sel = shadowSelection();
    let n = sel && sel.anchorNode;
    if (!n) return null;
    if (n.nodeType === 3) n = n.parentNode;
    while (n && n !== editor) {
      if (n.tagName === 'UL') return n;
      n = n.parentNode;
    }
    return null;
  }
  function toggleChecklist() {
    let ul = currentListEl();
    if (ul) {
      if (ul.classList.contains('tn-checklist')) {
        ul.classList.remove('tn-checklist');
        ul.querySelectorAll('li').forEach((li) => li.removeAttribute('data-checked'));
      } else {
        ul.classList.add('tn-checklist');
      }
    } else {
      document.execCommand('insertUnorderedList', false, null);
      ul = currentListEl();
      if (ul) ul.classList.add('tn-checklist');
    }
  }

  // Toggle a checklist item by clicking its checkbox (the left marker zone).
  editor.addEventListener('click', (e) => {
    const li = e.target.closest && e.target.closest('li');
    if (!li) return;
    const ul = li.parentElement;
    if (!ul || !ul.classList.contains('tn-checklist')) return;
    if (e.clientX - li.getBoundingClientRect().left > 22) return; // only the checkbox
    if (li.getAttribute('data-checked') === 'true') li.removeAttribute('data-checked');
    else li.setAttribute('data-checked', 'true');
    e.preventDefault();
    scheduleSave();
  });

  // --- Save (debounced 800ms, flushed when the note or page is hidden) ---
  // lastSynced:  the stored value this editor last loaded or wrote.
  // remoteValue: the latest stored value seen (initial load / onChanged).
  // If they differ when we go to save, another tab saved in the meantime, so
  // saving is paused and the conflict bar asks the user which version wins.
  let lastSynced  = '';
  let remoteValue = '';
  let dirty    = false;
  let conflict = false;
  let saveTimer;

  function scheduleSave() {
    dirty = true;
    setIdleStatus();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 800);
  }

  function saveNow() {
    clearTimeout(saveTimer);
    if (!dirty) return;
    if (remoteValue !== lastSynced) { showConflict(); return; }

    // An emptied note is removed rather than stored as an empty entry.
    const isEmpty = editor.textContent.trim() === '' && !editor.querySelector('li');
    const value = isEmpty ? '' : editor.innerHTML;
    // Record before writing so our own onChanged echo is recognised.
    lastSynced = remoteValue = value;
    dirty = false;
    const done = () => { setIdleStatus(); updateBadge(); };
    if (isEmpty) chrome.storage.local.remove(STORAGE_KEY, done);
    else chrome.storage.local.set({ [STORAGE_KEY]: value }, done);
  }

  // Replace the editor contents with a stored value (raw, pre-sanitize).
  function loadValue(v) {
    editor.innerHTML = v ? sanitize(looksLikeHTML(v) ? v : plainToHTML(v)) : '';
    lastSynced = remoteValue = v;
    dirty = false;
    hideConflict();
    updateBadge();
  }

  function setIdleStatus() {
    saveStatus.textContent = conflict ? 'Not saved' : dirty ? 'Saving…' : 'Saved';
  }

  // --- Conflict bar ---
  function showConflict() {
    conflict = true;
    conflictBar.classList.remove('hidden');
    setIdleStatus();
  }
  function hideConflict() {
    conflict = false;
    conflictBar.classList.add('hidden');
    setIdleStatus();
  }
  loadTheirsBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    loadValue(remoteValue);
  });
  keepMineBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    lastSynced = remoteValue; // accept that we are overwriting their version
    hideConflict();
    dirty = true;
    saveNow();
  });

  // Flush pending edits if the tab is closed, navigated away or backgrounded,
  // so the last 800ms of typing isn't lost.
  window.addEventListener('pagehide', saveNow);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') saveNow();
  });

  // Tell the service worker whether this tab's site has a (non-empty) note,
  // so it can show a badge on the toolbar icon.
  function updateBadge() {
    try {
      chrome.runtime.sendMessage({ type: 'noteBadge', hasNote: editor.textContent.trim().length > 0 });
    } catch (_) {}
  }

  editor.addEventListener('input', () => {
    // Keep the :empty placeholder working: browsers leave a stray <br> behind.
    if (editor.textContent.trim() === '' && !editor.querySelector('li')) editor.innerHTML = '';
    scheduleSave();
  });

  editor.addEventListener('keyup', updateToolbarState);
  editor.addEventListener('mouseup', updateToolbarState);

  function updateToolbarState() {
    ['bold', 'italic', 'underline'].forEach((cmd) => {
      const btn = toolbar.querySelector(`[data-cmd="${cmd}"]`);
      if (!btn) return;
      let on = false;
      try { on = document.queryCommandState(cmd); } catch (_) {}
      btn.classList.toggle('active', on);
    });
    let ol = false;
    try { ol = document.queryCommandState('insertOrderedList'); } catch (_) {}
    const olBtn = toolbar.querySelector('[data-cmd="insertOrderedList"]');
    if (olBtn) olBtn.classList.toggle('active', ol);

    const ul = currentListEl();
    const inChecklist = !!(ul && ul.classList.contains('tn-checklist'));
    const ulBtn = toolbar.querySelector('[data-cmd="insertUnorderedList"]');
    const clBtn = toolbar.querySelector('[data-action="checklist"]');
    if (ulBtn) ulBtn.classList.toggle('active', !!ul && !inChecklist);
    if (clBtn) clBtn.classList.toggle('active', inChecklist);
  }

  // --- Drag ---
  let dragging = false, dragOffsetX = 0, dragOffsetY = 0;

  header.addEventListener('mousedown', (e) => {
    if (e.target.closest('.hdr-btn')) return;
    e.preventDefault();
    const rect = root.getBoundingClientRect();
    root.style.right  = 'auto';
    root.style.bottom = 'auto';
    root.style.top    = rect.top  + 'px';
    root.style.left   = rect.left + 'px';
    dragOffsetX = e.clientX - rect.left;
    dragOffsetY = e.clientY - rect.top;
    dragging = true;
    header.classList.add('dragging');
  });

  document.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    const maxLeft = window.innerWidth  - root.offsetWidth  - 4;
    const maxTop  = window.innerHeight - root.offsetHeight - 4;
    root.style.left = Math.max(4, Math.min(maxLeft, e.clientX - dragOffsetX)) + 'px';
    root.style.top  = Math.max(4, Math.min(maxTop,  e.clientY - dragOffsetY)) + 'px';
  });

  document.addEventListener('mouseup', () => {
    if (!dragging) return;
    dragging = false;
    header.classList.remove('dragging');
  });

  // --- Helpers ---
  function escapeHTML(str) {
    return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
  function looksLikeHTML(str) {
    return /<\/?[a-z][\s\S]*>/i.test(str);
  }
  function plainToHTML(str) {
    return escapeHTML(str).replace(/\n/g, '<br>');
  }
  // Keep only basic formatting tags (plus checklist markup), dropping all
  // other attributes, so imported/synced notes can't smuggle scripts.
  function sanitize(html) {
    const ALLOWED = new Set(['B','STRONG','I','EM','U','UL','OL','LI','BR','DIV','SPAN','P']);
    const body = new DOMParser().parseFromString(html, 'text/html').body;
    function keepAttrs(src, el) {
      if (src.tagName === 'UL' && src.getAttribute('class') === 'tn-checklist') {
        el.setAttribute('class', 'tn-checklist');
      }
      if (src.tagName === 'LI') {
        const dc = src.getAttribute('data-checked');
        if (dc === 'true') el.setAttribute('data-checked', 'true');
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
            frag.appendChild(inner); // unwrap disallowed tag, keep its text
          }
        }
      });
      return frag;
    }
    const out = document.createElement('div');
    out.appendChild(clean(body));
    return out.innerHTML;
  }
})();
