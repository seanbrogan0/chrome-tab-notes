# Tab Notes 📝

A Chrome extension that gives you a sticky note on every website you visit. Jot down thoughts about a site, and they'll be right there waiting the next time you come back — on any page of that site, in any tab or window.

![Tab Notes demo](assets/demo.gif)

## Features

- **One note per website** — notes are keyed by domain, so your note for `github.com` follows you across every page on GitHub
- **Toolbar badge** — a dot appears on the Tab Notes toolbar icon when the site you're on already has a note, so you always know one is waiting
- **Rich-text formatting** — a Word-style toolbar with **Bold**, *Italic*, <u>Underline</u>, bullet lists, and numbered lists
- **Checklists** — turn lines into tickable to-do items; click a box to check it off
- **Color eyedropper** — pick any color on the page and drop its code straight into the note (Hex or RGB)
- **Dark mode** — a dark theme for both the notes and the settings page
- **Collapse** — roll the note up to just its header when you want it out of the way
- **Auto-save** — notes save as you type, no buttons to press
- **Draggable** — grab the note by its header and put it anywhere on the page
- **Persistent** — notes are stored locally with `chrome.storage.local` and survive restarts, new tabs, and new windows
- **Settings page** — customize the look, search all your notes, and manage every note you've saved (see below)
- **Unobtrusive** — just a small sticky-pad button in the corner until you need it; rendered in a Shadow DOM so it never clashes with the site's own styles

## Install

1. Clone or download this repository
2. Open `chrome://extensions` in Chrome
3. Enable **Developer mode** (toggle in the top-right)
4. Click **Load unpacked** and select this folder

That's it — visit any website and look for the amber button in the bottom-right corner.

## Using it

- **Open a note:** click the floating sticky-pad button in the bottom-right corner, or click the **Tab Notes toolbar icon** to toggle the note on the current tab. A dot on the toolbar icon means the current site already has a note.
- **Keyboard shortcut:** press **Alt+Shift+N** to show or hide the note on the current tab. Change it at `chrome://extensions/shortcuts`.
- **Format text:** use the toolbar inside the note (Bold / Italic / Underline / bullet list / numbered list).
- **Make a checklist:** click the checkbox button in the toolbar to turn the current line into a to-do list; press Enter for the next item, and click a box to tick it off.
- **Pick a color:** click the eyedropper icon in the note's header, then click any color on the page — its code is appended to the note on its own line. Choose Hex or RGB output in settings.
- **Collapse it:** click the chevron in the note's header to roll the note up to just its title bar; click again to expand.
- **Move it:** drag the note by its colored header.
- **Open settings:** click the ⚙️ gear icon in the note's header.

> The eyedropper uses the browser's native [`EyeDropper` API](https://developer.mozilla.org/docs/Web/API/EyeDropper), which requires a secure context — it works on `https://` pages (and `localhost`), but not on plain `http://` sites.

## Settings

The settings page can be reached two ways:

1. The **⚙️ gear icon** in any note's header
2. `chrome://extensions` → **Tab Notes** → **Details** → **Extension options**

It offers:

| Section | What you can do |
|---|---|
| **Appearance** | Pick a note **color** (Yellow / Pink / Blue / Green), set the **default size** (Small / Medium / Large), choose the **eyedropper color format** (Hex or RGB), turn on **dark mode**, and toggle whether the floating note button **auto-shows on every site** (when off, open notes with the toolbar icon instead). Changes apply live to open tabs. |
| **Saved notes** | **Search** across all your notes by site name or text, then **View** a note's contents, **Open** that site in a new tab, or **Delete** a note. |
| **Backup** | **Export** all notes to a JSON file, or **Import** them back — handy for backups or moving to another computer (storage is local-only). |

## How it works

| File | Purpose |
|---|---|
| `manifest.json` | Manifest V3 config — requests only the `storage` permission |
| `content.js` | Injects the sticky note UI into every page via a content script |
| `background.js` | Service worker — opens settings from the in-note gear, toggles the note when the toolbar icon is clicked, and sets the toolbar badge when a site has a note |
| `options.html` / `options.css` / `options.js` | The settings page |
| `lib/sanitize.js` | Shared HTML sanitizer used by the note and the settings page |
| `lib/import.js` | Backup-import logic (what's new, what clashes, what gets written) |
| `icons/` | Extension icons |

Notes are stored under a key derived from the page's hostname (`tab_notes_v1_<hostname>`), so every tab on the same site reads and writes the same note. Settings live under `tab_notes_settings`. Stored note content is sanitized to basic formatting tags (so imported files can't smuggle scripts). Nothing ever leaves your machine.

## Development

The extension itself has no build step. Unit tests for the sanitizer and backup import use Node's built-in test runner with jsdom (Node 22.22+):

```bash
npm install
npm test
```

End-to-end tests load the extension into real Chromium with Playwright and check saving, multi-tab conflicts, keystroke isolation, backup import and the upgrade cleanup. They need a one-time browser download:

```bash
npx playwright install chromium
npm run test:e2e
```

To use a Chromium you already have instead, set `CHROMIUM_PATH` to its binary.

Both suites run in GitHub Actions on every pull request and on pushes to `main` (`.github/workflows/tests.yml`).

## Privacy

Tab Notes collects nothing and transmits nothing — all notes and settings are stored locally on your device via `chrome.storage.local`, and the extension makes no network requests. See [PRIVACY.md](PRIVACY.md) for the full policy.

## License

Released under the [MIT License](LICENSE).
