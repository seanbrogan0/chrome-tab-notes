(function () {
  if (document.getElementById('__tab-notes-root__')) return;

  const STORAGE_KEY = 'tab_notes_v1_' + location.hostname;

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
      background: #FFC107;
      border: 2px solid #E65100;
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
      width: 300px;
      background: #FFFDE7;
      border: 1px solid #F9A825;
      border-radius: 5px;
      box-shadow: 3px 3px 0 #F9A825, 5px 5px 16px rgba(0,0,0,0.22);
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

    .panel-header {
      background: #FFC107;
      padding: 7px 10px;
      display: flex;
      align-items: center;
      gap: 6px;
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

    .close-btn {
      background: none;
      border: none;
      cursor: pointer;
      color: #3E2723;
      font-size: 15px;
      line-height: 1;
      padding: 2px 5px;
      border-radius: 3px;
      display: flex;
      align-items: center;
    }
    .close-btn:hover { background: rgba(0,0,0,0.12); }

    .note-textarea {
      flex: 1;
      resize: none;
      border: none;
      background: transparent;
      padding: 10px 12px;
      font-family: 'Segoe UI', system-ui, sans-serif;
      font-size: 13px;
      line-height: 1.55;
      color: #333;
      outline: none;
      min-height: 200px;
    }
    .note-textarea::placeholder { color: #C6B96B; font-style: italic; }

    .panel-footer {
      padding: 4px 12px;
      border-top: 1px solid rgba(249,168,37,0.5);
      display: flex;
      justify-content: flex-end;
      flex-shrink: 0;
    }
    .save-status {
      font-family: system-ui, sans-serif;
      font-size: 10px;
      color: #8D6E63;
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
      <button class="close-btn" id="close-btn" title="Close">✕</button>
    </div>
    <textarea class="note-textarea" id="textarea"
      placeholder="Notes about ${escapeHTML(location.hostname)}…"></textarea>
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
  const textarea   = shadow.getElementById('textarea');
  const saveStatus = shadow.getElementById('save-status');
  const closeBtn   = shadow.getElementById('close-btn');
  const header     = shadow.getElementById('hdr');

  // --- Load saved note ---
  chrome.storage.local.get(STORAGE_KEY, (result) => {
    textarea.value = result[STORAGE_KEY] || '';
  });

  // --- Toggle ---
  toggleBtn.addEventListener('click', () => {
    const isHidden = panel.classList.toggle('hidden');
    if (!isHidden) textarea.focus();
  });

  closeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    panel.classList.add('hidden');
  });

  // --- Auto-save (debounced 800ms) ---
  let saveTimer;
  textarea.addEventListener('input', () => {
    saveStatus.textContent = 'Saving…';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      chrome.storage.local.set({ [STORAGE_KEY]: textarea.value }, () => {
        saveStatus.textContent = 'Saved';
      });
    }, 800);
  });

  // --- Drag ---
  let dragging = false;
  let dragOffsetX = 0;
  let dragOffsetY = 0;

  header.addEventListener('mousedown', (e) => {
    if (e.target.id === 'close-btn') return;
    e.preventDefault();

    const rect = root.getBoundingClientRect();
    // Switch from bottom/right anchoring to top/left for free dragging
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
    const newLeft = Math.max(4, Math.min(maxLeft, e.clientX - dragOffsetX));
    const newTop  = Math.max(4, Math.min(maxTop,  e.clientY - dragOffsetY));
    root.style.left = newLeft + 'px';
    root.style.top  = newTop  + 'px';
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
})();
