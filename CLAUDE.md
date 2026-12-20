# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Tab Notes is a Chrome extension (Manifest V3) that injects a sticky note onto every website, keyed by domain. There is no build step and no bundler: the source files are loaded directly by Chrome. `package.json` exists only for dev tooling (unit tests); nothing from npm ships in the extension.

## How to load and test

1. Open `chrome://extensions` in Chrome
2. Enable **Developer mode**
3. Click **Load unpacked** and select this folder
4. After any code change, click the **reload** button on the extension card and refresh the target tab

There is no `npm run build`.

## Unit tests

`npm install` then `npm test` runs `node --test test/*.test.js` (Node 22.22+, jsdom as the only dev dependency). `test/setup.js` installs jsdom's `DOMParser` as a global. Tests cover `lib/sanitize.js` and `lib/import.js`; UI code in `content.js` / `options.js` is not unit tested. Keep logic you want tested in `lib/` as pure functions.

`npm run test:e2e` runs `test/e2e/*.e2e.js`: Playwright loads the unpacked extension into full Chromium (extensions don't work in the headless shell) and drives real pages, tabs and the options page, plus an upgrade test that installs a copy as 1.2.0 then relaunches the same profile as 1.3.0. Needs `npx playwright install chromium`, or `CHROMIUM_PATH` pointing at a Chromium binary. Tests run serially and share one browser; `beforeEach` closes tabs *before* clearing storage, because closing a tab flushes unsaved edits.

CI: `.github/workflows/tests.yml` runs both suites (separate jobs, Node 24) on pushes to `main`, on pull requests, and via manual dispatch.

## Architecture

The extension has four runtime contexts that communicate via `chrome.storage.local` and `chrome.runtime.sendMessage`:

| File | Context | Role |
|---|---|---|
| [content.js](content.js) | Content script (runs in every page) | Injects the entire sticky-note UI into a Shadow DOM host (`#__tab-notes-root__`). Reads/writes `chrome.storage.local` for the note and settings. |
| [background.js](background.js) | Service worker | Handles toolbar-icon clicks (toggles the note), opens the options page on gear click, and sets the per-tab badge dot when a site has a note. |
| [options.html](options.html) / [options.js](options.js) / [options.css](options.css) | Options page | Settings UI, note search/view/delete, and JSON backup/import. |
| [lib/sanitize.js](lib/sanitize.js) | Shared | `sanitize()` and `isBlank()`. Loaded before `content.js` in the manifest, by `options.html`, and by the tests. Exposed as the global `TabNotesSanitize` in the browser, `module.exports` in Node. |
| [lib/import.js](lib/import.js) | Shared | Pure backup-import logic: `planImport()`, `importWrites()`, `normalizeSettings()`. Global `TabNotesImport`. |
| [manifest.json](manifest.json) | — | MV3 config. Only `storage` permission is requested. |

## Key data model

- **Note storage key**: `tab_notes_v1_<hostname>` — one key per domain, value is raw `innerHTML`
- **Settings key**: `tab_notes_settings` — single object with fields `color`, `size`, `autoShowButton`, `colorFormat`, `darkMode`
- **Defaults**: `{ color: 'yellow', size: 'medium', autoShowButton: true, colorFormat: 'hex', darkMode: false }`

## Saving and multi-tab conflicts

- Edits save 800ms after typing stops, and are flushed immediately on close, `pagehide` and `visibilitychange` (hidden)
- An emptied note is removed from storage, not stored as an empty string
- `background.js` `onInstalled` removes blank notes left by versions before 1.3.0 (idempotent; regex-based since service workers have no `DOMParser`)
- `content.js` tracks `lastSynced` (value it last loaded or wrote) and `remoteValue` (latest value seen via `onChanged`). If they differ while there are unsaved edits, saving pauses and a conflict bar offers "Load theirs" / "Keep mine"
- Key events are stopped at the shadow container so page shortcuts don't fire while typing in the note

## Shadow DOM isolation

All UI for the sticky note lives inside a Shadow DOM attached to `#__tab-notes-root__`. This means:
- CSS in `content.js` uses CSS custom properties (`--tn-*`) that are set on the host element (`root.style.setProperty(...)`) so they pierce the shadow boundary
- `document.getElementById` / `document.querySelector` won't find elements inside the shadow — use `shadow.getElementById(...)` or `shadow.querySelector(...)`
- The `EyeDropper` API must be invoked from `window` (the page context), not the shadow

## HTML sanitization

`sanitize()` lives in `lib/sanitize.js` and is shared by `content.js` and `options.js` (do not re-add a local copy). It uses `DOMParser` to parse HTML and whitelist-walks the tree, keeping only `B STRONG I EM U UL OL LI BR DIV SPAN P` tags plus the `class="tn-checklist"` attribute on `<ul>` and `data-checked="true"` on `<li>`. **Always sanitize before setting `innerHTML`**, especially on import.

## Messaging between contexts

- Content script → background: `chrome.runtime.sendMessage({ type: 'openOptions' })` or `{ type: 'noteBadge', hasNote: bool }`
- Background → content script: `chrome.tabs.sendMessage(tabId, { type: 'toggleNote' })`
- Keyboard shortcut: the `toggle-note` command (manifest `commands`, default Alt+Shift+N) is handled in `background.js` and sends the same `toggleNote` message
- Options page changes propagate to open content scripts via `chrome.storage.onChanged`

## Themes and sizes

Defined as constants at the top of `content.js`:
- `THEMES` — four color schemes (`yellow`, `pink`, `blue`, `green`), each with `bg`, `header`, `border`, `accent`, `toolbar`
- `SIZES` — three sizes (`small`, `medium`, `large`) as `{ w, h }` pixel dimensions applied via `--tn-width` / `--tn-min-h`
